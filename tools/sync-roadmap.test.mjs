import assert from 'node:assert/strict';
import test from 'node:test';
import { planChanges } from './sync-roadmap.mjs';

const repository = { nameWithOwner: 'evidence-modeling/Evidence' };
function task(number, sequence, status, blockers = [], text = '') {
  return {
    id: String(number),
    sequence: { number: sequence },
    status: { name: status },
    prerequisites: { text },
    content: {
      repository,
      number,
      state: 'OPEN',
      issueDependenciesSummary: { blockedBy: blockers.length },
      blockedBy: {
        nodes: blockers.map((n) => ({ number: n, state: 'OPEN', repository })),
      },
    },
  };
}

test('only the last closed prerequisite releases a blocked task', () => {
  const item = task(60, 401, 'Blocked', [57], '#56 #57');
  const closed = { number: 56, state: 'CLOSED', repository };
  item.content.blockedBy.nodes.push(closed);
  assert.deepEqual(planChanges([item]), [
    { id: '60', number: 60, field: 'Prerequisites', value: '#57' },
  ]);
  const released = task(60, 401, 'Blocked', [], '#57');
  assert.deepEqual(planChanges([task(55, 101, 'Ready'), released]), [
    { id: '60', number: 60, field: 'Prerequisites', value: '' },
    { id: '60', number: 60, field: 'Status', value: 'Ready' },
  ]);
});

test('reopened blockers return a ready task to blocked, subsequent sync is idle', () => {
  assert.deepEqual(planChanges([task(56, 201, 'Ready', [55])]), [
    { id: '56', number: 56, field: 'Prerequisites', value: '#55' },
    { id: '56', number: 56, field: 'Status', value: 'Blocked' },
  ]);
  assert.deepEqual(planChanges([task(56, 201, 'Blocked', [55], '#55')]), []);
});

test('advance the earliest eligible wave together, respecting manual and out-of-scope items', () => {
  const closed = task(55, 101, 'Ready');
  closed.content.state = 'CLOSED';
  const items = [
    closed,
    { isArchived: true, ...task(64, 102, 'Ready') },
    { content: {} },
    task(45, null, 'Planned'),
    task(46, 504, 'Planned'),
    task(47, 505, 'Planned'),
    task(48, 601, 'Planned'),
    ...['Paused', 'Exploring', 'Done', 'Shipped'].map((s) => task(12, 101, s)),
  ];
  assert.deepEqual(planChanges([task(56, 201, 'In Progress'), ...items]), []);
  assert.deepEqual(planChanges(items), [
    { id: '46', number: 46, field: 'Status', value: 'Ready' },
    { id: '47', number: 47, field: 'Status', value: 'Ready' },
  ]);
});

test('unreadable dependency details cannot clear a real blocker', () => {
  const item = task(65, 202, 'Blocked', [64]);
  item.content.blockedBy.nodes = [];
  assert.throws(
    () => planChanges([item]),
    /Incomplete dependency list for #65/,
  );
});
