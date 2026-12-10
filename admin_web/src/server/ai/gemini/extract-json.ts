/**
 * Lenient JSON extraction (pure). Models occasionally wrap JSON in fences,
 * prepend prose or `<think>` blocks; structured output usually prevents it,
 * but the OpenAI-compatible and Anthropic paths still need this.
 */
export function extractJson<T = unknown>(raw: string): T {
  let text = (raw ?? '').trim();
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  if (fenced) text = fenced[1]!.trim();
  try {
    return JSON.parse(text) as T;
  } catch {
    // fall through to bracket scan
  }
  const firstObj = text.indexOf('{');
  const firstArr = text.indexOf('[');
  const starts = [firstObj, firstArr].filter((i) => i >= 0);
  if (!starts.length) throw new SyntaxError('Model response did not contain JSON.');
  const start = Math.min(...starts);
  const open = text[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === open) depth++;
    else if (ch === close) {
      depth--;
      if (depth === 0) return JSON.parse(text.slice(start, i + 1)) as T;
    }
  }
  throw new SyntaxError('Model response contained truncated JSON.');
}
