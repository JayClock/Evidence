import {
  findAttribute,
  isCapabilityRole,
  isContractEntity,
  isEvidenceEntity,
  isPreContractContext,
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

/** Other unresolved direct sources remain advisory during authoring. */
export function contractSourceIssue(
  entity: EntityAST,
  source: AttributeAST['source'],
  entities: Pick<ReadonlyMap<string, EntityAST>, 'get'>,
): AttributeSourceIssue | null {
  if (!isContractEntity(entity) || source?.kind !== 'reference') return null;
  const provider = entities.get(source.entityRef);
  if (
    isPreContractContext(provider) ||
    isChannelEvidence(provider) ||
    (isEvidenceEntity(provider) &&
      provider.contextRef &&
      isPreContractContext(entities.get(provider.contextRef)))
  )
    return {
      reason:
        'A Contract attribute cannot reference a Pre-contract Context or its evidence; copy signing values into the Contract at signing time.',
    };
  return null;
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
  const boundary = contractSourceIssue(entity, source, entities);
  if (boundary) return boundary;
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
  if (source.kind === 'fact') {
    return entity.category === 'evidence' &&
      (entity.kind === 'contract' ||
        entity.kind === 'fulfillment_request' ||
        entity.kind === 'fulfillment_confirmation' ||
        entity.kind === 'other_evidence')
      ? null
      : {
          reason:
            "'fact' must describe a Contract term, Fulfillment Request, Fulfillment Confirmation, or Other Evidence.",
        };
  }

  const provider = entities.get(source.entityRef);
  const input = findAttribute(provider, source.attribute);
  const providerPath = `${source.entityRef}#${source.attribute}`;
  if (input === undefined)
    return { reason: `Unknown source attribute '${providerPath}'.` };

  const validProvider =
    isDomainParticipant(provider, entities) ||
    (isEvidenceEntity(provider) &&
      (provider.kind === 'contract' || provider.id !== entity.id));
  if (!validProvider) {
    return {
      reason: `'${providerPath}' is not a valid reference provider.`,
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
