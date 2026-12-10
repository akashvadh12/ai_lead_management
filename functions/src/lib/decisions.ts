import type { Decisions } from "@google/genai";
import {
  GEMINI_DECISION_MODEL,
  clientFor,
  isQuotaOrKeyError,
  type CanonicalMeetingLanguage,
} from "./gemini";

export type DecisionCaller = (
  apiKey: string,
  params: Decisions.CreateDecisionRequest & { api_version?: string },
  options?: { timeout?: number; signal?: AbortSignal },
) => Promise<Decisions.CreateDecisionResponse>;

export interface AudioPreFlightDecision {
  hasSpeech: boolean;
  spokenLanguage: CanonicalMeetingLanguage;
  complexity: "light" | "standard" | "dense";
  usedDecisionModel: boolean;
}

const DEFAULT_TIMEOUT_MS = 4000;

function readNoul(answer: Decisions.Answer | undefined): { value: boolean; confidence: number } | null {
  if (!answer || answer.type !== "noul") return null;
  return { value: answer.noul >= 0.5, confidence: answer.confidence };
}

function readChoice<T extends string>(answer: Decisions.Answer | undefined, allowed: ReadonlyArray<T>): T | null {
  if (!answer || answer.type !== "choice") return null;
  return (allowed as ReadonlyArray<string>).includes(answer.choice) ? (answer.choice as T) : null;
}

export async function decideAudioPreFlightCore(opts: {
  keys: string[];
  caller: DecisionCaller;
  audioUri?: string;
  audioBase64?: string;
  mimeType: string;
  requestedLanguage?: "auto" | CanonicalMeetingLanguage;
  timeoutMs?: number;
}): Promise<AudioPreFlightDecision> {
  const requested = opts.requestedLanguage ?? "auto";
  const fallbackLanguage: CanonicalMeetingLanguage = requested === "auto" ? "en" : requested;
  const fallback: AudioPreFlightDecision = {
    hasSpeech: true,
    spokenLanguage: fallbackLanguage,
    complexity: "standard",
    usedDecisionModel: false,
  };
  if (!opts.audioUri && !opts.audioBase64) return fallback;

  const audioBlock: Decisions.DecisionInputContent = opts.audioUri
    ? { type: "audio", uri: opts.audioUri, mime_type: opts.mimeType }
    : { type: "audio", data: opts.audioBase64, mime_type: opts.mimeType };

  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  for (const key of opts.keys.filter(Boolean)) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await opts.caller(
        key,
        {
          api_version: "v1beta",
          model: GEMINI_DECISION_MODEL,
          input: [audioBlock],
          questions: {
            has_speech: {
              type: "noul",
              instructions: "Does this recording contain intelligible human speech (words or conversation)?",
            },
            spoken_language: {
              type: "choice",
              instructions: "Which language or script best represents the primary spoken audio?",
              criteria: {
                en: "Primarily English.",
                hi: "Pure or predominantly Hindi.",
                hinglish: "Mixed Hindi and English spoken together (Hinglish).",
              },
            },
            complexity: {
              type: "choice",
              instructions: "Classify the information density of this meeting recording.",
              criteria: {
                light: "Short greeting, brief check-in, or minimal project details.",
                standard: "Normal project meeting with moderate requirements.",
                dense: "Long or technical meeting with many requirements, integrations, or pricing.",
              },
            },
          },
        },
        { timeout: timeoutMs, signal: controller.signal },
      );
      if (!res?.answers) return fallback;
      const speech = readNoul(res.answers.has_speech);
      const hasSpeech = speech && !speech.value && speech.confidence >= 0.75 ? false : true;
      const detectedLang = readChoice(res.answers.spoken_language, ["en", "hi", "hinglish"]) ?? fallbackLanguage;
      const complexity = readChoice(res.answers.complexity, ["light", "standard", "dense"]) ?? "standard";
      return {
        hasSpeech,
        spokenLanguage: requested === "auto" ? detectedLang : requested,
        complexity,
        usedDecisionModel: true,
      };
    } catch (err) {
      if (isQuotaOrKeyError(err)) continue;
      return fallback;
    } finally {
      clearTimeout(timer);
    }
  }
  return fallback;
}

const sdkCaller: DecisionCaller = (apiKey, params, options) => clientFor(apiKey).decisions.create(params, options);

export async function decideAudioPreFlight(opts: {
  keys: string[];
  audioUri?: string;
  audioBase64?: string;
  mimeType: string;
  requestedLanguage?: "auto" | CanonicalMeetingLanguage;
}): Promise<AudioPreFlightDecision> {
  return decideAudioPreFlightCore({ ...opts, caller: sdkCaller });
}
