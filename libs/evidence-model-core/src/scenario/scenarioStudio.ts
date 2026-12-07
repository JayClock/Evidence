import {
  isDomainParticipant,
  isStoryWorkObject,
  type DomainModelDocument,
  type StoryStepAST,
  equalJsonData,
} from '@evidence-poc/evidence-schema';
import { createDomainGraph, type DomainGraph } from '../model/graph.js';
import { parseResponsePath } from './responsePath.js';
import { fieldFor } from '../delivery/fieldOrigin.js';
import { capabilityRequirements } from '../delivery/capabilities.js';
import { exampleCapabilityResults } from './capabilityExamples.js';
import { createFulfillmentRuntime } from '../runtime/fulfillmentRuntime.js';
import { storyStepInstanceId } from './storyStepInstanceId.js';
import type {
  DynamicAffordance,
  RuleExecutionOutcome,
} from '../runtime/types.js';
import {
  resolveStoryFixtures,
  resolveStorySteps,
} from '../trace/storyResolver.js';

export interface ScenarioEvaluation {
  ref: string;
  values: Record<string, unknown>;
  rules: RuleExecutionOutcome[];
  gaps: string[];
  status: number;
  rejectedByRuleRef?: string;
  nextAffordances: DynamicAffordance[];
}
export const createInteractiveScenarioSession = (
  model: DomainModelDocument,
  initialClock: string,
) =>
  createFulfillmentRuntime(model, {
    clock: () => initialClock,
    idGenerator: (key, n) => `${key}-${n}`,
  });
export function exampleInputs(
  graph: DomainGraph,
  entityRef: string,
  values: Readonly<Record<string, unknown>>,
) {
  const fields = graph
    .attributesOf(entityRef)
    .map((attr) => fieldFor(attr, graph, entityRef));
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
function parents(
  deps: readonly string[],
  parameters: StoryStepAST['pathParameters'],
) {
  return [
    ...new Set([
      ...deps,
      ...Object.values(parameters ?? {}).map((source) => source.stepRef),
    ]),
  ];
}
export function evaluateScenario(
  model: DomainModelDocument,
  flowId: string,
): readonly ScenarioEvaluation[] {
  if (!model.stories.some((s) => s.id === flowId)) return [];
  const steps = resolveStorySteps(model, flowId);
  if (!steps.length) return [];
  const graph = createDomainGraph(model),
    entities = new Map(model.entities.map((e) => [e.id, e]));
  const runtime = createInteractiveScenarioSession(model, steps[0]!.asOf);
  const emitted = new Map<string, string>();
  const instanceOf = (ref: string) => emitted.get(ref) ?? ref;
  const fixtureGaps: string[] = [];
  for (const fixture of resolveStoryFixtures(model, flowId)) {
    if (!isDomainParticipant(graph.getEntity(fixture.workObjectRef), entities))
      throw new Error(`Unknown fixture work object at '${fixture.ref}'`);
    try {
      const fixtureFact = runtime.seedDomainFact({
        entityRef: fixture.workObjectRef,
        instanceId: storyStepInstanceId(fixture.ref, fixture.values),
        parentRefs: parents(fixture.dependsOn, fixture.pathParameters).map(
          instanceOf,
        ),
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
    const parentInstanceIds = parents(step.basedOn, step.pathParameters).map(
      instanceOf,
    );
    runtime.advanceClock(step.asOf);
    const res = runtime.dispatch({
      entityRef: step.workObjectRef,
      actingRoleRef: step.actorRef,
      asOf: step.asOf,
      injectedInstanceId: storyStepInstanceId(step.ref, step.values),
      parentInstanceIds,
      ...exampleInputs(graph, step.workObjectRef, step.values),
    });
    if (res.ok) emitted.set(step.ref, res.instance.instanceId);
    const gaps = index === 0 ? [...fixtureGaps] : [];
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
      const actual = parseResponsePath(path).reduce<unknown>(
        (value, key) =>
          value && typeof value === 'object' && Object.hasOwn(value, key)
            ? Reflect.get(value, key)
            : undefined,
        payload,
      );
      if (!equalJsonData(actual, assertion))
        gaps.push(`${path} 与填写的预期值不一致。`);
    }
    const source = res.ok ? res.instance.instanceId : parentInstanceIds.at(-1);
    return {
      ref: step.ref,
      values,
      rules: res.ruleOutcomes,
      status: res.status,
      ...(!res.ok &&
        res.failedRuleRef && { rejectedByRuleRef: res.failedRuleRef }),
      gaps,
      nextAffordances: source
        ? runtime.affordancesOf(source, step.actorRef, step.asOf)
        : [],
    };
  });
}
