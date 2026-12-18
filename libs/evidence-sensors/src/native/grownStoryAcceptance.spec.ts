import { resolve } from 'node:path';
import { projectAcceptanceTests } from '@evidence/acceptance';
import { buildDelivery, buildDeliveryRoutes } from '@evidence/api';
import { executeOperator } from '@evidence/model-session';
import { createEmptyDomainModel } from '@evidence/schema';
import { runNativeSensors } from './nativeSensors.js';

it('replays a gateway receipt on its confirmation without a standalone supporting step', async () => {
  const base = onboarding();
  const amount = {
    name: 'amount_yuan',
    label: '实付元',
    meaning: '网关返回的整数元',
    valueType: 'int' as const,
    required: true,
  };
  const { document: traced } = executeOperator(base, {
    operator: 'trace_evidence',
    input: {
      anchorEvidenceRef: 'activation-refund-confirmation',
      boundaryRoles: [
        {
          key: 'role.bank',
          label: '银行',
          kind: 'third_party',
          capabilities: [
            {
              name: 'read_payment',
              label: '查付款',
              description: '查询银行付款记录',
              inputs: [],
              outputs: [amount],
              errors: [],
            },
          ],
        },
      ],
      supportingEvidences: [
        {
          key: 'evidence.payment-record',
          label: '银行付款记录',
          attributes: [{ ...amount, keyData: true }],
          keyDataSources: {
            amount_yuan: {
              kind: 'direct',
              source: {
                kind: 'capability-output',
                roleRef: 'role.bank',
                operation: 'read_payment',
                output: 'amount_yuan',
              },
            },
          },
          targetCardinality: { min: 1, max: 1 },
        },
      ],
      attributes: [
        {
          ...amount,
          name: 'paid_yuan',
          keyData: true,
          source: {
            kind: 'reference',
            entityRef: 'evidence.payment-record',
            attribute: 'amount_yuan',
          },
        },
        {
          ...amount,
          name: 'paid_cents',
          keyData: true,
          label: '实付分',
          meaning: '银行实付折算分',
          derivedByRuleRef: 'rule.cents',
        },
      ],
      derivationRules: [
        {
          id: 'rule.cents',
          label: '元转分',
          description: '实付元转分',
          bindings: { receipt: { ref: 'activation-refund-confirmation' } },
          expression: 'receipt.paid_yuan * 100',
          resultType: 'int',
          target: { attribute: 'paid_cents' },
        },
      ],
    },
  });
  const check = async (document: typeof base) =>
    (await runNativeSensors({ modelRoot: resolve('model'), document })).report;
  expect((await check(traced)).blockCount).toBeGreaterThan(0);
  const { document } = executeOperator(traced, {
    operator: 'upsert_stories',
    input: {
      stories: [
        {
          kind: 'fulfillment',
          storyId: 'late-refund',
          steps: {
            upsert: [
              {
                id: 'refunded',
                values: { paid_yuan: 2 },
              },
            ],
          },
        },
      ],
    },
  });
  const delivery = buildDelivery(document, undefined, () => false);
  const projection = projectAcceptanceTests(
    document,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery },
  );
  expect(projection.storyReadiness.filter((s) => !s.fullyReady)).toEqual([]);
  const step = projection.flows
    .find((f) => f.id === 'late-refund')
    ?.steps.at(-1);
  expect(step?.inputs).toEqual({});
  expect(step?.assertions).toMatchObject({
    '$["paid_yuan"]': 2,
    '$["paid_cents"]': 200,
  });
  expect((await check(document)).blockCount).toBe(0);
});

function onboarding() {
  const { document: signed } = executeOperator(createEmptyDomainModel(), {
    operator: 'grow_contract',
    input: {
      domainParticipants: [
        { key: 'customer', kind: 'party', label: '企业客户' },
        { key: 'vendor', kind: 'party', label: '软件供应商' },
      ],
      preContract: {
        key: 'sales',
        label: '报价渠道',
        roles: [
          { key: 'salesperson', label: '销售方', playedBy: 'vendor' },
          { key: 'buyer', label: '报价接受方', playedBy: 'customer' },
        ],
        evidences: [
          {
            key: 'software-quote',
            label: '软件报价',
            kind: 'proposal',
            responsibleRoleRef: 'salesperson',
          },
        ],
      },
      contracts: [
        {
          key: 'subscription',
          label: '企业软件订阅',
          roles: [
            { key: 'subscriber', label: '订阅客户', playedBy: 'customer' },
            { key: 'provider', label: '软件服务方', playedBy: 'vendor' },
          ],
          contractEvidence: {
            key: 'subscription-agreement',
            label: '订阅合同',
          },
          signedFromProposalRef: 'software-quote',
        },
      ],
    },
  });
  const { document: fulfilled } = executeOperator(signed, {
    operator: 'grow_fulfillment',
    input: {
      contractContextRef: 'subscription',
      fulfillmentPairs: [
        {
          request: {
            key: 'initial-payment-review',
            label: '首款核对请求',
            responsibleRoleRef: 'subscriber',
            deadlineMeaning: '最迟核对到账的时间。',
          },
          result: {
            kind: 'confirmation',
            key: 'initial-payment-receipt',
            label: '首款到账确认',
            responsibleRoleRef: 'provider',
            keyDataSources: {
              confirmed_at: { kind: 'direct', source: { kind: 'fact' } },
            },
          },
        },
        {
          request: {
            key: 'workspace-activation-request',
            label: '企业空间开通请求',
            responsibleRoleRef: 'subscriber',
            deadlineMeaning: '确认到账后 72 小时内开通企业空间。',
            tracesTo: [{ targetRef: 'initial-payment-receipt' }],
            keyDataSources: {
              expired_at: {
                kind: 'derived',
                rule: {
                  id: 'activation-deadline',
                  label: '开通截止时间',
                  description: '从确认到账时起算 72 小时。',
                  bindings: { receipt: { ref: 'initial-payment-receipt' } },
                  expression: 'receipt.confirmed_at + duration("72h")',
                  resultType: 'timestamp',
                },
              },
            },
          },
          result: {
            kind: 'confirmation',
            key: 'workspace-activation-confirmation',
            label: '企业空间开通确认',
            responsibleRoleRef: 'provider',
          },
        },
      ],
      breachOutcomes: [
        {
          requestRef: 'workspace-activation-request',
          condition: '截止时仍未开通',
          breachRule: {
            id: 'activation-overdue',
            label: '开通逾期',
            description: '到期时仍未完成的开通请求视为违约。',
            expression: 'true',
            bindings: {},
            trigger: {
              event: 'on_deadline',
              subjectRef: 'workspace-activation-request',
            },
          },
          outcome: {
            kind: 'remedy_pair',
            remedyRequest: {
              key: 'activation-refund-request',
              label: '逾期开通退款请求',
              deadlineMeaning: '最迟退回首款的时间。',
            },
            remedyConfirmation: {
              key: 'activation-refund-confirmation',
              label: '退款到账确认',
              responsibleRoleRef: 'provider',
            },
          },
        },
      ],
    },
  });
  const { document: traced } = executeOperator(fulfilled, {
    operator: 'trace_evidence',
    input: {
      anchorEvidenceRef: 'initial-payment-review',
      supportingEvidences: [
        {
          key: 'transfer-screenshot',
          label: '转账截图',
          responsibleRoleRef: 'subscriber',
        },
      ],
    },
  });
  const day = (date: number) => `2026-05-${10 + date}T10:00:00Z`;
  const step = (
    sequence: number,
    id: string,
    actorRef: string,
    workObjectRef: string,
    date: number,
    basedOn: string[],
    deadline?: number,
  ) => ({
    sequence,
    id,
    activity: '记录',
    actorRef,
    workObjectRef,
    asOf: day(date),
    basedOn,
    values: deadline === undefined ? {} : { expired_at: day(deadline) },
  });
  const { document } = executeOperator(traced, {
    operator: 'upsert_stories',
    input: {
      stories: [
        {
          kind: 'fulfillment',
          story: {
            type: 'story',
            id: 'quote',
            title: '销售报价',
            kind: 'primary',
            primaryContextRef: 'sales',
            steps: [
              step(1, 'issued', 'salesperson', 'software-quote', 1, [], 4),
            ],
          },
        },
        {
          kind: 'fulfillment',
          story: {
            type: 'story',
            id: 'onboarding',
            title: '签约、支付首款与开通',
            kind: 'primary',
            primaryContextRef: 'subscription',
            prerequisites: [{ storyId: 'quote', stepId: 'issued' }],
            steps: [
              step(1, 'signed', 'buyer', 'subscription-agreement', 2, [
                'quote#issued',
              ]),
              step(
                2,
                'review',
                'subscriber',
                'initial-payment-review',
                3,
                ['signed'],
                5,
              ),
              step(3, 'paid', 'provider', 'initial-payment-receipt', 4, [
                'review',
              ]),
              step(
                4,
                'activation',
                'subscriber',
                'workspace-activation-request',
                5,
                ['signed', 'paid'],
              ),
              step(
                5,
                'activated',
                'provider',
                'workspace-activation-confirmation',
                6,
                ['activation'],
              ),
            ],
          },
        },
        {
          kind: 'fulfillment',
          story: {
            type: 'story',
            id: 'late-refund',
            title: '开通逾期退款',
            kind: 'breach_branch',
            primaryContextRef: 'subscription',
            forkedFrom: {
              storyId: 'onboarding',
              stepId: 'activation',
              asOf: day(8),
              reason: '截至约定时点未开通。',
            },
            steps: [
              step(
                1,
                'requested',
                'subscriber',
                'activation-refund-request',
                8,
                ['onboarding#activation'],
                10,
              ),
              step(
                2,
                'refunded',
                'provider',
                'activation-refund-confirmation',
                9,
                ['requested'],
              ),
            ],
          },
        },
      ],
    },
  });
  return document;
}

it('compiles quote, subscription and late-activation refund stories from basedOn alone', async () => {
  const document = onboarding();
  for (const { steps } of document.stories) {
    expect(
      steps.every(({ pathParameters }) => pathParameters === undefined),
    ).toBe(true);
  }

  const evidenceKeys = new Set(
    document.entities
      .filter(({ category }) => category === 'evidence')
      .map(({ key }) => key),
  );
  const routes = buildDeliveryRoutes(document).filter(({ entityKey }) =>
    evidenceKeys.has(entityKey),
  );
  expect(new Set(routes.map(({ entityKey }) => entityKey))).toEqual(
    evidenceKeys,
  );
  for (const route of routes) {
    expect(route.serviceIds, route.id).toEqual([
      expect.objectContaining({ name: 'id', reason: 'service-id' }),
    ]);
    expect(route.outputFields, route.id).toContainEqual(
      expect.objectContaining({ name: 'id' }),
    );
    expect(
      route.fields.map(({ name }) => name),
      route.id,
    ).not.toContain('id');
  }

  const delivery = buildDelivery(document, undefined, () => false);
  const { schemas } = delivery.openapi.components;
  // Check the published item schemas for the evidence exercised by the stories.
  const exercised = new Set(
    document.stories.flatMap(({ steps }) =>
      steps.map(({ workObjectRef }) => workObjectRef),
    ),
  );
  for (const { id, key } of document.entities) {
    if (!exercised.has(id)) continue;
    expect(schemas[key], key).toMatchObject({
      properties: { id: { type: 'string', readOnly: true } },
      required: expect.arrayContaining(['id']),
    });
  }

  const projection = projectAcceptanceTests(
    document,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery },
  );
  expect(projection.storyReadiness).toHaveLength(3);
  expect(
    projection.storyReadiness.filter(({ fullyReady }) => !fullyReady),
  ).toEqual([]);
  for (const [flowId, producerRef, consumerRef, parameter] of [
    ['onboarding', 'quote#issued', 'onboarding#signed', 'softwareQuoteId'],
    ['onboarding', 'onboarding#signed', 'onboarding#review', 'contractId'],
    [
      'onboarding',
      'onboarding#review',
      'onboarding#paid',
      'initialPaymentReviewId',
    ],
    [
      'onboarding',
      'onboarding#activation',
      'onboarding#activated',
      'workspaceActivationRequestId',
    ],
    [
      'late-refund',
      'onboarding#activation',
      'late-refund#requested',
      'workspaceActivationRequestId',
    ],
    [
      'late-refund',
      'late-refund#requested',
      'late-refund#refunded',
      'activationRefundRequestId',
    ],
  ] as const) {
    const flow = projection.flows.find(({ id }) => id === flowId);
    const producer = flow?.steps.find(({ ref }) => ref === producerRef);
    const consumer = flow?.steps.find(({ ref }) => ref === consumerRef);
    const capture = consumer?.parameters[parameter];
    expect(capture, `${consumerRef}: ${parameter}`).toBeDefined();
    expect(producer?.generatedId, producerRef).toBeDefined();
    expect(producer?.captures[capture!], producerRef).toBe('$.id');
  }

  const { report } = await runNativeSensors({
    modelRoot: resolve('model'),
    document,
  });
  expect(report.issues.filter(({ severity }) => severity === 'block')).toEqual(
    [],
  );
});
