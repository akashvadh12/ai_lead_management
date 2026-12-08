// End-to-end tests for the Cloud Functions + rules, against the Auth,
// Firestore and Functions emulators. Run via scripts/test_firebase.sh.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth } from 'firebase/auth';
import {
  collection, collectionGroup, connectFirestoreEmulator, doc, getDoc, getDocs, initializeFirestore, query,
  serverTimestamp, setDoc, where,
} from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

const PROJECT = process.env.GCLOUD_PROJECT ?? 'demo-lead-intel';
const HOST = '127.0.0.1';
const AUTH_PORT = 9095;
const FS_PORT = 8095;
const FN_PORT = 5095;
const REGION = 'us-central1';
const run = Date.now().toString(36);
const apps = [];

async function newUser(label) {
  const app = initializeApp({ projectId: PROJECT, apiKey: 'demo-api-key', appId: `1:0:web:${label}` }, `${label}-${run}`);
  apps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${HOST}:${AUTH_PORT}`, { disableWarnings: true });
  const db = initializeFirestore(app, {});
  connectFirestoreEmulator(db, HOST, FS_PORT);
  const fns = getFunctions(app, REGION);
  connectFunctionsEmulator(fns, HOST, FN_PORT);
  const email = `${label}-${run}@example.com`;
  const cred = await createUserWithEmailAndPassword(auth, email, 'password123');
  // Mark email verified through the Auth emulator admin API.
  const res = await fetch(`http://${HOST}:${AUTH_PORT}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:update`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ localId: cred.user.uid, emailVerified: true }),
  });
  assert.equal(res.status, 200, await res.text());
  await cred.user.reload();
  await cred.user.getIdToken(true);
  await setDoc(doc(db, `users/${cred.user.uid}`), {
    name: label, email, phone: '', photoUrl: null, status: 'active', lastOrganizationId: null,
    createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
  const call = (name, data) => httpsCallable(fns, name)(data).then((r) => r.data);
  return { uid: cred.user.uid, email, db, call, auth };
}

async function expectCode(promise, code) {
  await assert.rejects(promise, (err) => {
    assert.equal(err.code, `functions/${code}`, `expected ${code}, got ${err.code}: ${err.message}`);
    return true;
  });
}

async function waitFor(fn, { timeout = 15000, interval = 300 } = {}) {
  const start = Date.now();
  for (;;) {
    const value = await fn();
    if (value) return value;
    if (Date.now() - start > timeout) throw new Error('Timed out waiting for condition');
    await new Promise((r) => setTimeout(r, interval));
  }
}

let owner, sales, admin, outsider, orgId;

before(async () => {
  owner = await newUser('owner');
  sales = await newUser('sales');
  admin = await newUser('admin');
  outsider = await newUser('outsider');
});
after(async () => {
  for (const app of apps) await deleteApp(app);
});

describe('organization lifecycle', () => {
  test('createOrganization makes the caller owner with all permissions', async () => {
    const result = await owner.call('createOrganization', { name: 'ABC Digital', industry: 'IT' });
    orgId = result.organizationId;
    assert.ok(orgId);
    const member = await getDoc(doc(owner.db, `organizations/${orgId}/members/${owner.uid}`));
    assert.equal(member.get('role'), 'owner');
    assert.ok(member.get('permissions').includes('members.manage'));
    const mirror = await getDoc(doc(owner.db, `users/${owner.uid}/memberships/${orgId}`));
    assert.equal(mirror.get('organizationName'), 'ABC Digital');
  });

  test('createOrganization validates input', async () => {
    await expectCode(owner.call('createOrganization', { name: '' }), 'invalid-argument');
  });

  test('outsiders cannot read the organization or invite', async () => {
    await assert.rejects(getDoc(doc(outsider.db, `organizations/${orgId}`)));
    await expectCode(outsider.call('inviteMember', { organizationId: orgId, email: 'x@y.com', role: 'sales' }), 'permission-denied');
  });

  test('invite → invitee sees invitation → accepts with role permissions', async () => {
    await owner.call('inviteMember', { organizationId: orgId, email: sales.email, role: 'sales' });
    await owner.call('inviteMember', { organizationId: orgId, email: admin.email, role: 'admin' });
    const invites = await getDocs(query(collectionGroup(sales.db, 'invitations'), where('email', '==', sales.email), where('status', '==', 'pending')));
    assert.equal(invites.size, 1);
    // Wrong user cannot accept someone else's invitation.
    await expectCode(outsider.call('acceptInvitation', { organizationId: orgId, invitationId: invites.docs[0].id }), 'permission-denied');
    await sales.call('acceptInvitation', { organizationId: orgId, invitationId: invites.docs[0].id });
    const member = await getDoc(doc(sales.db, `organizations/${orgId}/members/${sales.uid}`));
    assert.equal(member.get('role'), 'sales');
    assert.ok(member.get('permissions').includes('leads.create'));
    assert.ok(!member.get('permissions').includes('members.invite'));
    const adminInv = await getDocs(query(collectionGroup(admin.db, 'invitations'), where('email', '==', admin.email), where('status', '==', 'pending')));
    await admin.call('acceptInvitation', { organizationId: orgId, invitationId: adminInv.docs[0].id });
  });

  test('re-inviting an existing member fails; sales cannot invite', async () => {
    await expectCode(owner.call('inviteMember', { organizationId: orgId, email: sales.email, role: 'viewer' }), 'already-exists');
    await expectCode(sales.call('inviteMember', { organizationId: orgId, email: 'z@y.com', role: 'viewer' }), 'permission-denied');
  });

  test('admin cannot invite another admin or manage the owner', async () => {
    await expectCode(admin.call('inviteMember', { organizationId: orgId, email: 'adm2@y.com', role: 'admin' }), 'permission-denied');
    await expectCode(admin.call('removeMember', { organizationId: orgId, userId: owner.uid }), 'permission-denied');
    await expectCode(admin.call('updateMemberRole', { organizationId: orgId, userId: owner.uid, role: 'viewer' }), 'permission-denied');
  });

  test('revokeInvitation marks it revoked', async () => {
    const { invitationId } = await admin.call('inviteMember', { organizationId: orgId, email: 'later@y.com', role: 'viewer' });
    await admin.call('revokeInvitation', { organizationId: orgId, invitationId });
    const inv = await getDoc(doc(owner.db, `organizations/${orgId}/invitations/${invitationId}`));
    assert.equal(inv.get('status'), 'revoked');
  });
});

describe('roles and permissions', () => {
  test('updateMemberRole recomputes permissions', async () => {
    await admin.call('updateMemberRole', { organizationId: orgId, userId: sales.uid, role: 'developer' });
    const member = await getDoc(doc(sales.db, `organizations/${orgId}/members/${sales.uid}`));
    assert.equal(member.get('role'), 'developer');
    assert.ok(!member.get('permissions').includes('leads.view'));
    const mirror = await getDoc(doc(sales.db, `users/${sales.uid}/memberships/${orgId}`));
    assert.equal(mirror.get('role'), 'developer');
    await assert.rejects(getDocs(collection(sales.db, `organizations/${orgId}/leads`)));
  });

  test('updateRolePermissions changes the role for existing members', async () => {
    await owner.call('updateRolePermissions', { organizationId: orgId, role: 'developer', permissions: ['members.view', 'leads.view', 'nonsense'] });
    const member = await getDoc(doc(sales.db, `organizations/${orgId}/members/${sales.uid}`));
    assert.deepEqual(member.get('permissions'), ['members.view', 'leads.view']);
    await getDocs(collection(sales.db, `organizations/${orgId}/leads`));
    await expectCode(sales.call('updateRolePermissions', { organizationId: orgId, role: 'viewer', permissions: [] }), 'permission-denied');
  });

  test('cannot change own role', async () => {
    await expectCode(admin.call('updateMemberRole', { organizationId: orgId, userId: admin.uid, role: 'manager' }), 'failed-precondition');
  });

  test('deactivated members lose access', async () => {
    await admin.call('setMemberStatus', { organizationId: orgId, userId: sales.uid, status: 'inactive' });
    await assert.rejects(getDocs(collection(sales.db, `organizations/${orgId}/leads`)));
    const mirror = await getDoc(doc(sales.db, `users/${sales.uid}/memberships/${orgId}`));
    assert.equal(mirror.get('status'), 'inactive');
    await admin.call('setMemberStatus', { organizationId: orgId, userId: sales.uid, status: 'active' });
  });
});

describe('leads, projects and cascading delete', () => {
  let leadId;

  test('lead creation is logged by the trigger', async () => {
    const ref = doc(collection(owner.db, `organizations/${orgId}/leads`));
    leadId = ref.id;
    await setDoc(ref, {
      organizationId: orgId, name: 'ABC Hospital', companyName: 'ABC', contactPerson: '', email: '', phone: '', whatsapp: '',
      source: 'referral', status: 'new', priority: 'medium', assignedTo: sales.uid, assignedToName: 'sales', description: '', tags: [],
      archived: false, lastContactedAt: null, createdBy: owner.uid, createdAt: serverTimestamp(), updatedBy: owner.uid, updatedAt: serverTimestamp(),
    });
    await setDoc(doc(owner.db, `organizations/${orgId}/leads/${leadId}/projects/p1`), {
      organizationId: orgId, leadId, leadName: 'ABC Hospital', name: 'Website', description: '', category: 'website', status: 'discovery',
      objectives: '', scope: '', deliverables: '', budget: null, currency: 'INR', timeline: '', technologies: [], assignedTeam: [],
      overview: '', overviewVersion: 0, createdBy: owner.uid, createdAt: serverTimestamp(), updatedBy: owner.uid, updatedAt: serverTimestamp(),
    });
    await setDoc(doc(owner.db, `organizations/${orgId}/leads/${leadId}/notes/n1`), {
      content: 'note', authorId: owner.uid, authorName: 'owner', createdAt: serverTimestamp(),
    });
    const logs = await waitFor(async () => {
      const snap = await getDocs(query(collection(owner.db, `organizations/${orgId}/activityLogs`), where('leadId', '==', leadId)));
      return snap.size >= 2 ? snap : null;
    });
    const actions = logs.docs.map((d) => d.get('action'));
    assert.ok(actions.includes('lead.created'));
    assert.ok(actions.includes('project.created'));
  });

  test('removeMember unassigns their leads and deletes membership', async () => {
    await owner.call('removeMember', { organizationId: orgId, userId: sales.uid });
    const lead = await getDoc(doc(owner.db, `organizations/${orgId}/leads/${leadId}`));
    assert.equal(lead.get('assignedTo'), null);
    const member = await getDoc(doc(owner.db, `organizations/${orgId}/members/${sales.uid}`));
    assert.equal(member.exists(), false);
    const mirror = await getDoc(doc(sales.db, `users/${sales.uid}/memberships/${orgId}`));
    assert.equal(mirror.exists(), false);
  });

  test('deleteLead requires leads.delete and cascades to sub-collections', async () => {
    await expectCode(outsider.call('deleteLead', { organizationId: orgId, leadId }), 'permission-denied');
    await owner.call('deleteLead', { organizationId: orgId, leadId });
    const lead = await getDoc(doc(owner.db, `organizations/${orgId}/leads/${leadId}`));
    assert.equal(lead.exists(), false);
    const projects = await getDocs(collection(owner.db, `organizations/${orgId}/leads/${leadId}/projects`));
    assert.equal(projects.size, 0);
    const notes = await getDocs(collection(owner.db, `organizations/${orgId}/leads/${leadId}/notes`));
    assert.equal(notes.size, 0);
  });
});
