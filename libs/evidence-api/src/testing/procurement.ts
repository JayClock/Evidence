import {
  createEmptyDomainModel,
  type AttributeAST,
  type DomainModelDocument,
  type EntityAST,
  type RelationshipAST,
} from '@evidence/schema';

const identity = (key: string) => ({ id: fixtureIds[key]!, key });
const fixtureIds: Record<string, string> = {
  'role.buyer': '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
  'role.seller': '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
  'role.inquirer': '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
  'role.quoter': '7e73a427-cd5d-5a78-a3de-b2b6ca276977',
  'role.payer': '805f695c-fcc5-508c-aff5-b8e2386dc46a',
  'role.provider': 'c6ae2ccd-a2e5-5341-af93-fbe1e4d272c6',
  'party.buyer': '6d883862-990a-5d25-a119-dd0e9f740605',
  'party.seller': '237b31e4-6264-5f7a-a01d-620ede3a6956',
  'request.payment': '186b3e07-8be8-5cea-ad93-f899c416d066',
  'request.invoicing': 'd6fd763e-0886-5d2c-ab48-df33ec2c70bc',
  'request.delivery': '56f272c4-3923-57fe-a3a8-63d6189daea8',
  'request.processing': 'ed1199bb-9d5c-5e58-a186-84737014abc5',
  'confirmation.payment': '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
  'confirmation.invoicing': '5b71b7ef-e457-5069-ac78-91e18fe8a4ff',
  'confirmation.delivery': 'f47d193f-141d-5413-adf7-cf08099cc721',
  'confirmation.processing': 'fa6ea9e9-8698-539d-a3c9-1a66c355a3f3',
  'context.procurement': 'e0d0675e-06b3-5915-af89-0107287723fe',
  'context.organization': '13159cc4-5969-5db8-a2db-548dc0d59630',
  'context.sourcing': 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
  'contract.agreement': '99473381-f84a-57cd-a9e8-8d41c8866698',
  'rfp.inquiry': '453022f2-8c60-5ac9-aec0-e31038c1d46d',
  'proposal.quotation': '0d26abae-2c9c-5122-a989-fc0c6f98f345',
  'context.gateway': 'f0d73432-0237-5bba-aa6f-addf51374c87',
  'contract.processing': '23a5c81c-6ae7-5832-a638-1219f271fbd6',
  'role.payment-proof': 'bc3872e8-2438-5923-a566-88f5bc9a3c3e',
};
const fixtureKeys = new Map(
  Object.entries(fixtureIds).map(([key, id]) => [id, key]),
);

const attribute = (
  name: string,
  valueType: AttributeAST['valueType'] = 'string',
  required = true,
): AttributeAST => ({ name, label: name, meaning: name, valueType, required });
const time = (
  timeRole: import('@evidence/schema').TimeRole,
  name: string,
): AttributeAST => ({
  ...attribute(name, 'timestamp'),
  keyData: true,
  timeRole,
});

const reference = (
  sourceRef: string,
  targetRef: string,
  kind: RelationshipAST['kind'] = 'references',
): RelationshipAST => ({
  type: 'relationship',
  id: `relation.${fixtureKeys.get(sourceRef)}-${fixtureKeys.get(targetRef)}`,
  kind,
  sourceRef,
  targetRef,
  label: kind,
  ...(kind !== 'plays_role' && {
    sourceCardinality: { min: 1, max: 1 },
    targetCardinality: { min: 1, max: 1 },
  }),
});

/** Synthetic, in-memory model inputs; no parallel API contract is maintained. */
export const createProcurementBaseModel = (): DomainModelDocument => {
  const document = createEmptyDomainModel({
    id: 'procurement-evolution',
    name: 'Procurement evolution',
    entryContextRefs: [
      'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
      'e0d0675e-06b3-5915-af89-0107287723fe',
    ],
  });
  document.entities = [
    {
      type: 'entity',
      id: 'e0d0675e-06b3-5915-af89-0107287723fe',
      key: 'context.procurement',
      category: 'context',
      kind: 'contract',
      name: 'Procurement',
      label: '采购',
      rootRefs: ['99473381-f84a-57cd-a9e8-8d41c8866698'],
    },
    {
      type: 'entity',
      id: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
      key: 'context.sourcing',
      category: 'context',
      kind: 'pre_contract',
      name: 'Sourcing',
      label: '询报价',
      rootRefs: ['453022f2-8c60-5ac9-aec0-e31038c1d46d'],
    },
    {
      type: 'entity',
      ...identity('context.organization'),
      category: 'context',
      kind: 'domain',
      name: 'Trading Organizations',
      label: '交易主体',
      rootRefs: [fixtureIds['party.buyer']!, fixtureIds['party.seller']!],
    },
    ...[
      ['buyer', '买方', 'inquirer', '询价方'],
      ['seller', '卖方', 'quoter', '报价方'],
    ].flatMap<EntityAST>(([role, label, channelRole, channelLabel]) => [
      {
        type: 'entity',
        ...identity(`role.${role}`),
        category: 'role',
        kind: 'party',
        name: role,
        label,
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      },
      {
        type: 'entity',
        ...identity(`role.${channelRole}`),
        category: 'role',
        kind: 'party',
        name: channelRole,
        label: channelLabel,
        contextRef: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
      },
      {
        type: 'entity',
        ...identity(`party.${role}`),
        category: 'participant',
        kind: 'party',
        contextRef: fixtureIds['context.organization']!,
        attributes: [attribute('id', 'id')],
        name: role,
        label,
      },
    ]),
    {
      type: 'entity',
      id: '99473381-f84a-57cd-a9e8-8d41c8866698',
      key: 'contract.agreement',
      category: 'evidence',
      kind: 'contract',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      name: 'Agreement',
      label: '采购协议',
      roleRefs: [
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      ],
      attributes: [attribute('id', 'id'), time('occurrence', 'signed_at')],
    },
    {
      type: 'entity',
      id: '453022f2-8c60-5ac9-aec0-e31038c1d46d',
      key: 'rfp.inquiry',
      category: 'evidence',
      kind: 'rfp',
      subjectMatter: 'service',
      contextRef: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
      name: 'Inquiry',
      label: '询价单',
      responsibleRoleRef: '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
      attributes: [
        attribute('id', 'id'),
        time('start', 'started_at'),
        time('deadline', 'expired_at'),
      ],
    },
    {
      type: 'entity',
      id: '0d26abae-2c9c-5122-a989-fc0c6f98f345',
      key: 'proposal.quotation',
      category: 'evidence',
      kind: 'proposal',
      contextRef: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
      name: 'Quotation',
      label: '报价单',
      responsibleRoleRef: '7e73a427-cd5d-5a78-a3de-b2b6ca276977',
      attributes: [
        attribute('id', 'id'),
        time('start', 'started_at'),
        time('deadline', 'expired_at'),
      ],
    },
  ];
  document.relationships = [
    reference(
      '6d883862-990a-5d25-a119-dd0e9f740605',
      '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      'plays_role',
    ),
    reference(
      '237b31e4-6264-5f7a-a01d-620ede3a6956',
      '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      'plays_role',
    ),
    reference(
      '6d883862-990a-5d25-a119-dd0e9f740605',
      '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
      'plays_role',
    ),
    reference(
      '237b31e4-6264-5f7a-a01d-620ede3a6956',
      '7e73a427-cd5d-5a78-a3de-b2b6ca276977',
      'plays_role',
    ),
    reference(
      '0d26abae-2c9c-5122-a989-fc0c6f98f345',
      '453022f2-8c60-5ac9-aec0-e31038c1d46d',
    ),
    reference(
      '0d26abae-2c9c-5122-a989-fc0c6f98f345',
      '99473381-f84a-57cd-a9e8-8d41c8866698',
      'signs',
    ),
  ];
  return document;
};

const appendPair = (
  document: DomainModelDocument,
  name: string,
  label: string,
  contextRef = 'e0d0675e-06b3-5915-af89-0107287723fe',
  contractRef = '99473381-f84a-57cd-a9e8-8d41c8866698',
  requester = '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
  confirmer = '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
): void => {
  document.entities.push(
    {
      type: 'entity',
      ...identity(`request.${name}`),
      category: 'evidence',
      kind: 'fulfillment_request',
      contextRef,
      name: `${name} request`,
      label: `${label}申请`,
      responsibleRoleRef: requester,
      attributes: [
        attribute('id', 'id'),
        time('start', 'started_at'),
        time('deadline', 'expired_at'),
      ],
    },
    {
      type: 'entity',
      ...identity(`confirmation.${name}`),
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      contextRef,
      name: `${name} confirmation`,
      label: `${label}确认`,
      responsibleRoleRef: confirmer,
      attributes: [attribute('id', 'id'), time('occurrence', 'confirmed_at')],
    },
  );
  document.relationships.push(
    reference(identity(`request.${name}`).id, contractRef),
    reference(
      identity(`confirmation.${name}`).id,
      identity(`request.${name}`).id,
    ),
  );
};

export const addPaymentFulfillment = (
  base: DomainModelDocument,
): DomainModelDocument => {
  const document = structuredClone(base);
  appendPair(
    document,
    'payment',
    '货款支付',
    undefined,
    undefined,
    '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
    '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
  );
  document.entities
    .find((entity) => entity.id === '186b3e07-8be8-5cea-ad93-f899c416d066')!
    .attributes!.push(
      attribute('quantity', 'int'),
      attribute('unit_price', 'decimal'),
    );
  document.entities
    .find((entity) => entity.id === '462c8452-5d3d-53b2-a9a6-e4450c3c83f1')!
    .attributes!.push(
      {
        ...attribute('total_amount', 'decimal'),
        derivedByRuleRef: 'rule.total-amount',
      },
      attribute('note', 'string', false),
    );
  document.rules.push({
    type: 'rule',
    id: 'rule.total-amount',
    kind: 'derivation',
    label: 'Total amount',
    description: 'Calculate the confirmed amount',
    contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    bindings: { request: { ref: '186b3e07-8be8-5cea-ad93-f899c416d066' } },
    expression: 'double(request.quantity) * request.unit_price',
    resultType: 'decimal',
    target: {
      entityRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      attribute: 'total_amount',
    },
  });
  return document;
};

export const addExternalPayment = (
  base: DomainModelDocument,
): DomainModelDocument => {
  const document = structuredClone(base);
  document.entities.push(
    {
      type: 'entity',
      id: 'f0d73432-0237-5bba-aa6f-addf51374c87',
      key: 'context.gateway',
      category: 'context',
      kind: 'contract',
      name: 'Payment gateway',
      label: '支付网关',
      rootRefs: ['23a5c81c-6ae7-5832-a638-1219f271fbd6'],
    },
    ...[
      ['payer', '付款方'],
      ['provider', '支付服务商'],
    ].map<EntityAST>(([role, label]) => ({
      type: 'entity',
      ...identity(`role.${role}`),
      category: 'role',
      kind: 'party',
      name: role,
      label,
      contextRef: 'f0d73432-0237-5bba-aa6f-addf51374c87',
    })),
    {
      type: 'entity',
      id: '23a5c81c-6ae7-5832-a638-1219f271fbd6',
      key: 'contract.processing',
      category: 'evidence',
      kind: 'contract',
      contextRef: 'f0d73432-0237-5bba-aa6f-addf51374c87',
      name: 'Processing agreement',
      label: '支付处理协议',
      roleRefs: [
        '805f695c-fcc5-508c-aff5-b8e2386dc46a',
        'c6ae2ccd-a2e5-5341-af93-fbe1e4d272c6',
      ],
      attributes: [attribute('id', 'id'), time('occurrence', 'signed_at')],
    },
    {
      type: 'entity',
      id: 'bc3872e8-2438-5923-a566-88f5bc9a3c3e',
      key: 'role.payment-proof',
      category: 'role',
      kind: 'evidence',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      name: 'Payment proof',
      label: '支付凭证',
      attributes: [attribute('proof_id', 'id')],
    },
  );
  appendPair(
    document,
    'processing',
    '支付处理',
    'f0d73432-0237-5bba-aa6f-addf51374c87',
    '23a5c81c-6ae7-5832-a638-1219f271fbd6',
    '805f695c-fcc5-508c-aff5-b8e2386dc46a',
    'c6ae2ccd-a2e5-5341-af93-fbe1e4d272c6',
  );
  document.entities
    .find((entity) => entity.id === 'fa6ea9e9-8698-539d-a3c9-1a66c355a3f3')!
    .attributes!.push(attribute('proof_id', 'id'));
  document.entities
    .find((entity) => entity.id === '462c8452-5d3d-53b2-a9a6-e4450c3c83f1')!
    .attributes!.push(attribute('proof_id', 'id'));
  document.relationships.push(
    reference(
      'fa6ea9e9-8698-539d-a3c9-1a66c355a3f3',
      'bc3872e8-2438-5923-a566-88f5bc9a3c3e',
      'plays_role',
    ),
    reference(
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      'bc3872e8-2438-5923-a566-88f5bc9a3c3e',
    ),
  );
  return document;
};

export const addFulfillmentBranches = (
  base: DomainModelDocument,
): DomainModelDocument => {
  const document = structuredClone(base);
  for (const [name, label] of [
    ['invoicing', '开票'],
    ['delivery', '交货'],
  ]) {
    appendPair(document, name, label);
    document.relationships.push(
      reference(
        identity(`request.${name}`).id,
        '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      ),
    );
  }
  return document;
};

export const introduceContractDrift = (
  base: DomainModelDocument,
): DomainModelDocument => {
  const document = structuredClone(base);
  document.rules = document.rules.filter(
    (rule) => rule.id !== 'rule.total-amount',
  );
  const confirmation = document.entities.find(
    (entity) => entity.id === '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
  )!;
  delete confirmation.attributes!.find(
    (field) => field.name === 'total_amount',
  )!.derivedByRuleRef;
  confirmation.attributes!.find((field) => field.name === 'note')!.required =
    true;
  // Remove the entire delivery pair so the drift remains a valid model.
  const removed = new Set([
    identity('request.delivery').id,
    identity('confirmation.delivery').id,
  ]);
  document.entities = document.entities.filter(({ id }) => !removed.has(id));
  document.relationships = document.relationships.filter(
    ({ sourceRef, targetRef }) =>
      !removed.has(sourceRef) && !removed.has(targetRef),
  );
  return document;
};

export const procurementEvolution = (): DomainModelDocument[] => {
  const base = createProcurementBaseModel();
  const payment = addPaymentFulfillment(base);
  const external = addExternalPayment(payment);
  const branches = addFulfillmentBranches(external);
  return [base, payment, external, branches, introduceContractDrift(branches)];
};
