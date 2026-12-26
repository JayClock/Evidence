import type { DomainModelDocument } from '../model/document.js';
import { createReadStoryResolver } from '../queries/readStorySources.js';
import { addIssue, type IssueContext } from './modelIndex.js';

export function validateReadStories(
  model: DomainModelDocument,
  ctx: IssueContext,
  ids: Set<string>,
) {
  const entities = new Map(model.entities.map((e) => [e.id, e]));
  const resolveReadStory = createReadStoryResolver(model);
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
    const { steps, prerequisiteIssues } = resolveReadStory(story);
    for (const { index, prefix, reason } of prerequisiteIssues)
      if (reason !== 'needsRebind')
        issue(['prerequisites', index], `Invalid prerequisite ${prefix}.`);
    const seen = new Set<string>(),
      seq = new Set<number>();
    for (const { step, index, source } of steps) {
      const fail = (msg: string) => issue(['steps', index], msg);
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
      if (step.sourceStepRef !== undefined && !source)
        fail(`Unknown earlier source ${step.sourceStepRef}.`);
      seen.add(step.id);
      seq.add(step.sequence);
    }
  }
}
