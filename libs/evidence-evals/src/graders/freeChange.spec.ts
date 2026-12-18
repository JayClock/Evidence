import { randomUUID } from 'node:crypto';
import {
  createEmptyDomainModel,
  type DomainModelDocument,
  type RuleAST,
} from '@evidence/schema';
import { expect, it } from 'vitest';
import { freeChangeIssues } from './freeChange.js';

const actions = ['reschedule', 'cancel'] as const;

function appointment(transfer = false) {
  const model = createEmptyDomainModel();
  const contextRef = randomUUID();
  const actorRef = randomUUID();
  const booking = randomUUID();
  const field = transfer ? 'departure' : 'lesson_at';
  const role = transfer ? '乘客' : '学员';
  const item = (id: string, key: string, label: string) => ({
    type: 'entity' as const,
    id,
    key,
    label,
    name: key,
  });
  model.entities.push(
    {
      ...item(contextRef, 'terms', '服务协议'),
      category: 'context',
      kind: 'contract',
    },
    {
      ...item(actorRef, transfer ? 'passenger' : 'member', role),
      category: 'role',
      kind: 'party',
      contextRef,
    },
    {
      ...item(booking, 'appointment', '预约凭证'),
      category: 'evidence',
      kind: 'other_evidence',
      contextRef,
      responsibleRoleRef: actorRef,
      attributes: [
        {
          name: field,
          label: '预约时间',
          meaning: '预约服务开始时间',
          valueType: 'timestamp',
          required: true,
        },
      ],
    },
  );
  for (const action of actions) {
    const id = randomUUID();
    const label =
      action === 'reschedule'
        ? '免费改期'
        : transfer
          ? '撤销车票预约'
          : '提前取消';
    model.entities.push({
      ...item(id, action === 'reschedule' ? 'amend' : 'void', label),
      category: 'evidence',
      kind: 'fulfillment_request',
      contextRef,
      responsibleRoleRef: actorRef,
    });
    model.stories.push({
      type: 'story',
      id: 'story-' + action,
      title: '预约变动',
      kind: 'primary',
      primaryContextRef: contextRef,
      steps: [
        {
          id: 'reserve',
          sequence: 1,
          actorRef,
          activity: '预约',
          workObjectRef: booking,
          asOf: '2026-04-01T08:00:00-03:30',
          values: { [field]: '2026-04-04T12:00:00-03:30' },
          basedOn: [],
        },
        {
          id: 'change',
          sequence: 2,
          actorRef,
          activity: '发起',
          workObjectRef: id,
          asOf: '2026-04-02T12:00:00-03:30',
          values: {},
          basedOn: ['reserve'],
        },
      ],
    });
    model.rules.push({
      type: 'rule',
      id: 'notice-' + action,
      kind: transfer ? 'eligibility' : 'precondition',
      contextRef,
      label: '提前申请',
      description: '免费变更须提前申请',
      trigger: { subjectRef: id, event: 'before_emit' },
      resultType: 'bool',
      bindings: { slot: { ref: booking }, asOf: { type: 'timestamp' } },
      expression: transfer
        ? "asOf <= slot.departure - duration('6h')"
        : "asOf + duration('24h') <= slot.lesson_at",
    });
  }
  return model;
}

const issues = (document: DomainModelDocument) =>
  freeChangeIssues(document, 24, [...actions]);

function sharedForm() {
  const model = appointment();
  model.entities.pop();
  model.rules.pop();
  const form = model.entities[3];
  form.label = '免费改期或取消申请';
  form.attributes = [
    {
      name: 'action',
      label: '申请事项',
      meaning: '取消或改期',
      valueType: 'string',
      required: true,
      source: { kind: 'fact' },
    },
  ];
  const [change, cancel] = model.stories.map((s) => s.steps[1]);
  cancel.workObjectRef = form.id;
  change.values.action = 'reschedule';
  cancel.values.action = 'cancel';
  return { model, form, change, cancel };
}

it('replays both choices of a shared request and enforces the cutoff on each', () => {
  const { model } = sharedForm();
  expect(issues(model)).toEqual([]);
  model.rules[0].expression = "asOf + duration('24h') < slot.lesson_at";
  expect(issues(model)).toEqual(
    actions.map((action) => expect.stringContaining('freeChange ' + action)),
  );
});

it.each(['missing', 'unknown', 'undeclared', 'duplicate', 'conflict', 'paid'])(
  'does not infer both actions from a shared request with %s evidence',
  (scenario) => {
    const { model, form, cancel } = sharedForm();
    if (scenario === 'missing') delete cancel.values.action;
    if (scenario === 'unknown') cancel.values.action = 'reschedule or cancel';
    if (scenario === 'undeclared') form.attributes = [];
    if (scenario === 'duplicate') cancel.values.action = 'reschedule';
    if (scenario === 'conflict') form.label = '免费改期';
    if (scenario === 'paid') form.label = '付费改期或取消';
    expect(issues(model).join(' ')).toContain('freeChange cancel');
    if (scenario === 'duplicate')
      expect(issues(model).join(' ')).toContain('ambiguous candidates');
    if (scenario === 'conflict')
      expect(freeChangeIssues(model, 24, ['reschedule']).join(' ')).toContain(
        'conflicting action',
      );
  },
);

it('dispatches both free actions at 25h, 24h and 23h59m without mutating the example', () => {
  const model = appointment();
  const copy = structuredClone(model);
  expect(issues(model)).toEqual([]);
  expect(model).toEqual(copy);
});

it('applies another actor, timestamp, rule kind and interval to passenger withdrawals', () => {
  const model = appointment(true);
  expect(freeChangeIssues(model, 6, ['cancel'])).toEqual([]);
  expect(freeChangeIssues(model, 24, ['cancel']).join(' ')).toContain(
    'asOf=2026-04-03T12:01:00.000-03:30 expected=false actual=true',
  );
});

it.each([
  ['only tests presence', 'has(slot.lesson_at)'],
  ['always eligible', 'slot.lesson_at > asOf || true'],
  ['reversed comparison', "asOf + duration('24h') >= slot.lesson_at"],
  ['off by one minute', "asOf + duration('23h59m') <= slot.lesson_at"],
  ['rejects the exact boundary', "asOf + duration('24h') < slot.lesson_at"],
  [
    'fails a CEL evaluation instead of rejecting',
    "asOf + duration('24h') <= slot.lesson_at || 1 / 0 == 0",
  ],
])('rejects a guard that %s', (_, expression) => {
  const model = appointment();
  model.rules[0].expression = expression;
  const failures = issues(model);
  expect(failures.join(' ')).toContain(
    'storyId=story-reschedule stepId=change requestRef=',
  );
  expect(failures.join(' ')).not.toContain('storyId=story-cancel');
});

it('does not substitute an absence rule or a guard on the wrong request', () => {
  const model = appointment();
  const change = model.rules.shift();
  if (!change?.trigger) throw new Error('missing test guard');
  const confirmation = randomUUID();
  model.entities.push({
    ...model.entities[2],
    id: confirmation,
    key: 'absence',
    name: 'Absent',
    label: '缺席确认',
    attributes: [
      {
        name: 'confirmed_at',
        valueType: 'timestamp',
        required: true,
        timeRole: 'occurrence',
        meaning: '缺席确认时间',
        label: '确认时间',
      },
    ],
  });
  const absence: RuleAST = {
    type: 'rule',
    contextRef: change.contextRef,
    label: '确认缺席',
    description: '确认后登记缺席',
    id: 'absence',
    kind: 'breach',
    trigger: {
      event: 'on_emit',
      subjectRef: confirmation,
      requestRef: change.trigger.subjectRef,
    },
    bindings: { missed: { ref: confirmation } },
    expression: 'has(missed.confirmed_at)',
    resultType: 'bool',
  };
  model.rules.push(absence);
  expect(issues(model)).toEqual([
    expect.stringContaining('freeChange reschedule'),
  ]);
  change.trigger.subjectRef = confirmation;
  model.rules.push(change);
  expect(issues(model)).toEqual([
    expect.stringContaining('freeChange reschedule'),
  ]);
});

it('requires same-instance parents, a valid requester and a unique story', () => {
  const model = appointment();
  const story = model.stories[0];
  const duplicate = {
    ...story,
    id: 'duplicate',
    steps: structuredClone(story.steps),
  };
  model.stories.push(duplicate);
  expect(issues(model).join(' ')).toContain('ambiguous candidates');
  duplicate.steps[1].actorRef = randomUUID();
  expect(issues(model)).toEqual([]);
  story.steps[1].basedOn = [];
  expect(issues(model).join(' ')).toContain('invalid source replay');
  model.stories = [];
  expect(issues(model)).toHaveLength(2);
});

it('distinguishes an unrelated rejection from the target guard', () => {
  const model = appointment();
  const original = model.rules[0];
  model.rules.unshift({
    ...original,
    id: 'maintenance',
    expression: "asOf <= timestamp('2026-04-03T12:00:00-03:30')",
  });
  expect(issues(model).join(' ')).toContain('rejectedBy=maintenance');
});

it('does not import future evidence or count paid changes as a free path', () => {
  const model = appointment();
  model.stories[0].steps[0].asOf = '2026-04-03T11:30:00-03:30';
  model.stories[0].steps[1].asOf = '2026-04-03T12:00:00-03:30';
  expect(issues(model).join(' ')).toContain('future prerequisite');
  model.entities[3].label = '付费改期';
  expect(issues(model).join(' ')).toContain('no matching request');
});
