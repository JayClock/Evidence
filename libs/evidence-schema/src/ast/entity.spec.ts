import { describe, expect, it } from 'vitest';

import {
  canonicalTimeAttributeName,
  canonicalTimeRoleForName,
  evidenceTimeRolesOf,
  evidenceStageOf,
  timeAttributeOf,
  createEmptyDomainModel,
  entitySignature,
  findAttribute,
  isContextEntity,
  isContractContext,
  isContractEntity,
  isDomainComponent,
  isDomainComponentRole,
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
  id: 'context.procurement',
  category: 'context',
  kind: 'contract',
  name: 'Procurement',
  label: '采购合同上下文',
  rootRefs: ['contract.procurement'],
};

const contract: EvidenceEntityAST = {
  type: 'entity',
  id: 'contract.procurement',
  category: 'evidence',
  kind: 'contract',
  name: 'Procurement Contract',
  label: '采购合同',
  contextRef: contractContext.id,
  roleRefs: ['role.buyer', 'role.seller'],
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
  id: 'request.payment',
  category: 'evidence',
  kind: 'fulfillment_request',
  name: 'Payment Request',
  label: '付款请求',
  contextRef: contractContext.id,
  responsibleRoleRef: 'role.seller',
};

const buyerRole: RoleEntityAST = {
  type: 'entity',
  id: 'role.buyer',
  category: 'role',
  kind: 'party',
  name: 'Buyer',
  label: '买方',
  contextRef: contractContext.id,
};

const membershipCard: ParticipantEntityAST = {
  type: 'entity',
  id: 'thing.membership-card',
  category: 'participant',
  kind: 'thing',
  name: 'Membership Card',
  label: '会员卡',
  contextRef: 'context.membership',
};

const tierCalculator: ParticipantEntityAST = {
  type: 'entity',
  id: 'thing.tier-calculator',
  category: 'participant',
  kind: 'thing',
  name: 'Membership Tier Calculator',
  label: '会员等级计算器',
  contextRef: 'context.membership',
  domainRole: 'calculator',
};

const buyerAgent: ParticipantEntityAST = {
  type: 'entity',
  id: 'party.buyer-agent',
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

  it('returns false for undefined entities', () => {
    expect(isEvidenceEntity(undefined)).toBe(false);
    expect(isContextEntity(undefined)).toBe(false);
    expect(isRoleEntity(undefined)).toBe(false);
    expect(isParticipantEntity(undefined)).toBe(false);
    expect(isPartyRole(undefined)).toBe(false);
  });
});

describe('domain components', () => {
  it('tells a traded object from the work the domain does', () => {
    expect(isDomainComponent(tierCalculator)).toBe(true);
    expect(isDomainComponent(membershipCard)).toBe(false);
    // A Party never stands for computation, however it is labelled.
    expect(isDomainComponent(buyerAgent)).toBe(false);
    expect(isDomainComponent(undefined)).toBe(false);
  });

  it('accepts only the two component roles the vocabulary names', () => {
    expect(isDomainComponentRole('calculator')).toBe(true);
    expect(isDomainComponentRole('checker')).toBe(true);
    expect(isDomainComponentRole('pricer')).toBe(false);
    expect(isDomainComponentRole(undefined)).toBe(false);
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
    expect(
      evidenceStageOf({
        ...contract,
        kind: 'other_evidence',
        stage: 'proposal',
      }),
    ).toBe('proposal');
  });
});

describe('empty document factory', () => {
  it('does not share collections between documents', () => {
    const first = createEmptyDomainModel();
    const second = createEmptyDomainModel();

    first.entities.push(contract);

    expect(second.entities).toEqual([]);
    expect(first.manifest.schemaVersion).toBe('7.0');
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
