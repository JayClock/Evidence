import assert from 'node:assert/strict';
import test from 'node:test';
import { roleHandoffs } from '../actions/handoffs.mjs';

function handoffPlan() {
  const open = {
    method: 'POST',
    operationId: 'open',
    path: '/tickets',
    resource: 'ticket',
  };
  const close = {
    method: 'POST',
    operationId: 'close',
    path: '/tickets/{id}/close',
    resource: 'ticket',
  };
  const status = {
    issues: [
      {
        code: 'API_ROLE_ISOLATED_STEP',
        targetRef: 'ticket',
        message: '角色「提交方」虽有权执行 /tickets，但无法推进。',
      },
    ],
  };
  const map = {
    roles: [
      { roleRef: 'requester', label: '提交方', operations: [open] },
      { roleRef: 'reviewer', label: '审阅方', operations: [close] },
      { roleRef: 'observer', label: '观察方', operations: [open] },
    ],
    resources: [
      {
        entityRef: 'ticket',
        entityKey: 'ticket',
        label: '工单',
        states: [{ links: [close] }],
      },
    ],
  };
  const opened = {
    occurrenceId: 'opened',
    route: open,
    actingRoleRef: 'requester',
    status: 201,
    dependencies: [],
    navigation: { kind: 'entry' },
  };
  const closed = {
    occurrenceId: 'closed',
    route: close,
    actingRoleRef: 'reviewer',
    status: 201,
    dependencies: ['opened'],
    navigation: { kind: 'link' },
  };
  const steps = [opened, closed];
  const plan = { data: { flows: [{ id: 'handoff', tier: 'smoke', steps }] } };
  return {
    map,
    status,
    steps,
    closed,
    check: (exclusions) => roleHandoffs(status, map, plan, exclusions),
  };
}

test('a handoff must use an earlier occurrence and a link available to the next role', () => {
  const { check, closed, steps, map } = handoffPlan();
  assert.deepEqual(check(), {
    target: ['仅清单'],
    rows: [
      {
        actor: '提交方',
        operation: 'open',
        resource: '工单',
        flow: 'handoff',
        from: 'opened',
        to: 'closed',
        nextRole: '审阅方',
        navigation: ['entry', 'link'],
      },
    ],
  });
  closed.dependencies = ['other'];
  assert.throws(check, /No demonstrated handoff/);
  closed.dependencies = ['opened'];
  steps.reverse();
  assert.throws(check, /No demonstrated handoff/);
  steps.reverse();
  map.roles[1].operations = [];
  assert.throws(check, /No demonstrated handoff/);
});

test('only explicitly excluded, unused writers may lack a handoff', () => {
  const { check, status, steps } = handoffPlan();
  status.issues.push({
    ...status.issues[0],
    message: '角色「观察方」虽有权执行 /tickets，但无法推进。',
  });
  assert.throws(check, /No demonstrated handoff/);
  const exclusions = ['观察方/open'];
  assert.deepEqual(check(exclusions).rows[1], {
    actor: '观察方',
    operation: 'open',
    resource: '工单',
    excluded: true,
  });
  assert.throws(
    () => check([...exclusions, '未知方/open']),
    /Unknown handoff exclusion/,
  );
  assert.throws(
    () => check([...exclusions, ...exclusions]),
    /Duplicate handoff exclusions/,
  );
  steps.push({ ...steps[0], actingRoleRef: 'observer' });
  assert.throws(() => check(exclusions), /newly demonstrated role/);
});

test('reject an empty or duplicate handoff inventory', () => {
  const { check, status } = handoffPlan();
  status.issues.push(status.issues[0]);
  assert.throws(check, /Duplicate role-isolated operations/);
  status.issues = [];
  assert.throws(check, /No role-isolated operations/);
});
