import type { RefinementCtx } from 'zod';
import type { DomainModelDocument } from '../document.js';
import {
  entitySignature,
  isContractContext,
  isContractEntity,
  isDomainComponent,
  isEvidenceMoment,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type EntityAST,
} from '../entity.js';
import type { RelationshipAST } from '../relationship.js';
import {
  addIssue,
  entityOf,
  ownerContextOf,
  type ModelIndex,
  type Path,
} from './modelIndex.js';

export function isAllowedPlaysRoleEndpoints(
  source: EntityAST,
  target: EntityAST,
): boolean {
  if (target.category !== 'role') return false;
  switch (target.kind) {
    case 'party':
      return source.category === 'participant' && source.kind === 'party';
    case 'domain':
      return isDomainComponent(source);
    case 'context':
      return isContractContext(source) && source.id !== target.contextRef;
    case 'evidence':
      return (
        (isEvidenceMoment(source) &&
          source.contextRef !== undefined &&
          source.contextRef !== target.contextRef) ||
        (source.category === 'role' &&
          source.kind === 'context' &&
          source.contextRef === target.contextRef)
      );
    case 'third_party':
      return false;
  }
}

export function isAllowedReferenceEndpoints(
  source: EntityAST,
  target: EntityAST,
): boolean {
  if (source.category === 'evidence') {
    return (
      target.category === 'evidence' ||
      entitySignature(target) === 'participant.thing' ||
      (target.category === 'role' && target.kind !== 'party')
    );
  }
  return (
    source.category === 'participant' &&
    source.kind === 'thing' &&
    target.category === 'participant' &&
    target.kind === 'thing' &&
    source.contextRef !== undefined &&
    source.contextRef === target.contextRef
  );
}

interface ReferenceIssue {
  code:
    | 'relationship.cardinality'
    | 'relationship.references.endpoints'
    | 'relationship.references.crossContext'
    | 'relationship.fulfillment.sameResponsibleRole';
  message: string;
}

/** Additional constraints on a reference between eligible endpoints. */
export function* referenceConstraintIssues(
  edge: RelationshipAST,
  source: EntityAST,
  target: EntityAST,
  resolve: (id: string) => EntityAST | undefined,
): Iterable<ReferenceIssue> {
  const sourceContext = ownerContextOf(source);
  const targetContext = ownerContextOf(target);
  const confirmsRequest =
    isFulfillmentConfirmation(source) && isFulfillmentRequest(target);
  if (
    confirmsRequest &&
    source.responsibleRoleRef !== undefined &&
    source.responsibleRoleRef === target.responsibleRoleRef
  ) {
    yield {
      code: 'relationship.fulfillment.sameResponsibleRole',
      message:
        'A Fulfillment Confirmation and its Request must have different responsible Party Roles.',
    };
  }
  if (source.category === 'participant') {
    const owner =
      sourceContext === undefined ? undefined : resolve(sourceContext);
    if (owner?.category !== 'context' || owner.kind !== 'domain') {
      yield {
        code: 'relationship.references.endpoints',
        message:
          'A reference between Things requires one shared Domain Context.',
      };
    }
  }
  if (edge.terminalRemedyKind !== undefined) {
    if (
      !isFulfillmentRequest(target) ||
      source.category !== 'evidence' ||
      source.kind !== 'other_evidence' ||
      (source.stage !== undefined && source.stage !== 'fulfillment')
    ) {
      yield {
        code: 'relationship.references.endpoints',
        message:
          'A terminal remedy must link hand-off Evidence to the breached Fulfillment Request.',
      };
      return;
    }
    if (sourceContext !== targetContext) {
      yield {
        code: 'relationship.references.crossContext',
        message:
          'Terminal hand-off and breached request must share one Contract Context or both be unassigned.',
      };
    }
    return;
  }
  if (
    entitySignature(source) === 'evidence.proposal' &&
    entitySignature(target) === 'evidence.rfp'
  ) {
    if (sourceContext !== targetContext) {
      yield {
        code: 'relationship.references.crossContext',
        message:
          'Proposal and RFP must share one Pre-contract Context or both be unassigned.',
      };
    }
    if (edge.flowKind !== undefined && edge.flowKind !== 'primary') {
      yield {
        code: 'relationship.references.endpoints',
        message: 'A Proposal can answer an RFP, but is not a breach response.',
      };
    }
    return;
  }
  if (
    confirmsRequest ||
    (edge.flowKind === 'breach_compensation' &&
      isFulfillmentRequest(source) &&
      isFulfillmentRequest(target))
  ) {
    if (sourceContext !== targetContext) {
      yield {
        code: 'relationship.references.crossContext',
        message:
          'Fulfillment members must share one Contract Context or both be unassigned.',
      };
    }
    return;
  }
  if (target.category === 'role' && target.kind !== 'evidence') {
    if (
      edge.sourceCardinality !== undefined ||
      edge.targetCardinality !== undefined
    )
      yield {
        code: 'relationship.cardinality',
        message: 'A reference to a boundary Role cannot declare cardinality.',
      };
    if (sourceContext !== targetContext)
      yield {
        code: 'relationship.references.crossContext',
        message: 'Evidence must reference a boundary Role in its own Context.',
      };
    return;
  }
  if (sourceContext === undefined || targetContext === undefined) return;
  if (
    isContractEntity(source) &&
    target.category === 'evidence' &&
    (target.kind === 'proposal' || target.kind === 'rfp')
  ) {
    const preContractContext = resolve(targetContext);
    if (
      preContractContext?.category !== 'context' ||
      preContractContext.parentContextRef !== sourceContext
    ) {
      yield {
        code: 'relationship.references.crossContext',
        message:
          'Pre-contract Context must bind its parentContextRef to the referencing Contract Context.',
      };
    }
    return;
  }
  if (
    sourceContext !== targetContext &&
    source.category === 'evidence' &&
    entitySignature(target) !== 'participant.thing' &&
    !isFulfillmentConfirmation(target) &&
    entitySignature(target) !== 'evidence.other_evidence'
  ) {
    yield {
      code: 'relationship.references.crossContext',
      message: 'unsupported cross-context references relationship.',
    };
  }
}

export const validateRelationships = (
  document: DomainModelDocument,
  index: ModelIndex,
  ctx: RefinementCtx,
): void => {
  const seenPlaysRole = new Set<string>();
  const resolve = (id: string) => entityOf(index, id);
  for (const [position, edge] of document.relationships.entries()) {
    const path: Path = ['relationships', position];
    const source = resolve(edge.sourceRef);
    const target = resolve(edge.targetRef);
    if (edge.kind === 'plays_role') {
      const pair = `${edge.sourceRef}>${edge.targetRef}`;
      if (seenPlaysRole.has(pair))
        addIssue(
          ctx,
          'relationship.playsRole.duplicate',
          path,
          'This player already plays this Role.',
          edge.id,
        );
      seenPlaysRole.add(pair);
    }
    if (source === undefined)
      addIssue(
        ctx,
        'relationship.endpoint.unresolved',
        [...path, 'sourceRef'],
        `unknown sourceRef '${edge.sourceRef}'.`,
        edge.id,
      );
    if (target === undefined)
      addIssue(
        ctx,
        'relationship.endpoint.unresolved',
        [...path, 'targetRef'],
        `unknown targetRef '${edge.targetRef}'.`,
        edge.id,
      );
    if (source === undefined || target === undefined) continue;
    if (source.id === target.id) {
      addIssue(
        ctx,
        'relationship.self',
        path,
        'self relationships are not allowed.',
        edge.id,
      );
    } else if (isContractEntity(source) && isContractEntity(target)) {
      addIssue(
        ctx,
        'relationship.contractPair',
        path,
        'Contract must not connect directly to Contract.',
        edge.id,
      );
    } else if (edge.kind === 'plays_role') {
      if (isAllowedPlaysRoleEndpoints(source, target)) continue;
      if (
        source.category === 'evidence' &&
        !isEvidenceMoment(source) &&
        entitySignature(target) === 'role.evidence'
      ) {
        addIssue(
          ctx,
          'relationship.playsRole.momentOnly',
          path,
          `Evidence playing '${target.label}' must be a moment; '${source.label}' is an interval.`,
          edge.id,
        );
      } else {
        addIssue(
          ctx,
          'relationship.playsRole.endpoints',
          path,
          `Invalid plays_role endpoints: ${entitySignature(source)} '${source.id}' and ${entitySignature(target)} '${target.id}'.`,
          edge.id,
        );
      }
    } else if (!isAllowedReferenceEndpoints(source, target)) {
      addIssue(
        ctx,
        'relationship.references.endpoints',
        path,
        'Evidence can reference Evidence, a Thing or a non-party Role. Things can reference Things in the same Domain Context.',
        edge.id,
      );
    } else {
      for (const issue of referenceConstraintIssues(
        edge,
        source,
        target,
        resolve,
      )) {
        addIssue(ctx, issue.code, path, issue.message, edge.id);
      }
    }
  }
};
