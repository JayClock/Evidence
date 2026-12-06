import {
  createEmptyDomainModel,
  createEmptyIngestionDraft,
  draftEvidenceIsMoment,
  isIngestionDraftShape,
  normalizeDraftEvidenceKind,
  strictValidateDomainModel,
} from '../index.js';

describe('ingestion draft', () => {
  it('accepts the short names a reader writes and the schema names', () => {
    expect(normalizeDraftEvidenceKind('request')).toBe('fulfillment_request');
    expect(normalizeDraftEvidenceKind('Confirmation')).toBe(
      'fulfillment_confirmation',
    );
    expect(normalizeDraftEvidenceKind('Fulfillment Request')).toBe(
      'fulfillment_request',
    );
    expect(normalizeDraftEvidenceKind('evidence')).toBe('other_evidence');
    expect(normalizeDraftEvidenceKind('rfp')).toBe('rfp');
  });

  it('refuses to guess a kind it does not know', () => {
    // Promoting an unknown kind to `other_evidence` would hide the mistake in a
    // model that still validates, so the reader has to decide.
    expect(normalizeDraftEvidenceKind('收据')).toBeUndefined();
    expect(normalizeDraftEvidenceKind(42)).toBeUndefined();
  });

  it('calls a contract, a confirmation and a proof an instant', () => {
    expect(draftEvidenceIsMoment('contract')).toBe(true);
    expect(draftEvidenceIsMoment('fulfillment_confirmation')).toBe(true);
    expect(draftEvidenceIsMoment('other_evidence')).toBe(true);
    expect(draftEvidenceIsMoment('rfp')).toBe(false);
    expect(draftEvidenceIsMoment('proposal')).toBe(false);
    expect(draftEvidenceIsMoment('fulfillment_request')).toBe(false);
  });

  it('starts empty but already shaped', () => {
    const draft = createEmptyIngestionDraft({ modelName: '采购履约' });

    expect(draft.modelName).toBe('采购履约');
    expect(draft.source).toBe('unknown');
    expect(isIngestionDraftShape(draft)).toBe(true);
  });

  it('guards the containers and ids a compiler dereferences', () => {
    const draft = createEmptyIngestionDraft();

    expect(isIngestionDraftShape({ ...draft, evidences: undefined })).toBe(
      false,
    );
    expect(isIngestionDraftShape({ ...draft, evidences: [{ id: '' }] })).toBe(
      false,
    );
    expect(isIngestionDraftShape({ ...draft, modelName: '   ' })).toBe(false);
    expect(isIngestionDraftShape(null)).toBe(false);
  });
});

describe('entity provenance', () => {
  it('survives strict validation, so an ingested model loads like any other', () => {
    const document = createEmptyDomainModel({
      id: 'traced',
      entryContextRefs: ['e0d0675e-06b3-5915-af89-0107287723fe'],
    });

    document.entities.push(
      {
        type: 'entity',
        id: 'e0d0675e-06b3-5915-af89-0107287723fe',
        key: 'context.procurement',
        category: 'context',
        kind: 'contract',
        name: 'Procurement',
        label: '采购协议上下文',
        rootRefs: ['bec92c11-2455-5e8f-a8c0-07e6e3759259'],
      },
      {
        type: 'entity',
        id: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
        key: 'contract.procurement',
        category: 'evidence',
        kind: 'contract',
        name: 'Agreement',
        label: '采购协议',
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        roleRefs: [
          '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
          '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
        ],
        attributes: [
          {
            name: 'signed_at',
            timeRole: 'occurrence',
            label: '签署时间',
            meaning: '双方签署协议的业务时间',
            valueType: 'timestamp',
            required: true,
            keyData: true,
          },
        ],
        sourceSnippet: {
          text: '甲乙双方签订《企业级云服务采购协议》',
          locator: '第 1 句',
          source: 'contract',
        },
      },
      {
        type: 'entity',
        id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        key: 'role.buyer',
        category: 'role',
        kind: 'party',
        name: 'Buyer',
        label: '买方',
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      },
      {
        type: 'entity',
        id: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
        key: 'role.seller',
        category: 'role',
        kind: 'party',
        name: 'Seller',
        label: '卖方',
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      },
    );

    const result = strictValidateDomainModel(document);

    expect(result.issues).toEqual([]);
    expect(result.valid).toBe(true);
  });
});
