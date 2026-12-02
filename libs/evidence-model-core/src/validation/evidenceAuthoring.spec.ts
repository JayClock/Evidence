import { describe, expect, it } from 'vitest';
import {
  createEmptyDomainModel,
  type EvidenceEntityAST,
} from '@evidence-poc/evidence-schema';
import {
  analyzeTraceability,
  buildFmCheckReport,
  buildKeyDataLedger,
  createModelSession,
  prepareCommittedTransaction,
  parseModelSourceFiles,
  serializeDomainModel,
} from '../index.js';
import { removeAttributeMutator } from '../mutations/attributeMutations.js';
import { runMutation } from '../testing/runMutation.js';

const evidence = (
  kind: EvidenceEntityAST['kind'],
  name: string,
  label: string,
): EvidenceEntityAST => ({
  type: 'entity',
  category: 'evidence',
  id: globalThis.crypto.randomUUID(),
  key: `evidence.${kind.replaceAll('_', '-')}`,
  kind,
  name,
  label,
});

const receipt = evidence(
  'fulfillment_confirmation',
  'Payment Confirmation',
  '付款确认',
);

const reload = (document: ReturnType<typeof createEmptyDomainModel>) =>
  parseModelSourceFiles(serializeDomainModel(document), { validate: true });

describe('evidence-first authoring', () => {
  it('persists the four lifecycle kinds and supports undo back to an empty model', () => {
    const empty = createEmptyDomainModel();
    const nodes = [
      evidence('rfp', 'Inquiry', '询价'),
      evidence('proposal', 'Quotation', '报价'),
      evidence('contract', 'Oral Agreement', '口头合同'),
      receipt,
    ];
    const session = createModelSession({
      document: empty,
    });
    const command = {
      operator: 'create_entities' as const,
      input: { entities: nodes.map(({ id: _, ...entity }) => entity) },
    };
    const { transaction } = prepareCommittedTransaction(
      empty,
      {
        operator: command.operator,
        command,
        rationale: '补充已知凭证',
        patches: [{ op: 'test', path: '', value: empty }],
      },
      'agent',
    );
    if (!transaction) throw new Error('Expected a transaction');
    session.applyCommittedTransaction(transaction);
    const parsed = reload(session.getDocument());
    expect(parsed.issues).toEqual([]);
    expect(parsed.document.entities).toEqual(
      expect.arrayContaining(
        nodes.map(({ key, kind }) => expect.objectContaining({ key, kind })),
      ),
    );
    expect(parsed.document.manifest.entryContextRefs).toEqual([]);
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(empty);
    expect(reload(empty).issues).toEqual([]);
    expect(session.redo()).toBe(true);
  });

  it('links a source and pairs the same confirmation without inventing a context or time', () => {
    const amount = {
      name: 'agreed_amount',
      label: '已确认交易金额',
      meaning: '交易双方约定的金额',
      valueType: 'int' as const,
      keyData: true,
    };
    const paymentRequest = {
      ...evidence('fulfillment_request', 'Payment Claim', '收款主张'),
      attributes: [{ ...amount, source: { kind: 'request-input' as const } }],
    };
    const document = createEmptyDomainModel();
    document.entities.push(
      { ...receipt, attributes: [amount] },
      paymentRequest,
    );
    const session = createModelSession({ document });
    expect(buildKeyDataLedger(session.getDocument()).decisionOwed).toHaveLength(
      1,
    );
    session.dispatch({
      operator: 'split_evidence_to_pair',
      input: {
        evidenceRef: receipt.id,
        request: { mode: 'reuse', ref: paymentRequest.id },
        inputAttributes: [
          { confirmationAttribute: amount.name, requestAttribute: amount.name },
        ],
      },
    });
    const after = session.getDocument();
    expect(
      session
        .getGraph()
        .fulfillmentPair(paymentRequest.id)
        ?.confirmations.map(({ id }) => id),
    ).toEqual([receipt.id]);
    expect(buildKeyDataLedger(after).entries[0]).toMatchObject({
      source: 'preceding-evidence',
      providers: [{ ref: paymentRequest.id, attribute: amount.name }],
    });
    expect(analyzeTraceability(after).document.edges).toEqual([
      {
        source: `${paymentRequest.id}#${amount.name}`,
        target: `${receipt.id}#${amount.name}`,
        sourceKind: 'preceding-evidence',
      },
    ]);
    expect(reload(after).issues).toEqual([]);
    expect(() =>
      runMutation(after, (draft) =>
        removeAttributeMutator(draft, paymentRequest.id, amount.name, {
          cascade: true,
        }),
      ),
    ).toThrow(/still referenced/);
    session.dispatch({
      operator: 'bind_key_data_source',
      input: {
        evidenceRef: paymentRequest.id,
        attribute: amount.name,
        decision: {
          kind: 'direct',
          source: {
            kind: 'preceding-evidence',
            entityRef: receipt.id,
            attribute: amount.name,
          },
        },
      },
    });
    const cyclic = session.getDocument();
    expect(reload(cyclic).issues).toEqual([]);
    expect(analyzeTraceability(cyclic).document.edges).toEqual([]);
    expect(buildKeyDataLedger(cyclic).decisionOwed).toHaveLength(2);
    expect(buildFmCheckReport({ model: cyclic }).report).toMatchObject({
      consistent: true,
      advisories: [
        expect.objectContaining({
          code: 'ATTRIBUTE_SOURCE_UNVERIFIED',
          message: expect.stringContaining('cycle'),
        }),
        expect.objectContaining({
          code: 'ATTRIBUTE_SOURCE_UNVERIFIED',
          message: expect.stringContaining('cycle'),
        }),
      ],
    });
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(after);
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(document);
  });

  it('saves an unresolved provider but keeps the key data item pending', () => {
    const model = createEmptyDomainModel();
    model.entities.push({
      ...receipt,
      attributes: [
        {
          name: 'amount',
          label: '金额',
          meaning: '实付金额',
          keyData: true,
          source: {
            kind: 'contract-term',
            entityRef: '466e6e8f-0007-5214-a897-687916a996d8',
            attribute: 'price',
          },
        },
      ],
    });
    expect(reload(model).issues).toEqual([]);
    expect(buildKeyDataLedger(model).decisionOwed[0]).toMatchObject({
      attribute: 'amount',
      providers: [],
    });
    expect(buildFmCheckReport({ model }).report).toMatchObject({
      consistent: true,
      advisories: [
        expect.objectContaining({
          code: 'ATTRIBUTE_SOURCE_UNVERIFIED',
          entityId: receipt.id,
        }),
      ],
    });
  });

  it('reports malformed source declarations as errors rather than tracing them', () => {
    const model = createEmptyDomainModel();
    model.entities.push({
      ...receipt,
      attributes: [
        {
          name: 'amount',
          label: '金额',
          meaning: '实付金额',
          keyData: true,
          source: null as never,
        },
      ],
    });
    const { report } = buildFmCheckReport({ model });
    expect(report.consistent).toBe(false);
    expect(report.errors.join('\n')).toContain('attributes[0].source');
  });

  it('reports missing responsibility and time as scope gaps, not graph errors', () => {
    const model = createEmptyDomainModel();
    const id = '05310dfc-5ec1-5b30-a90f-da60ce735658';
    model.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'contract',
        id,
        key: 'context.sales',
        name: 'Sales',
        label: '销售',
      },
      { ...receipt, contextRef: id },
    );
    const { report } = buildFmCheckReport({ model, scopeRefs: [id] });
    expect(report).toMatchObject({
      consistent: true,
      complete: false,
      errors: [],
    });
    expect(report.gaps.join('\n')).toMatch(/responsibleRoleRef/);
    expect(report.gaps.join('\n')).toMatch(/occurrence/);
  });
});
