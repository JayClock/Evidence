import type { RefinementCtx } from 'zod';
import type { DomainModelDocument } from '../document.js';
import { isEvidenceMoment, type EntityAST } from '../entity.js';
import {
  addIssue,
  entityOf,
  ownerContextOf,
  signatureOf,
  type ModelIndex,
  type Path,
} from './modelIndex.js';

const PLAYS_ROLE_PAIRS = new Set([
  'participant.party>role.party',
  'participant.party>role.third_party',
  'participant.thing>role.domain',
]);

const isPlaysRolePair = (source: EntityAST, target: EntityAST): boolean =>
  PLAYS_ROLE_PAIRS.has(`${signatureOf(source)}>${signatureOf(target)}`) ||
  (source.category === 'context' && signatureOf(target) === 'role.context') ||
  (isEvidenceMoment(source) && signatureOf(target) === 'role.evidence');

export const validateRelationships = (
  document: DomainModelDocument,
  index: ModelIndex,
  ctx: RefinementCtx,
): void => {
  for (const [position, relationship] of document.relationships.entries()) {
    const path = ['relationships', position] as Path;
    const source = entityOf(index, relationship.sourceRef);
    const target = entityOf(index, relationship.targetRef);
    if (source === undefined) {
      addIssue(
        ctx,
        'relationship.endpoint.unresolved',
        [...path, 'sourceRef'],
        `unknown sourceRef '${relationship.sourceRef}'.`,
        relationship.id,
      );
    }
    if (target === undefined) {
      addIssue(
        ctx,
        'relationship.endpoint.unresolved',
        [...path, 'targetRef'],
        `unknown targetRef '${relationship.targetRef}'.`,
        relationship.id,
      );
    }
    if (source === undefined || target === undefined) continue;
    if (relationship.sourceRef === relationship.targetRef) {
      addIssue(
        ctx,
        'relationship.self',
        path,
        'self relationships are not allowed.',
        relationship.id,
      );
      continue;
    }
    if (
      signatureOf(source) === 'evidence.contract' &&
      signatureOf(target) === 'evidence.contract'
    ) {
      addIssue(
        ctx,
        'relationship.contractPair',
        path,
        'Contract must not connect directly to Contract.',
        relationship.id,
      );
      continue;
    }

    if (relationship.kind === 'plays_role') {
      if (!isPlaysRolePair(source, target)) {
        if (
          source.category === 'evidence' &&
          !isEvidenceMoment(source) &&
          signatureOf(target) === 'role.evidence'
        ) {
          addIssue(
            ctx,
            'relationship.playsRole.momentOnly',
            path,
            `Evidence Role '${target.label}' can only be played by a moment Evidence; '${source.label}' is an interval.`,
            relationship.id,
          );
        } else {
          addIssue(
            ctx,
            'relationship.playsRole.endpoints',
            path,
            'invalid plays_role direction or endpoint types.',
            relationship.id,
          );
        }
      } else if (
        source.category === 'evidence' &&
        signatureOf(target) === 'role.evidence' &&
        ownerContextOf(source) === ownerContextOf(target)
      ) {
        addIssue(
          ctx,
          'relationship.playsRole.endpoints',
          path,
          'Evidence Role player must come from another Context.',
          relationship.id,
        );
      }
      continue;
    }

    const sourceContext = ownerContextOf(source);
    const targetContext = ownerContextOf(target);
    if (relationship.terminalRemedyKind !== undefined) {
      if (
        signatureOf(target) !== 'evidence.fulfillment_request' ||
        source.category !== 'evidence' ||
        source.kind !== 'other_evidence' ||
        (source.stage !== undefined && source.stage !== 'fulfillment')
      ) {
        addIssue(
          ctx,
          'relationship.references.endpoints',
          path,
          'A terminal remedy must link hand-off Evidence to the breached Fulfillment Request.',
          relationship.id,
        );
      } else if (sourceContext !== targetContext) {
        addIssue(
          ctx,
          'relationship.references.crossContext',
          path,
          'Terminal hand-off and breached request must share one Contract Context or both be unassigned.',
          relationship.id,
        );
      }
      continue;
    }
    const contractToProposal =
      signatureOf(source) === 'evidence.contract' &&
      signatureOf(target) === 'evidence.proposal';
    const evidenceToThing =
      source.category === 'evidence' &&
      signatureOf(target) === 'participant.thing';
    const proposalAnswersRfp =
      signatureOf(source) === 'evidence.proposal' &&
      signatureOf(target) === 'evidence.rfp';
    if (proposalAnswersRfp) {
      if (sourceContext !== targetContext) {
        addIssue(
          ctx,
          'relationship.references.crossContext',
          path,
          'Proposal and RFP must share one Pre-contract Context or both be unassigned.',
          relationship.id,
        );
      }
      if (
        relationship.flowKind !== undefined &&
        relationship.flowKind !== 'primary'
      ) {
        addIssue(
          ctx,
          'relationship.references.endpoints',
          path,
          'A Proposal can answer an RFP, but is not a breach response.',
          relationship.id,
        );
      }
      continue;
    }
    const sameContractRequired =
      (signatureOf(source) === 'evidence.fulfillment_confirmation' &&
        signatureOf(target) === 'evidence.fulfillment_request') ||
      (relationship.flowKind === 'breach_compensation' &&
        signatureOf(source) === 'evidence.fulfillment_request' &&
        signatureOf(target) === 'evidence.fulfillment_request');
    if (sameContractRequired && sourceContext !== targetContext) {
      addIssue(
        ctx,
        'relationship.references.crossContext',
        path,
        'Fulfillment members must share one Contract Context or both be unassigned.',
        relationship.id,
      );
    }
    if (
      sourceContext !== undefined &&
      targetContext !== undefined &&
      sourceContext !== targetContext &&
      !contractToProposal &&
      !evidenceToThing &&
      !sameContractRequired &&
      !(
        source.category === 'evidence' &&
        target.category === 'evidence' &&
        ['fulfillment_confirmation', 'other_evidence'].includes(target.kind)
      )
    ) {
      addIssue(
        ctx,
        'relationship.references.crossContext',
        path,
        'unsupported cross-context references relationship.',
        relationship.id,
      );
    }
    if (
      contractToProposal &&
      sourceContext !== undefined &&
      targetContext !== undefined
    ) {
      const proposalContext = entityOf(index, targetContext);
      if (
        proposalContext?.category !== 'context' ||
        proposalContext.parentContextRef !== sourceContext
      ) {
        addIssue(
          ctx,
          'relationship.references.crossContext',
          path,
          'Proposal Context must bind its parentContextRef to the referencing Contract Context.',
          relationship.id,
        );
      }
    }
    if (
      source.category === 'evidence' &&
      !evidenceToThing &&
      target.category !== 'evidence' &&
      signatureOf(target) !== 'role.evidence'
    ) {
      addIssue(
        ctx,
        'relationship.references.endpoints',
        path,
        'Evidence references must target a Thing, Evidence or Evidence Role.',
        relationship.id,
      );
    }
  }
};
