import 'server-only';
import { z } from 'zod';
import { requireSuperadmin, type AuthContext } from '../auth/context.ts';
import { ensureUserProfileRow, gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { dcUuidSchema } from '../http/validation.ts';
import {
  evaluateMobileUpdate,
  normalizeVersionString,
  VERSION_REGEX,
  type MobilePlatform,
  type MobileUpdateCheckResult,
  type MobileVersionRecord,
} from './mobile_versions.logic.ts';

const DEFAULT_ANDROID_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.resiliencesoft.briefly_ai';

const versionStringSchema = z
  .string()
  .trim()
  .min(1, 'Version number is required')
  .max(40, 'Version number is too long')
  .refine((v) => VERSION_REGEX.test(v), {
    message: 'Use semantic version format like 1.0.0 or 1.0.1+24',
  })
  .transform(normalizeVersionString);

export const createMobileVersionSchema = z
  .object({
    version: versionStringSchema,
    androidEnabled: z.boolean().optional().default(true),
    iosEnabled: z.boolean().optional().default(true),
    releaseNotes: z.string().trim().max(4000).optional().default(''),
    forceUpdate: z.boolean().optional().default(false),
    isActive: z.boolean().optional().default(true),
  })
  .refine((v) => v.androidEnabled || v.iosEnabled, {
    message: 'Enable at least one platform (Android or iOS)',
  });

export const updateMobileVersionSchema = z.object({
  version: versionStringSchema.optional(),
  androidEnabled: z.boolean().optional(),
  iosEnabled: z.boolean().optional(),
  releaseNotes: z.string().trim().max(4000).optional(),
  forceUpdate: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const checkMobileVersionQuerySchema = z.object({
  platform: z.enum(['android', 'ios']),
  currentVersion: versionStringSchema,
});

interface RawMobileVersionRow {
  id: string;
  version: string;
  androidEnabled: boolean;
  iosEnabled: boolean;
  releaseNotes: string;
  forceUpdate: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MobileVersionsListResponse {
  items: MobileVersionRecord[];
  counts: {
    total: number;
    activeAndroid: number;
    activeIos: number;
    forcedUpdates: number;
  };
}

function mapRow(row: RawMobileVersionRow): MobileVersionRecord {
  return {
    id: row.id,
    version: normalizeVersionString(row.version),
    androidEnabled: Boolean(row.androidEnabled),
    iosEnabled: Boolean(row.iosEnabled),
    releaseNotes: row.releaseNotes ?? '',
    forceUpdate: Boolean(row.forceUpdate),
    isActive: Boolean(row.isActive),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function fetchAllVersions(): Promise<MobileVersionRecord[]> {
  const res = await gqlRead<{ mobileAppVersions: RawMobileVersionRow[] }>(`
    query ListMobileAppVersions {
      mobileAppVersions(orderBy: [{ createdAt: DESC }], limit: 500) {
        id
        version
        androidEnabled
        iosEnabled
        releaseNotes
        forceUpdate
        isActive
        createdAt
        updatedAt
      }
    }
  `);
  return (res.mobileAppVersions ?? []).map(mapRow);
}

async function fetchVersionById(id: string): Promise<MobileVersionRecord | null> {
  const res = await gqlRead<{ mobileAppVersion: RawMobileVersionRow | null }>(
    `
      query GetMobileAppVersion($id: UUID!) {
        mobileAppVersion(id: $id) {
          id
          version
          androidEnabled
          iosEnabled
          releaseNotes
          forceUpdate
          isActive
          createdAt
          updatedAt
        }
      }
    `,
    { id },
  );
  return res.mobileAppVersion ? mapRow(res.mobileAppVersion) : null;
}

function isUniqueViolation(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /unique|duplicate|already exists/i.test(msg);
}

export async function listMobileVersions(ctx: AuthContext): Promise<MobileVersionsListResponse> {
  requireSuperadmin(ctx);
  const items = await fetchAllVersions();
  const counts = {
    total: items.length,
    activeAndroid: items.filter((v) => v.isActive && v.androidEnabled).length,
    activeIos: items.filter((v) => v.isActive && v.iosEnabled).length,
    forcedUpdates: items.filter((v) => v.isActive && v.forceUpdate).length,
  };
  return { items, counts };
}

export async function createMobileVersion(
  ctx: AuthContext,
  input: z.infer<typeof createMobileVersionSchema>,
): Promise<MobileVersionRecord> {
  requireSuperadmin(ctx);
  await ensureUserProfileRow(ctx.uid, { email: ctx.email, name: ctx.name });

  try {
    const res = await gqlWrite<{ mobileAppVersion_insert: { id: string } }>(
      `
        mutation CreateMobileAppVersion(
          $version: String!
          $androidEnabled: Boolean!
          $iosEnabled: Boolean!
          $releaseNotes: String!
          $forceUpdate: Boolean!
          $isActive: Boolean!
          $createdByUid: String
        ) {
          mobileAppVersion_insert(
            data: {
              version: $version
              androidEnabled: $androidEnabled
              iosEnabled: $iosEnabled
              releaseNotes: $releaseNotes
              forceUpdate: $forceUpdate
              isActive: $isActive
              createdByUid: $createdByUid
            }
          ) {
            id
          }
        }
      `,
      {
        version: input.version,
        androidEnabled: input.androidEnabled,
        iosEnabled: input.iosEnabled,
        releaseNotes: input.releaseNotes,
        forceUpdate: input.forceUpdate,
        isActive: input.isActive,
        createdByUid: ctx.uid,
      },
    );
    const created = await fetchVersionById(res.mobileAppVersion_insert.id);
    if (!created) throw new ApiError(500, 'INTERNAL_ERROR', 'Failed to load created version');
    return created;
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new ApiError(409, 'CONFLICT', `Version v${input.version} already exists`);
    }
    throw err;
  }
}

export async function updateMobileVersion(
  ctx: AuthContext,
  id: string,
  input: z.infer<typeof updateMobileVersionSchema>,
): Promise<MobileVersionRecord> {
  requireSuperadmin(ctx);
  const validId = dcUuidSchema.parse(id);
  const existing = await fetchVersionById(validId);
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Mobile version not found');
  }

  const nextAndroid = input.androidEnabled ?? existing.androidEnabled;
  const nextIos = input.iosEnabled ?? existing.iosEnabled;
  if (!nextAndroid && !nextIos) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Enable at least one platform (Android or iOS)');
  }

  try {
    await gqlWrite(
      `
        mutation UpdateMobileAppVersion(
          $id: UUID!
          $version: String!
          $androidEnabled: Boolean!
          $iosEnabled: Boolean!
          $releaseNotes: String!
          $forceUpdate: Boolean!
          $isActive: Boolean!
        ) {
          mobileAppVersion_update(
            id: $id
            data: {
              version: $version
              androidEnabled: $androidEnabled
              iosEnabled: $iosEnabled
              releaseNotes: $releaseNotes
              forceUpdate: $forceUpdate
              isActive: $isActive
              updatedAt_expr: "request.time"
            }
          )
        }
      `,
      {
        id: validId,
        version: input.version ?? existing.version,
        androidEnabled: nextAndroid,
        iosEnabled: nextIos,
        releaseNotes: input.releaseNotes ?? existing.releaseNotes,
        forceUpdate: input.forceUpdate ?? existing.forceUpdate,
        isActive: input.isActive ?? existing.isActive,
      },
    );
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new ApiError(409, 'CONFLICT', `Version v${input.version ?? existing.version} already exists`);
    }
    throw err;
  }

  const updated = await fetchVersionById(validId);
  if (!updated) throw new ApiError(404, 'NOT_FOUND', 'Mobile version not found');
  return updated;
}

export async function deleteMobileVersion(ctx: AuthContext, id: string): Promise<{ deleted: true; id: string }> {
  requireSuperadmin(ctx);
  const validId = dcUuidSchema.parse(id);
  const existing = await fetchVersionById(validId);
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Mobile version not found');
  }
  await gqlWrite(
    `
      mutation DeleteMobileAppVersion($id: UUID!) {
        mobileAppVersion_delete(id: $id)
      }
    `,
    { id: validId },
  );
  return { deleted: true, id: validId };
}

export async function checkMobileAppUpdate(
  platform: MobilePlatform,
  currentVersion: string,
): Promise<MobileUpdateCheckResult> {
  const versions = await fetchAllVersions();
  return evaluateMobileUpdate({
    platform,
    currentVersion,
    versions,
    androidStoreUrl: process.env.ANDROID_PLAY_STORE_URL || DEFAULT_ANDROID_STORE_URL,
    iosStoreUrl: process.env.IOS_APP_STORE_URL || '',
  });
}
