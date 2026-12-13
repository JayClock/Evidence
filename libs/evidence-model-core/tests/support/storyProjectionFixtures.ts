import {
  createEmptyDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';

import { computeStepHash } from '../../src/trace/storyResolver.js';
import type {
  FlowScenarioTrace,
  FlowStepTrace,
} from '../../src/trace/types.js';

export const stepFixture = (
  overrides: Partial<FlowStepTrace> = {},
): FlowStepTrace => {
  const facts = {
    sequence: 1,
    entityId: '186b3e07-8be8-5cea-ad93-f899c416d066',
    entityKind: 'fulfillment_request' as const,
    entityLabel: '付款申请单',
    contextRef: 'e4da4781-12ac-5618-ac4f-252f75a69e78',
    storyId: 'purchase',
    stepId: 'request',
    origin: 'local' as const,
    activity: '提交',
    targetActorRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    actorRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
    responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    asOf: '2026-04-01T10:00:00Z',
    basedOn: [],
    values: { amount: 100 },
    gaps: [],
    ...overrides,
  };
  return {
    ref: `${facts.storyId}#${facts.stepId}`,
    ...facts,
    stepHash: computeStepHash(facts),
  };
};

export const flowFixture = (
  steps: readonly FlowStepTrace[] = [stepFixture()],
): FlowScenarioTrace => ({
  flowId: 'purchase',
  primaryContextRef: 'e4da4781-12ac-5618-ac4f-252f75a69e78',
  kind: 'primary',
  flowTitle: '采购付款',
  involvedContextRefs: ['e4da4781-12ac-5618-ac4f-252f75a69e78'],
  involvedRoleRefs: [
    '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
  ],
  fixtures: [],
  steps,
  traceDigest: 'not-a-cache-key',
});

export const modelFixture = (): DomainModelDocument => ({
  ...createEmptyDomainModel({
    id: 'model.purchase',
    name: '采购',
    entryContextRefs: ['e4da4781-12ac-5618-ac4f-252f75a69e78'],
  }),
  entities: [
    {
      type: 'entity',
      id: 'e4da4781-12ac-5618-ac4f-252f75a69e78',
      key: 'context.purchase',
      category: 'context',
      kind: 'contract',
      name: 'Procurement Contract',
      label: '采购合同',
    },
    {
      type: 'entity',
      id: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      key: 'role.seller',
      category: 'role',
      kind: 'party',
      name: 'Supplier Sales Department',
      label: '供应商销售部',
      contextRef: 'e4da4781-12ac-5618-ac4f-252f75a69e78',
    },
    {
      type: 'entity',
      id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      key: 'role.buyer',
      category: 'role',
      kind: 'party',
      name: 'Buyer Finance Department',
      label: '买方财务部',
      contextRef: 'e4da4781-12ac-5618-ac4f-252f75a69e78',
    },
    {
      type: 'entity',
      id: '186b3e07-8be8-5cea-ad93-f899c416d066',
      key: 'request.payment',
      category: 'evidence',
      kind: 'fulfillment_request',
      name: 'Payment Request',
      label: '付款申请单',
      contextRef: 'e4da4781-12ac-5618-ac4f-252f75a69e78',
      attributes: [
        {
          name: 'amount',
          label: '金额',
          meaning: '应付金额',
          valueType: 'int',
          required: false,
          keyData: true,
        },
      ],
    },
  ],
});
