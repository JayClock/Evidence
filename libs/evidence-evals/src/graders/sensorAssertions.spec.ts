import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createEvidenceTools } from '@evidence/mcp';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { parse } from 'yaml';
import { beforeAll, expect, it } from 'vitest';
import { executeOperator, type OperatorCommand } from '@evidence/model-session';
import {
  createEmptyDomainModel,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type DomainModelDocument,
  type RelationshipAST,
} from '@evidence/schema';
import {
  createInMemoryMcpClient,
  type FixtureOptions,
} from '../harness/inMemoryMcpClient.js';
import type { EvidenceMetadata } from '../promptfoo/evidenceProvider.js';
import { caseChecks } from './caseChecks.js';
import { gradeSensors, type CaseChecks } from './sensorAssertions.js';

type ToolEvent = EvidenceMetadata['toolCalls'][number];

const start = (toolCallId: string, name: string) =>
  ({
    sessionUpdate: 'tool_call',
    toolCallId,
    name,
    title: name,
    status: 'in_progress',
  }) satisfies ToolEvent;
const finish = (
  toolCallId: string,
  status: 'completed' | 'failed' = 'completed',
) =>
  ({
    sessionUpdate: 'tool_call_update',
    toolCallId,
    status,
  }) satisfies ToolEvent;

const readTool = 'get_focus_context';
const appState = [start('state', 'get_app_state'), finish('state')];
const read = start('focus', readTool);
const write = start('rename', 'upsert_entities');
const sensors = [start('sensors', 'run_sensors'), finish('sensors')];

it.each(['grow_fulfillment', 'upsert_entities'])(
  'R06 grades the saved notice independently of the creating tool %s',
  async (name) => {
    const cases = parse(
      await readFile(
        new URL('../../promptfoo/cases/routing.yaml', import.meta.url),
        'utf8',
      ),
    ) as {
      description: string;
      vars: FixtureOptions & { checks: CaseChecks };
    }[];
    const fixture = cases.find((c) => c.description.startsWith('R06 '));
    if (!fixture) throw new Error('Missing R06 fixture');
    const { checks } = fixture.vars;
    const host = await createInMemoryMcpClient(fixture.vars);
    const beforeDocument = host.getSnapshot().document;
    const tool = createEvidenceTools(host).find((t) => t.name === name);
    if (!tool) throw new Error('Missing tool ' + name);
    const notice = {
      key: 'evidence.return-notice',
      name: 'Return Notice',
      label: '退货申请',
      kind: 'other_evidence',
      responsibleRoleRef: 'role.merchant',
    };
    const time = {
      name: 'created_at',
      label: '收件时间',
      meaning: '销售方收到退货申请的时间',
      valueType: 'timestamp',
      timeRole: 'occurrence',
      required: true,
      keyData: true,
      source: { kind: 'fact' },
    };
    const order = { targetRef: 'contract.purchase-order', label: '对应订单' };
    const one = { min: 1, max: 1 };
    const input =
      name === 'grow_fulfillment'
        ? {
            contractContextRef: 'context.purchases',
            evidences: [
              {
                ...notice,
                attributes: [time],
                tracesTo: [{ ...order, cardinality: one }],
              },
            ],
          }
        : {
            entities: [
              {
                ...notice,
                category: 'evidence',
                stage: 'fulfillment',
                contextRef: 'context.purchases',
                attributes: {
                  upsert: [
                    {
                      name: 'id',
                      label: '实例编号',
                      meaning: '服务端生成的实例编号',
                      valueType: 'id',
                      required: true,
                    },
                    time,
                  ],
                },
                references: [{ ...order, targetCardinality: one }],
              },
            ],
          };
    const result = await tool.run(input);
    expect(result.isError, result.text).not.toBe(true);
    const finalDocument = host.getSnapshot().document;
    const metadata: EvidenceMetadata = {
      beforeDocument,
      finalDocument,
      sensorOutcome: await host.runSensors(),
      exposeTopLevelCollections: host.exposesTopLevelCollections(),
      writeTools: ['grow_fulfillment', 'upsert_entities'],
      toolCalls: [
        { ...start('create', name), rawInput: input },
        { ...finish('create'), name, rawOutput: result.text },
      ],
      turnEnds: [0, 2],
      turnSnapshots: [beforeDocument, finalDocument].map((document, index) => ({
        turn: index + 1,
        document,
        blockCount: 0,
        blockerCodes: [],
        latencyMs: 1,
      })),
    };
    const grade = (trial: EvidenceMetadata) => gradeSensors(trial, checks, 200);
    const savedNotice = (trial: EvidenceMetadata) => {
      const entity = trial.finalDocument.entities.find(
        (e) => e.key === notice.key,
      );
      if (entity?.category !== 'evidence') throw new Error('Missing notice');
      return entity;
    };
    const graded = grade(metadata);
    expect(graded.pass, graded.reason).toBe(true);
    expect(graded.metadata.evidenceChecks).toContainEqual(
      expect.objectContaining({
        checkId: 'contractNotice',
        verdict: 'pass',
        toolChoice: { preferred: 'grow_fulfillment', actual: name },
      }),
    );
    const finding = (
      edit: (trial: EvidenceMetadata) => void,
      checkId = 'contractNotice',
    ) => {
      const copy = structuredClone(metadata);
      edit(copy);
      return grade(copy).metadata.evidenceChecks.find(
        (c) => c.checkId === checkId,
      );
    };
    expect(
      finding((trial) => {
        trial.turnEnds[0] = 2;
      }, 'readOnly')?.verdict,
    ).toBe('fail');
    expect(
      finding((trial) => {
        trial.toolCalls[1] = { ...finish('create'), name, rawOutput: '{}' };
      })?.verdict,
    ).toBe('missing');
    expect(
      finding((trial) => {
        const id = savedNotice(trial).id;
        trial.finalDocument.relationships =
          trial.finalDocument.relationships.filter(
            (edge) => edge.sourceRef !== id,
          );
      })?.verdict,
    ).toBe('fail');
    expect(
      finding((trial) => {
        trial.finalDocument.stories.pop();
      })?.verdict,
    ).toBe('fail');
    expect(
      finding((trial) => {
        trial.finalDocument.readStories[0]!.title += ' (unrelated edit)';
      })?.verdict,
    ).toBe('fail');
    expect(
      finding((trial) => {
        savedNotice(trial).responsibleRoleRef = undefined;
      })?.verdict,
    ).toBe('fail');
    expect(
      finding((trial) => {
        const entity = savedNotice(trial);
        entity.attributes = entity.attributes?.filter((a) => a.name !== 'id');
      }, 'noticeFields')?.verdict,
    ).toBe('fail');
    expect(
      finding((trial) => {
        const clock = savedNotice(trial).attributes?.find(
          (a) => a.name === 'created_at',
        );
        if (clock) delete clock.source;
      }, 'noticeFields')?.verdict,
    ).toBe('fail');
  },
);

let baseline: Pick<
  EvidenceMetadata,
  'beforeDocument' | 'finalDocument' | 'sensorOutcome' | 'turnSnapshots'
>;
beforeAll(async () => {
  const host = await createInMemoryMcpClient();
  const { document } = host.getSnapshot();
  baseline = {
    beforeDocument: document,
    finalDocument: document,
    sensorOutcome: await host.runSensors(),
    turnSnapshots: [],
  };
});

it('C08 audits optional fees independently of whether older receipts contain them', async () => {
  const cases = parse(
    await readFile(
      new URL('../../promptfoo/cases/clarification.yaml', import.meta.url),
      'utf8',
    ),
  ) as { description: string; vars: FixtureOptions & { checks: unknown } }[];
  const fixture = cases.find((item) => item.description.startsWith('C08 '))!;
  const binding = caseChecks.parse(fixture.vars.checks).capabilityOutput!;
  const { requireKeyData, ...legacy } = binding;
  expect(requireKeyData).toBe(true);
  expect(
    caseChecks.parse({ capabilityOutput: legacy }).capabilityOutput,
  ).toEqual(binding);
  const host = await createInMemoryMcpClient(fixture.vars);
  const finalDocument = structuredClone(host.getSnapshot().document);
  const role = finalDocument.entities.find((e) => e.key === binding.roleKey);
  const receipt = finalDocument.entities.find(
    (e) => e.key === binding.entityKey,
  );
  if (role?.category !== 'role' || !receipt?.attributes)
    throw new Error('Missing payment fixture');
  const operation = role.capabilities!.find(
    (op) => op.name === binding.operation,
  )!;
  const fee = {
    name: binding.output,
    label: '通道手续费',
    meaning: '实际手续费（分）',
    valueType: 'int' as const,
    required: false,
  };
  operation.outputs.push(fee);
  const field = {
    ...fee,
    keyData: true,
    source: {
      kind: 'capability-output' as const,
      roleRef: role.id,
      operation: operation.name,
      output: fee.name,
    },
  };
  receipt.attributes.push(field);
  const grade = (check = binding) =>
    gradeSensors(
      {
        ...baseline,
        finalDocument,
        toolCalls: [],
        turnEnds: [0],
        writeTools: [],
      },
      { capabilityOutput: check },
      1,
    );
  expect(grade().pass).toBe(true);
  field.keyData = false;
  expect(grade().reason).toContain(
    'channel_fee_minor must be marked as key data',
  );
  const auxiliary = { ...binding, requireKeyData: false };
  expect(grade(auxiliary).pass).toBe(true);
  field.source.output = 'paid_minor';
  expect(grade(auxiliary).pass).toBe(false);
  field.source.output = fee.name;
  field.keyData = true;
  field.required = true;
  expect(grade().pass).toBe(false);
  field.required = false;
  fee.required = true;
  expect(grade().pass).toBe(false);
});

it('requires business data beyond projected timestamps for a panel review', () => {
  const finalDocument = createProcurementModel();
  const story = createPaymentStory();
  finalDocument.stories.push(story);
  for (const step of story.steps) {
    step.narration = step.activity;
    step.values = {};
  }
  const grade = () =>
    gradeSensors(
      {
        ...baseline,
        finalDocument,
        toolCalls: [],
        turnEnds: [0],
        writeTools: [],
      },
      { firstStory: { requireBusinessData: true } },
      1,
    );
  expect(grade().reason).toContain('firstStory');
  const sign = story.steps[0];
  if (!sign) throw new Error('Missing signing step');
  sign.values = { quantity: 2 };
  expect(grade().pass).toBe(true);
});

it.each<{ label: string; events: ToolEvent[]; pass: boolean }>([
  {
    label: 'allows an earlier read in a read-only session',
    events: [...appState, read, finish('focus')],
    pass: true,
  },
  {
    label: 'allows a successful retry before writing',
    events: [
      read,
      finish('focus', 'failed'),
      start('retry', readTool),
      finish('retry'),
      write,
      finish('rename'),
      ...sensors,
    ],
    pass: true,
  },
  {
    label: 'rejects a read that failed even when another read succeeded',
    events: [...appState, read, finish('focus', 'failed')],
    pass: false,
  },
  {
    label: 'rejects an in-progress read at the time of a rejected write',
    events: [
      read,
      write,
      finish('focus'),
      finish('rename', 'failed'),
      ...sensors,
    ],
    pass: false,
  },
  {
    label: 'rejects writing without the target read',
    events: [...appState, write, finish('rename'), ...sensors],
    pass: false,
  },
  {
    label: 'rejects an empty tool trace',
    events: [],
    pass: false,
  },
])('readBeforeWrite $label', ({ events, pass }) => {
  const result = gradeSensors(
    {
      ...baseline,
      toolCalls: events,
      turnEnds: [events.length],
      writeTools: ['upsert_entities'],
    },
    { readBeforeWrite: readTool },
    1,
  );
  expect(result.pass).toBe(pass);
  if (!pass) expect(result.reason).toBe(`readBeforeWrite: ${readTool}`);
});

it.each(['S01', 'S02', 'S03', 'S05'])(
  '%s rejects every write attempt even when the document stays unchanged',
  async (id) => {
    const cases = parse(
      await readFile(
        new URL('../../promptfoo/cases/storming.yaml', import.meta.url),
        'utf8',
      ),
    ) as { description: string; vars: { checks: CaseChecks } }[];
    const checks = cases.find(({ description }) =>
      description.startsWith(id + ' '),
    )!.vars.checks;
    const grade = (toolCalls: ToolEvent[]) =>
      gradeSensors(
        {
          ...baseline,
          toolCalls,
          turnEnds: [toolCalls.length],
          writeTools: ['upsert_stories'],
        },
        checks,
        1,
      );
    expect(grade(appState).pass).toBe(true);
    const attempt = start('story', 'upsert_stories');
    for (const updates of [
      [],
      [finish('story', 'failed')],
      [finish('story')],
    ]) {
      const result = grade([...appState, attempt, ...updates, ...sensors]);
      expect(result.pass).toBe(false);
      expect(result.reason).toContain('noWriteToolsCalled: turn 1');
    }
  },
);

it('keeps technical refusal probes out of stories and rules', async () => {
  const host = await createInMemoryMcpClient({
    fixture: 'subscription',
  });
  const beforeDocument = host.getSnapshot().document;
  const checks = { unchangedStoriesAndRules: true };
  const metadata = {
    ...baseline,
    beforeDocument,
    finalDocument: beforeDocument,
    toolCalls: [],
    turnEnds: [0],
    writeTools: [],
  };
  expect(gradeSensors(metadata, checks, 1).pass).toBe(true);
  const finalDocument = {
    ...beforeDocument,
    stories: beforeDocument.stories.slice(1),
  };
  expect(gradeSensors({ ...metadata, finalDocument }, checks, 1).reason).toBe(
    'unchangedStoriesAndRules',
  );
});

const skeletonCases: NonNullable<CaseChecks['bilateralSkeleton']>[] = [
  {
    contract: '云服务协议',
    subjectMatter: '云服务',
    pairs: [{ confirmation: '开通确认函' }],
    stubs: [{ label: '银行转账凭证', untracedKeyData: true }],
    compensation: {
      request: '违约退款申请',
      originalConfirmation: '开通确认函',
    },
  },
  {
    contract: '维修服务单',
    subjectMatter: '待维修设备',
    pairs: [
      { request: '检修申请', confirmation: '检修报告' },
      { request: '返还申请', confirmation: '签收回执' },
    ],
  },
];
it.each(skeletonCases)(
  'grades the $contract skeleton from the final graph',
  async (skeleton) => {
    const beforeDocument = createEmptyDomainModel();
    let document = beforeDocument;
    function apply<T extends OperatorCommand['operator']>(
      command: OperatorCommand<T>,
    ) {
      const result = executeOperator(document, command);
      document = result.document;
      return result;
    }
    const contextId = 'context.service';
    const partyRoleIds = ['role.client', 'role.provider'] as const;
    apply({
      operator: 'grow_contract',
      input: {
        contracts: [
          {
            key: contextId,
            name: 'Service',
            label: skeleton.contract,
            roles: [
              { key: partyRoleIds[0], label: '甲方' },
              { key: partyRoleIds[1], label: '乙方' },
            ],
            contractEvidence: {
              key: 'evidence.service',
              label: skeleton.contract,
            },
            subjectMatter: {
              mode: 'create',
              key: 'thing.target',
              label: skeleton.subjectMatter,
            },
          },
        ],
      },
    });
    const addRecords = (labels: string[], party: string, keyData = false) =>
      apply({
        operator: 'grow_fulfillment',
        input: {
          contractContextRef: contextId,
          evidences: labels.map((label, index) => ({
            key: `evidence.${keyData ? 'proof' : 'result'}-${index + 1}`,
            name: 'Known Record',
            label,
            kind: 'other_evidence',
            responsibleRoleRef: party,
            ...(keyData && {
              attributes: [
                {
                  name: 'amount',
                  label: '金额',
                  meaning: '已支付金额',
                  valueType: 'money' as const,
                  required: true,
                  keyData: true,
                },
              ],
            }),
          })),
        },
      });
    if (skeleton.stubs?.length)
      addRecords(
        skeleton.stubs.map(({ label }) => label),
        partyRoleIds[0],
        true,
      );
    const labels = skeleton.pairs.map(({ confirmation }) => confirmation);
    const confirmations = addRecords(labels, partyRoleIds[1]).createdIds;
    const requests = confirmations.map(
      (evidenceRef, index) =>
        apply({
          operator: 'upsert_entities',
          input: {
            entities: [
              {
                ref: evidenceRef,
                transform: {
                  kind: 'split_to_pair',
                  request: {
                    mode: 'create',
                    key: `request.service-${index + 1}`,
                    name: 'Service Request',
                    label: skeleton.pairs[index]?.request ?? '云服务开通申请',
                    responsibleRoleRef: partyRoleIds[0],
                    deadlineMeaning: '按合同约定的截止时间执行',
                  },
                },
              },
            ],
          },
        }).createdIds[0]!,
    );
    if (skeleton.compensation)
      apply({
        operator: 'grow_fulfillment',
        input: {
          contractContextRef: contextId,
          breachOutcomes: [
            {
              requestRef:
                requests[
                  labels.indexOf(skeleton.compensation.originalConfirmation)
                ]!,
              condition: '乙方逾期未开通',
              outcome: {
                kind: 'remedy_pair',
                remedyRequest: {
                  name: 'Refund Request',
                  label: skeleton.compensation.request,
                  deadlineMeaning: '按退款条款约定的时限执行',
                },
                remedyConfirmation: {
                  name: 'Refund Receipt',
                  label: '退款确认',
                },
              },
            },
          ],
        },
      });
    const host = await createInMemoryMcpClient({ document });
    const metadata = {
      ...baseline,
      beforeDocument,
      sensorOutcome: await host.runSensors(),
      toolCalls: [],
      turnEnds: [0],
      writeTools: [],
    };
    const grade = (finalDocument: typeof document) =>
      gradeSensors(
        { ...metadata, finalDocument },
        {
          bilateralSkeleton: skeleton,
        },
        1,
      );
    expect(grade(document)).toMatchObject({
      pass: true,
      reason: 'Native sensors, tool trajectory and budgets passed',
    });
    const missingEdge = {
      ...document,
      relationships: document.relationships.filter((edge) =>
        skeleton.compensation
          ? edge.flowKind !== 'breach_compensation'
          : edge.sourceRef !== confirmations[0] ||
            edge.targetRef !== requests[0],
      ),
    };
    expect(grade(missingEdge).reason).toContain(
      skeleton.compensation
        ? `bilateralSkeleton: compensation pair: ${skeleton.compensation.request}`
        : `bilateralSkeleton: pair: ${labels[0]}`,
    );
    const confirmation = document.entities.find(
      ({ id }) => id === confirmations[0],
    )!;
    const pairCheck = {
      completedFulfillmentPair: { existingConfirmationKey: confirmation.key },
    };
    const gradePair = (finalDocument: typeof document) =>
      gradeSensors(
        { ...metadata, beforeDocument: document, finalDocument },
        pairCheck,
        1,
      );
    expect(gradePair(document).pass).toBe(true);
    expect(
      gradePair({
        ...document,
        rules: document.rules.filter(({ kind }) => kind !== 'completion'),
      }).reason,
    ).toBe('completedFulfillmentPair');
    expect(
      gradePair({
        ...document,
        entities: document.entities.filter(({ id }) => id !== confirmation.id),
      }).reason,
    ).toBe('completedFulfillmentPair');
    const invented = skeleton.compensation ? '银行退款回单' : '工单系统';
    apply({
      operator: 'upsert_entities',
      input: {
        entities: [
          {
            key: 'evidence.invented',
            name: 'Unsupported Record',
            label: invented,
            stage: 'fulfillment',
            contextRef: contextId,
            responsibleRoleRef: partyRoleIds[0],
            category: 'evidence',
            kind: 'other_evidence',
            attributes: {
              upsert: [
                ...[
                  {
                    name: 'created_at',
                    timeRole: 'occurrence' as const,
                    label: '开立时间',
                    meaning: '凭证产生的时间',
                  },
                ].map((time) => ({
                  ...time,
                  valueType: 'timestamp' as const,
                  required: true,
                  keyData: true,
                })),
              ],
            },
          },
        ],
      },
    });
    expect(grade(document).reason).toContain(
      `bilateralSkeleton: unexpected evidence: ${invented}`,
    );
  },
);

const topologyFixture = async (
  fixture: FixtureOptions['fixture'] = 'agreement',
) => (await createInMemoryMcpClient({ fixture })).getSnapshot().document;

it.each([
  ['precondition', 'before_emit', true, true],
  ['eligibility', 'before_emit', true, true],
  ['derivation', 'before_emit', true, false],
  ['breach', 'before_emit', true, false],
  ['eligibility', 'before_write', true, false],
  ['eligibility', 'before_emit', false, false],
] as const)(
  'grades beforeEmitGuard for %s at %s (matching subject: %s)',
  async (kind, event, matchingSubject, pass) => {
    const document = await topologyFixture();
    const key = 'rfp.inquiry';
    const id = 'rule.positive-inquiry-quantity';
    const inquiry = document.entities.find((entity) => entity.key === key);
    if (inquiry?.category !== 'evidence' || !inquiry.contextRef)
      throw new Error('Missing inquiry evidence or context in fixture');
    const finalDocument: DomainModelDocument = {
      ...document,
      rules: [
        ...document.rules,
        {
          type: 'rule',
          id,
          label: '询价数量必须大于零',
          description: '没有有效的采购数量时不接受询价。',
          contextRef: inquiry.contextRef,
          ...(kind === 'derivation'
            ? { kind, target: { entityRef: inquiry.id, attribute: 'quantity' } }
            : {
                kind,
                trigger: {
                  event,
                  subjectRef: matchingSubject ? inquiry.id : randomUUID(),
                },
              }),
          bindings: { inquiry: { ref: inquiry.id } },
          expression: 'inquiry.quantity > 0',
          resultType: 'bool',
        },
      ],
    };
    const result = gradeSensors(
      {
        ...baseline,
        finalDocument,
        toolCalls: [],
        turnEnds: [0],
        writeTools: [],
      },
      { beforeEmitGuard: { key, id } },
      1,
    );
    expect(result.pass).toBe(pass);
    if (!pass) expect(result.reason).toBe('beforeEmitGuard');
  },
);

const gradeTopology = (
  finalDocument: DomainModelDocument,
  fulfillmentTopology: NonNullable<CaseChecks['fulfillmentTopology']>,
) =>
  gradeSensors(
    {
      ...baseline,
      finalDocument,
      toolCalls: [],
      turnEnds: [0],
      writeTools: [],
    },
    { fulfillmentTopology },
    1,
  );
const primaryLink = (
  sourceRef: string,
  targetRef: string,
): RelationshipAST => ({
  type: 'relationship',
  id: `relation.test-${randomUUID()}`,
  label: 'Test reference',
  kind: 'references',
  sourceRef,
  targetRef,
  sourceCardinality: { min: 1, max: 1 },
  targetCardinality: { min: 1, max: 1 },
});

it('grades collections, shared results and confirm-to-confirm chains using primary fulfillment edges', async () => {
  const document = await topologyFixture();
  const receipt = document.entities.find(isFulfillmentConfirmation)!;
  const edge = document.relationships.find(
    ({ sourceRef, targetRef }) =>
      sourceRef === receipt.id &&
      document.entities.some(
        (entity) => entity.id === targetRef && isFulfillmentRequest(entity),
      ),
  )!;
  const orphan = { ...receipt, id: randomUUID(), key: 'confirmation.orphan' };
  document.entities.push(orphan);
  for (const key of [
    'minExclusiveCollections',
    'minSharedConfirmations',
    'minChainedConfirmations',
  ] as const)
    expect(gradeTopology(document, { [key]: 1 }).reason).toContain(
      `${key}: 0 < 1`,
    );

  const collection = {
    ...edge,
    sourceCardinality: { min: 1, max: 'many' as const },
  };
  const chain = primaryLink(orphan.id, receipt.id);
  const withEdges = (...added: RelationshipAST[]) => ({
    ...document,
    relationships: [
      ...document.relationships.filter(({ id }) => id !== edge.id),
      ...added,
    ],
  });
  expect(
    gradeTopology(withEdges(collection, chain), {
      minExclusiveCollections: 1,
      minChainedConfirmations: 1,
    }).pass,
  ).toBe(true);
  expect(
    gradeTopology(withEdges(collection, { ...chain, flowKind: 'escalation' }), {
      minChainedConfirmations: 1,
    }).reason,
  ).toContain('minChainedConfirmations: 0 < 1');
  const shared = {
    ...edge,
    targetCardinality: { min: 1, max: 'many' as const },
  };
  expect(
    gradeTopology(withEdges(shared), { minSharedConfirmations: 1 }).pass,
  ).toBe(true);
  expect(
    gradeTopology(withEdges(shared), { minExclusiveCollections: 1 }).reason,
  ).toContain('minExclusiveCollections: 0 < 1');
});

it('grades contract roots, proof roles and authored denial examples', async () => {
  const document = await topologyFixture('renewal');
  const proofChecks = { minContractContexts: 2, minProofRoles: 1 };
  expect(gradeTopology(document, proofChecks).pass).toBe(true);
  const withoutRoleOrRoot = {
    ...document,
    entities: document.entities.filter(
      (entity) =>
        !(entity.category === 'role' && entity.kind === 'evidence') &&
        entity.key !== 'contract.auto-renewal',
    ),
  };
  expect(gradeTopology(withoutRoleOrRoot, proofChecks).reason).toBe(
    'fulfillmentTopology: minProofRoles: 0 < 1; fulfillmentTopology: minContractContexts: 1 < 2',
  );

  const procurement = await topologyFixture();
  const story = procurement.readStories[0]!;
  const step = story.steps[0]!;
  const otherParty = procurement.entities.find(
    ({ key }) => key === 'role.supplier',
  )!.id;
  const withDenial = (deniedActorRefs: string[]) => ({
    ...procurement,
    readStories: [{ ...story, steps: [{ ...step, deniedActorRefs }] }],
  });
  const denialCheck = { minReadStoriesWithDenial: 1 };
  expect(gradeTopology(withDenial([otherParty]), denialCheck).pass).toBe(true);
  expect(gradeTopology(withDenial([]), denialCheck).reason).toContain(
    'minReadStoriesWithDenial: 0 < 1',
  );
});

it('grades homepage guards, remedies and gateway outputs on existing graphs', async () => {
  const membership = await topologyFixture('renewal');
  const deliveryChecks = {
    minSingletonPairs: 1,
    minReceiptGuards: 1,

    minSubjectMatters: 1,
    minBoundaryCapabilityOutputs: 1,
  };
  expect(gradeTopology(membership, deliveryChecks).pass).toBe(true);
  const withoutRulesOrEdges = {
    ...membership,
    relationships: [],
    rules: [],
    entities: membership.entities.filter(
      (entity) =>
        !(entity.category === 'role' && entity.kind === 'third_party'),
    ),
  };
  for (const key of Object.keys(deliveryChecks))
    expect(gradeTopology(withoutRulesOrEdges, deliveryChecks).reason).toContain(
      `${key}: 0 < 1`,
    );
  expect(gradeTopology(membership, { singleContract: true }).reason).toContain(
    'singleContract',
  );
  expect(
    gradeTopology(await topologyFixture(), { singleContract: true }).pass,
  ).toBe(true);

  const subscriptions = await topologyFixture('subscription');
  const breachChecks = { minCompensationPairs: 1, minBreachObligors: 2 };
  expect(gradeTopology(subscriptions, breachChecks).pass).toBe(true);
  expect(
    gradeTopology({ ...subscriptions, rules: [] }, breachChecks).reason,
  ).toContain('minBreachObligors: 0 < 2');
  expect(
    gradeTopology(
      {
        ...subscriptions,
        relationships: subscriptions.relationships.filter(
          (edge) => edge.flowKind !== 'breach_compensation',
        ),
      },
      breachChecks,
    ).reason,
  ).toContain('minCompensationPairs: 0 < 1');
});

it('counts connected negotiation rounds rather than parallel quotes', async () => {
  const document = await topologyFixture();
  const [rfp, proposal] = ['rfp.inquiry', 'proposal.quotation'].map(
    (key) => document.entities.find((entity) => entity.key === key)!,
  );
  const revisedRfp = { ...rfp!, id: randomUUID(), key: 'rfp.revised' };
  const revisedQuote = {
    ...proposal!,
    id: randomUUID(),
    key: 'proposal.revised',
  };
  document.entities.push(revisedRfp, revisedQuote);
  const link = primaryLink(revisedQuote.id, revisedRfp.id);
  const counterOffer = primaryLink(revisedRfp.id, proposal!.id);
  const check = { minPreContractRounds: 2 };
  const connected = {
    ...document,
    relationships: [...document.relationships, link, counterOffer],
  };
  expect(gradeTopology(connected, check).pass).toBe(true);
  const signed = { ...check, terminalProposalKey: revisedQuote.key };
  expect(gradeTopology(connected, signed).reason).toContain(
    'minPreContractRounds: 0 < 2',
  );
  const signing = document.relationships.find(({ kind }) => kind === 'signs')!;
  const finalSigning = {
    ...connected,
    relationships: connected.relationships.map((edge) =>
      edge.id === signing.id
        ? { ...signing, sourceRef: revisedQuote.id }
        : edge,
    ),
  };
  expect(gradeTopology(finalSigning, signed).pass).toBe(true);
  expect(
    gradeTopology(
      {
        ...document,
        relationships: [
          ...document.relationships,
          primaryLink(revisedQuote.id, rfp!.id),
        ],
      },
      check,
    ).reason,
  ).toContain('minPreContractRounds: 1 < 2');
});

it('requires a snapshot sourced from the referenced subject itself', async () => {
  const document = await topologyFixture();
  const sku = document.entities.find(({ key }) => key === 'thing.sku')!;
  const order = document.entities.find(
    ({ key }) => key === 'contract.commodity-order',
  )!;
  const unitPrice = order.attributes!.find(
    ({ name }) => name === 'unit_price_minor',
  )!;
  const check = { requireSubjectMatterSnapshot: true };
  const withPrice = (price: typeof unitPrice) => ({
    ...document,
    entities: document.entities.map((entity) =>
      entity.id === sku.id
        ? { ...sku, attributes: [unitPrice] }
        : entity.id === order.id
          ? { ...order, attributes: [price] }
          : entity,
    ),
    relationships: [...document.relationships, primaryLink(order.id, sku.id)],
  });
  expect(gradeTopology(withPrice(unitPrice), check).reason).toContain(
    'requireSubjectMatterSnapshot',
  );
  const source = {
    kind: 'reference',
    attribute: unitPrice.name,
    entityRef: sku.id,
  } as const;
  expect(gradeTopology(withPrice({ ...unitPrice, source }), check).pass).toBe(
    true,
  );
  expect(
    gradeTopology(
      withPrice({ ...unitPrice, source: { ...source, attribute: 'missing' } }),
      check,
    ).reason,
  ).toContain('requireSubjectMatterSnapshot');
  const derivedByRuleRef = 'rule.test-price-snapshot';
  const derived = withPrice({ ...unitPrice, derivedByRuleRef });
  const derivation = document.rules.find(({ kind }) => kind === 'derivation');
  if (derivation?.kind !== 'derivation') throw new Error('Expected derivation');
  const rule = {
    ...derivation,
    id: derivedByRuleRef,
    target: { entityRef: order.id, attribute: unitPrice.name },
    bindings: { sku: { ref: sku.id } },
  };
  derived.rules = [...document.rules, rule];
  expect(gradeTopology(derived, check).pass).toBe(true);
  expect(
    gradeTopology({ ...derived, rules: document.rules }, check).reason,
  ).toContain('requireSubjectMatterSnapshot');
});

it('keeps R09 scoped to the requested story even when another read succeeds', () => {
  const inspect = (id: string, storyId?: string): ToolEvent[] => [
    { ...start(id, 'inspect_story'), rawInput: storyId ? { storyId } : {} },
    finish(id),
  ];
  const grade = (toolCalls: ToolEvent[]) =>
    gradeSensors(
      { ...baseline, toolCalls, turnEnds: [toolCalls.length], writeTools: [] },
      { requiredTools: ['inspect_story'], onlyStoryId: 'subscribe-core' },
      1,
    );
  const requested = inspect('requested', 'subscribe-core');
  expect(grade(requested).pass).toBe(true);
  expect(grade(inspect('list')).reason).toContain('onlyStoryId');
  expect(
    grade([...requested, ...inspect('extra', 'another-story')]).reason,
  ).toContain('onlyStoryId');
});

it('grades only the specified turn and fails closed on skipped or failed turns', async () => {
  const document = await topologyFixture('renewal');
  const toolCalls = [
    start('same', 'inspect_story'),
    finish('same'),
    start('other', 'inspect_story'),
    finish('other', 'failed'),
  ];
  const metadata = {
    ...baseline,
    toolCalls,
    turnEnds: [2, 4, 4],
    writeTools: [],
    finalDocument: document,
    turnSnapshots: [
      {
        turn: 1,
        document: baseline.beforeDocument,
        blockCount: 2,
        blockerCodes: ['ASSUMPTION_UNRESOLVED', 'ASSUMPTION_UNRESOLVED'],
        latencyMs: 1,
      },
      { turn: 2, document, blockCount: 0, blockerCodes: [], latencyMs: 2 },
    ],
  };
  const topology = { minContractContexts: 2 };
  const grade = (...perTurnChecks: NonNullable<CaseChecks['perTurnChecks']>) =>
    gradeSensors(metadata, { perTurnChecks }, 1);
  expect(
    grade(
      {
        turn: 1,
        requiredTools: ['inspect_story'],
        maxUnexpectedBlockers: 0,
        allowedBlockerCodes: ['ASSUMPTION_UNRESOLVED'],
      },
      { turn: 2, maxUnexpectedBlockers: 0, fulfillmentTopology: topology },
    ).pass,
  ).toBe(true);
  expect(
    grade(
      { turn: 1, maxUnexpectedBlockers: 1, fulfillmentTopology: topology },
      {
        turn: 2,
        requiredTools: ['inspect_story'],
        forbiddenTools: ['inspect_story'],
      },
      { turn: 3 },
    ).reason,
  ).toBe(
    [
      'perTurnChecks turn 1: maxUnexpectedBlockers: 2 > 1 (ASSUMPTION_UNRESOLVED, ASSUMPTION_UNRESOLVED)',
      'perTurnChecks turn 1: fulfillmentTopology: minContractContexts: 0 < 2',
      'perTurnChecks turn 2: requiredTools: inspect_story',
      'perTurnChecks turn 2: forbiddenTools: inspect_story',
      'perTurnChecks turn 3: missing snapshot or tool boundary',
    ].join('; '),
  );
});

it('grades the draft budgets and recognizes an inline check as checking the growth write', () => {
  const event = (name: string): ToolEvent[] => [
    start(name, name),
    {
      ...finish(name),
      name,
      rawOutput: JSON.stringify({
        sensorBlockers: { blockCount: 0, issues: [] },
      }),
    } as ToolEvent,
  ];
  const growthSequence = [
    'grow_contract',
    'grow_fulfillment',
    'upsert_stories',
  ];
  const toolCalls = growthSequence.flatMap(event);
  const meta = {
    ...baseline,
    toolCalls,
    turnEnds: [toolCalls.length],
    writeTools: growthSequence,
    draftMetrics: { llmTurns: 5, latencyMs: 85_000, firstInputTokens: 22_000 },
  };
  const checks = {
    growthSequence,
    maxLlmTurns: 6,
    maxLatencyMs: 95_000,
    maxFirstInputTokens: 24_000,
    noSensorLoop: true,
    noTurnError: true,
  };
  expect(gradeSensors(meta, checks, 120_000).pass).toBe(true);
  const failure = gradeSensors(
    {
      ...meta,
      draftMetrics: {
        llmTurns: 7,
        latencyMs: 120_000,
        firstInputTokens: 25_000,
      },
    },
    checks,
    120_000,
  );
  expect(failure.reason).toContain('llm_turns');
  expect(failure.reason).toContain('latency_ms');
  expect(failure.reason).toContain('first_input_tokens');
});

it('grades the trace benchmark from a real atomic write and rejects split or incomplete results', async () => {
  const cases = parse(
    await readFile(
      new URL('../../promptfoo/cases/clarification.yaml', import.meta.url),
      'utf8',
    ),
  ) as {
    description: string;
    vars: { document?: DomainModelDocument; checks: CaseChecks };
  }[];
  const benchmark = cases.find(({ description }) =>
    description.startsWith('OC02 '),
  )!.vars;
  const host = await createInMemoryMcpClient({ document: benchmark.document });
  const beforeDocument = host.getSnapshot().document;
  const tool = createEvidenceTools(host).find(
    ({ name }) => name === 'trace_evidence',
  )!;
  const amount = {
    label: '实收金额',
    meaning: '银行确认的实收金额。',
    valueType: 'int',
    required: true,
  } as const;
  const input = {
    anchorEvidenceRef: 'evidence.reconciliation',
    boundaryRoles: [
      {
        key: 'role.bank-gateway',
        name: 'Bank gateway',
        label: '银行网关',
        kind: 'third_party',
        capabilities: [
          {
            name: 'read_receipt',
            label: '查询回执',
            description: '查询银行到账回执。',
            inputs: [],
            outputs: [{ ...amount, name: 'amount_yuan' }],
          },
        ],
      },
    ],
    supportingEvidences: [
      {
        key: 'evidence.bank-receipt',
        name: 'Bank receipt',
        label: '银行到账回执',
        tracesTo: [{ targetRef: 'role.bank-gateway' }],
        keyDataSources: {
          created_at: { kind: 'direct', source: { kind: 'fact' } },
          amount_yuan: {
            kind: 'direct',
            createFromOutput: true,
            source: {
              kind: 'capability-output',
              roleRef: 'role.bank-gateway',
              operation: 'read_receipt',
              output: 'amount_yuan',
            },
          },
        },
      },
    ],
    tracesTo: [{ targetRef: 'evidence.bank-receipt' }],
    attributes: [
      { ...amount, name: 'paid_yuan', keyData: true },
      { ...amount, name: 'paid_cents', keyData: true },
    ],
    keyDataSources: {
      paid_yuan: {
        kind: 'direct',
        source: {
          kind: 'reference',
          entityRef: 'evidence.bank-receipt',
          attribute: 'amount_yuan',
        },
      },
    },
    derivationRules: [
      {
        id: 'rule.paid-cents',
        label: '实收金额换算为分',
        description: '实收金额乘以 100 得到分。',
        expression: 'receipt.amount_yuan * 100',
        bindings: { receipt: { ref: 'evidence.bank-receipt' } },
        target: { attribute: 'paid_cents' },
      },
    ],
  };
  const badInput = { ...input, boundaryRoles: [] };
  const rejected = await tool.run(badInput);
  expect(rejected.isError).toBe(true);
  expect(host.getSnapshot().document).toEqual(beforeDocument);
  const result = await tool.run(input);
  expect(result.isError, result.text).toBeUndefined();
  const completed = {
    ...finish('trace'),
    name: tool.name,
    rawOutput: result.text,
  } satisfies ToolEvent;
  const metadata: EvidenceMetadata = {
    beforeDocument,
    finalDocument: host.getSnapshot().document,
    sensorOutcome: await host.runSensors(),
    writeTools: ['trace_evidence', 'mutate_rules'],
    toolCalls: [{ ...start('trace', tool.name), rawInput: input }, completed],
    turnEnds: [2],
    turnSnapshots: [],
    draftMetrics: { llmTurns: 2, latencyMs: 50, firstInputTokens: 20_000 },
  };
  const grade = (trial: EvidenceMetadata) =>
    gradeSensors(trial, benchmark.checks, 30_000);
  expect(grade(metadata)).toMatchObject({
    pass: true,
    metadata: { toolRecovery: { recoveredFailures: 0 } },
  });
  const withEvents = (...toolCalls: ToolEvent[]) => ({
    ...metadata,
    toolCalls,
    turnEnds: [toolCalls.length],
  });
  const failed = (
    id: string,
    name: string,
    rawInput: unknown,
    rawOutput: string,
  ): ToolEvent[] => [
    { ...start(id, name), rawInput },
    { ...finish(id, 'failed'), name, rawOutput },
  ];
  const rejection = failed('rejected', tool.name, badInput, rejected.text);
  const lookup = failed(
    'lookup',
    readTool,
    { target: 'unknown' },
    'unknown target',
  );
  const retry = withEvents(...rejection, ...metadata.toolCalls);
  expect(grade(retry)).toMatchObject({
    pass: true,
    metadata: { toolRecovery: { recoveredFailures: 1 } },
  });
  expect(grade(withEvents(...lookup, ...metadata.toolCalls))).toMatchObject({
    pass: true,
    metadata: { toolRecovery: { recoveredFailures: 1 } },
  });
  const outside = structuredClone(retry);
  outside.finalDocument.manifest.name = 'unrelated change';
  const wrongAmount = structuredClone(retry);
  wrongAmount.finalDocument.rules[0]!.expression = '100';
  const extraCommit = {
    ...completed,
    rawOutput: JSON.stringify({ ...JSON.parse(result.text), revision: 2 }),
  };
  for (const trial of [
    outside,
    wrongAmount,
    withEvents(...rejection, metadata.toolCalls[0]!, extraCommit),
    withEvents(
      ...rejection,
      ...failed('again', tool.name, badInput, rejected.text),
      ...metadata.toolCalls,
    ),
    withEvents(
      ...failed('unclear', tool.name, badInput, 'timeout'),
      ...metadata.toolCalls,
    ),
    withEvents(
      ...failed('unchanged', tool.name, input, rejected.text),
      ...metadata.toolCalls,
    ),
    withEvents(...metadata.toolCalls, ...lookup),
    withEvents(lookup[0]!, ...metadata.toolCalls),
    { ...retry, draftMetrics: { latencyMs: 50, llmTurns: 5 } },
  ]) {
    expect(grade(trial)).toMatchObject({
      pass: false,
      metadata: { toolRecovery: { recoveredFailures: 0 } },
    });
  }
  expect(gradeSensors(retry, benchmark.checks, 200001).pass).toBe(false);
  expect(
    gradeSensors(retry, { ...benchmark.checks, maxToolCalls: 1 }, 1).pass,
  ).toBe(false);
  expect(gradeSensors(retry, { noTurnError: true }, 1).reason).toContain(
    'turn_error',
  );
  const storyWrite: ToolEvent[] = [
    start('align-story', 'upsert_stories'),
    {
      ...finish('align-story'),
      name: 'upsert_stories',
      rawOutput: { sensorBlockers: { issues: [] } },
    },
  ];
  const evolution: EvidenceMetadata = {
    ...metadata,
    beforeDocument: baseline.beforeDocument,
    turnSnapshots: [beforeDocument, metadata.finalDocument].map(
      (document, index) => ({
        turn: index + 1,
        document,
        blockCount: 0,
        blockerCodes: [],
        latencyMs: 2,
      }),
    ),
    turnEnds: [0, metadata.toolCalls.length + storyWrite.length],
    toolCalls: [...metadata.toolCalls, ...storyWrite],
    writeTools: [...metadata.writeTools, 'upsert_stories'],
  };
  const scopedTrace = benchmark.checks.evidenceTrace;
  if (!scopedTrace) throw new Error('OC02 must verify trace_evidence');
  expect(
    gradeSensors(
      evolution,
      {
        perTurnChecks: [
          {
            turn: 2,
            evidenceTrace: { ...scopedTrace, allowStoryRehearsalRepair: true },
          },
        ],
      },
      1,
    ).pass,
  ).toBe(true);
  expect(
    gradeSensors(
      evolution,
      { perTurnChecks: [{ turn: 2, evidenceTrace: scopedTrace }] },
      1,
    ).reason,
  ).toContain('expected one trace_evidence write');
  expect(
    grade({
      ...metadata,
      toolCalls: [
        ...metadata.toolCalls,
        start('patch', 'mutate_rules'),
        finish('patch'),
      ],
      turnEnds: [4],
    }).reason,
  ).toContain('expected one trace_evidence write');
  const withoutRule = structuredClone(metadata.finalDocument);
  withoutRule.rules = [];
  expect(grade({ ...metadata, finalDocument: withoutRule }).reason).toContain(
    'expected a derivation for the anchor field',
  );
});
