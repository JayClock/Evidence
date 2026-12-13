import { describe, expect, it } from 'vitest';
import { createEmptyDomainModel, isFulfillmentRequest } from '@evidence/schema';
import {
  analyzeTraceability,
  buildFmCheckReport,
  buildKeyDataLedger,
  parseModelSourceFiles,
  serializeDomainModel,
} from '@evidence/model-core';
import { createProcurementModel } from '@evidence/model-core/testing';
import { createModelSession, prepareCommittedTransaction } from '../index.js';
import { removeAttributeMutator } from '../mutations/attributeMutations.js';
import { runMutation } from '../testing/runMutation.js';

const reload = (document: ReturnType<typeof createEmptyDomainModel>) =>
  parseModelSourceFiles(serializeDomainModel(document), { validate: true });

describe('evidence-first authoring', () => {
  it('persists an atomic contract creation and undoes the agent write back to an empty model', () => {
    const empty = createEmptyDomainModel();
    const session = createModelSession({ document: empty });
    const command = {
      operator: 'create_contract_context' as const,
      input: { contextKey: 'context.trade', name: 'Trade', label: '交易合同' },
    };
    const { transaction } = prepareCommittedTransaction(
      empty,
      {
        operator: command.operator,
        command,
        rationale: '建立交易合同',
        baseline: empty,
      },
      'agent',
    );
    if (!transaction) throw new Error('Expected a transaction');
    session.applyCommittedTransaction(transaction);
    const parsed = reload(session.getDocument());
    expect(parsed.issues).toEqual([]);
    expect(parsed.document.entities).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'context.trade', kind: 'contract' }),
        expect.objectContaining({
          key: 'context.trade.agreement',
          kind: 'contract',
        }),
      ]),
    );
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(empty);
    expect(reload(empty).issues).toEqual([]);
    expect(session.redo()).toBe(true);
  });

  it('links a source across an existing fulfillment request and a promoted fact', () => {
    const amount = {
      name: 'agreed_amount',
      label: '已确认交易金额',
      meaning: '交易双方约定的金额',
      valueType: 'int' as const,
      keyData: true,
      required: true,
    };
    const document = createProcurementModel();
    const paymentRequest = document.entities.find(isFulfillmentRequest)!;
    const receipt = document.entities.find(
      ({ key }) => key === 'evidence.bank-slip',
    )!;
    paymentRequest.attributes!.push({ ...amount, source: { kind: 'fact' } });
    receipt.attributes!.push(amount);
    const session = createModelSession({ document });
    expect(buildKeyDataLedger(document).decisionOwed).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          entityRef: receipt.id,
          attribute: amount.name,
        }),
      ]),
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
    ).toContain(receipt.id);
    expect(
      buildKeyDataLedger(after).entries.find(
        ({ entityRef, attribute }) =>
          entityRef === receipt.id && attribute === amount.name,
      ),
    ).toMatchObject({
      source: 'preceding-evidence',
      providers: [{ ref: paymentRequest.id, attribute: amount.name }],
    });
    expect(analyzeTraceability(after).document.edges).toEqual(
      expect.arrayContaining([
        {
          source: `${paymentRequest.id}#${amount.name}`,
          target: `${receipt.id}#${amount.name}`,
          sourceKind: 'reference',
        },
      ]),
    );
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
            kind: 'reference',
            entityRef: receipt.id,
            attribute: amount.name,
          },
        },
      },
    });
    const cyclic = session.getDocument();
    expect(reload(cyclic).issues).toEqual([]);
    expect(
      analyzeTraceability(cyclic).document.edges.some(
        ({ source, target }) =>
          source.endsWith(`#${amount.name}`) ||
          target.endsWith(`#${amount.name}`),
      ),
    ).toBe(false);
    expect(
      buildKeyDataLedger(cyclic).decisionOwed.filter(
        ({ attribute }) => attribute === amount.name,
      ),
    ).toHaveLength(2);
    expect(buildFmCheckReport({ model: cyclic }).report).toMatchObject({
      consistent: true,
      advisories: expect.arrayContaining([
        expect.objectContaining({
          code: 'ATTRIBUTE_SOURCE_UNVERIFIED',
          message: expect.stringContaining('cycle'),
        }),
        expect.objectContaining({
          code: 'ATTRIBUTE_SOURCE_UNVERIFIED',
          message: expect.stringContaining('cycle'),
        }),
      ]),
    });
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(after);
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toEqual(document);
  });
});
