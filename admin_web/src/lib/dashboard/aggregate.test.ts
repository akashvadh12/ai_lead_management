import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDashboard, type DashboardMeetingRow } from './aggregate.ts';

const m = (id: string, createdAt: string, status: string): DashboardMeetingRow => ({
  id, title: id, status, source: 'recording', projectId: 'p1', projectName: 'P', leadName: '', durationSeconds: 120,
  analysisId: status === 'completed' ? `a-${id}` : null, transcriptionModel: null, audioStoragePath: 'x',
  createdBy: 'u', createdByName: 'U', createdAt,
});

test('buildDashboard computes totals, monthly trend and an 8-month series', () => {
  const d = buildDashboard({
    now: new Date('2026-12-10T00:00:00Z'),
    projects: [{ id: 'p1', status: 'active', createdAt: '2026-12-01T00:00:00Z' }],
    meetings: [
      m('a', '2026-12-02T00:00:00Z', 'completed'),
      m('b', '2026-12-03T00:00:00Z', 'transcribed'),
      m('c', '2026-11-05T00:00:00Z', 'recorded'),
    ],
    plans: [{ id: 'pl', createdAt: '2026-12-04T00:00:00Z', status: 'draft' }],
    analyses: [{ id: 'x', createdAt: '2026-12-02T00:00:00Z' }],
  });
  assert.equal(d.stats.sessions.total, 3);
  assert.equal(d.stats.sessions.thisMonth, 2);
  assert.equal(d.stats.sessions.trendPct, 100);
  assert.equal(d.stats.transcripts.total, 2);
  assert.equal(d.stats.plans.total, 1);
  assert.equal(d.stats.totalMinutes, 6);
  assert.equal(d.series.length, 8);
  assert.equal(d.series.at(-1)!.month, 'Dec');
  assert.equal(d.series.at(-1)!.sessions, 2);
  assert.equal(d.series.at(-2)!.sessions, 1);
  assert.equal(d.recentSessions[0]!.id, 'a');
});
