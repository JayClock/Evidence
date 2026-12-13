import { describe, expect, it } from 'vitest';

import {
  EVIDENCE_KIND_LABELS,
  EVIDENCE_KINDS,
  type ContextEntityAST,
  type EntityAST,
  type EvidenceEntityAST,
} from '../model/entity.js';
import {
  LIFECYCLE_STAGES,
  evidenceStageOf,
  furthestLifecycleStage,
  lifecycleStageOf,
  lifecycleStageOfContext,
  lifecycleStageRank,
} from './lifecycle.js';

const evidence = (
  kind: Extract<EntityAST, { category: 'evidence' }>['kind'],
): EvidenceEntityAST => ({
  type: 'entity',
  id: `evidence.${kind}`,
  key: `evidence.${kind}`.replaceAll('_', '-'),
  category: 'evidence',
  kind,
  name: kind.replaceAll('_', ' '),
  label: EVIDENCE_KIND_LABELS[kind],
  contextRef: '4981de11-6b2c-54a2-ae19-497697c4e932',
});

const context = (kind: ContextEntityAST['kind']): ContextEntityAST => ({
  type: 'entity',
  id: `context.${kind}`,
  key: `context.${kind}`.replaceAll('_', '-'),
  category: 'context',
  kind,
  name: 'Procurement',
  label: '采购',
});

describe('lifecycle vocabulary', () => {
  it('orders the four stages from enquiry to delivery', () => {
    expect(LIFECYCLE_STAGES).toEqual([
      'rfp',
      'proposal',
      'contract',
      'fulfillment',
    ]);
    expect(lifecycleStageRank('rfp')).toBeLessThan(
      lifecycleStageRank('proposal'),
    );
    expect(lifecycleStageRank('proposal')).toBeLessThan(
      lifecycleStageRank('contract'),
    );
    expect(lifecycleStageRank('contract')).toBeLessThan(
      lifecycleStageRank('fulfillment'),
    );
  });
});

describe('lifecycleStageOf', () => {
  it('maps each evidence kind onto its moment', () => {
    expect(lifecycleStageOf(evidence('rfp'))).toBe('rfp');
    expect(lifecycleStageOf(evidence('proposal'))).toBe('proposal');
    expect(lifecycleStageOf(evidence('contract'))).toBe('contract');
    expect(lifecycleStageOf(evidence('fulfillment_request'))).toBe(
      'fulfillment',
    );
    expect(lifecycleStageOf(evidence('fulfillment_confirmation'))).toBe(
      'fulfillment',
    );
    expect(lifecycleStageOf(evidence('other_evidence'))).toBeNull();
  });

  it('leaves supporting documents and anchored objects off the clock', () => {
    expect(
      lifecycleStageOf({
        type: 'entity',
        id: 'bab41fd4-d764-53a0-a8a0-5c0daca7879c',
        key: 'participant.buyer',
        contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
        category: 'participant',
        kind: 'party',
        name: 'Buyer',
        label: '买方',
      }),
    ).toBeNull();
    expect(
      lifecycleStageOf({
        type: 'entity',
        id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        key: 'role.buyer',
        category: 'role',
        kind: 'party',
        name: 'Buyer',
        label: '买方',
        contextRef: 'e4da4781-12ac-5618-ac4f-252f75a69e78',
      }),
    ).toBeNull();
  });
});

describe('lifecycleStageOfContext', () => {
  it('keeps a contract Context on the hinge whatever it holds', () => {
    expect(
      lifecycleStageOfContext(context('contract'), [evidence('rfp')]),
    ).toBe('contract');
  });

  it.each(EVIDENCE_KINDS)(
    'leaves a domain Context and its %s outside the business clock',
    (kind) => {
      const domain = context('domain');
      for (const stage of [undefined, ...LIFECYCLE_STAGES]) {
        const member = { ...evidence(kind), contextRef: domain.id, stage };
        expect(lifecycleStageOfContext(domain, [member])).toBeNull();
        expect(evidenceStageOf(member, domain)).toBeUndefined();
      }
    },
  );

  it('takes the furthest stage among pre-contract members', () => {
    expect(lifecycleStageOfContext(context('pre_contract'))).toBe('rfp');
    expect(
      lifecycleStageOfContext(context('pre_contract'), [evidence('rfp')]),
    ).toBe('rfp');
    expect(
      lifecycleStageOfContext(context('pre_contract'), [
        evidence('rfp'),
        evidence('proposal'),
      ]),
    ).toBe('proposal');
  });
});

describe('furthestLifecycleStage', () => {
  it('keeps the later stage and treats null as unset', () => {
    expect(furthestLifecycleStage(null, 'proposal')).toBe('proposal');
    expect(furthestLifecycleStage('fulfillment', null)).toBe('fulfillment');
    expect(furthestLifecycleStage('proposal', 'rfp')).toBe('proposal');
    expect(furthestLifecycleStage('contract', 'fulfillment')).toBe(
      'fulfillment',
    );
  });
});

describe('evidenceStageOf', () => {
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
  };

  it('places canonical and supporting evidence by business stage', () => {
    expect(evidenceStageOf(contract)).toBe('contract');
    expect(evidenceStageOf({ ...contract, stage: 'rfp' })).toBe('contract');
    const attachment: EvidenceEntityAST = {
      ...paymentRequest,
      kind: 'other_evidence',
      contextRef: undefined as never,
    };
    expect(evidenceStageOf(attachment)).toBeUndefined();
    expect(evidenceStageOf({ ...attachment, stage: 'proposal' })).toBe(
      'proposal',
    );
    expect(evidenceStageOf(attachment, contractContext)).toBe('fulfillment');
    expect(
      evidenceStageOf({ ...attachment, stage: 'proposal' }, context('domain')),
    ).toBeUndefined();
    expect(evidenceStageOf(contract, context('domain'))).toBeUndefined();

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
