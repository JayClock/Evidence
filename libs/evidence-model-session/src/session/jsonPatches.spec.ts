import { describe, expect, it } from 'vitest';
import { JsonPatchSchema, type JsonPatchOperation } from '@evidence/schema';
import {
  applyModelPatches,
  prepareCommittedTransaction,
  createModelSession,
} from '../index.js';
import { toJsonPatches } from './jsonPatches.js';
import { runMutation } from '../testing/runMutation.js';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';

const base = () => createProcurementModel();

describe('read-only RFC 6902 preview', () => {
  it('supports all six operations without editing the source', () => {
    const before = base();
    const after = applyModelPatches(before, [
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
    ]);
    expect(after.entities[2].notes).toBe('replaced');
    expect(after.entities[0]).not.toHaveProperty('notes');
    expect(after.entities[1]).not.toHaveProperty('notes');
    expect(before.entities[2]).not.toHaveProperty('notes');
  });

  it('inserts, appends, copies and moves array entries using their evolving indices', () => {
    const before = base();
    const after = applyModelPatches(before, [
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
    const context = after.entities[0];
    expect(context.category === 'context' && context.rootRefs).toEqual([
      'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
      'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      'e4a0b7ea-fa3d-5340-a4f8-70167c8f9337',
    ]);
    expect(before.entities[0]).toHaveProperty('rootRefs', [
      'bec92c11-2455-5e8f-a8c0-07e6e3759259',
    ]);
  });

  it('copies objects by value, without aliasing future writes or freezing caller input', () => {
    const before = base();
    const story = createPaymentStory();
    const title = story.title;
    const withStory = applyModelPatches(before, [
      { op: 'add', path: '/stories/-', value: story },
    ]);
    expect(Object.isFrozen(story)).toBe(false);
    story.title = 'caller changed';
    expect(withStory.stories.at(-1)?.title).toBe(title);
    const after = applyModelPatches(withStory, [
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
    const context = after.entities[0];
    expect(context.category === 'context' && context.rootRefs).toEqual([
      'bec92c11-2455-5e8f-a8c0-07e6e3759259',
    ]);
  });

  it('supports escaped pointer keys and preserves numeric object keys', () => {
    const before = base();
    const story = createPaymentStory();
    story.steps[0].values = { 'a/b~c': { '0': 'old' }, '': true };
    const after = applyModelPatches(before, [
      { op: 'add', path: '/stories/-', value: story },
      {
        op: 'replace',
        path: '/stories/0/steps/0/values/a~1b~0c/0',
        value: 'new',
      },
      { op: 'test', path: '/stories/0/steps/0/values/', value: true },
    ]);
    expect(after.stories[0].steps[0].values).toEqual({
      'a/b~c': { '0': 'new' },
      '': true,
    });
  });

  it('replaces the root even after earlier writes without editing the original', () => {
    const before = base();
    const replacement = base();
    replacement.manifest.name = 'Replacement';
    const after = applyModelPatches(before, [
      { op: 'replace', path: '/entities/0/label', value: 'discarded' },
      { op: 'replace', path: '', value: replacement },
      { op: 'add', path: '/readme', value: 'new root' },
    ]);
    expect(after).toStrictEqual({
      ...replacement,
      readme: 'new root',
    });
    expect(before).toStrictEqual(base());
  });

  it('returns the original document for a successful test-only or empty batch', () => {
    const before = base();
    expect(applyModelPatches(before, [])).toBe(before);
    expect(
      applyModelPatches(before, [{ op: 'test', path: '', value: before }]),
    ).toBe(before);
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
      const before = base();
      expect(() =>
        applyModelPatches(before, [
          { op: 'replace', path: '/entities/0/label', value: 'must roll back' },
          operation,
        ]),
      ).toThrow();
      expect(before).toStrictEqual(base());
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
    const command = {
      operator: 'grow_contract',
      input: {
        contracts: [
          {
            key: 'context.transport',
            label: '运输',
            contextRoleRef: 'role.transport',
            roles: [
              { key: 'role.client', label: '客户' },
              { key: 'role.carrier', label: '承运商' },
            ],
            contractEvidence: { key: 'evidence.carriage', label: '运输合同' },
          },
        ],
      },
    } satisfies import('../operators/registry.js').OperatorCommand<'grow_contract'>;
    const remote = createModelSession({ document });
    const { transaction } = prepareCommittedTransaction(
      document,
      {
        operator: command.operator,
        command,
        rationale: '展开角色',
        baseline: document,
      },
      'agent',
    );
    if (!transaction) throw new Error('Expected a transaction');
    expect(document).toStrictEqual(snapshot);
    expect(
      JsonPatchSchema.safeParse(JSON.parse(JSON.stringify(transaction.patches)))
        .success,
    ).toBe(true);
    const preview = applyModelPatches(document, transaction.patches);
    remote.applyCommittedTransaction(transaction);
    expect(remote.getDocument()).toStrictEqual(preview);
    expect(transaction.createdEntities).toHaveLength(4);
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
