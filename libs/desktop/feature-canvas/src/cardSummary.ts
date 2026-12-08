import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import {
  type DomainModelDocument,
  isEvidenceEntity,
  type TerminalRemedyKind,
} from '@evidence-poc/evidence-schema';

export interface CardSummary {
  responsibility: string | null;
  responsibilityRef: string | null;
  /** The concrete party that signs or stamps this evidence, if one is known. */
  partyBadge: PartyBadge | null;
  subjectMatters: readonly { id: string; label: string }[];
  compensation: boolean;
  terminalRemedies: readonly TerminalRemedyKind[];
  attributes: readonly {
    name: string;
    label: string;
    valueType: string | undefined;
    key: boolean;
    derived?: boolean;
  }[];
  remainingAttributes: number;
  keyDataCount: number;
  rules: string[];
}

/**
 * Who signs a card, shown as a badge instead of a drawn line.
 *
 * A model separates the responsibility (a Role) from the player (a Party). The
 * role is a stable socket; the party is the organisation that actually stamps
 * the document. Drawing the player as an edge crowds a board with lines that
 * carry no business meaning beyond "this organisation signed it", so the card
 * states it in its own corner.
 */
export interface PartyBadge {
  /** Every party that plays the responsible role, ordered by ID. */
  participants: readonly { id: string; label: string }[];
  /** Label of the first player; the rest are counted, not spelled out. */
  label: string;
  total: number;
}

/** A view of explicit model facts, not another source of editable metadata. */
export const summarizeCards = (
  document: DomainModelDocument,
  graph = createDomainGraph(document),
): ReadonlyMap<string, CardSummary> => {
  const rulesByEntity = new Map<string, Set<string>>();
  for (const rule of document.rules) {
    const refs = new Set([
      ...Object.values(rule.bindings).flatMap((binding) =>
        'ref' in binding ? [binding.ref] : [],
      ),
      ...(rule.target ? [rule.target.entityRef] : []),
    ]);
    for (const ref of refs) {
      const ids = rulesByEntity.get(ref) ?? new Set<string>();
      ids.add(rule.id);
      rulesByEntity.set(ref, ids);
    }
  }
  const compensationIds = new Set<string>();
  const terminalRemedies = new Map<string, Set<TerminalRemedyKind>>();
  for (const { request } of graph.fulfillmentPairs()) {
    for (const outcome of graph.breachOutcomesOf(request.id)) {
      if (outcome.kind === 'compensation_pair') {
        compensationIds.add(outcome.compensation.request.id);
        for (const confirmation of outcome.compensation.confirmations) {
          compensationIds.add(confirmation.id);
        }
      } else {
        const kinds = terminalRemedies.get(outcome.handoff.id) ?? new Set();
        kinds.add(outcome.remedyKind);
        terminalRemedies.set(outcome.handoff.id, kinds);
      }
    }
  }

  return new Map(
    document.entities.map((entity) => {
      const ref = isEvidenceEntity(entity)
        ? (entity.responsibleRoleRef ?? null)
        : null;
      // A Contract states both sides; a one-signer badge would hide the other.
      const participants =
        ref === null || entity.kind === 'contract'
          ? []
          : graph.partiesOfRole(ref).map(({ id, label }) => ({ id, label }));
      const first = participants[0];
      const attributes = [...(entity.attributes ?? [])].sort(
        (left, right) =>
          Number(right.keyData === true) - Number(left.keyData === true),
      );
      const ruleIds = new Set(rulesByEntity.get(entity.id));
      for (const attribute of attributes) {
        if (
          attribute.derivedByRuleRef &&
          graph.getRule(attribute.derivedByRuleRef)
        )
          ruleIds.add(attribute.derivedByRuleRef);
      }
      return [
        entity.id,
        {
          responsibility:
            ref === null ? null : (graph.getEntity(ref)?.label ?? null),
          responsibilityRef: ref,
          partyBadge: first
            ? { participants, label: first.label, total: participants.length }
            : null,
          subjectMatters: graph
            .subjectMattersOf(entity.id)
            .map(({ id, label }) => ({ id, label })),
          compensation: compensationIds.has(entity.id),
          terminalRemedies: [...(terminalRemedies.get(entity.id) ?? [])],
          attributes: attributes.slice(0, 3).map((attribute) => ({
            name: attribute.name,
            label: attribute.label,
            valueType: attribute.valueType,
            derived: !!attribute.derivedByRuleRef,
            key: attribute.keyData === true,
          })),
          remainingAttributes: Math.max(0, attributes.length - 3),
          keyDataCount: attributes.filter(
            (attribute) => attribute.keyData === true,
          ).length,
          rules: [...ruleIds].map((id) => graph.getRule(id)!.label),
        },
      ];
    }),
  );
};
