import type { prefixValidation } from './prefixValidation.js';
import {
  isAttributeSourceReference,
  type StoryCallFrame,
} from '@evidence/schema';
import type { BoundStoryFlow, BoundStoryStep } from '@evidence/api/delivery';
import {
  matchesRuleBinding,
  type DomainGraph,
  type FlowPrefixProgress,
  type StoryStateChangeObservation,
} from '@evidence/model-core';
import {
  AcceptanceCompileError,
  type AcceptanceRuleFailure,
  acceptanceDependenciesOf,
  resolveDerivationRule,
  storyStepValueIssues,
  storyStepValueGap,
  type StoryReadinessGapKind,
} from './storyCompiler.js';
import type { projectStory } from './storyCompiler.js';

export type { StoryReadinessGapKind } from './storyCompiler.js';
export type StepAcceptanceStatus =
  | 'compiled'
  | 'fragment'
  | 'frontier'
  | 'waiting_upstream';
export type StoryGapCategory = 'modeling' | 'example';

export function categoryOfReadinessGap(
  kind: StoryReadinessGapKind,
): StoryGapCategory {
  switch (kind) {
    case 'missing_as_of':
    case 'missing_required_input':
    case 'missing_required_observation':
    case 'invalid_example_attribute':
      return 'example';
    default:
      return 'modeling';
  }
}

export interface StoryReadinessGap {
  readonly storyId: string;
  readonly stepId: string;
  readonly stepSequence: number;
  readonly entityId: string;
  readonly fieldName?: string;
  readonly callStack?: readonly StoryCallFrame[];
  readonly kind: StoryReadinessGapKind;
  readonly category: StoryGapCategory;
  readonly message: string;
  readonly ruleFailure?: AcceptanceRuleFailure;
}

export interface StoryStepReadiness {
  readonly stepKey?: string;
  readonly stepId: string;
  readonly stepSequence: number;
  readonly status: StepAcceptanceStatus;
  readonly callStack?: readonly StoryCallFrame[];
  readonly ownGaps: readonly StoryReadinessGap[];
  readonly stateChanges?: readonly StoryStateChangeObservation[];
}

export interface StoryReadinessReport {
  readonly storyId: string;
  readonly totalSteps: number;
  readonly template?: true;
  readonly compiledPrefixLength: number;
  readonly fullyReady: boolean;
  readonly frontierStepId?: string;
  readonly frontierStepSequence?: number;
  readonly frontierCategory?: StoryGapCategory;
  readonly modelingReadyPrefixLength: number;
  readonly steps: readonly StoryStepReadiness[];
}

export function toFlowPrefixProgress(
  report: StoryReadinessReport,
): FlowPrefixProgress {
  return {
    compiledCount: report.compiledPrefixLength,
    totalCount: report.totalSteps,
    frontierStepSequence: report.frontierStepSequence,
    frontierCategory: report.frontierCategory,
    modelingReadyPrefixLength: report.modelingReadyPrefixLength,
  };
}

/** The shape of the causal facts is known before their example values are. */
function causalEntityRefsOf(story: BoundStoryFlow) {
  const refs = new Map(
    [...story.fixtures, ...story.steps.map(({ source }) => source)].map(
      (item) => [item.ref, item],
    ),
  );
  return (step: (typeof story.steps)[number]['source']) => {
    const visited = new Set(acceptanceDependenciesOf(step));
    const entityRefs = [step.workObjectRef];
    for (const ref of visited) {
      const prior = refs.get(ref);
      if (!prior) {
        const input = story.inputEntities?.get(ref);
        if (input && input !== step.workObjectRef) entityRefs.push(input);
        continue;
      }
      for (const parent of acceptanceDependenciesOf(prior)) visited.add(parent);
      // The compiler uses the current receipt instead of earlier instances of its type.
      if (prior.workObjectRef !== step.workObjectRef)
        entityRefs.push(prior.workObjectRef);
    }
    return entityRefs;
  };
}

function gapOf(
  storyId: string,
  step: BoundStoryStep,
  kind: StoryReadinessGapKind,
  message: string,
  fieldName?: string,
  callStack = step.source.callStack,
): StoryReadinessGap {
  return {
    storyId,
    stepId: step.stepId,
    stepSequence: step.sequence,
    entityId: step.workObjectRef,
    kind,
    category: categoryOfReadinessGap(kind),
    message,
    ...(fieldName !== undefined && { fieldName }),
    ...(callStack && { callStack }),
  };
}

function hasCausalOrder(story: BoundStoryFlow, limit: number): boolean {
  const refs = new Set<string>();
  for (const source of [
    ...story.fixtures,
    ...story.steps.slice(0, limit).map((step) => step.source),
  ]) {
    if (
      refs.has(source.ref) ||
      acceptanceDependenciesOf(source).some((ref) => !refs.has(ref))
    )
      return false;
    refs.add(source.ref);
  }
  return true;
}

/** Compile a self-contained prefix so captures, observations and polling exclude the suffix. */
export function compileStoryPrefix(
  story: BoundStoryFlow,
  compile: (slice: BoundStoryFlow) => ReturnType<typeof projectStory>,
  hasDetailRoute: (entityId: string) => boolean,
  graph: DomainGraph,
  validatePrefixStep?: ReturnType<typeof prefixValidation>,
) {
  const causalEntityRefs = causalEntityRefsOf(story);
  const gaps = story.steps.map((step) => {
    const { workObjectRef: entityId, route, source } = step;
    const ownGaps: StoryReadinessGap[] = [];
    const add = (
      kind: StoryReadinessGapKind,
      message: string,
      fieldName?: string,
    ) => ownGaps.push(gapOf(story.storyId, step, kind, message, fieldName));
    if (validatePrefixStep) {
      for (const issue of validatePrefixStep(
        step,
        causalEntityRefs(source),
        story.storyId,
      ))
        add('invalid_model_dependency', issue.message);
    }
    if (!route && (!step.slot || step.bindingError)) {
      const message =
        step.bindingError ?? 'No delivery route for this receipt.';
      add(
        message.startsWith('requires preceding')
          ? 'missing_causal_dependency'
          : 'unbound_route',
        message,
      );
    } else if (route) {
      if (!route.responses.some(({ status }) => status === step.expectedStatus))
        add(
          'unbound_route',
          `status ${step.expectedStatus} is not declared by ${route.id}`,
        );
      if (step.expectedStatus === 202 && !hasDetailRoute(entityId))
        add('unbound_route', 'accepted request needs a detail route');
      const causalEntities = causalEntityRefs(source);
      if (route.method === 'POST') {
        for (const field of route.serviceValues) {
          if (!field.required || field.capability) continue;
          const origin = graph.attribute(route.entityRef, field.name)?.source;
          // Participant subjects can also be supplied as instance IDs in the body.
          if (
            isAttributeSourceReference(origin) &&
            graph.getEntity(origin.entityRef)?.category === 'evidence' &&
            !causalEntities.includes(origin.entityRef)
          )
            add(
              'missing_causal_dependency',
              `missing upstream reference '${origin.entityRef}.${origin.attribute}' for '${field.name}'`,
              field.name,
            );
        }
      }
      // Check rule bindings without evaluating CEL against missing or invented samples.
      if (route.derived.length) {
        for (const field of route.derived) {
          const rule = resolveDerivationRule(graph, route, field);
          if (!rule) {
            add(
              'unresolvable_derivation',
              `missing derivation for '${field.name}'`,
              field.name,
            );
            continue;
          }
          for (const [alias, binding] of Object.entries(rule.bindings)) {
            if (!('ref' in binding) || binding.cardinality === 'many') continue;
            const count = causalEntities.filter((ref) =>
              matchesRuleBinding(graph, ref, binding.ref),
            ).length;
            if (count !== 1)
              add(
                'unresolvable_derivation',
                `${rule.id}: binding '${alias}' requires one '${binding.ref}' example, found ${count}.`,
                field.name,
              );
          }
        }
      }
    }
    if (!source.asOf && !step.slot)
      add('missing_as_of', '尚未设定本步模拟演练时点（asOf）。');
    // Report sample gaps even when an earlier step prevents rule evaluation.
    for (const { kind, name, message } of storyStepValueIssues(
      graph,
      entityId,
      source.values,
    ))
      add(storyStepValueGap(kind), message, name);
    return ownGaps;
  });
  const firstStaticGap = gaps.findIndex((ownGaps) => ownGaps.length);
  const limit = firstStaticGap === -1 ? gaps.length : firstStaticGap;
  let compiled: ReturnType<typeof projectStory> | undefined;
  let compiledPrefixLength = story.template ? limit : 0;
  let failure: { error: unknown } | undefined;
  if (!story.template && limit > 0) {
    // With unique, backward dependencies, any failed prefix stays failed when extended.
    // Keep sequential trials for unresolved or non-causal draft data.
    const causal = hasCausalOrder(story, limit);
    let upper = limit + 1;
    let candidate = causal ? limit : 1;
    while (candidate > compiledPrefixLength && candidate < upper) {
      try {
        compiled = compile({
          ...story,
          steps: story.steps.slice(0, candidate),
        });
        compiledPrefixLength = candidate;
      } catch (error) {
        failure = { error };
        upper = candidate;
      }
      candidate = causal
        ? Math.floor((compiledPrefixLength + upper) / 2)
        : compiledPrefixLength + 1;
    }
  }
  if (failure) {
    const { error } = failure;
    if (!(error instanceof AcceptanceCompileError)) throw error;
    const step = story.steps[compiledPrefixLength]!;
    gaps[compiledPrefixLength]!.push({
      ...gapOf(
        story.storyId,
        step,
        error.kind,
        error.ref === step.ref ? error.reason : `${error.ref}: ${error.reason}`,
        error.fieldName,
        error.callStack ??
          story.steps.find(({ ref }) => ref === error.ref)?.callStack,
      ),
      ...(error.ruleFailure && { ruleFailure: error.ruleFailure }),
    });
  }
  const steps = story.steps.map((step, index): StoryStepReadiness => {
    const stateChanges = compiled?.stateChanges?.get(step.ref);
    return {
      stepKey: step.ref,
      stepId: step.stepId,
      stepSequence: step.sequence,
      ...(step.source.callStack && { callStack: step.source.callStack }),
      status:
        index < compiledPrefixLength
          ? story.template
            ? 'fragment'
            : 'compiled'
          : index === compiledPrefixLength
            ? 'frontier'
            : 'waiting_upstream',
      ...(stateChanges && { stateChanges }),
      ownGaps: gaps[index]!.toSorted(
        (a, b) =>
          Number(a.category === 'example') - Number(b.category === 'example'),
      ),
    };
  });
  const frontier = steps[compiledPrefixLength];
  const firstModelingGap = steps.findIndex(({ ownGaps }) =>
    ownGaps.some(({ category }) => category === 'modeling'),
  );
  const readiness: StoryReadinessReport = {
    storyId: story.storyId,
    totalSteps: steps.length,
    compiledPrefixLength: story.template ? 0 : compiledPrefixLength,
    ...(story.template && { template: true }),
    modelingReadyPrefixLength:
      firstModelingGap === -1 ? steps.length : firstModelingGap,
    fullyReady: frontier === undefined,
    ...(frontier && {
      frontierStepId: frontier.stepId,
      frontierStepSequence: frontier.stepSequence,
      frontierCategory: frontier.ownGaps[0]?.category,
    }),
    steps,
  };
  return { ...compiled, readiness };
}
