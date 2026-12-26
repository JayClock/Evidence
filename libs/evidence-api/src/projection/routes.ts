import { bindStoryFlowsToRoutes, type BoundStoryFlow } from './storyBinding.js';
import {
  fieldFor,
  rehearseAggregate,
  subjectField,
  type DeliveryField,
  buildRouteAddresses,
  capabilityRequirements,
  type DeliveryCapabilityRequirement,
  type RouteAddress,
} from '@evidence/fulfillment';
import {
  createDomainGraph,
  aggregateTree,
  storyStepInstanceId,
  projectRehearsalFacts,
  type DomainGraph,
} from '@evidence/model-core';
export type {
  DeliveryCapabilityRequirement,
  DeliveryRouteMethod,
  DeliveryBreachBranch,
  DeliveryField,
} from '@evidence/fulfillment';
import {
  fixedProblem,
  type DeliveryProjectionPolicy,
  type ProblemStatus,
} from '@evidence/delivery-contracts';
import {
  ruleRejectionContract,
  type DomainModelDocument,
  type RuleAST,
  type StoryKind,
} from '@evidence/schema';

import { callbackRoles, callerRoles } from './addressing.js';
import type { ReadCacheContract } from './cacheContract.js';

/**
 * The HTTP surface a modeled fulfillment implies.
 *
 * What a caller may send is decided by the model, not by convenience: a derived
 * value has a rule, so the service computes it, and a business time is stamped
 * when the moment actually happens, so a caller cannot backdate one.
 */

export interface DeliveryRouteResponse {
  status: number;
  description: string;
  /** Object the body describes; absent for an empty body. */
  entityRef?: string;
}

export interface DeliveryExample {
  flowId: string;
  occurrenceId: string;
  storyId: string;
  storyKind: StoryKind;
  stepId: string;
  expectedStatus: number;
  inputs?: Record<string, unknown>;
  expect?: Record<string, unknown>;
  label: string;
  description?: string;
  value: Record<string, unknown>;
}

export const SHARED_REQUEST_IDS = 'request_ids';

export const apiRootRoute = {
  method: 'GET',
  path: '/',
  operationId: 'getApiRoot',
  summary: '发现服务与可用操作',
} as const;

export interface DeliveryRoute extends Omit<RouteAddress, 'accepted'> {
  activatedByStories?: readonly string[];
  /** Present on the final GET projection, after hypermedia selection. */
  cacheContract?: ReadCacheContract;
  domainWrite?: {
    rootRef: string;
    ownerRoleRefs: readonly string[];
    requiresIfMatch: boolean;
  };
  requiresAuth?: boolean;
  idempotencyHeader?: {
    name: string;
    required: boolean;
    payloadMismatchStatus: ProblemStatus<'idempotency.conflict'>;
  };
  pagination?: DeliveryProjectionPolicy['pagination'];
  hypermedia?: DeliveryProjectionPolicy['hypermedia'];
  /** Attributes the caller sends; everything else is the service's job. */
  fields: readonly DeliveryField[];
  derived: readonly DeliveryField[];
  stamped: readonly DeliveryField[];
  serviceIds: readonly DeliveryField[];
  serviceValues: readonly DeliveryField[];
  capabilities: readonly DeliveryCapabilityRequirement[];
  operation: Readonly<
    Record<
      'guards' | 'derivations' | 'invariants' | 'completions' | 'breaches',
      readonly string[]
    >
  >;
  responses: readonly DeliveryRouteResponse[];
  allowedPartyRoleRefs: readonly string[];
  /** Third-party delegates explicitly authorized to record this confirmation. */
  allowedCallbackRoleRefs?: readonly string[];
  exposure: 'external' | 'internal';
  outputFields: readonly DeliveryField[];
  /** Concrete values declared for the route's modeled entity. */
  examples: readonly DeliveryExample[];
  rules: readonly Pick<
    RuleAST,
    | 'id'
    | 'kind'
    | 'expression'
    | 'bindings'
    | 'target'
    | 'trigger'
    | 'resultType'
  >[];
}

/** Commands get their own calls. Reads illustrate successful resource facts across all entrances. */
function examplesOf(
  stories: DomainModelDocument['stories'],
  flows: readonly BoundStoryFlow[],
  graph: DomainGraph,
) {
  const byCommand = new Map<string, DeliveryExample[]>();
  const byEntity = new Map<string, DeliveryExample[]>();
  function append(
    index: Map<string, DeliveryExample[]>,
    id: string,
    example: DeliveryExample,
  ) {
    const group = index.get(id) ?? [];
    group.push(example);
    index.set(id, group);
  }
  // Resource facts keep the model's declaration order across distinct command entrances.
  const byStory = new Map(flows.map((flow) => [flow.storyId, flow]));
  const ordered = stories.map((story) => byStory.get(story.id)!);
  for (const flow of flows) if (flow.journey) ordered.push(flow);
  for (const flow of ordered) {
    for (const seed of flow.fixtures) {
      if (!flow.journey && seed.origin !== 'local') continue;
      append(byEntity, seed.workObjectRef, {
        flowId: flow.storyId,
        occurrenceId: seed.ref,
        storyId: seed.storyId,
        storyKind: flow.kind,
        stepId: seed.id,
        expectedStatus: 200,
        label: flow.journey ? `${flow.storyId}/${seed.ref}` : seed.ref,
        value: seed.values,
      });
    }
    const facts = projectRehearsalFacts(graph, {
      fixtures: flow.fixtures,
      steps: flow.steps.map(({ source }) => source),
    });
    for (const step of flow.steps) {
      if (!flow.journey && step.origin !== 'local') continue;
      const { narration } = step.source;
      const values = facts.get(step.ref)!.values;
      const example: DeliveryExample = {
        flowId: flow.storyId,
        occurrenceId: step.ref,
        storyId: step.storyId,
        storyKind: flow.kind,
        stepId: step.stepId,
        expectedStatus: step.expectedStatus,
        label: flow.journey ? `${flow.storyId}/${step.ref}` : step.ref,
        description: narration,
        value:
          step.route?.method === 'POST' && step.route.serviceIds.length
            ? {
                ...values,
                id: storyStepInstanceId(step.ref, step.source.values),
              }
            : values,
      };
      if (step.route) append(byCommand, step.route.id, example);
      append(byEntity, step.workObjectRef, {
        ...example,
        expectedStatus: 200,
      });
    }
  }
  return (route: DeliveryRoute) =>
    (route.method === 'GET'
      ? byEntity.get(route.entityRef)
      : byCommand.get(route.id)) ?? [];
}

/** Classifies every attribute of one object once, in declaration order. */
const fieldsOf = (
  route: Omit<RouteAddress, 'accepted'>,
  graph: DomainGraph,
): {
  fields: DeliveryField[];
  derived: DeliveryField[];
  stamped: DeliveryField[];
  serviceIds: DeliveryField[];
  serviceValues: DeliveryField[];
} => {
  const classified = [
    ...graph
      .attributesOf(route.entityRef)
      .map((attribute) => fieldFor(attribute, graph, route.entityRef, route)),
    ...(route.subjectInputs ?? []).map((input) => subjectField(input, graph)),
  ];

  return {
    serviceValues: classified.filter(
      (field) => field.reason === 'service-value',
    ),
    fields: classified.filter(
      ({ reason, name }) => reason === 'caller' && name !== 'id',
    ),
    derived: classified.filter((field) => field.reason === 'derived'),
    stamped: classified.filter((field) => field.reason === 'service-time'),
    serviceIds: classified.filter((field) => field.reason === 'service-id'),
  };
};

/** Business addresses are independent of the Context that deploys them. */
export const buildDeliveryRoutes = (
  document: DomainModelDocument,
  contextRefs?: ReadonlySet<string>,
  graph = createDomainGraph(document),
): DeliveryRoute[] => {
  const forest = aggregateTree(document, undefined, graph.domainHierarchyOf);
  const aggregateExamples = new Map<string, DeliveryExample[]>();
  for (const story of document.domainStories ?? []) {
    let examples: ReturnType<typeof rehearseAggregate>;
    try {
      examples = rehearseAggregate(document, story);
    } catch {
      continue;
    } // Drafts still need candidate routes. Compilation reports the failing step.
    for (const { step, result } of examples) {
      if (step.operation === 'delete') continue;
      const key = `route.${step.operation}.${step.entityRef}`;
      const list = aggregateExamples.get(key) ?? [];
      list.push({
        flowId: story.id,
        occurrenceId: `${story.id}#${step.id}`,
        storyId: story.id,
        storyKind: 'primary',
        stepId: step.id,
        label: `${story.id}#${step.id}`,
        expectedStatus: result.status,
        inputs: step.values,
        value: result.values,
      });
      aggregateExamples.set(key, list);
    }
  }
  const routes = buildRouteAddresses(document, graph).map(
    ({ accepted, ...route }): DeliveryRoute => {
      const { entityRef, purpose, summary } = route;
      const classified = fieldsOf(route, graph);
      if (route.requestRefs !== undefined) {
        classified.fields = [
          ...classified.fields.filter(
            ({ name }) => name !== SHARED_REQUEST_IDS,
          ),
          {
            name: SHARED_REQUEST_IDS,
            label: '关联履约请求',
            valueType: 'list',
            required: true,
            reason: 'caller',
            meaning: '此共享凭证关联的履约请求实例 ID',
          },
        ];
      }
      const reading = route.method === 'GET';
      const capabilities = reading
        ? []
        : capabilityRequirements(graph, classified.serviceValues);
      const aggregate = !reading ? forest.get(entityRef) : undefined;
      const allowedPartyRoleRefs = aggregate
        ? [...(aggregate.entity.roleRefs ?? [])]
        : callerRoles(graph, route);
      const allowedCallbackRoleRefs = callbackRoles(graph, route);
      const {
        shape,
        itemPath,
        responseShape,
        collectionRel,
        parameterEntityRefs,
        ...identity
      } = route;
      const rules = graph
        .rules()
        .filter(
          (rule) =>
            rule.target?.entityRef === entityRef ||
            rule.trigger?.subjectRef === entityRef,
        )
        .map(
          ({
            id,
            kind,
            expression,
            bindings,
            target,
            trigger,
            resultType,
          }) => ({
            id,
            kind,
            expression,
            bindings,
            ...(target === undefined ? {} : { target }),
            ...(trigger === undefined ? {} : { trigger }),
            resultType,
          }),
        )
        .sort((a, b) => a.id.localeCompare(b.id));
      const ids = (...kinds: RuleAST['kind'][]) =>
        rules
          .filter((rule) => kinds.includes(rule.kind))
          .map((rule) => rule.id);
      return {
        ...identity,
        ...(aggregate && {
          domainWrite: {
            rootRef: aggregate.rootRef,
            ownerRoleRefs: aggregate.ownerRoleRefs,
            requiresIfMatch: route.method !== 'POST' || !!aggregate.parentRef,
          },
        }),
        ...(responseShape === 'collection' &&
          !route.path.includes('{') && {
            summary: `${graph.getEntity(entityRef)!.label}列表`,
          }),
        ...classified,
        capabilities,
        fields:
          reading || route.method === 'DELETE'
            ? []
            : route.method === 'PATCH'
              ? classified.fields.map((field) => ({
                  ...field,
                  required: false,
                }))
              : classified.fields,
        responses: [
          route.method === 'DELETE'
            ? { status: 204, description: summary }
            : accepted
              ? {
                  status: 202,
                  description: '已受理处理；读取请求以跟踪结果',
                  entityRef,
                }
              : {
                  status: route.method === 'POST' ? 201 : 200,
                  description: summary,
                  entityRef,
                },
          ...(!reading
            ? [
                {
                  status: fixedProblem('request.malformed').status,
                  description: '请求语法或媒体类型无效',
                },
              ]
            : []),
          ...(!reading ||
          allowedPartyRoleRefs.length ||
          allowedCallbackRoleRefs.length
            ? [
                {
                  status: fixedProblem('role.forbidden').status,
                  description: '调用方业务角色无权执行此操作',
                },
              ]
            : []),
          {
            status: fixedProblem('resource.missing').status,
            description: '资源不存在',
          },
          ...(!reading &&
          (purpose !== 'open' ||
            shape !== 'collection' ||
            capabilities.length ||
            rules.some(
              ({ kind }) =>
                ruleRejectionContract(kind)?.status ===
                fixedProblem('state.conflict').status,
            ))
            ? [
                {
                  status: fixedProblem('state.conflict').status,
                  description: '业务窗口已关闭或资源状态冲突',
                },
              ]
            : []),
          ...(!reading
            ? [
                {
                  status: fixedProblem('input.invalid').status,
                  description: '输入内容或业务角色不成立',
                },
              ]
            : []),
          ...(capabilities.length
            ? [
                {
                  status: fixedProblem('capability.contractViolation').status,
                  description: '能力提供方返回不符合契约的结果',
                },
                {
                  status: fixedProblem('capability.missingProvider').status,
                  description: '能力服务暂时不可用',
                },
              ]
            : []),
        ],
        shape,
        itemPath,
        responseShape,
        ...(collectionRel !== undefined && { collectionRel }),
        parameterEntityRefs,
        allowedPartyRoleRefs,
        ...(allowedCallbackRoleRefs.length === 0
          ? {}
          : { allowedCallbackRoleRefs }),
        exposure:
          allowedPartyRoleRefs.length + allowedCallbackRoleRefs.length === 0
            ? 'internal'
            : 'external',
        rules,
        operation: {
          guards: ids('precondition', 'eligibility'),
          derivations: ids('derivation'),
          invariants: ids('invariant'),
          completions: ids('completion'),
          breaches: ids('breach'),
        },
        outputFields: [
          ...graph
            .attributesOf(entityRef)
            .map((attribute) => fieldFor(attribute, graph, entityRef)),
          ...graph
            .channelSubjectInputs(entityRef)
            .map((input) => subjectField(input, graph)),
        ],
        examples: [],
      };
    },
  );
  const examplesFor = examplesOf(
    document.stories,
    bindStoryFlowsToRoutes(document, routes),
    graph,
  );
  return routes
    .filter(
      (route) => contextRefs === undefined || contextRefs.has(route.contextRef),
    )
    .sort(
      (a, b) =>
        graph
          .getEntity(a.contextRef)!
          .key.localeCompare(graph.getEntity(b.contextRef)!.key) ||
        a.namingId.localeCompare(b.namingId),
    )
    .map((route) => ({
      ...route,
      examples: [
        ...examplesFor(route),
        ...(aggregateExamples.get(route.id) ?? []),
      ],
    }));
};
