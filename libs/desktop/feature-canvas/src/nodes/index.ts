import type { CanvasNodeType } from '@evidence/canvas-interaction';
import { contractContextStrategy } from './context/ContractContextNode';
import { domainContextStrategy } from './context/DomainContextNode';
import { preContractContextStrategy } from './context/PreContractContextNode';
import { contractStrategy } from './evidence/ContractNode';
import { fulfillmentConfirmationStrategy } from './evidence/FulfillmentConfirmationNode';
import { fulfillmentRequestStrategy } from './evidence/FulfillmentRequestNode';
import { otherEvidenceStrategy } from './evidence/OtherEvidenceNode';
import { proposalStrategy } from './evidence/ProposalNode';
import { rfpStrategy } from './evidence/RfpNode';
import { partyParticipantStrategy } from './participant/PartyParticipantNode';
import { thingParticipantStrategy } from './participant/ThingParticipantNode';
import { contextRoleStrategy } from './role/ContextRoleNode';
import { domainRoleStrategy } from './role/DomainRoleNode';
import { evidenceRoleStrategy } from './role/EvidenceRoleNode';
import { partyRoleStrategy } from './role/PartyRoleNode';
import { thirdPartyRoleStrategy } from './role/ThirdPartyRoleNode';
import { collapsedContextStrategy } from './virtual/CollapsedContextNode';
import {
  buildReactFlowNodeTypes,
  type CanvasNodeStrategy,
  type CanvasNodeStrategyManifest,
} from './registry';

export const NODE_STRATEGY_MANIFEST = {
  'virtual.collapsed_context': collapsedContextStrategy,
  'context.contract': contractContextStrategy,
  'context.pre_contract': preContractContextStrategy,
  'context.domain': domainContextStrategy,
  'evidence.rfp': rfpStrategy,
  'evidence.proposal': proposalStrategy,
  'evidence.fulfillment_request': fulfillmentRequestStrategy,
  'evidence.contract': contractStrategy,
  'evidence.fulfillment_confirmation': fulfillmentConfirmationStrategy,
  'evidence.other_evidence': otherEvidenceStrategy,
  'role.party': partyRoleStrategy,
  'role.domain': domainRoleStrategy,
  'role.third_party': thirdPartyRoleStrategy,
  'role.context': contextRoleStrategy,
  'role.evidence': evidenceRoleStrategy,
  'participant.party': partyParticipantStrategy,
  'participant.thing': thingParticipantStrategy,
} satisfies CanvasNodeStrategyManifest;

export const NODE_TYPES = buildReactFlowNodeTypes(NODE_STRATEGY_MANIFEST);

export function getNodeStrategy(
  type: string | undefined,
): CanvasNodeStrategy | undefined {
  if (type === undefined || !Object.hasOwn(NODE_STRATEGY_MANIFEST, type))
    return undefined;
  return NODE_STRATEGY_MANIFEST[type as CanvasNodeType];
}
