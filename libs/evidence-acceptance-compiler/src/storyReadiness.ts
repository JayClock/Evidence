import type { BoundStoryFlow } from '@evidence/api/delivery';
import {
  AcceptanceCompileError,
  type StoryReadinessGapKind,
} from './storyCompiler.js';
import type { projectStory } from './storyCompiler.js';

export type { StoryReadinessGapKind } from './storyCompiler.js';
export type StepAcceptanceStatus = 'compiled' | 'frontier' | 'waiting_upstream';

export interface StoryReadinessGap {
  readonly storyId: string;
  readonly stepId: string;
  readonly stepSequence: number;
  readonly entityId: string;
  readonly fieldName?: string;
  readonly kind: StoryReadinessGapKind;
  readonly message: string;
}

export interface StoryStepReadiness {
  readonly stepId: string;
  readonly stepSequence: number;
  readonly status: StepAcceptanceStatus;
  readonly ownGaps: readonly StoryReadinessGap[];
}

export interface StoryReadinessReport {
  readonly storyId: string;
  readonly totalSteps: number;
  readonly compiledPrefixLength: number;
  readonly fullyReady: boolean;
  readonly frontierStepId?: string;
  readonly frontierStepSequence?: number;
  readonly steps: readonly StoryStepReadiness[];
}

/** A candidate can only be attempted after every preceding candidate succeeded.
 * Recompile the slice so captures, observations and async polling never reference its suffix.
 */
export function compileStoryPrefix(
  story: BoundStoryFlow,
  compile: (slice: BoundStoryFlow) => ReturnType<typeof projectStory>,
  invalidAttributes: ReadonlyMap<string, readonly string[]>,
  hasDetailRoute: (entityId: string) => boolean,
) {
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
    ) =>
      ownGaps.push({
        storyId: story.storyId,
        stepId,
        stepSequence,
        entityId,
        kind,
        message,
        ...(fieldName !== undefined && { fieldName }),
      });
    if (!source.asOf) add('missing_as_of', '请补充本步业务时点（asOf）。');
    if (!route) {
      const message =
        step.bindingError ?? 'No delivery route for this receipt.';
      add(
        message.startsWith('requires preceding')
          ? 'missing_causal_dependency'
          : 'unbound_route',
        message,
      );
    } else if (step.expectedStatus === 202 && !hasDetailRoute(entityId))
      add('unbound_route', 'accepted request needs a detail route');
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
    if (index === compiledPrefixLength && ownGaps.length === 0) {
      try {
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
        );
      }
    }
    // Surface independent missing inputs even when this step is waiting on an earlier one.
    if (compiledPrefixLength <= index && route?.method === 'POST')
      for (const field of route.fields)
        if (
          field.required &&
          !Object.hasOwn(source.values, field.name) &&
          !ownGaps.some((gap) => gap.fieldName === field.name)
        )
          add(
            'missing_required_input',
            `missing required input '${field.name}'`,
            field.name,
          );
    return {
      stepId,
      stepSequence,
      status:
        index < compiledPrefixLength
          ? 'compiled'
          : index === compiledPrefixLength
            ? 'frontier'
            : 'waiting_upstream',
      ownGaps,
    };
  });
  const frontier = steps[compiledPrefixLength];
  const readiness: StoryReadinessReport = {
    storyId: story.storyId,
    totalSteps: steps.length,
    compiledPrefixLength,
    fullyReady: frontier === undefined,
    ...(frontier && {
      frontierStepId: frontier.stepId,
      frontierStepSequence: frontier.stepSequence,
    }),
    steps,
  };
  return { ...compiled, readiness };
}
