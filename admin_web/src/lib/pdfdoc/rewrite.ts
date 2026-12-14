/**
 * AI rewrite of a paragraph or text box (pure, client-safe): request validation, the prompt,
 * and turning the model's answer into text blocks.
 */

import { z } from 'zod';

import { blockText } from './text.ts';
import type { TextBlock } from './types.ts';

export const REWRITE_ACTIONS = ['shorten', 'formal', 'expand', 'translate', 'bullets', 'custom'] as const;
export type RewriteAction = (typeof REWRITE_ACTIONS)[number];

export const REWRITE_LABELS: Record<RewriteAction, string> = {
  shorten: 'Shorten',
  formal: 'Make formal',
  expand: 'Expand',
  translate: 'Translate',
  bullets: 'Turn into bullets',
  custom: 'Custom instruction',
};

export const MAX_REWRITE_CHARS = 6000;

export const rewriteRequestSchema = z
  .object({
    action: z.enum(REWRITE_ACTIONS),
    text: z.string().trim().min(1, 'Select some text to rewrite.').max(MAX_REWRITE_CHARS, `Rewrite at most ${MAX_REWRITE_CHARS} characters at a time.`),
    /** Required for `custom`; an optional extra hint otherwise. */
    instruction: z.string().trim().max(500).optional(),
    /** For `translate`: the language to translate into (defaults to the other one). */
    targetLanguage: z.enum(['en', 'hi']).optional(),
    /** The document language (keeps the answer in the same language unless translating). */
    language: z.enum(['en', 'hi', 'hinglish']).default('en'),
  })
  .superRefine((r, ctx) => {
    if (r.action === 'custom' && !r.instruction) ctx.addIssue({ code: 'custom', path: ['instruction'], message: 'Describe how to rewrite the text.' });
  });

export type RewriteRequest = z.infer<typeof rewriteRequestSchema>;

const DEVANAGARI = /[\u0900-\u097F]/;

/** 'hi' when the text is mostly Devanagari, else 'en'. */
export function detectScript(text: string): 'en' | 'hi' {
  const letters = [...text].filter((c) => /\p{L}/u.test(c));
  if (!letters.length) return 'en';
  const deva = letters.filter((c) => DEVANAGARI.test(c)).length;
  return deva / letters.length > 0.3 ? 'hi' : 'en';
}

export function translateTarget(req: Pick<RewriteRequest, 'text' | 'targetLanguage'>): 'en' | 'hi' {
  return req.targetLanguage ?? (detectScript(req.text) === 'hi' ? 'en' : 'hi');
}

const LANGUAGE_NAME: Record<'en' | 'hi' | 'hinglish', string> = { en: 'English', hi: 'Hindi (Devanagari script)', hinglish: 'Hinglish (Hindi in Latin script)' };

/** System and user prompt for [req]. The answer must be the rewritten text only. */
export function buildRewritePrompt(req: RewriteRequest): { system: string; prompt: string } {
  const keep = req.action === 'translate' ? LANGUAGE_NAME[translateTarget(req)] : LANGUAGE_NAME[detectScript(req.text) === 'hi' ? 'hi' : req.language === 'hinglish' ? 'hinglish' : 'en'];
  const task: Record<RewriteAction, string> = {
    shorten: 'Make the text noticeably shorter (about half) while keeping every important fact, number, name and date.',
    formal: 'Rewrite the text in a clear, formal, professional business tone suitable for a client document.',
    expand: 'Expand the text with a little more explanation and detail, staying strictly factual. Do not invent facts, numbers, names or commitments.',
    translate: `Translate the text into ${keep}. Keep names, numbers, product and technical terms accurate.`,
    bullets: 'Turn the text into a concise bullet list: one idea per bullet.',
    custom: `Follow this instruction: ${req.instruction ?? ''}`,
  };
  const system = [
    'You rewrite passages of business documents (meeting notes, proposals, project reports).',
    task[req.action],
    `Answer in ${keep}.`,
    req.action !== 'custom' && req.instruction ? `Also: ${req.instruction}` : '',
    req.action === 'bullets' ? 'Write each bullet on its own line starting with "- ".' : 'Keep the paragraph structure; separate paragraphs with a blank line. Use "- " bullets only where the original used a list.',
    'Return only the rewritten text: no title, no introduction, no quotes, no markdown other than "- " bullets.',
  ]
    .filter(Boolean)
    .join('\n');
  return { system, prompt: req.text };
}

export interface RewriteItem {
  kind: 'paragraph' | 'bullet' | 'numbered';
  text: string;
}

/** The model's answer as paragraphs and list items (code fences, quotes and markdown removed). */
export function parseRewriteOutput(raw: string): RewriteItem[] {
  let text = raw.replace(/^\s*```[a-z]*\s*\n?/i, '').replace(/\n?```\s*$/, '').trim();
  if (/^["“].*["”]$/s.test(text)) text = text.slice(1, -1).trim();
  const items: RewriteItem[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) items.push({ kind: 'paragraph', text: para.join(' ').trim() });
    para = [];
  };
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim().replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1');
    if (!line) {
      flush();
      continue;
    }
    const bullet = /^[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)$/.exec(line);
    if (bullet || numbered) {
      flush();
      items.push({ kind: bullet ? 'bullet' : 'numbered', text: (bullet ?? numbered)![1]!.trim() });
    } else if (/^#{1,6}\s+/.test(line)) {
      flush();
      items.push({ kind: 'paragraph', text: line.replace(/^#{1,6}\s+/, '') });
    } else para.push(line);
  }
  flush();
  return items.filter((i) => i.text);
}

/** Rewrite items as text blocks (styled like the box's body text). */
export function rewriteItemsToBlocks(items: ReadonlyArray<RewriteItem>, newId: (prefix: string) => string): TextBlock[] {
  return items.map((i) => ({ id: newId('b'), kind: i.kind, runs: [{ text: i.text }] }));
}

/** Text of the part of a box being rewritten: one block, or all of them. */
export function rewriteSourceText(blocks: ReadonlyArray<TextBlock>, blockIndex: number | null): string {
  if (blockIndex !== null && blocks[blockIndex]) return blockText(blocks[blockIndex]!);
  return blocks.map((b) => (b.kind === 'bullet' || b.kind === 'numbered' ? `- ${blockText(b)}` : blockText(b))).join('\n');
}
