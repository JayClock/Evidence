import {
  createEmptyDomainModel,
  isEvidenceEntity,
  type AttributeAST,
  type DomainModelDocument,
  type DomainStoryAST,
  type EntityAST,
  type RelationshipAST,
  type RuleAST,
  type RuleKind,
} from '@evidence/schema';

type WithoutType<T> = T extends { type: string } ? Omit<T, 'type'> : never;

export const fixtureEntity = (fields: WithoutType<EntityAST>): EntityAST => ({
  type: 'entity',
  ...fields,
});
export const fixtureRelationship = (
  fields: WithoutType<RelationshipAST>,
): RelationshipAST => ({ type: 'relationship', ...fields });
export const fixtureRule = (fields: WithoutType<RuleAST>): RuleAST => ({
  type: 'rule',
  ...fields,
});

export function fixtureRuleOfKind<K extends RuleKind>(
  rule: RuleAST | undefined,
  kind: K,
): RuleAST & { kind: K } {
  if (rule?.kind !== kind)
    throw new Error('Expected fixture rule kind: ' + kind);
  return rule as RuleAST & { kind: K };
}

export const timestamp = (
  role: import('@evidence/schema').TimeRole,
  name: string,
  label: string,
  meaning = `${label}由责任方登记。`,
): AttributeAST => ({
  name,
  label,
  meaning,
  valueType: 'timestamp',
  required: true,
  keyData: true,
  timeRole: role,
});

const context = (
  id: string,
  key: string,
  name: string,
  label: string,
  kind: 'contract' | 'domain' | 'pre_contract',
  rootRefs: string[],
): EntityAST =>
  fixtureEntity({
    id,
    key,
    category: 'context',
    kind,
    name,
    label,
    rootRefs,
  });

const partyRole = (
  id: string,
  key: string,
  name: string,
  label: string,
  contextRef: string,
): EntityAST =>
  fixtureEntity({
    id,
    key,
    category: 'role',
    kind: 'party',
    name,
    label,
    contextRef,
  });

const party = (
  id: string,
  key: string,
  name: string,
  label: string,
): EntityAST => ({
  type: 'entity',
  id,
  key,
  category: 'participant',
  kind: 'party',
  contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
  name,
  label,
});

/**
 * Minimal but complete Contract Context used by command, session and adapter
 * tests: one Contract bound to two Party Roles, one Fulfillment pair, one proof,
 * one domain object and one derivation rule.
 *
 * `strictValidateDomainModel(model).valid` is asserted in tests, so the fixture
 * cannot drift into an invalid model.
 */
export function createProcurementModel(): DomainModelDocument {
  const entities: EntityAST[] = [
    context(
      'e0d0675e-06b3-5915-af89-0107287723fe',
      'context.procurement',
      'Procurement',
      '采购合同上下文',
      'contract',
      ['bec92c11-2455-5e8f-a8c0-07e6e3759259'],
    ),
    {
      type: 'entity',
      id: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      key: 'contract.procurement',
      category: 'evidence',
      kind: 'contract',
      name: 'Procurement Contract',
      label: '采购合同',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      roleRefs: [
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      ],
      attributes: [
        timestamp(
          'occurrence',
          'signed_at',
          '签署时间',
          '双方签署采购协议的业务时间',
        ),
        {
          name: 'quantity',
          label: '采购数量',
          meaning: '协议约定的采购数量',
          valueType: 'int',
          required: true,
          keyData: true,
        },
        {
          name: 'total_minor_units',
          label: '协议总金额',
          meaning: '协议约定的最小货币单位整数总金额',
          valueType: 'int',
          required: true,
          keyData: true,
          derivedByRuleRef: 'rule.contract-total',
        },
      ],
    },
    partyRole(
      '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      'role.buyer',
      'Buyer',
      '买方',
      'e0d0675e-06b3-5915-af89-0107287723fe',
    ),
    partyRole(
      '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      'role.seller',
      'Seller',
      '卖方',
      'e0d0675e-06b3-5915-af89-0107287723fe',
    ),
    party(
      'b6bc06b8-5048-5f7f-ab34-71835b442704',
      'party.buyer-agent',
      'Purchasing Agent',
      '买方采购员',
    ),
    party(
      '3c0e5263-42ec-5f9e-aeb0-40fcae87db65',
      'party.seller-sales',
      'Sales Representative',
      '卖方销售',
    ),
    {
      type: 'entity',
      id: '186b3e07-8be8-5cea-ad93-f899c416d066',
      key: 'request.payment',
      category: 'evidence',
      kind: 'fulfillment_request',
      name: 'Payment Request',
      label: '付款请求',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      attributes: [
        timestamp(
          'start',
          'started_at',
          '请求提出时间',
          '卖方提出付款请求的业务时间',
        ),
        timestamp(
          'deadline',
          'expired_at',
          '付款截止时间',
          '买方完成付款的业务截止时间',
        ),
        {
          name: 'requested_minor_units',
          label: '请求金额',
          meaning: '本次请求支付的最小货币单位整数金额',
          valueType: 'int',
          required: true,
          keyData: true,
        },
      ],
    },
    {
      type: 'entity',
      id: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      key: 'confirmation.payment',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      name: 'Payment Confirmation',
      label: '付款确认',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      attributes: [
        timestamp(
          'occurrence',
          'confirmed_at',
          '确认时间',
          '买方形成付款确认结果的业务时间',
        ),
        {
          name: 'paid_minor_units',
          source: { kind: 'fact' },
          label: '确认金额',
          meaning: '买方确认支付的最小货币单位整数金额',
          valueType: 'int',
          required: true,
          keyData: true,
        },
      ],
    },
    {
      type: 'entity',
      id: 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a',
      key: 'evidence.bank-slip',
      category: 'evidence',
      kind: 'other_evidence',
      name: 'Bank Slip',
      label: '银行回单',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      attributes: [
        timestamp(
          'occurrence',
          'created_at',
          '回单形成时间',
          '银行回单形成的业务时间',
        ),
      ],
    },
    context(
      '2da449be-a588-5bae-a003-e992e75c00de',
      'context.catalogue',
      'Product Catalog',
      '商品目录上下文',
      'domain',
      ['e4a0b7ea-fa3d-5340-a4f8-70167c8f9337'],
    ),
    {
      type: 'entity',
      id: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
      key: 'thing.product',
      category: 'participant',
      kind: 'thing',
      name: 'Product',
      label: '商品',
      contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
      attributes: [
        {
          name: 'product_code',
          label: '商品编码',
          meaning: '商品目录中区分商品的编码',
          valueType: 'string',
          required: true,
          keyData: true,
        },
      ],
    },
    {
      type: 'entity',
      id: '8ead6d7f-c79a-5a54-ae0e-b14395796aeb',
      key: 'role.catalogue-item',
      category: 'role',
      kind: 'domain',
      name: 'Purchased Item Verification',
      label: '采购商品校验',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    },
  ];

  const relationships: RelationshipAST[] = [
    fixtureRelationship({
      id: 'relation.request-references-contract',
      kind: 'references',
      sourceRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      targetRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      label: '请求引用形成依据',
      sourceCardinality: { min: 1, max: 1 },
      targetCardinality: { min: 1, max: 1 },
    }),
    {
      type: 'relationship',
      id: 'relation.confirmation-references-request',
      kind: 'references',
      sourceRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      targetRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      label: '确认引用所属请求',
      sourceCardinality: { min: 1, max: 1 },
      targetCardinality: { min: 1, max: 1 },
    },
    {
      type: 'relationship',
      id: 'relation.slip-references-request',
      kind: 'references',
      sourceRef: 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a',
      targetRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      label: '回单引用所属请求',
    },
    {
      type: 'relationship',
      id: 'relation.contract-references-product',
      kind: 'references',
      sourceRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      targetRef: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
      label: '合同引用采购对象',
    },
    {
      type: 'relationship',
      id: 'relation.buyer-agent-plays-buyer',
      kind: 'plays_role',
      sourceRef: 'b6bc06b8-5048-5f7f-ab34-71835b442704',
      targetRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      label: '经办买方角色',
    },
  ];

  const rules: RuleAST[] = [
    {
      type: 'rule',
      id: 'rule.payment-completed',
      kind: 'completion',
      trigger: {
        event: 'on_emit',
        subjectRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      },
      label: '付款履约完成判断',
      description:
        '同一付款请求存在有效期内的付款确认，且确认金额与请求金额一致时，付款履约完成。',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      bindings: {
        request: { ref: '186b3e07-8be8-5cea-ad93-f899c416d066' },
        confirmations: {
          ref: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
          cardinality: 'many',
        },
      },
      expression:
        'confirmations.exists(c, c.confirmed_at >= request.started_at && c.confirmed_at <= request.expired_at && c.paid_minor_units == request.requested_minor_units)',
      resultType: 'bool',
    },
    {
      type: 'rule',
      id: 'rule.contract-total',
      kind: 'derivation',
      label: '协议总金额派生',
      description: '按协议数量与约定单价派生协议总金额。',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      bindings: { contract: { ref: 'bec92c11-2455-5e8f-a8c0-07e6e3759259' } },
      expression: 'contract.quantity * 100',
      resultType: 'int',
      target: {
        entityRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        attribute: 'total_minor_units',
      },
    },
  ];

  return {
    ...createEmptyDomainModel({
      id: 'procurement-core',
      name: '采购履约核心模型',
      entryContextRefs: [
        'e0d0675e-06b3-5915-af89-0107287723fe',
        '2da449be-a588-5bae-a003-e992e75c00de',
      ],
    }),
    entities,
    relationships,
    rules,
  };
}

export function createPaymentStory(): DomainStoryAST {
  const asOf = '2026-01-01T00:00:00Z';
  return {
    type: 'story',
    id: 'payment',
    title: '正常付款',
    kind: 'primary',
    primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    steps: [
      {
        id: 'sign',
        sequence: 1,
        actorRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        targetActorRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
        activity: '签署',
        workObjectRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        asOf,
        basedOn: [],
        values: { quantity: 2 },
      },
      {
        id: 'request',
        sequence: 2,
        actorRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
        targetActorRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        activity: '发起',
        workObjectRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
        asOf,
        basedOn: ['sign'],
        values: {
          expired_at: '2026-01-01T01:00:00Z',
          requested_minor_units: 200,
        },
      },
      {
        id: 'confirm',
        sequence: 3,
        actorRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        targetActorRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
        activity: '确认',
        workObjectRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
        asOf: '2026-01-01T00:30:00Z',
        basedOn: ['request'],
        values: { paid_minor_units: 200 },
      },
    ],
  };
}

/** A payment story with addressed IDs and both actors authorized for offline compilation. */
export function createRehearsablePaymentModel(): DomainModelDocument {
  const model = createProcurementModel();
  const story = createPaymentStory();
  const [signed, requested] = story.steps;
  model.stories = [story];
  model.relationships.push({
    type: 'relationship',
    kind: 'plays_role',
    id: 'relation.seller-plays-seller',
    sourceRef: model.entities.find(({ key }) => key === 'party.seller-sales')!
      .id,
    targetRef: requested!.actorRef,
    label: '扮演卖方',
  });
  for (const [step, id] of [
    [signed!, 'contract-17'],
    [requested!, 'request-17'],
  ] as const) {
    model.entities
      .find(({ id }) => id === step.workObjectRef)!
      .attributes!.push({
        name: 'id',
        label: '凭证编号',
        meaning: '凭证实例编号',
        valueType: 'id',
        required: true,
      });
    step.values.id = id;
  }
  return model;
}

/** One order; duplicated references and independent originals are tested separately. */
export function createFinanceReplayFixture(
  mode: 'shared' | 'independent' | 'installments',
) {
  const model = createProcurementModel();
  const payment = createPaymentStory();
  const sign = payment.steps[0]!;
  const request = payment.steps[1]!;
  const confirmation = payment.steps[2]!;
  for (const entity of model.entities)
    if (isEvidenceEntity(entity))
      entity.attributes?.unshift({
        name: 'id',
        label: '凭证标识',
        meaning: '出具后用于回放定位的凭证实例标识',
        valueType: 'id',
        required: true,
      });
  sign.values.id = 'order-one';
  request.values.id = 'payment-one';
  confirmation.values.id = 'receipt-one';
  const payments = model.relationships.find(
    ({ id }) => id === 'relation.confirmation-references-request',
  )!;
  payments.sourceCardinality = { min: 0, max: 'many' };
  const { primaryContextRef: contextRef } = payment;
  const financeRef = '557832f5-76c5-5789-b91a-bf1c2604c524';
  const forwardRef = '0b938ad8-45d9-508f-be66-a938d17d20cd';
  const slotRef = 'f4363dda-b027-5c45-aaac-398dc48a3352';
  const callerContext = '2da449be-a588-5bae-a003-e992e75c00de';
  const financeRule = 'rule.recognized-payment';
  const evidence = model.entities.filter(isEvidenceEntity);
  const financeEntity = evidence.find(
    ({ id }) => id === request.workObjectRef,
  )!;
  const forwardEntity = evidence.find(
    ({ id }) => id === confirmation.workObjectRef,
  )!;
  model.entities.push(
    {
      ...financeEntity,
      id: financeRef,
      key: 'request.finance-handoff',
      name: 'Finance Handoff',
      label: '财务交接',
      attributes: [
        ...financeEntity.attributes!.filter(
          ({ name }) => name !== 'requested_minor_units',
        ),
        {
          name: 'recognized_minor_units',
          label: '本次确认收入',
          meaning: '财务交接确认的已到账金额',
          valueType: 'int',
          required: true,
          keyData: true,
          derivedByRuleRef: financeRule,
        },
      ],
    },
    {
      ...forwardEntity,
      id: forwardRef,
      key: 'confirmation.forwarded-receipt',
      name: 'Receipt Forward',
      label: '验收原件转交',
      attributes: forwardEntity.attributes!.filter(
        ({ name }) => name !== 'paid_minor_units',
      ),
    },
    fixtureEntity({
      id: slotRef,
      key: 'role.finance-handoff',
      name: 'Finance Handoff Role',
      label: '财务交接凭证',
      category: 'role',
      kind: 'evidence',
      contextRef: callerContext,
    }),
  );
  model.relationships.push(
    fixtureRelationship({
      id: 'relation.finance-handoff-order',
      kind: 'references',
      sourceRef: financeRef,
      targetRef: sign.workObjectRef,
      label: '财务交接引用业务订单',
      sourceCardinality: { min: 1, max: 1 },
      targetCardinality: { min: 1, max: 1 },
    }),
    fixtureRelationship({
      ...payments,
      id: 'relation.forwarded-receipt-request',
      sourceRef: forwardRef,
    }),
    fixtureRelationship({
      id: 'relation.handoff-role',
      kind: 'plays_role',
      sourceRef: forwardRef,
      targetRef: slotRef,
      label: '财务交接返回凭证',
    }),
  );
  model.rules.push(
    fixtureRule({
      id: financeRule,
      kind: 'derivation',
      label: '确认到账收入',
      description: '按到账原件计算交接金额',
      contextRef,
      resultType: 'int',
      bindings: {
        receipts: {
          ref: confirmation.workObjectRef,
          ...(mode === 'installments' && { cardinality: 'many' }),
        },
      },
      expression:
        mode === 'installments'
          ? 'receipts.map(r, r.paid_minor_units).sum()'
          : 'receipts.paid_minor_units',
      target: { entityRef: financeRef, attribute: 'recognized_minor_units' },
    }),
  );
  const handoff = {
    ...request,
    id: 'handoff',
    sequence: 1,
    activity: '交接',
    workObjectRef: financeRef,
    asOf: '2026-01-01T00:50:00Z',
    values: { expired_at: '2026-01-01T03:00:00Z' },
  };
  model.stories.push(payment);
  if (mode === 'installments') {
    const completion = model.rules.find(
      ({ id }) => id === 'rule.payment-completed',
    )!;
    completion.expression =
      'confirmations.filter(c, c.confirmed_at >= request.started_at && c.confirmed_at <= request.expired_at).map(c, c.paid_minor_units).sum() == request.requested_minor_units';
    payment.steps.push({ ...handoff, sequence: 4, basedOn: [confirmation.id] });
    const branch: DomainStoryAST = {
      ...payment,
      id: 'remainder',
      title: '部分回款和余款补收',
      kind: 'breach_branch',
      forkedFrom: { storyId: payment.id, stepId: request.id },
      steps: [
        {
          ...confirmation,
          id: 'partial',
          sequence: 1,
          basedOn: ['payment#request'],
          values: { id: 'receipt-partial', paid_minor_units: 40 },
        },
        {
          ...confirmation,
          id: 'remainder',
          sequence: 2,
          asOf: '2026-01-01T00:45:00Z',
          basedOn: ['payment#request', 'partial'],
          values: { id: 'receipt-remainder', paid_minor_units: 160 },
        },
        { ...handoff, sequence: 3, basedOn: ['remainder'] },
      ],
    };
    model.stories.push(branch);
    return {
      model,
      payment,
      handoff,
      financeRef,
      financeRule,
      confirmationRef: confirmation.workObjectRef,
      requestRef: request.workObjectRef,
    };
  }
  confirmation.values.paid_minor_units = 40;
  if (mode === 'independent')
    payment.steps.push({
      ...confirmation,
      id: 'second',
      sequence: 4,
      values: { ...confirmation.values, id: 'receipt-two' },
    });
  for (const [id, fact] of [
    ['left', 'confirm'],
    ['right', mode === 'independent' ? 'second' : 'confirm'],
  ] as const) {
    model.stories.push({
      ...payment,
      id,
      title: id,
      prerequisites: [{ storyId: payment.id, stepId: fact }],
      steps: [
        {
          ...confirmation,
          id: 'forward',
          sequence: 1,
          activity: '转交',
          workObjectRef: forwardRef,
          basedOn: [`payment#${fact}`],
          values: {},
        },
      ],
    });
  }
  handoff.basedOn = ['left#forward', 'right#forward'];
  model.stories.push(
    {
      ...payment,
      id: 'finance',
      title: '财务交接',
      prerequisites: [{ storyId: 'left' }, { storyId: 'right' }],
      steps: [
        handoff,
        {
          ...confirmation,
          id: 'return',
          sequence: 2,
          workObjectRef: forwardRef,
          asOf: handoff.asOf,
          basedOn: ['handoff'],
          values: {},
        },
      ],
    },
    {
      ...payment,
      id: 'caller',
      title: '核算全程',
      primaryContextRef: callerContext,
      steps: [
        {
          ...handoff,
          id: 'finance-slot',
          workObjectRef: slotRef,
          basedOn: [],
          values: {},
        },
      ],
    },
  );
  model.journeys.push({
    type: 'journey',
    id: 'accounting',
    title: '核算全程',
    rootStoryId: 'caller',
    prerequisiteBindings: [],
    roleBindings: [
      {
        alias: 'accounting-call',
        slotStepRef: 'finance-slot',
        inputBindings: {},
        providerStoryId: 'finance',
        returnStepId: 'return',
      },
    ],
  });
  return {
    model,
    payment,
    handoff,
    financeRef,
    financeRule,
    confirmationRef: confirmation.workObjectRef,
    requestRef: request.workObjectRef,
  };
}

/** A contract whose quantity and assessment reference come from one pricing call. */
export function createCapabilityModel(): DomainModelDocument {
  const model = createProcurementModel();
  const contract = model.entities.find(
    (e) => e.kind === 'contract' && e.category === 'evidence',
  )!;
  if (contract.category !== 'evidence') throw new Error('Missing contract');
  const quantity = contract.attributes!.find((a) => a.name === 'quantity')!;
  const roleRef = '41d11a29-34bc-430a-a5e9-19f83bbe7e1c';
  const source = {
    kind: 'capability-output' as const,
    operation: 'assess',
    roleRef,
    output: 'units',
  };
  quantity.source = source;
  const reference: AttributeAST = {
    name: 'assessment',
    valueType: 'id',
    label: '核定编号',
    meaning: '定价核定的编号',
    required: true,
    source: { ...source, output: 'reference' },
  };
  contract.attributes!.push(reference);
  model.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'domain',
    id: roleRef,
    key: 'role.pricing',
    contextRef: contract.contextRef!,
    name: 'Pricing',
    label: '定价',
    capabilities: [
      {
        name: 'assess',
        label: '核定',
        description: '核定采购数量',
        inputs: [
          {
            name: 'signed_at',
            label: '签约时间',
            meaning: '合同签订时间',
            required: true,
            valueType: 'timestamp',
          },
        ],
        outputs: [
          {
            name: 'units',
            label: quantity.label,
            meaning: quantity.meaning,
            required: true,
            valueType: 'int',
          },
          {
            name: 'reference',
            label: reference.label,
            meaning: reference.meaning,
            required: true,
            valueType: 'id',
          },
        ],
        errors: [
          {
            code: 'PRICE_EXPIRED',
            label: '价格已过期',
            httpStatus: 409,
            retryable: false,
          },
          {
            code: 'UNSUPPORTED_QUANTITY',
            label: '该数量无法报价',
            httpStatus: 422,
            retryable: false,
          },
          {
            code: 'UNAVAILABLE',
            label: '暂时不可用',
            httpStatus: 503,
            retryable: true,
          },
        ],
        idempotency: 'idempotency-key',
      },
    ],
  });
  model.relationships.push({
    type: 'relationship',
    kind: 'references',
    id: 'relation.contract-pricing',
    sourceRef: contract.id,
    targetRef: roleRef,
    label: '合同定价',
  });
  return model;
}

export { sharedSigningChannelModel } from './contractContexts.js';

export { createCatalogModel, catalogIds } from './aggregateFixture.js';
