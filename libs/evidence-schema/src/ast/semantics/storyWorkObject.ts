import type {
  EntityAST,
  EvidenceEntityAST,
  EvidenceKind,
  ParticipantEntityAST,
  ParticipantKind,
} from '../entity.js';
import { isDomainParticipant } from './domainParticipant.js';

export type StoryWorkObjectEntity =
  | EvidenceEntityAST
  | (ParticipantEntityAST & { readonly lifecycle: 'creatable' });

export type StoryWorkObjectKind = EvidenceKind | ParticipantKind;

export function isStoryWorkObject(
  entity: EntityAST | undefined,
  entities: ReadonlyMap<string, EntityAST>,
): entity is StoryWorkObjectEntity {
  return (
    entity?.category === 'evidence' ||
    (isDomainParticipant(entity, entities) && entity.lifecycle === 'creatable')
  );
}

export function listStoryWorkObjects(
  entities: readonly EntityAST[],
): StoryWorkObjectEntity[] {
  const byId = new Map(entities.map((entity) => [entity.id, entity]));
  return entities.filter((entity) => isStoryWorkObject(entity, byId));
}
