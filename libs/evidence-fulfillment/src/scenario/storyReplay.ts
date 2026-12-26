import {
  createDomainGraph,
  storyEvidenceEdges,
  storyReferenceIssues,
  storyStepInstanceId,
  type DomainGraph,
  type ResolvedStoryFixture,
  type ResolvedStoryStep,
  type StoryEvidenceEdge,
  type StoryReferenceIssue,
} from '@evidence/model-core';
import { fixedProblem } from '@evidence/delivery-contracts';
import type { DomainModelDocument } from '@evidence/schema';
import { capabilityRequirements } from '../delivery/capabilities.js';
import { fieldFor, subjectField } from '../delivery/fieldOrigin.js';
import {
  buildRouteAddresses,
  type RouteAddress,
} from '../delivery/routeAddressing.js';
import {
  indexStoryRoutes,
  selectStepRoute,
} from '../delivery/storyRouteSelection.js';
import { prepareFulfillmentRuntime } from '../runtime/fulfillmentRuntime.js';
import type { DispatchResult, FulfillmentRuntime } from '../runtime/types.js';
import { exampleCapabilityResults } from './capabilityExamples.js';
import { readResponsePath } from './responsePath.js';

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

interface StoryReplay {
  readonly runtime: FulfillmentRuntime;
  readonly instances: ReadonlyMap<string, string>;
  seedFixture(fixture: ResolvedStoryFixture): void;
  dispatchStep(
    step: ResolvedStoryStep,
    values?: Readonly<Record<string, unknown>>,
  ): {
    result: DispatchResult;
    dependencies: readonly StoryEvidenceEdge[];
    issues: readonly StoryReferenceIssue[];
    diagnosticRoute?: RouteAddress;
    instanceId: string;
    parentInstanceIds: readonly string[];
  };
  fork(): StoryReplay;
}

export function createStoryReplay(
  graph: DomainGraph,
  initialClock: string,
): StoryReplay {
  const model = graph.document;
  const addresses = buildRouteAddresses(model, graph);
  const { commands } = indexStoryRoutes(model, addresses);
  function session(
    runtime: FulfillmentRuntime,
    preceding = new Map<string, string>(),
    parents = new Map<string, readonly string[]>(),
    instances = new Map<string, string>(),
  ): StoryReplay {
    const instanceOf = (ref: string) => instances.get(ref) ?? ref;
    function checkCaptures(
      dependencies: readonly StoryEvidenceEdge[],
      issues: StoryReferenceIssue[],
      route?: RouteAddress,
    ) {
      for (const edge of dependencies) {
        if (
          edge.field !== 'pathParameters' ||
          (route && !route.path.includes(`{${edge.parameter}}`))
        )
          continue;
        const id = instances.get(edge.toStepRef);
        if (id === undefined) continue;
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
    }
    return {
      runtime,
      instances,
      seedFixture(fixture) {
        const dependencies = storyEvidenceEdges(fixture);
        const parentRefs = [
          ...new Set(dependencies.map(({ toStepRef }) => toStepRef)),
        ];
        preceding.set(fixture.ref, fixture.workObjectRef);
        parents.set(fixture.ref, parentRefs);
        const issues: StoryReferenceIssue[] = [];
        checkCaptures(dependencies, issues);
        if (issues.length)
          throw new Error(issues.map(({ message }) => message).join('；'));
        const fact = runtime.seedDomainFact({
          entityRef: fixture.workObjectRef,
          instanceId: storyStepInstanceId(fixture.ref, fixture.values),
          parentRefs: parentRefs.map(instanceOf),
          values: fixture.values,
        });
        instances.set(fixture.ref, fact.instanceId);
      },
      dispatchStep(step, values = step.values) {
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
          (ref) => parents.get(ref) ?? [],
        );
        const route = candidates.length === 1 ? candidates[0] : undefined;
        const diagnosticRoute =
          route ?? (modeledRoutes.length === 1 ? modeledRoutes[0] : undefined);
        const issues = storyReferenceIssues(
          step,
          preceding,
          diagnosticRoute,
          instances,
        );
        checkCaptures(dependencies, issues, diagnosticRoute);
        preceding.set(step.ref, step.workObjectRef);
        parents.set(step.ref, parentRefs);
        const asOf = step.asOf!;
        runtime.advanceClock(asOf);
        const instanceId = storyStepInstanceId(step.ref, values);
        const result: DispatchResult = issues.length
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
              ...exampleInputs(graph, step.workObjectRef, values, route),
            });
        if (result.ok) instances.set(step.ref, result.instance.instanceId);
        return {
          result,
          dependencies,
          issues,
          diagnosticRoute,
          instanceId,
          parentInstanceIds,
        };
      },
      fork: () =>
        session(
          runtime.fork(),
          new Map(preceding),
          new Map(parents),
          new Map(instances),
        ),
    };
  }
  return session(
    createInteractiveScenarioSession(model, initialClock, graph, addresses),
  );
}
