import { createDomainGraph } from '@evidence/model-core';
import type { GlossaryQuestion } from '@evidence/desktop-feature-ledger';
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { loadStoryLensScenario } from '../../../../tests/fixtures/storyLensCutover';
import { useGlossaryQuestion } from './useGlossaryQuestion';

async function fixture() {
  const { document } = await loadStoryLensScenario('normal');
  const graph = createDomainGraph(document);
  const revision = vi.fn(() => 7);
  const state = {
    session: { getGraph: () => graph, revision },
    persistenceRevision: 7,
    persistenceId: 'workspace-1',
    persistence: { kind: 'persisted' as const },
    reloadError: null,
  };
  const openConversation = vi.fn();
  const openTerm = vi.fn();
  const hook = renderHook(
    ({ state }) => useGlossaryQuestion({ state, openConversation, openTerm }),
    { initialProps: { state } },
  );
  return {
    document,
    graph,
    state,
    revision,
    openConversation,
    openTerm,
    ...hook,
  };
}

it('A01 keeps enterprise and role distinct and resolves only answer citations from that comparison', async () => {
  const { graph, result, openConversation, openTerm } = await fixture();
  const purchaser = graph.entities().find(({ label }) => label === '采购企业')!;
  const buyer = graph.entities().find(({ label }) => label === '采购方')!;
  const comparison: GlossaryQuestion = {
    terms: [
      { kind: 'object', entityId: purchaser.id },
      { kind: 'object', entityId: buyer.id },
    ],
    labels: [purchaser.label, buyer.label],
    nodeIds: [purchaser.id, buyer.id],
    prompt: '采购企业和采购方有什么区别？',
  };
  let contextId: string | false = false;
  act(() => {
    contextId = result.current.open(comparison);
  });
  expect(openConversation).toHaveBeenCalledOnce();
  const turn = result.current.active!;
  expect(turn.id).toBe(contextId);
  expect(turn.focus).toEqual({
    kind: 'entities',
    nodeIds: [purchaser.id, buyer.id],
    readOnly: true,
  });
  expect(turn.prefix).toContain(
    JSON.stringify({
      revision: 7,
      sources: comparison.terms.map((term, index) => ({
        number: index + 1,
        term,
        label: comparison.labels[index],
      })),
    }),
  );
  expect(result.current.answer(turn.id, '采购企业〔1〕')).toBeUndefined();
  act(() => expect(result.current.beginSend(turn)).toBe(true));
  const answer = result.current.answer(
    turn.id,
    '企业扮演采购方〔1〕〔2〕。〔2〕〔99〕 [伪造来源](file:///tmp/model.json)',
  );
  expect(answer?.sources.map(({ label }) => label)).toEqual([
    '采购企业',
    '采购方',
  ]);
  answer?.sources[1].open();
  expect(openTerm).toHaveBeenCalledExactlyOnceWith(
    comparison.terms[1],
    turn.id,
  );

  act(() => result.current.dismiss());
  expect(result.current.beginSend(turn)).toBe(false);
  act(() =>
    result.current.open({
      ...comparison,
      terms: [...comparison.terms].reverse(),
    }),
  );
  expect(result.current.active?.scope).not.toBe(turn.scope);
  const reversedTurn = result.current.active!;
  act(() => expect(result.current.beginSend(reversedTurn)).toBe(true));
  openTerm.mockClear();
  answer?.sources[0].open();
  expect(openTerm).toHaveBeenCalledExactlyOnceWith(
    comparison.terms[0],
    turn.id,
  );
  openTerm.mockClear();
  act(() => result.current.clear());
  answer?.sources[0].open();
  expect(openTerm).not.toHaveBeenCalled();
});

it('A02 binds fields and amount rules to verified hosts and invalidates old drafts and citation handlers', async () => {
  const { document, graph, result, rerender, state, revision, openTerm } =
    await fixture();
  const order = graph
    .entities()
    .find(
      (entry) => 'key' in entry && entry.key === 'contract.commodity-order',
    )!;
  const payment = graph
    .entities()
    .find((entry) => 'key' in entry && entry.key === 'confirmation.payment')!;
  const question: GlossaryQuestion = {
    terms: [
      { kind: 'field', entityId: order.id, attribute: 'total_amount_minor' },
      { kind: 'rule', ruleId: 'rule.payment-total' },
    ],
    labels: ['订单总价', '已付货款计算规则'],
    nodeIds: [order.id, payment.id],
    prompt: '总价如何影响付款确认？',
  };
  act(() =>
    expect(result.current.open({ ...question, nodeIds: [order.id] })).toBe(
      false,
    ),
  );
  act(() => expect(result.current.open(question)).toEqual(expect.any(String)));
  const turn = result.current.active!;
  expect(turn.prefix).toContain('total_amount_minor');
  expect(turn.prefix).toContain('rule.payment-total');
  act(() => expect(result.current.beginSend(turn)).toBe(true));
  const source = result.current.answer(turn.id, '按金额计算〔2〕')!.sources[0];
  revision.mockReturnValue(8);
  expect(result.current.beginSend(turn)).toBe(false);
  expect(result.current.answer(turn.id, '迟到的引用〔2〕')).toEqual({
    revision: 7,
    stale: true,
    sources: [],
  });
  source.open();
  expect(openTerm).not.toHaveBeenCalled();

  const rule = graph.getRule('rule.payment-total')!;
  const otherGraph = createDomainGraph({
    ...document,
    rules: document.rules.map((item) =>
      item === rule && item.kind === 'derivation'
        ? {
            ...item,
            bindings: {
              missing: { ref: 'a9c9a788-09dc-4cfe-b13c-8069d0f51048' },
            },
            target: { entityRef: payment.id, attribute: 'missing' },
          }
        : item,
    ),
  });
  rerender({
    state: {
      ...state,
      session: { getGraph: () => otherGraph, revision },
      persistenceId: 'workspace-2',
      persistenceRevision: 8,
    },
  });
  expect(result.current.answer(turn.id, '不能跨项目引用〔1〕')).toBeUndefined();
  expect(result.current.active).toBeUndefined();
  act(() => expect(result.current.open(question)).toBe(false));
});

it('invalidates active questions and old citations on a same-session rebind', async () => {
  const { graph, result, rerender, state, openTerm } = await fixture();
  const entity = graph.entities().find(({ label }) => label === '采购企业')!;
  const question: GlossaryQuestion = {
    terms: [{ kind: 'object', entityId: entity.id }],
    labels: [entity.label],
    nodeIds: [entity.id],
    prompt: '采购企业指什么？',
  };
  act(() => {
    result.current.open(question);
  });
  const old = result.current.active!;
  act(() => expect(result.current.beginSend(old)).toBe(true));
  const citation = result.current.answer(old.id, '采购企业〔1〕')!.sources[0];

  rerender({ state: { ...state, persistenceId: 'reopened' } });
  expect(result.current.active).toBeUndefined();
  expect(result.current.beginSend(old)).toBe(false);
  expect(result.current.answer(old.id, '旧引用〔1〕')).toBeUndefined();
  citation.open();
  expect(openTerm).not.toHaveBeenCalled();
  act(() => {
    result.current.open(question);
  });
  expect(result.current.active?.scope).toBe(old.scope);
  expect(result.current.active?.id).not.toBe(old.id);
});
