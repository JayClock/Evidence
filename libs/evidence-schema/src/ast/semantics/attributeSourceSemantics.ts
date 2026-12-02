import {
  findAttribute,
  isContractEntity,
  isEvidenceEntity,
  isFulfillmentRequest,
  type AttributeAST,
  type EntityAST,
} from '../entity.js';
import { isDomainParticipant } from './domainParticipant.js';

export interface AttributeSourceIssue {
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
): AttributeSourceIssue | null {
  const { source, derivedByRuleRef, valueType } = attribute;
  if (source === undefined) return null;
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
