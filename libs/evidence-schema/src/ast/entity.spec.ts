import { describe, expect, it } from 'vitest';

import {
  canonicalTimeAttributeName,
  canonicalTimeRoleForName,
  evidenceTimeRolesOf,
  evidenceStageOf,
  timeAttributeOf,
  createEmptyDomainModel,
  entityKindLabel,
  entitySignature,
  findAttribute,
  isContextEntity,
  isContractContext,
  isContractEntity,
  isEvidenceEntity,
  isEvidenceMoment,
  isFulfillmentConfirmation,
  isFulfillmentRequest,
  isParticipantEntity,
  isPartyRole,
  isRoleEntity,
  type ContextEntityAST,
  type EvidenceEntityAST,
  type ParticipantEntityAST,
  type RoleEntityAST,
} from '../index.js';

const contractContext: ContextEntityAST = {
  type: 'entity',
  id: 'e0d0675e-06b3-5915-af89-0107287723fe',
  key: 'context.procurement',
  category: 'context',
  kind: 'contract',
  name: 'Procurement',
  label: '采购合同上下文',
  rootRefs: ['bec92c11-2455-5e8f-a8c0-07e6e3759259'],
};

const contract: EvidenceEntityAST = {
  type: 'entity',
  id: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
  key: 'contract.procurement',
  category: 'evidence',
  kind: 'contract',
  name: 'Procurement Contract',
  label: '采购合同',
  contextRef: contractContext.id,
  roleRefs: [
    '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
  ],
  attributes: [
    {
      name: 'signed_at',
      label: '签署时间',
      meaning: '双方签署的业务时间',
      timeRole: 'occurrence',
      valueType: 'timestamp',
      required: true,
      keyData: true,
    },
  ],
};

const paymentRequest: EvidenceEntityAST = {
  type: 'entity',
  id: '186b3e07-8be8-5cea-ad93-f899c416d066',
  key: 'request.payment',
  category: 'evidence',
  kind: 'fulfillment_request',
  name: 'Payment Request',
  label: '付款请求',
  contextRef: contractContext.id,
  responsibleRoleRef: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
};

const buyerRole: RoleEntityAST = {
  type: 'entity',
  id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
  key: 'role.buyer',
  category: 'role',
  kind: 'party',
  name: 'Buyer',
  label: '买方',
  contextRef: contractContext.id,
};

const buyerAgent: ParticipantEntityAST = {
  type: 'entity',
  id: 'b6bc06b8-5048-5f7f-ab34-71835b442704',
  key: 'party.buyer-agent',
  category: 'participant',
  kind: 'party',
  name: 'Purchasing Agent',
  label: '买方采购员',
};

describe('entity signatures', () => {
  it('builds category.kind signatures', () => {
    expect(entitySignature(contractContext)).toBe('context.contract');
    expect(entitySignature(contract)).toBe('evidence.contract');
    expect(entitySignature(paymentRequest)).toBe(
      'evidence.fulfillment_request',
    );
    expect(entitySignature(buyerRole)).toBe('role.party');
  });

  it('recognises every category guard', () => {
    expect(isContextEntity(contractContext)).toBe(true);
    expect(isContractContext(contractContext)).toBe(true);
    expect(isContractContext({ ...contractContext, kind: 'domain' })).toBe(
      false,
    );
    expect(isEvidenceEntity(contract)).toBe(true);
    expect(isContractEntity(contract)).toBe(true);
    expect(isContractEntity(paymentRequest)).toBe(false);
    expect(isFulfillmentRequest(paymentRequest)).toBe(true);
    expect(isFulfillmentConfirmation(paymentRequest)).toBe(false);
    expect(
      isEvidenceMoment({ ...paymentRequest, kind: 'other_evidence' }),
    ).toBe(true);
    expect(isEvidenceMoment(paymentRequest)).toBe(false);
    expect(isRoleEntity(buyerRole)).toBe(true);
    expect(isPartyRole(buyerRole)).toBe(true);
    expect(isPartyRole({ ...buyerRole, kind: 'domain' })).toBe(false);
    expect(isParticipantEntity(buyerAgent)).toBe(true);
  });

  it('recognises a participant Party Role in a pre-contract context', () => {
    const role = {
      ...buyerRole,
      contextRef: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
    };

    expect(isPartyRole(role)).toBe(true);
    expect(entityKindLabel(role)).toBe('参与方角色');
  });

  it('returns false for undefined entities', () => {
    expect(isEvidenceEntity(undefined)).toBe(false);
    expect(isContextEntity(undefined)).toBe(false);
    expect(isRoleEntity(undefined)).toBe(false);
    expect(isParticipantEntity(undefined)).toBe(false);
    expect(isPartyRole(undefined)).toBe(false);
  });
});

describe('attribute helpers', () => {
  it('finds attributes by exact source name', () => {
    expect(findAttribute(contract, 'signed_at')?.label).toBe('签署时间');
    expect(findAttribute(contract, 'Signed_At')).toBeUndefined();
    expect(findAttribute(undefined, 'signed_at')).toBeUndefined();
  });
});

describe('business time semantics', () => {
  it('looks up the declared role and leaves missing draft fields undefined', () => {
    expect(timeAttributeOf(contract, 'occurrence')?.name).toBe('signed_at');
    expect(timeAttributeOf(paymentRequest, 'deadline')).toBeUndefined();
    expect(
      canonicalTimeAttributeName('proposal', 'occurrence'),
    ).toBeUndefined();
    expect(
      canonicalTimeRoleForName('contract', 'confirmed_at'),
    ).toBeUndefined();
  });

  it.each([
    ['rfp', ['start', 'deadline'], ['started_at', 'expired_at']],
    ['proposal', ['start', 'deadline'], ['started_at', 'expired_at']],
    [
      'fulfillment_request',
      ['start', 'deadline'],
      ['started_at', 'expired_at'],
    ],
    ['contract', ['occurrence'], ['signed_at']],
    ['fulfillment_confirmation', ['occurrence'], ['confirmed_at']],
    ['other_evidence', ['occurrence'], ['created_at']],
  ] as const)(
    'defines the time fields of %s by kind alone',
    (kind, roles, names) => {
      expect(evidenceTimeRolesOf({ kind })).toEqual(roles);
      expect(
        roles.map((role) => canonicalTimeAttributeName(kind, role)),
      ).toEqual(names);
      expect(names.map((name) => canonicalTimeRoleForName(kind, name))).toEqual(
        roles,
      );
      expect(isEvidenceMoment({ ...paymentRequest, kind })).toBe(
        roles.length === 1,
      );
    },
  );

  it('places canonical and supporting evidence by business stage', () => {
    expect(evidenceStageOf(contract)).toBe('contract');
    expect(evidenceStageOf({ ...contract, stage: 'rfp' })).toBe('contract');
    const attachment: EvidenceEntityAST = {
      ...paymentRequest,
      kind: 'other_evidence',
      contextRef: undefined,
    };
    expect(evidenceStageOf(attachment)).toBeUndefined();
    expect(evidenceStageOf({ ...attachment, stage: 'proposal' })).toBe(
      'proposal',
    );
    expect(evidenceStageOf(attachment, contractContext)).toBe('fulfillment');
    expect(
      evidenceStageOf(attachment, { ...contractContext, kind: 'domain' }),
    ).toBe('fulfillment');

    const channel = { ...contractContext, kind: 'pre_contract' } as const;
    const contextMembers: EvidenceEntityAST[] = [
      { ...attachment, kind: 'proposal' },
    ];
    expect(evidenceStageOf(attachment, channel)).toBe('rfp');
    expect(evidenceStageOf(attachment, channel, { contextMembers })).toBe(
      'proposal',
    );
    expect(
      evidenceStageOf(attachment, channel, {
        contextMembers,
        referencedStages: ['rfp'],
      }),
    ).toBe('rfp');
    expect(
      evidenceStageOf(attachment, channel, {
        referencedStages: ['proposal', 'rfp'],
      }),
    ).toBe('proposal');
    expect(
      evidenceStageOf({ ...attachment, stage: 'rfp' }, channel, {
        referencedStages: ['proposal'],
      }),
    ).toBe('rfp');
  });
});

describe('empty document factory', () => {
  it('does not share collections between documents', () => {
    const first = createEmptyDomainModel();
    const second = createEmptyDomainModel();

    first.entities.push(contract);

    expect(second.entities).toEqual([]);
    expect(first.manifest.schemaVersion).toBe('9.0');
  });

  it('accepts manifest overrides', () => {
    const document = createEmptyDomainModel({
      id: 'procurement',
      name: '采购模型',
      entryContextRefs: [contractContext.id],
    });

    expect(document.manifest.id).toBe('procurement');
    expect(document.manifest.entryContextRefs).toEqual([contractContext.id]);
  });
});
