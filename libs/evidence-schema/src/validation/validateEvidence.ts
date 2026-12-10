import {
  isContractEntity,
  isPartyRole,
  type ContextEntityAST,
  type ContextKind,
  type EntityAST,
  type EvidenceEntityAST,
  type EvidenceKind,
  type EvidenceStage,
} from '../model/entity.js';
import type { RelationshipAST } from '../model/relationship.js';
import {
  channelEntryHost,
  isChannelEvidence,
  isNegotiationReference,
} from '../queries/channelNegotiation.js';
import type { ReportPlacementIssue } from './validateEntity.js';

const expectedContextKind = {
  contract: 'contract',
  fulfillment_request: 'contract',
  fulfillment_confirmation: 'contract',
  rfp: 'pre_contract',
  proposal: 'pre_contract',
  other_evidence: undefined,
} satisfies Record<EvidenceKind, ContextKind | undefined>;

const supportingStages: Record<ContextKind, readonly EvidenceStage[]> = {
  pre_contract: ['rfp', 'proposal'],
  contract: ['contract', 'fulfillment'],
  domain: [],
};

const checkEvidenceResponsibility = (
  entity: EvidenceEntityAST,
  context: ContextEntityAST | undefined,
  entities: ReadonlyMap<string, EntityAST>,
  report: ReportPlacementIssue,
): void => {
  const ref = entity.responsibleRoleRef;
  if (ref === undefined) return;

  const path = ['responsibleRoleRef'];
  const role = entities.get(ref);
  if (role === undefined) {
    report(
      'entity.responsibleRole.unresolved',
      path,
      `unknown responsibleRoleRef '${ref}'.`,
    );
    return;
  }
  if (!isPartyRole(role)) {
    report(
      'entity.responsibleRole.notPartyRole',
      path,
      `responsibleRoleRef '${ref}' must reference a Party Role.`,
    );
    return;
  }

  const expectedContext = context?.id ?? entity.contextRef;
  if (role.contextRef !== expectedContext) {
    report(
      'entity.responsibleRole.foreign',
      path,
      expectedContext === undefined
        ? `Evidence must declare its Context to bind responsible Role '${ref}'.`
        : `responsible Role '${ref}' must belong to Context '${expectedContext}'.`,
    );
    return;
  }

  if (context?.kind !== 'contract' || context.rootRefs?.length !== 1) return;
  const contract = entities.get(context.rootRefs[0]!);
  if (
    isContractEntity(contract) &&
    contract.roleRefs?.length === 2 &&
    !contract.roleRefs.includes(ref)
  ) {
    report(
      'entity.responsibleRole.foreign',
      path,
      `responsible Role '${ref}' must be bound by Contract '${contract.id}'.`,
    );
  }
};

const checkContractRoles = (
  entity: EvidenceEntityAST,
  entities: ReadonlyMap<string, EntityAST>,
  report: ReportPlacementIssue,
): void => {
  const roleRefs = entity.roleRefs;
  if (roleRefs === undefined) return;
  const path = ['roleRefs'];
  if (new Set(roleRefs).size !== roleRefs.length || roleRefs.length > 2) {
    report(
      'entity.roleRefs.count',
      path,
      'A Contract cannot declare duplicate Party Roles or more than two.',
    );
  }
  for (const ref of roleRefs) {
    const role = entities.get(ref);
    if (role === undefined) {
      report('entity.roleRefs.unresolved', path, `unknown roleRef '${ref}'.`);
    } else if (!isPartyRole(role)) {
      report(
        'entity.roleRefs.notPartyRole',
        path,
        `roleRef '${ref}' must reference a Party Role.`,
      );
    } else if (
      entity.contextRef !== undefined &&
      role.contextRef !== entity.contextRef
    ) {
      report(
        'entity.roleRefs.foreign',
        path,
        `Party Role '${ref}' must belong to the Contract Context.`,
      );
    }
  }
};

export function checkEvidencePlacement(
  entity: EvidenceEntityAST,
  context: ContextEntityAST | undefined,
  entities: ReadonlyMap<string, EntityAST>,
  relationships: readonly RelationshipAST[],
  report: ReportPlacementIssue,
): void {
  const kind = expectedContextKind[entity.kind];
  if (
    entity.kind === 'other_evidence' &&
    entity.stage !== undefined &&
    context !== undefined &&
    !supportingStages[context.kind].includes(entity.stage)
  ) {
    report(
      'entity.shape',
      ['stage'],
      `Evidence stage '${entity.stage}' is incompatible with a ${context.kind} Context.`,
    );
  }
  if (context !== undefined && kind !== undefined && context.kind !== kind) {
    const evidenceName = entity.kind === 'contract' ? 'Contract' : entity.kind;
    const contextName = kind === 'contract' ? 'Contract' : 'Pre-contract';
    report(
      'entity.evidenceContext.kind',
      ['contextRef'],
      `${evidenceName} must belong to a ${contextName} Context.`,
    );
  }

  if (entity.subjectMatter !== undefined && !isChannelEvidence(entity)) {
    report(
      'entity.shape',
      ['subjectMatter'],
      'Only RFPs and Proposals may declare a service subject.',
    );
  }
  if (entity.entryPlacement !== undefined) {
    const entry =
      isChannelEvidence(entity) &&
      !relationships.some(
        (edge) =>
          edge.sourceRef === entity.id &&
          isNegotiationReference(edge, (id) => entities.get(id)),
      );
    if (
      !entry ||
      (entity.entryPlacement === 'anchored' &&
        channelEntryHost(entity, relationships, entities) === undefined)
    ) {
      report(
        'entity.preContract.entryPlacement',
        ['entryPlacement'],
        'Entry placement applies only to the start of a channel. An anchored entry requires exactly one 1..1 Domain participant reference.',
      );
    }
  }

  if (
    entity.fulfillmentAction !== undefined &&
    entity.kind !== 'fulfillment_request'
  ) {
    report(
      'entity.shape',
      ['fulfillmentAction'],
      'Only a fulfillment request may declare a fulfillment action.',
    );
  }
  if (
    entity.asyncAcceptance === true &&
    entity.kind !== 'fulfillment_request'
  ) {
    report(
      'entity.shape',
      ['asyncAcceptance'],
      'Only a fulfillment request may be accepted for asynchronous processing.',
    );
  }
  if (entity.callbackRoleRefs !== undefined) {
    const seen = new Set<string>();
    for (const [i, ref] of entity.callbackRoleRefs.entries()) {
      const role = entities.get(ref);
      if (
        entity.kind !== 'fulfillment_confirmation' ||
        role?.category !== 'role' ||
        role.kind !== 'third_party' ||
        (entity.contextRef !== undefined &&
          role.contextRef !== entity.contextRef) ||
        seen.has(ref)
      ) {
        report(
          'entity.shape',
          ['callbackRoleRefs', i],
          'Callback roles are unique third-party roles in the confirmation Context.',
        );
      }
      seen.add(ref);
    }
  }

  if (entity.kind === 'contract') checkContractRoles(entity, entities, report);
  checkEvidenceResponsibility(entity, context, entities, report);
}
