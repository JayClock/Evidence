import { describe, expect, it, vi } from 'vitest';
import {
  createModelSession,
  primaryNodeIdOf,
  prepareCommittedTransaction,
  type ModelSession,
  type ModelSessionEvent,
} from '../index.js';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';

const session = (historyLimit?: number) =>
  createModelSession({ document: createProcurementModel(), historyLimit });
const rename = (
  subject: ModelSession,
  value: string,
  entityId = 'e0d0675e-06b3-5915-af89-0107287723fe',
) =>
  subject.dispatch({
    operator: 'upsert_entities',
    input: { entities: [{ ref: entityId, label: value }] },
  });
const remove = (subject: ModelSession, ...entityIds: string[]) =>
  subject.dispatch({
    operator: 'delete_entities',
    input: { entityRefs: entityIds, cascade: true },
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
      '186b3e07-8be8-5cea-ad93-f899c416d066',
    );
    expect(subject.getGraph()).not.toBe(graph);
    expect(subject.getDocument()).toBe(document);
    expect(document.entities[0]).toBe(before.entities[0]);
    expect(transaction).toMatchObject({
      operator: 'upsert_entities',
      source: 'ui',
      rationale: '重命名「付款申请」',
      affectedIds: ['186b3e07-8be8-5cea-ad93-f899c416d066'],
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

  it('dispatches story creation as a local transaction and supports undo and redo', () => {
    const subject = session();
    const before = subject.getDocument();
    const story = createPaymentStory();
    const { document, transaction } = subject.dispatch({
      operator: 'upsert_stories',
      input: { stories: [{ kind: 'fulfillment', story: story }] },
    });

    expect(document.stories).toEqual([...before.stories, story]);
    expect(transaction).toMatchObject({
      operator: 'upsert_stories',
      source: 'ui',
      createdIds: [story.id],
    });
    expect(subject.undo()).toBe(true);
    expect(subject.getDocument()).toEqual(before);
    expect(subject.redo()).toBe(true);
    expect(subject.getDocument()).toEqual(document);
  });

  it('rejects invalid and guarded commands without changing state', () => {
    const subject = session();
    subject.select('186b3e07-8be8-5cea-ad93-f899c416d066');
    rename(subject, 'changed');
    subject.undo();
    const before = subject.getDocument();
    const graph = subject.getGraph();
    const listener = vi.fn();
    subject.subscribe(listener);
    expect(() => rename(subject, ' ')).toThrow('请填写业务名称');
    expect(() =>
      remove(
        subject,
        '186b3e07-8be8-5cea-ad93-f899c416d066',
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      ),
    ).toThrow(/referenced/);
    expect(subject.getDocument()).toBe(before);
    expect(subject.getGraph()).toBe(graph);
    expect(subject.canRedo()).toBe(true);
    expect(primaryNodeIdOf(subject.getSelection())).toBe(
      '186b3e07-8be8-5cea-ad93-f899c416d066',
    );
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
    const { transaction, document: after } = remove(
      subject,
      '186b3e07-8be8-5cea-ad93-f899c416d066',
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    );
    expect(transaction?.affectedIds).toContain(
      '186b3e07-8be8-5cea-ad93-f899c416d066',
    );
    expect(transaction?.affectedIds).toContain('rule.payment-completed');
    expect(transaction?.affectedIds).not.toContain(
      'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
    );
    subject.undo();
    expect(subject.getDocument()).toStrictEqual(before);
    subject.redo();
    expect(subject.getDocument()).toStrictEqual(after);
  });

  it('rejects local transactions at the external replay boundary', () => {
    const subject = session();
    const before = subject.getDocument();
    const { transaction } = rename(session(), '本地修改');
    if (!transaction) throw new Error('Expected a local transaction');

    expect(() => {
      // @ts-expect-error Local transactions must also be rejected at runtime.
      subject.applyCommittedTransaction(transaction);
    }).toThrow(expect.objectContaining({ code: 'transaction.invalidSource' }));
    expect(subject.getDocument()).toBe(before);
    expect(subject.canUndo()).toBe(false);
  });

  it('replays a committed external transaction while local writes are locked', () => {
    const subject = session();
    const before = subject.getDocument();
    const { document: afterUi } = rename(subject, '新采购合同');
    const unlock = subject.lockDocument();
    const { transaction, document: afterMcp } = prepareCommittedTransaction(
      afterUi,
      {
        operator: 'update_model_manifest',
        rationale: '外部改名',
        command: {
          operator: 'update_model_manifest',
          input: { name: '外部名称' },
        },
        baseline: afterUi,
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

describe('turn checkpoints', () => {
  it('extends the same checkpoint and undo entry as each batch arrives', () => {
    const subject = session();
    const before = subject.getDocument();
    const story = createPaymentStory();
    const turnId = 'streaming-draft';
    const listener = vi.fn();
    subject.subscribe(listener);

    for (const command of [
      {
        operator: 'upsert_stories',
        input: { stories: [{ kind: 'fulfillment', story: story }] },
      },
      {
        operator: 'upsert_stories',
        input: {
          stories: [
            { kind: 'fulfillment', story: { ...story, title: '付款流程' } },
          ],
        },
      },
      { operator: 'update_model_manifest', input: { name: '采购业务' } },
    ] satisfies import('../operators/registry.js').OperatorCommand[]) {
      const baseline = subject.getDocument();
      const { transaction, document } = prepareCommittedTransaction(
        baseline,
        {
          operator: command.operator,
          command,
          baseline,
          rationale: '逐步起草',
        },
        'agent',
      );
      if (!transaction) throw new Error('Expected a transaction');
      subject.applyCommittedTurn([transaction], {
        turnId,
        ...(command.operator === 'upsert_stories' && {
          focusNodeId: 'payment',
        }),
      });
      expect(subject.getDocument()).toEqual(document);
    }

    const after = subject.getDocument();
    expect(subject.getCheckpoints()).toHaveLength(1);
    const [checkpoint] = subject.getCheckpoints();
    expect(checkpoint.beforeDocument).toBe(before);
    expect(checkpoint.afterDocument).toBe(after);
    expect(checkpoint.focusNodeId).toBe('payment');
    expect(checkpoint.transactions).toHaveLength(3);
    expect(checkpoint.changes.addedStoryIds).toEqual([story.id]);
    expect(
      listener.mock.calls.filter(
        ([event]) => event.type === 'document-changed',
      ),
    ).toHaveLength(3);
    expect(subject.undo()).toBe(true);
    expect(subject.getDocument()).toBe(before);
    expect(subject.canUndo()).toBe(false);
    expect(subject.redo()).toBe(true);
    expect(subject.getDocument()).toBe(after);
    expect(subject.restoreCheckpoint(turnId, 'before')).toBe(true);
    expect(subject.getDocument()).toBe(before);
  });

  it('applies a whole turn once and records history restores as undoable changes', () => {
    const subject = session();
    const original = subject.getDocument();
    const firstStory = createPaymentStory();
    const create = prepareCommittedTransaction(
      original,
      {
        operator: 'upsert_stories',
        rationale: '起草付款故事',
        baseline: original,
        command: {
          operator: 'upsert_stories',
          input: { stories: [{ kind: 'fulfillment', story: firstStory }] },
        },
      },
      'agent',
    );
    const story = { ...firstStory, title: '付款流程' };
    const update = prepareCommittedTransaction(
      create.document,
      {
        operator: 'upsert_stories',
        rationale: '修订付款故事',
        baseline: create.document,
        command: {
          operator: 'upsert_stories',
          input: { stories: [{ kind: 'fulfillment', story: story }] },
        },
      },
      'agent',
    );
    if (!create.transaction || !update.transaction)
      throw new Error('Expected both operations');
    const listener = vi.fn();
    subject.subscribe(listener);
    subject.applyCommittedTurn([create.transaction, update.transaction], {
      turnId: 'draft',
    });
    expect(
      listener.mock.calls.filter(
        ([event]) => event.type === 'document-changed',
      ),
    ).toHaveLength(1);
    expect(subject.getCheckpoints()).toMatchObject([
      { turnId: 'draft', changes: { addedStoryIds: [story.id] } },
    ]);
    expect(subject.getDocument().stories).toContainEqual(story);
    rename(subject, '本地修订');
    const local = subject.getDocument();
    expect(subject.restoreCheckpoint('draft')).toBe(true);
    expect(subject.getDocument()).toBe(original);
    expect(subject.undo()).toBe(true);
    expect(subject.getDocument()).toBe(local);
    expect(subject.restoreCheckpoint('draft', 'after')).toBe(true);
    expect(subject.getDocument()).toEqual(update.document);
  });
});

describe('selection and reload', () => {
  it('prunes the selected primary without restoring deleted focus on undo', () => {
    const subject = session();
    subject.selectNodes(
      [
        'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
        '186b3e07-8be8-5cea-ad93-f899c416d066',
        'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
        'missing',
      ],
      '186b3e07-8be8-5cea-ad93-f899c416d066',
    );
    expect(subject.getSelection()).toMatchObject({
      primaryId: '186b3e07-8be8-5cea-ad93-f899c416d066',
      nodeIds: [
        'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
        '186b3e07-8be8-5cea-ad93-f899c416d066',
      ],
    });
    expect(subject.canUndo()).toBe(false);
    remove(
      subject,
      '186b3e07-8be8-5cea-ad93-f899c416d066',
      '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    );
    expect(subject.getSelection()).toMatchObject({
      primaryId: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
      nodeIds: ['e4a0b7ea-fa3d-5340-a4f8-70167c8f9337'],
    });
    subject.undo();
    subject.toggleSelectNode('186b3e07-8be8-5cea-ad93-f899c416d066');
    subject.toggleSelectNode('e4a0b7ea-fa3d-5340-a4f8-70167c8f9337');
    subject.toggleSelectNode('186b3e07-8be8-5cea-ad93-f899c416d066');
    expect(subject.getSelection()).toEqual({ kind: 'none' });
  });

  it('clears a selected relationship when the operator removes it', () => {
    const subject = session();
    const relationshipId = 'relation.slip-references-request';
    subject.selectEdge(relationshipId);
    expect(subject.getSelection()).toEqual({
      kind: 'relationship',
      edgeId: relationshipId,
    });
    subject.dispatch({
      operator: 'delete_relationships',
      input: { relationshipIds: [relationshipId] },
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
