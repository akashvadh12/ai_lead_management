// Firestore Security Rules tests. Run via scripts/test_firebase.sh (starts the emulator).
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection, collectionGroup, deleteDoc, doc, getCountFromServer, getDoc, getDocs, limit, orderBy, query,
  serverTimestamp, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const roles = JSON.parse(readFileSync(path.join(here, '../../functions/src/config/roles.json'), 'utf8'));
const ALL = roles.permissions.map((p) => p.key);
const perms = (role) => {
  const def = roles.roles.find((r) => r.key === role);
  return def.permissions.includes('*') ? ALL : def.permissions;
};

const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8095').split(':');
let env;

const ORG_A = 'orgA';
const ORG_B = 'orgB';
const users = {
  owner: { uid: 'owner', email: 'owner@a.com', role: 'owner', org: ORG_A },
  admin: { uid: 'admin', email: 'admin@a.com', role: 'admin', org: ORG_A },
  sales: { uid: 'sales', email: 'sales@a.com', role: 'sales', org: ORG_A },
  dev: { uid: 'dev', email: 'dev@a.com', role: 'developer', org: ORG_A },
  viewer: { uid: 'viewer', email: 'viewer@a.com', role: 'viewer', org: ORG_A },
  inactive: { uid: 'inactive', email: 'inactive@a.com', role: 'manager', org: ORG_A, status: 'inactive' },
  bOwner: { uid: 'bOwner', email: 'owner@b.com', role: 'owner', org: ORG_B },
};

function as(key, extra = {}) {
  const u = users[key];
  return env.authenticatedContext(u.uid, { email: u.email, email_verified: true, ...extra }).firestore();
}
const anon = () => env.unauthenticatedContext().firestore();
const leadPath = (org, id) => `organizations/${org}/leads/${id}`;

function leadData(org, uid, overrides = {}) {
  return {
    organizationId: org, name: 'ABC Hospital', companyName: 'ABC', contactPerson: 'Dr. Rao', email: 'rao@abc.com',
    phone: '+91 99999 00000', whatsapp: '+919999900000', source: 'referral', status: 'new', priority: 'high',
    assignedTo: null, assignedToName: null, description: '', tags: ['health'], archived: false, lastContactedAt: null,
    createdBy: uid, createdAt: serverTimestamp(), updatedBy: uid, updatedAt: serverTimestamp(), ...overrides,
  };
}
function projectData(org, leadId, uid, overrides = {}) {
  return {
    organizationId: org, leadId, leadName: 'ABC Hospital', name: 'Hospital Website', description: '', category: 'website',
    status: 'discovery', objectives: '', scope: '', deliverables: '', budget: 50000, currency: 'INR', timeline: '6 weeks',
    technologies: ['Flutter'], assignedTeam: [], overview: '', overviewVersion: 0,
    createdBy: uid, createdAt: serverTimestamp(), updatedBy: uid, updatedAt: serverTimestamp(), ...overrides,
  };
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-lead-intel',
    firestore: { host, port: Number(port), rules: readFileSync(path.join(here, '../../firestore.rules'), 'utf8') },
  });
});
after(async () => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    for (const org of [ORG_A, ORG_B]) {
      await setDoc(doc(db, `organizations/${org}`), { name: org, ownerId: org === ORG_A ? 'owner' : 'bOwner', status: 'active', plan: 'free' });
    }
    for (const u of Object.values(users)) {
      await setDoc(doc(db, `organizations/${u.org}/members/${u.uid}`), {
        userId: u.uid, email: u.email, name: u.uid, role: u.role, permissions: perms(u.role), status: u.status ?? 'active',
      });
      await setDoc(doc(db, `users/${u.uid}/memberships/${u.org}`), { organizationId: u.org, organizationName: u.org, role: u.role, status: 'active' });
    }
    await setDoc(doc(db, leadPath(ORG_A, 'lead1')), { ...leadData(ORG_A, 'owner'), createdAt: new Date(), updatedAt: new Date() });
    await setDoc(doc(db, leadPath(ORG_B, 'leadB')), { ...leadData(ORG_B, 'bOwner'), createdAt: new Date(), updatedAt: new Date() });
    await setDoc(doc(db, `${leadPath(ORG_A, 'lead1')}/projects/p1`), { ...projectData(ORG_A, 'lead1', 'owner'), createdAt: new Date(), updatedAt: new Date() });
    await setDoc(doc(db, `${leadPath(ORG_A, 'lead1')}/projects/p2`), {
      ...projectData(ORG_A, 'lead1', 'owner', { name: 'App', assignedTeam: ['dev'] }), createdAt: new Date(), updatedAt: new Date(),
    });
    await setDoc(doc(db, `${leadPath(ORG_A, 'lead1')}/projects/p2/meetings/m1`), { title: 'Kickoff' });
    await setDoc(doc(db, `organizations/${ORG_A}/invitations/inv1`), { organizationId: ORG_A, email: 'new@x.com', role: 'sales', status: 'pending' });
    await setDoc(doc(db, `organizations/${ORG_A}/activityLogs/log1`), { summary: 'x', leadId: 'lead1', createdAt: new Date() });
  });
});

describe('authentication & tenancy', () => {
  test('unauthenticated users cannot read anything', async () => {
    await assertFails(getDoc(doc(anon(), `organizations/${ORG_A}`)));
    await assertFails(getDoc(doc(anon(), leadPath(ORG_A, 'lead1'))));
  });

  test('members read their organization; others cannot (org isolation)', async () => {
    await assertSucceeds(getDoc(doc(as('sales'), `organizations/${ORG_A}`)));
    await assertFails(getDoc(doc(as('bOwner'), `organizations/${ORG_A}`)));
    await assertFails(getDoc(doc(as('owner'), `organizations/${ORG_B}`)));
  });

  test('org B owner cannot read, list or write org A leads', async () => {
    const db = as('bOwner');
    await assertFails(getDoc(doc(db, leadPath(ORG_A, 'lead1'))));
    await assertFails(getDocs(collection(db, `organizations/${ORG_A}/leads`)));
    await assertFails(setDoc(doc(db, leadPath(ORG_A, 'x')), leadData(ORG_A, 'bOwner')));
  });

  test('cannot create a lead in my org claiming another organizationId', async () => {
    await assertFails(setDoc(doc(as('owner'), leadPath(ORG_A, 'x')), leadData(ORG_B, 'owner')));
  });

  test('inactive members lose access but can read their own member doc', async () => {
    const db = as('inactive');
    await assertFails(getDoc(doc(db, leadPath(ORG_A, 'lead1'))));
    await assertFails(getDoc(doc(db, `organizations/${ORG_A}`)));
    await assertSucceeds(getDoc(doc(db, `organizations/${ORG_A}/members/inactive`)));
  });

  test('collection-group project query is tenant-scoped', async () => {
    await assertSucceeds(getDocs(query(collectionGroup(as('owner'), 'projects'), where('organizationId', '==', ORG_A))));
    await assertFails(getDocs(query(collectionGroup(as('bOwner'), 'projects'), where('organizationId', '==', ORG_A))));
    await assertFails(getDocs(collectionGroup(as('owner'), 'projects')));
  });
});

describe('membership & roles are server-managed', () => {
  test('nobody can write member documents from the client', async () => {
    await assertFails(updateDoc(doc(as('owner'), `organizations/${ORG_A}/members/sales`), { role: 'admin' }));
    await assertFails(updateDoc(doc(as('sales'), `organizations/${ORG_A}/members/sales`), { permissions: ALL }));
    await assertFails(setDoc(doc(as('bOwner'), `organizations/${ORG_A}/members/bOwner`), {
      userId: 'bOwner', role: 'owner', permissions: ALL, status: 'active',
    }));
  });

  test('cannot create organizations, invitations or membership mirrors directly', async () => {
    await assertFails(setDoc(doc(as('owner'), 'organizations/newOrg'), { name: 'x', ownerId: 'owner' }));
    await assertFails(setDoc(doc(as('owner'), `organizations/${ORG_A}/invitations/x`), { email: 'a@b.com', role: 'admin' }));
    await assertFails(setDoc(doc(as('sales'), `users/sales/memberships/${ORG_B}`), { organizationId: ORG_B, role: 'owner' }));
  });

  test('a member may rename only their own mirror, and only to the current organization name', async () => {
    await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), `organizations/${ORG_A}`), { name: 'Org A Ltd' }));
    await assertSucceeds(updateDoc(doc(as('sales'), `users/sales/memberships/${ORG_A}`), { organizationName: 'Org A Ltd' }));
    await assertFails(updateDoc(doc(as('sales'), `users/sales/memberships/${ORG_A}`), { organizationName: 'Something else' }));
    await assertFails(updateDoc(doc(as('sales'), `users/sales/memberships/${ORG_A}`), { organizationName: 'Org A Ltd', role: 'owner' }));
    await assertFails(updateDoc(doc(as('sales'), `users/owner/memberships/${ORG_A}`), { organizationName: 'Org A Ltd' }));
    await assertFails(updateDoc(doc(as('inactive'), `users/inactive/memberships/${ORG_A}`), { organizationName: 'Org A Ltd' }));
  });

  test('users read only their own membership mirror', async () => {
    await assertSucceeds(getDocs(collection(as('sales'), 'users/sales/memberships')));
    await assertFails(getDocs(collection(as('sales'), 'users/owner/memberships')));
  });

  test('organization profile: owner may edit profile fields, not plan/owner', async () => {
    const db = as('owner');
    await assertSucceeds(updateDoc(doc(db, `organizations/${ORG_A}`), {
      name: 'Org A Ltd', industry: 'IT', website: '', phone: '', address: '', description: '', updatedAt: serverTimestamp(), updatedBy: 'owner',
    }));
    await assertFails(updateDoc(doc(db, `organizations/${ORG_A}`), { plan: 'enterprise', updatedAt: serverTimestamp(), updatedBy: 'owner' }));
    await assertFails(updateDoc(doc(as('sales'), `organizations/${ORG_A}`), {
      name: 'Hacked', industry: '', website: '', phone: '', address: '', description: '', updatedAt: serverTimestamp(), updatedBy: 'sales',
    }));
  });

  test('invitations: inviters can list org invites; invitee finds own invite by verified email', async () => {
    await assertSucceeds(getDocs(collection(as('owner'), `organizations/${ORG_A}/invitations`)));
    await assertFails(getDocs(collection(as('sales'), `organizations/${ORG_A}/invitations`)));
    const invitee = env.authenticatedContext('newbie', { email: 'new@x.com', email_verified: true }).firestore();
    await assertSucceeds(getDocs(query(collectionGroup(invitee, 'invitations'), where('email', '==', 'new@x.com'), where('status', '==', 'pending'))));
    const unverified = env.authenticatedContext('newbie2', { email: 'new@x.com', email_verified: false }).firestore();
    await assertFails(getDocs(query(collectionGroup(unverified, 'invitations'), where('email', '==', 'new@x.com'))));
    const other = env.authenticatedContext('other', { email: 'other@x.com', email_verified: true }).firestore();
    await assertFails(getDocs(query(collectionGroup(other, 'invitations'), where('email', '==', 'new@x.com'))));
  });

  test('activity logs readable with activity.view only, never writable', async () => {
    await assertSucceeds(getDoc(doc(as('sales'), `organizations/${ORG_A}/activityLogs/log1`)));
    await assertFails(getDoc(doc(as('dev'), `organizations/${ORG_A}/activityLogs/log1`)));
    await assertFails(setDoc(doc(as('owner'), `organizations/${ORG_A}/activityLogs/x`), { summary: 'fake' }));
  });
});

describe('users collection', () => {
  test('user can create and update own profile with allowed fields only', async () => {
    const db = env.authenticatedContext('u1', { email: 'U1@x.com', email_verified: false }).firestore();
    await assertSucceeds(setDoc(doc(db, 'users/u1'), {
      name: 'U One', email: 'u1@x.com', phone: '', photoUrl: null, status: 'active', lastOrganizationId: null,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    }));
    await assertSucceeds(updateDoc(doc(db, 'users/u1'), { name: 'U 1', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db, 'users/u1'), { email: 'evil@x.com', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db, 'users/u1'), { isAdmin: true, updatedAt: serverTimestamp() }));
    await assertFails(getDoc(doc(as('owner'), 'users/u1')));
  });
});

describe('leads', () => {
  test('sales can create a valid lead; viewer and developer cannot', async () => {
    await assertSucceeds(setDoc(doc(as('sales'), leadPath(ORG_A, 'n1')), leadData(ORG_A, 'sales')));
    await assertFails(setDoc(doc(as('viewer'), leadPath(ORG_A, 'n2')), leadData(ORG_A, 'viewer')));
    await assertFails(setDoc(doc(as('dev'), leadPath(ORG_A, 'n3')), leadData(ORG_A, 'dev')));
  });

  test('lead validation rejects bad data and spoofed authorship', async () => {
    const db = as('sales');
    await assertFails(setDoc(doc(db, leadPath(ORG_A, 'b1')), leadData(ORG_A, 'sales', { status: 'won' })));
    await assertFails(setDoc(doc(db, leadPath(ORG_A, 'b2')), leadData(ORG_A, 'sales', { name: '' })));
    await assertFails(setDoc(doc(db, leadPath(ORG_A, 'b3')), leadData(ORG_A, 'owner')));
    await assertFails(setDoc(doc(db, leadPath(ORG_A, 'b4')), leadData(ORG_A, 'sales', { isVip: true })));
    await assertFails(setDoc(doc(db, leadPath(ORG_A, 'b5')), leadData(ORG_A, 'sales', { archived: true })));
  });

  test('assignment requires leads.assign and an active member', async () => {
    await assertFails(setDoc(doc(as('sales'), leadPath(ORG_A, 'a1')), leadData(ORG_A, 'sales', { assignedTo: 'dev', assignedToName: 'dev' })));
    await assertSucceeds(setDoc(doc(as('sales'), leadPath(ORG_A, 'a2')), leadData(ORG_A, 'sales', { assignedTo: 'sales', assignedToName: 'sales' })));
    await assertSucceeds(updateDoc(doc(as('owner'), leadPath(ORG_A, 'lead1')), { assignedTo: 'sales', assignedToName: 'sales', updatedAt: serverTimestamp(), updatedBy: 'owner' }));
    await assertFails(updateDoc(doc(as('owner'), leadPath(ORG_A, 'lead1')), { assignedTo: 'bOwner', assignedToName: 'x', updatedAt: serverTimestamp(), updatedBy: 'owner' }));
    await assertFails(updateDoc(doc(as('owner'), leadPath(ORG_A, 'lead1')), { assignedTo: 'inactive', assignedToName: 'x', updatedAt: serverTimestamp(), updatedBy: 'owner' }));
    await assertFails(updateDoc(doc(as('sales'), leadPath(ORG_A, 'lead1')), { assignedTo: 'viewer', assignedToName: 'viewer', updatedAt: serverTimestamp(), updatedBy: 'sales' }));
  });

  test('update must stamp updatedBy/updatedAt and keep immutable fields', async () => {
    const db = as('sales');
    await assertSucceeds(updateDoc(doc(db, leadPath(ORG_A, 'lead1')), { status: 'contacted', updatedAt: serverTimestamp(), updatedBy: 'sales' }));
    await assertFails(updateDoc(doc(db, leadPath(ORG_A, 'lead1')), { status: 'proposal' }));
    await assertFails(updateDoc(doc(db, leadPath(ORG_A, 'lead1')), { createdBy: 'sales', updatedAt: serverTimestamp(), updatedBy: 'sales' }));
    await assertFails(updateDoc(doc(db, leadPath(ORG_A, 'lead1')), { status: 'proposal', updatedAt: serverTimestamp(), updatedBy: 'owner' }));
  });

  test('archive requires leads.archive; delete requires leads.delete', async () => {
    await assertFails(updateDoc(doc(as('sales'), leadPath(ORG_A, 'lead1')), { archived: true, updatedAt: serverTimestamp(), updatedBy: 'sales' }));
    await assertSucceeds(updateDoc(doc(as('admin'), leadPath(ORG_A, 'lead1')), { archived: true, updatedAt: serverTimestamp(), updatedBy: 'admin' }));
    await assertFails(deleteDoc(doc(as('sales'), leadPath(ORG_A, 'lead1'))));
    await assertFails(deleteDoc(doc(as('viewer'), leadPath(ORG_A, 'lead1'))));
    await assertFails(deleteDoc(doc(as('bOwner'), leadPath(ORG_A, 'lead1'))));
    await assertSucceeds(deleteDoc(doc(as('owner'), leadPath(ORG_A, 'lead1'))));
  });

  test('client-side cascade: owner deletes analyses, projects, notes, then the lead in batches', async () => {
    const lead = leadPath(ORG_A, 'lead1');
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, `${lead}/notes/n1`), { content: 'x', authorId: 'sales', authorName: 'S', createdAt: new Date() });
      await setDoc(doc(db, `${lead}/projects/p1/aiAnalyses/a1`), { createdBy: 'sales', createdAt: new Date() });
    });
    const db = as('owner');
    const first = writeBatch(db);
    first.delete(doc(db, `${lead}/projects/p1/aiAnalyses/a1`));
    first.delete(doc(db, `${lead}/projects/p1`));
    first.delete(doc(db, `${lead}/projects/p2`));
    first.delete(doc(db, `${lead}/notes/n1`));
    await assertSucceeds(first.commit());
    await assertSucceeds(deleteDoc(doc(db, lead)));
  });

  test('read/list/count leads need leads.view', async () => {
    const q = (db) => query(collection(db, `organizations/${ORG_A}/leads`), where('archived', '==', false), orderBy('updatedAt', 'desc'), limit(50));
    await assertSucceeds(getDocs(q(as('viewer'))));
    await assertSucceeds(getCountFromServer(query(collection(as('sales'), `organizations/${ORG_A}/leads`), where('archived', '==', false))));
    await assertFails(getDocs(q(as('dev'))));
  });

  test('notes: create with leads.notes, delete own only (unless leads.delete)', async () => {
    const notes = `${leadPath(ORG_A, 'lead1')}/notes`;
    await assertSucceeds(setDoc(doc(as('sales'), `${notes}/n1`), { content: 'Called', authorId: 'sales', authorName: 'S', createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(as('sales'), `${notes}/n2`), { content: 'Spoof', authorId: 'owner', authorName: 'O', createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(as('viewer'), `${notes}/n3`), { content: 'x', authorId: 'viewer', authorName: 'V', createdAt: serverTimestamp() }));
    await assertFails(deleteDoc(doc(as('viewer'), `${notes}/n1`)));
    await assertSucceeds(deleteDoc(doc(as('sales'), `${notes}/n1`)));
  });
});

describe('projects', () => {
  const projects = `${leadPath(ORG_A, 'lead1')}/projects`;

  test('multiple projects per lead; create requires projects.create and clean AI fields', async () => {
    await assertSucceeds(setDoc(doc(as('sales'), `${projects}/n1`), projectData(ORG_A, 'lead1', 'sales')));
    await assertSucceeds(setDoc(doc(as('sales'), `${projects}/n2`), projectData(ORG_A, 'lead1', 'sales', { name: 'Mobile App' })));
    await assertFails(setDoc(doc(as('viewer'), `${projects}/n3`), projectData(ORG_A, 'lead1', 'viewer')));
    await assertFails(setDoc(doc(as('sales'), `${projects}/n4`), projectData(ORG_A, 'lead1', 'sales', { overview: 'Fake AI', overviewVersion: 3 })));
    await assertFails(setDoc(doc(as('sales'), `${projects}/n5`), projectData(ORG_A, 'other-lead', 'sales')));
    await assertFails(setDoc(doc(as('sales'), `${projects}/n6`), projectData(ORG_A, 'lead1', 'sales', { assignedTeam: ['dev'] })));
  });

  test('cannot add projects to an archived lead', async () => {
    await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), leadPath(ORG_A, 'lead1')), { archived: true }));
    await assertFails(setDoc(doc(as('sales'), `${projects}/n7`), projectData(ORG_A, 'lead1', 'sales')));
  });

  test('developers only see projects they are assigned to', async () => {
    const db = as('dev');
    await assertSucceeds(getDoc(doc(db, `${projects}/p2`)));
    await assertFails(getDoc(doc(db, `${projects}/p1`)));
    await assertSucceeds(getDocs(query(collectionGroup(db, 'projects'), where('organizationId', '==', ORG_A), where('assignedTeam', 'array-contains', 'dev'))));
    await assertFails(getDocs(query(collectionGroup(db, 'projects'), where('organizationId', '==', ORG_A))));
    await assertSucceeds(getDoc(doc(db, `${projects}/p2/meetings/m1`)));
  });

  test('team assignment requires projects.manage; overview only with a version bump', async () => {
    await assertFails(updateDoc(doc(as('sales'), `${projects}/p1`), { assignedTeam: ['sales'], updatedAt: serverTimestamp(), updatedBy: 'sales' }));
    await assertSucceeds(updateDoc(doc(as('admin'), `${projects}/p1`), { assignedTeam: ['dev'], updatedAt: serverTimestamp(), updatedBy: 'admin' }));
    await assertFails(updateDoc(doc(as('owner'), `${projects}/p1`), { overview: 'x', updatedAt: serverTimestamp(), updatedBy: 'owner' }));
    await assertSucceeds(updateDoc(doc(as('sales'), `${projects}/p1`), { status: 'planning', updatedAt: serverTimestamp(), updatedBy: 'sales' }));
    await assertFails(updateDoc(doc(as('dev'), `${projects}/p2`), { status: 'testing', updatedAt: serverTimestamp(), updatedBy: 'dev' }));
  });

  test('AI overview: projects.update replaces overview with overviewVersion + 1 only', async () => {
    const ok = { overview: 'Hospital website overview', overviewVersion: 1, updatedAt: serverTimestamp(), updatedBy: 'sales' };
    await assertSucceeds(updateDoc(doc(as('sales'), `${projects}/p1`), ok));
    await assertFails(updateDoc(doc(as('sales'), `${projects}/p1`), { ...ok, overviewVersion: 5 }));
    await assertFails(updateDoc(doc(as('viewer'), `${projects}/p1`), { ...ok, overviewVersion: 2, updatedBy: 'viewer' }));
    await assertFails(updateDoc(doc(as('sales'), `${projects}/p1`), { overview: 'x', overviewVersion: 2, status: 'planning', updatedAt: serverTimestamp(), updatedBy: 'sales' }));
    await assertFails(updateDoc(doc(as('sales'), `${projects}/p1`), { overview: 'x'.repeat(20001), overviewVersion: 2, updatedAt: serverTimestamp(), updatedBy: 'sales' }));
    await assertFails(updateDoc(doc(as('bOwner'), `${projects}/p1`), { ...ok, overviewVersion: 2, updatedBy: 'bOwner' }));
  });

  test('project sub-collections are read-only for clients; delete requires projects.delete', async () => {
    await assertFails(setDoc(doc(as('owner'), `${projects}/p2/meetings/m2`), { title: 'x' }));
    await assertFails(deleteDoc(doc(as('sales'), `${projects}/p1`)));
    await assertFails(deleteDoc(doc(as('dev'), `${projects}/p2`)));
    await assertFails(deleteDoc(doc(as('bOwner'), `${projects}/p1`)));
    await assertSucceeds(deleteDoc(doc(as('owner'), `${projects}/p1`)));
  });
});

describe('AI analyses', () => {
  const projects = `${leadPath(ORG_A, 'lead1')}/projects`;
  const analysis = (uid, overrides = {}) => ({
    organizationId: ORG_A, leadId: 'lead1', projectId: 'p1', title: 'Kickoff call', sourceType: 'audio',
    sourceFileName: 'kickoff.m4a', language: 'hinglish', provider: 'gemini', transcriptionModel: 'gemini-2.5-flash',
    analysisModel: 'gemini-2.5-flash',
    transcript: { fullText: 'Client: We need a hospital website.', language: 'Hinglish', speakers: ['Client'],
      segments: [{ start: 0, end: 4, speaker: 'Client', text: 'We need a hospital website.' }], voiceAnalysis: null },
    analysis: { summary: 'Hospital website', requirements: [{ title: 'Doctor profiles', status: 'confirmed' }] },
    createdBy: uid, createdByName: uid, createdAt: serverTimestamp(), ...overrides,
  });

  test('meetings.record can create a valid analysis; others cannot', async () => {
    await assertSucceeds(setDoc(doc(as('sales'), `${projects}/p1/aiAnalyses/a1`), analysis('sales')));
    await assertFails(setDoc(doc(as('viewer'), `${projects}/p1/aiAnalyses/a2`), analysis('viewer')));
    await assertFails(setDoc(doc(as('dev'), `${projects}/p2/aiAnalyses/a3`), analysis('dev', { projectId: 'p2' })));
    await assertFails(setDoc(doc(as('bOwner'), `${projects}/p1/aiAnalyses/a4`), analysis('bOwner')));
  });

  test('analysis validation rejects spoofing and bad data', async () => {
    const db = as('sales');
    await assertFails(setDoc(doc(db, `${projects}/p1/aiAnalyses/b1`), analysis('owner')));
    await assertFails(setDoc(doc(db, `${projects}/p1/aiAnalyses/b2`), analysis('sales', { organizationId: ORG_B })));
    await assertFails(setDoc(doc(db, `${projects}/p1/aiAnalyses/b3`), analysis('sales', { projectId: 'p2' })));
    await assertFails(setDoc(doc(db, `${projects}/p1/aiAnalyses/b4`), analysis('sales', { provider: 'other' })));
    await assertFails(setDoc(doc(db, `${projects}/p1/aiAnalyses/b5`), analysis('sales', { apiKey: 'secret' })));
    await assertFails(setDoc(doc(db, `${projects}/p1/aiAnalyses/b6`), analysis('sales', { transcript: { fullText: '' } })));
    await assertFails(setDoc(doc(db, `${projects}/p1/aiAnalyses/b7`), analysis('sales', { title: '' })));
  });

  test('project readers can read; analyses are immutable; author or projects.manage can delete', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, `${projects}/p1/aiAnalyses/x1`), { ...analysis('sales'), createdAt: new Date() });
      await setDoc(doc(db, `${projects}/p1/aiAnalyses/x2`), { ...analysis('sales'), createdAt: new Date() });
      await setDoc(doc(db, `${projects}/p2/aiAnalyses/x3`), { ...analysis('owner', { projectId: 'p2' }), createdAt: new Date() });
    });
    await assertSucceeds(getDocs(query(collection(as('viewer'), `${projects}/p1/aiAnalyses`), orderBy('createdAt', 'desc'))));
    await assertSucceeds(getDoc(doc(as('dev'), `${projects}/p2/aiAnalyses/x3`)));
    await assertFails(getDoc(doc(as('dev'), `${projects}/p1/aiAnalyses/x1`)));
    await assertFails(getDoc(doc(as('bOwner'), `${projects}/p1/aiAnalyses/x1`)));
    await assertFails(updateDoc(doc(as('sales'), `${projects}/p1/aiAnalyses/x1`), { title: 'Changed' }));
    await assertFails(deleteDoc(doc(as('viewer'), `${projects}/p1/aiAnalyses/x1`)));
    await assertSucceeds(deleteDoc(doc(as('sales'), `${projects}/p1/aiAnalyses/x1`)));
    await assertSucceeds(deleteDoc(doc(as('admin'), `${projects}/p1/aiAnalyses/x2`)));
  });
});

describe('meetings', () => {
  const mPath = (id) => `organizations/${ORG_A}/meetings/${id}`;
  const meetingData = (uid, overrides = {}) => ({
    organizationId: ORG_A, title: 'Kickoff with ABC', status: 'processing', source: 'recording', language: 'auto',
    durationSeconds: 125, leadId: null, leadName: '', projectId: null, projectName: '', analysisId: null,
    summary: '', errorMessage: '', transcript: null, analysis: null, provider: 'gemini',
    transcriptionModel: null, analysisModel: null, createdBy: uid, createdByName: uid,
    createdAt: serverTimestamp(), updatedBy: uid, updatedAt: serverTimestamp(), ...overrides,
  });
  const seed = (id, uid, overrides = {}) => env.withSecurityRulesDisabled((ctx) =>
    setDoc(doc(ctx.firestore(), mPath(id)), { ...meetingData(uid, overrides), createdAt: new Date(), updatedAt: new Date() }));

  test('meetings.record can start a meeting by name; viewers and developers cannot', async () => {
    await assertSucceeds(setDoc(doc(as('sales'), mPath('a')), meetingData('sales')));
    await assertFails(setDoc(doc(as('viewer'), mPath('b')), meetingData('viewer')));
    await assertFails(setDoc(doc(as('dev'), mPath('c')), meetingData('dev')));
    await assertFails(setDoc(doc(as('bOwner'), mPath('d')), meetingData('bOwner')));
  });

  test('audio-only meetings: can be created as recorded, then get per-language transcripts', async () => {
    const db = as('sales');
    await assertSucceeds(setDoc(doc(db, mPath('rec')), meetingData('sales', { status: 'recorded', transcripts: null })));
    await assertSucceeds(updateDoc(doc(db, mPath('rec')), {
      status: 'completed', transcript: { fullText: 'Hello', segments: [] },
      transcripts: { en: { fullText: 'Hello' }, hi: { fullText: 'नमस्ते' }, hinglish: { fullText: 'Namaste' } },
      analysis: { summary: 'x' }, updatedBy: 'sales', updatedAt: serverTimestamp(),
    }));
    await assertFails(updateDoc(doc(db, mPath('rec')), {
      transcripts: { fr: { fullText: 'Bonjour' } }, updatedBy: 'sales', updatedAt: serverTimestamp(),
    }));
    await assertFails(setDoc(doc(db, mPath('rec2')), meetingData('sales', { status: 'failed' })));
  });

  test('create validation: author, status, tenant, title and extra fields', async () => {
    const db = as('sales');
    await assertFails(setDoc(doc(db, mPath('x1')), meetingData('owner')));
    await assertFails(setDoc(doc(db, mPath('x2')), meetingData('sales', { status: 'completed' })));
    await assertFails(setDoc(doc(db, mPath('x3')), meetingData('sales', { organizationId: ORG_B })));
    await assertFails(setDoc(doc(db, mPath('x4')), meetingData('sales', { title: '' })));
    await assertFails(setDoc(doc(db, mPath('x5')), meetingData('sales', { hacked: true })));
    await assertFails(setDoc(doc(db, mPath('x6')), meetingData('sales', { durationSeconds: -1 })));
  });

  test('linking a project requires being able to read it', async () => {
    const link = { leadId: 'lead1', leadName: 'ABC Hospital', projectId: 'p1', projectName: 'Hospital Website' };
    await assertSucceeds(setDoc(doc(as('sales'), mPath('l1')), meetingData('sales', link)));
    await assertFails(setDoc(doc(as('sales'), mPath('l2')), meetingData('sales', { ...link, projectId: 'missing' })));
  });

  test('authors see their meetings; meetings.view + projects.view see all', async () => {
    await seed('own', 'sales');
    await seed('other', 'owner');
    await assertSucceeds(getDoc(doc(as('sales'), mPath('own'))));
    await assertSucceeds(getDoc(doc(as('viewer'), mPath('other'))));
    await assertFails(getDoc(doc(as('dev'), mPath('other'))));
    await assertSucceeds(getDocs(query(collection(as('dev'), `organizations/${ORG_A}/meetings`),
      where('createdBy', '==', 'dev'), orderBy('createdAt', 'desc'), limit(50))));
    await assertFails(getDocs(collection(as('dev'), `organizations/${ORG_A}/meetings`)));
    await assertFails(getDoc(doc(as('bOwner'), mPath('other'))));
  });

  test('author saves results; immutable fields stay; others cannot edit', async () => {
    await seed('m', 'sales');
    const db = as('sales');
    await assertSucceeds(updateDoc(doc(db, mPath('m')), {
      status: 'completed', summary: 'Wants a website', transcript: { fullText: 'Hello', segments: [] },
      analysis: { summary: 'Wants a website' }, analysisModel: 'gemini-2.5-flash',
      updatedBy: 'sales', updatedAt: serverTimestamp(),
    }));
    await assertFails(updateDoc(doc(db, mPath('m')), { createdBy: 'owner', updatedBy: 'sales', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(db, mPath('m')), { status: 'done', updatedBy: 'sales', updatedAt: serverTimestamp() }));
    await assertFails(updateDoc(doc(as('viewer'), mPath('m')), { title: 'x', updatedBy: 'viewer', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(doc(as('admin'), mPath('m')), { title: 'Renamed', updatedBy: 'admin', updatedAt: serverTimestamp() }));
  });

  test('author or projects.manage can delete', async () => {
    await seed('d1', 'sales');
    await seed('d2', 'sales');
    await assertFails(deleteDoc(doc(as('viewer'), mPath('d1'))));
    await assertSucceeds(deleteDoc(doc(as('sales'), mPath('d1'))));
    await assertSucceeds(deleteDoc(doc(as('admin'), mPath('d2'))));
  });

  test('meetings accept storage audio metadata and multiple BYOK providers', async () => {
    const db = as('sales');
    await assertSucceeds(setDoc(doc(db, mPath('aud1')), meetingData('sales', {
      provider: 'openai',
      audioStoragePath: `organizations/${ORG_A}/meetings/aud1/audio.m4a`,
      audioFileName: 'audio.m4a',
      audioMimeType: 'audio/mp4',
      audioBytes: 102400,
    })));
    await assertFails(setDoc(doc(db, mPath('aud_bad_prov')), meetingData('sales', { provider: 'unknown-llm' })));
    await assertFails(setDoc(doc(db, mPath('aud_too_big')), meetingData('sales', { audioBytes: 200 * 1024 * 1024 })));
  });
});

describe('superadmin & platformAdmins', () => {
  const superDb = () => env.authenticatedContext('sa1', { email: 'sa@company.com', email_verified: true, superadmin: true }).firestore();

  test('platformAdmins is server-write-only and readable only by superadmin or self', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'platformAdmins/sa1'), { uid: 'sa1', active: true });
    });
    await assertSucceeds(getDoc(doc(superDb(), 'platformAdmins/sa1')));
    await assertFails(getDoc(doc(as('owner'), 'platformAdmins/sa1')));
    await assertFails(setDoc(doc(superDb(), 'platformAdmins/sa2'), { uid: 'sa2', active: true }));
  });

  test('superadmin can read across organizations while normal users remain isolated', async () => {
    await assertSucceeds(getDoc(doc(superDb(), `organizations/${ORG_B}`)));
    await assertSucceeds(getDoc(doc(superDb(), leadPath(ORG_B, 'leadB'))));
    await assertFails(getDoc(doc(as('owner'), `organizations/${ORG_B}`)));
  });
});

describe('creating an organization from the client', () => {
  const NEW = 'newOrg1';
  const founder = (extra = {}) => env.authenticatedContext('founder', { email: 'founder@x.com', email_verified: true, ...extra }).firestore();

  function orgDoc(uid, overrides = {}) {
    return {
      name: 'Acme', slug: 'acme-abc123', ownerId: uid, logoUrl: null, plan: 'free', status: 'active', settings: {},
      usageLimits: { maxMembers: 25, maxLeads: 5000 }, rolePermissions: { viewer: perms('viewer') }, memberCount: 1,
      industry: '', website: '', phone: '', address: '', description: '',
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(), updatedBy: uid, ...overrides,
    };
  }
  function memberDoc(uid, overrides = {}) {
    return {
      userId: uid, name: 'Founder', email: 'founder@x.com', role: 'owner', permissions: ALL, status: 'active',
      invitedBy: null, joinedAt: serverTimestamp(), updatedAt: serverTimestamp(), ...overrides,
    };
  }
  function mirrorDoc(overrides = {}) {
    return { organizationId: NEW, organizationName: 'Acme', role: 'owner', status: 'active', joinedAt: serverTimestamp(), ...overrides };
  }
  function creationBatch(db, { uid = 'founder', org = {}, member = {}, mirror = {}, skipMember = false, skipMirror = false, activity = true } = {}) {
    const batch = writeBatch(db);
    batch.set(doc(db, `organizations/${NEW}`), orgDoc(uid, org));
    if (!skipMember) batch.set(doc(db, `organizations/${NEW}/members/${uid}`), memberDoc(uid, member));
    if (!skipMirror) batch.set(doc(db, `users/${uid}/memberships/${NEW}`), mirrorDoc(mirror));
    if (activity) {
      batch.set(doc(db, `organizations/${NEW}/activityLogs/created`), {
        organizationId: NEW, action: 'organization.created', entityType: 'organization', entityId: NEW,
        leadId: null, projectId: null, actorId: uid, actorName: 'Founder', summary: 'Founder created the organization',
        createdAt: serverTimestamp(),
      });
    }
    return batch.commit();
  }

  test('a verified user creates an organization with only a name and becomes its owner', async () => {
    await assertSucceeds(creationBatch(founder()));
    await assertSucceeds(getDoc(doc(founder(), `organizations/${NEW}`)));
    await assertSucceeds(getDocs(collection(founder(), 'users/founder/memberships')));
  });

  test('the organization alone, without the owner member and mirror, is rejected', async () => {
    await assertFails(creationBatch(founder(), { skipMember: true }));
    await assertFails(creationBatch(founder(), { skipMirror: true }));
  });

  test('cannot create an organization owned by someone else', async () => {
    await assertFails(creationBatch(founder(), { org: { ownerId: 'owner' } }));
  });

  test('cannot make the creator anything but an active owner with all permissions', async () => {
    await assertFails(creationBatch(founder(), { member: { role: 'admin' } }));
    await assertFails(creationBatch(founder(), { member: { permissions: perms('viewer') } }));
    await assertFails(creationBatch(founder(), { mirror: { role: 'admin' } }));
  });

  test('cannot set a paid plan, custom limits or an empty name at creation', async () => {
    await assertFails(creationBatch(founder(), { org: { plan: 'enterprise' } }));
    await assertFails(creationBatch(founder(), { org: { usageLimits: { maxMembers: 9999, maxLeads: 9999 } } }));
    await assertFails(creationBatch(founder(), { org: { name: '' } }));
  });

  test('unverified and signed-out users cannot create an organization', async () => {
    await assertFails(creationBatch(founder({ email_verified: false })));
    await assertFails(setDoc(doc(anon(), `organizations/${NEW}`), orgDoc('founder')));
  });

  test('cannot add yourself as owner of an existing organization', async () => {
    const db = founder();
    const batch = writeBatch(db);
    batch.set(doc(db, `organizations/${ORG_A}/members/founder`), memberDoc('founder'));
    batch.set(doc(db, `users/founder/memberships/${ORG_A}`), mirrorDoc({ organizationId: ORG_A, organizationName: ORG_A }));
    await assertFails(batch.commit());
    await assertFails(setDoc(doc(db, `organizations/${ORG_A}/members/founder`), memberDoc('founder')));
  });

  test('cannot add another member while creating an organization', async () => {
    const db = founder();
    const batch = writeBatch(db);
    batch.set(doc(db, `organizations/${NEW}`), orgDoc('founder'));
    batch.set(doc(db, `organizations/${NEW}/members/founder`), memberDoc('founder'));
    batch.set(doc(db, `users/founder/memberships/${NEW}`), mirrorDoc());
    batch.set(doc(db, `organizations/${NEW}/members/sales`), memberDoc('sales', { role: 'sales' }));
    await assertFails(batch.commit());
  });
});
