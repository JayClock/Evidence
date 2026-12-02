/** Stable machine-readable failure reasons for rejected commands. */
export type MutationErrorCode =
  | 'operator.unknown'
  | 'operator.channelForbidden'
  | 'operator.rejected'
  | 'id.invalid'
  | 'id.duplicate'
  | 'entity.notFound'
  | 'entity.immutableField'
  | 'entity.roleContext.kind'
  | 'entity.preContract.anchorRef.kind'
  | 'entity.proposal.anchorRef.conflictWithRfp'
  | 'entity.parentContextRef.kind'
  | 'entity.referenced'
  | 'attribute.notFound'
  | 'attribute.duplicate'
  | 'attribute.referenced'
  | 'attribute.time.missing'
  | 'context.notFound'
  | 'context.notDomain'
  | 'context.notContract'
  | 'context.responsibility'
  | 'context.rootNotAllowed'
  | 'context.rootMissing'
  | 'role.notParty'
  | 'role.notBound'
  | 'participant.contextRef'
  | 'relationship.notFound'
  | 'relationship.endpoint'
  | 'relationship.shape'
  | 'relationship.cardinality'
  | 'relationship.playsRole.duplicate'
  | 'relationship.fulfillment.sameResponsibleRole'
  | 'relationship.references.crossContext'
  | 'relationship.references.endpoints'
  | 'relationship.flowKind'
  | 'relationship.self'
  | 'rule.notFound'
  | 'rule.duplicate'
  | 'rule.referenced'
  | 'rule.context'
  | 'derivation.lineage'
  | 'derivation.alreadyBound';

export class ModelMutationError extends Error {
  readonly code: MutationErrorCode;
  readonly details: readonly string[];

  constructor(
    code: MutationErrorCode,
    message: string,
    details: readonly string[] = [],
  ) {
    super(message);
    this.name = 'ModelMutationError';
    this.code = code;
    this.details = details;
  }
}
