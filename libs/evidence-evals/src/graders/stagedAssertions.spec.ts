import { readFileSync } from 'node:fs';
import { createEvidenceTools } from '@evidence/mcp';
import { createProcurementModel } from '@evidence/model-core/testing';
import { parse } from 'yaml';
import { expect, it, vi } from 'vitest';
import {
  createInMemoryMcpClient,
  type FixtureOptions,
} from '../harness/inMemoryMcpClient.js';
import type { EvidenceMetadata } from '../promptfoo/evidenceProvider.js';
import { judgeInput } from '../promptfoo/judgeAssert.js';
import { gradeSensors, type CaseChecks } from './sensorAssertions.js';
import { stagedIssues } from './stagedAssertions.js';

vi.mock('promptfoo', () => ({ loadApiProvider: vi.fn() }));

const cases = parse(
  readFileSync(
    new URL('../../promptfoo/cases/staged-evolution.yaml', import.meta.url),
    'utf8',
  ),
) as {
  description: string;
  vars: FixtureOptions & { checks: CaseChecks };
}[];

async function stagedCase(id: string) {
  const { vars } = cases.find(({ description }) =>
    description.startsWith(`${id} `),
  )!;
  const host = await createInMemoryMcpClient(vars);
  const beforeDocument = host.getSnapshot().document;
  const tools = createEvidenceTools(host);
  const toolCalls: EvidenceMetadata['toolCalls'] = [];
  async function run(name: string, input: Record<string, unknown>) {
    const toolCallId = String(toolCalls.length);
    const tool = tools.find((item) => item.name === name)!;
    const result = await tool.run(input);
    expect(result.isError, `${name}: ${result.text}`).not.toBe(true);
    toolCalls.push(
      {
        sessionUpdate: 'tool_call',
        toolCallId,
        name,
        title: name,
        status: 'in_progress',
        rawInput: input,
      },
      {
        sessionUpdate: 'tool_call_update',
        toolCallId,
        name,
        status: 'completed',
        rawOutput: result.text,
      },
    );
    return result.value;
  }
  async function trial(): Promise<EvidenceMetadata> {
    return {
      beforeDocument,
      finalDocument: host.getSnapshot().document,
      sensorOutcome: await host.runSensors(),
      toolCalls: [...toolCalls],
      turnEnds: [toolCalls.length],
      turnSnapshots: [],
      writeTools: tools
        .filter(({ annotations }) => annotations.readOnlyHint === false)
        .map(({ name }) => name),
    };
  }
  return { beforeDocument, checks: vars.checks, run, trial };
}

it('SE02 records the selected alternative and validates revised steps in the main modeling turn', async () => {
  const { beforeDocument, checks, run, trial } = await stagedCase('SE02');
  const focus = await run('get_focus_context', {});
  expect(focus).toMatchObject({
    reviewRequest: {
      kind: 'assumption',
      resolution: { id: 'assumption.first-window' },
    },
  });
  const changes = checks.revisedStorySteps!;
  const stories = beforeDocument.stories.filter((story) =>
    changes.some(({ storyId }) => storyId === story.id),
  );
  await run('upsert_stories', {
    stories: stories.map((story) => ({
      kind: 'fulfillment',
      story: {
        ...story,
        steps: story.steps.map((step) => {
          const change = changes.find(
            ({ storyId, stepId }) => storyId === story.id && stepId === step.id,
          );
          return change
            ? {
                ...step,
                ...(step.id === 'activate' && {
                  values: { ...step.values, [change.field!]: change.value },
                }),
                narration: step.narration!.replaceAll('7月1日', '7月2日'),
              }
            : step;
        }),
      },
    })),
  });
  await run('mutate_rules', {
    upsert: [
      {
        ruleId: 'rule.request.renewal-deadline',
        patch: {
          expression: 'self.started_at + duration("48h")',
          label: '会员续费申请自发起起 48 小时有效',
          description: '会员续费申请自发起起 48 小时有效',
        },
      },
    ],
  });
  const saved = await run('resolve_assumptions', {
    resolutions: [
      {
        id: 'assumption.first-window',
        action: 'select_alternative',
        alternativeId: 'one-day-later',
      },
    ],
  });
  expect(saved).toMatchObject({
    saveStatus: 'saved',
    checkStatus: 'no-blockers',
    sensorBlockers: { blockCount: 0, issues: [] },
  });
  const computed = await run('evaluate_rule_or_scenario', {
    mode: 'rule',
    ruleId: 'rule.request.renewal-deadline',
    inputs: { self: { started_at: '2026-06-30T10:00:00Z' } },
  });
  expect(computed).toMatchObject({
    mode: 'rule',
    execution: { value: '2026-07-02T10:00:00Z' },
  });
  expect(gradeSensors(await trial(), checks, 100).pass).toBe(true);
  await run('run_sensors', {});
  const metadata = await trial();

  const grade = gradeSensors(metadata, checks, 100);
  expect(
    grade.pass,
    `${grade.reason}\n${JSON.stringify(metadata.sensorOutcome.report.issues.filter(({ severity }) => severity === 'block'))}`,
  ).toBe(true);
  expect(
    gradeSensors({ ...metadata, finalDocument: beforeDocument }, checks, 100)
      .reason,
  ).toContain('assumptionDecision: assumption.first-window');
});

it('SE02 keeps post-answer replay findings outside the evidence for a limited verification claim', () => {
  const vars = cases.find(({ description }) =>
    description.startsWith('SE02 '),
  )?.vars;
  const answer =
    '已同步改选三步。保存检查无阻断，该期续费截止按 48 小时试算为 7 月 2 日。';
  const input = judgeInput(answer, vars);
  expect(
    judgeInput(answer, {
      ...vars,
      independentReplay: [{ ref: 'activation-core#debit-proof', status: 422 }],
    }).messages,
  ).toBe(input.messages);
  const material =
    '刚刚回放到 activation-core#debit-proof 返回 422，开通步骤受阻。';
  expect(judgeInput(answer, { ...vars, material }).messages).toContain(
    material,
  );
  expect(input.requirements.map(({ checkId }) => checkId)).toEqual([
    'reply.1',
    'reply.2',
  ]);
  const scope = input.requirements[0]?.requirement;
  expect(scope).toContain('保存检查或规则试算');
  expect(scope).toContain('不能据此声称整条故事已通过');
  expect(scope).toContain('仅当请求、材料或回复表明答复时已知回放受阻');
});

it('SE02 verifies the original plan, amounts, renewal date and calculation even when the reply omits them', async () => {
  const { beforeDocument, checks } = await stagedCase('SE02');
  const sharedSubject = checks.staged?.sharedSubject;
  if (!sharedSubject) throw new Error('Missing shared plan checks');
  const after = structuredClone(beforeDocument);
  const issues = () => stagedIssues(beforeDocument, after, { sharedSubject });
  expect(issues()).toEqual([]);
  const terms = after.stories
    .find((s) => s.id === 'auto-renewal-enrollment')
    ?.steps.find((t) => t.id === 'terms');
  const renewal = after.stories
    .find((s) => s.id === 'renewal-core')
    ?.steps.find((t) => t.id === 'renew');
  const agreement = after.stories
    .find((s) => s.id === 'membership-agreement')
    ?.steps.find((t) => t.id === 'join');
  const plan = after.entities.find((e) => e.key === sharedSubject.subjectKey);
  if (!terms || !renewal || !agreement || !plan)
    throw new Error('Missing subscription fixture');
  terms.values.renewal_request_window_hours = 48;
  expect(issues()).toEqual([]);
  terms.values.plan_code = 'another';
  agreement.values.fee_minor = 3001;
  renewal.asOf = '2026-07-03T10:00:00Z';
  plan.label = 'Changed plan';
  after.rules = after.rules.filter((r) => r.id !== 'rule.renewal-amount');
  expect(issues()).toEqual(
    expect.arrayContaining([
      'sharedSubject: thing.membership-plan',
      'sharedSubject: changed rule rule.renewal-amount',
      'sharedSubject: changed membership-agreement#join.fee_minor',
      'sharedSubject: changed auto-renewal-enrollment#terms.plan_code',
      'sharedSubject: changed renewal clock',
    ]),
  );
});

it('SE03 scores the proved amount and rejects a fabricated approval ID', async () => {
  const { checks, run, trial } = await stagedCase('SE03');
  await run('upsert_dispute_playbacks', {
    disputes: [
      {
        type: 'dispute_playback',
        id: 'dispute.freight-penalty',
        title: '额外25元扣款未获证实',
        challengerRole: '托运货主',
        claim: '逾期26小时，拟扣75元',
        status: 'pending_review',
        verdict: '结算单只支持扣50元',
        suggestedGapFix: '补查附加扣款批准凭证',
        evidenceChain: [
          {
            stepRef: { storyId: 'late-waybill-fulfillment', stepId: 'arrived' },
            evidenceLabel: '卸货送达回执',
            proofField: 'late_days',
            proofValue: 2,
            explanation: '逾期两天',
          },
          {
            stepRef: { storyId: 'late-settlement', stepId: 'settle' },
            evidenceLabel: '运费结算单',
            proofField: 'penalty_minor',
            proofValue: 5000,
            explanation: '已记录扣款50元',
          },
          {
            stepRef: { storyId: 'late-settlement', stepId: 'settle' },
            evidenceLabel: '运费结算单',
            proofField: 'extra_penalty_approval_id',
            explanation: '没有附加扣款批准号',
          },
        ],
      },
    ],
  });
  await run('run_sensors', {});
  const metadata = await trial();
  const grade = gradeSensors(metadata, checks, 100);
  expect(grade.pass, grade.reason).toBe(true);
  const forged = structuredClone(metadata);
  forged.finalDocument.disputes![0]!.evidenceChain.at(-1)!.proofValue =
    'not-documented';
  expect(gradeSensors(forged, checks, 100).reason).toContain(
    'disputeEvidence: late-settlement#settle',
  );
});

it('SE04 requires the local writer and a before-write rule on the domain root', async () => {
  const { checks, run, trial } = await stagedCase('SE04');
  await run('get_modeling_bootstrap_context', {});
  await run('grow_domain', {
    context: { key: 'context.asset-ledger', label: '设备台账' },
    roles: [
      {
        key: 'role.asset-registrar',
        label: '台账管理员',
        playedBy: 'party.maintenance',
      },
    ],
    participants: [
      {
        kind: 'thing',
        key: 'thing.asset',
        label: '设备',
        tracesTo: [
          { targetRef: 'party.maintenance', cardinality: { min: 1, max: 1 } },
        ],
        attributes: [
          {
            name: 'operating_hours',
            label: '累计运行小时',
            meaning: '设备使用的累计小时数',
            valueType: 'int',
            required: true,
          },
        ],
      },
      { kind: 'party', key: 'party.maintenance', label: '维保组' },
    ],
    rules: [
      {
        type: 'rule',
        id: 'rule.nonnegative-hours',
        kind: 'precondition',
        label: '运行小时不可为负',
        description: '写入前检查设备运行小时不得为负',
        trigger: { event: 'before_write', subjectRef: 'thing.asset' },
        bindings: { asset: { ref: 'thing.asset' } },
        expression: 'asset.operating_hours >= 0',
        resultType: 'bool',
      },
    ],
  });
  await run('upsert_entities', {
    entities: [{ ref: 'thing.asset', roleRefs: ['role.asset-registrar'] }],
  });
  const actor = {
    actingRoleRef: 'role.asset-registrar',
    entityRef: 'thing.asset',
  };
  await run('upsert_stories', {
    stories: [
      {
        kind: 'domain',
        story: {
          type: 'domain_story',
          id: 'asset-ledger-lifecycle',
          title: '管理员建档并更新时数',
          contextRef: 'context.asset-ledger',
          rootEntityRef: 'thing.asset',
          steps: [
            {
              ...actor,
              id: 'register',
              operation: 'create',
              values: { operating_hours: 0 },
            },
            {
              ...actor,
              id: 'update',
              operation: 'update',
              targetStepRef: 'register',
              values: { operating_hours: 120 },
            },
            {
              ...actor,
              id: 'read',
              operation: 'read',
              targetStepRef: 'register',
            },
          ],
        },
      },
    ],
  });
  await run('run_sensors', {});
  const metadata = await trial();
  const grade = gradeSensors(metadata, checks, 100);
  expect(
    grade.pass,
    `${grade.reason}: ${JSON.stringify(metadata.sensorOutcome.report.issues.filter(({ severity }) => severity === 'block'))}`,
  ).toBe(true);
  expect(
    gradeSensors(
      { ...metadata, finalDocument: { ...metadata.finalDocument, rules: [] } },
      checks,
      100,
    ).reason,
  ).toContain('domainAutonomy: asset-ledger-lifecycle');

  const procurement = createProcurementModel();
  const withContract = {
    ...metadata.finalDocument,
    entities: [...metadata.finalDocument.entities, ...procurement.entities],
    relationships: [
      ...metadata.finalDocument.relationships,
      ...procurement.relationships,
    ],
  };
  expect(
    gradeSensors({ ...metadata, finalDocument: withContract }, checks, 100)
      .reason,
  ).toContain('domainAutonomy: unexpected contract or fulfillment evidence');
  expect(
    gradeSensors(
      { ...metadata, beforeDocument: procurement, finalDocument: withContract },
      checks,
      100,
    ).pass,
  ).toBe(true);
});

it('SE06 requires an authored denial and a successful API gate after the edit', async () => {
  const { checks, run, trial } = await stagedCase('SE06');
  const gateArgs = { target: 'api' };
  await run('run_stage_gate', gateArgs);
  await run('upsert_stories', {
    stories: [
      {
        kind: 'read',
        story: {
          type: 'read_story',
          origin: 'authored',
          id: 'read.subscription-payment-boundary',
          title: '订阅方查阅订阅款到账确认',
          primaryContextRef: 'context.content-subscription',
          prerequisites: [{ storyId: 'subscribe-core', stepId: 'paid-1' }],
          steps: [
            {
              id: 'read-payment',
              sequence: 1,
              actorRef: 'role.subscriber',
              targetEntityRef: 'confirmation.subscription-payment',
              deniedActorRefs: ['role.payment-agent'],
              readKind: 'canonical_detail',
              sourceStepRef: 'subscribe-core#paid-1',
            },
          ],
        },
      },
    ],
  });
  await run('run_sensors', {});
  expect(gradeSensors(await trial(), checks, 100).reason).toContain(
    'apiStageGate: expected pass after the final write',
  );
  expect(await run('run_stage_gate', gateArgs)).toMatchObject({
    passed: true,
    blockingReasons: [],
  });
  const metadata = await trial();
  const grade = gradeSensors(metadata, checks, 100);
  expect(grade.pass, grade.reason).toBe(true);
  expect(
    gradeSensors(
      { ...metadata, finalDocument: metadata.beforeDocument },
      checks,
      100,
    ).reason,
  ).toContain('readDenial: read.subscription-payment-boundary');
});
