import assert from 'node:assert/strict';
import { test } from 'node:test';

import { embedEditorPath, embedOpenPath, hasEmbedHost, isEmbedParam, parseEmbedAuthFragment, parseEmbedMessage, parseEmbedOpenParams, postEmbedEvent, safeEmbedNext, safeParentOrigin, shareOrCopyLink } from './embed.ts';

test('embed: safe continue paths allow only editor pages', () => {
  assert.equal(safeEmbedNext('/embed/documents/abc?org=o1'), '/embed/documents/abc?org=o1');
  assert.equal(safeEmbedNext('/documents/abc?org=o1&embed=1'), '/documents/abc?org=o1&embed=1');
  assert.equal(safeEmbedNext('/embed/documents/open?scope=meeting&id=m'), '/embed/documents/open?scope=meeting&id=m');
  for (const bad of ['https://evil.test/documents/x', '//evil.test/documents', '/\\evil.test', '/settings', '/documents/../settings', '/embed/documents/%2f%2fevil', 'documents/x', '/documents x', '', null, undefined]) {
    assert.equal(safeEmbedNext(bad as string), '/embed/documents', String(bad));
  }
  assert.equal(safeEmbedNext('/meetings', '/x'), '/x');
});

test('embed: parent origins must be https or localhost', () => {
  assert.equal(safeParentOrigin('https://app.example.com'), 'https://app.example.com');
  assert.equal(safeParentOrigin('http://localhost:5000'), 'http://localhost:5000');
  assert.equal(safeParentOrigin('http://evil.test'), null);
  assert.equal(safeParentOrigin('https://app.example.com/path'), null);
  assert.equal(safeParentOrigin('javascript:alert(1)'), null);
  assert.equal(safeParentOrigin(null), null);
});

test('embed: events go to the Flutter channel, InAppWebView and a known parent', () => {
  const got: unknown[] = [];
  const handler: unknown[] = [];
  const framed: Array<[unknown, string]> = [];
  const parent = { postMessage: (m: unknown, o: string) => framed.push([m, o]) };
  const win = { BrieflyEditor: { postMessage: (s: string) => got.push(JSON.parse(s)) }, flutter_inappwebview: { callHandler: (_n: string, m: unknown) => handler.push(m) }, parent, self: {} };
  assert.equal(hasEmbedHost(win), true);
  assert.equal(postEmbedEvent(win, { type: 'save', status: 'saved', revision: 3, savedAt: null }, 'https://host.test'), 3);
  assert.deepEqual(got[0], { type: 'save', status: 'saved', revision: 3, savedAt: null, source: 'briefly-pdf-editor', version: 1 });
  assert.deepEqual(handler[0], got[0]);
  assert.deepEqual(framed[0], [got[0], 'https://host.test']);
  // No parent origin: never posted to the parent; no host at all: nothing sent and no throw.
  assert.equal(postEmbedEvent({ parent, self: {} }, { type: 'close', revision: 1 }), 0);
  assert.equal(hasEmbedHost({ parent: undefined, self: {} }), false);
  const throwing = { BrieflyEditor: { postMessage: () => { throw new Error('gone'); } } };
  assert.equal(postEmbedEvent(throwing, { type: 'auth-required' }), 0);
});

test('embed: message parsing, flags, paths and auth fragment', () => {
  assert.deepEqual(parseEmbedMessage('{"source":"briefly-pdf-editor","version":1,"type":"close","revision":2}'), { source: 'briefly-pdf-editor', version: 1, type: 'close', revision: 2 });
  assert.equal(parseEmbedMessage('{"type":"close"}'), null);
  assert.equal(parseEmbedMessage('nope'), null);
  assert.equal(isEmbedParam('1'), true);
  assert.equal(isEmbedParam('true'), true);
  assert.equal(isEmbedParam('0'), false);
  assert.equal(isEmbedParam(null), false);
  assert.equal(embedEditorPath('o 1', 'd/1'), '/embed/documents/d%2F1?org=o%201');
  const open = embedOpenPath({ orgId: 'o1', scope: 'plan', scopeId: 'p1', projectId: 'pr1', audience: 'team', language: 'hi' });
  assert.equal(open, '/embed/documents/open?org=o1&scope=plan&id=p1&audience=team&language=hi&projectId=pr1');
  assert.deepEqual(parseEmbedOpenParams(new URL(`https://x.test${open}`).searchParams), { orgId: 'o1', scope: 'plan', scopeId: 'p1', projectId: 'pr1', audience: 'team', language: 'hi' });
  assert.equal(parseEmbedOpenParams(new URLSearchParams('org=o1&scope=plan&id=p1')), null, 'plans need their project');
  assert.equal(parseEmbedOpenParams(new URLSearchParams('org=o1&scope=lead&id=x')), null);
  assert.equal(parseEmbedOpenParams(new URLSearchParams('org=o1&scope=meeting&id=m&language=fr')), null);
  assert.equal(parseEmbedOpenParams(new URLSearchParams('org=o1&scope=meeting&id=m'))?.audience, 'client');
  assert.deepEqual(parseEmbedAuthFragment('#token=abc.def&next=%2Fembed%2Fdocuments%2Fd1%3Forg%3Do1'), { token: 'abc.def', next: '/embed/documents/d1?org=o1' });
  assert.deepEqual(parseEmbedAuthFragment('#token=t&next=https%3A%2F%2Fevil.test'), { token: 't', next: '/embed/documents' });
});

test('embed: share links go to the host app, else the browser clipboard', async () => {
  const sent: string[] = [];
  const copied: string[] = [];
  const clipboard = { writeText: async (t: string) => void copied.push(t) };
  assert.equal(await shareOrCopyLink({ BrieflyEditor: { postMessage: (m) => sent.push(m) }, navigator: { clipboard } }, 'https://x.test/share/t', 'Plan'), true);
  assert.equal(sent.length, 1);
  assert.deepEqual(parseEmbedMessage(sent[0]), { type: 'share', url: 'https://x.test/share/t', title: 'Plan', source: 'briefly-pdf-editor', version: 1 });
  assert.equal(copied.length, 0);
  assert.equal(await shareOrCopyLink({ navigator: { clipboard } }, 'https://x.test/share/u', 'Plan'), true);
  assert.deepEqual(copied, ['https://x.test/share/u']);
  const blocked = { writeText: async () => Promise.reject(new Error('denied')) };
  assert.equal(await shareOrCopyLink({ navigator: { clipboard: blocked } }, 'u', 't'), false);
  assert.equal(await shareOrCopyLink({}, 'u', 't'), false);
});
