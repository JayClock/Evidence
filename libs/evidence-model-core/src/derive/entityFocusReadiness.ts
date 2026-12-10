import type { DomainGraph } from '../model/graph.js';
import {
  buildKeyDataLedger,
  type KeyDataEntry,
} from '../keyData/keyDataLedger.js';
import {
  hasDeclaredLineage,
  quantitativeKeyDataKind,
} from '../keyData/quantitativeKeyData.js';
import {
  isContextEntity,
  isEvidenceEntity,
  isFulfillmentConfirmation,
  isPartyRole,
  timeAttributeOf,
  type EvidenceEntityAST,
} from '@evidence/schema';

type NextQuestion =
  | 'clarify_channel_response'
  | 'clarify_agreement_and_parties'
  | 'clarify_fulfillment'
  | 'clarify_key_data_lineage'
  | 'clarify_time_window'
  | 'clarify_change_point';

const named = ({ id, label }: { id: string; label: string }) => ({ id, label });
const fulfillmentMoment = (entity: EvidenceEntityAST) => ({
  ...named(entity),
  responsibleRoleRef: entity.responsibleRoleRef,
});

/** Graph facts and one suggested question, never an interview state or gate. */
export const analyzeEntityFocusReadiness = (
  graph: DomainGraph,
  entityId: string,
  keyData?: readonly KeyDataEntry[],
) => {
  const entity = graph.getEntity(entityId);
  if (!isEvidenceEntity(entity)) return null;
  const stage = graph.evidenceStageOf(entity);
  const owner =
    entity.contextRef === undefined
      ? undefined
      : graph.getEntity(entity.contextRef);
  const context = isContextEntity(owner) ? owner : undefined;
  const contract =
    entity.kind === 'contract'
      ? entity
      : context?.kind === 'contract'
        ? graph.rootContractOf(context.id)
        : undefined;
  const roles =
    context?.kind === 'pre_contract'
      ? graph.entitiesInContext(context.id)
      : (contract?.roleRefs ?? []).map((id) => graph.getEntity(id));
  const parties = roles
    .filter(isPartyRole)
    .filter(({ contextRef }) => contextRef === context?.id)
    .map((role) => ({
      ...named(role),
      participantRefs: graph.partiesOfRole(role.id).map(({ id }) => id),
    }));
  const outgoing = graph.outgoing(entity.id);
  const channelEvidence = new Set([entity.id]);
  if (entity.kind === 'other_evidence' && context?.kind === 'pre_contract') {
    for (const edge of outgoing) {
      if (edge.kind === 'references') channelEvidence.add(edge.targetRef);
    }
  }
  const negotiationRounds =
    context?.kind === 'pre_contract'
      ? graph
          .negotiationRounds(context.id)
          .map(({ evidence, predecessors, responses, signingContracts }) => ({
            evidence: named(evidence),
            predecessorRefs: predecessors.map(({ id }) => id),
            responseRefs: responses.map(({ id }) => id),
            signingContractRefs: signingContracts.map(({ id }) => id),
          }))
      : [];
  const channelResponses =
    stage === 'rfp' || stage === 'proposal'
      ? graph
          .preContractPairs()
          .flatMap(({ rfp, proposals }) =>
            rfp.contextRef === entity.contextRef &&
            (channelEvidence.has(rfp.id) ||
              proposals.some(({ id }) => channelEvidence.has(id)))
              ? [{ rfp: named(rfp), proposals: proposals.map(named) }]
              : [],
          )
      : [];
  const pairs =
    stage === 'fulfillment'
      ? graph
          .fulfillmentPairs()
          .filter(
            ({ request, confirmations, proofs }) =>
              request.id === entity.id ||
              confirmations.some(({ id }) => id === entity.id) ||
              proofs.some(({ id }) => id === entity.id),
          )
      : [];
  const fulfillments = pairs.map(({ request, confirmations }) => ({
    request: fulfillmentMoment(request),
    deadline: timeAttributeOf(request, 'deadline'),
    confirmations: confirmations.map(fulfillmentMoment),
    breachOutcomes: graph.breachOutcomesOf(request.id).map((branch) => ({
      kind: branch.kind,
      condition: branch.edge.notes,
      ...(branch.kind === 'compensation_pair'
        ? { requestRef: branch.compensation.request.id }
        : { handoffRef: branch.handoff.id, remedyKind: branch.remedyKind }),
    })),
  }));
  const subjectMatters = graph.subjectMattersOf(entity.id).map(named);
  const isTerminalHandoff = outgoing.some(
    (edge) =>
      edge.flowKind === 'escalation' && edge.terminalRemedyKind !== undefined,
  );
  const socketIds =
    entity.contextRef === undefined
      ? new Set<string>()
      : new Set(
          graph.socketRolesInContext(entity.contextRef).map(({ id }) => id),
        );
  const referenced = outgoing
    .filter(
      ({ kind, flowKind }) =>
        kind === 'references' &&
        (flowKind === undefined || flowKind === 'primary'),
    )
    .map(({ targetRef }) => targetRef);
  const socketRoleRefs = referenced.filter((id) => socketIds.has(id));
  const externalConfirmations =
    isFulfillmentConfirmation(entity) && entity.contextRef !== undefined
      ? referenced
          .map((id) => graph.getEntity(id))
          .filter(isFulfillmentConfirmation)
          .filter(
            ({ contextRef }) =>
              contextRef !== undefined && contextRef !== entity.contextRef,
          )
          .map(named)
      : [];

  let suggestedNextStep: NextQuestion | undefined;
  if (stage === 'rfp' || stage === 'proposal') {
    if (
      !negotiationRounds.some(
        ({ evidence, predecessorRefs, responseRefs, signingContractRefs }) =>
          channelEvidence.has(evidence.id) &&
          predecessorRefs.length +
            responseRefs.length +
            signingContractRefs.length >
            0,
      )
    )
      suggestedNextStep = 'clarify_channel_response';
  } else if (!isTerminalHandoff) {
    if (stage === 'contract' && parties.length < 2) {
      suggestedNextStep = 'clarify_agreement_and_parties';
    } else if (stage === 'fulfillment') {
      if (
        entity.attributes?.some(
          (attribute) =>
            quantitativeKeyDataKind(attribute) &&
            !hasDeclaredLineage(attribute),
        ) ||
        (keyData ?? buildKeyDataLedger(graph.document).decisionOwed).some(
          (entry) => entry.entityRef === entity.id && entry.decisionOwed,
        )
      ) {
        suggestedNextStep = 'clarify_key_data_lineage';
      } else if (
        pairs.length === 0 ||
        fulfillments.some(({ confirmations }) => confirmations.length === 0)
      ) {
        suggestedNextStep = 'clarify_fulfillment';
      } else if (
        !contract ||
        parties.length < 2 ||
        fulfillments.some(
          ({ request, confirmations }) =>
            request.responsibleRoleRef === undefined ||
            confirmations.some(
              ({ responsibleRoleRef }) => responsibleRoleRef === undefined,
            ),
        )
      ) {
        suggestedNextStep = 'clarify_agreement_and_parties';
      } else if (fulfillments.some(({ deadline }) => deadline === undefined)) {
        suggestedNextStep = 'clarify_time_window';
      } else if (externalConfirmations.length > 0) {
        suggestedNextStep = 'clarify_change_point';
      }
    }
  }

  return {
    stage: stage ?? null,
    context: context ? { ...named(context), kind: context.kind } : null,
    contract: contract ? named(contract) : null,
    parties,
    negotiationRounds,
    channelResponses,
    fulfillments,
    subjectMatters,
    isTerminalHandoff,
    externalConfirmations,
    socketRoleRefs,
    suggestedNextStep,
  };
};
