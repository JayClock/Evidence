import {
  buildRouteAddresses,
  createInteractiveScenarioSession,
  exampleInputs,
  indexStoryRoutes,
  selectStepRoute,
  type FulfillmentRuntime,
} from '@evidence/fulfillment';
import {
  storyStepInstanceId,
  type DomainGraph,
  type ResolvedStoryStep,
  type resolveStory,
} from '@evidence/model-core';
import { isTimestampText } from '@evidence/schema';
export type ReplayFinding = {
  verdict: 'fail' | 'missing' | 'uncertain';
  reason: string;
};

export class ReplayViolation extends Error {}

export function one<T>(items: T[], expected: string) {
  if (items.length !== 1 || items[0] === undefined)
    throw new Error(
      'unsupported: expected one ' + expected + ', found ' + items.length,
    );
  return items[0];
}

export function replayPrefix(
  graph: DomainGraph,
  main: ReturnType<typeof resolveStory>,
  target: ResolvedStoryStep,
) {
  const { document } = graph;
  const initial = main.steps[0]?.asOf;
  if (!initial) throw new Error('missing initial business clock');
  const addresses = buildRouteAddresses(document, graph);
  const { commands } = indexStoryRoutes(document, addresses);
  const prefix = createInteractiveScenarioSession(
    document,
    initial,
    graph,
    addresses,
  );
  const ids = new Map<string, string>();
  const types = new Map(main.steps.map((s) => [s.ref, s.workObjectRef]));
  const instanceOf = (ref: string) => ids.get(ref) ?? ref;
  for (const f of main.fixtures) {
    const fact = prefix.seedDomainFact({
      entityRef: f.workObjectRef,
      instanceId: storyStepInstanceId(f.ref, f.values),
      parentRefs: [
        ...new Set([
          ...f.dependsOn,
          ...Object.values(f.pathParameters ?? {}).map((p) => p.stepRef),
        ]),
      ].map(instanceOf),
      values: f.values,
    });
    ids.set(f.ref, fact.instanceId);
  }
  const command = (
    step: ResolvedStoryStep,
    asOf: string,
    values = step.values,
  ) => {
    const route = one(
      [...selectStepRoute(step, commands.get(step.workObjectRef) ?? [], types)],
      'command route for ' + step.ref,
    );
    return {
      entityRef: step.workObjectRef,
      routeId: route.id,
      actingRoleRef: step.actorRef,
      asOf,
      parentInstanceIds: [
        ...new Set([
          ...step.basedOn,
          ...Object.values(step.pathParameters ?? {}).map((p) => p.stepRef),
        ]),
      ].map(instanceOf),
      injectedInstanceId: storyStepInstanceId(step.ref, step.values),
      ...exampleInputs(graph, step.workObjectRef, values, route),
    };
  };
  const emit = (
    runtime: FulfillmentRuntime,
    step: ResolvedStoryStep,
    asOf = step.asOf,
    values = step.values,
  ) => {
    if (!isTimestampText(asOf))
      throw new Error(step.ref + ' missing business clock');
    runtime.advanceClock(asOf);
    const result = runtime.dispatch(command(step, asOf, values));
    if (!result.ok)
      throw new Error(
        step.ref +
          ' asOf=' +
          asOf +
          ' expected=accepted actual=' +
          result.code +
          ' ' +
          result.message,
      );
    ids.set(step.ref, result.instance.instanceId);
    return result.instance;
  };
  const at = main.steps.indexOf(target);
  if (at < 0) throw new Error('missing target step');
  for (const step of main.steps.slice(0, at)) emit(prefix, step);
  return { at, prefix, emit, command, ids };
}
