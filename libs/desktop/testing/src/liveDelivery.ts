import type {
  DeliveryReviewRoute,
  DeliveryStoryStepBinding,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import type { DeliveryPreview } from '@evidence-poc/desktop-contracts/projects';

export const liveDeliveryPreview = (
  revision = 1,
  preview?: DeliveryPreview,
): LiveDeliveryPreview => ({
  revision,
  modelDigest: 'sha256:current',
  baseModelDigest: 'sha256:base',
  preview: preview ?? {
    modelId: 'test',
    modelName: '测试',
    modelVersion: '1.0',
    services: [],
    links: [],
    limitations: [],
  },
  openapi: {
    openapi: '3.1.0',
    info: {
      title: '测试',
      version: '6.0.0',
      description: '由履约模型直接投影的契约。',
    },
    'x-evidence-model': 'test',
    'x-evidence-model-version': '1.0',
    paths: {},
    components: { schemas: {}, examples: {} },
    'x-evidence-services': [],
  },
  diff: {
    baseModelDigest: 'sha256:base',
    targetModelDigest: 'sha256:current',
    hasBreakingChanges: false,
    changes: [],
    details: {},
    changelog: '# API changes',
  },
  changeLog: '# API changes',
  apiSummary: {
    totalRoutes: 0,
    coverageRatio: 1,
    uncoveredEntities: [],
    breakingChangeCount: 0,
    hasBaseline: true,
    modelDigest: 'sha256:current',
  },
  issues: [],
  domainContexts: [],
  contractFlows: [],
  storyFlows: [],
  reviewRoutes: [],
  hypermedia: [],
});

export function reviewRoute(
  id: string,
  purpose: DeliveryReviewRoute['purpose'],
  overrides: Partial<DeliveryReviewRoute> = {},
): DeliveryReviewRoute {
  return {
    id,
    operationId: id,
    purpose,
    entityRef: id,
    entityLabel: id,
    summary: id,
    method: purpose === 'read' ? 'GET' : 'POST',
    path: `/${id}`,
    itemPath: `/${id}`,
    contextRef: 'context.trade',
    serviceId: 'service.trade',
    contractRef: 'agreement',
    requestRef: null,
    confirmationRef: null,
    exposure: 'external',
    allowedPartyRoleRefs: ['role.buyer'],
    shape: 'singleton',
    responseShape: 'item',
    parameterEntityRefs: {},
    fields: [],
    derived: [],
    stamped: [],
    outputFields: [],
    responses: [],
    examples: [],
    rules: [],
    ...overrides,
  };
}

/** Deliberately out of display order; a remedy can itself lead to a legal hand-off. */
export function flowReviewPreview(): LiveDeliveryPreview {
  const preview = liveDeliveryPreview();
  const step = (
    storyId: string,
    stepId: string,
    sequence: number,
    routeId: string | null,
    role: DeliveryStoryStepBinding['role'],
    expectedStatus = 201,
  ): DeliveryStoryStepBinding => ({
    storyId,
    stepId,
    ref: `${storyId}#${stepId}`,
    sequence,
    routeId,
    role,
    actorRef: 'role.buyer',
    actorLabel: '采购方',
    activity: '提交',
    workObjectRef: routeId ?? 'draft',
    workObjectLabel: routeId ?? '待建模凭证',
    expectedStatus,
    inherited: role === 'shared',
  });
  const sign = step('purchase', 'sign', 1, 'agreement', 'primary');
  const ship = step('purchase', 'ship', 2, 'ship', 'primary');
  const prefix = [sign, ship].map((s) => ({
    ...s,
    role: 'shared' as const,
    inherited: true,
  }));
  const refund = reviewRoute('refund', 'compensate', {
    summary: '发起退款',
    entityLabel: '退款请求',
    requestRef: 'refund',
    breachBranch: {
      kind: 'breach_compensation',
      relationshipRef: 'late',
      breachedRequestRef: 'ship',
      condition: '逾期未发货',
    },
    allowedCallbackRoleRefs: ['role.bank'],
    fields: [
      {
        name: 'days',
        label: '逾期天数',
        meaning: '逾期天数',
        valueType: 'int',
        required: true,
        reason: 'caller',
      },
    ],
    derived: [
      {
        name: 'amount',
        label: '金额',
        meaning: '应退款额',
        valueType: 'decimal',
        required: true,
        reason: 'derived',
        ruleRef: 'rule.amount',
        ruleExpression: 'days * 10',
      },
    ],
    stamped: [
      {
        name: 'started_at',
        label: '发起时间',
        meaning: '受理时刻',
        valueType: 'timestamp',
        required: true,
        reason: 'service-time',
      },
    ],
    responses: [
      { status: 202, description: '异步受理' },
      { status: 409, description: '状态冲突' },
    ],
    examples: [
      ...[1, 3].map((days) => ({
        label: `late#${days}`,
        storyId: 'late',
        storyKind: 'breach_branch' as const,
        stepId: String(days),
        expectedStatus: 202,
        value: { days, amount: days * 10 },
        requestBody: { days },
        responseBody: {
          days,
          amount: days * 10,
          _links: { self: { href: '/refund' } },
        },
      })),
      {
        label: 'denied#1',
        storyId: 'denied',
        storyKind: 'negative',
        stepId: '1',
        expectedStatus: 409,
        value: {},
        requestBody: { days: 0 },
        responseBody: { error: 'REFUND_CLOSED' },
      },
    ],
  });
  const escalation = reviewRoute('dispute', 'escalate', {
    summary: '登记仲裁移交',
    breachBranch: {
      kind: 'escalation',
      remedyKind: 'arbitration',
      relationshipRef: 'unpaid',
      breachedRequestRef: 'refund',
      condition: '退款仍未到账',
    },
  });
  return {
    ...preview,
    storyFlows: [
      {
        storyId: 'purchase',
        title: '采购履约',
        kind: 'primary',
        steps: [sign, ship],
      },
      {
        storyId: 'late',
        title: '逾期退款',
        kind: 'breach_branch',
        forkedFrom: { storyId: 'purchase', stepId: 'ship' },
        forkSequence: 2,
        steps: [
          ...prefix,
          step('late', '1', 3, 'refund', 'breach', 202),
          step('late', '3', 4, 'refund', 'breach', 202),
        ],
      },
      {
        storyId: 'denied',
        title: '退款时效已过',
        kind: 'negative',
        forkedFrom: { storyId: 'late', stepId: '1' },
        forkSequence: 3,
        steps: [
          ...prefix,
          step('late', '1', 3, 'refund', 'shared', 202),
          step('denied', '1', 4, 'refund', 'negative', 409),
          {
            ...step('denied', 'draft', 5, null, 'primary'),
            bindingError: 'requires exactly one modeled POST route',
          },
        ],
      },
    ],
    contractFlows: [
      {
        contextId: 'context.trade',
        contractRef: 'agreement',
        label: '采购合同',
        isEntry: true,
        preContractContextIds: ['context.sourcing'],
        dependsOnContextIds: [],
      },
    ],
    reviewRoutes: [
      escalation,
      reviewRoute('receipt', 'confirm', {
        requestRef: 'ship',
        summary: '确认发货',
      }),
      reviewRoute('product', 'read', { entityLabel: '商品台账' }),
      reviewRoute('read-ship', 'read', {
        entityRef: 'ship',
        path: '/ship',
        summary: '查询发货',
        outputFields: refund.fields,
      }),
      refund,
      reviewRoute('agreement', 'sign'),
      reviewRoute('quote', 'propose', {
        contextRef: 'context.sourcing',
        contractRef: null,
      }),
      reviewRoute('refund-result', 'confirm', {
        requestRef: 'refund',
        summary: '登记退款结果',
      }),
      reviewRoute('ship', 'request', {
        requestRef: 'ship',
        summary: '发起发货',
      }),
      reviewRoute('rfp', 'open', {
        contextRef: 'context.sourcing',
        contractRef: null,
      }),
      reviewRoute('pay', 'request', { requestRef: 'pay', summary: '发起付款' }),
    ],
    hypermedia: [
      {
        fromRouteId: 'refund',
        toRouteId: 'refund-result',
        rel: 'next:refund-result',
        method: 'POST',
        href: '/refund-result',
      },
      {
        fromRouteId: 'read-ship',
        toRouteId: 'refund',
        rel: 'breach:compensate:late',
        method: 'POST',
        href: '/refund',
        breachBranch: refund.breachBranch!,
      },
    ],
    diff: {
      ...preview.diff!,
      hasBreakingChanges: true,
      changes: [
        {
          id: 'request-property-removed',
          level: 3,
          path: '/refund',
          operation: 'POST',
          text: '移除输入字段 amount',
        },
      ],
    },
    issues: [
      {
        issueId: 'issue.refund',
        source: 'audit_api',
        code: 'API_INVALID',
        severity: 'block',
        targetNodeId: 'refund',
        message: '缺少退款凭证',
        suggestion: '补充退款凭证',
      },
    ],
  };
}

export function multiContractReviewPreview(): LiveDeliveryPreview {
  const trade = flowReviewPreview();
  const bank = {
    contextId: 'context.bank',
    contractRef: 'a-bank',
    label: '支付服务合同',
    isEntry: false,
    preContractContextIds: [],
    dependsOnContextIds: [],
  };
  const owner = {
    contractRef: bank.contractRef,
    contextRef: bank.contextId,
    serviceId: 'service.bank',
  };
  return {
    ...trade,
    contractFlows: [
      { ...trade.contractFlows[0]!, dependsOnContextIds: [bank.contextId] },
      bank,
    ],
    reviewRoutes: [
      reviewRoute('a-bank', 'sign', { ...owner, summary: '签署支付协议' }),
      reviewRoute('bank-transfer', 'request', {
        ...owner,
        requestRef: 'bank-transfer',
        summary: '发起转账',
      }),
      ...trade.reviewRoutes,
    ],
    hypermedia: [
      ...trade.hypermedia,
      {
        fromRouteId: 'receipt',
        toRouteId: 'bank-transfer',
        rel: 'next:bank-transfer',
        method: 'POST',
        href: '/bank-transfer',
      },
    ],
  };
}
