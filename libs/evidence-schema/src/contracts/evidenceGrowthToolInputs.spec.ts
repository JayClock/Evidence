import { describe, expect, it } from 'vitest';
import {
  BatchAddEvidenceInputSchema,
  BindPartyRoleInputSchema,
  IdentifySubjectMatterInputSchema,
  LinkChannelResponseInputSchema,
  RecordBreachOutcomeInputSchema,
} from './evidenceGrowthToolInputs.js';

const evidenceRefs = ['00dc400a-d9d0-52e8-a2e1-b978b9db7aed'];
const start = {
  name: 'started_at',
  timeRole: 'start',
  label: '开始',
  meaning: '报价生效',
};
const deadline = {
  name: 'expired_at',
  timeRole: 'deadline',
  label: '截止',
  meaning: '报价失效',
};
const ownership = {
  contextRef: 'e4da4781-12ac-5618-ac4f-252f75a69e78',
  responsibleRoleRef: '6d883862-990a-5d25-a119-dd0e9f740605',
};

describe('business modeling inputs', () => {
  it('binds stub times to the evidence kind before writing a batch', () => {
    const stub = {
      key: 'evidence.quote',
      name: 'Quotation',
      label: '报价',
      stage: 'proposal',
      ...ownership,
      times: [start, deadline],
    };
    const accepts = (item: object) =>
      BatchAddEvidenceInputSchema.safeParse({ evidences: [item] }).success;
    expect(accepts(stub)).toBe(true);
    expect(accepts({ ...stub, times: [start] })).toBe(false);
    expect(accepts({ ...stub, times: [start, start] })).toBe(false);
    expect(accepts({ ...stub, times: [{ ...start, name: 'quoted_at' }] })).toBe(
      false,
    );
    expect(accepts({ ...stub, stage: 'contract', times: [start] })).toBe(false);
    expect(
      accepts({
        ...stub,
        keyData: [
          {
            name: start.name,
            label: start.label,
            meaning: start.meaning,
            valueType: 'timestamp',
            required: true,
          },
        ],
      }),
    ).toBe(false);
  });

  it('requires stub ownership and responsibility as UUIDs', () => {
    const stub = {
      key: 'evidence.quote',
      name: 'Quotation',
      label: '报价',
      stage: 'proposal',
      ...ownership,
      times: [start, deadline],
    };
    expect(BatchAddEvidenceInputSchema.parse({ evidences: [stub] })).toEqual({
      evidences: [stub],
    });
    for (const field of ['contextRef', 'responsibleRoleRef']) {
      expect(
        BatchAddEvidenceInputSchema.safeParse({
          evidences: [{ ...stub, [field]: 'not-a-uuid' }],
        }).success,
      ).toBe(false);
    }
  });

  it('allows an open compensation request and validates the fork deadline', () => {
    const input = {
      requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      condition: '未按期支付',
      outcome: {
        kind: 'compensation_pair',
        request: {
          name: 'Refund Request',
          label: '退款请求',
          deadlineMeaning: '次日此时前退款',
        },
        confirmation: { name: 'Refund Receipt', label: '退款回执' },
      },
    };
    expect(RecordBreachOutcomeInputSchema.parse(input)).toEqual(input);
    expect(
      RecordBreachOutcomeInputSchema.safeParse({
        ...input,
        outcome: { ...input.outcome, confirmation: undefined },
      }).success,
    ).toBe(true);
    const forkSource = {
      storyId: 'payment',
      stepId: 'request',
      asOf: '2026-01-02T09:00:00Z',
    };
    const missing = RecordBreachOutcomeInputSchema.safeParse({
      ...input,
      forkSource,
    });
    expect(missing.error?.issues[0]?.path).toEqual([
      'forkSource',
      'values',
      'expired_at',
    ]);
    expect(
      RecordBreachOutcomeInputSchema.safeParse({
        ...input,
        forkSource: { ...forkSource, values: { expired_at: forkSource.asOf } },
      }).success,
    ).toBe(true);
  });

  it('takes only the authored label and meaning for a compensation confirmation time', () => {
    const occurrence = { label: '确认退款', meaning: '款项到账时间' };
    const input = (time: object) => ({
      requestRef: '186b3e07-8be8-5cea-ad93-f899c416d066',
      condition: '未按期支付',
      outcome: {
        kind: 'compensation_pair',
        request: {
          key: 'request.refund',
          deadlineMeaning: '次日此时前退款',
          name: 'Refund Request',
          label: '退款请求',
        },
        confirmation: {
          key: 'confirmation.refund',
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
    const intent = {
      responseRef: '6633057a-c0ed-59d5-ada0-bcabd2e9e8da',
      predecessorRef: 'db749851-5da7-5600-a1b8-ba6e47068da8',
    };
    expect(LinkChannelResponseInputSchema.parse(intent)).toEqual(intent);
    expect(
      LinkChannelResponseInputSchema.safeParse({
        ...intent,
        requestRef: '66ab3fd2-baf4-5f5a-aaa6-9a58666a35e6',
      }).success,
    ).toBe(false);
  });

  it('anchors a new subject to a domain or reuses an existing Thing', () => {
    const thing = {
      mode: 'create',
      key: 'thing.product',
      name: 'Product',
      label: '商品',
      domainContextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    };
    expect(
      IdentifySubjectMatterInputSchema.parse({
        evidenceRefs,
        subjectMatter: thing,
      }).subjectMatter,
    ).toEqual(thing);
    const reuse = {
      mode: 'reuse',
      ref: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
    };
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
      key: 'role.buyer',
      name: 'Buyer',
      label: '买家',
    };
    const input = {
      contextRef: 'e4da4781-12ac-5618-ac4f-252f75a69e78',
      partyRole: role,
      participantRef: '6d883862-990a-5d25-a119-dd0e9f740605',
      responsibleEvidenceRefs: ['186b3e07-8be8-5cea-ad93-f899c416d066'],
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
