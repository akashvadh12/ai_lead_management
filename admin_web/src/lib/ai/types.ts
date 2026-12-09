export type AiProviderKey = 'gemini' | 'openai' | 'anthropic' | 'groq' | 'grok' | 'custom';

export type MeetingLanguage = 'auto' | 'en' | 'hi' | 'hinglish';

export const MEETING_LANGUAGES: { key: MeetingLanguage; label: string }[] = [
  { key: 'auto', label: 'Auto detect' },
  { key: 'en', label: 'English' },
  { key: 'hi', label: 'Hindi' },
  { key: 'hinglish', label: 'Hinglish' },
];

export const TRANSCRIPT_LANGUAGES = ['en', 'hi', 'hinglish'] as const;

export interface AiProviderMeta {
  key: AiProviderKey;
  label: string;
  defaultModel: string;
  defaultBaseUrl: string;
  keyHelpUrl: string;
  fallbackModels: readonly string[];
  supportsAudioTranscription: boolean;
  speechToTextModel: string | null;
}

export const AI_PROVIDERS: Record<AiProviderKey, AiProviderMeta> = {
  gemini: {
    key: 'gemini',
    label: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    defaultBaseUrl: '',
    keyHelpUrl: 'https://aistudio.google.com/apikey',
    fallbackModels: [
      'gemini-2.5-flash',
      'gemini-2.5-pro',
      'gemini-2.5-flash-lite',
      'gemini-flash-latest',
      'gemini-pro-latest',
    ],
    supportsAudioTranscription: true,
    speechToTextModel: null,
  },
  openai: {
    key: 'openai',
    label: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    defaultBaseUrl: 'https://api.openai.com/v1',
    keyHelpUrl: 'https://platform.openai.com/api-keys',
    fallbackModels: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'o3-mini'],
    supportsAudioTranscription: true,
    speechToTextModel: 'whisper-1',
  },
  anthropic: {
    key: 'anthropic',
    label: 'Anthropic (Claude)',
    defaultModel: 'claude-sonnet-4-20250514',
    defaultBaseUrl: 'https://api.anthropic.com',
    keyHelpUrl: 'https://console.anthropic.com/settings/keys',
    fallbackModels: [
      'claude-sonnet-4-20250514',
      'claude-3-5-haiku-latest',
      'claude-3-5-sonnet-latest',
      'claude-3-opus-latest',
    ],
    supportsAudioTranscription: false,
    speechToTextModel: null,
  },
  groq: {
    key: 'groq',
    label: 'Groq',
    defaultModel: 'llama-3.3-70b-versatile',
    defaultBaseUrl: 'https://api.groq.com/openai/v1',
    keyHelpUrl: 'https://console.groq.com/keys',
    fallbackModels: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'openai/gpt-oss-20b',
      'qwen/qwen3-32b',
    ],
    supportsAudioTranscription: true,
    speechToTextModel: 'whisper-large-v3-turbo',
  },
  grok: {
    key: 'grok',
    label: 'Grok (xAI)',
    defaultModel: 'grok-2-latest',
    defaultBaseUrl: 'https://api.x.ai/v1',
    keyHelpUrl: 'https://console.x.ai/',
    fallbackModels: ['grok-2-latest', 'grok-2', 'grok-beta'],
    supportsAudioTranscription: false,
    speechToTextModel: null,
  },
  custom: {
    key: 'custom',
    label: 'Custom (OpenAI-compatible)',
    defaultModel: 'gpt-4o-mini',
    defaultBaseUrl: '',
    keyHelpUrl: '',
    fallbackModels: ['gpt-4o-mini', 'llama3.2', 'qwen2.5'],
    supportsAudioTranscription: true,
    speechToTextModel: 'whisper-1',
  },
};

export interface AiSettingsState {
  provider: AiProviderKey;
  apiKeys: Partial<Record<AiProviderKey, string>>;
  baseUrl: string;
  transcriptionModel: string;
  analysisModel: string;
}

export interface TranscriptSegment {
  start: string;
  end?: string;
  speaker: string;
  text: string;
}

export interface VoiceSpeakerStat {
  speaker: string;
  role?: string;
  tone?: string;
  talkSharePercent?: number;
  notes?: string;
}

export interface VoiceAnalysisData {
  overallMood?: string;
  energy?: string;
  speakers?: VoiceSpeakerStat[];
  notes?: string;
}

export interface TranscriptData {
  language?: string;
  speakers?: string[];
  segments: TranscriptSegment[];
  fullText: string;
  voiceAnalysis?: VoiceAnalysisData;
}

export interface RequirementItem {
  title: string;
  description?: string;
  category: string;
  status: 'confirmed' | 'suggested';
  priority?: 'high' | 'medium' | 'low';
}

export interface ActionItem {
  task: string;
  owner?: string;
  dueDate?: string;
}

export interface MeetingAnalysisData {
  title: string;
  summary: string;
  keyPoints: string[];
  sentiment: {
    overall: 'positive' | 'neutral' | 'negative' | 'mixed';
    clientTone?: string;
    engagement?: string;
    notes?: string;
  };
  projectOverview?: string;
  clientObjectives?: string[];
  requirements: RequirementItem[];
  designPreferences?: string[];
  technologyStack?: string[];
  integrations?: string[];
  budget?: { discussed?: boolean; amount?: number | null; currency?: string; notes?: string };
  timeline?: { notes?: string; deadline?: string };
  deliverables?: string[];
  decisions: string[];
  actionItems: ActionItem[];
  pendingQuestions: string[];
  risks?: string[];
  dependencies?: string[];
  scopeChanges?: string[];
}
