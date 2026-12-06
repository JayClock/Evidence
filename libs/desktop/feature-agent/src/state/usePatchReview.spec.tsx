import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  createModelSession,
  prepareCommittedTransaction,
} from '@evidence-poc/evidence-model-core';
import type { EntityCreation } from '@evidence-poc/evidence-schema';

import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence-poc/evidence-model-core/testing';
import { usePatchReview } from './usePatchReview';
import { installDesktopApi } from '@evidence-poc/desktop-testing/desktopApi';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';

const participant = (
  key: string,
  name: string,
  label: string,
): EntityCreation => ({
  type: 'entity',
  key,
  category: 'participant',
  contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
  kind: 'party',
  name,
  label,
});

const setup = () => {
  installDesktopApi();

  const session = createModelSession({
    document: createDesktopFixture(),
    historyLimit: 1,
  });
  const before = session.getDocument();
  const { result } = renderHook(() => usePatchReview(session));
  const current = () => result.current;

  /** Applies one agent-shaped patch and records it as the pending review. */
  const apply = (
    entities: readonly EntityCreation[],
    rationale = '新增审计员',
    turnId = 'turn-1',
  ): void => {
    const document = session.getDocument();
    const command = {
      operator: 'create_entities' as const,
      input: { entities: [...entities] },
    };
    const { transaction } = prepareCommittedTransaction(
      document,
      {
        operator: command.operator,
        command,
        rationale,
        patches: [{ op: 'test', path: '', value: document }],
      },
      'agent',
    );
    if (!transaction) throw new Error('Expected a transaction');
    act(() => session.applyCommittedTransaction(transaction, { turnId }));
  };

  return {
    session,
    before,
    apply,
    current,
    settle: (action: 'accept' | 'revert') => {
      act(() => {
        current()[action]();
      });
    },
    editOnTop: () => {
      act(() => {
        session.dispatch({
          operator: 'rename_entity',
          input: {
            entityId: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
            label: '后续合同名称',
          },
        });
      });
    },
  };
};

describe('usePatchReview', () => {
  it('keeps nothing pending until a patch is recorded', () => {
    expect(setup().current().review).toBeNull();
  });

  it('names what the patch added, changed and removed', () => {
    const harness = setup();

    harness.apply([participant('party.auditor', 'Auditor', '审计员')]);

    expect(harness.current().review).toMatchObject({
      transactions: [
        {
          rationale: '创建业务对象',
          operator: 'create_entities' as const,
          source: 'agent',
        },
      ],
      addedIds: [expect.any(String)],
      removedIds: [],
      storyDrifts: [],
      modifiedIds: [],
      revertable: true,
    });
    expect(
      harness
        .current()
        .review?.overlay.marks.get(
          harness.session.getDocument().entities.at(-1)!.id,
        ),
    ).toBe('added');
  });

  it('computes drift from the whole pending turn and restores its original snapshot', () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    document.stories.push(story);
    const sign = story.steps[0];
    const session = createModelSession({ document });
    const before = session.getDocument();
    const { result } = renderHook(() => usePatchReview(session));
    const { transaction } = prepareCommittedTransaction(
      before,
      {
        operator: 'add_attribute',
        rationale: '要求填写币种',
        patches: [{ op: 'test', path: '', value: before }],
        command: {
          operator: 'add_attribute',
          input: {
            entityId: sign.workObjectRef,
            attribute: {
              name: 'currency',
              label: '币种',
              meaning: '结算币种',
              valueType: 'string',
              required: true,
            },
          },
        },
      },
      'agent',
    );
    act(() =>
      session.applyCommittedTransaction(transaction!, { turnId: 'edit' }),
    );
    expect(result.current.review?.storyDrifts).toMatchObject([
      { storyId: story.id, stepId: sign.id, reason: 'missing_required_field' },
    ]);
    act(() =>
      session.dispatch(
        {
          operator: 'upsert_story_step',
          input: {
            storyId: story.id,
            step: { ...sign, values: { ...sign.values, currency: 'CNY' } },
          },
        },
        { review: { turnId: 'edit' } },
      ),
    );
    expect(result.current.review?.storyDrifts).toEqual([]);
    act(() => result.current.revert());
    expect(session.getDocument()).toBe(before);
  });

  it('reverts three steps in one event to the exact pre-turn snapshot', () => {
    const harness = setup();

    harness.apply([participant('party.auditor', 'Auditor', '审计员')]);
    harness.apply(
      [participant('party.manager', 'Manager', '主管')],
      '新增主管',
    );
    harness.apply([participant('party.agent', 'Agent', '代理')], '新增代理');
    expect(harness.current().review).toMatchObject({
      turnId: 'turn-1',
      transactions: [
        { rationale: '创建业务对象' },
        { rationale: '创建业务对象' },
        { rationale: '创建业务对象' },
      ],
      addedIds: expect.arrayContaining(
        harness.session
          .getDocument()
          .entities.slice(-3)
          .map(({ id }) => id),
      ),
    });
    const listener = vi.fn();
    harness.session.subscribe(listener);
    harness.settle('revert');

    expect(harness.current().review).toBeNull();
    expect(harness.session.getDocument()).toBe(harness.before);
    expect(listener).toHaveBeenCalledExactlyOnceWith({
      type: 'document-changed',
      action: 'revert-review',
    });
    expect(harness.session.redo()).toBe(false);
  });

  it('keeps the turn as one undoable history entry without touching the model', () => {
    const harness = setup();

    harness.apply([participant('party.auditor', 'Auditor', '审计员')]);
    harness.apply([participant('party.manager', 'Manager', '主管')]);
    const after = harness.session.getDocument();
    harness.settle('accept');

    expect(harness.current().review).toBeNull();
    expect(harness.session.getDocument()).toBe(after);
    expect(harness.session.undo()).toBe(true);
    expect(harness.session.getDocument()).toEqual(harness.before);
    expect(harness.session.redo()).toBe(true);
    expect(harness.session.getDocument()).toEqual(after);
  });

  it('refuses an unrelated edit or turn while review is pending', () => {
    const harness = setup();

    harness.apply([participant('party.auditor', 'Auditor', '审计员')]);
    expect(harness.editOnTop).toThrow('请先完成当前修改复核');
    expect(() =>
      harness.apply(
        [participant('party.manager', 'Manager', '主管')],
        '新回合',
        'turn-2',
      ),
    ).toThrow('请先完成当前修改复核');
    expect(harness.session.undo()).toBe(false);
    expect(harness.current().review).toMatchObject({
      turnId: 'turn-1',
      addedIds: [expect.any(String)],
    });
  });
});
