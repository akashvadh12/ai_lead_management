/** Prompts for writing and translating documents in Hindi, English or Hinglish (pure). */

export type DocPromptLanguage = 'en' | 'hi' | 'hinglish';

/** Output-language rule for generated documents (summaries, plans). */
export function documentLanguageInstruction(language: DocPromptLanguage): string {
  switch (language) {
    case 'hi':
      return 'Write in Hindi using Devanagari script. Proper nouns, brand names, product names, acronyms and code or technical identifiers (for example API, Flutter, Firebase) may stay in their original Latin letters; everything else must be Devanagari. Numbers and dates keep their digits.';
    case 'hinglish':
      return 'Write in Hinglish: natural Hindi and English mixed, in Roman (Latin) script only, exactly as Indian business teams write it (for example "Client ke saath meeting ke baad API integration finalize karna hai"). Never use Devanagari. Keep technical and business terms in English.';
    default:
      return 'Write in clear English.';
  }
}

export function documentTranslateSystemPrompt(language: DocPromptLanguage): string {
  return `You translate text snippets of a software-agency business document (meeting insights or a project plan) for clients and teams in India.
${documentLanguageInstruction(language)}
Rules:
- Keep the meaning exactly. Do not summarise, shorten, explain or add anything.
- Keep names of people, companies, products and technologies, numbers, currencies, dates, URLs, ids (such as T1.2) and emoji unchanged.
- Keep line breaks and any leading "- " or "• " markers in place.
- If a snippet is already in the requested language and script, return it unchanged.
You receive a JSON array of {"id": "...", "text": "..."}. Reply with a single JSON object only:
{"items":[{"id":"...","text":"translated text"}]} with exactly one entry per input and the same ids.`;
}

export const TRANSLATE_TEXTS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: { id: { type: 'STRING' }, text: { type: 'STRING' } },
        required: ['id', 'text'],
      },
    },
  },
  required: ['items'],
};

/** Rule appended to the plan prompt so the plan is written in [language] while keys and enums stay English. */
export function planLanguageRule(language: DocPromptLanguage): string {
  if (language === 'en') return '';
  return `OUTPUT LANGUAGE: ${documentLanguageInstruction(language)}
Apply this to every free-text value (title, summary, objectives, phase names and descriptions, milestone titles, task titles and descriptions, deliverables, risks, mitigations, assumptions, openQuestions, notes). Keep the JSON structure and keys exactly as in the schema, and keep these values in English: task ids (T1.1), priority, impact and likelihood (high|medium|low), task status (todo|in_progress|done|blocked) and ISO dates (yyyy-mm-dd). Person names stay as they are.`;
}
