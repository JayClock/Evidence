import type {
  EntityAST,
  EvidenceEntityAST,
  EvidenceKind,
  ParticipantEntityAST,
  ParticipantKind,
} from '../entity.js';

export type StoryWorkObjectEntity =
  | EvidenceEntityAST
  | (ParticipantEntityAST & { readonly lifecycle: 'creatable' });

export type StoryWorkObjectKind = EvidenceKind | ParticipantKind;

export function isStoryWorkObject(
  entity: EntityAST | undefined,
  entities: ReadonlyMap<string, EntityAST>,
): entity is StoryWorkObjectEntity {
  if (!entity) return false;
  if (entity.category === 'evidence') return true;
  if (
    entity.category !== 'participant' ||
    entity.lifecycle !== 'creatable' ||
    entity.contextRef === undefined
  )
    return false;

  const owner = entities.get(entity.contextRef);
  return owner?.category === 'context' && owner.kind === 'domain';
}

export function listStoryWorkObjects(
  entities: readonly EntityAST[],
): StoryWorkObjectEntity[] {
  const byId = new Map(entities.map((entity) => [entity.id, entity]));
  return entities.filter((entity) => isStoryWorkObject(entity, byId));
}
