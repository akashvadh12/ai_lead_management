import assert from 'node:assert/strict';
import test from 'node:test';
import { filterProjectOptions } from './project-filter.ts';

const projects = [
  { id: '1', name: 'Website Revamp', leadName: 'Acme Corp' },
  { id: '2', name: 'Mobile App', leadName: 'Globex' },
  { id: '3', name: 'CRM', leadName: 'Acme Corp' },
];

test('empty query keeps every project', () => {
  assert.equal(filterProjectOptions(projects, '   ').length, 3);
});

test('matches project name or client name, ignoring case', () => {
  assert.deepEqual(filterProjectOptions(projects, 'mobile').map((p) => p.id), ['2']);
  assert.deepEqual(filterProjectOptions(projects, 'ACME').map((p) => p.id), ['1', '3']);
  assert.deepEqual(filterProjectOptions(projects, 'nothing'), []);
});
