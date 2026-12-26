import type { EntityPlacementIssue } from '@evidence/model-core';
import type { RelationshipAST } from '@evidence/schema';
import type { ToolFailureTarget } from '../toolRecovery.js';

export type MutationIssueLocation = {
  objectRef: string;
  field?: readonly (string | number)[];
  contextRef?: string;
  candidates?: readonly string[];
  relationship?: RelationshipAST;
};

/** Stable machine-readable failure reasons for rejected commands. */
export type MutationErrorCode =
  | EntityPlacementIssue['code']
  | 'operator.unknown'
  | 'transaction.invalidSource'
  | 'flowRename.sourceNotFound'
  | 'flowRename.generatedSource'
  | 'flowRename.unchanged'
  | 'flowRename.idTaken'
  | 'flowRename.stalePreview'
  | 'transaction.stale'
  | 'operator.rejected'
  | 'input.required'
  | 'id.invalid'
  | 'id.duplicate'
  | 'key.duplicate'
  | 'manifest.entryContextRefs.duplicate'
  | 'entity.notFound'
  | 'entity.immutableField'
  | 'entity.referenced'
  | 'attribute.notFound'
  | 'attribute.duplicate'
  | 'attribute.referenced'
  | 'attribute.source'
  | 'attribute.time.missing'
  | 'context.notFound'
  | 'context.notContract'
  | 'context.responsibility'
  | 'context.rootNotAllowed'
  | 'context.rootMissing'
  | 'role.capability.forbidden'
  | 'role.capability.notFound'
  | 'role.capability.referenced'
  | 'role.notParty'
  | 'relationship.notFound'
  | 'relationship.endpoint'
  | 'relationship.shape'
  | 'relationship.cardinality'
  | 'relationship.playsRole.duplicate'
  | 'relationship.fulfillment.sameResponsibleRole'
  | 'relationship.references.crossContext'
  | 'relationship.negotiation.cycle'
  | 'relationship.signs.endpoints'
  | 'relationship.signs.crossContext'
  | 'relationship.signs.duplicate'
  | 'relationship.signing.nonTerminal'
  | 'relationship.references.endpoints'
  | 'relationship.flowKind'
  | 'relationship.self'
  | 'story.notFound'
  | 'journey.notFound'
  | 'flow.notFound'
  | 'rule.notFound'
  | 'rule.duplicate'
  | 'rule.referenced'
  | 'rule.celInvalid'
  | 'rule.context'
  | 'derivation.lineage'
  | 'derivation.alreadyBound';

export class ModelMutationError extends Error {
  readonly code: MutationErrorCode;
  readonly details: readonly string[];
  readonly location?: MutationIssueLocation;
  readonly target?: ToolFailureTarget;

  constructor(
    code: MutationErrorCode,
    message: string,
    details: readonly string[] = [],
    subject?: MutationIssueLocation | ToolFailureTarget,
  ) {
    super(message);
    this.name = 'ModelMutationError';
    this.code = code;
    this.details = details;
    if (subject) {
      if ('kind' in subject) this.target = subject;
      else this.location = subject;
    }
  }
}
