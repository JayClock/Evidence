import type {
  EntityAST,
  EvidenceEntityAST,
  EvidenceKind,
  RoleEntityAST,
} from '../model/entity.js';

export type StoryEvidenceSlot = RoleEntityAST & { kind: 'evidence' };
export type StoryWorkObjectEntity = EvidenceEntityAST | StoryEvidenceSlot;
export type StoryWorkObjectKind = EvidenceKind | StoryEvidenceSlot['kind'];

export function isStoryEvidenceSlot(
  entity: EntityAST | undefined,
): entity is StoryEvidenceSlot {
  return entity?.category === 'role' && entity.kind === 'evidence';
}

export function isStoryWorkObject(
  entity: EntityAST | undefined,
): entity is StoryWorkObjectEntity {
  return entity?.category === 'evidence' || isStoryEvidenceSlot(entity);
}

export function listStoryWorkObjects(
  entities: readonly EntityAST[],
): StoryWorkObjectEntity[] {
  return entities.filter(isStoryWorkObject);
}
