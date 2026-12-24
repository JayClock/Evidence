import {
  type RuleExecutionOutcome,
  createDomainGraph,
  type DomainGraph,
  storyStepInstanceId,
  resolveStory,
  resolveJourney,
  indexStoryBindings,
  storyEvidenceEdges,
  storyEvidenceLocation,
  storyReferenceIssues,
  type StoryBindingDiagnostic,
  type StoryEvidenceEdge,
  type StoryEvidenceLocation,
} from '@evidence/model-core';
import {
  fixedProblem,
  isDomainParticipant,
  isStoryWorkObject,
  type DomainModelDocument,
  equalJsonData,
} from '@evidence/schema';

import { readResponsePath } from './responsePath.js';
import { fieldFor, subjectField } from '../delivery/fieldOrigin.js';
import {
  buildRouteAddresses,
  type RouteAddress,
} from '../delivery/routeAddressing.js';
import {
  indexStoryRoutes,
  selectStepRoute,
} from '../delivery/storyRouteSelection.js';
import { capabilityRequirements } from '../delivery/capabilities.js';
import { exampleCapabilityResults } from './capabilityExamples.js';
import { prepareFulfillmentRuntime } from '../runtime/fulfillmentRuntime.js';

import type {
  DispatchResult,
  DynamicAffordance,
  RequestTransition,
} from '../runtime/types.js';

export interface ScenarioEvaluation {
  ref: string;
  values: Record<string, unknown>;
  rules: RuleExecutionOutcome[];
  gaps: string[];
  status: number;
  rejectedByRuleRef?: string;
  evidence?: {
    location: StoryEvidenceLocation;
    instanceId?: string;
    parentInstanceIds: readonly string[];
    dependencies: readonly StoryEvidenceEdge[];
    requestTransitions?: readonly RequestTransition[];
  };
  bindingDiagnostic?: StoryBindingDiagnostic;
  nextAffordances: DynamicAffordance[];
}
export const createInteractiveScenarioSession = (
  model: DomainModelDocument,
  initialClock: string,
  graph = createDomainGraph(model),
  addresses?: readonly RouteAddress[],
) =>
  prepareFulfillmentRuntime(
    model,
    graph,
    addresses,
  )({
    clock: () => initialClock,
    idGenerator: (key, n) => `${key}-${n}`,
  });
export function exampleInputs(
  graph: DomainGraph,
  entityRef: string,
  values: Readonly<Record<string, unknown>>,
  route?: RouteAddress,
) {
  const fields = [
    ...graph
      .attributesOf(entityRef)
      .map((attr) => fieldFor(attr, graph, entityRef, route)),
    ...(route?.subjectInputs ?? []).map((input) => subjectField(input, graph)),
  ];
  const contracts = capabilityRequirements(graph, fields);
  return {
    callerInputs: Object.fromEntries(
      fields
        .filter(
          (f) =>
            f.reason === 'caller' &&
            f.name !== 'id' &&
            Object.hasOwn(values, f.name),
        )
        .map((f) => [f.name, values[f.name]]),
    ),
    injectedCapabilityResults: exampleCapabilityResults(contracts, values),
  };
}
export function evaluateScenario(
  model: DomainModelDocument,
  flowId: string,
): readonly ScenarioEvaluation[] {
  const journey = model.journeys.some(({ id }) => id === flowId);
  if (!journey && !model.stories.some((s) => s.id === flowId)) return [];
  const { steps: resolved, fixtures } = journey
    ? resolveJourney(model, flowId)
    : resolveStory(model, flowId);
  const firstUndated = resolved.findIndex((step) => !step.asOf);
  const steps = firstUndated < 0 ? resolved : resolved.slice(0, firstUndated);
  if (!steps.length) return [];
  const graph = createDomainGraph(model),
    entities = new Map(model.entities.map((e) => [e.id, e]));
  const addresses = buildRouteAddresses(model, graph);
  const runtime = createInteractiveScenarioSession(
    model,
    steps[0]!.asOf!,
    graph,
    addresses,
  );
  const { commands } = indexStoryRoutes(model, addresses);
  const preceding = new Map(
    fixtures.map(({ ref, workObjectRef }) => [ref, workObjectRef]),
  );
  const precedingParents = new Map(
    fixtures.map((source) => [
      source.ref,
      [
        ...new Set(
          storyEvidenceEdges(source).map(({ toStepRef }) => toStepRef),
        ),
      ],
    ]),
  );
  const bindings = indexStoryBindings(graph, {
    flowId,
    ...(journey && { journey: true }),
    fixtures,
    steps,
  });
  const emitted = new Map<string, string>();
  const instanceOf = (ref: string) => emitted.get(ref) ?? ref;
  const fixtureGaps: string[] = [];
  for (const fixture of fixtures) {
    if (!isDomainParticipant(graph.getEntity(fixture.workObjectRef), entities))
      throw new Error(`Unknown fixture work object at '${fixture.ref}'`);
    try {
      const fixtureFact = runtime.seedDomainFact({
        entityRef: fixture.workObjectRef,
        instanceId: storyStepInstanceId(fixture.ref, fixture.values),
        parentRefs: precedingParents.get(fixture.ref)!.map(instanceOf),
        values: fixture.values,
      });
      emitted.set(fixture.ref, fixtureFact.instanceId);
    } catch (error) {
      fixtureGaps.push(
        `领域前提 ${fixture.ref}：${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  return steps.map((step, index) => {
    if (!isStoryWorkObject(graph.getEntity(step.workObjectRef)))
      throw new Error(`Unknown work object at '${step.ref}'`);
    const dependencies = storyEvidenceEdges(step);
    const parentRefs = [
      ...new Set(dependencies.map(({ toStepRef }) => toStepRef)),
    ];
    const parentInstanceIds = parentRefs.map(instanceOf);
    const modeledRoutes = commands.get(step.workObjectRef) ?? [];
    const candidates = selectStepRoute(
      step,
      modeledRoutes,
      preceding,
      (ref) => precedingParents.get(ref) ?? [],
    );
    const route = candidates.length === 1 ? candidates[0] : undefined;
    const diagnosticRoute =
      route ?? (modeledRoutes.length === 1 ? modeledRoutes[0] : undefined);
    const location = storyEvidenceLocation(step);
    const issues = storyReferenceIssues(
      step,
      preceding,
      diagnosticRoute,
      emitted,
    );
    for (const edge of dependencies) {
      if (
        edge.field !== 'pathParameters' ||
        !route ||
        !route.path.includes(`{${edge.parameter}}`)
      )
        continue;
      const id = emitted.get(edge.toStepRef);
      if (id === undefined) continue; // A failed predecessor is handled by dispatch.
      let capture: unknown;
      try {
        capture = readResponsePath(runtime.get(id)?.values, edge.jsonpath);
      } catch {
        // A malformed JSONPath cannot supply a resource ID.
      }
      if (capture !== id)
        issues.push({
          code: 'invalid_path_capture',
          field: 'pathParameters',
          parameter: edge.parameter,
          reference: edge.reference,
          message: `path parameter '${edge.parameter}' needs a JSONPath capturing the referenced instance ID`,
        });
    }
    preceding.set(step.ref, step.workObjectRef);
    precedingParents.set(step.ref, parentRefs);
    const gaps = index === 0 ? [...fixtureGaps] : [];
    const asOf = step.asOf!; // The executable prefix stops before any undated step.
    runtime.advanceClock(asOf);
    const instanceId = storyStepInstanceId(step.ref, step.values);
    const res: DispatchResult = issues.length
      ? {
          ok: false,
          ...fixedProblem('input.invalid'),
          message: issues.map(({ message }) => message).join('；'),
          ruleOutcomes: [],
        }
      : runtime.dispatch({
          ...(route && { routeId: route.id }),
          entityRef: step.workObjectRef,
          actingRoleRef: step.actorRef,
          asOf,
          injectedInstanceId: instanceId,
          parentInstanceIds,
          ...exampleInputs(graph, step.workObjectRef, step.values, route),
        });
    if (res.ok) emitted.set(step.ref, res.instance.instanceId);
    if (!res.ok) gaps.push(`HTTP ${res.status}。${res.message}`);
    const values = res.ok ? res.instance.values : {};
    if (res.ok)
      for (const [name, value] of Object.entries(step.values))
        if (!equalJsonData(values[name], value))
          gaps.push(
            `【${graph.attribute(step.workObjectRef, name)?.label ?? name}】计算值与填写的预期值不一致。`,
          );
    const payload = res.ok
      ? {
          ...values,
          ...(res.instance.requestState && {
            requestState: res.instance.requestState,
          }),
        }
      : {
          code: res.code,
          capabilityRef: 'capabilityRef' in res ? res.capabilityRef : undefined,
          error:
            res.status === 422 && res.code !== 'capability.rejected'
              ? 'INVALID_INPUT'
              : res.code,
          failedRuleRef: res.failedRuleRef,
          message: res.message,
        };
    for (const [path, assertion] of Object.entries(step.expect ?? {})) {
      const actual = readResponsePath(payload, path);
      if (!equalJsonData(actual, assertion))
        gaps.push(`${path} 与填写的预期值不一致。`);
    }
    const source = res.ok ? res.instance.instanceId : parentInstanceIds.at(-1);
    const binding = res.ruleOutcomes.find(
      ({ ruleRef, bindingError }) =>
        bindingError && (res.ok || res.failedRuleRef === ruleRef),
    )?.bindingError;
    return {
      ref: step.ref,
      values,
      rules: res.ruleOutcomes,
      evidence: {
        location,
        ...(res.ok && { instanceId: res.instance.instanceId }),
        parentInstanceIds: res.ok ? res.instance.parentRefs : [],
        dependencies,
        ...(res.ok &&
          res.transitionedRequests.length > 0 && {
            requestTransitions: res.transitionedRequests,
          }),
      },
      ...((binding || issues.length) && {
        bindingDiagnostic: bindings.diagnose(step, {
          route: diagnosticRoute,
          issues,
          binding,
          instances: emitted,
          currentInstanceId: instanceId,
        }),
      }),
      status: res.status,
      ...(!res.ok &&
        res.failedRuleRef && { rejectedByRuleRef: res.failedRuleRef }),
      gaps,
      nextAffordances: source
        ? runtime.affordancesOf(source, step.actorRef, asOf)
        : [],
    };
  });
}
