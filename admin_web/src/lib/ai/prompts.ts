import { MEETING_LANGUAGES, type MeetingLanguage } from './types';

function languageInstruction(language: MeetingLanguage): string {
  switch (language) {
    case 'en':
      return 'Write the transcript in English. If anyone speaks Hindi or another language, translate it faithfully into English.';
    case 'hi':
      return 'Write the whole transcript in Hindi using Devanagari script. Transliterate English words and names into Devanagari; translate any other language into Hindi.';
    case 'hinglish':
      return 'Write the whole transcript in Hinglish: Hindi and English mixed, in Roman (Latin) script exactly as spoken, keeping English words in English and writing Hindi words in Roman letters.';
    case 'auto':
      return 'Detect the language. It may be English, Hindi or Hinglish (mixed Hindi and English). Write Hinglish in Roman script, pure Hindi in Devanagari, English in English.';
  }
}

export function languageLabel(language: MeetingLanguage): string {
  return MEETING_LANGUAGES.find((l) => l.key === language)?.label ?? language;
}

export function transcriptionSystemPrompt(
  language: MeetingLanguage,
  attendeesBlock = '',
): string {
  const attendees = attendeesBlock.trim() ? `\n${attendeesBlock.trim()}\n` : '';
  return `You are a professional meeting transcriber for a software and digital agency in India.
Transcribe the audio faithfully, in the language and script requested below. Do not summarise, correct or invent anything.
${languageInstruction(language)}
Split the transcript into segments at each change of speaker or natural pause (at most about 30 seconds per segment).
For every segment give the start and end time from the beginning of the audio as MM:SS (or HH:MM:SS for recordings longer than an hour).
Label speakers consistently as "Speaker 1", "Speaker 2", ... If a speaker's name or role (for example the client) is clearly stated, use it instead, such as "Rahul (Client)".
${attendees}Mark unclear words as [inaudible]. If there is no speech, return an empty segments list.
Also describe the voices from the audio: overall mood, energy, each speaker's tone, likely role and approximate share of talking time (percent).
Reply ONLY with JSON matching this structure:
{
  "language": "English | Hindi | Hinglish | other",
  "speakers": ["Speaker 1"],
  "segments": [{"start": "00:00", "end": "00:15", "speaker": "Speaker 1", "text": "..."}],
  "voiceAnalysis": {
    "overallMood": "...",
    "energy": "low | medium | high",
    "speakers": [{"speaker": "Speaker 1", "role": "Client", "tone": "...", "talkSharePercent": 50, "notes": "..."}],
    "notes": "..."
  }
}`;
}

export function transcriptRewriteSystemPrompt(language: MeetingLanguage): string {
  return `You convert meeting transcript segments for a software and digital agency in India.
${languageInstruction(language)}
Keep the meaning exactly; do not summarise, correct or add anything. Keep names, numbers and technical terms.
You receive a JSON array of {"i": index, "text": "..."}. Reply with a single JSON object only:
{"segments":[{"i": index, "text": "converted text"}]} with one entry per input, same indexes.`;
}

export const ANALYSIS_SYSTEM_PROMPT = `You are a meeting intelligence analyst for a software and digital agency.
From a client meeting transcript, extract only information that is useful for the project. Do not simply summarise everything.
Rules:
- Write all output in clear English, even when the transcript is in Hindi or Hinglish. Keep names and product terms as spoken.
- A requirement is "confirmed" only when the client clearly asked for or agreed to it. Ideas, options, team suggestions, "maybe" or "we could" items are "suggested".
- Categorise requirements as functional, non_functional, technical, design, integration or feature_idea.
- Never invent facts. Use empty strings or empty lists for anything not discussed.
- Pending questions are open points that still need an answer from the client or the team, including sensible questions implied by the requirements.
- Action items name the owner and due date only when they were mentioned.
- Sentiment describes the client's attitude towards the project and the agency.
Reply ONLY with valid JSON containing keys:
title, summary, keyPoints, sentiment {overall (positive|neutral|negative|mixed), clientTone, engagement, notes}, projectOverview, clientObjectives, requirements [{title, description, category, status (confirmed|suggested), priority (high|medium|low)}], designPreferences, technologyStack, integrations, budget {discussed, amount, currency, notes}, timeline {notes, deadline}, deliverables, decisions, actionItems [{task, owner, dueDate}], pendingQuestions, risks, dependencies, scopeChanges.`;

export function buildAnalysisUserPrompt(opts: {
  transcript: string;
  language: MeetingLanguage;
  projectName?: string;
  projectDescription?: string;
  leadName?: string;
  existingOverview?: string;
}): string {
  const ctx = [
    opts.projectName ? `Project: ${opts.projectName}` : '',
    opts.leadName ? `Client / lead: ${opts.leadName}` : '',
    opts.projectDescription ? `Project description: ${opts.projectDescription}` : '',
    opts.existingOverview ? `Current project overview (from earlier meetings):\n${opts.existingOverview}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return `${ctx ? `Context:\n${ctx}\n\n` : ''}Meeting language hint: ${languageLabel(opts.language)}.
Analyse this meeting transcript:
"""
${opts.transcript}
"""`;
}

export const OVERVIEW_SYSTEM_PROMPT = `You maintain the consolidated overview of a client project for a software agency.
Merge the project details and all meeting analyses into one up-to-date overview. Later meetings override earlier ones when they conflict; note scope changes.
Write plain text (no Markdown symbols such as # or **). Use these section headings on their own lines, skipping empty sections:
Project
Client objectives
Scope and requirements (mark each as Confirmed or Suggested)
Design and technology
Integrations
Budget
Timeline and deliverables
Decisions
Open questions
Risks and dependencies
Use short "- " bullet lines under each heading. Do not invent anything. Keep it under 900 words.`;

export function buildOverviewUserPrompt(projectJson: string, analysesJson: string): string {
  return `Project details:\n${projectJson}\n\nMeeting analyses (oldest first):\n${analysesJson}\n\nWrite the consolidated project overview.`;
}

export const GEMINI_TRANSCRIPTION_SCHEMA = {
  type: 'OBJECT',
  properties: {
    language: { type: 'STRING' },
    speakers: { type: 'ARRAY', items: { type: 'STRING' } },
    segments: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          start: { type: 'STRING' },
          end: { type: 'STRING' },
          speaker: { type: 'STRING' },
          text: { type: 'STRING' },
        },
        required: ['start', 'speaker', 'text'],
      },
    },
    voiceAnalysis: {
      type: 'OBJECT',
      properties: {
        overallMood: { type: 'STRING' },
        energy: { type: 'STRING' },
        speakers: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              speaker: { type: 'STRING' },
              role: { type: 'STRING' },
              tone: { type: 'STRING' },
              talkSharePercent: { type: 'NUMBER' },
              notes: { type: 'STRING' },
            },
            required: ['speaker'],
          },
        },
        notes: { type: 'STRING' },
      },
    },
  },
  required: ['language', 'segments'],
};

export const GEMINI_ANALYSIS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    summary: { type: 'STRING' },
    keyPoints: { type: 'ARRAY', items: { type: 'STRING' } },
    sentiment: {
      type: 'OBJECT',
      properties: {
        overall: { type: 'STRING', enum: ['positive', 'neutral', 'negative', 'mixed'] },
        clientTone: { type: 'STRING' },
        engagement: { type: 'STRING' },
        notes: { type: 'STRING' },
      },
      required: ['overall'],
    },
    projectOverview: { type: 'STRING' },
    clientObjectives: { type: 'ARRAY', items: { type: 'STRING' } },
    requirements: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          description: { type: 'STRING' },
          category: {
            type: 'STRING',
            enum: ['functional', 'non_functional', 'technical', 'design', 'integration', 'feature_idea'],
          },
          status: { type: 'STRING', enum: ['confirmed', 'suggested'] },
          priority: { type: 'STRING', enum: ['high', 'medium', 'low'] },
        },
        required: ['title', 'category', 'status'],
      },
    },
    designPreferences: { type: 'ARRAY', items: { type: 'STRING' } },
    technologyStack: { type: 'ARRAY', items: { type: 'STRING' } },
    integrations: { type: 'ARRAY', items: { type: 'STRING' } },
    budget: {
      type: 'OBJECT',
      properties: {
        discussed: { type: 'BOOLEAN' },
        amount: { type: 'NUMBER', nullable: true },
        currency: { type: 'STRING' },
        notes: { type: 'STRING' },
      },
    },
    timeline: {
      type: 'OBJECT',
      properties: { notes: { type: 'STRING' }, deadline: { type: 'STRING' } },
    },
    deliverables: { type: 'ARRAY', items: { type: 'STRING' } },
    decisions: { type: 'ARRAY', items: { type: 'STRING' } },
    actionItems: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          task: { type: 'STRING' },
          owner: { type: 'STRING' },
          dueDate: { type: 'STRING' },
        },
        required: ['task'],
      },
    },
    pendingQuestions: { type: 'ARRAY', items: { type: 'STRING' } },
    risks: { type: 'ARRAY', items: { type: 'STRING' } },
    dependencies: { type: 'ARRAY', items: { type: 'STRING' } },
    scopeChanges: { type: 'ARRAY', items: { type: 'STRING' } },
  },
  required: ['title', 'summary', 'keyPoints', 'sentiment', 'requirements', 'decisions', 'actionItems', 'pendingQuestions'],
};
