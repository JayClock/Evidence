import {
  findAttribute,
  isCapabilityRole,
  isContractEntity,
  isEvidenceEntity,
  isFulfillmentRequest,
  type AttributeAST,
  type EntityAST,
} from '../model/entity.js';
import { isDomainParticipant } from '../queries/domainParticipant.js';
import { isChannelEvidence } from '../queries/channelNegotiation.js';

import type { RelationshipAST } from '../model/relationship.js';
import type { ValidationCode } from './errors.js';

export interface AttributeSourceIssue {
  readonly code?: ValidationCode;
  readonly reason: string;
}

/** Check a single source declaration; lineage chains are checked separately. */
export function validateAttributeSource(
  entity: EntityAST,
  attribute: Pick<
    AttributeAST,
    'name' | 'valueType' | 'derivedByRuleRef' | 'source'
  >,
  entities: ReadonlyMap<string, EntityAST>,
  relationships: readonly RelationshipAST[] = [],
): AttributeSourceIssue | null {
  const { source, derivedByRuleRef, valueType } = attribute;
  if (source === undefined) return null;
  if (source.kind === 'capability-output') {
    if (derivedByRuleRef !== undefined)
      return {
        code: 'attribute.capabilitySource.conflict',
        reason: 'A capability output cannot also be derived.',
      };
    const role = entities.get(source.roleRef);
    if (!isCapabilityRole(role))
      return {
        code: 'attribute.capabilitySource.role',
        reason:
          'Capability source must reference a domain or third-party role.',
      };
    if (
      entity.category !== 'evidence' ||
      !(
        entity.callbackRoleRefs?.includes(role.id) ||
        relationships.some(
          (edge) =>
            edge.kind === 'references' &&
            edge.sourceRef === entity.id &&
            edge.targetRef === role.id,
        )
      )
    )
      return {
        code: 'attribute.capabilitySource.unlinked',
        reason: `Evidence must reference capability role '${role.key}'.`,
      };
    const operation = role.capabilities?.find(
      (op) => op.name === source.operation,
    );
    const output = operation?.outputs.find(
      (field) => field.name === source.output,
    );
    if (!output)
      return {
        code: 'attribute.capabilitySource.unresolved',
        reason: `Unknown capability output '${role.key}.${source.operation}.${source.output}'.`,
      };
    if (output.valueType !== valueType)
      return {
        code: 'attribute.capabilitySource.type',
        reason:
          'Capability output and attribute must declare the same value type.',
      };
    return null;
  }
  if (derivedByRuleRef !== undefined) {
    return { reason: 'A direct source conflicts with the derivation rule.' };
  }
  if (!('entityRef' in source)) {
    if (source.kind === 'request-input') {
      return isFulfillmentRequest(entity)
        ? null
        : {
            reason:
              "'request-input' must be declared on a Fulfillment Request.",
          };
    }
    return entity.category === 'evidence' &&
      (entity.kind === 'fulfillment_confirmation' ||
        entity.kind === 'other_evidence')
      ? null
      : {
          reason:
            "'result-fact' must be declared on a Fulfillment Confirmation or Other Evidence.",
        };
  }

  const provider = entities.get(source.entityRef);
  if (
    source.kind === 'preceding-evidence' &&
    isContractEntity(entity) &&
    provider?.category === 'context' &&
    provider.kind === 'pre_contract'
  ) {
    const bases = relationships.flatMap((edge) => {
      if (
        edge.sourceRef !== entity.id ||
        edge.kind !== 'references' ||
        (edge.flowKind ?? 'primary') !== 'primary'
      )
        return [];
      const basis = entities.get(edge.targetRef);
      return isChannelEvidence(basis) && basis.contextRef === provider.id
        ? [basis]
        : [];
    });
    if (
      bases.length &&
      bases.every((basis) => {
        const input = findAttribute(basis, source.attribute);
        return (
          input &&
          (input.valueType === undefined ||
            valueType === undefined ||
            input.valueType === valueType)
        );
      })
    )
      return null;
    return {
      reason:
        'A channel source must provide a matching attribute on every linked signing basis in that channel.',
    };
  }
  const input = findAttribute(provider, source.attribute);
  const providerPath = `${source.entityRef}#${source.attribute}`;
  if (input === undefined)
    return { reason: `Unknown source attribute '${providerPath}'.` };

  const validProvider =
    source.kind === 'contract-term'
      ? isContractEntity(provider)
      : source.kind === 'domain-source'
        ? isDomainParticipant(provider, entities)
        : isEvidenceEntity(provider) && provider.id !== entity.id;
  if (!validProvider) {
    return {
      reason: `'${providerPath}' is not a valid ${source.kind} provider.`,
    };
  }
  if (
    valueType !== undefined &&
    input.valueType !== undefined &&
    valueType !== input.valueType
  ) {
    return {
      reason:
        'A direct source must have the same value type; use a derivation for a conversion.',
    };
  }
  return null;
}
