import type { EntityAST, ParticipantEntityAST } from '../model/entity.js';

/** A participant resource is owned by a Domain Context, regardless of kind. */
export function isDomainParticipant(
  entity: EntityAST | undefined,
  entities: ReadonlyMap<string, EntityAST>,
): entity is ParticipantEntityAST & { readonly contextRef: string } {
  if (entity?.category !== 'participant' || entity.contextRef === undefined)
    return false;
  const owner = entities.get(entity.contextRef);
  return owner?.category === 'context' && owner.kind === 'domain';
}

export function isCreatableDomainParticipant(
  entity: EntityAST | undefined,
  entities: ReadonlyMap<string, EntityAST>,
): entity is ParticipantEntityAST & {
  contextRef: string;
  lifecycle: 'creatable';
} {
  return (
    isDomainParticipant(entity, entities) && entity.lifecycle === 'creatable'
  );
}
