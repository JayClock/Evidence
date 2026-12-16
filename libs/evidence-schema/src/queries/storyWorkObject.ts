import type { RelationshipAST } from '../model/relationship.js';
import { isFulfillmentRequest } from '../model/entity.js';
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

export function isTerminalHandoff(
  entityRef: string,
  outgoing: readonly RelationshipAST[],
  resolve: (ref: string) => EntityAST | undefined,
): boolean {
  return outgoing.some(
    (edge) =>
      edge.sourceRef === entityRef &&
      edge.kind === 'references' &&
      edge.flowKind === 'escalation' &&
      edge.terminalRemedyKind !== undefined &&
      isFulfillmentRequest(resolve(edge.targetRef)),
  );
}

export function listStoryWorkObjects(
  entities: readonly EntityAST[],
): StoryWorkObjectEntity[] {
  return entities.filter(isStoryWorkObject);
}
