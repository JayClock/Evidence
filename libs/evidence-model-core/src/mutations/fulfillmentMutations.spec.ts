import { runMutation, type MutationRecipe } from '../testing/runMutation.js';
import { describe, expect, it } from 'vitest';

import {
  createFulfillmentPairMutator,
  type CreateFulfillmentPairInput,
} from './fulfillmentMutations.js';
import { ModelMutationError, createDomainGraph } from '../index.js';
import { createProcurementModel } from '../testing/modelFixture.js';

const base = () => createProcurementModel();

const expectCode = (work: () => unknown, code: string): void => {
  try {
    work();
  } catch (error) {
    expect(error).toBeInstanceOf(ModelMutationError);
    expect((error as ModelMutationError).code).toBe(code);
    return;
  }

  throw new Error(`expected mutation to fail with ${code}`);
};

const input = (
  overrides: Partial<CreateFulfillmentPairInput> = {},
): CreateFulfillmentPairInput => ({
  contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
  request: {
    key: 'request.delivery',
    name: 'Shipment Request',
    label: '发货请求',
    responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
    attributes: [
      {
        name: 'started_at',
        timeRole: 'start',
        label: '请求时间',
        meaning: '卖方提出发货请求的业务时间',
        valueType: 'timestamp',
        required: true,
        keyData: true,
      },
      {
        name: 'expired_at',
        timeRole: 'deadline',
        label: '截止时间',
        meaning: '卖方完成发货的截止时间',
        valueType: 'timestamp',
        required: true,
        keyData: true,
      },
    ],
  },
  confirmation: {
    key: 'confirmation.delivery',
    name: 'Delivery Confirmation',
    label: '收货确认',
    responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    attributes: [
      {
        name: 'confirmed_at',
        timeRole: 'occurrence',
        label: '确认时间',
        meaning: '买方形成收货确认的业务时间',
        valueType: 'timestamp',
        required: true,
        keyData: true,
      },
    ],
  },
  contractReferenceId: 'relation.delivery-request-references-contract',
  ...overrides,
});

describe('createFulfillmentPairMutator', () => {
  it('creates request, confirmation, references and completion rule', () => {
    const document = base();
    const snapshot = structuredClone(document);
    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        createFulfillmentPairMutator(draft, input()),
    );

    expect(document).toEqual(snapshot);
    expect(outcome.document.entities.map((entity) => entity.id)).toEqual(
      expect.arrayContaining([
        '56f272c4-3923-57fe-a3a8-63d6189daea8',
        'f47d193f-141d-5413-adf7-cf08099cc721',
      ]),
    );
    expect(
      outcome.document.relationships.map((relation) => relation.id),
    ).toEqual(
      expect.arrayContaining([
        'relation.request.delivery-confirmed-by',
        'relation.delivery-request-references-contract',
      ]),
    );
    expect(outcome.result.rule).toMatchObject({
      kind: 'completion',
      resultType: 'bool',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    });
    expect(outcome.result.rule.target).toBeUndefined();
    expect(outcome.result.reference).toMatchObject({
      sourceRef: 'f47d193f-141d-5413-adf7-cf08099cc721',
      targetRef: '56f272c4-3923-57fe-a3a8-63d6189daea8',
    });
    expect(outcome.result.contractReference).toMatchObject({
      sourceRef: '56f272c4-3923-57fe-a3a8-63d6189daea8',
      targetRef: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
    });
  });

  it('produces a pair the graph can derive', () => {
    const outcome = runMutation(
      base(),
      (draft: Parameters<MutationRecipe>[0]) =>
        createFulfillmentPairMutator(draft, input()),
    );
    const pair = createDomainGraph(outcome.document).fulfillmentPair(
      '56f272c4-3923-57fe-a3a8-63d6189daea8',
    );

    expect(pair?.confirmations.map((item) => item.id)).toEqual([
      'f47d193f-141d-5413-adf7-cf08099cc721',
    ]);
    expect(pair?.completionRules.map((rule) => rule.id)).toEqual([
      'rule.request.delivery-completed',
    ]);
  });

  it('undoes the whole pair in one step', () => {
    const document = base();
    const outcome = runMutation(
      document,
      (draft: Parameters<MutationRecipe>[0]) =>
        createFulfillmentPairMutator(draft, input()),
    );

    expect(outcome.undo()).toEqual(document);
  });

  it('requires a Contract Context', () => {
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          createFulfillmentPairMutator(
            draft,
            input({ contextRef: '2da449be-a588-5bae-a003-e992e75c00de' }),
          ),
        ),
      'context.notContract',
    );
  });

  it('requires responsible roles bound by the root Contract', () => {
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          createFulfillmentPairMutator(
            draft,
            input({
              request: {
                ...input().request,
                responsibleRoleRef: '8ead6d7f-c79a-5a54-ae0e-b14395796aeb',
              },
            }),
          ),
        ),
      'role.notBound',
    );
  });

  it('requires modeled business times', () => {
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          createFulfillmentPairMutator(
            draft,
            input({
              request: {
                ...input().request,
                attributes: input().request.attributes.slice(0, 1),
              },
            }),
          ),
        ),
      'attribute.time.missing',
    );
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          createFulfillmentPairMutator(
            draft,
            input({
              confirmation: { ...input().confirmation, attributes: [] },
            }),
          ),
        ),
      'attribute.time.missing',
    );
  });

  it('rejects identical request and confirmation ids', () => {
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          createFulfillmentPairMutator(
            draft,
            input({
              confirmation: {
                ...input().confirmation,
                key: input().request.key,
              },
            }),
          ),
        ),
      'id.duplicate',
    );
  });

  it('rejects a pair that collides with an existing id', () => {
    expectCode(
      () =>
        runMutation(base(), (draft: Parameters<MutationRecipe>[0]) =>
          createFulfillmentPairMutator(
            draft,
            input({
              request: {
                ...input().request,
                key: '186b3e07-8be8-5cea-ad93-f899c416d066',
              },
            }),
          ),
        ),
      'id.duplicate',
    );
  });

  it('honours explicit rule and reference ids', () => {
    const outcome = runMutation(
      base(),
      (draft: Parameters<MutationRecipe>[0]) =>
        createFulfillmentPairMutator(
          draft,
          input({
            referenceId: 'relation.custom-reference',
            ruleId: 'rule.custom-completion',
            completionExpression: 'confirmations.size() > 0',
          }),
        ),
    );

    expect(outcome.result.reference.id).toBe('relation.custom-reference');
    expect(outcome.result.rule.id).toBe('rule.custom-completion');
    expect(outcome.result.rule.expression).toBe('confirmations.size() > 0');
  });
});
