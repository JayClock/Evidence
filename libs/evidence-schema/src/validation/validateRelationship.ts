import { decisionRequestRef } from '../model/rule.js';
import type { DomainModelDocument } from '../model/document.js';
import type { indexDomainHierarchies } from '../queries/domainHierarchy.js';
import {
  isChannelEvidence,
  isNegotiationReference,
} from '../queries/channelNegotiation.js';
import {
  ownerContextOf,
  entitySignature,
  isContractContext,
  isContractEntity,
  isPreContractContext,
  isEvidenceMoment,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  type EntityAST,
} from '../model/entity.js';
import type { RelationshipAST } from '../model/relationship.js';
import {
  addIssue,
  entityOf,
  entityPath,
  type IssueContext,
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
    case 'domain':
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
      (target.category === 'participant' && target.contextRef !== undefined) ||
      (target.category === 'role' && target.kind !== 'party')
    );
  }
  return (
    source.category === 'participant' &&
    source.kind === 'thing' &&
    target.category === 'participant' &&
    source.contextRef !== undefined &&
    source.contextRef === target.contextRef
  );
}

export function isAllowedSignsEndpoints(
  source: EntityAST,
  target: EntityAST,
): boolean {
  return (
    source.category === 'evidence' &&
    source.kind === 'proposal' &&
    isContractEntity(target)
  );
}

/** A proposal signs across the channel boundary into the contract context. */
export function signingContextsOf(
  edge: RelationshipAST,
  resolve: (id: string) => EntityAST | undefined,
): { contractContextId: string; channelId: string } | undefined {
  if (edge.kind !== 'signs' || (edge.flowKind ?? 'primary') !== 'primary')
    return;
  const proposal = resolve(edge.sourceRef);
  const contract = resolve(edge.targetRef);
  if (!proposal || !contract || !isAllowedSignsEndpoints(proposal, contract))
    return;
  const channelId = ownerContextOf(proposal);
  const contractContextId = ownerContextOf(contract);
  if (
    channelId &&
    contractContextId &&
    isPreContractContext(resolve(channelId)) &&
    isContractContext(resolve(contractContextId))
  )
    return { contractContextId, channelId };
  return undefined;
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
  if (isChannelEvidence(source) && isContractEntity(target)) {
    yield {
      code: 'relationship.references.endpoints',
      message:
        'Use a signs relationship from a terminal Proposal to sign a Contract.',
    };
    return;
  }
  if (
    isContractEntity(source) &&
    (isChannelEvidence(target) ||
      (targetContext !== undefined &&
        isPreContractContext(resolve(targetContext))))
  ) {
    yield {
      code: 'relationship.references.crossContext',
      message:
        'A Contract cannot reference evidence in a Pre-contract Context; use a signs relationship from a terminal Proposal.',
    };
    return;
  }
  const negotiating = isChannelEvidence(source) && isChannelEvidence(target);
  if (negotiating) {
    if (sourceContext !== targetContext) {
      yield {
        code: 'relationship.references.crossContext',
        message:
          'Negotiating evidence must share one Pre-contract Context or both be unassigned.',
      };
    }
    if (
      source.kind === target.kind ||
      (edge.flowKind ?? 'primary') !== 'primary'
    ) {
      yield {
        code: 'relationship.references.endpoints',
        message:
          'Negotiation must alternate RFP and Proposal and is not a breach response.',
      };
    }
    return;
  }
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
  if (target.category === 'participant') {
    const owner =
      targetContext === undefined ? undefined : resolve(targetContext);
    if (owner?.category !== 'context' || owner.kind !== 'domain') {
      yield {
        code: 'relationship.references.endpoints',
        message:
          'A reference to a participant resource requires its ownership by a Domain Context.',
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
  if (targetContext === undefined) return;
  if (
    sourceContext !== undefined &&
    sourceContext !== targetContext &&
    source.category === 'evidence' &&
    target.category !== 'participant' &&
    !isFulfillmentConfirmation(target) &&
    entitySignature(target) !== 'evidence.other_evidence'
  ) {
    yield {
      code: 'relationship.references.crossContext',
      message: 'unsupported cross-context references relationship.',
    };
  }
}

function validateDomainHierarchies(
  document: DomainModelDocument,
  index: ModelIndex,
  ctx: IssueContext,
  hierarchyOf: ReturnType<typeof indexDomainHierarchies>,
): void {
  for (const context of document.entities) {
    if (context.category !== 'context' || context.kind !== 'domain') continue;
    const { parents } = hierarchyOf(context);
    const active = new Set<string>();
    const visited = new Set<string>();
    const cyclic = new Set<string>();
    function visit(start: string): void {
      if (visited.has(start)) return;
      const stack: { ref: string; candidates?: Iterator<string> }[] = [];
      const enter = (ref: string) => {
        active.add(ref);
        stack.push({ ref, candidates: parents.get(ref)?.values() });
      };
      enter(start);
      while (stack.length) {
        const { ref, candidates } = stack[stack.length - 1]!;
        const next = candidates?.next();
        if (!next || next.done) {
          active.delete(ref);
          visited.add(ref);
          stack.pop();
        } else if (active.has(next.value)) {
          cyclic.add(next.value);
        } else if (!visited.has(next.value)) {
          enter(next.value);
        }
      }
    }
    for (const [ref, candidates] of parents) {
      if (candidates.size > 1)
        addIssue(
          ctx,
          'entity.domainHierarchy.ambiguousParent',
          entityPath(index, ref),
          `Domain participant '${ref}' has multiple aggregate parents. Declare it in rootRefs to give it an independent URI.`,
          ref,
        );
      visit(ref);
    }
    for (const ref of cyclic)
      addIssue(
        ctx,
        'entity.domainHierarchy.cycle',
        entityPath(index, ref),
        `Domain participant '${ref}' is in an aggregate reference cycle.`,
        ref,
      );
  }
}

export const validateRelationships = (
  document: DomainModelDocument,
  index: ModelIndex,
  ctx: IssueContext,
  hierarchyOf: ReturnType<typeof indexDomainHierarchies>,
): void => {
  const seenPairs = new Set<string>();
  const resolve = (id: string) => entityOf(index, id);
  for (const [position, edge] of document.relationships.entries()) {
    const path: Path = ['relationships', position];
    const source = resolve(edge.sourceRef);
    const target = resolve(edge.targetRef);
    if (edge.breachRuleRef !== undefined) {
      const rule = index.rules.get(edge.breachRuleRef);
      if (
        rule?.kind !== 'breach' ||
        decisionRequestRef(rule) !== edge.targetRef
      )
        addIssue(
          ctx,
          'relationship.breachRuleRef',
          [...path, 'breachRuleRef'],
          `Expected a breach rule for request '${edge.targetRef}', got '${edge.breachRuleRef}'.`,
          edge.id,
        );
    }
    if (edge.kind === 'plays_role' || edge.kind === 'signs') {
      const pair = `${edge.kind}:${edge.sourceRef}>${edge.targetRef}`;
      if (seenPairs.has(pair))
        addIssue(
          ctx,
          edge.kind === 'signs'
            ? 'relationship.signs.duplicate'
            : 'relationship.playsRole.duplicate',
          path,
          edge.kind === 'signs'
            ? 'This Proposal already signs this Contract.'
            : 'This player already plays this Role.',
          edge.id,
        );
      seenPairs.add(pair);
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
    } else if (edge.kind === 'signs') {
      if (!isAllowedSignsEndpoints(source, target))
        addIssue(
          ctx,
          'relationship.signs.endpoints',
          path,
          'Only a Proposal can sign a Contract.',
          edge.id,
        );
      else if (!signingContextsOf(edge, resolve))
        addIssue(
          ctx,
          'relationship.signs.crossContext',
          path,
          'A signs relationship must link a Proposal in a Pre-contract Context to a Contract in a Contract Context.',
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
        'Evidence can reference Evidence, a Domain participant or a non-party Role. Things can reference participants in the same Domain Context.',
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
  validateDomainHierarchies(document, index, ctx, hierarchyOf);

  const predecessors = new Map<
    string,
    { edge: RelationshipAST; position: number }[]
  >();
  const continued = new Set<string>();
  for (const [position, edge] of document.relationships.entries()) {
    if (!isNegotiationReference(edge, resolve)) continue;
    const edges = predecessors.get(edge.sourceRef) ?? [];
    edges.push({ edge, position });
    predecessors.set(edge.sourceRef, edges);
    continued.add(edge.targetRef);
  }
  const active = new Set<string>();
  const seen = new Set<string>();
  function visit(id: string) {
    if (seen.has(id)) return;
    seen.add(id);
    active.add(id);
    for (const { edge, position } of predecessors.get(id) ?? []) {
      if (active.has(edge.targetRef)) {
        addIssue(
          ctx,
          'relationship.negotiation.cycle',
          ['relationships', position],
          'Channel negotiation references must be acyclic.',
          edge.id,
        );
      } else visit(edge.targetRef);
    }
    active.delete(id);
  }
  for (const id of predecessors.keys()) visit(id);
  for (const [position, edge] of document.relationships.entries()) {
    if (edge.kind === 'signs' && continued.has(edge.sourceRef)) {
      addIssue(
        ctx,
        'relationship.signing.nonTerminal',
        ['relationships', position],
        'Only a terminal Proposal can sign a Contract, not an earlier round.',
        edge.id,
      );
    }
  }
};
