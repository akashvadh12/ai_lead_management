import assert from 'node:assert/strict';
import { test } from 'node:test';

import { assignStableItemIds, deterministicItemId, similarity } from './item-ids.ts';

test('stable item ids: re-analysis keeps ids for the same and reworded items, new items get new ids', () => {
  const first = assignStableItemIds({ decisions: ['Use Flutter for the mobile app', 'Launch in March'], risks: ['Tight deadline'] });
  assert.deepEqual(first.itemIds.decisions, [deterministicItemId('decisions', 'Use Flutter for the mobile app'), deterministicItemId('decisions', 'Launch in March')]);

  const again = assignStableItemIds({ decisions: ['Launch in March', 'Use Flutter for the mobile app (iOS + Android)', 'Blue theme'], risks: ['Tight deadline'] }, [first]);
  assert.equal(again.itemIds.decisions![0], first.itemIds.decisions![1], 'same text keeps its id even when moved');
  assert.equal(again.itemIds.decisions![1], first.itemIds.decisions![0], 'reworded item keeps the earlier id');
  assert.equal(again.itemIds.decisions![2], deterministicItemId('decisions', 'Blue theme'));
  assert.deepEqual(again.itemIds.risks, first.itemIds.risks);
  // Same input, same ids (deterministic).
  assert.deepEqual(assignStableItemIds({ decisions: ['Launch in March'] }, [first]).itemIds, assignStableItemIds({ decisions: ['Launch in March'] }, [first]).itemIds);
});

test('stable item ids: carried across meetings of a project; earlier analyses without ids still match', () => {
  const kickoff = { requirements: [{ title: 'Booking', description: 'Online appointment booking' }], actionItems: [{ task: 'Send the quote' }] };
  const later = assignStableItemIds(
    { requirements: [{ title: 'Booking', description: 'Online appointment booking for patients' }, { title: 'Chat', description: 'Doctor chat' }], actionItems: [{ task: 'Send the quote' }, { task: 'Send the quote' }] },
    [null, kickoff],
  );
  assert.equal(later.itemIds.requirements![0], deterministicItemId('requirements', 'Booking Online appointment booking'));
  assert.notEqual(later.itemIds.requirements![1], later.itemIds.requirements![0]);
  assert.equal(later.itemIds.actionItems![0], deterministicItemId('actionItems', 'Send the quote'));
  assert.equal(later.itemIds.actionItems![1], `${deterministicItemId('actionItems', 'Send the quote')}~2`, 'duplicates are made unique');
});

test('stable item ids: unrelated items do not steal ids; empty items get no id', () => {
  const first = assignStableItemIds({ keyPoints: ['Budget is fixed at 50k'] });
  const next = assignStableItemIds({ keyPoints: ['Hosting on AWS', ''] }, [first]);
  assert.notEqual(next.itemIds.keyPoints![0], first.itemIds.keyPoints![0]);
  assert.equal(next.itemIds.keyPoints![1], '');
  assert.ok(similarity('Use Flutter', 'Use Flutter now') >= 0.5);
  assert.equal(similarity('', 'x'), 0);
});
