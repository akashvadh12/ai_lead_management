/**
 * Editable PDF document model (pure, client-safe).
 *
 * A document is a list of fixed-size A4 pages. Every page holds absolutely positioned
 * elements (text boxes with rich text, images, shapes, the logo, tables). All positions and
 * sizes are in millimetres from the page's top-left corner, so the editor, the renderer and
 * the print output agree exactly.
 *
 * AI-generated content is bound to a stable `aiKey` (per section and per item). When new
 * meetings arrive, the sync step compares `aiBaseHash` with the fresh AI text: untouched
 * elements update, edited ones (`userEdited`) keep the user's text and get `pendingAi`.
 */

import { z } from 'zod';

/** Bump when the stored shape changes; add a migration in `migratePageDoc`. */
export const PAGE_DOC_SCHEMA_VERSION = 1;

/** A4 portrait in millimetres. */
export const A4 = { w: 210, h: 297 } as const;

const mm = z.number().finite();
const color = z.string().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'Expected a hex colour');
const id = z.string().min(1).max(120);

export const docAudienceSchema = z.enum(['client', 'team']);
export const docScopeKindSchema = z.enum(['project', 'meeting', 'plan']);
export const docLanguageSchema = z.enum(['en', 'hi', 'hinglish']);

/** One styled piece of text. */
export const textRunSchema = z.object({
  text: z.string(),
  bold: z.boolean().optional(),
  italic: z.boolean().optional(),
  underline: z.boolean().optional(),
  strike: z.boolean().optional(),
  color: color.optional(),
  /** Font size in points; defaults to the box style. */
  size: z.number().positive().max(200).optional(),
  link: z.string().url().optional(),
});

/** Ties a block or element to AI output. */
export const aiBindingSchema = z.object({
  /** Stable key, e.g. `meeting.requirements` or `meeting.requirements:3f9a1c20`. */
  key: z.string().min(1).max(200),
  /** Hash of the AI text this content was last synced to (the merge base). */
  baseHash: z.string().min(1).max(64),
  /** The AI text at the merge base, for diffs ("AI has an update"). */
  baseText: z.string().optional(),
});


export const textBlockSchema = z.object({
  id,
  /** `numbered` items render as an ordered list (numbering restarts after any other block). */
  kind: z.enum(['paragraph', 'bullet', 'numbered', 'heading']),
  /** Heading level when kind is "heading". */
  level: z.number().int().min(1).max(3).optional(),
  runs: z.array(textRunSchema),
  /** Item-level AI binding (one bullet / requirement / action item). */
  ai: aiBindingSchema.optional(),
});

/** A newer AI version waiting for the user to accept it (the user had edited this content). */
export const pendingAiSchema = z.object({
  text: z.string(),
  /** Content hash of the new AI text (see `contentHash`); becomes the merge base on accept/dismiss. */
  hash: z.string().min(1).max(64),
  /** ISO time the update arrived. */
  at: z.string(),
  /** The new AI content as blocks (with item bindings), applied on accept. */
  blocks: z.array(textBlockSchema).optional(),
  /** What triggered the update, e.g. the meeting id that was processed. */
  source: z.string().max(200).optional(),
});

export const textStyleSchema = z.object({
  /** Points. */
  fontSize: z.number().positive().max(200),
  /** Unitless multiple of the font size. */
  lineHeight: z.number().positive().max(4),
  color,
  fontWeight: z.union([z.literal(400), z.literal(700)]),
  align: z.enum(['left', 'center', 'right', 'justify']),
  /** CSS letter spacing in em. */
  letterSpacing: z.number().min(-0.2).max(1).optional(),
  uppercase: z.boolean().optional(),
  /** Keep line breaks inside paragraphs (transcripts). */
  preWrap: z.boolean().optional(),
});

const elementBase = {
  id,
  /** Millimetres from the page's top-left corner. */
  x: mm,
  y: mm,
  w: mm.nonnegative(),
  h: mm.nonnegative(),
  /** Degrees, clockwise. */
  rotation: z.number().min(-360).max(360).optional(),
  opacity: z.number().min(0).max(1).optional(),
  /** Hidden elements stay in the document but are not printed. */
  hidden: z.boolean().optional(),
  /** Where the content came from. */
  source: z.enum(['ai', 'user', 'template']),
  /** Element-level AI binding (whole section box). */
  ai: aiBindingSchema.optional(),
  /** True once the user changed AI content; AI sync then never overwrites it silently. */
  userEdited: z.boolean().optional(),
  /** Locked elements are never moved by layout nor changed by AI sync. */
  locked: z.boolean().optional(),
  pendingAi: pendingAiSchema.optional(),
  /**
   * Generated layout group: the section or part key a heading, rule or body belongs to (e.g.
   * `meeting.decisions`, `project.m.<meetingId>`). AI sync uses it to find and insert sections.
   */
  group: z.string().max(200).optional(),
};

export const textElementSchema = z.object({
  ...elementBase,
  type: z.literal('text'),
  role: z.enum(['brand', 'title', 'subtitle', 'heading', 'body', 'footer', 'free']).optional(),
  style: textStyleSchema,
  blocks: z.array(textBlockSchema),
  /** Grow the box (and continue onto the next page) when the text does not fit. */
  autoGrow: z.boolean().optional(),
  /** Set on boxes split across pages: same `chain`, increasing `part`. */
  flow: z.object({ chain: id, part: z.number().int().nonnegative() }).optional(),
});

export const imageSourceSchema = z.discriminatedUnion('kind', [
  /** Uploaded file (PdfAsset); the renderer resolves it to a signed URL or data URL. */
  z.object({ kind: z.literal('asset'), assetId: id }),
  z.object({ kind: z.literal('url'), url: z.string().url() }),
  z.object({ kind: z.literal('data'), dataUrl: z.string().regex(/^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,/) }),
]);

export const imageElementSchema = z.object({
  ...elementBase,
  type: z.literal('image'),
  src: imageSourceSchema,
  fit: z.enum(['contain', 'cover', 'fill']),
  alt: z.string().optional(),
  radius: mm.nonnegative().optional(),
});

/** The organisation logo; the image comes from the theme so changing the logo updates every page. */
export const logoElementSchema = z.object({
  ...elementBase,
  type: z.literal('logo'),
  fit: z.enum(['contain', 'cover']),
});

export const shapeElementSchema = z.object({
  ...elementBase,
  type: z.literal('shape'),
  shape: z.enum(['rect', 'ellipse', 'line']),
  fill: color.optional(),
  stroke: color.optional(),
  /** Millimetres. For a line this is its thickness. */
  strokeWidth: mm.nonnegative().optional(),
  radius: mm.nonnegative().optional(),
});

export const tableCellSchema = z.object({ runs: z.array(textRunSchema) });

export const tableElementSchema = z.object({
  ...elementBase,
  type: z.literal('table'),
  /** Column widths as fractions (normalised when rendered). */
  columns: z.array(z.number().positive()).min(1).max(20),
  rows: z.array(z.object({ id, cells: z.array(tableCellSchema) })),
  headerRow: z.boolean(),
  style: textStyleSchema,
  borderColor: color,
  headerFill: color.optional(),
});

export const pageElementSchema = z.discriminatedUnion('type', [
  textElementSchema,
  imageElementSchema,
  logoElementSchema,
  shapeElementSchema,
  tableElementSchema,
]);

export const pageSchema = z.object({
  id,
  /** Millimetres; A4 portrait by default. */
  w: mm.positive(),
  h: mm.positive(),
  background: color.optional(),
  /** Paint order: later elements are on top. */
  elements: z.array(pageElementSchema),
});

export const docThemeSchema = z.object({
  fontFamily: z.string().min(1),
  primary: color,
  text: color,
  muted: color,
  faint: color,
  rule: color,
  /** Organisation accent colour (cover bars, highlights); falls back to `primary`. */
  accent: color.optional(),
  /** Organisation logo used by logo elements. */
  logo: imageSourceSchema.optional(),
  /** Page margins in millimetres (used by auto-layout). */
  margin: z.object({ top: mm, right: mm, bottom: mm, left: mm }),
});

export const pageDocSchema = z.object({
  schemaVersion: z.literal(PAGE_DOC_SCHEMA_VERSION),
  id,
  title: z.string(),
  /** Suggested PDF file name without extension. */
  fileTitle: z.string(),
  scope: z.object({ kind: docScopeKindSchema, id: z.string() }),
  audience: docAudienceSchema,
  language: docLanguageSchema,
  theme: docThemeSchema,
  pages: z.array(pageSchema).min(1),
  /** AI section keys the user deleted; AI sync never brings them back. */
  deletedKeys: z.array(z.string().max(200)).max(2000).optional(),
  /**
   * Sections switched off in the "Sections" panel: kept out of the pages (so they are not printed and
   * the rest closes up) with their elements (y relative to the section start) and the section they
   * follow, so switching them on again puts them back. AI sync leaves them alone.
   */
  hiddenSections: z
    .record(z.string().max(200), z.object({ after: z.string().max(200).nullable(), elements: z.array(pageElementSchema).max(500) }))
    .optional(),
  meta: z
    .object({
      createdAt: z.string().optional(),
      updatedAt: z.string().optional(),
      /** Which generator produced the AI content, e.g. `meeting@1`. */
      generator: z.string().optional(),
      /** Translations of generated text by hash of the source text, reused by AI sync. */
      translationMemory: z.record(z.string(), z.string()).optional(),
      /** ISO time of the last AI sync that changed this document. */
      syncedAt: z.string().optional(),
    })
    .optional(),
});

export type DocAudience = z.infer<typeof docAudienceSchema>;
export type DocScopeKind = z.infer<typeof docScopeKindSchema>;
export type TextRun = z.infer<typeof textRunSchema>;
export type AiBinding = z.infer<typeof aiBindingSchema>;
export type PendingAi = z.infer<typeof pendingAiSchema>;
export type TextBlock = z.infer<typeof textBlockSchema>;
export type TextStyle = z.infer<typeof textStyleSchema>;
export type TextElement = z.infer<typeof textElementSchema>;
export type ImageSource = z.infer<typeof imageSourceSchema>;
export type ImageElement = z.infer<typeof imageElementSchema>;
export type LogoElement = z.infer<typeof logoElementSchema>;
export type ShapeElement = z.infer<typeof shapeElementSchema>;
export type TableElement = z.infer<typeof tableElementSchema>;
export type PageElement = z.infer<typeof pageElementSchema>;
export type DocPage = z.infer<typeof pageSchema>;
export type DocTheme = z.infer<typeof docThemeSchema>;
export type PageDoc = z.infer<typeof pageDocSchema>;

/** Validates stored JSON, upgrading older versions first. Throws a ZodError when invalid. */
export function parsePageDoc(raw: unknown): PageDoc {
  return pageDocSchema.parse(migratePageDoc(raw));
}

/** Like [parsePageDoc] but returns the result instead of throwing. */
export function safeParsePageDoc(raw: unknown) {
  return pageDocSchema.safeParse(migratePageDoc(raw));
}

/** Upgrades older stored documents to the current version. Version 1 is the first. */
export function migratePageDoc(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const doc = raw as { schemaVersion?: unknown };
  if (doc.schemaVersion === undefined) return { ...doc, schemaVersion: PAGE_DOC_SCHEMA_VERSION };
  return doc;
}
