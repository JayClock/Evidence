import type { analyzeEntityFocusFacts } from '@evidence/model-core';

type NextQuestion =
  | 'clarify_channel_response'
  | 'clarify_agreement_and_parties'
  | 'clarify_fulfillment'
  | 'clarify_key_data_lineage'
  | 'clarify_time_window'
  | 'clarify_change_point';

export function suggestNextQuestion(
  facts: NonNullable<ReturnType<typeof analyzeEntityFocusFacts>>,
): NextQuestion | undefined {
  if (facts.stage === 'rfp' || facts.stage === 'proposal') {
    return facts.hasRelatedNegotiationRound
      ? undefined
      : 'clarify_channel_response';
  }
  if (facts.isTerminalHandoff) return undefined;
  if (facts.stage === 'contract' && facts.parties.length < 2)
    return 'clarify_agreement_and_parties';
  if (facts.stage !== 'fulfillment') return undefined;

  if (facts.hasUnresolvedKeyDataLineage) return 'clarify_key_data_lineage';
  if (
    facts.fulfillments.length === 0 ||
    facts.fulfillments.some(({ confirmations }) => confirmations.length === 0)
  )
    return 'clarify_fulfillment';
  if (
    !facts.contract ||
    facts.parties.length < 2 ||
    facts.hasMissingFulfillmentResponsibility
  )
    return 'clarify_agreement_and_parties';
  if (facts.fulfillments.some(({ deadline }) => deadline === undefined))
    return 'clarify_time_window';
  if (facts.externalConfirmations.length > 0) return 'clarify_change_point';
  return undefined;
}
