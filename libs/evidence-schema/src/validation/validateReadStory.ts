import type { DomainModelDocument } from '../model/document.js';
import { addIssue, type IssueContext } from './modelIndex.js';

export function validateReadStories(
  model: DomainModelDocument,
  ctx: IssueContext,
  ids: Set<string>,
) {
  const entities = new Map(model.entities.map((e) => [e.id, e]));
  const providers = new Map(
    [...model.stories, ...(model.domainStories ?? []), ...model.journeys].map(
      (s) => [s.id, s],
    ),
  );
  for (const [i, story] of model.readStories.entries()) {
    const issue = (path: (string | number)[], message: string) =>
      addIssue(
        ctx,
        'readStory.invalid',
        ['readStories', i, ...path],
        message,
        story.id,
      );
    if (ids.has(story.id)) issue(['id'], 'Duplicate story ID.');
    ids.add(story.id);
    if (entities.get(story.primaryContextRef)?.category !== 'context')
      issue(['primaryContextRef'], 'Unknown read context.');
    const prefixes = new Set<string>(),
      sources = new Set<string>();
    for (const [j, p] of (story.prerequisites ?? []).entries()) {
      const owner = providers.get(p.storyId),
        prefix = p.alias ?? p.storyId;
      const steps =
        owner && 'steps' in owner
          ? [
              ...(owner.type === 'story' ? (owner.fixtures ?? []) : []),
              ...owner.steps,
            ]
          : [];
      const end = p.stepId
        ? steps.findIndex((s) => s.id === p.stepId) + 1
        : steps.length;
      if (!owner || prefixes.has(prefix) || (p.stepId && !end))
        issue(['prerequisites', j], `Invalid prerequisite ${prefix}.`);
      prefixes.add(prefix);
      for (const step of steps.slice(0, end)) {
        sources.add(`${prefix}#${step.id}`);
        if (story.prerequisites?.length === 1) sources.add(step.id);
      }
    }
    const seen = new Set<string>(),
      seq = new Set<number>();
    for (const step of [...story.steps].sort(
      (a, b) => a.sequence - b.sequence,
    )) {
      const fail = (msg: string) =>
        issue(['steps', story.steps.indexOf(step)], msg);
      if (seen.has(step.id) || seq.has(step.sequence))
        fail('Duplicate step ID or sequence.');
      const target = entities.get(step.targetEntityRef);
      if (!target || !['participant', 'evidence'].includes(target.category))
        fail('Expected a readable resource.');
      for (const actor of [step.actorRef, ...(step.deniedActorRefs ?? [])])
        if (entities.get(actor)?.category !== 'role')
          fail(`Unknown role ${actor}.`);
      if (step.deniedActorRefs?.includes(step.actorRef))
        fail('A reader cannot also be denied.');
      if (step.sourceStepRef && !sources.has(step.sourceStepRef))
        fail(`Unknown earlier source ${step.sourceStepRef}.`);
      seen.add(step.id);
      seq.add(step.sequence);
      sources.add(step.id);
    }
  }
}
