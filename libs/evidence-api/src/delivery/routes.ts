import { bindStoryFlowsToRoutes, type BoundStoryFlow } from './storyBinding.js';
import { fieldFor } from './fieldOrigin.js';
import type {
  DomainModelDocument,
  RuleAST,
  StoryKind,
} from '@evidence-poc/evidence-schema';
import {
  buildRouteAddresses,
  createDomainGraph,
  type DomainGraph,
  type RouteAddress,
} from '@evidence-poc/evidence-model-core';
import { callbackRoles, callerRoles } from './addressing.js';

export type {
  DeliveryRouteMethod,
  DeliveryRoutePurpose,
  DeliveryBreachBranch,
} from '@evidence-poc/evidence-model-core';

/**
 * The HTTP surface a modeled fulfillment implies.
 *
 * What a caller may send is decided by the model, not by convenience: a derived
 * value has a rule, so the service computes it, and a business time is stamped
 * when the moment actually happens, so a caller cannot backdate one.
 */

/** Why an attribute is or is not part of the request body. */
export type DeliveryFieldReason =
  | 'caller'
  | 'derived'
  | 'service-time'
  | 'service-value';

/** One attribute as the contract describes it. */
export interface DeliveryField {
  name: string;
  label: string;
  valueType: string;
  required: boolean;
  reason: DeliveryFieldReason;
  meaning: string;
  /** Rule that produces the value, for a derived field. */
  ruleRef?: string;
  ruleExpression?: string;
}

export interface DeliveryRouteResponse {
  status: number;
  description: string;
  /** Object the body describes; absent for an empty body. */
  entityRef?: string;
}

export interface DeliveryExample {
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

export interface DeliveryRoute extends Omit<RouteAddress, 'accepted'> {
  /** Attributes the caller sends; everything else is the service's job. */
  fields: readonly DeliveryField[];
  derived: readonly DeliveryField[];
  stamped: readonly DeliveryField[];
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
  for (const story of stories) {
    const flow = byStory.get(story.id)!;
    for (const step of [...flow.fixtures, ...flow.steps]) {
      if (step.inherited) continue;
      const { narration, inputs, expect } = 'stepId' in step ? step.source : {};
      const example: DeliveryExample = {
        storyId: step.storyId,
        storyKind: flow.kind,
        stepId: 'stepId' in step ? step.stepId : step.fixtureId,
        expectedStatus: step.expectedStatus,
        label: step.ref,
        description: narration,
        value: step.source.values,
        ...(inputs && { inputs }),
        ...(step.expectedStatus >= 400 && expect && { expect }),
      };
      if (step.route) append(byCommand, step.route.id, example);
      if (step.expectedStatus < 400)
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
  entityRef: string,
  graph: DomainGraph,
): {
  fields: DeliveryField[];
  derived: DeliveryField[];
  stamped: DeliveryField[];
} => {
  const classified = graph
    .attributesOf(entityRef)
    .map((attribute) => fieldFor(attribute, graph, entityRef));

  return {
    fields: classified.filter((field) => field.reason === 'caller'),
    derived: classified.filter((field) => field.reason === 'derived'),
    stamped: classified.filter((field) => field.reason === 'service-time'),
  };
};

/** Business addresses are independent of the Context that deploys them. */
export const buildDeliveryRoutes = (
  document: DomainModelDocument,
  contextRefs?: ReadonlySet<string>,
): DeliveryRoute[] => {
  const graph = createDomainGraph(document);
  const routes = buildRouteAddresses(document, graph).map(
    ({ accepted, ...route }): DeliveryRoute => {
      const { entityRef, purpose, summary } = route;
      const classified = fieldsOf(entityRef, graph);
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
      const allowedPartyRoleRefs = callerRoles(graph, route);
      const allowedCallbackRoleRefs = callbackRoles(graph, route);
      const {
        shape,
        itemPath,
        responseShape,
        collectionRel,
        parameterEntityRefs,
        ...identity
      } = route;
      return {
        ...identity,
        ...classified,
        fields: reading ? [] : classified.fields,
        responses: [
          accepted
            ? {
                status: 202,
                description: '已受理处理；读取请求以跟踪结果',
                entityRef,
              }
            : { status: reading ? 200 : 201, description: summary, entityRef },
          ...(reading
            ? [{ status: 404, description: '资源不存在' }]
            : purpose === 'open'
              ? []
              : [
                  { status: 409, description: '业务窗口已关闭或资源状态冲突' },
                  { status: 422, description: '输入内容或业务角色不成立' },
                ]),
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
        rules: graph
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
          .sort((a, b) => a.id.localeCompare(b.id)),
        outputFields: graph
          .attributesOf(entityRef)
          .map((attribute) => fieldFor(attribute, graph, entityRef)),
        examples: [],
      };
    },
  );
  const examplesFor = examplesOf(
    document.stories,
    bindStoryFlowsToRoutes(document, routes),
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
    .map((route) => ({ ...route, examples: examplesFor(route) }));
};
