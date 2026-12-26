import {
  type RuleExecutionOutcome,
  createDomainGraph,
  resolveStory,
  resolveJourney,
  indexStoryBindings,
  storyEvidenceLocation,
  type StoryBindingDiagnostic,
  type StoryEvidenceEdge,
  type StoryEvidenceLocation,
} from '@evidence/model-core';
import {
  isDomainParticipant,
  isStoryWorkObject,
  type DomainModelDocument,
  equalJsonData,
} from '@evidence/schema';

import { readResponsePath } from './responsePath.js';
import { createStoryReplay } from './storyReplay.js';
import type { DynamicAffordance, RequestTransition } from '../runtime/types.js';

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
  const replay = createStoryReplay(graph, steps[0]!.asOf!);
  const bindings = indexStoryBindings(graph, {
    flowId,
    ...(journey && { journey: true }),
    fixtures,
    steps,
  });
  const fixtureGaps: string[] = [];
  for (const fixture of fixtures) {
    if (!isDomainParticipant(graph.getEntity(fixture.workObjectRef), entities))
      throw new Error(`Unknown fixture work object at '${fixture.ref}'`);
    try {
      replay.seedFixture(fixture);
    } catch (error) {
      fixtureGaps.push(
        `领域前提 ${fixture.ref}：${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  return steps.map((step, index) => {
    if (!isStoryWorkObject(graph.getEntity(step.workObjectRef)))
      throw new Error(`Unknown work object at '${step.ref}'`);
    const {
      result: res,
      dependencies,
      parentInstanceIds,
      instanceId,
      issues,
      diagnosticRoute,
    } = replay.dispatchStep(step);
    const location = storyEvidenceLocation(step);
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
          instances: replay.instances,
          currentInstanceId: instanceId,
        }),
      }),
      status: res.status,
      ...(!res.ok &&
        res.failedRuleRef && { rejectedByRuleRef: res.failedRuleRef }),
      gaps,
      nextAffordances: source
        ? replay.runtime.affordancesOf(source, step.actorRef, step.asOf)
        : [],
    };
  });
}
