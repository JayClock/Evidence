import type { DomainModelDocument } from '../model/document.js';
import type { ReadStoryAST, ReadStoryStep } from '../model/readStory.js';

type ReadStorySource =
  | { readonly kind: 'prerequisite'; readonly entityRef: string }
  | { readonly kind: 'read'; readonly index: number };

interface ResolvedReadStoryStep {
  index: number;
  step: Readonly<ReadStoryStep>;
  source: ReadStorySource | undefined;
}

interface ReadStoryPrerequisiteIssue {
  readonly index: number;
  readonly storyId: string;
  readonly prefix: string;
  readonly reason: 'missing' | 'invalid' | 'needsRebind';
}

/** Resolve source references in sequence order while retaining the document's indices. */
export function createReadStoryResolver(
  model: Pick<DomainModelDocument, 'stories' | 'domainStories' | 'journeys'>,
) {
  const providers = new Map(
    [...model.stories, ...(model.domainStories ?? []), ...model.journeys].map(
      (story) => [story.id, story],
    ),
  );

  return (
    story: ReadStoryAST,
  ): {
    readonly steps: readonly Readonly<ResolvedReadStoryStep>[];
    readonly prerequisiteIssues: readonly ReadStoryPrerequisiteIssue[];
  } => {
    const prerequisites = story.prerequisites ?? [];
    const prerequisiteIssues: ReadStoryPrerequisiteIssue[] = [];
    const sources = new Map<string, ReadStorySource>();
    const prefixes = new Set<string>();
    for (const [index, { storyId, stepId, alias }] of prerequisites.entries()) {
      const provider = providers.get(storyId);
      const prefix = alias ?? storyId;
      const duplicate = prefixes.has(prefix);
      prefixes.add(prefix);
      if (!provider || duplicate) {
        prerequisiteIssues.push({
          index,
          storyId,
          prefix,
          reason: provider ? 'invalid' : 'missing',
        });
        continue;
      }
      const steps =
        provider.type === 'story' && provider.fixtures?.length
          ? [...provider.fixtures, ...provider.steps]
          : 'steps' in provider
            ? provider.steps
            : [];
      const end =
        stepId === undefined
          ? steps.length
          : steps.findIndex((step) => step.id === stepId) + 1;
      if (stepId !== undefined && end === 0) {
        prerequisiteIssues.push({ index, storyId, prefix, reason: 'invalid' });
        continue;
      }
      if (provider.type === 'journey' && provider.status === 'NEEDS_REBIND') {
        prerequisiteIssues.push({
          index,
          storyId,
          prefix,
          reason: 'needsRebind',
        });
        continue;
      }
      for (let i = 0; i < end; i++) {
        const step = steps[i]!;
        const source: ReadStorySource = {
          kind: 'prerequisite',
          entityRef:
            'workObjectRef' in step ? step.workObjectRef : step.entityRef,
        };
        sources.set(`${prefix}#${step.id}`, source);
        if (prerequisites.length === 1) sources.set(step.id, source);
      }
    }

    const steps: ResolvedReadStoryStep[] = story.steps.map((step, index) => ({
      index,
      step,
      source: undefined,
    }));
    steps.sort((a, b) => a.step.sequence - b.step.sequence);
    for (const entry of steps) {
      const { id, sourceStepRef } = entry.step;
      if (sourceStepRef !== undefined)
        entry.source = sources.get(sourceStepRef);
      sources.set(id, { kind: 'read', index: entry.index });
    }
    return { steps, prerequisiteIssues };
  };
}
