/**
 * Shared LangChain Google GenAI runner with automatic multi-key failover
 * and model fallback.
 *
 * Wraps `ChatGoogleGenerativeAI` from `@langchain/google-genai` so every
 * LangGraph node benefits from:
 *   1. User BYOK multi-key backup chain + platform env keys
 *   2. Automatic failover on 429 / quota / invalid key errors
 *   3. Model fallback chain (`gemini-2.5-flash` etc.)
 *   4. Strict Zod structured output parsing
 */
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import type { ZodType } from 'zod';
import { GEMINI_FAST_MODEL } from '../../../lib/ai/gemini-models.ts';
import {
  buildKeyChain,
  isKeyError,
  isQuotaError,
  keyChainExhaustedError,
} from '../gemini/key-chain.ts';
import type { AiTraceHandle } from './langfuse.ts';

export interface LangChainJsonOptions<T> {
  keys: string[];
  model?: string;
  fallbackModels?: string[];
  system: string;
  prompt: string;
  schema: ZodType<T>;
  temperature?: number;
  maxOutputTokens?: number;
  trace?: AiTraceHandle;
  traceName?: string;
}

export async function invokeLangChainJson<T>(
  opts: LangChainJsonOptions<T>,
): Promise<{ data: T; model: string }> {
  const chain = buildKeyChain(opts.keys);
  if (!chain.length) {
    throw new Error('No Gemini API key configured for LangChain runner.');
  }

  const primaryModel = opts.model?.trim() || GEMINI_FAST_MODEL;
  const models = Array.from(
    new Set([primaryModel, ...(opts.fallbackModels ?? [GEMINI_FAST_MODEL])].filter(Boolean)),
  );

  let lastError: unknown = null;
  let sawQuota = false;

  for (const apiKey of chain) {
    for (const modelName of models) {
      const startTime = new Date();
      try {
        const llm = new ChatGoogleGenerativeAI({
          apiKey,
          model: modelName,
          temperature: opts.temperature ?? 0.2,
          maxOutputTokens: opts.maxOutputTokens ?? 8192,
        });

        const structured = llm.withStructuredOutput(opts.schema);
        const result = await structured.invoke([
          new SystemMessage(opts.system),
          new HumanMessage(opts.prompt),
        ]);
        opts.trace?.generation({
          name: opts.traceName ?? 'langchain.structured',
          model: modelName,
          input: { systemChars: opts.system.length, promptChars: opts.prompt.length },
          output: result,
          startTime,
          endTime: new Date(),
        });
        return { data: result as T, model: modelName };
      } catch (err) {
        opts.trace?.generation({
          name: opts.traceName ?? 'langchain.structured',
          model: modelName,
          level: 'WARNING',
          statusMessage: err instanceof Error ? err.message : String(err),
          startTime,
          endTime: new Date(),
        });
        lastError = err;
        if (isQuotaError(err)) {
          sawQuota = true;
          // Try next model on same key, or next key if all models exhausted.
          continue;
        }
        if (isKeyError(err)) {
          // Key itself is invalid/revoked: jump straight to the next key.
          break;
        }
        // Transient/model error: try next model in fallback chain.
        continue;
      }
    }
  }

  throw keyChainExhaustedError(lastError, sawQuota);
}
