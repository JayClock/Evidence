import {
  BindPartyRoleInputSchema,
  IdentifySubjectMatterInputSchema,
  LinkProposalToRfpInputSchema,
  isContractContext,
  isEvidenceEntity,
  isParticipantEntity,
  type BindPartyRoleInput,
  type DomainModelDocument,
  type EntityAST,
  type IdentifySubjectMatterInput,
  type LinkProposalToRfpInput,
  type RelationshipAST,
  type RoleEntityAST,
} from '@evidence-poc/evidence-schema';

import { createDomainGraph } from '../model/graph.js';
import { responsibleRoleOptions } from '../model/graphCapabilities.js';
import {
  allocateEntityIdentities,
  createEntityMutator,
  updateEntityMutator,
} from './entityMutations.js';
import { assertEntityEdits } from './entityEdits.js';
import {
  assertEntityPlacement,
  fail,
  requireContext,
  requireEntity,
  requirePartyRole,
} from './guards.js';
import type { OperatorResult } from './operators.js';
import { createRelationshipMutator } from './relationshipMutations.js';

const addBinding = (
  draft: DomainModelDocument,
  createdIds: string[],
  edge: RelationshipAST,
) => {
  if (
    draft.relationships.some(
      (existing) =>
        existing.kind === edge.kind &&
        (existing.flowKind === undefined || existing.flowKind === 'primary') &&
        existing.sourceRef === edge.sourceRef &&
        existing.targetRef === edge.targetRef,
    )
  )
    return;
  createdIds.push(createRelationshipMutator(draft, edge).id);
};

/** Records an explicit channel response without creating a fulfillment item. */
export const linkProposalToRfpMutator = (
  draft: DomainModelDocument,
  input: LinkProposalToRfpInput,
): OperatorResult => {
  const { proposalRef, rfpRef } = LinkProposalToRfpInputSchema.parse(input);
  const proposal = requireEntity(draft, proposalRef);
  const rfp = requireEntity(draft, rfpRef);
  if (!isEvidenceEntity(proposal) || proposal.kind !== 'proposal')
    throw new Error(`${proposalRef} 不是报价或投标凭证。`);
  if (!isEvidenceEntity(rfp) || rfp.kind !== 'rfp')
    throw new Error(`${rfpRef} 不是询价或投标邀请凭证。`);
  if (proposal.anchorRef !== undefined)
    fail(
      'entity.proposal.anchorRef.conflictWithRfp',
      '回应询价的方案不能声明 anchorRef。',
    );
  const contextRef = proposal.contextRef;
  if (
    contextRef !== rfp.contextRef ||
    (contextRef !== undefined &&
      requireContext(draft, contextRef).kind !== 'pre_contract')
  )
    throw new Error('报价与询价必须同属一个前期上下文，或同时尚无归属。');

  const createdIds: string[] = [];
  addBinding(draft, createdIds, {
    type: 'relationship',
    id: `relation.${proposal.key}-responds-${rfp.key}`,
    kind: 'references',
    sourceRef: proposalRef,
    targetRef: rfpRef,
    label: '报价响应询价',
  });
  return { createdIds };
};

export function rebindResponsibleRoleMutator(
  draft: DomainModelDocument,
  {
    evidenceRef,
    responsibleRoleRef,
  }: { evidenceRef: string; responsibleRoleRef?: string },
) {
  const evidence = requireEntity(draft, evidenceRef);
  if (!isEvidenceEntity(evidence) || evidence.kind === 'contract')
    throw new Error('请选择可绑定责任角色的业务凭证。');
  if (
    responsibleRoleRef !== undefined &&
    !responsibleRoleOptions(createDomainGraph(draft), evidence).some(
      (role) => role.id === responsibleRoleRef,
    )
  )
    throw new Error('请选择凭证所属上下文中可承担责任的参与方角色。');
  updateEntityMutator(draft, evidenceRef, { responsibleRoleRef });
  return { createdIds: [] };
}

export function bindBoundaryRoleMutator(
  draft: DomainModelDocument,
  {
    evidenceRef,
    boundaryRoleRef,
    label,
  }: { evidenceRef: string; boundaryRoleRef: string; label?: string },
) {
  const evidence = requireEntity(draft, evidenceRef);
  const role = requireEntity(draft, boundaryRoleRef);
  if (
    !isEvidenceEntity(evidence) ||
    role.category !== 'role' ||
    !['context', 'third_party', 'domain'].includes(role.kind) ||
    role.contextRef !== evidence.contextRef
  )
    throw new Error('请选择同一上下文内的凭证和边界角色。');
  const createdIds: string[] = [];
  addBinding(draft, createdIds, {
    type: 'relationship',
    kind: 'references',
    id: `relation.${evidence.key}-uses-${role.key}`,
    sourceRef: evidenceRef,
    targetRef: boundaryRoleRef,
    label: label ?? '凭证引用边界角色',
  });
  return { createdIds };
}

export const identifySubjectMatterMutator = (
  draft: DomainModelDocument,
  input: IdentifySubjectMatterInput,
): OperatorResult => {
  const { evidenceRefs, subjectMatter } =
    IdentifySubjectMatterInputSchema.parse(input);
  for (const ref of evidenceRefs) {
    if (!isEvidenceEntity(requireEntity(draft, ref)))
      throw new Error(`${ref} 不是业务凭证。`);
  }
  const createdIds: string[] = [];
  const thing =
    subjectMatter.mode === 'create'
      ? createEntityMutator(draft, {
          type: 'entity',
          ...allocateEntityIdentities(draft, [subjectMatter.key])[0]!,
          name: subjectMatter.name,
          label: subjectMatter.label,
          category: 'participant',
          kind: 'thing',
          contextRef: subjectMatter.domainContextRef,
        })
      : requireEntity(draft, subjectMatter.ref);
  if (!isParticipantEntity(thing) || thing.kind !== 'thing')
    throw new Error(`${thing.id} 不是业务标的物。`);
  if (subjectMatter.mode === 'create') createdIds.push(thing.id);
  for (const ref of new Set(evidenceRefs)) {
    addBinding(draft, createdIds, {
      type: 'relationship',
      id: `relation.${requireEntity(draft, ref).key}-concerns-${thing.key}`,
      kind: 'references',
      sourceRef: ref,
      targetRef: thing.id,
      label: '凭证涉及标的物',
    });
  }
  return { createdIds };
};

/** Binds a known Party Role and its responsibilities in one context. */
export const bindPartyRoleMutator = (
  draft: DomainModelDocument,
  input: BindPartyRoleInput,
): OperatorResult => {
  const { contextRef, partyRole, participantRef, responsibleEvidenceRefs } =
    BindPartyRoleInputSchema.parse(input);
  const context = requireContext(draft, contextRef);
  const identity =
    partyRole.mode === 'create'
      ? allocateEntityIdentities(draft, [partyRole.key])[0]!
      : undefined;
  const roleRef = partyRole.mode === 'reuse' ? partyRole.ref : identity!.id;
  if (partyRole.mode === 'reuse') {
    const role = requirePartyRole(draft, roleRef);
    if (role.contextRef !== contextRef)
      throw new Error(`${roleRef} 不属于上下文 ${contextRef}。`);
    assertEntityPlacement(draft, role);
  }
  if (participantRef !== undefined) {
    const party = requireEntity(draft, participantRef);
    if (!isParticipantEntity(party) || party.kind !== 'party')
      throw new Error(`${participantRef} 不是参与方。`);
  }
  const contract = isContractContext(context)
    ? createDomainGraph(draft).rootContractOf(contextRef)
    : undefined;
  const roleRefs = contract?.roleRefs ?? [];
  if (roleRefs.length >= 2 && !roleRefs.includes(roleRef))
    throw new Error('根合同已有双方当事人角色，不新增或覆盖。');
  const evidences = [...new Set(responsibleEvidenceRefs)].map((ref) => {
    const evidence = requireEntity(draft, ref);
    if (
      !isEvidenceEntity(evidence) ||
      evidence.kind === 'contract' ||
      evidence.contextRef !== contextRef
    )
      throw new Error(`${ref} 不是该上下文内可绑定责任的凭证。`);
    if (
      evidence.responsibleRoleRef !== undefined &&
      evidence.responsibleRoleRef !== roleRef
    )
      throw new Error(`${ref} 已有责任角色，不覆盖。`);
    return evidence;
  });
  const createdIds: string[] = [];
  const newRole: RoleEntityAST | undefined =
    partyRole.mode === 'create'
      ? {
          type: 'entity',
          ...identity!,
          name: partyRole.name,
          label: partyRole.label,
          category: 'role',
          kind: 'party',
          contextRef,
        }
      : undefined;
  const preview = newRole
    ? { ...draft, entities: [...draft.entities, newRole] }
    : draft;
  const edits: EntityAST[] = evidences.map((entity) => ({
    ...entity,
    responsibleRoleRef: roleRef,
  }));
  const nextRoleRefs = roleRefs.includes(roleRef)
    ? roleRefs
    : [...roleRefs, roleRef];
  if (contract !== undefined && nextRoleRefs !== roleRefs)
    edits.push({ ...contract, roleRefs: nextRoleRefs });
  assertEntityEdits(preview, edits);
  if (newRole) {
    createEntityMutator(draft, newRole);
    createdIds.push(roleRef);
  }
  if (participantRef !== undefined) {
    addBinding(draft, createdIds, {
      type: 'relationship',
      id: `relation.${requireEntity(draft, participantRef).key}-plays-${requireEntity(draft, roleRef).key}`,
      kind: 'plays_role',
      sourceRef: participantRef,
      targetRef: roleRef,
      label: '参与方扮演角色',
    });
  }
  if (contract !== undefined) contract.roleRefs = nextRoleRefs;
  for (const evidence of evidences) evidence.responsibleRoleRef = roleRef;
  return { createdIds };
};
