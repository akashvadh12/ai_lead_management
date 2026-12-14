import 'server-only';
import type { CanonicalMeetingLanguage } from '../../../lib/ai/gemini-models.ts';
import { getGeminiClient } from './client.ts';
import {
  decideAudioPreFlightCore,
  decideOverviewRefreshCore,
  decidePlanTierCore,
  decideTranscriptRoutingCore,
  type AudioPreFlightDecision,
  type DecisionCaller,
  type OverviewRefreshDecision,
  type PlanTierDecision,
  type TranscriptRoutingDecision,
} from './decisions-core.ts';

const sdkCaller: DecisionCaller = (apiKey, params, options) => {
  const client = getGeminiClient(apiKey);
  return client.decisions.create(params, options);
};

export async function decideAudioPreFlight(opts: {
  keys: string[];
  audioUri?: string;
  audioBase64?: string;
  mimeType: string;
  requestedLanguage?: 'auto' | CanonicalMeetingLanguage;
}): Promise<AudioPreFlightDecision> {
  return decideAudioPreFlightCore({ ...opts, caller: sdkCaller });
}

export async function decideTranscriptRouting(opts: {
  keys: string[];
  transcriptText: string;
  requestedLanguage?: 'auto' | CanonicalMeetingLanguage;
}): Promise<TranscriptRoutingDecision> {
  return decideTranscriptRoutingCore({ ...opts, caller: sdkCaller });
}

export async function decidePlanTier(opts: {
  keys: string[];
  payloadSummary: string;
  hasPreviousPlan: boolean;
}): Promise<PlanTierDecision> {
  return decidePlanTierCore({ ...opts, caller: sdkCaller });
}

export async function decideOverviewRefresh(opts: {
  keys: string[];
  existingOverview: string;
  newAnalysisSummary: string;
}): Promise<OverviewRefreshDecision> {
  return decideOverviewRefreshCore({ ...opts, caller: sdkCaller });
}
