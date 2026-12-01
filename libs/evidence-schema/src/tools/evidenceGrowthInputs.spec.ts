import { describe, expect, it } from 'vitest';
import {
  BatchAddEvidenceInputSchema,
  BindPartyRoleInputSchema,
  IdentifySubjectMatterInputSchema,
  LinkProposalToRfpInputSchema,
  RecordBreachOutcomeInputSchema,
} from './evidenceGrowthInputs.js';

const evidenceRefs = ['evidence.quote'];

describe('business modeling inputs', () => {
  it('binds stub times to the evidence kind before writing a batch', () => {
    const stub = {
      id: 'evidence.quote',
      name: 'Quotation',
      label: '报价',
      stage: 'proposal',
    };
    const start = {
      name: 'started_at',
      timeRole: 'start',
      label: '开始',
      meaning: '报价生效',
    };
    const accepts = (item: object) =>
      BatchAddEvidenceInputSchema.safeParse({ evidences: [item] }).success;
    expect(accepts({ ...stub, times: [start] })).toBe(true);
    expect(accepts({ ...stub, times: [start, start] })).toBe(false);
    expect(accepts({ ...stub, times: [{ ...start, name: 'quoted_at' }] })).toBe(
      false,
    );
    expect(accepts({ ...stub, stage: 'contract', times: [start] })).toBe(false);
    expect(
      accepts({
        ...stub,
        keyData: [
          { name: start.name, label: start.label, meaning: start.meaning },
        ],
      }),
    ).toBe(false);
  });

  it('takes only the authored label and meaning for a compensation confirmation time', () => {
    const occurrence = { label: '确认退款', meaning: '款项到账时间' };
    const input = (time: object) => ({
      requestRef: 'request.payment',
      condition: '未按期支付',
      outcome: {
        kind: 'compensation_pair',
        request: {
          id: 'request.refund',
          name: 'Refund Request',
          label: '退款请求',
        },
        confirmation: {
          id: 'confirmation.refund',
          name: 'Refund Confirmation',
          label: '退款确认',
          occurrence: time,
        },
      },
    });
    expect(
      RecordBreachOutcomeInputSchema.safeParse(input(occurrence)).success,
    ).toBe(true);
    expect(
      RecordBreachOutcomeInputSchema.safeParse(
        input({ ...occurrence, name: 'refunded_at' }),
      ).success,
    ).toBe(false);
  });

  it('links existing negotiation records without asking for a fulfillment or a contract', () => {
    const intent = { proposalRef: 'proposal.order', rfpRef: 'rfp.order' };
    expect(LinkProposalToRfpInputSchema.parse(intent)).toEqual(intent);
    expect(
      LinkProposalToRfpInputSchema.safeParse({
        ...intent,
        requestRef: 'request.order',
      }).success,
    ).toBe(false);
  });

  it('anchors a new subject to a domain or reuses an existing Thing', () => {
    const thing = {
      mode: 'create',
      id: 'thing.product',
      name: 'Product',
      label: '商品',
      domainContextRef: 'context.catalog',
    };
    expect(
      IdentifySubjectMatterInputSchema.parse({
        evidenceRefs,
        subjectMatter: thing,
      }).subjectMatter,
    ).toEqual(thing);
    const reuse = { mode: 'reuse', ref: thing.id };
    expect(
      IdentifySubjectMatterInputSchema.parse({
        evidenceRefs,
        subjectMatter: reuse,
      }).subjectMatter,
    ).toEqual(reuse);
    expect(
      IdentifySubjectMatterInputSchema.safeParse({
        evidenceRefs: [],
        subjectMatter: thing,
      }).success,
    ).toBe(false);
    expect(
      IdentifySubjectMatterInputSchema.safeParse({
        evidenceRefs,
        subjectMatter: { ...thing, domainContextRef: undefined },
      }).success,
    ).toBe(false);
    expect(
      IdentifySubjectMatterInputSchema.safeParse({
        evidenceRefs,
        subjectMatter: { ...thing, domainRole: 'calculator' },
      }).success,
    ).toBe(false);
  });

  it('distinguishes the contract duty from the Party playing the role', () => {
    const role = {
      mode: 'create',
      id: 'role.buyer',
      name: 'Buyer',
      label: '买家',
    };
    const input = {
      contextRef: 'context.purchase',
      partyRole: role,
      participantRef: 'party.buyer',
      responsibleEvidenceRefs: ['request.payment'],
    };
    expect(BindPartyRoleInputSchema.parse(input)).toEqual(input);
    expect(
      BindPartyRoleInputSchema.safeParse({
        ...input,
        partyRole: { mode: 'reuse', label: role.label },
      }).success,
    ).toBe(false);
  });
});
