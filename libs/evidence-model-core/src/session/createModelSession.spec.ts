import { describe, expect, it, vi } from 'vitest';
import {
  createModelSession,
  primaryNodeIdOf,
  prepareCommittedTransaction,
  type ModelSession,
  type ModelSessionEvent,
  type DualOperatorCommand,
} from '../index.js';
import { createProcurementModel } from '../testing/modelFixture.js';

const session = (historyLimit?: number) =>
  createModelSession({ document: createProcurementModel(), historyLimit });
const rename = (
  subject: ModelSession,
  value: string,
  entityId = 'context.procurement',
) =>
  subject.dispatch({
    operator: 'rename_entity',
    input: { entityId, field: 'label', value },
  });
const remove = (subject: ModelSession, ...entityIds: string[]) =>
  subject.dispatch({
    operator: 'delete_entities',
    input: { entityIds, cascade: true },
  });

describe('operator dispatch', () => {
  it('updates immutably and emits semantic metadata for commit, undo and redo', () => {
    const subject = session();
    const before = subject.getDocument();
    const graph = subject.getGraph();
    const changes: ModelSessionEvent[] = [];
    subject.subscribe((event) => changes.push(event));
    const { document, transaction } = rename(
      subject,
      '付款申请',
      'request.payment',
    );
    expect(subject.getGraph()).not.toBe(graph);
    expect(subject.getDocument()).toBe(document);
    expect(document.entities[0]).toBe(before.entities[0]);
    expect(transaction).toMatchObject({
      operator: 'rename_entity',
      source: 'ui',
      rationale: '修改对象业务名',
      affectedIds: ['request.payment'],
      createdIds: [],
    });
    expect(subject.undo()).toBe(true);
    expect(subject.getDocument()).toStrictEqual(before);
    expect(subject.redo()).toBe(true);
    expect(subject.getDocument()).toStrictEqual(document);
    expect(changes.filter(({ type }) => type === 'document-changed')).toEqual(
      ['commit', 'undo', 'redo'].map((action) => ({
        type: 'document-changed',
        action,
        transaction,
      })),
    );
  });

  it('rejects server-only, invalid and guarded commands without changing state', () => {
    const subject = session();
    subject.select('request.payment');
    rename(subject, 'changed');
    subject.undo();
    const before = subject.getDocument();
    const graph = subject.getGraph();
    const listener = vi.fn();
    subject.subscribe(listener);
    const aiOnly = {
      operator: 'batch_add_evidence_stubs',
      input: { evidences: [] },
    } as const;
    // @ts-expect-error AI-only commands are excluded from the UI command union.
    const forbidden: DualOperatorCommand = aiOnly;
    expect(() => subject.dispatch(forbidden)).toThrow(
      expect.objectContaining({ code: 'operator.channelForbidden' }),
    );
    expect(() => rename(subject, ' ')).toThrow('请填写业务名称');
    expect(() => remove(subject, 'request.payment', 'role.buyer')).toThrow(
      /referenced/,
    );
    expect(subject.getDocument()).toBe(before);
    expect(subject.getGraph()).toBe(graph);
    expect(subject.canRedo()).toBe(true);
    expect(primaryNodeIdOf(subject.getSelection())).toBe('request.payment');
    expect(listener).not.toHaveBeenCalled();
  });

  it('does not record no-op edits or invalidate the graph', () => {
    const subject = session();
    rename(subject, 'changed');
    subject.undo();
    const before = subject.getDocument();
    const graph = subject.getGraph();
    const listener = vi.fn();
    const unsubscribe = subject.subscribe(listener);
    expect(rename(subject, before.entities[0].label).transaction).toBeNull();
    expect(subject.getDocument()).toBe(before);
    expect(subject.getGraph()).toBe(graph);
    expect(subject.canRedo()).toBe(true);
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
    rename(subject, 'new branch');
    expect(subject.canRedo()).toBe(false);
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('undo and redo', () => {
  it.each([1, 3, 100])('caps history at %i steps', (historyLimit) => {
    const subject = session(historyLimit);
    expect(subject.undo()).toBe(false);
    expect(subject.redo()).toBe(false);
    for (let i = 0; i < historyLimit + 2; i++) rename(subject, String(i));
    for (let i = 0; i < historyLimit; i++) expect(subject.undo()).toBe(true);
    expect(subject.getDocument().entities[0].label).toBe('1');
    expect(subject.undo()).toBe(false);
    for (let i = 0; i < historyLimit; i++) expect(subject.redo()).toBe(true);
    expect(subject.redo()).toBe(false);
  });

  it('round-trips cascading deletion and reports deleted IDs and affected endpoints', () => {
    const subject = session();
    const before = subject.getDocument();
    const { transaction, document: after } = remove(subject, 'request.payment');
    expect(transaction?.affectedIds).toContain('request.payment');
    expect(transaction?.affectedIds).toContain('rule.payment-completed');
    expect(transaction?.affectedIds).not.toContain('thing.product');
    subject.undo();
    expect(subject.getDocument()).toStrictEqual(before);
    subject.redo();
    expect(subject.getDocument()).toStrictEqual(after);
  });

  it('replays a committed external transaction while local writes are locked', () => {
    const subject = session();
    const before = subject.getDocument();
    const { document: afterUi } = rename(subject, '新采购合同');
    const unlock = subject.lockDocument();
    const { transaction, document: afterMcp } = prepareCommittedTransaction(
      afterUi,
      {
        operator: 'apply_model_patch',
        rationale: '外部改名',
        patches: [{ op: 'replace', path: '/manifest/name', value: '外部名称' }],
      },
      'mcp',
    );
    if (!transaction) throw new Error('Expected a transaction');
    const listener = vi.fn();
    subject.subscribe(listener);
    expect(() => rename(subject, '不能写入')).toThrow('AI 正在编辑');
    subject.applyCommittedTransaction(transaction);
    expect(listener.mock.calls[0][0]).toEqual({
      type: 'document-changed',
      action: 'commit',
      transaction,
    });
    expect(subject.getDocument()).toEqual(afterMcp);
    expect(subject.undo()).toBe(false);
    unlock();
    expect(subject.undo()).toBe(true);
    expect(subject.getDocument()).toStrictEqual(afterUi);
    expect(subject.undo()).toBe(true);
    expect(subject.getDocument()).toStrictEqual(before);
    expect(subject.redo()).toBe(true);
    expect(subject.redo()).toBe(true);
    expect(subject.getDocument()).toStrictEqual(afterMcp);
  });
});

describe('selection and reload', () => {
  it('prunes the selected primary without restoring deleted focus on undo', () => {
    const subject = session();
    subject.selectNodes(
      ['thing.product', 'request.payment', 'thing.product', 'missing'],
      'request.payment',
    );
    expect(subject.getSelection()).toMatchObject({
      primaryId: 'request.payment',
      nodeIds: ['thing.product', 'request.payment'],
    });
    expect(subject.canUndo()).toBe(false);
    remove(subject, 'request.payment');
    expect(subject.getSelection()).toMatchObject({
      primaryId: 'thing.product',
      nodeIds: ['thing.product'],
    });
    subject.undo();
    subject.toggleSelectNode('request.payment');
    subject.toggleSelectNode('thing.product');
    subject.toggleSelectNode('request.payment');
    expect(subject.getSelection()).toEqual({ kind: 'none' });
  });

  it('clears a selected relationship when the operator removes it', () => {
    const subject = session();
    const relationshipId = subject.getDocument().relationships[0].id;
    subject.selectEdge(relationshipId);
    expect(subject.getSelection()).toEqual({
      kind: 'relationship',
      edgeId: relationshipId,
    });
    subject.dispatch({
      operator: 'delete_relationship',
      input: { relationshipId },
    });
    expect(subject.getSelection()).toEqual({ kind: 'none' });
  });

  it('adopts externally reloaded documents and discards the old history', () => {
    const subject = session();
    const before = subject.getDocument();
    rename(subject, 'first');
    rename(subject, 'second');
    subject.undo();
    const listener = vi.fn();
    subject.subscribe(listener);
    subject.reloadDocument(before);
    expect(subject.getDocument()).toBe(before);
    expect(subject.canUndo()).toBe(false);
    expect(subject.canRedo()).toBe(false);
    expect(listener.mock.calls[0][0]).toEqual({
      type: 'document-changed',
      action: 'reload',
    });
  });
});
