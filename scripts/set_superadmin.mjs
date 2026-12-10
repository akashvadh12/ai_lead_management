#!/usr/bin/env node
/**
 * Grants or revokes the `superadmin: true` custom claim on a Firebase Auth user
 * and updates `PlatformAdmin` in Firebase SQL Connect.
 *
 * Usage:
 *   node scripts/set_superadmin.mjs <email-or-uid> [--revoke] [--emulator]
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { initializeApp, getApps } = require('../functions/node_modules/firebase-admin/app');
const { getAuth } = require('../functions/node_modules/firebase-admin/auth');
const { getDataConnect } = require('../functions/node_modules/firebase-admin/data-connect');

const args = process.argv.slice(2);
const target = args.find((a) => !a.startsWith('--'));
const revoke = args.includes('--revoke');
const emulator = args.includes('--emulator');

if (!target) {
  console.error('Usage: node scripts/set_superadmin.mjs <email-or-uid> [--revoke] [--emulator]');
  process.exit(1);
}

if (emulator) {
  process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9095';
  process.env.FIREBASE_DATA_CONNECT_EMULATOR_HOST ??= '127.0.0.1:9399';
}

const projectId = emulator ? 'demo-lead-intel' : 'resiliencesoft-briefly-ai';
if (getApps().length === 0) initializeApp({ projectId });

const auth = getAuth();
const dc = getDataConnect({
  serviceId: 'resiliencesoft-briefly-ai-service',
  location: 'us-central1',
  connector: 'default',
});

const user = target.includes('@')
  ? await auth.getUserByEmail(target.trim().toLowerCase())
  : await auth.getUser(target);
const claims = { ...(user.customClaims ?? {}) };
if (revoke) delete claims.superadmin;
else claims.superadmin = true;

await auth.setCustomUserClaims(user.uid, claims);

const email = (user.email ?? '').toLowerCase();
const name = user.displayName || email.split('@')[0] || 'Admin';

await dc.executeGraphql(
  `mutation SetAdmin($uid: String!, $email: String!, $name: String!, $active: Boolean!) {
    userProfile_upsert(data: { uid: $uid, name: $name, email: $email, status: "active" })
    platformAdmin_upsert(data: { uid: $uid, email: $email, name: $name, active: $active, updatedBy: "cli" })
  }`,
  { variables: { uid: user.uid, email, name, active: !revoke } },
);

console.log(`${revoke ? 'Revoked' : 'Granted'} superadmin on ${user.email ?? user.uid} (${user.uid})`);
