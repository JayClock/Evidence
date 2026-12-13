import type { DomainModelDocument } from '../model/document.js';
import {
  indexAggregateOwnerParties,
  rootedAggregateRefs,
  type indexDomainHierarchies,
  type RootedParticipant,
} from '../queries/domainHierarchy.js';
import { addIssue, type IssueContext } from './modelIndex.js';

export function validateDomainStories(
  document: DomainModelDocument,
  ctx: IssueContext,
  ids: Set<string>,
  hierarchyOf: ReturnType<typeof indexDomainHierarchies>,
) {
  const entities = new Map(
    document.entities.map((entity) => [entity.id, entity]),
  );
  const rooted = new Map<string, RootedParticipant>();
  for (const context of document.entities)
    if (
      context.category === 'context' &&
      context.kind === 'domain' &&
      context.rootRefs
    ) {
      for (const [id, refs] of rootedAggregateRefs(hierarchyOf(context)))
        rooted.set(id, refs);
    }
  for (const [i, entity] of document.entities.entries())
    if (
      entity.category === 'participant' &&
      entity.roleRefs &&
      !rooted.has(entity.id)
    )
      addIssue(
        ctx,
        'entity.domainHierarchy.unrooted',
        ['entities', i, 'roleRefs'],
        'A writable participant needs a unique path to a declared domain root.',
        entity.id,
      );
  const playersByRole = Map.groupBy(
    document.relationships.filter((edge) => edge.kind === 'plays_role'),
    (edge) => edge.targetRef,
  );
  const ownerParties = indexAggregateOwnerParties(document);
  for (const [i, entity] of document.entities.entries()) {
    if (entity.category !== 'participant' || !entity.roleRefs) continue;
    const root = rooted.get(entity.id)?.rootRef;
    for (const [j, role] of entity.roleRefs.entries()) {
      const players = playersByRole.get(role);
      if (
        root &&
        players?.length &&
        !players.some(
          ({ sourceRef }) =>
            sourceRef === root || sourceRef === ownerParties.get(root),
        )
      )
        addIssue(
          ctx,
          'entity.roleRefs.foreign',
          ['entities', i, 'roleRefs', j],
          'An owner role must be played by the aggregate root or its single required local Party.',
          entity.id,
        );
    }
  }
  const domainIds = new Set<string>();
  for (const [i, story] of (document.domainStories ?? []).entries()) {
    const path = ['domainStories', i];
    const issue = (at: (number | string)[], message: string) =>
      addIssue(ctx, 'domainStory.invalid', [...path, ...at], message, story.id);
    if (ids.has(story.id))
      addIssue(
        ctx,
        'id.duplicate',
        [...path, 'id'],
        'Duplicate domain story ID.',
        story.id,
      );
    ids.add(story.id);
    domainIds.add(story.id);
    const context = entities.get(story.contextRef);
    if (
      context?.category !== 'context' ||
      context.kind !== 'domain' ||
      !context.rootRefs?.includes(story.rootEntityRef)
    )
      issue(['rootEntityRef'], 'Expected a root in this domain context.');
    const prior = new Map<string, { entityRef: string; lineage: string[] }>();
    const deleted = new Set<string>();
    for (const [j, step] of story.steps.entries()) {
      const fail = (key: string, message: string) =>
        issue(['steps', j, key], message);
      if (prior.has(step.id)) fail('id', 'Duplicate step ID.');
      const entity = entities.get(step.entityRef),
        role = entities.get(step.actingRoleRef),
        participant = rooted.get(step.entityRef);
      if (
        entity?.category !== 'participant' ||
        entity.contextRef !== story.contextRef ||
        participant?.rootRef !== story.rootEntityRef
      ) {
        fail('entityRef', 'Expected a participant in this aggregate.');
        continue;
      }
      if (
        role?.category !== 'role' ||
        role.kind !== 'party' ||
        role.contextRef !== story.contextRef ||
        (step.operation !== 'read' && !entity.roleRefs?.includes(role.id))
      )
        fail(
          'actingRoleRef',
          'Expected an authorized party role in this domain.',
        );
      const create = step.operation === 'create';
      const key = create ? 'parentStepRef' : 'targetStepRef';
      const needed = create ? participant.parentRef : entity.id;
      const ref = step[key];
      const source = ref ? prior.get(ref) : undefined;
      if (
        (create ? step.targetStepRef : step.parentStepRef) !== undefined ||
        (needed ? source?.entityRef !== needed : ref !== undefined) ||
        source?.lineage.some((id) => deleted.has(id))
      )
        fail(
          key,
          'Expected a live earlier step for the addressed participant.',
        );
      if (
        (step.operation === 'read' || step.operation === 'delete') &&
        Object.keys(step.values ?? {}).length
      )
        fail('values', 'Reads and deletes do not take a request body.');
      const chain = source?.lineage ?? [];
      if (step.operation === 'delete') deleted.add(chain.at(-1) ?? step.id);
      prior.set(step.id, {
        entityRef: entity.id,
        lineage: create ? [...chain, step.id] : chain,
      });
    }
  }
  for (const [i, journey] of document.journeys.entries())
    for (const [j, id] of (journey.prerequisites ?? []).entries())
      if (!domainIds.has(id) || journey.prerequisites!.indexOf(id) !== j)
        addIssue(
          ctx,
          'domainStory.invalid',
          ['journeys', i, 'prerequisites', j],
          'Expected a distinct domain story ID.',
          journey.id,
        );
}
