import type {
  EntityAST,
  EvidenceEntityAST,
  EvidenceKind,
} from '../model/entity.js';

export type StoryWorkObjectEntity = EvidenceEntityAST;

export type StoryWorkObjectKind = EvidenceKind;

export function isStoryWorkObject(
  entity: EntityAST | undefined,
): entity is StoryWorkObjectEntity {
  return entity?.category === 'evidence';
}

export function listStoryWorkObjects(
  entities: readonly EntityAST[],
): StoryWorkObjectEntity[] {
  return entities.filter(isStoryWorkObject);
}
