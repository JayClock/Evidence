import type { StoryCallFrame } from '@evidence/schema';
import type { BoundStoryFlow } from '@evidence/api/delivery';
import { matchesRuleBinding, type DomainGraph } from '@evidence/model-core';
import {
  AcceptanceCompileError,
  resolveDerivationRule,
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
}

export interface StoryStepReadiness {
  readonly stepId: string;
  readonly stepSequence: number;
  readonly status: StepAcceptanceStatus;
  readonly callStack?: readonly StoryCallFrame[];
  readonly ownGaps: readonly StoryReadinessGap[];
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

/** The shape of the causal facts is known before their example values are. */
function causalEntityRefsOf(story: BoundStoryFlow) {
  const refs = new Map(
    [...story.fixtures, ...story.steps.map(({ source }) => source)].map(
      (item) => [item.ref, item],
    ),
  );
  const deps = (
    item:
      | (typeof story.fixtures)[number]
      | (typeof story.steps)[number]['source'],
  ) => [
    ...('basedOn' in item ? item.basedOn : item.dependsOn),
    ...Object.values(item.pathParameters ?? {}).map(({ stepRef }) => stepRef),
  ];
  return (step: (typeof story.steps)[number]['source']) => {
    const visited = new Set(deps(step));
    const entityRefs = [step.workObjectRef];
    for (const ref of visited) {
      const prior = refs.get(ref);
      if (!prior) {
        const input = story.inputEntities?.get(ref);
        if (input && input !== step.workObjectRef) entityRefs.push(input);
        continue;
      }
      for (const parent of deps(prior)) visited.add(parent);
      // The compiler uses the current receipt instead of earlier instances of its type.
      if (prior.workObjectRef !== step.workObjectRef)
        entityRefs.push(prior.workObjectRef);
    }
    return entityRefs;
  };
}

/** A candidate can only be attempted after every preceding candidate succeeded.
 * Recompile the slice so captures, observations and async polling never reference its suffix.
 */
export function compileStoryPrefix(
  story: BoundStoryFlow,
  compile: (slice: BoundStoryFlow) => ReturnType<typeof projectStory>,
  invalidAttributes: ReadonlyMap<string, readonly string[]>,
  hasDetailRoute: (entityId: string) => boolean,
  graph: DomainGraph,
) {
  const rules = new Map(graph.rules().map((rule) => [rule.id, rule]));
  const causalEntityRefs = causalEntityRefsOf(story);
  let compiled: ReturnType<typeof projectStory> | undefined;
  let compiledPrefixLength = 0;
  const steps = story.steps.map((step, index): StoryStepReadiness => {
    const {
      stepId,
      sequence: stepSequence,
      workObjectRef: entityId,
      route,
      source,
    } = step;
    const ownGaps: StoryReadinessGap[] = [];
    const add = (
      kind: StoryReadinessGapKind,
      message: string,
      fieldName?: string,
      callStack = source.callStack,
    ) =>
      ownGaps.push({
        storyId: story.storyId,
        stepId,
        stepSequence,
        entityId,
        kind,
        category: categoryOfReadinessGap(kind),
        message,
        ...(fieldName !== undefined && { fieldName }),
        ...(callStack && { callStack }),
      });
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
      // Check rule bindings without evaluating CEL against missing or invented samples.
      if (route.derived.length) {
        const causalEntities = causalEntityRefs(source);
        for (const field of route.derived) {
          const rule = resolveDerivationRule(rules, route, field);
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
    const invalidFields = new Set(
      invalidAttributes.get(`${step.storyId}#${stepId}`),
    );
    if (route) {
      const output = new Set(route.outputFields.map(({ name }) => name));
      for (const field of Object.keys(source.values))
        if (!output.has(field)) invalidFields.add(field);
    }
    for (const field of invalidFields)
      add(
        'invalid_example_attribute',
        `unknown or invalid example attribute '${field}'`,
        field,
      );
    // Missing POST inputs are sample gaps, not CEL evaluation errors. Detect
    // them even when an earlier step prevents evaluating this step's rules.
    if (route?.method === 'POST')
      for (const field of route.fields)
        if (
          field.required &&
          !Object.hasOwn(source.values, field.name) &&
          !invalidFields.has(field.name)
        )
          add(
            'missing_required_input',
            `missing required input '${field.name}'`,
            field.name,
          );
    if (index === compiledPrefixLength && ownGaps.length === 0) {
      try {
        if (!story.template)
          compiled = compile({
            ...story,
            steps: story.steps.slice(0, index + 1),
          });
        compiledPrefixLength += 1;
      } catch (error) {
        if (!(error instanceof AcceptanceCompileError)) throw error;
        add(
          error.kind,
          error.ref === step.ref
            ? error.reason
            : `${error.ref}: ${error.reason}`,
          error.fieldName,
          error.callStack ??
            story.steps.find(({ ref }) => ref === error.ref)?.callStack,
        );
      }
    }
    return {
      stepId,
      stepSequence,
      ...(source.callStack && { callStack: source.callStack }),
      status:
        index < compiledPrefixLength
          ? story.template
            ? 'fragment'
            : 'compiled'
          : index === compiledPrefixLength
            ? 'frontier'
            : 'waiting_upstream',
      ownGaps: ownGaps.toSorted(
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
      frontierCategory: frontier.ownGaps.some(
        ({ category }) => category === 'modeling',
      )
        ? 'modeling'
        : 'example',
    }),
    steps,
  };
  return { ...compiled, readiness };
}
