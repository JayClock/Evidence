import { describe, expect, it, vi } from 'vitest';
import {
  JsonPatchSchema,
  type JsonPatchOperation,
} from '@evidence-poc/evidence-schema';
import {
  applyModelPatches,
  executeOperator,
  prepareCommittedTransaction,
  type ModelSession,
  createModelSession,
} from '../index.js';
import { toJsonPatches } from './jsonPatches.js';
import { runMutation } from '../testing/runMutation.js';
import {
  createPaymentStory,
  createProcurementModel,
} from '../testing/modelFixture.js';

const base = () => createProcurementModel();
const subject = () => createModelSession({ document: base() });

const replay = (
  session: ModelSession,
  patches: readonly JsonPatchOperation[],
  rationale = '测试 RFC 6902',
) => {
  const { transaction } = prepareCommittedTransaction(
    session.getDocument(),
    { operator: 'apply_model_patch', rationale, patches },
    'agent',
  );
  if (transaction) session.applyCommittedTransaction(transaction);
};

describe('RFC 6902 patch transactions', () => {
  it('supports all six operations as one reversible batch', () => {
    const session = subject();
    const before = session.getDocument();
    replay(
      session,
      [
        {
          op: 'test',
          path: '/entities/0/id',
          value: 'e0d0675e-06b3-5915-af89-0107287723fe',
        },
        { op: 'add', path: '/entities/0/notes', value: 'added' },
        { op: 'replace', path: '/entities/0/notes', value: 'replaced' },
        { op: 'copy', from: '/entities/0/notes', path: '/entities/1/notes' },
        { op: 'move', from: '/entities/1/notes', path: '/entities/2/notes' },
        { op: 'remove', path: '/entities/0/notes' },
      ],
      'agent:notes',
    );
    const after = session.getDocument();
    expect(after.entities[2].notes).toBe('replaced');
    expect(after.entities[0]).not.toHaveProperty('notes');
    expect(after.entities[1]).not.toHaveProperty('notes');
    expect(session.undo()).toBe(true);
    expect(session.getDocument()).toStrictEqual(before);
    expect(session.canUndo()).toBe(false);
    session.redo();
    expect(session.getDocument()).toStrictEqual(after);
  });

  it('inserts, appends, copies and moves array entries using their evolving indices', () => {
    const session = subject();
    const before = session.getDocument();
    replay(session, [
      {
        op: 'add',
        path: '/entities/0/rootRefs/0',
        value: 'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
      },
      {
        op: 'add',
        path: '/entities/0/rootRefs/-',
        value: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      },
      {
        op: 'copy',
        from: '/entities/0/rootRefs/0',
        path: '/entities/0/rootRefs/1',
      },
      {
        op: 'move',
        from: '/entities/0/rootRefs/0',
        path: '/entities/0/rootRefs/3',
      },
    ]);
    const context = session.getDocument().entities[0];
    expect(context.category === 'context' && context.rootRefs).toEqual([
      'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
      'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
    ]);
    session.undo();
    expect(session.getDocument()).toStrictEqual(before);
  });

  it('copies objects by value, without aliasing future writes or freezing caller input', () => {
    const session = subject();
    const entity = {
      type: 'entity',
      id: '0ae78c96-d610-5aa6-ae5c-c8c617c77701',
      key: 'party.auditor',
      category: 'participant',
      kind: 'party',
      name: 'Auditor',
      label: '审计员',
    };
    replay(session, [{ op: 'add', path: '/entities/-', value: entity }]);
    expect(Object.isFrozen(entity)).toBe(false);
    entity.label = 'caller changed';
    expect(session.getDocument().entities.at(-1)?.label).toBe('审计员');
    replay(session, [
      {
        op: 'copy',
        from: '/entities/0/rootRefs',
        path: '/manifest/entryContextRefs',
      },
      {
        op: 'replace',
        path: '/manifest/entryContextRefs/0',
        value: '2da449be-a588-5bae-a003-e992e75c00de',
      },
    ]);
    const context = session.getDocument().entities[0];
    expect(context.category === 'context' && context.rootRefs).toEqual([
      'bec92c11-2455-5e8f-a8c0-07e6e3759259',
    ]);
  });

  it('supports escaped pointer keys and preserves numeric object keys', () => {
    const session = subject();
    const story = createPaymentStory();
    story.steps[0].values = { 'a/b~c': { '0': 'old' }, '': true };
    replay(session, [
      { op: 'add', path: '/stories/-', value: story },
      {
        op: 'replace',
        path: '/stories/0/steps/0/values/a~1b~0c/0',
        value: 'new',
      },
      { op: 'test', path: '/stories/0/steps/0/values/', value: true },
    ]);
    expect(session.getDocument().stories[0].steps[0].values).toEqual({
      'a/b~c': { '0': 'new' },
      '': true,
    });
  });

  it('replaces the root even after earlier writes and restores it exactly', () => {
    const session = subject();
    const before = session.getDocument();
    const replacement = base();
    replacement.manifest.name = 'Replacement';
    replay(session, [
      { op: 'replace', path: '/entities/0/label', value: 'discarded' },
      { op: 'replace', path: '', value: replacement },
      { op: 'add', path: '/readme', value: 'new root' },
    ]);
    expect(session.getDocument()).toStrictEqual({
      ...replacement,
      readme: 'new root',
    });
    session.undo();
    expect(session.getDocument()).toStrictEqual(before);
  });

  it('treats successful test-only and empty batches as no-ops, retaining redo and cached graph', () => {
    const session = subject();
    session.dispatch({
      operator: 'rename_entity',
      input: {
        entityId: 'e0d0675e-06b3-5915-af89-0107287723fe',
        field: 'label',
        value: 'changed',
      },
    });
    session.undo();
    const before = session.getDocument();
    const graph = session.getGraph();
    const listener = vi.fn();
    session.subscribe(listener);
    expect(applyModelPatches(before, [])).toBe(before);
    replay(session, [{ op: 'test', path: '', value: before }]);
    expect(session.getDocument()).toBe(before);
    expect(session.getGraph()).toBe(graph);
    expect(session.canRedo()).toBe(true);
    expect(listener).not.toHaveBeenCalled();
  });

  it.each([
    [{ op: 'test', path: '/manifest/id', value: 'wrong' }],
    [{ op: 'replace', path: '/entities/9999/label', value: 'bad' }],
    [{ op: 'remove', path: '/missing' }],
    [{ op: 'copy', from: '/missing', path: '/readme' }],
    [{ op: 'move', from: '/entities/0', path: '/entities/0/child' }],
    [{ op: 'replace', path: '/entities', value: null }],
    [{ op: 'remove', path: '' }],
    [{ op: 'add', path: '/entities/9999', value: {} }],
  ] satisfies [JsonPatchOperation][])(
    'rejects invalid batches atomically: %j',
    (operation) => {
      const session = subject();
      session.dispatch({
        operator: 'rename_entity',
        input: {
          entityId: 'e0d0675e-06b3-5915-af89-0107287723fe',
          field: 'label',
          value: 'edited',
        },
      });
      session.undo();
      const before = session.getDocument();
      const graph = session.getGraph();
      const listener = vi.fn();
      session.subscribe(listener);
      expect(() =>
        replay(session, [
          { op: 'replace', path: '/entities/0/label', value: 'must roll back' },
          operation,
        ]),
      ).toThrow();
      expect(session.getDocument()).toBe(before);
      expect(session.getGraph()).toBe(graph);
      expect(session.canUndo()).toBe(false);
      expect(session.canRedo()).toBe(true);
      expect(listener).not.toHaveBeenCalled();
    },
  );

  it.each(['01', '-1', '+1', '1.0', '4294967296', '-'])(
    'rejects non-RFC array indices on reads: %s',
    (index) => {
      expect(() =>
        applyModelPatches(base(), [
          {
            op: 'test',
            path: `/entities/${index}/id`,
            value: 'e0d0675e-06b3-5915-af89-0107287723fe',
          },
        ]),
      ).toThrow();
    },
  );

  it('rejects a move destination that is out of bounds after removal', () => {
    const document = base();
    expect(() =>
      applyModelPatches(document, [
        {
          op: 'move',
          from: '/entities/0',
          path: `/entities/${document.entities.length}`,
        },
      ]),
    ).toThrow();
  });

  it('rejects inherited properties as existing locations', () => {
    expect(() =>
      applyModelPatches(base(), [
        { op: 'copy', from: '/manifest/toString', path: '/readme' },
      ]),
    ).toThrow();
  });
});

describe('operator patch generation and preview', () => {
  it('generates serializable standard patches that reproduce a domain operator in a remote session', () => {
    const document = base();
    document.entities.push({
      type: 'entity',
      category: 'role',
      kind: 'context',
      id: '61f19fc7-93fd-5f3f-a798-970e803cfc60',
      key: 'role.transport',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      name: 'Transport',
      label: '运输',
    });
    const snapshot = structuredClone(document);
    const patch = executeOperator(
      document,
      {
        operator: 'expand_context_role',
        input: { contextRoleId: '61f19fc7-93fd-5f3f-a798-970e803cfc60' },
      },
      { source: 'agent' },
    );
    expect(document).toStrictEqual(snapshot);
    expect(
      JsonPatchSchema.safeParse(JSON.parse(JSON.stringify(patch.patches)))
        .success,
    ).toBe(true);
    const preview = applyModelPatches(document, patch.patches);
    const remote = createModelSession({ document });
    const { transaction } = prepareCommittedTransaction(
      document,
      {
        operator: patch.operator,
        rationale: patch.rationale,
        patches: [{ op: 'test', path: '', value: document }, ...patch.patches],
      },
      'agent',
    );
    if (!transaction) throw new Error('Expected a transaction');
    remote.applyCommittedTransaction(transaction);
    expect(remote.getDocument()).toStrictEqual(preview);
    expect(transaction.createdIds).toEqual(patch.createdIds);
    remote.undo();
    expect(remote.getDocument()).toStrictEqual(snapshot);
  });

  it('escapes Immer paths and snapshots recipe results', () => {
    expect(
      toJsonPatches([{ op: 'add', path: ['a/b', '~', 0], value: null }]),
    ).toEqual([{ op: 'add', path: '/a~1b/~0/0', value: null }]);
    const document = base();
    const patch = runMutation(document, (draft) => ({
      context: draft.entities[0],
    }));
    expect(patch.result.context.id).toBe(
      'e0d0675e-06b3-5915-af89-0107287723fe',
    );
    expect(patch.document).toBe(document);
  });
});
