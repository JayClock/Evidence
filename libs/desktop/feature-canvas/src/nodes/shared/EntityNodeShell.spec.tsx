import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  computeFulfillmentLayout,
  type FlowHighlightResult,
  type FlowNodeOverlay,
} from '@evidence/canvas-interaction';
import { createDomainGraph } from '@evidence/model-core';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { summarizeCards } from '../../cardSummary';
import * as liveChain from '../../LiveChainContext';
import { TestLeafNode } from '../testSupport';

const document = createDesktopFixture();
const layout = computeFulfillmentLayout(createDomainGraph(document));
const id = '6f95bdde-3c9e-530c-a110-0eb3b699638a';
const node = layout.nodeById.get(id)!;
const summary = summarizeCards(document).get(id)!;
const fork = { flowId: 'alternative', title: '补救', step: 1 };
const flowOverlay: FlowNodeOverlay = {
  nodeId: id,
  sequences: [1, 2],
  fallbackSequences: [2],
  role: 'breach',
  isStart: true,
  isEnd: true,
  isForkPoint: true,
  forkSequence: 1,
  forks: [fork],
};
const fallbackSteps: FlowHighlightResult['orderedSteps'] = [
  {
    sequence: 2,
    label: '2',
    stepId: 'confirm',
    storyId: 'delivery',
    activity: '确认',
    actorLabel: '供应方',
    summary: '交付确认',
    asOf: '',
    role: 'breach',
    workObjectLabel: '交付确认',
    inherited: false,
    workObjectRef: id,
    nodeId: id,
  },
];

afterEach(() => vi.restoreAllMocks());

it('composes primary selection, Flow decoration, separate badge controls and context selection', async () => {
  const onSelect = vi.fn(),
    onSelectFlowStep = vi.fn(),
    onSelectFork = vi.fn();
  render(
    <TestLeafNode
      node={node}
      summary={summary}
      viewMode="simplified"
      selected
      primarySelected
      flowOverlay={flowOverlay}
      fallbackSteps={fallbackSteps}
      stepMuted
      onSelect={onSelect}
      interaction={{
        flowActive: true,
        onSelectFlowStep,
        onSelectFork,
      }}
    />,
  );
  const card = screen.getByRole('button', { name: /交付确认/ });
  expect(card).toHaveClass('outline-primary');
  expect(card).toHaveAttribute('data-primary-selected', 'true');
  expect(card).toHaveAttribute('aria-pressed', 'true');
  expect(card).toHaveStyle({ opacity: '0.55' });
  for (const label of ['起', '终', '从第 1 步转入'])
    expect(within(card).getByText(label)).toBeVisible();
  expect(within(card).queryByRole('button')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '步骤 2' }));
  expect(onSelectFlowStep).toHaveBeenLastCalledWith(2);
  fireEvent.click(screen.getByRole('button', { name: '分支 · 补救' }));
  expect(onSelectFork).toHaveBeenCalledExactlyOnceWith(fork);
  expect(onSelect).not.toHaveBeenCalled();
  fireEvent.keyDown(card, { key: 'Enter', altKey: true });
  expect(onSelectFlowStep).toHaveBeenLastCalledWith(1);
  expect(onSelect).toHaveBeenLastCalledWith(id, false);
  fireEvent.contextMenu(card);
  fireEvent.click(await screen.findByRole('menuitem', { name: '选择对象' }));
  expect(onSelect.mock.calls).toEqual([
    [id, false],
    [id, false],
  ]);
});

it('renders the live step state and runs the selected step without selecting the card', () => {
  const onSelect = vi.fn(),
    focusStep = vi.fn(),
    runTo = vi.fn();
  const step: NonNullable<ReturnType<liveChain.LiveChainValue['stepOf']>> = {
    ref: 'delivery#confirm',
    routeId: 'confirm',
    entityId: id,
    roleRef: 'supplier',
    allowedRoles: [],
    method: 'POST',
    path: '/confirmation',
    url: 'http://stub.example/confirmation',
    navigation: { kind: 'entry', path: '/confirmation' },
    dependencies: [],
    callback: false,
    inputs: {},
    variables: {},
    caseIds: [],
    receipt: undefined,
  };
  const chain: liveChain.LiveChainValue = {
    enabled: true,
    busy: false,
    target: { mode: 'stub' },
    setTarget: vi.fn(),
    focusedStep: null,
    focusStep,
    runTo,
    stepOf: () => step,
    invoke: vi.fn(),
    reset: vi.fn(),
    roleOf: (chainStep) => chainStep.roleRef,
    setRole: vi.fn(),
    overlay: {
      nodes: new Map([[id, [{ ref: step.ref, status: 'ready' }]]]),
      edges: [],
    },
  };
  const chainHook = vi
    .spyOn(liveChain, 'useLiveChain')
    .mockReturnValue({ ...chain, stepOf: () => undefined });
  const leaf = (
    <TestLeafNode
      node={node}
      summary={summary}
      viewMode="standard"
      onSelect={onSelect}
    />
  );
  const { container, rerender } = render(leaf);
  const card = screen.getByRole('button', { name: /交付确认/ });
  const before = card.querySelector('[data-node-telemetry]');
  expect(before).toHaveClass('h-6');
  chainHook.mockReturnValue(chain);
  rerender(
    <TestLeafNode
      node={node}
      summary={summary}
      viewMode="standard"
      onSelect={onSelect}
    />,
  );
  expect(card).toHaveStyle({ width: '220px', height: '104px' });
  expect(card.querySelector('[data-node-telemetry]')).toBeNull();
  expect(container.querySelector('[data-live-chain-bar]')).toHaveClass('h-6');
  expect(within(card).queryByRole('button')).toBeNull();
  expect(card).toHaveAttribute('data-chain-status', 'ready');
  expect(screen.getByText('可运行')).toBeVisible();
  const run = screen.getByRole('button', { name: '▶ 运行' });
  expect(run).toHaveClass('h-control-xs', 'bg-primary');
  fireEvent.click(run);
  expect(focusStep).toHaveBeenCalledExactlyOnceWith(step.ref, id);
  expect(runTo).toHaveBeenCalledExactlyOnceWith(step.ref);
  expect(onSelect).not.toHaveBeenCalled();
  rerender(
    <TestLeafNode
      node={node}
      summary={summary}
      viewMode="simplified"
      outOfScope
    />,
  );
  const scopedCard = screen.getByRole('button', { name: /交付确认/ });
  expect(scopedCard).toHaveAttribute('aria-disabled', 'true');
  expect(scopedCard).not.toHaveAttribute('data-chain-status');
  expect(
    screen.queryByRole('button', { name: '▶ 运行' }),
  ).not.toBeInTheDocument();
});
