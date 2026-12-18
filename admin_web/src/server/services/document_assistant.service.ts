import 'server-only';

import { Annotation, END, START, StateGraph } from '@langchain/langgraph';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';

import type { AuthContext } from '../auth/context.ts';
import { requireOrgPermission } from '../authorization/tenant.ts';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { startAiTrace } from '../ai/langchain/langfuse.ts';
import { invokeLangChainJson } from '../ai/langchain/model-runner.ts';
import { resolveServerAiConfigForUser } from './ai.service.ts';
import { aiOpSchema, describeDocForAi } from '../../lib/pdfdoc/ai-edit.ts';
import { documentStoreKind, getDocument } from './pdf_document.service.ts';

const chatInputSchema = z.object({ message: z.string().trim().min(1).max(4000) });
export const saveEditMemorySchema = z.object({
  prompt: z.string().trim().min(1).max(4000),
  summary: z.string().trim().min(1).max(1000),
  savedRevision: z.number().int().positive(),
});

type MemoryEntry = { summary: string; prompt: string; documentId: string; revision: number; at: string };
type ProjectMemory = { summary: string; entries: MemoryEntry[]; revision: number };

const EMPTY_MEMORY: ProjectMemory = { summary: '', entries: [], revision: 0 };
const localMemories = new Map<string, ProjectMemory>();
const localMemoryFile = join(tmpdir(), 'briefly-project-ai-memory-dev.json');
let localMemoryLoaded = false;

function loadLocalMemories() {
  if (localMemoryLoaded) return;
  localMemoryLoaded = true;
  try {
    if (!existsSync(localMemoryFile)) return;
    const raw = JSON.parse(readFileSync(localMemoryFile, 'utf8')) as Record<string, ProjectMemory>;
    for (const [key, value] of Object.entries(raw)) {
      const parsed = z.object({ summary: z.string(), entries: z.array(z.object({ summary: z.string(), prompt: z.string(), documentId: z.string(), revision: z.number(), at: z.string() })), revision: z.number() }).safeParse(value);
      if (parsed.success) localMemories.set(key, parsed.data);
    }
  } catch {
    // A malformed local development cache is ignored; production uses Data Connect.
  }
}

async function loadMemory(orgId: string, projectId: string): Promise<ProjectMemory> {
  if (documentStoreKind() === 'memory') {
    loadLocalMemories();
    return structuredClone(localMemories.get(`${orgId}:${projectId}`) ?? EMPTY_MEMORY);
  }
  try {
    const res = await gqlRead<{ projectAiMemory: { summary: string; entries: unknown; revision: number } | null }>(
      `query PdfAssistantMemory($projectId: UUID!) { projectAiMemory(id: $projectId) { summary entries revision } }`,
      { projectId },
    );
    const row = res.projectAiMemory;
    if (!row) return { ...EMPTY_MEMORY };
    const entries = z.array(z.object({ summary: z.string(), prompt: z.string(), documentId: z.string(), revision: z.number(), at: z.string() })).safeParse(row.entries);
    return { summary: row.summary ?? '', entries: entries.success ? entries.data.slice(-30) : [], revision: row.revision ?? 0 };
  } catch {
    // Missing table / transient FDC errors must not block PDF AI edits.
    return { ...EMPTY_MEMORY };
  }
}

async function writeMemory(orgId: string, projectId: string, uid: string, memory: ProjectMemory) {
  if (documentStoreKind() === 'memory') {
    loadLocalMemories();
    localMemories.set(`${orgId}:${projectId}`, structuredClone(memory));
    writeFileSync(localMemoryFile, JSON.stringify(Object.fromEntries(localMemories)));
    return;
  }
  if (memory.revision > 1) {
    const baseRevision = memory.revision - 1;
    const changed = await gqlWrite<{ projectAiMemory_updateMany: number }>(
      `mutation PdfAssistantUpdateMemory($projectId: UUID!, $base: Int!, $next: Int!, $summary: String!, $entries: Any!, $uid: String!) {
        projectAiMemory_updateMany(where: { id: { eq: $projectId }, revision: { eq: $base } }, data: { summary: $summary, entries: $entries, revision: $next, updatedByUid: $uid, updatedAt_expr: "request.time" })
      }`,
      { projectId, base: baseRevision, next: memory.revision, summary: memory.summary, entries: memory.entries, uid },
    );
    if (!changed.projectAiMemory_updateMany) throw new ApiError(409, 'CONFLICT', 'Project AI memory changed. Please try saving this edit again.');
    return;
  }
  await gqlWrite(
    `mutation PdfAssistantCreateMemory($orgId: UUID!, $projectId: UUID!, $summary: String!, $entries: Any!, $uid: String!) {
      projectAiMemory_insert(data: { id: $projectId, organizationId: $orgId, projectId: $projectId, summary: $summary, entries: $entries, revision: 1, updatedByUid: $uid })
    }`,
    { orgId, projectId, summary: memory.summary, entries: memory.entries, uid },
  );
}

async function resolveProjectId(orgId: string, record: Awaited<ReturnType<typeof getDocument>>) {
  if (record.projectId) return record.projectId;
  if (record.doc.scope.kind !== 'meeting') return null;
  const res = await gqlRead<{ meeting: { organizationId: string; projectId: string | null } | null }>(
    `query PdfAssistantMeetingProject($id: UUID!) { meeting(id: $id) { organizationId projectId } }`,
    { id: record.doc.scope.id },
  );
  return res.meeting?.organizationId === orgId ? res.meeting.projectId : null;
}

async function loadProjectContext(orgId: string, projectId: string | null) {
  if (!projectId) return 'This document is not linked to a project.';
  try {
    const res = await gqlRead<{ project: { organizationId: string; name: string; description?: string | null; overview?: string | null; status?: string | null; lead?: { name?: string | null } | null } | null }>(
      `query PdfAssistantProjectContext($projectId: UUID!) { project(id: $projectId) { organizationId name description overview status lead { name } } }`,
      { projectId },
    );
    const project = res.project;
    if (!project || project.organizationId !== orgId) return 'Project context is unavailable.';
    return JSON.stringify({ name: project.name, lead: project.lead?.name ?? null, status: project.status ?? null, description: project.description ?? null, overview: project.overview ?? null });
  } catch {
    return 'Project context is temporarily unavailable.';
  }
}

const ToolCallSchema = z.object({
  name: z.enum(['read_document', 'read_project_context', 'read_project_memory']),
  reason: z.string().max(300),
});
const PlanSchema = z.object({
  calls: z.array(ToolCallSchema).max(2),
});
const AnswerSchema = z.object({
  answer: z.string().min(1).max(3000),
  edits: z.array(z.object({
    elementId: z.string().min(1).max(120),
    replacement: z.string().min(1).max(6000),
    rationale: z.string().max(300),
  })).max(8),
  followUps: z.array(z.string().max(160)).max(3),
});

const AssistantState = Annotation.Root({
  message: Annotation<string>,
  title: Annotation<string>,
  documentText: Annotation<string>,
  projectMemory: Annotation<string>,
  projectContext: Annotation<string>,
  toolCalls: Annotation<z.infer<typeof ToolCallSchema>[]>,
  toolResults: Annotation<string>,
  answer: Annotation<z.infer<typeof AnswerSchema> | null>,
  keys: Annotation<string[]>,
  model: Annotation<string>,
  trace: Annotation<ReturnType<typeof startAiTrace>>,
});

/** LangGraph assistant: chooses from scoped context tools, runs them, then returns reviewable edits. */
export async function chatWithDocumentAssistant(ctx: AuthContext, orgId: string, documentId: string, raw: unknown) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  const { message } = chatInputSchema.parse(raw);
  const record = await getDocument(ctx, orgId, documentId);
  const projectId = await resolveProjectId(orgId, record);
  const memory = projectId ? await loadMemory(orgId, projectId) : EMPTY_MEMORY;
  const projectContext = await loadProjectContext(orgId, projectId);
  const cfg = await resolveServerAiConfigForUser(ctx.uid, { organizationId: orgId });
  const trace = startAiTrace({ name: 'pdf.document.assistant', entityId: projectId ?? documentId, pipeline: 'document_chat', metadata: { orgId, documentId, projectId } });
  const blank = { message, title: record.doc.title, documentText: '', projectMemory: memory.summary, projectContext, toolCalls: [] as z.infer<typeof ToolCallSchema>[], toolResults: '', answer: null, keys: cfg.geminiKeys ?? [], model: cfg.analysisModel, trace };
  const compiled = new StateGraph(AssistantState)
    .addNode('choose_tools', async (state) => {
      const { data } = await invokeLangChainJson({
        keys: state.keys,
        model: state.model,
        temperature: 0,
        maxOutputTokens: 700,
        trace: state.trace,
        traceName: 'pdf.assistant.tool_selection',
        system: 'Choose the minimum context tools needed to answer the user. Available tools: read_document (read current PDF text and element ids), read_project_context (read this project brief, status and lead), read_project_memory (read accepted edit decisions for this project). Select tools by emitting calls. Never write or save anything.',
        prompt: `Request: ${state.message}\nDocument title: ${state.title}\nProject context available: ${Boolean(state.projectContext)}\nProject memory summary available: ${Boolean(state.projectMemory)}`,
        schema: PlanSchema,
      });
      return { toolCalls: data.calls };
    })
    .addNode('execute_tools', async (state) => {
      const doc = record.doc;
      const documentText = doc.pages.flatMap((page, pageIndex) => page.elements.flatMap((element) => element.type === 'text'
        ? [`page ${pageIndex + 1} element ${element.id}: ${element.blocks.map((block) => block.runs.map((run) => run.text).join('')).join('\n')}`]
        : [])).join('\n').slice(0, 18_000);
      const results = state.toolCalls.map((call) => call.name === 'read_document'
        ? `DOCUMENT TOOL RESULT:\n${documentText}`
        : call.name === 'read_project_context'
          ? `PROJECT CONTEXT TOOL RESULT:\n${state.projectContext}`
          : `PROJECT MEMORY TOOL RESULT:\n${memory.summary || 'No saved project memory yet.'}\nRecent accepted edits: ${memory.entries.slice(-8).map((entry) => entry.summary).join(' | ') || 'None'}`);
      state.trace.span({ name: 'pdf.assistant.tools', input: state.toolCalls, output: state.toolCalls.map((c) => c.name) });
      return { documentText, toolResults: results.join('\n\n') };
    })
    .addNode('respond', async (state) => {
      const { data } = await invokeLangChainJson({
        keys: state.keys,
        model: state.model,
        temperature: 0.2,
        maxOutputTokens: 1800,
        trace: state.trace,
        traceName: 'pdf.assistant.response',
        system: 'You are an assistant inside a PDF editor. Use only the supplied PDF and project memory. Answer clearly. When a user asks to change existing text, return proposed full replacements for matching unlocked text elements using their exact element ids. Never invent element ids, claim changes were applied, or include edits when uncertain. Make small, targeted changes and preserve factual details. Only document changes are proposals awaiting the user.',
        prompt: `USER REQUEST:\n${state.message}\n\nDOCUMENT:\n${state.documentText || 'No document text was available.'}\n\nPROJECT CONTEXT:\n${state.projectContext}\n\nPROJECT MEMORY:\n${state.projectMemory || 'No accepted-edit memory.'}\n\nTOOLS USED:\n${state.toolResults || 'No tools were needed.'}`,
        schema: AnswerSchema,
      });
      state.trace.score({ name: 'proposed_edit_count', value: data.edits.length });
      return { answer: data };
    })
    .addEdge(START, 'choose_tools')
    .addEdge('choose_tools', 'execute_tools')
    .addEdge('execute_tools', 'respond')
    .addEdge('respond', END)
    .compile();
  try {
    const result = await compiled.invoke(blank);
    return { ...result.answer!, projectId, memorySummary: memory.summary };
  } finally {
    await trace.flush();
  }
}

/** Saves only a user-confirmed edit after the PDF revision has reached the server. */
export async function saveDocumentEditToMemory(ctx: AuthContext, orgId: string, documentId: string, raw: unknown) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  const body = saveEditMemorySchema.parse(raw);
  const record = await getDocument(ctx, orgId, documentId);
  if (record.revision < body.savedRevision) throw new ApiError(409, 'CONFLICT', 'The PDF edit has not finished saving yet.');
  const projectId = await resolveProjectId(orgId, record);
  if (!projectId) throw new ApiError(400, 'VALIDATION_ERROR', 'This document is not linked to a project, so project memory is unavailable.');
  const memory = await loadMemory(orgId, projectId);
  const cfg = await resolveServerAiConfigForUser(ctx.uid, { organizationId: orgId });
  const trace = startAiTrace({ name: 'pdf.document.memory_compaction', entityId: projectId, pipeline: 'document_chat', metadata: { orgId, documentId, savedRevision: body.savedRevision } });
  try {
    const { data } = await invokeLangChainJson({
      keys: cfg.geminiKeys ?? [],
      model: cfg.analysisModel,
      temperature: 0.1,
      maxOutputTokens: 500,
      trace,
      traceName: 'pdf.assistant.memory_compaction',
      system: 'Compact project memory for future work. Keep durable preferences, confirmed decisions, constraints, and important facts. Do not treat suggestions as decisions. Avoid duplicates. Write a concise paragraph under 1200 characters.',
      prompt: `Existing memory:\n${memory.summary || '(empty)'}\n\nUser request:\n${body.prompt}\n\nConfirmed saved PDF edit:\n${body.summary}`,
      schema: z.object({ summary: z.string().min(1).max(1200) }),
    });
    const next: ProjectMemory = {
      summary: data.summary,
      entries: [...memory.entries, { summary: body.summary, prompt: body.prompt, documentId, revision: record.revision, at: new Date().toISOString() }].slice(-30),
      revision: memory.revision + 1,
    };
    await writeMemory(orgId, projectId, ctx.uid, next);
    return { saved: true, summary: next.summary, entries: next.entries.slice(-6) };
  } finally {
    await trace.flush();
  }
}

const editInputSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  /** Element ids the user has selected and the page they are looking at (1-based), for "this" / "here". */
  selection: z.array(z.string().max(120)).max(50).optional(),
  page: z.number().int().min(1).max(200).optional(),
});
const EditPlanSchema = z.object({
  summary: z.string().min(1).max(600),
  ops: z.array(aiOpSchema).max(60),
});

const EDIT_SYSTEM = `You edit a PDF document for the user. Turn their command into a list of operations; the editor applies them and the user can undo.
Rules:
- Use ONLY element ids and page numbers that appear in the DOCUMENT. Never touch LOCKED elements.
- Coordinates and sizes are millimetres from the page top-left. Pages are A4 (210x297). Keep content inside the margins and avoid overlapping elements.
- set_text replaces ALL text of one text element: send the full new text (one block per line; "# " heading, "- " bullet, "1. " numbered). Keep facts, names, numbers and dates unless told to change them. Write in the document language unless told otherwise.
- Prefer the smallest set of ops. To change a whole document (translate, shorten, change tone), emit one set_text per affected text element; leave tables as set_table only when their text must change.
- Colours must be #RRGGBB. Page numbers in ops are 1-based and refer to the document AFTER the earlier ops ran (add_page after: page=N inserts a page after page N, then new content goes on page N+1).
- New content goes in add_text / add_table / add_shape with explicit x, y, w. Put new sections below existing content on the same page or on a new page.
- If the command is unclear or impossible, return no ops and explain in summary.
- summary: one or two plain sentences saying what you changed.`;

/** Turns a plain-language command into editor operations (nothing is saved here; the editor applies them as one undo step). */
export async function planDocumentEdit(ctx: AuthContext, orgId: string, documentId: string, raw: unknown) {
  await requireOrgPermission(ctx, orgId, 'documents.edit');
  const { message, selection, page } = editInputSchema.parse(raw);
  const record = await getDocument(ctx, orgId, documentId);
  const projectId = await resolveProjectId(orgId, record);
  const memory = projectId ? await loadMemory(orgId, projectId) : EMPTY_MEMORY;
  const projectContext = await loadProjectContext(orgId, projectId);
  const cfg = await resolveServerAiConfigForUser(ctx.uid, { organizationId: orgId });
  const trace = startAiTrace({ name: 'pdf.document.ai_edit', entityId: projectId ?? documentId, pipeline: 'document_chat', metadata: { orgId, documentId, projectId } });
  try {
    const { data } = await invokeLangChainJson({
      keys: cfg.geminiKeys ?? [],
      model: cfg.analysisModel,
      temperature: 0.2,
      maxOutputTokens: 8192,
      trace,
      traceName: 'pdf.assistant.edit_plan',
      system: EDIT_SYSTEM,
      prompt: `COMMAND:\n${message}\n\nUSER IS LOOKING AT: page ${page ?? 1}${selection?.length ? `; selected elements: ${selection.join(', ')}` : ''}\n\n${describeDocForAi(record.doc)}\n\nPROJECT CONTEXT:\n${projectContext}\n\nPROJECT MEMORY:\n${memory.summary || 'None.'}`,
      schema: EditPlanSchema,
    });
    trace.score({ name: 'ai_edit_op_count', value: data.ops.length });
    return data;
  } finally {
    await trace.flush();
  }
}
