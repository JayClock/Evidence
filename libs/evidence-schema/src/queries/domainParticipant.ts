import type { EntityAST, ParticipantEntityAST } from '../model/entity.js';

/** A participant resource is owned by a Domain Context, regardless of kind. */
export function isDomainParticipant(
  entity: EntityAST | undefined,
  entities: Pick<ReadonlyMap<string, EntityAST>, 'get'>,
): entity is ParticipantEntityAST & { readonly contextRef: string } {
  if (entity?.category !== 'participant' || entity.contextRef === undefined)
    return false;
  const owner = entities.get(entity.contextRef);
  return owner?.category === 'context' && owner.kind === 'domain';
}
