import { describe, expect, it, vi } from 'vitest';
import { ZodError } from 'zod';
import {
  ModelMutationError,
  createModelSession,
  prepareCommittedTransaction,
  type ExternalOperatorSource,
  type ModelPatchRequest,
  type ModelPatchResult,
  type OperatorCommand,
} from '@evidence/model-session';
import {
  createPaymentStory,
  createCatalogModel,
  createProcurementModel,
} from '@evidence/model-core/testing';
import {
  DomainModelValidationError,
  isContractEntity,
  isFulfillmentRequest,
  isFulfillmentConfirmation,
  type AttributeAST,
  type EntityAST,
  type Assumption,
  type DisputePlayback,
} from '@evidence/schema';
import {
  createModelTools,
  MCP_MODEL_OPERATOR_NAMES,
  type McpModelOperatorName,
} from './modelTools.js';

const story = createPaymentStory();
const [sign] = story.steps;
const missing = 'missing.object';
const missingEntity = '00000000-0000-5000-8000-000000000000';
const refund = {
  outcome: {
    kind: 'compensation_pair',
    request: {
      name: 'Refund Request',
      label: '退款请求',
      deadlineMeaning: '次日此时前退款',
    },
    confirmation: { name: 'Refund Receipt', label: '退款回执' },
  },
} as const;
const capabilityRoleRef = '07e396a4-d3ef-49f3-b625-a46a12ec5950';
const assessment = {
  name: 'assess',
  label: '核定',
  description: '核定数量',
  inputs: [],
  outputs: [
    {
      name: 'quantity',
      label: '数量',
      meaning: '核定数量',
      valueType: 'int' as const,
      required: true,
    },
  ],
  errors: [],
  idempotency: 'none' as const,
};
const journey = {
  type: 'journey' as const,
  id: 'payment-journey',
  title: '支付旅程',
  rootStoryId: 'signing',
  prerequisiteBindings: [],
  roleBindings: [],
};

const externalContext = '24beecf4-e24d-5406-ad02-f2ba6cfb70b4';
const externalContract = '4c77139a-e46b-4077-8ced-44a39899ab3e';
const externalA = '642206ac-676b-480c-aad1-047a74cae1e1';
const externalB = '908efc00-3889-47b3-8c44-b15d2b9a6a01';
const externalRequest = '55be199f-b3f2-5cb1-a3d2-8937cd0a379f';
const externalConfirmation = '45437ec2-ab14-5fbe-ae72-9e9a3c284e7d';
const pendingProof = '571f0949-717e-5d83-a24b-14ebd8328cee';
const channelRole = 'b32ded1e-20b4-4bb0-9ec6-4e7cb0f205a2';
const channelBuyer = 'a1c89f9d-f507-49a1-9d76-72f0d2a12250';
const channelId = '87f56209-88c5-4f12-a844-0a07487ec84c';
const channelTimes = [
  {
    name: 'started_at',
    timeRole: 'start',
    label: '开始',
    meaning: '开始业务协商',
  },
  {
    name: 'expired_at',
    timeRole: 'deadline',
    label: '截止',
    meaning: '本轮协商失效',
  },
] as const;
const model = () => {
  const document = createProcurementModel();
  const contract = document.entities.find(isContractEntity)!;
  const request = document.entities.find(isFulfillmentRequest)!;
  const confirmation = document.entities.find(isFulfillmentConfirmation)!;
  const party = (id: string, key: string, contextRef: string): EntityAST => ({
    type: 'entity',
    category: 'role',
    kind: 'party',
    id,
    key,
    contextRef,
    name: 'Party',
    label: '当事方',
  });
  const attributes = channelTimes.map(
    (field): AttributeAST => ({
      ...field,
      valueType: 'timestamp',
      required: true,
      keyData: true,
    }),
  );
  document.entities.push(
    {
      type: 'entity',
      id: capabilityRoleRef,
      key: 'role.assessor',
      category: 'role',
      kind: 'domain',
      name: 'Assessor',
      label: '核算角色',
      contextRef: contract.contextRef,
      capabilities: [assessment],
    },
    {
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id: externalContext,
      key: 'context.external',
      name: 'External Contract',
      label: '外部合同',
      rootRefs: [externalContract],
    },
    party(externalA, 'role.external-a', externalContext),
    party(externalB, 'role.external-b', externalContext),
    {
      ...contract,
      id: externalContract,
      key: 'agreement.external',
      contextRef: externalContext,
      roleRefs: [externalA, externalB],
      attributes: contract.attributes?.filter(({ timeRole }) => timeRole),
    },
    {
      type: 'entity',
      category: 'role',
      kind: 'context',
      id: '9ce2f0cb-5932-53e8-a16c-2e86f467edc5',
      key: 'role.external',
      name: 'External Provider',
      label: '外部提供方',
      contextRef: contract.contextRef,
    },
    {
      ...request,
      id: externalRequest,
      key: 'request.free',
      contextRef: externalContext,
      responsibleRoleRef: externalA,
      attributes: request.attributes?.filter(({ timeRole }) => timeRole),
    },
    {
      ...confirmation,
      id: externalConfirmation,
      key: 'confirmation.external',
      contextRef: externalContext,
      responsibleRoleRef: externalB,
      attributes: confirmation.attributes?.filter(({ timeRole }) => timeRole),
    },
    {
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      stage: 'fulfillment',
      id: pendingProof,
      key: 'evidence.unpaired',
      name: 'Collection Receipt',
      label: '另附收款凭证',
      contextRef: contract.contextRef,
      responsibleRoleRef: confirmation.responsibleRoleRef,
      attributes: [
        {
          name: 'created_at',
          timeRole: 'occurrence',
          label: '开立日期',
          meaning: '签发收款凭证的时间',
          valueType: 'timestamp',
          required: true,
          keyData: true,
        },
      ],
    },
    {
      type: 'entity',
      category: 'context',
      kind: 'pre_contract',
      id: channelId,
      key: 'context.channel',
      name: 'Sales Channel',
      label: '询价渠道',
    },
    party(channelRole, 'role.channel-seller', channelId),
    party(channelBuyer, 'role.channel-buyer', channelId),
    {
      type: 'entity',
      category: 'evidence',
      kind: 'rfp',
      id: '21028d3e-6700-5dec-a2eb-d50e7d7383d0',
      key: 'rfp.sale',
      name: 'Sales Request',
      label: '购货询价',
      contextRef: channelId,
      responsibleRoleRef: channelBuyer,
      attributes,
      subjectMatter: 'service',
    },
    {
      type: 'entity',
      category: 'evidence',
      kind: 'proposal',
      id: 'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
      key: 'proposal.sale',
      name: 'Sales Proposal',
      label: '购货报价',
      contextRef: channelId,
      responsibleRoleRef: channelRole,
      attributes,
      subjectMatter: 'service',
    },
  );
  for (const [id, sourceRef, targetRef] of [
    ['relation.external', confirmation.id, externalConfirmation],
    ['relation.external-pair', externalConfirmation, externalRequest],
    ['relation.external-basis', externalRequest, externalContract],
  ] as const)
    document.relationships.push({
      type: 'relationship',
      kind: 'references',
      id,
      sourceRef,
      targetRef,
      label: '引用',
    });
  document.journeys.push(journey);
  document.stories.push(story, {
    ...story,
    id: 'signing',
    title: '独立签约',
    steps: [
      sign,
      { ...sign, id: 'second-sign', sequence: 2, activity: '复查' },
    ],
  });
  return document;
};

type ParityCases = {
  [Name in McpModelOperatorName]: {
    valid: OperatorCommand<Name>['input'];
    invalid: OperatorCommand<Name>['input'];
  };
};

const recordedAssumption: Assumption = {
  type: 'assumption',
  id: 'assumption.payment',
  impact: 'high',
  status: 'ai_assumed',
  category: 'pricing_and_derivation',
  summary: '按实付记账',
  rationale: '结算依据尚待确认。',
  currentChoice: '按实付',
  alternatives: [
    { id: 'ordered', label: '按应付', businessEffect: '保留差额待核销。' },
  ],
  targetRefs: [{ storyId: 'signing', stepId: 'sign' }],
};
const dispute: DisputePlayback = {
  type: 'dispute_playback',
  id: 'dispute.signing',
  title: '签单时间争议',
  challengerRole: '采购买方',
  claim: '上午 10 点已经签署',
  evidenceChain: [
    {
      stepRef: { storyId: 'signing', stepId: 'sign' },
      evidenceLabel: '采购合同',
      proofField: 'asOf',
      proofValue: sign.asOf,
      explanation: '签署时点',
    },
  ],
  verdict: '以签单时间为准',
  status: 'pending_review',
};
const channelStory = {
  ...story,
  id: 'extra-channel',
  primaryContextRef: channelId,
  title: '先询价再签单',
  steps: [
    {
      ...sign,
      actorRef: channelBuyer,
      targetActorRef: channelRole,
      workObjectRef: '21028d3e-6700-5dec-a2eb-d50e7d7383d0',
      values: {},
    },
  ],
};

const baseRule = createProcurementModel().rules[0]!;
const freeEntity = '55be199f-b3f2-5cb1-a3d2-8937cd0a379f';
const attribute = {
  name: 'amount',
  label: '金额',
  meaning: '由申请方填写。',
  valueType: 'money',
  required: false,
} as const;
const evidenceStub = {
  stage: 'rfp',
  contextRef: channelId,
  responsibleRoleRef: channelBuyer,
  times: [...channelTimes],
  subjectMatter: 'service',
  key: 'rfp.new',
  name: 'New Request for Proposal',
  label: '新询价',
} satisfies NonNullable<
  OperatorCommand<'batch_add_evidence_stubs'>['input']['evidences']
>[number];
const breachFork = {
  id: 'payment-fork',
  title: '付款分支',
  primaryContextRef: story.primaryContextRef,
  forkedFrom: { storyId: story.id, stepId: 'request' },
  steps: [{ ...story.steps[2], basedOn: [`${story.id}#request`] }],
};
const standaloneContract = {
  contextKey: 'context.standalone',
  name: 'Standalone',
  label: '独立合同',
};
const safeReference = {
  kind: 'references',
  sourceRef: 'bf5e7bcd-5fd6-53e1-af74-aacade851f6a',
  targetRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
  label: '佐证',
} as const;
const cases = {
  grow_domain: {
    valid: {
      context: { key: 'domain.parity', label: '领域' },
      participants: [{ key: 'thing.parity', label: '对象', kind: 'thing' }],
    },
    invalid: {
      context: { key: 'domain.parity', label: '领域', rootRefs: [missing] },
      participants: [{ key: 'thing.parity', label: '对象', kind: 'thing' }],
    },
  },
  grow_contract: {
    valid: {
      contracts: [
        {
          key: 'context.parity',
          label: '合同',
          roles: [
            { key: 'role.parity-a', label: '甲方' },
            { key: 'role.parity-b', label: '乙方' },
          ],
          contractEvidence: { key: 'contract.parity', label: '合同' },
        },
      ],
    },
    invalid: {
      contracts: [
        {
          key: 'context.parity',
          label: '合同',
          roles: [
            { key: 'role.parity-a', label: '甲方' },
            { key: 'role.parity-b', label: '乙方' },
          ],
          contractEvidence: { key: 'contract.parity', label: '合同' },
          signedFromProposalRef: missing,
        },
      ],
    },
  },
  grow_fulfillment: {
    valid: {
      contractContextRef: story.primaryContextRef,
      boundaryRoles: [
        { key: 'role.parity', label: '外部系统', kind: 'third_party' },
      ],
    },
    invalid: {
      contractContextRef: missing,
      boundaryRoles: [
        { key: 'role.parity', label: '外部系统', kind: 'third_party' },
      ],
    },
  },
  upsert_entities: {
    valid: { entities: [{ ref: freeEntity, notes: 'Awaiting approval' }] },
    invalid: { entities: [{ ref: capabilityRoleRef, entryPlacement: null }] },
  },
  upsert_relationships: {
    valid: { relationships: [safeReference] },
    invalid: {
      relationships: [{ ...safeReference, targetRef: safeReference.sourceRef }],
    },
  },
  delete_relationships: {
    valid: { relationshipIds: ['relation.external'] },
    invalid: { relationshipIds: [missing] },
  },
  upsert_stories: {
    valid: {
      stories: [
        { kind: 'fulfillment', story: { ...story, id: 'parity-copy' } },
      ],
    },
    invalid: {
      stories: [
        {
          kind: 'fulfillment',
          story: { ...story, id: 'parity-copy', primaryContextRef: missing },
        },
      ],
    },
  },
  delete_stories: {
    valid: { storyIds: ['signing'], cascade: true },
    invalid: { storyIds: [missing] },
  },
  mutate_rules: {
    valid: {
      upsert: [
        { ruleId: model().rules[0]!.id, patch: { description: 'Rule parity' } },
      ],
    },
    invalid: {
      upsert: [{ ruleId: missing, patch: { description: 'Rule parity' } }],
    },
  },

  update_model_manifest: {
    valid: { name: 'Revised model', readme: 'Project notes' },
    invalid: { entryContextRefs: [freeEntity] },
  },
  update_entity: {
    valid: { entityId: freeEntity, patch: { notes: 'Awaiting approval' } },
    invalid: { entityId: capabilityRoleRef, patch: { entryPlacement: null } },
  },
  create_relationship: {
    valid: safeReference,
    invalid: { ...safeReference, targetRef: safeReference.sourceRef },
  },
  sign_contract: {
    valid: {
      proposalRef: 'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
      contractRef: sign.workObjectRef,
    },
    invalid: {
      proposalRef: '21028d3e-6700-5dec-a2eb-d50e7d7383d0',
      contractRef: sign.workObjectRef,
    },
  },
  set_relationship_flow: {
    valid: {
      relationshipId: 'relation.slip-references-request',
      flowKind: 'escalation',
      terminalRemedyKind: 'arbitration',
      notes: '移交仲裁',
    },
    invalid: {
      relationshipId: 'relation.slip-references-request',
      flowKind: 'primary',
      terminalRemedyKind: 'arbitration',
    },
  },
  set_context_roots: {
    valid: {
      contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
      rootRefs: [
        'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
        'b6bc06b8-5048-5f7f-ab34-71835b442704',
      ],
    },
    invalid: {
      contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
      rootRefs: [freeEntity],
    },
  },
  create_contract_context: {
    valid: standaloneContract,
    invalid: {
      ...standaloneContract,
      contractKey: standaloneContract.contextKey,
    },
  },
  promote_evidence_to_confirmation: {
    valid: {
      evidenceRef: pendingProof,
      requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
    },
    invalid: { evidenceRef: freeEntity, requestRef: externalRequest },
  },
  create_rule: {
    valid: { rule: { ...baseRule, id: 'rule.second' } },
    invalid: { rule: baseRule },
  },
  update_rule: {
    valid: { ruleId: baseRule.id, patch: { expression: 'true' } },
    invalid: { ruleId: baseRule.id, patch: { expression: 'missing > 1' } },
  },
  delete_rule: { valid: { ruleId: baseRule.id }, invalid: { ruleId: missing } },
  add_attribute: {
    valid: { entityId: freeEntity, attribute },
    invalid: { entityId: missingEntity, attribute },
  },
  update_attribute: {
    valid: {
      entityId: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      attributeName: 'quantity',
      patch: { label: '订购数量' },
    },
    invalid: {
      entityId: freeEntity,
      attributeName: 'missing',
      patch: { label: '数量' },
    },
  },
  remove_attribute: {
    valid: {
      entityId: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      attributeName: 'total_minor_units',
      cascade: true,
    },
    invalid: { entityId: freeEntity, attributeName: 'missing' },
  },
  create_entities: {
    valid: {
      entities: [
        {
          type: 'entity',
          category: 'participant',
          kind: 'party',
          key: 'party.new',
          contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
          name: 'New',
          label: '新经办方',
        },
      ],
    },
    invalid: {
      entities: [
        {
          type: 'entity',
          category: 'participant',
          kind: 'party',
          key: 'party.buyer-agent',
          contextRef: '2da449be-a588-5bae-a003-e992e75c00de',
          name: 'Buyer',
          label: '采购方',
        },
      ],
    },
  },
  rename_entity: {
    valid: {
      entityId: '186b3e07-8be8-5cea-ad93-f899c416d066',
      label: '  新付款请求  ',
      name: 'Charge',
      key: 'request.charge',
    },
    invalid: { entityId: missingEntity, label: '不存在' },
  },
  rename_relationship: {
    valid: { relationshipId: 'relation.external', label: '外部支持' },
    invalid: { relationshipId: missing, label: '不存在' },
  },
  delete_entities: {
    valid: {
      entityIds: [
        'b6bc06b8-5048-5f7f-ab34-71835b442704',
        '3c0e5263-42ec-5f9e-aeb0-40fcae87db65',
      ],
      cascade: true,
    },
    invalid: {
      entityIds: [
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        '3c0e5263-42ec-5f9e-aeb0-40fcae87db65',
      ],
      cascade: true,
    },
  },
  delete_relationship: {
    valid: { relationshipId: 'relation.external' },
    invalid: { relationshipId: missing },
  },
  update_relationship_cardinality: {
    valid: {
      relationshipId: 'relation.external',
      end: 'source',
      cardinality: { min: 0, max: 'many' },
    },
    invalid: {
      relationshipId: 'relation.buyer-agent-plays-buyer',
      end: 'target',
      cardinality: { min: 1, max: 1 },
    },
  },
  rebind_responsible_role: {
    valid: {
      evidenceRef: 'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
      responsibleRoleRef: channelBuyer,
    },
    invalid: {
      evidenceRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      responsibleRoleRef: '9ce2f0cb-5932-53e8-a16c-2e86f467edc5',
    },
  },
  expand_context_role: {
    valid: { contextRoleId: '9ce2f0cb-5932-53e8-a16c-2e86f467edc5' },
    invalid: { contextRoleId: '60db6e9d-fb72-5844-a565-ecfdfeabe61b' },
  },
  split_evidence_to_pair: {
    valid: {
      evidenceRef: '571f0949-717e-5d83-a24b-14ebd8328cee',
      request: {
        mode: 'create',
        key: 'request.new',
        name: 'New Request',
        label: '新请求',
        deadlineMeaning: '按合同期限完成',
      },
    },
    invalid: {
      evidenceRef: 'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
      request: { mode: 'reuse', ref: '55be199f-b3f2-5cb1-a3d2-8937cd0a379f' },
    },
  },
  link_channel_response: {
    valid: {
      responseRef: 'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
      predecessorRef: '21028d3e-6700-5dec-a2eb-d50e7d7383d0',
    },
    invalid: {
      responseRef: 'f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc',
      predecessorRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
    },
  },
  identify_subject_matter: {
    valid: {
      evidenceRefs: ['f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc'],
      subjectMatter: {
        mode: 'reuse',
        ref: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
      },
    },
    invalid: {
      evidenceRefs: ['f4e052b8-0f1c-5416-a2b8-73ae9ce5c8cc'],
      subjectMatter: {
        mode: 'reuse',
        ref: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      },
    },
  },
  bind_party_role: {
    valid: {
      contextRef: channelId,
      partyRole: {
        mode: 'create',
        key: 'role.outside',
        name: 'Outside Party',
        label: '外部当事人',
      },
    },
    invalid: {
      contextRef: channelId,
      partyRole: { mode: 'reuse', ref: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4' },
    },
  },
  define_role_capability: {
    valid: {
      roleRef: capabilityRoleRef,
      operation: { ...assessment, name: 'reassess' },
    },
    invalid: { roleRef: missingEntity, operation: assessment },
  },
  remove_role_capability: {
    valid: { roleRef: capabilityRoleRef, operation: 'assess' },
    invalid: { roleRef: capabilityRoleRef, operation: 'missing' },
  },
  bind_boundary_role: {
    valid: {
      evidenceRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      boundaryRoleRef: '9ce2f0cb-5932-53e8-a16c-2e86f467edc5',
    },
    invalid: {
      evidenceRef: '45437ec2-ab14-5fbe-ae72-9e9a3c284e7d',
      boundaryRoleRef: '9ce2f0cb-5932-53e8-a16c-2e86f467edc5',
    },
  },
  link_cross_context_evidence: {
    valid: {
      sourceRef: '45437ec2-ab14-5fbe-ae72-9e9a3c284e7d',
      targetRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    },
    invalid: {
      sourceRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      targetRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
    },
  },
  assign_fulfillment_context: {
    valid: {
      requestRef: '55be199f-b3f2-5cb1-a3d2-8937cd0a379f',
      contextRef: '24beecf4-e24d-5406-ad02-f2ba6cfb70b4',
    },
    invalid: {
      requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      contextRef: '24beecf4-e24d-5406-ad02-f2ba6cfb70b4',
    },
  },
  roleify_and_invert_dependency: {
    valid: {
      targetConfirmationRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      providerConfirmationRef: '45437ec2-ab14-5fbe-ae72-9e9a3c284e7d',
      socket: { mode: 'auto' },
    },
    invalid: {
      targetConfirmationRef: '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
      providerConfirmationRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      socket: { mode: 'auto' },
    },
  },
  bind_key_data_source: {
    valid: {
      evidenceRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      attribute: 'requested_minor_units',
      decision: { kind: 'expression', expression: 'procurement.quantity' },
    },
    invalid: {
      evidenceRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      attribute: 'requested_minor_units',
      decision: {
        kind: 'expression',
        expression: 'self.requested_minor_units',
      },
    },
  },
  record_breach_outcome: {
    valid: {
      requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      condition: '付款逾期',
      forkSource: {
        storyId: story.id,
        stepId: 'request',
        asOf: '2026-01-02T00:00:00Z',
        values: { expired_at: '2026-01-03T00:00:00Z' },
      },
      ...refund,
    },
    invalid: {
      requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      condition: '付款逾期',
      forkSource: { storyId: story.id, stepId: 'request' },
      ...refund,
    },
  },
  record_assumptions: {
    valid: { assumptions: [recordedAssumption] },
    invalid: {
      assumptions: [
        { ...recordedAssumption, targetRefs: [{ storyId: missing }] },
      ],
    },
  },
  resolve_assumptions: {
    valid: { resolutions: [{ action: 'confirm', id: recordedAssumption.id }] },
    invalid: { resolutions: [{ action: 'confirm', id: missing }] },
  },
  upsert_dispute_playbacks: {
    valid: { disputes: [dispute] },
    invalid: {
      disputes: [
        {
          ...dispute,
          evidenceChain: [
            {
              ...dispute.evidenceChain[0]!,
              stepRef: { storyId: missing, stepId: 'sign' },
            },
          ],
        },
      ],
    },
  },
  spawn_variation_story: {
    valid: {
      sourceStoryId: 'signing',
      variationKind: 'pre_contract',
      title: '签约前协商',
      description: '签订合同前先询价。',
      story: channelStory,
    },
    invalid: {
      sourceStoryId: missing,
      variationKind: 'pre_contract',
      title: '签约前协商',
      description: '签订合同前先询价。',
      story: channelStory,
    },
  },
  upsert_story_step: {
    valid: { storyId: story.id, step: { ...sign, activity: '复核签署' } },
    invalid: { storyId: story.id, step: { ...sign, actorRef: missingEntity } },
  },
  reorder_story_steps: {
    valid: { storyId: 'signing', stepIds: ['second-sign', 'sign'] },
    invalid: { storyId: 'signing', stepIds: ['sign', 'sign'] },
  },
  remove_story_step: {
    valid: { storyId: story.id, stepId: 'confirm' },
    invalid: { storyId: story.id, stepId: 'absent' },
  },
  replace_story: {
    valid: { story: { ...story, title: '正在付款' } },
    invalid: { story: { ...story, id: missing } },
  },
  delete_story: {
    valid: { storyId: story.id },
    invalid: { storyId: missing },
  },
  batch_add_evidence_stubs: {
    valid: { evidences: [evidenceStub] },
    invalid: { evidences: [{ ...evidenceStub, key: 'rfp.sale' }] },
  },
  create_story: {
    valid: {
      story: { ...story, id: 'new-signing', title: '再次签约', steps: [sign] },
    },
    invalid: { story },
  },
  upsert_read_story: {
    valid: {
      story: {
        id: 'read.sign',
        title: '查阅签约',
        origin: 'authored',
        type: 'read_story',
        primaryContextRef: story.primaryContextRef,
        prerequisites: [{ storyId: story.id }],
        steps: [
          {
            id: 'detail',
            sequence: 1,
            readKind: 'canonical_detail',
            actorRef: sign!.actorRef,
            targetEntityRef: sign!.workObjectRef,
            sourceStepRef: sign!.id,
          },
        ],
      },
    },
    invalid: {
      story: {
        id: 'read.sign',
        title: '查阅签约',
        origin: 'authored',
        type: 'read_story',
        primaryContextRef: story.primaryContextRef,
        prerequisites: [{ storyId: story.id }],
        steps: [
          {
            id: 'detail',
            sequence: 1,
            readKind: 'canonical_detail',
            actorRef: missingEntity,
            targetEntityRef: sign!.workObjectRef,
            sourceStepRef: sign!.id,
          },
        ],
      },
    },
  },
  upsert_domain_story: {
    valid: {
      story: { ...createCatalogModel().domainStories![0]!, title: '新标题' },
    },
    invalid: {
      story: {
        ...createCatalogModel().domainStories![0]!,
        contextRef: missingEntity,
      },
    },
  },
  delete_domain_story: {
    valid: { storyId: 'publish' },
    invalid: { storyId: 'unknown' },
  },
  upsert_journey: {
    valid: { journey: { ...journey, title: '调整旅程' } },
    invalid: { journey: { ...journey, rootStoryId: missing } },
  },
  delete_journey: {
    valid: { journeyId: journey.id },
    invalid: { journeyId: missing },
  },
  fork_story: {
    valid: breachFork,
    invalid: {
      ...breachFork,
      forkedFrom: { ...breachFork.forkedFrom, stepId: 'missing' },
    },
  },
} satisfies ParityCases;

const errorCodeOf = (error: unknown): string | undefined => {
  if (error instanceof ModelMutationError) return error.code;
  if (error instanceof DomainModelValidationError) return error.issues[0]?.code;
  if (error instanceof ZodError) return error.issues[0]?.code;
  throw error;
};

it('has valid and invalid cases for every model operator', () => {
  expect(Object.keys(cases).sort()).toEqual(
    MCP_MODEL_OPERATOR_NAMES.toSorted(),
  );
});

it('creates a breach fork and rejects obsolete story kinds through the modeling tool', async () => {
  const session = createModelSession({ document: model() });
  const tool = createModelTools({
    loadDocument: async () => session.getDocument(),
    commitOperator: async (request) => {
      const { transaction } = prepareCommittedTransaction(
        session.getDocument(),
        request,
        'mcp',
      );
      if (!transaction) throw new Error('Expected a story transaction');
      session.applyCommittedTransaction(transaction);
      return {
        success: true,
        appliedCommands: [transaction.operator],
        createdIds: transaction.createdIds,
        createdEntities: transaction.createdEntities,
      };
    },
  }).find(({ name }) => name === 'fork_story')!;
  const input = cases.fork_story.valid;
  await expect(tool.run({ ...input, kind: 'negative' })).rejects.toThrow(
    ZodError,
  );
  expect(await tool.run(input)).toMatchObject({
    value: { success: true, createdIds: [input.id] },
  });
  expect(session.getDocument().stories.at(-1)).toMatchObject({
    ...input,
    kind: 'breach_branch',
  });
});

it('auto roleification reuses the provider role on repeated calls', async () => {
  const session = createModelSession({ document: model() });
  const input = cases.roleify_and_invert_dependency.valid;
  const { transaction } = session.dispatch({
    operator: 'roleify_and_invert_dependency',
    input,
  });
  expect(transaction?.createdEntities).toEqual([
    { key: 'role.confirmation-external', id: expect.any(String) },
  ]);
  const after = session.getDocument();
  const commitOperator = vi.fn(
    async (request: ModelPatchRequest): Promise<ModelPatchResult> => {
      const committed = prepareCommittedTransaction(after, request, 'mcp');
      expect(committed.transaction).toBeNull();
      return {
        success: true,
        appliedCommands: [],
        createdIds: [],
        createdEntities: [],
      };
    },
  );
  const tools = createModelTools({
    loadDocument: async () => after,
    commitOperator,
  });
  const tool = tools.find(
    ({ name }) => name === 'roleify_and_invert_dependency',
  );
  if (!tool) throw new Error('Missing roleification tool');
  expect(await tool.run(input)).toMatchObject({ value: { createdIds: [] } });
  expect(commitOperator).toHaveBeenCalledOnce();
  expect(session.getDocument()).toBe(after);
});

describe.each(['agent', 'mcp'] satisfies ExternalOperatorSource[])(
  '%s and UI use the same operator contract',
  (source) => {
    it.each(Object.entries(cases))(
      '%s validates, commits and undoes the same document',
      async (operator, input) => {
        const base = operator.endsWith('_domain_story')
          ? createCatalogModel()
          : model();
        if (operator === 'resolve_assumptions')
          base.assumptions = [recordedAssumption];
        if (operator === 'assign_fulfillment_context') {
          base.relationships = base.relationships.filter(
            ({ id }) => id !== 'relation.external-basis',
          );
        }
        const ui = createModelSession({ document: base });
        const external = createModelSession({
          document: structuredClone(base),
        });
        const loadDocument = vi.fn(async () => external.getDocument());
        const commitOperator = vi.fn(
          (patch: ModelPatchRequest): Promise<ModelPatchResult> => {
            try {
              const { transaction } = prepareCommittedTransaction(
                external.getDocument(),
                patch,
                source,
              );
              if (!transaction)
                throw new Error('The valid case must change the model');
              external.applyCommittedTransaction(transaction);
              expect(transaction).toMatchObject({
                operator,
                source,
                rationale: uiTransaction?.rationale,
                affectedIds: uiTransaction?.affectedIds,
                createdIds: uiTransaction?.createdIds,
              });
              return Promise.resolve({
                success: true,
                appliedCommands: [transaction.operator],
                createdIds: transaction.createdIds,
                createdEntities: transaction.createdEntities,
              });
            } catch (error) {
              return Promise.resolve({
                success: false,
                error: String(error),
                code: errorCodeOf(error),
              });
            }
          },
        );
        const tool = createModelTools({ loadDocument, commitOperator }).find(
          ({ name }) => name === operator,
        );
        if (!tool) throw new Error(`Missing tool ${operator}`);

        const malformed = { unexpected: true };
        expect(() =>
          ui.dispatch({
            operator,
            input: malformed,
          } as unknown as OperatorCommand),
        ).toThrow(ZodError);
        await expect(tool.run(malformed)).rejects.toThrow(ZodError);
        expect(loadDocument).not.toHaveBeenCalled();

        const rejected = {
          operator,
          input: input.invalid,
        } as OperatorCommand;
        let code: string | undefined;
        try {
          ui.dispatch(rejected);
        } catch (error) {
          code = errorCodeOf(error);
        }
        expect(code).toBeDefined();
        // Domain guard failures are reported as structured tool errors.
        expect(await tool.run(rejected.input)).toMatchObject({
          isError: true,
          value: { code },
        });
        commitOperator.mockClear();
        expect(ui.canUndo()).toBe(false);
        expect(external.canUndo()).toBe(false);

        let sequence = 0;
        const uuid = vi
          .spyOn(globalThis.crypto, 'randomUUID')
          .mockImplementation(
            () =>
              `10000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`,
          );
        const { transaction: uiTransaction } = ui.dispatch({
          operator,
          input: input.valid,
        } as OperatorCommand);
        expect(uiTransaction).not.toBeNull();
        sequence = 0;
        const result = await tool
          .run(input.valid)
          .finally(() => uuid.mockRestore());
        expect(result).toMatchObject({
          value: { success: true },
        });
        expect(commitOperator).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({
            operator,
            baseline: base,
          }),
        );
        expect(JSON.stringify(ui.getDocument())).toBe(
          JSON.stringify(external.getDocument()),
        );
        expect(ui.undo()).toBe(true);
        expect(external.undo()).toBe(true);
        expect(ui.getDocument()).toEqual(base);
        expect(external.getDocument()).toEqual(base);
      },
    );
  },
);
