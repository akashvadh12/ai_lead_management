import assert from 'node:assert/strict';
import test from 'node:test';

import {
  applySpeakerMapToTranscript,
  normalizeTranscriptSpeakers,
  resolveSpeakerDisplayName,
  mergeSpeakers,
  isMeSpeaker,
  seedMapFromLabels,
} from './speakers.ts';

test('normalize maps Speaker N to spk_N', () => {
  const out = normalizeTranscriptSpeakers({
    segments: [
      { speaker: 'Speaker 1', text: 'Hi' },
      { speaker: 'Speaker 2', text: 'Hello' },
      { speaker: 'Speaker 1', text: 'Again' },
    ],
  });
  assert.deepEqual(out.speakers, ['spk_1', 'spk_2']);
  assert.equal(out.segments[0].speaker, 'spk_1');
  assert.equal(out.segments[1].speaker, 'spk_2');
  assert.equal(out.segments[2].speaker, 'spk_1');
  assert.equal(out.speakerMap.spk_1.label, 'Speaker 1');
  assert.equal(out.speakerMap.spk_1.displayName, '');
  assert.equal(out.speakerMap.spk_1.type, 'custom');
  assert.equal(out.speakerMap.spk_1.refId, null);
});

test('same label keeps one id', () => {
  const out = normalizeTranscriptSpeakers({
    segments: [
      { speaker: 'Client', text: 'A' },
      { speaker: 'client', text: 'B' },
    ],
  });
  assert.deepEqual(out.speakers, ['spk_1']);
  assert.equal(out.segments[1].speaker, 'spk_1');
});

test('named label becomes spk with original label', () => {
  const out = normalizeTranscriptSpeakers({
    segments: [{ speaker: 'Rahul (Client)', text: 'Hi' }],
  });
  assert.equal(out.segments[0].speaker, 'spk_1');
  assert.equal(out.speakerMap.spk_1.label, 'Rahul (Client)');
});

test('existing spk ids stay stable and map kept', () => {
  const out = normalizeTranscriptSpeakers({
    segments: [
      { speaker: 'spk_1', text: 'A' },
      { speaker: 'Speaker 2', text: 'B' },
    ],
    speakerMap: {
      spk_1: { label: 'Speaker 1', displayName: 'Akash', type: 'user', refId: 'u1' },
    },
  });
  assert.equal(out.segments[0].speaker, 'spk_1');
  assert.equal(out.speakerMap.spk_1.displayName, 'Akash');
  assert.equal(out.segments[1].speaker, 'spk_2');
  assert.equal(out.speakerMap.spk_2.label, 'Speaker 2');
});

test('resolveSpeakerDisplayName prefers displayName then label then id', () => {
  const map = {
    spk_1: { label: 'Speaker 1', displayName: 'Akash', type: 'user' as const, refId: 'u1' },
    spk_2: { label: 'Speaker 2', displayName: '', type: 'custom' as const, refId: null },
  };
  assert.equal(resolveSpeakerDisplayName(map, 'spk_1'), 'Akash');
  assert.equal(resolveSpeakerDisplayName(map, 'spk_2'), 'Speaker 2');
  assert.equal(resolveSpeakerDisplayName(undefined, 'spk_9'), 'spk_9');
});

test('mergeSpeakers remaps source onto target', () => {
  const map = {
    spk_1: { label: 'Speaker 1', displayName: 'Akash', type: 'user' as const, refId: 'u1' },
    spk_3: { label: 'Speaker 3', displayName: 'Also Akash', type: 'custom' as const, refId: null },
  };
  const segments = [{ speaker: 'spk_3' }, { speaker: 'spk_1' }];
  const out = mergeSpeakers(map, segments, 'spk_3', 'spk_1');
  assert.equal(out.segments[0].speaker, 'spk_1');
  assert.equal(out.speakerMap.spk_3, undefined);
  assert.equal(out.speakerMap.spk_1.displayName, 'Akash');
});

test('isMeSpeaker', () => {
  assert.equal(isMeSpeaker({ label: '', displayName: 'A', type: 'user', refId: 'u1' }, 'u1'), true);
  assert.equal(isMeSpeaker({ label: '', displayName: 'L', type: 'lead', refId: 'l1' }, 'u1'), false);
  assert.equal(isMeSpeaker(undefined, 'u1'), false);
});

test('seedMapFromLabels', () => {
  const map = seedMapFromLabels(['Speaker 1', 'Speaker 2', 'Speaker 1']);
  assert.deepEqual(Object.keys(map).sort(), ['spk_1', 'spk_2']);
});

test('empty speakers → empty map', () => {
  const out = normalizeTranscriptSpeakers({ segments: [{ speaker: '', text: 'x' }] });
  assert.deepEqual(out.speakers, []);
  assert.deepEqual(out.speakerMap, {});
});

test('applySpeakerMapToTranscript updates fullText with resolved speaker names across translations', () => {
  const updated = applySpeakerMapToTranscript(
    {
      language: 'hi',
      speakers: ['spk_1', 'spk_2'],
      segments: [
        { start: '00:01', speaker: 'spk_1', text: 'Namaste' },
        { start: '00:04', speaker: 'spk_2', text: 'Kaise ho' },
      ],
      fullText: '[00:01] spk_1: Namaste',
    },
    {
      spk_1: { label: 'Speaker 1', displayName: 'Dewashish', type: 'user', refId: 'u1' },
      spk_2: { label: 'Speaker 2', displayName: '', type: 'custom', refId: null },
    },
  );
  assert.equal(updated.fullText, '[00:01] Dewashish: Namaste\n[00:04] Speaker 2: Kaise ho');
  assert.equal(updated.speakerMap?.spk_1?.displayName, 'Dewashish');
});
