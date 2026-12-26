import { fileURLToPath } from 'node:url';

import { isFulfillmentRequest, type RuleAST } from '@evidence/schema';
import { expect, it } from 'vitest';

import { readModelRoot } from '../../tests/support/modelRoot.js';
import {
  flowFixture,
  modelFixture as baseModelFixture,
  stepFixture,
} from '../../tests/support/storyProjectionFixtures.js';
import { resolveStoryTraces } from '../trace/storyResolver.js';
import {
  createProcurementModel,
  createPaymentStory,
} from '../testing/modelFixture.js';
import {
  createStoryIndex,
  projectModelStories,
  projectStoryFacts,
} from './flowStoryProjector.js';
import { applyStoryAnalysis } from './storyAnalysis.js';
import { summarizeStoryReceipt } from './storyReceiptSummary.js';
import type { FlowReadinessInput } from './flowProgress.js';
import { rehearsalRangeOf } from './flowProgress.js';
import {
  computeStoryProjectionDiff,
  storyProjectionStepKey,
} from './storyProjectionDiff.js';

it('offers rehearsal data independently of the modeling frontier', () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  model.stories = [story];
  const step = story.steps[0]!;
  delete step.asOf;
  const readiness: FlowReadinessInput[] = [
    {
      storyId: story.id,
      compiledPrefixLength: 0,
      frontierStepSequence: 1,
      frontierCategory: 'example',
      modelingReadyPrefixLength: story.steps.length,
      steps: story.steps.map(({ sequence }) => ({
        stepSequence: sequence,
        status: sequence === 1 ? 'frontier' : 'waiting_upstream',
        ownGaps:
          sequence === 1
            ? [
                {
                  kind: 'missing_as_of',
                  category: 'example',
                  message: '缺少演练时点',
                },
              ]
            : [],
      })),
    },
  ];
  expect(
    projectModelStories(model, { readiness }).selected?.projection,
  ).toMatchObject({
    prefixProgress: {
      frontierCategory: 'example',
      modelingReadyPrefixLength: 1, // The request in step 2 still has a key-data decision.
    },
    scenes: [
      expect.objectContaining({
        documentCard: expect.objectContaining({ statusLabel: '待补示例单据' }),
      }),
      ...story.steps.slice(1).map(() => expect.anything()),
    ],
  });
  const receipt = model.entities.find(({ id }) => id === step.workObjectRef)!;
  receipt.attributes = receipt.attributes?.filter(({ timeRole }) => !timeRole);
  const projection = projectModelStories(model, { readiness }).selected
    ?.projection;
  expect(projection?.prefixProgress).toMatchObject({
    frontierStepSequence: 1,
    frontierCategory: 'modeling',
    modelingReadyPrefixLength: 0,
  });
  expect(rehearsalRangeOf(projection?.prefixProgress)).toEqual({
    fromStep: 1,
    toStep: 1,
  });
  const scene = projection?.scenes[0];
  expect(scene?.documentCard.statusLabel).toBe('模型规范待澄清');
  expect(scene?.gapSlots?.[0]).toMatchObject({
    kind: 'missing_time_attribute',
    category: 'modeling',
  });
  expect(scene?.gapSlots?.at(-1)).toMatchObject({
    kind: 'missing_as_of',
    category: 'example',
  });
});

it('projects role names from each story and each journey alias', () => {
  const model = createProcurementModel();
  const story = createPaymentStory();
  const { actorRef, targetActorRef } = story.steps[0]!;
  const buyer = model.entities.find(({ id }) => id === actorRef)!;
  const seller = model.entities.find(({ id }) => id === targetActorRef)!;
  buyer.label = '采购方';
  story.cast = [
    { roleRef: buyer.id, name: '小林' },
    { roleRef: seller.id, name: '青石' },
  ];
  const alternate = {
    ...story,
    id: 'alternate',
    cast: [{ roleRef: buyer.id, name: '小周' }],
    prerequisites: ['shifted', 'resampled', 'recast', 'unnamed'].map(
      (alias) => ({
        storyId: story.id,
        alias,
        stepId: 'sign',
      }),
    ),
  };
  model.stories = [story, alternate];
  model.journeys = [
    {
      type: 'journey',
      id: 'replay',
      title: '重演',
      rootStoryId: alternate.id,
      roleBindings: [],
      prerequisiteBindings: [
        { targetRef: 'shifted', instanceOverrides: { timeShift: '-P1D' } },
        {
          targetRef: 'resampled',
          instanceOverrides: { steps: { sign: { values: { quantity: 3 } } } },
        },
        {
          targetRef: 'recast',
          instanceOverrides: { cast: [{ roleRef: buyer.id, name: '小赵' }] },
        },
        { targetRef: 'unnamed', instanceOverrides: { cast: [] } },
      ],
    },
  ];
  const index = createStoryIndex(model);
  const first = index.read(story.id).projection.scenes[0]!;
  expect(first.activity).toMatchObject({
    actor: { roleId: buyer.id, roleLabel: '采购方', instanceName: '小林' },
    recipient: {
      roleId: seller.id,
      roleLabel: seller.label,
      instanceName: '青石',
    },
  });
  expect(first.narrative.headline).toContain('小林签署');
  const second = index.read(alternate.id).projection.scenes[0]!;
  expect(second.activity.actor).toMatchObject({
    roleId: buyer.id,
    roleLabel: '采购方',
    instanceName: '小周',
  });
  expect(second.activity.recipient).not.toHaveProperty('instanceName');
  expect(second.stepHash).toBe(first.stepHash);
  const aliases = new Map(
    index
      .read('replay')
      .projection.scenes.map(({ stepRef, activity }) => [stepRef, activity]),
  );
  expect(aliases.get('shifted#sign')?.actor.instanceName).toBe('小林');
  expect(aliases.get('resampled#sign')?.actor).not.toHaveProperty(
    'instanceName',
  );
  expect(aliases.get('recast#sign')?.actor.instanceName).toBe('小赵');
  expect(aliases.get('recast#sign')?.recipient).not.toHaveProperty(
    'instanceName',
  );
  expect(aliases.get('unnamed#sign')?.actor).not.toHaveProperty('instanceName');
});

it('diffs receipt values, narration and step membership by trace identity', () => {
  const model = createProcurementModel();
  model.stories = [createPaymentStory()];
  const before = projectModelStories(model).selected!.projection;
  const [first, second, third] = before.scenes;
  const field = third.documentCard.submittedFields[0];
  const updated = {
    ...third,
    narrative: { ...third.narrative, prose: '付款已到账。' },
    documentCard: {
      ...third.documentCard,
      submittedFields: [{ ...field, value: '14000' }],
    },
  };
  const after = {
    ...before,
    scenes: [
      first,
      updated,
      { ...second, stepId: 'new', stepRef: 'payment#new' },
    ],
  };
  const diff = computeStoryProjectionDiff(before, after);
  expect(diff.addedStepIds).toEqual(['new']);
  expect(diff.removedStepIds).toEqual([second.stepId]);
  expect(diff.modifiedStepIds).toEqual([third.stepId]);
  expect(diff.modifiedSteps.get(storyProjectionStepKey(third))).toMatchObject({
    narrationChanged: true,
    fieldDiffs: { [field.name]: { before: field.value, after: '14000' } },
  });
});

const contract = stepFixture({
  entityId: 'contract.purchase',
  entityKind: 'contract',
  entityLabel: '采购合同',
  stepId: 'sign',
  activity: '签署',
  values: { id: 'CT-088' },
});
const request = stepFixture({
  sequence: 2,
  basedOn: ['purchase#sign'],
  values: {
    id: 'PAY-1',
    ref: 'PAY-1',
    amount: { currency: 'CNY', minorUnits: 10000025 },
    agreement: 'purchase#sign',
    expired_at: '2026-04-06T16:00:00+08:00',
  },
});
const confirmation = stepFixture({
  sequence: 3,
  entityId: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
  entityKind: 'fulfillment_confirmation',
  entityLabel: '支付确认单',
  basedOn: ['purchase#request'],
  stepId: 'confirm',
  activity: '记录',
  targetActorRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
  actorRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
});

const modelFixture = () => {
  const model = baseModelFixture();
  const context = model.entities.find(
    ({ id }) => id === 'e4da4781-12ac-5618-ac4f-252f75a69e78',
  );
  if (context?.category !== 'context') throw new Error('Missing context');
  context.rootRefs = [contract.entityId];
  const payment = model.entities.find(isFulfillmentRequest)!;
  payment.responsibleRoleRef = '49cf3b57-b5d5-5982-a5a6-dda759fc3da4';
  payment.fulfillmentAction = '支付采购货款';
  model.entities.push(
    {
      type: 'entity',
      category: 'evidence',
      kind: 'contract',
      id: contract.entityId,
      key: 'contract.purchase',
      name: 'Procurement Agreement',
      label: contract.entityLabel,
      contextRef: context.id,
      roleRefs: [
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      ],
    },
    {
      type: 'entity',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      id: confirmation.entityId,
      key: 'confirmation.payment',
      name: 'Payment Confirmation',
      label: confirmation.entityLabel,
      contextRef: context.id,
      responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    },
  );
  model.relationships.push({
    type: 'relationship',
    id: 'relation.payment',
    kind: 'references',
    label: '确认请求',
    sourceRef: confirmation.entityId,
    targetRef: request.entityId,
  });
  return model;
};

it('projects a deterministic DST handoff from both dependency forms, with localized business data', () => {
  const model = modelFixture();
  const payment = model.entities.find(
    ({ id }) => id === '186b3e07-8be8-5cea-ad93-f899c416d066',
  )!;
  payment.attributes![0]!.valueType = 'money';
  payment.attributes!.push({
    name: 'expired_at',
    label: '截止',
    meaning: '截止时间',
    valueType: 'timestamp',
    timeRole: 'deadline',
    required: true,
    keyData: true,
  });
  const trace = flowFixture([confirmation, request, contract]);
  const facts = projectStoryFacts(trace, model);
  expect(projectStoryFacts(trace, model)).toEqual(facts);
  expect(facts.scenes.map(({ stepIndex }) => stepIndex)).toEqual([1, 2, 3]);
  expect(
    facts.scenes.map(({ activity }) => activity.fulfillment?.phase),
  ).toEqual([undefined, 'request', 'confirmation']);
  expect(facts.scenes[1]).toMatchObject({
    timing: { displayDate: '2026年4月1日 10:00 UTC' },
    activity: {
      recipient: { roleLabel: '买方财务部' },
      verb: '提交',
      actionPhrase: '提交《付款申请单》',
      workObject: { referenceCode: 'PAY-1' },
    },
    prerequisites: [
      {
        previousStepIndex: 1,
        fromActorLabel: '供应商销售部',
        workObjectLabel: '采购合同',
      },
    ],
    expectation: {
      assignedToRoleLabel: '买方财务部',
      expectedWorkObject: '支付确认单',
      deadlineNotice: '于2026年4月6日 16:00 UTC+08:00前',
      isControlGap: false,
    },
    documentCard: {
      statusLabel: '已提交',
      referenceCode: 'PAY-1',
      submittedBy: '供应商销售部填报',
      isBreach: false,
      systemFields: [],
      submittedFields: [
        {
          name: 'amount',
          label: '金额',
          value: '¥100,000.25',
          emphasis: 'highlight',
          origin: 'submitted',
        },
        {
          name: 'agreement',
          label: 'agreement',
          value: '《采购合同》',
          origin: 'submitted',
          isReference: true,
        },
        {
          name: 'expired_at',
          label: '截止',
          value: '2026年4月6日 16:00 UTC+08:00',
        },
      ],
    },
    narrative: {
      headline: '供应商销售部提交《付款申请单》',
      prose: expect.stringContaining('以《采购合同》为依据'),
      status: 'baseline',
    },
  });
  expect(facts.scenes[2]?.activity.recipient?.roleLabel).toBe('供应商销售部');
  expect(facts.scenes[2]?.narrative.headline).toBe(
    '买方财务部记录《支付确认单》',
  );
  expect(facts.scenes[1]?.narrative.prose).not.toMatch(
    /支付确认单|办理|规则判定|contract\.purchase/u,
  );
  expect(() => projectStoryFacts(flowFixture([request, request]))).toThrow(
    'unique positive',
  );
});

it('surfaces a missing confirmation without assigning an unmodeled party or deadline', () => {
  const scene = projectStoryFacts(
    flowFixture([stepFixture({ gaps: ['unpaired_request'] })]),
    { ...modelFixture(), relationships: [] },
  ).scenes[0]!;
  expect(scene.activity.recipient?.roleId).toBe(
    '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
  );
  expect(scene.expectation).toEqual({
    assignedToRoleLabel: '责任方待明确',
    expectedWorkObject: '配套确认单据',
    isControlGap: true,
  });
});

it('keeps the obligation on the contract even when a different actor records the confirmation', () => {
  const scene = projectStoryFacts(
    flowFixture([
      contract,
      request,
      { ...confirmation, actorRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4' },
    ]),
    modelFixture(),
  ).scenes[2]!;
  expect(scene.activity.fulfillment?.requests).toMatchObject([
    {
      stepIndex: 2,
      action: '支付采购货款',
      obligor: { roleId: '60db6e9d-fb72-5844-a565-ecfdfeabe61b' },
    },
  ]);
  expect(scene.narrative.headline).toContain('记录《支付确认单》');
  expect(scene.narrative.headline).not.toContain('已支付');
});

it('does not guess an obligation from a document name or an ambiguous request instance', () => {
  const missing = projectStoryFacts(flowFixture([request])).scenes[0]!;
  expect(missing.narrative.headline).toContain('提交《付款申请单》');
  const second = {
    ...request,
    sequence: 3,
    stepId: 'second',
    ref: 'purchase#second',
    values: { id: 'PAY-2' },
  };
  const scene = projectStoryFacts(
    flowFixture([
      contract,
      request,
      second,
      {
        ...confirmation,
        sequence: 4,
        basedOn: ['purchase#request', 'purchase#second'],
      },
    ]),
    modelFixture(),
  ).scenes[3]!;
  expect(scene.narrative.headline).toContain('记录《支付确认单》');
  expect(scene.activity.fulfillment?.requests).toEqual([]);
});

it('uses recorded narration and falls back to deterministic prose for other steps', () => {
  const narration = '合同约定分两次支付。';
  const trace = flowFixture([
    { ...contract, narration },
    request,
    confirmation,
  ]);
  const projection = projectStoryFacts(trace);
  expect(projection.scenes[0]?.narrative).toMatchObject({
    prose: narration,
    status: 'recorded',
  });
  expect(projection.scenes[1]?.narrative).toMatchObject({
    prose: expect.stringContaining('以《采购合同》为依据'),
    status: 'baseline',
  });
  expect(projectStoryFacts(trace)).toEqual(projection);
});

it.each([
  ['int', '人民币分'],
  ['uint', 'CNY 分'],
] as const)('formats a %s amount in %s', (valueType, unit) => {
  const model = modelFixture();
  const field = model.entities.find(isFulfillmentRequest)!.attributes![0]!;
  field.valueType = valueType;
  field.meaning = `应付订阅款，单位为${unit}`;
  const step = stepFixture({
    values: { id: 'test-id', ref: 'test-ref', amount: 3900 },
  });
  expect(
    projectStoryFacts(flowFixture([step]), model).scenes[0]?.documentCard
      .submittedFields,
  ).toEqual([
    {
      name: 'amount',
      label: '金额',
      value: '¥39.00',
      rawValue: 3900,
      unit: '人民币分（凭证以元展示）',
      isMoney: true,
      emphasis: 'highlight',
      origin: 'submitted',
    },
  ]);
});

it('keeps a long business reference, modeled units and distinct empty receipt values', () => {
  const model = modelFixture();
  const request = model.entities.find(isFulfillmentRequest)!;
  request.attributes!.push({
    name: 'quantity',
    label: '订购数量',
    meaning: '按件计量的订购数量',
    valueType: 'int',
    required: true,
  });
  const reference = 'abcdef0123456789'.repeat(4);
  const step = stepFixture({
    values: {
      ref: reference,
      quantity: 3,
      zero: 0,
      checked: false,
      empty: '',
      unknown: null,
    },
  });
  const receipt = projectStoryFacts(flowFixture([step]), model).scenes[0]!
    .documentCard;
  expect(receipt.referenceCode).toBe(reference);
  const fields = new Map(
    receipt.submittedFields.map((field) => [field.name, field]),
  );
  expect(fields.get('quantity')).toMatchObject({
    label: '订购数量',
    value: '3 件',
    unit: '件',
  });
  expect(fields.get('zero')?.value).toBe('0');
  expect(fields.get('checked')?.value).toBe('否');
  expect(fields.get('empty')?.value).toBe('');
  expect(fields.get('unknown')?.value).toBe('空值（null）');
  expect(fields.has('missing')).toBe(false);
});

it('links a document number only to an unambiguous preceding business document', () => {
  const model = modelFixture();
  model.entities.find(isFulfillmentRequest)?.attributes?.push({
    name: 'agreement',
    label: '对应合同',
    meaning: '签约凭据',
    valueType: 'id',
    required: false,
    source: {
      kind: 'reference',
      entityRef: contract.entityId,
      attribute: 'id',
    },
  });
  const payment = { ...request, values: { agreement: 'CT-088' } };
  const sameNumber = { ...contract, sequence: 3, stepId: 'another-contract' };
  const laterPayment = { ...payment, sequence: 4, stepId: 'another-payment' };
  const scenes = projectStoryFacts(
    flowFixture([contract, payment, sameNumber, laterPayment]),
    model,
  ).scenes;
  expect(scenes[1]?.documentCard.submittedFields[0]).toMatchObject({
    value: '《采购合同》',
    isReference: true,
    origin: 'submitted',
  });
  expect(scenes[3]?.documentCard.submittedFields[0]?.value).toBe('CT-088');
});

it('keeps calculated and carried-over values with their modeled provenance', () => {
  const model = modelFixture();
  const supplierId = 'supplier-profile';
  model.entities.push(
    {
      type: 'entity',
      id: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      key: 'context.suppliers',
      category: 'context',
      kind: 'domain',
      name: 'Suppliers',
      label: '供货企业',
      rootRefs: [supplierId],
    },
    {
      type: 'entity',
      id: supplierId,
      key: 'supplier.profile',
      name: 'Supplier Profile',
      label: '供应商档案',
      category: 'participant',
      kind: 'party',
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      attributes: [
        {
          name: 'region',
          label: '供应区域',
          meaning: '供应商所在区域',
          valueType: 'string',
          required: false,
        },
      ],
    },
  );
  const entity = model.entities.find(isFulfillmentRequest)!;
  entity.attributes![0]!.derivedByRuleRef = 'rule.total';
  model.rules.push({
    type: 'rule',
    id: 'rule.total',
    kind: 'derivation',
    label: '含税货款计算',
    description: '按合同计价',
    contextRef: entity.contextRef!,
    bindings: {},
    expression: '100',
    resultType: 'int',
    target: { entityRef: entity.id, attribute: 'amount' },
  });
  entity.attributes!.push(
    {
      name: 'lot',
      label: '合同批号',
      meaning: '沿用合同批号',
      valueType: 'string',
      required: false,
      source: {
        kind: 'reference',
        entityRef: contract.entityId,
        attribute: 'lot',
      },
    },
    {
      name: 'region',
      label: '供应区域',
      meaning: '供应商区域',
      valueType: 'string',
      required: false,
      source: {
        kind: 'reference',
        entityRef: supplierId,
        attribute: 'region',
      },
    },
    {
      name: 'contract_ids',
      label: '关联合同',
      meaning: '选定的采购合同',
      valueType: 'list',
      required: false,
      source: {
        kind: 'reference',
        entityRef: contract.entityId,
        attribute: 'id',
      },
    },
  );
  const payment = {
    ...request,
    values: {
      amount: 100,
      lot: 'CT-088',
      region: '华东',
      contract_ids: ['purchase#sign'],
    },
  };
  const card = projectStoryFacts(flowFixture([contract, payment]), model)
    .scenes[1]!.documentCard;
  expect(card.submittedFields).toMatchObject([
    {
      name: 'contract_ids',
      value: '《采购合同》',
      origin: 'submitted',
      isReference: true,
    },
  ]);
  expect(card.systemFields).toMatchObject([
    {
      name: 'amount',
      value: '100',
      origin: 'derived',
      emphasis: 'highlight',
      explanation: '按「含税货款计算」自动核算',
    },
    {
      name: 'lot',
      value: 'CT-088',
      origin: 'referenced',
      explanation: '引自《采购合同》',
    },
    {
      name: 'region',
      value: '华东',
      origin: 'referenced',
      explanation: '引自《供应商档案》',
    },
  ]);
});

it('resolves a breach banner against the owning story and prefers the recorded reason', () => {
  const model = modelFixture();
  model.rules.push({
    type: 'rule',
    id: 'rule.late',
    kind: 'breach',
    trigger: { event: 'on_deadline', subjectRef: request.entityId },
    label: '付款逾期',
    description: '付款超过期限',
    contextRef: request.contextRef!,
    bindings: {},
    expression: 'true',
    resultType: 'bool',
  });
  const remedy = {
    ...confirmation,
    storyId: 'late',
    stepId: request.stepId,
    ref: `late#${request.stepId}`,
    activity: '已签发',
  };
  const fork = {
    storyId: request.storyId,
    stepId: request.stepId,
    triggerRuleRef: 'rule.late',
  };
  const trace = {
    ...flowFixture([
      { ...contract, origin: 'fork_prefix' },
      { ...request, origin: 'fork_prefix' },
      remedy,
    ]),
    flowId: 'late',
    kind: 'breach_branch' as const,
    forkedFrom: fork,
  };
  const facts = projectStoryFacts(trace, model);
  expect(facts.branchContext).toBe('由第 2 步《付款申请单》触发：付款逾期');
  expect(facts.scenes).toHaveLength(1);
  expect(facts.scenes[0]!.documentCard).toMatchObject({
    isBreach: true,
    statusLabel: '已签发 · 违约处置',
  });
  expect(
    projectStoryFacts(
      { ...trace, forkedFrom: { ...fork, reason: '逾期五天' } },
      model,
    ).branchContext,
  ).toBe('由第 2 步《付款申请单》触发：逾期五天');
  expect(
    projectStoryFacts({ ...trace, kind: 'primary' }, model).branchContext,
  ).toBeUndefined();
});

it('keeps unmodeled values in a compact receipt and omits an unknown actor', () => {
  const card = projectStoryFacts(
    flowFixture([
      stepFixture({
        actorRef: undefined,
        values: { ref: 'PAY-1', paid: true },
      }),
    ]),
  ).scenes[0]!.documentCard;
  expect(card).toEqual({
    title: '付款申请单',
    referenceCode: 'PAY-1',
    businessReferenceCode: 'PAY-1',
    statusLabel: '已提交',
    isBreach: false,
    submittedFields: [
      {
        name: 'paid',
        label: 'paid',
        origin: 'submitted',
        value: '是',
        rawValue: true,
      },
    ],
    systemFields: [],
  });
});

it('narrates only direct business support when the authored prose is missing', async () => {
  const { document, issues } = await readModelRoot(
    fileURLToPath(
      new URL(
        '../../tests/fixtures/regression/commodity-rfp/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  expect(issues).toEqual([]);
  const scenes = resolveStoryTraces(document)
    .filter(({ flowId }) => flowId.startsWith('order-from-quotation'))
    .flatMap(
      (trace) =>
        projectStoryFacts(
          {
            ...trace,
            steps: trace.steps.map((step) => ({
              ...step,
              narration: undefined,
            })),
          },
          document,
        ).scenes,
    );
  const prose = (stepId: string) => {
    const { narrative } = scenes.find((scene) => scene.stepId === stepId)!;
    expect(narrative.status).toBe('baseline');
    return narrative.prose;
  };
  expect(prose('quote')).toContain('每件单价为12.50元');
  expect(prose('quote')).not.toMatch(/价格计算器|商品订单合同/u);
  expect(prose('pay')).toContain(
    '采购方通过快捷支付渠道取得《支付凭证》，向供货方',
  );
  expect(prose('pay')).not.toMatch(/发货单|电子发票|商品订单合同/u);
  expect(prose('deliver')).toContain('以仓储履约服务出具的《发货单》为佐证');
  expect(prose('issued')).toContain('税务开票服务出具的《电子发票》');
  expect(prose('issued')).toContain('回传结果并');
  expect(prose('issued')).toContain('电子发票号码');
  expect(scenes.map(({ narrative }) => narrative.prose).join('\n')).not.toMatch(
    /capability-output|other_evidence|plays_role|role\.domain|UUID/u,
  );
});

it('closes each subscription period through its own payment and preserves both parties', async () => {
  const { document } = await readModelRoot(
    fileURLToPath(
      new URL(
        '../../tests/fixtures/regression/video-vip-membership/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  const flows = resolveStoryTraces(document);
  const first = flows.find(({ flowId }) => flowId === 'purchase-and-activate')!;
  const project = (
    flow: typeof first,
    steps: typeof first.steps = flow.steps,
  ) =>
    projectStoryFacts(
      {
        ...flow,
        steps: steps.map((step) => ({ ...step, narration: undefined })),
      },
      document,
    ).scenes;
  const agreement = flows.find(
    ({ flowId }) => flowId === 'membership-agreement',
  )!;
  const socket = {
    roleId: document.entities.find(
      (e) => e.key === 'role.recharge-confirmation',
    )!.id,
    roleLabel: '充值确认',
  };
  expect(project(agreement)[0]?.activity).toMatchObject({
    actor: { roleLabel: '个人会员', parties: [{ partyLabel: '订阅用户' }] },
    recipient: {
      roleLabel: '会员服务商',
      parties: [{ partyLabel: '视频服务商' }],
    },
  });
  for (const [flowId, chargeId, debitId, paidId, deadline] of [
    ['purchase-and-activate', 'charge', 'debit', 'paid', '6月2日'],
    ['renew-membership', 'next-charge', 'next-debit', 'next-paid', '7月1日'],
  ] as const) {
    const flow = flows.find((item) => item.flowId === flowId)!;
    const scenes = project(flow);
    const charge = scenes.find(({ stepId }) => stepId === chargeId)!;
    const debit = scenes.find(({ stepId }) => stepId === debitId)!;
    expect(charge.expectation).toMatchObject({
      assignedToRoleLabel: '支付通道',
      expectedWorkObject: '充值确认（由《自动代扣确认》提供）',
      deadlineNotice: expect.stringContaining(deadline),
    });
    const paid = scenes.find(({ stepId }) => stepId === paidId)!;
    expect(paid.documentCard.systemFields).toContainEqual(
      expect.objectContaining({
        name: 'transaction_id',
        explanation: expect.stringContaining('支付通道'),
      }),
    );
    expect(paid.activity.workObject.playedRoles).toEqual([socket]);
    expect(paid.narrative.prose).toContain(
      '这份单据也作为《充值申请》的《充值确认》',
    );
    expect(paid.narrative.prose).toContain('支付通道');
    expect(paid.narrative.prose).toContain('回传结果');
    expect(charge.narrative.prose).toContain('《充值确认》');
    expect(charge.narrative.prose).not.toMatch(/《自动代扣确认》|支付通道/u);
    expect(
      paid.activity.fulfillment?.requests.map(({ stepIndex, viaRole }) => [
        stepIndex,
        viaRole,
      ]),
    ).toEqual([
      [charge.stepIndex, socket],
      [debit.stepIndex, undefined],
    ]);
  }
  const paid = first.steps.find(({ stepId }) => stepId === 'paid')!;
  const assigned = (steps: typeof first.steps) =>
    project(first, steps).find(({ stepId }) => stepId === 'charge')?.expectation
      ?.assignedToRoleLabel;
  for (const count of [1, 2, 4]) {
    const conflicting = Array.from({ length: count }, (_, i) => ({
      ...paid,
      sequence: first.steps.length + 1 + i,
      stepId: `also-recorded-${i}`,
      ref: `purchase-and-activate#also-recorded-${i}`,
      actorRef: first.steps[0]!.actorRef,
    }));
    expect(assigned([...first.steps, ...conflicting])).toBe('个人会员');
    expect(
      assigned([
        ...first.steps,
        ...conflicting.map((step) => ({ ...step, actorRef: paid.actorRef })),
      ]),
    ).toBe('支付通道');
  }
  expect(
    project(first, first.steps.slice(0, paid.sequence - 1)).find(
      ({ stepId }) => stepId === 'charge',
    )?.expectation,
  ).toMatchObject({
    assignedToRoleLabel: '个人会员',
    expectedWorkObject: '充值确认',
    deadlineNotice: expect.stringContaining('6月2日'),
  });
});

it('groups interleaved calls by Journey instance without reordering playback', async () => {
  const { document: model, issues } = await readModelRoot(
    fileURLToPath(
      new URL(
        '../../tests/fixtures/regression/column-subscription/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  expect(issues).toEqual([]);
  const index = createStoryIndex(model);
  const { flow: trace, projection } = index.read('journey-monthly-royalty');
  expect(projection.journey).toBe(true);
  expect(projection.scenes.map(({ stepIndex }) => stepIndex)).toEqual(
    trace.steps.map(({ sequence }) => sequence),
  );
  const acts = projection.acts!;
  expect(
    acts
      .filter(({ storyId }) => storyId === 'subscribe-core')
      .map(({ alias, instanceLabel }) => [alias, instanceLabel]),
  ).toEqual([
    ['sub1', '第一位订阅读者'],
    ['sub2', '第二位订阅读者'],
  ]);
  const signings = trace.steps.filter(({ stepId }) => stepId === 'subscribe-1');
  expect(signings.map(({ asOf, values }) => [asOf, values.signed_at])).toEqual([
    ['2026-08-10T09:00:00Z', '2026-08-10T09:00:00Z'],
    ['2026-08-12T09:00:00Z', '2026-08-12T09:00:00Z'],
  ]);
  expect(signings[0]?.values.id).not.toBe(signings[1]?.values.id);
  const firstSigning = signings[0]!;
  const secondSigning = signings[1]!;
  expect(index.step(trace.flowId, firstSigning.ref).step.asOf).toBe(
    firstSigning.asOf,
  );
  expect(index.step(trace.flowId, secondSigning.ref).step.asOf).toBe(
    secondSigning.asOf,
  );
  expect(() => index.step(trace.flowId, firstSigning.stepId)).toThrow(
    'STEP_NOT_FOUND',
  );
  const analyzed = applyStoryAnalysis(projection, {
    flowId: trace.flowId,
    prefixProgress: { compiledCount: 1, totalCount: trace.steps.length },
    gapSlots: [],
    steps: [
      {
        stepRef: secondSigning.ref,
        acceptanceStatus: 'frontier',
        gapSlots: [],
      },
      { stepRef: firstSigning.ref, acceptanceStatus: 'compiled', gapSlots: [] },
    ],
  });
  expect(
    analyzed.scenes
      .filter(({ stepId }) => stepId === 'subscribe-1')
      .map(({ acceptanceStatus }) => acceptanceStatus),
  ).toEqual(['compiled', 'frontier']);
  expect(
    trace.steps
      .filter(({ stepId }) => stepId === 'deducted-1')
      .map(({ asOf }) => asOf),
  ).toEqual(['2026-08-10T09:30:00Z', '2026-08-12T09:30:00Z']);
  expect(
    acts.filter(({ storyId }) => storyId === 'prepaid-deduct'),
  ).toHaveLength(2);
  expect(acts.find(({ root }) => root)).toMatchObject({
    storyId: 'monthly-author-royalty',
  });
  const request = projection.scenes.find(
    ({ stepId }) => stepId === 'request-royalty',
  )!;
  const summary = summarizeStoryReceipt(request);
  expect(summary.primary).toMatchObject({
    label: '盈余实付分成金额',
    value: '¥8.40',
  });
  expect(summary.roles).toEqual([
    { label: '经办方', value: expect.stringContaining('签约作者') },
    { label: '接收方', value: expect.stringContaining('平台签约方') },
  ]);
  const outputs = Object.fromEntries(
    request.documentCard.systemFields.map((field) => [field.name, field]),
  );
  expect(outputs.gross_royalty_minor).toMatchObject({
    value: '¥23.40',
    derivation: {
      numericFormula: '(7800 × 3000) ÷ 10000',
      operands: expect.arrayContaining([
        expect.objectContaining({
          label: '分成比例基点',
          value: '3000 基点（30%）',
          source: expect.objectContaining({ title: '作者创作协议书' }),
        }),
      ]),
    },
  });
  expect(outputs.advance_offset_minor).toMatchObject({
    value: '¥15.00',
    derivation: {
      numericFormula: '若 2340 > 1500，取 1500；否则取 2340',
      operands: expect.arrayContaining([
        expect.objectContaining({
          value: '¥15.00',
          source: expect.objectContaining({ title: '预付稿费支付凭证' }),
        }),
      ]),
    },
  });
  expect(outputs.net_payout_minor?.derivation?.numericFormula).toBe(
    '若 2340 > 1500，取 2340 − 1500；否则取 0',
  );
  const payments = request.documentCard.sources?.filter(
    ({ title }) => title === '订阅款到账确认',
  );
  expect(payments?.map(({ instanceLabel }) => instanceLabel)).toEqual([
    '第一位订阅读者',
    '第二位订阅读者',
  ]);
  expect(request.documentCard.businessReferenceCode).toBeUndefined();
  for (const act of acts) {
    expect(act.stepIndexes).toEqual([...act.stepIndexes].sort((a, b) => a - b));
    expect(act.keyReceipts.length).toBeGreaterThan(0);
    for (const target of act.handoffTargets)
      expect(acts.map(({ actKey }) => actKey)).toContain(target);
  }
  expect(
    acts.flatMap(({ stepIndexes }) => stepIndexes).sort((a, b) => a - b),
  ).toEqual(trace.steps.map(({ sequence }) => sequence));
});

it('explains a money result from the matching stage and includes only receipts within the period', async () => {
  const { document: model } = await readModelRoot(
    fileURLToPath(
      new URL(
        '../../tests/fixtures/regression/column-subscription/.evidence/model',
        import.meta.url,
      ),
    ),
  );
  const request = model.stories.find(
    ({ id }) => id === 'monthly-author-royalty',
  )!.steps[0]!;
  request.values = { ...request.values, period_start: '2026-08-11T00:00:00Z' };
  const entity = model.entities.find(({ id }) => id === request.workObjectRef)!;
  if (!isFulfillmentRequest(entity))
    throw new Error('Expected royalty request');
  const payment = model.entities.find(
    ({ key }) => key === 'confirmation.subscription-payment',
  )!;
  const salesExpression =
    'bills.filter(b, b.confirmed_at >= period.period_start && b.confirmed_at < period.period_end).map(b, b.paid_minor).sum()';
  for (const [attribute, label, calculation] of [
    ['period_sales', '本期到账', salesExpression],
    ['period_payout', '应付稿酬', `(${salesExpression}) - 3300`],
  ] as const) {
    const id = `rule.${attribute}`;
    entity.attributes!.push({
      name: attribute,
      label,
      meaning: label,
      valueType: 'money',
      required: true,
      derivedByRuleRef: id,
    });
    model.rules.push({
      type: 'rule',
      id,
      kind: 'derivation',
      label,
      description: label,
      contextRef: entity.contextRef,
      resultType: 'money',
      expression: `{"currency":dyn("CNY"), "minorUnits":dyn(${calculation})}`,
      bindings: {
        period: { ref: entity.id },
        bills: { ref: payment.id, cardinality: 'many' },
      },
      target: { entityRef: entity.id, attribute },
    } satisfies RuleAST);
  }
  const { projection } = createStoryIndex(model).read(
    'journey-monthly-royalty',
  );
  const scene = projection.scenes.find(
    ({ stepId }) => stepId === 'request-royalty',
  )!;
  const payout = scene.documentCard.systemFields.find(
    ({ name }) => name === 'period_payout',
  );
  const sales = scene.documentCard.systemFields.find(
    ({ name }) => name === 'period_sales',
  );
  expect(payout).toMatchObject({
    value: '¥6.00',
    derivation: {
      dependsOn: ['period_sales'],
      formula: '本期到账 − 3300',
      numericFormula: '3900 − 3300',
    },
  });
  expect(sales?.derivation?.filter).toContain('确认时间 ≥ 结算周期起始时间');
  expect(
    sales?.derivation?.operands
      .filter(({ label }) => label === '到账金额')
      .map(({ included, source }) => [source?.instanceLabel, included]),
  ).toEqual([
    ['第一位订阅读者', false],
    ['第二位订阅读者', true],
  ]);
});
