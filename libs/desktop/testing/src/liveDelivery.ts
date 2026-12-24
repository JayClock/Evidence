import type {
  DeliveryReviewRoute,
  DeliveryStoryStepBinding,
  RouteNegativeCase,
  LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';
import type { DeliveryPreview } from '@evidence/desktop-contracts/projects';
import { uniqueMatch } from '@evidence/model-core';

type Network = LiveDeliveryPreview['preview']['network'];
type NetworkEdge = Network['edges'][number];

export function reviewNetworkEdge(
  sourceId: string,
  targetId: string,
  rel: `ev:${string}` | 'self',
  method: 'POST' | 'GET' = 'GET',
  branch?: DeliveryReviewRoute['breachBranch'],
): NetworkEdge {
  return {
    id: JSON.stringify([sourceId, rel, targetId]),
    sourceId,
    targetId,
    rel,
    layer: branch ? 'breach' : method === 'POST' ? 'transition' : 'navigation',
    allowedRoleRefs: [],
    brokenByOverlay: false,
    ...(method === 'POST' &&
      rel !== 'self' && {
        affordance: {
          sourceRouteId: sourceId,
          targetRouteId: targetId,
          rel,
          actionKey: rel.slice(3),
          title: rel,
          target: `/${targetId}`,
          ...(branch && { breachBranch: branch }),
        },
      }),
  };
}

export function reviewNetwork(
  routes: readonly DeliveryReviewRoute[] = [],
  edges: readonly NetworkEdge[] = [],
): Network {
  const byId = new Map(routes.map((route) => [route.id, route]));
  const contexts = new Map<string, string[]>();
  const nodes = routes.map((route) => {
    const ids = contexts.get(route.contextRef) ?? [];
    contexts.set(route.contextRef, ids);
    ids.push(route.id);
    return {
      id: route.id,
      kind: 'route' as const,
      entityRef: route.entityRef,
      contextRef: route.contextRef,
      label: route.entityLabel,
      method: route.method,
      path: route.path,
      purpose: route.purpose,
      exposure: route.exposure,
      allowedRoleRefs: route.allowedPartyRoleRefs,
      isEntrypoint: false,
      pruned: route.activatedByStories?.length === 0,
      reachable: route.activatedByStories?.length !== 0,
    };
  });
  return {
    nodes,
    edges: edges.map((edge) => ({
      ...edge,
      sourceEntityRef: byId.get(edge.sourceId)?.entityRef,
      targetEntityRef: byId.get(edge.targetId)?.entityRef,
    })),
    entrypoints: [],
    prunedEdges: [],
    breachDeclarations: [],
    roleLabels: {},
    clusters: [...contexts].map(([contextRef, nodeIds]) => ({
      contextRef,
      nodeIds,
    })),
  };
}

export const liveDeliveryPreview = (
  revision = 1,
  preview?: DeliveryPreview,
): LiveDeliveryPreview => ({
  revision,
  modelDigest: 'sha256:current',
  baseModelDigest: 'sha256:base',
  preview: {
    ...(preview ?? {
      modelId: 'test',
      modelName: '测试',
      contexts: [],
      links: [],
      limitations: [],
    }),
    network: reviewNetwork(),
    negativeDefenses: {},
    fuzzReadiness: {
      ready: false,
      errorSchemaDeclared: false,
      badRequestDeclared: false,
      recommendedCommand:
        'uvx schemathesis run .evidence/delivery/release/openapi.json --url http://localhost:3000',
    },
  },
  openapi: {
    openapi: '3.1.0',
    info: {
      title: '测试',
      version: '6.0.0',
      description: '由履约模型直接投影的契约。',
    },

    paths: {},
    components: { schemas: {}, examples: {} },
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
  storyReadiness: [],
  reviewRoutes: [],
  uncoveredCapabilities: [],
  candidateRoutes: [],
});

export function candidateRoute(
  route: DeliveryReviewRoute,
  active = true,
  selected = active,
): LiveDeliveryPreview['candidateRoutes'][number] {
  return {
    ...route,
    activatedByStories: selected ? ['payment'] : [],
    allowedRoleLabels: ['采购方'],
  };
}

export function reviewAcceptanceStep(
  analysis: LiveDeliveryPreview,
  flowId: string,
  ref: string,
  routeId: string,
  status: number,
) {
  const route = analysis.candidateRoutes.find(({ id }) => id === routeId);
  if (!route) throw new Error(`No fixture route ${routeId}`);
  const flow = analysis.storyFlows.find(({ storyId }) => storyId === flowId);
  const step = flow?.steps.find((step) => step.ref === ref);
  const { method, path } = route;
  return {
    ref,
    method,
    path,
    status,
    occurrence: { flowId, occurrenceId: ref, routeId, method, path },
    ...(step && {
      provenance: {
        kind: 'story' as const,
        storyId: step.storyId,
        stepRef: step.stepId,
        sourceKind: step.origin,
        ...(flow?.journey && { journeyId: flowId }),
      },
    }),
    navigation: { kind: 'entry' as const, path },
    inputs: {},
    assertions: {},
    captures: {},
  };
}

export function reviewNegativeAcceptanceFlow(
  analysis: LiveDeliveryPreview,
  defense: RouteNegativeCase,
) {
  const { id, occurrence, sourceOccurrence, status } = defense;
  if (!occurrence || !sourceOccurrence)
    throw new Error(`Missing fixture occurrence for ${id}`);
  const sourceFlow = uniqueMatch(
    analysis.acceptanceFlows?.filter(
      ({ id }) => id === sourceOccurrence.flowId,
    ),
  );
  const source = uniqueMatch(
    sourceFlow?.steps.filter(
      ({ ref }) => ref === sourceOccurrence.occurrenceId,
    ),
  );
  if (
    !source?.provenance ||
    source.provenance.purpose !== undefined ||
    source.occurrence?.flowId !== sourceOccurrence.flowId ||
    source.occurrence.occurrenceId !== sourceOccurrence.occurrenceId ||
    source.occurrence.caseId !== undefined ||
    source.occurrence.routeId !== sourceOccurrence.routeId ||
    source.occurrence.method !== sourceOccurrence.method ||
    source.occurrence.path !== sourceOccurrence.path ||
    source.method !== sourceOccurrence.method ||
    source.path !== sourceOccurrence.path
  )
    throw new Error(`Missing compiled fixture source for ${id}`);
  const { occurrenceId: ref, method, path } = occurrence;
  return {
    id,
    steps: [
      {
        ref,
        method,
        path,
        status,
        occurrence,
        provenance: { ...source.provenance, purpose: 'negative' as const },
        navigation: { kind: 'entry' as const, path },
        inputs: {},
        assertions: {},
        captures: {},
      },
    ],
  };
}

export const forbiddenRoleDefense = {
  id: 'refund-permission',
  occurrence: {
    caseId: 'refund-permission',
    flowId: 'refund-permission',
    occurrenceId: 'refund-permission#check',
    routeId: 'ship',
    method: 'POST',
    path: '/ship',
  },
  sourceOccurrence: {
    flowId: 'purchase',
    occurrenceId: 'purchase#ship',
    routeId: 'ship',
    method: 'POST',
    path: '/ship',
  },
  origin: 'derived',
  derivation: {
    rule: 'auth.forbidden_role',
    distinguishingKey: 'role.visitor',
    sourceFlowId: 'purchase',
    sourceStepRef: 'purchase#ship',
  },
  status: 403,
  title: '无权角色尝试调用',
  actingRoleLabel: '访客',
  reusedSteps: [
    {
      ref: 'purchase#sign',
      summary: '签署采购合同',
      method: 'POST',
      path: '/agreement',
    },
    {
      ref: 'purchase#ship',
      summary: '发起发货',
      method: 'POST',
      path: '/ship',
    },
  ],
  requestBody: { days: 3 },
  responseBody: { code: 'role.forbidden' },
} satisfies RouteNegativeCase;

function withCandidates(preview: LiveDeliveryPreview): LiveDeliveryPreview {
  return {
    ...preview,
    preview: {
      ...preview.preview,
      network: reviewNetwork(
        preview.reviewRoutes,
        preview.preview.network.edges,
      ),
    },
    candidateRoutes: preview.reviewRoutes.map((route) => candidateRoute(route)),
  };
}

export function reviewRoute(
  id: string,
  purpose: DeliveryReviewRoute['purpose'],
  overrides: Partial<DeliveryReviewRoute> = {},
): DeliveryReviewRoute {
  return {
    id,
    operationId: id,
    namingId: id,
    entityKey: 'evidence.review',
    purpose,
    entityRef: id,
    entityLabel: id,
    summary: id,
    method: purpose === 'read' ? 'GET' : 'POST',
    path: `/${id}`,
    itemPath: `/${id}`,
    contextRef: 'context.trade',

    contractRef: 'agreement',
    requestRef: null,
    confirmationRef: null,
    exposure: 'external',
    allowedPartyRoleRefs: ['role.buyer'],
    shape: 'singleton',
    responseShape: 'item',
    parameterEntityRefs: {},
    lineageRefs: [],
    causalPredecessors: [],
    fields: [],
    derived: [],
    stamped: [],
    serviceIds: [],
    serviceValues: [],
    capabilities: [],
    operation: {
      guards: [],
      derivations: [],
      invariants: [],
      completions: [],
      breaches: [],
    },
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
    origin: role === 'shared' ? 'fork_prefix' : 'local',
  });
  const sign = step('purchase', 'sign', 1, 'agreement', 'primary');
  const ship = step('purchase', 'ship', 2, 'ship', 'primary');
  const prefix = [sign, ship].map((s) => ({
    ...s,
    role: 'shared' as const,
    origin: 'fork_prefix' as const,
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
        flowId: 'late',
        occurrenceId: `late#${days}`,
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
  return withCandidates({
    ...preview,
    preview: {
      ...preview.preview,
      negativeDefenses: {
        ...preview.preview.negativeDefenses,
        refund: [
          {
            id: 'rule.refund-window/closed',
            occurrence: {
              caseId: 'rule.refund-window/closed',
              flowId: 'rule.refund-window/closed',
              occurrenceId: 'reject',
              routeId: 'refund',
              method: 'POST',
              path: '/refund',
            },
            sourceOccurrence: {
              flowId: 'late',
              occurrenceId: 'late#1',
              routeId: 'refund',
              method: 'POST',
              path: '/refund',
            },
            origin: 'rule_counterexample',
            status: 409,
            title: '退款时效已过',
            actingRoleLabel: '采购方',
            reusedSteps: [],
            counterexample: {
              ruleRef: 'rule.refund-window',
              counterexampleId: 'closed',
              title: '退款时效已过',
              sourceFlowId: 'late',
              sourceStepRef: 'late#1',
            },
            requestBody: { days: 0 },
            responseBody: { code: 'REFUND_CLOSED' },
          },
        ],
      },
      network: {
        ...preview.preview.network,
        edges: [
          reviewNetworkEdge(
            'refund',
            'refund-result',
            'ev:refund-result',
            'POST',
          ),
          reviewNetworkEdge(
            'read-ship',
            'refund',
            'ev:compensate-late',
            'POST',
            refund.breachBranch!,
          ),
        ],
      },
    },
    storyFlows: [
      {
        storyId: 'purchase',
        rootStoryId: 'purchase',
        depth: 0,
        crossContextFromParent: false,
        title: '采购履约',
        kind: 'primary',
        primaryContextRef: 'context.trade',
        prerequisiteRefs: [],
        steps: [sign, ship],
      },
      {
        storyId: 'late',
        rootStoryId: 'purchase',
        depth: 1,
        crossContextFromParent: false,
        title: '逾期退款',
        kind: 'breach_branch',
        primaryContextRef: 'context.trade',
        prerequisiteRefs: [],
        forkedFrom: { storyId: 'purchase', stepId: 'ship' },
        forkSequence: 2,
        steps: [
          ...prefix,
          step('late', '1', 3, 'refund', 'breach', 202),
          step('late', '3', 4, 'refund', 'breach', 202),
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
      reviewRoute('product', 'read', {
        entityLabel: '商品台账',
        evidenceKind: 'other_evidence',
        contractRef: null,
      }),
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
      reviewRoute('pay', 'request', {
        requestRef: 'pay',
        summary: '发起付款',
      }),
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
  });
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
  };
  return withCandidates({
    ...trade,
    preview: {
      ...trade.preview,
      network: {
        ...trade.preview.network,
        edges: [
          ...trade.preview.network.edges,
          reviewNetworkEdge(
            'receipt',
            'bank-transfer',
            'ev:bank-transfer',
            'POST',
          ),
        ],
      },
    },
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
  });
}

export function columnSubscriptionReviewPreview(): LiveDeliveryPreview {
  const base = flowReviewPreview();
  const contextId = 'context.publishing';
  return withCandidates({
    ...base,
    domainContexts: [
      {
        contextId,
        label: '专栏出版',
        resources: [
          {
            entityRef: 'party.publisher',
            entityKind: 'party',
            label: '发布者',
            parentEntityRef: null,
            relatedEntityRefs: [],
          },
          {
            entityRef: 'thing.column',
            entityKind: 'thing',
            label: '专栏',
            parentEntityRef: 'party.publisher',
            relatedEntityRefs: [],
          },
          {
            entityRef: 'thing.chapter',
            entityKind: 'thing',
            label: '章节',
            parentEntityRef: 'thing.column',
            relatedEntityRefs: [],
          },
          {
            entityRef: 'thing.topic',
            entityKind: 'thing',
            label: '专题',
            parentEntityRef: null,
            relatedEntityRefs: ['party.publisher'],
          },
        ],
      },
    ],
    reviewRoutes: [
      ...base.reviewRoutes,
      ...(
        [
          ['publisher', 'read', 'party.publisher', '发布者', '/publishers'],
          [
            'publisher-detail',
            'read',
            'party.publisher',
            '发布者',
            '/publishers/{publisherId}',
          ],
          [
            'column',
            'read',
            'thing.column',
            '专栏',
            '/publishers/{publisherId}/columns',
          ],
          [
            'column-detail',
            'read',
            'thing.column',
            '专栏',
            '/publishers/{publisherId}/columns/{columnId}',
          ],
          [
            'chapter',
            'read',
            'thing.chapter',
            '章节',
            '/publishers/{publisherId}/columns/{columnId}/chapter',
          ],
          ['topic', 'read', 'thing.topic', '专题', '/topics/{topicId}'],
        ] as const
      ).map(([id, purpose, entityRef, entityLabel, path]) =>
        reviewRoute(id, purpose, {
          entityRef,
          entityLabel,
          path,
          responseShape:
            id === 'publisher' || id === 'column' ? 'collection' : 'item',
          contextRef: contextId,
          contractRef: null,
        }),
      ),
    ],
  });
}

export function homeRenovationReviewPreview(): LiveDeliveryPreview {
  const base = liveDeliveryPreview();
  const contextId = 'context.property';
  const signingContextId = 'context.renovation-service';
  const channelId = 'context.custom-design-bidding';
  const offerContextId = 'context.package-offering';
  const house = {
    entityRef: 'thing.house',
    entityLabel: '房屋',
    contextRef: contextId,
    contractRef: null,
  };
  const houseRoutes = [
    reviewRoute('houses', 'read', {
      ...house,
      path: '/houses',
      responseShape: 'collection',
      summary: '查询房屋集合',
    }),
    reviewRoute('house-detail', 'read', {
      ...house,
      path: '/houses/{houseId}',
      summary: '读取房屋详情',
    }),
  ];
  const estimate = reviewRoute(
    'route.propose.proposal.house-estimate',
    'propose',
    {
      entityRef: 'proposal.house-estimate',
      entityLabel: '房屋装修报价',
      evidenceKind: 'proposal',
      summary: '提交房屋装修报价',
      contextRef: offerContextId,

      contractRef: null,
      path: '/houses/{houseId}/house-estimates',
      itemPath: '/houses/{houseId}/house-estimates/{estimateId}',
      shape: 'collection',
      anchorEntityRef: house.entityRef,
      anchorEntityLabel: house.entityLabel,
    },
  );
  const routes = [
    reviewRoute('design-brief', 'open', {
      entityRef: 'rfp.design-brief',
      entityLabel: '设计需求',
      summary: '发起设计需求',
      contextRef: channelId,
      contractRef: null,
      anchorEntityRef: house.entityRef,
      anchorEntityLabel: house.entityLabel,
    }),
    reviewRoute('design', 'propose', {
      entityLabel: '装修方案',
      summary: '提交方案',
      contextRef: channelId,
      contractRef: null,
    }),
    reviewRoute('renovation', 'sign', {
      entityLabel: '装修合同',
      summary: '签订装修合同',
      contextRef: signingContextId,
      contractRef: 'renovation',
    }),
    reviewRoute('handover', 'request', {
      entityLabel: '装修交付',
      summary: '发起装修交付',
      contextRef: signingContextId,
      contractRef: 'renovation',
    }),
  ];
  return withCandidates({
    ...base,
    domainContexts: [
      {
        contextId,
        label: '房屋资料',
        resources: [
          {
            entityRef: house.entityRef,
            entityKind: 'thing',
            label: house.entityLabel,
            parentEntityRef: null,
            relatedEntityRefs: [],
          },
        ],
      },
    ],
    contractFlows: [
      {
        contextId: signingContextId,
        label: '装修服务',
        contractRef: 'renovation',
        isEntry: true,
        preContractContextIds: [channelId, offerContextId],
        dependsOnContextIds: [],
      },
    ],
    storyFlows: [
      {
        storyId: 'custom-design',
        rootStoryId: 'custom-design',
        depth: 0,
        crossContextFromParent: false,
        title: '定制装修',
        kind: 'primary',
        primaryContextRef: 'context.trade',
        prerequisiteRefs: [],
        steps: routes.map((route, index) => ({
          ref: `custom-design#${index + 1}`,
          storyId: 'custom-design',
          stepId: String(index + 1),
          sequence: index + 1,
          activity: route.summary,
          actorRef: 'role.homeowner',
          actorLabel: '业主',
          workObjectRef: route.entityRef,
          workObjectLabel: route.entityLabel,
          expectedStatus: 201,
          role: 'primary',
          origin: 'local',
          routeId: route.id,
        })),
      },
    ],
    reviewRoutes: [...routes, ...houseRoutes, estimate],
    preview: {
      ...base.preview,
      contexts: [
        {
          id: house.contextRef,
          name: '房屋资料服务',
          kind: 'domain',
          notes: '房屋只读支撑契约',
          supplies: [],
          consumes: [],
          routes: houseRoutes.map(({ id }) => id),
          routePrefixes: ['/houses'],
          routeCount: houseRoutes.length,
        },
        {
          id: estimate.contextRef,
          name: '装修报价服务',
          kind: 'channel',
          notes: '接收房屋装修报价',
          supplies: [],
          consumes: [],
          routes: [estimate.id],
          routePrefixes: ['/houses'],
          routeCount: 1,
        },
      ],
    },
  });
}
