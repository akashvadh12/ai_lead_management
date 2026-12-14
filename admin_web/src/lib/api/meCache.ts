'use client';

import { apiGet } from '@/lib/api/client';
import type { OrgRoleKey } from '@/lib/permissions';

export interface MePayload {
  user?: {
    uid?: string;
    email?: string;
    name?: string;
    superadmin?: boolean;
  };
  profile?: {
    uid?: string;
    email?: string;
    name?: string;
    themeMode?: 'light' | 'dark' | 'system';
    activeOrganizationId?: string | null;
  } | null;
  memberships?: Array<{
    organizationId: string;
    organizationName: string;
    role: OrgRoleKey;
    status: 'active' | 'inactive';
  }>;
  pendingInvitations?: Array<{
    id: string;
    organizationId: string;
    organizationName: string;
    role: OrgRoleKey;
    invitedByName: string;
  }>;
}

const CACHE_TTL_MS = 10_000;

let cachedMe: MePayload | null = null;
let cachedAt = 0;
let inFlightMe: Promise<MePayload> | null = null;

export function invalidateMeCache(): void {
  cachedMe = null;
  cachedAt = 0;
}

export async function getMeCached(opts: { force?: boolean } = {}): Promise<MePayload> {
  const now = Date.now();
  if (!opts.force && cachedMe && now - cachedAt < CACHE_TTL_MS) {
    return cachedMe;
  }
  if (!opts.force && inFlightMe) {
    return inFlightMe;
  }
  const req = apiGet<MePayload>('/me')
    .then((res) => {
      cachedMe = res;
      cachedAt = Date.now();
      return res;
    })
    .finally(() => {
      if (inFlightMe === req) inFlightMe = null;
    });
  inFlightMe = req;
  return req;
}
