import {
  isCreatableDomainParticipant,
  isStoryWorkObject,
  type DomainModelDocument,
  type StoryStepAST,
} from '@evidence-poc/evidence-schema';
import { jsonValuesEqual } from '@evidence-poc/evidence-cel';
import { createDomainGraph, type DomainGraph } from '../model/graph.js';
import { parseResponsePath } from './responsePath.js';
import { fieldFor } from '../delivery/fieldOrigin.js';
import { capabilityRequirements } from '../delivery/capabilities.js';
import {
  exampleCapabilityResults,
  storyResponseAssertions,
} from './capabilityExamples.js';
import { createFulfillmentRuntime } from '../runtime/fulfillmentRuntime.js';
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
  expect?: StoryStepAST['expect'],
) {
  const fields = graph
    .attributesOf(entityRef)
    .map((attr) => fieldFor(attr, graph, entityRef));
  const contracts = capabilityRequirements(graph, fields);
  return {
    callerInputs: Object.fromEntries(
      fields
        .filter((f) => f.reason === 'caller' && Object.hasOwn(values, f.name))
        .map((f) => [f.name, values[f.name]]),
    ),
    injectedCapabilityResults: exampleCapabilityResults(
      contracts,
      values,
      expect,
    ),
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
  const fixtureGaps: string[] = [];
  for (const fixture of resolveStoryFixtures(model, flowId)) {
    if (
      !isCreatableDomainParticipant(
        graph.getEntity(fixture.workObjectRef),
        entities,
      )
    )
      throw new Error(`Unknown fixture work object at '${fixture.ref}'`);
    const res = runtime.dispatch({
      entityRef: fixture.workObjectRef,
      ...exampleInputs(graph, fixture.workObjectRef, fixture.values),
      parentInstanceIds: parents(fixture.dependsOn, fixture.pathParameters),
      asOf: fixture.asOf ?? steps[0]!.asOf,
      actingRoleRef: fixture.actorRef ?? steps[0]!.actorRef,
      injectedInstanceId: fixture.ref,
    });
    if (!res.ok) fixtureGaps.push(`领域前提 ${fixture.ref}：${res.message}`);
  }
  const readSources = new Map<string, string>();
  return steps.map((step, index) => {
    if (!isStoryWorkObject(graph.getEntity(step.workObjectRef)))
      throw new Error(`Unknown work object at '${step.ref}'`);
    const parentInstanceIds = parents(step.basedOn, step.pathParameters).map(
      (ref) => readSources.get(ref) ?? ref,
    );
    runtime.advanceClock(step.asOf);
    const isRead = step.expectedStatus === 200;
    const sources = isRead
      ? new Map(
          parentInstanceIds
            .flatMap((id) => [runtime.get(id), ...runtime.ancestors(id)])
            .filter((f) => !!f && f.entityRef === step.workObjectRef)
            .map((f) => [f!.instanceId, f!]),
        )
      : undefined;
    const existing = sources?.size === 1 ? [...sources.values()][0] : undefined;
    if (existing) readSources.set(step.ref, existing.instanceId);
    const res = isRead
      ? existing
        ? {
            ok: true as const,
            status: 200,
            instance: existing,
            ruleOutcomes: [],
          }
        : {
            ok: false as const,
            status: 404,
            message: '找不到唯一的前置实例。',
            ruleOutcomes: [],
            failedRuleRef: undefined,
            code: 'resource.missing',
          }
      : runtime.dispatch({
          entityRef: step.workObjectRef,
          actingRoleRef: step.actorRef,
          asOf: step.asOf,
          injectedInstanceId: step.ref,
          parentInstanceIds,
          ...exampleInputs(graph, step.workObjectRef, step.values, step.expect),
          ...(step.inputs && { callerInputs: step.inputs }),
        });
    const gaps = index === 0 ? [...fixtureGaps] : [];
    const expected = step.expectedStatus ?? (res.ok ? res.status : 201);
    if (expected !== res.status)
      gaps.push(
        `预期 HTTP ${expected}，实际 ${res.status}。${res.ok ? '模型缺少对应前置守卫规则。' : res.message}`,
      );
    const values = res.ok ? res.instance.values : {};
    if (res.ok)
      for (const [name, value] of Object.entries(step.values))
        if (!jsonValuesEqual(values[name], value))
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
    const contracts = step.expect?.capabilityError
      ? capabilityRequirements(
          graph,
          graph
            .attributesOf(step.workObjectRef)
            .map((attr) => fieldFor(attr, graph, step.workObjectRef)),
        )
      : [];
    for (const [path, assertion] of Object.entries(
      storyResponseAssertions(step.expect, contracts),
    )) {
      const actual = parseResponsePath(path).reduce<unknown>(
        (value, key) =>
          value && typeof value === 'object' && Object.hasOwn(value, key)
            ? Reflect.get(value, key)
            : undefined,
        payload,
      );
      if (!jsonValuesEqual(actual, assertion))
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
