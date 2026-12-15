export type AiProviderKey = 'gemini';

export type MeetingLanguage = 'auto' | 'en' | 'hi' | 'hinglish';

export const MEETING_LANGUAGES: { key: MeetingLanguage; label: string }[] = [
  { key: 'auto', label: 'Auto detect' },
  { key: 'en', label: 'English' },
  { key: 'hi', label: 'Hindi' },
  { key: 'hinglish', label: 'Hinglish' },
];

export const TRANSCRIPT_LANGUAGES = ['en', 'hi', 'hinglish'] as const;

export const AI_PROVIDERS = {
  gemini: {
    key: 'gemini',
    label: 'Google Gemini',
    defaultModel: 'gemini-3.8-flash',
    keyHelpUrl: 'https://aistudio.google.com/apikey',
    fallbackModels: ['gemini-3.5-transcribe', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'],
    transcriptionModel: 'gemini-3.5-transcribe',
  },
} as const;

export interface AiSettingsState {
  provider: AiProviderKey;
  apiKeys: Partial<Record<AiProviderKey, string>>;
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

export interface TranscriptSpeakerMapEntry {
  label: string;
  displayName: string;
  type: 'user' | 'lead' | 'custom';
  refId: string | null;
}

export interface TranscriptData {
  language?: string;
  speakers?: string[];
  segments: TranscriptSegment[];
  fullText: string;
  voiceAnalysis?: VoiceAnalysisData;
  speakerMap?: Record<string, TranscriptSpeakerMapEntry>;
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

export interface MeetingGapItem {
  id: string;
  title: string;
  detail: string;
  severity: 'high' | 'medium' | 'low';
  includeInPdf?: boolean;
}

export interface MeetingImprovementItem {
  id: string;
  title: string;
  detail: string;
  impact?: string;
  includeInPdf?: boolean;
}

export interface MeetingFollowUpQuestion {
  id: string;
  question: string;
  reason?: string;
  category?: string;
  answer?: string;
  remarks?: string;
  answeredBy?: 'team' | 'client';
  answeredAt?: string;
  includeInPdf?: boolean;
}

export interface MeetingInsightsPdfOptions {
  includeGaps: boolean;
  includeImprovements: boolean;
  includeUnansweredQuestions: boolean;
  includeAnsweredQa: boolean;
}

export interface MeetingInsightsData {
  gaps: MeetingGapItem[];
  improvements: MeetingImprovementItem[];
  followUpQuestions: MeetingFollowUpQuestion[];
  clientExtraRemarks?: string;
  pdfOptions: MeetingInsightsPdfOptions;
  qaShareToken?: string;
  generatedAt?: string;
}

/** One thing the client asked for, with how to deliver it. */
export interface ClientAsk {
  id: string;
  title: string;
  status: 'confirmed' | 'suggested';
  priority: 'high' | 'medium' | 'low';
  /** The client's words, checked against the transcript. Empty when they could not be matched. */
  quote: string;
  time: string;
  speaker: string;
  howItShouldWork: string[];
  look: string;
  weShould: string[];
  unclear: string[];
  worried: boolean;
  worryNote: string;
}

export interface ClientAsksData {
  status: 'generating' | 'ready' | 'failed';
  asks: ClientAsk[];
  /** Time ranges of the meeting that could not be read. */
  missed?: string[];
  error?: string;
  startedAt?: string;
  generatedAt?: string;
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
  insights?: MeetingInsightsData;
  clientAsks?: ClientAsksData;
  /** Stable ids of the list items, aligned with each list (see lib/ai/item-ids.ts). */
  itemIds?: Partial<Record<string, string[]>>;
}
