import 'server-only';
import { z } from 'zod';
import { AI_PROVIDERS, type AiProviderKey } from '../../lib/ai/types.ts';
import type { AuthContext } from '../auth/context.ts';
import { decryptSecret, encryptSecret, maskSecret } from '../crypto/secrets.ts';
import { ensureUserProfileRow, gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { ALLOWED_AI_PROVIDERS, buildMaskedAiSettings } from '../ai/mask.ts';
import {
  analyzeTranscriptServer,
  chatWithProvider,
  convertTranscriptLanguageServer,
  generateProjectOverviewServer,
  listProviderModelsServer,
  type ResolvedAiExecutionConfig,
} from '../ai/provider.ts';

const providerEnum = z.enum(['gemini', 'openai', 'anthropic', 'groq', 'grok', 'custom']);

export const updateAiSettingsSchema = z.object({
  provider: providerEnum.optional(),
  baseUrl: z.string().trim().max(500).optional(),
  transcriptionModel: z.string().trim().max(120).optional(),
  analysisModel: z.string().trim().max(120).optional(),
  speechModel: z.string().trim().max(120).optional(),
});

export const saveProviderKeySchema = z.object({
  apiKey: z.string().trim().min(4).max(500),
});

export const probeModelsSchema = z.object({
  provider: providerEnum,
  baseUrl: z.string().trim().max(500).optional(),
  candidateApiKey: z.string().trim().max(500).optional(),
});

export const analyzeAiSchema = z.discriminatedUnion('task', [
  z.object({
    task: z.literal('test'),
    provider: providerEnum.optional(),
    baseUrl: z.string().trim().max(500).optional(),
    model: z.string().trim().max(120).optional(),
    candidateApiKey: z.string().trim().max(500).optional(),
  }),
  z.object({
    task: z.literal('transcribe_text'),
    transcriptText: z.string().trim().min(1).max(200000),
    language: z.enum(['auto', 'en', 'hi', 'hinglish']).default('en'),
    projectName: z.string().optional(),
    projectDescription: z.string().optional(),
    leadName: z.string().optional(),
    existingOverview: z.string().optional(),
  }),
  z.object({
    task: z.literal('convert_transcript'),
    segments: z.array(
      z.object({
        start: z.string(),
        end: z.string().optional(),
        speaker: z.string(),
        text: z.string(),
      }),
    ),
    targetLanguage: z.enum(['en', 'hi', 'hinglish']),
  }),
  z.object({
    task: z.literal('project_overview'),
    project: z.record(z.unknown()),
    analyses: z.array(z.record(z.unknown())),
  }),
]);

interface SqlAiUserRow {
  userProfile: {
    aiProvider: string;
    aiBaseUrl: string;
    aiTranscriptionModel: string;
    aiAnalysisModel: string;
    aiSpeechModel: string;
  } | null;
  userSecretKeys: Array<{
    provider: string;
    encryptedKey: string;
    iv: string;
    salt: string;
    authTag: string;
    keyVersion: number;
    updatedAt: string;
  }>;
}

async function loadProfileAndSecrets(uid: string): Promise<SqlAiUserRow> {
  return gqlRead<SqlAiUserRow>(
    `query ServerLoadAiProfile($uid: String!) {
      userProfile(key: { uid: $uid }) {
        aiProvider aiBaseUrl aiTranscriptionModel aiAnalysisModel aiSpeechModel
      }
      userSecretKeys(where: { userUid: { eq: $uid } }) {
        provider encryptedKey iv salt authTag keyVersion updatedAt
      }
    }`,
    { uid },
  );
}

export async function getAiSettingsMasked(ctx: AuthContext) {
  await ensureUserProfileRow(ctx.uid, { email: ctx.email, name: ctx.name });
  const res = await loadProfileAndSecrets(ctx.uid);
  const decrypted: Array<{
    provider: string;
    plaintext: string;
    keyVersion: number;
    updatedAt?: string;
  }> = [];

  for (const row of res.userSecretKeys ?? []) {
    try {
      decrypted.push({
        provider: row.provider,
        plaintext: decryptSecret(row, ctx.uid),
        keyVersion: row.keyVersion,
        updatedAt: row.updatedAt,
      });
    } catch {
      // Ignore unreadable rows gracefully
    }
  }

  return buildMaskedAiSettings({
    provider: res.userProfile?.aiProvider || 'gemini',
    baseUrl: res.userProfile?.aiBaseUrl || '',
    transcriptionModel: res.userProfile?.aiTranscriptionModel || 'gemini-2.5-flash',
    analysisModel: res.userProfile?.aiAnalysisModel || 'gemini-2.5-flash',
    speechModel: res.userProfile?.aiSpeechModel || '',
    decryptedKeys: decrypted,
  });
}

export async function updateAiSettingsPreferences(
  ctx: AuthContext,
  input: z.infer<typeof updateAiSettingsSchema>,
) {
  await ensureUserProfileRow(ctx.uid, { email: ctx.email, name: ctx.name });
  const vars: Record<string, unknown> = { uid: ctx.uid };
  if (input.provider !== undefined) vars.aiProvider = input.provider;
  if (input.baseUrl !== undefined) vars.aiBaseUrl = input.baseUrl;
  if (input.transcriptionModel !== undefined) vars.aiTranscriptionModel = input.transcriptionModel;
  if (input.analysisModel !== undefined) vars.aiAnalysisModel = input.analysisModel;
  if (input.speechModel !== undefined) vars.aiSpeechModel = input.speechModel;

  await gqlWrite(
    `mutation ServerUpdateAiPrefs(
      $uid: String!
      $aiProvider: String
      $aiBaseUrl: String
      $aiTranscriptionModel: String
      $aiAnalysisModel: String
      $aiSpeechModel: String
    ) {
      userProfile_update(
        key: { uid: $uid }
        data: {
          aiProvider: $aiProvider
          aiBaseUrl: $aiBaseUrl
          aiTranscriptionModel: $aiTranscriptionModel
          aiAnalysisModel: $aiAnalysisModel
          aiSpeechModel: $aiSpeechModel
          updatedAt_expr: "request.time"
        }
      )
    }`,
    vars,
  );
  return getAiSettingsMasked(ctx);
}

export async function saveEncryptedProviderKey(
  ctx: AuthContext,
  providerRaw: string,
  apiKey: string,
) {
  const provider = providerRaw.toLowerCase();
  if (!ALLOWED_AI_PROVIDERS.includes(provider as AiProviderKey)) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Unsupported provider: ${provider}`);
  }
  await ensureUserProfileRow(ctx.uid, { email: ctx.email, name: ctx.name });
  const encrypted = encryptSecret(apiKey, ctx.uid);

  await gqlWrite(
    `mutation ServerUpsertSecret(
      $userUid: String!
      $provider: String!
      $encryptedKey: String!
      $iv: String!
      $salt: String!
      $authTag: String!
      $keyVersion: Int!
    ) {
      userSecretKey_upsert(
        data: {
          userUid: $userUid
          provider: $provider
          encryptedKey: $encryptedKey
          iv: $iv
          salt: $salt
          authTag: $authTag
          keyVersion: $keyVersion
          updatedAt_expr: "request.time"
        }
      )
    }`,
    {
      userUid: ctx.uid,
      provider,
      ...encrypted,
    },
  );

  return { provider, configured: true, masked: maskSecret(apiKey), keyVersion: encrypted.keyVersion };
}

export async function deleteProviderKey(ctx: AuthContext, providerRaw: string) {
  const provider = providerRaw.toLowerCase();
  if (!ALLOWED_AI_PROVIDERS.includes(provider as AiProviderKey)) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Unsupported provider: ${provider}`);
  }
  await gqlWrite(
    `mutation ServerDeleteSecret($uid: String!, $provider: String!) {
      userSecretKey_delete(key: { userUid: $uid, provider: $provider })
    }`,
    { uid: ctx.uid, provider },
  );
  return { provider, configured: false };
}

export async function resolveServerAiConfigForUser(
  uid: string,
  overrides: { provider?: AiProviderKey; baseUrl?: string; candidateApiKey?: string; model?: string } = {},
): Promise<ResolvedAiExecutionConfig> {
  const res = await loadProfileAndSecrets(uid);
  const profileProvider = res.userProfile?.aiProvider;
  const provider: AiProviderKey =
    overrides.provider ??
    (ALLOWED_AI_PROVIDERS.includes(profileProvider as AiProviderKey)
      ? (profileProvider as AiProviderKey)
      : 'gemini');

  let apiKey = overrides.candidateApiKey?.trim() || '';
  if (!apiKey) {
    const secretRow = (res.userSecretKeys ?? []).find((r) => r.provider === provider);
    if (secretRow) {
      try {
        apiKey = decryptSecret(secretRow, uid);
      } catch {
        throw new ApiError(500, 'INTERNAL_ERROR', `Failed to decrypt stored key for ${provider}.`);
      }
    }
  }
  if (!apiKey && provider === 'gemini') {
    apiKey = (process.env.GEMINI_API_KEY || '').trim();
  }
  if (!apiKey) {
    throw new ApiError(400, 'VALIDATION_ERROR', `Configure a BYOK API key for ${AI_PROVIDERS[provider].label} first.`);
  }

  return {
    provider,
    apiKey,
    baseUrl: overrides.baseUrl ?? res.userProfile?.aiBaseUrl ?? '',
    transcriptionModel:
      res.userProfile?.aiTranscriptionModel || AI_PROVIDERS[provider].defaultModel,
    analysisModel:
      overrides.model || res.userProfile?.aiAnalysisModel || AI_PROVIDERS[provider].defaultModel,
  };
}

export async function probeProviderModels(
  ctx: AuthContext,
  input: z.infer<typeof probeModelsSchema>,
) {
  const cfg = await resolveServerAiConfigForUser(ctx.uid, {
    provider: input.provider,
    baseUrl: input.baseUrl,
    candidateApiKey: input.candidateApiKey,
  });
  const models = await listProviderModelsServer(cfg);
  return { provider: cfg.provider, models };
}

export async function runServerAiAnalyze(
  ctx: AuthContext,
  input: z.infer<typeof analyzeAiSchema>,
) {
  if (input.task === 'test') {
    const cfg = await resolveServerAiConfigForUser(ctx.uid, {
      provider: input.provider,
      baseUrl: input.baseUrl,
      candidateApiKey: input.candidateApiKey,
      model: input.model,
    });
    const reply = await chatWithProvider({
      cfg,
      model: cfg.analysisModel,
      system: 'You are a connectivity probe.',
      user: 'Reply with the single word OK.',
    });
    return { reply: reply.slice(0, 60), provider: cfg.provider, model: cfg.analysisModel };
  }

  const cfg = await resolveServerAiConfigForUser(ctx.uid);

  if (input.task === 'transcribe_text') {
    const analysis = await analyzeTranscriptServer({
      cfg,
      transcriptText: input.transcriptText,
      language: input.language,
      context: {
        projectName: input.projectName,
        projectDescription: input.projectDescription,
        leadName: input.leadName,
        existingOverview: input.existingOverview,
      },
    });
    return { analysis, provider: cfg.provider, analysisModel: cfg.analysisModel };
  }

  if (input.task === 'convert_transcript') {
    const segments = await convertTranscriptLanguageServer({
      cfg,
      segments: input.segments,
      targetLanguage: input.targetLanguage,
    });
    return { segments };
  }

  const overview = await generateProjectOverviewServer({
    cfg,
    project: input.project,
    analyses: input.analyses,
  });
  return { overview };
}
