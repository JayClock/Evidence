import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  createDomainGraph,
  projectBoundaryIndependence,
} from '@evidence/model-core';
import type { AggregateStory } from '@evidence/schema';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { reviewRoute } from '@evidence/desktop-testing/liveDelivery';
import { expect, it, vi } from 'vitest';
import { DomainBoundaryZoomView } from './DomainBoundaryZoomView';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';

const graph = createDomainGraph(createDesktopFixture());
const makeStory = (
  id: string,
  title: string,
  amount: number,
): AggregateStory => ({
  id,
  title,
  type: 'domain_story',
  contextRef: 'sales',
  rootEntityRef: 'contract',
  steps: [
    {
      id: 'sign',
      operation: 'create',
      actingRoleRef: 'buyer',
      entityRef: 'contract',
      values: { amount },
    },
  ],
});
const direct = makeStory('direct', '直接签约', 4500);
const quote = makeStory('quote', '经报价签约', 15000);
const source = {
  flowId: 'quote-business',
  stepRef: 'quote-business#sign',
  fieldName: 'amount',
  label: '业务故事 · 报价金额',
};

it('shows only the selected story and uses stable story and step references', async () => {
  const props = {
    graph,
    title: '采购',
    contextRef: 'sales',
    boundary: projectBoundaryIndependence(graph, 'sales'),
    label: (ref: string) => ref,
    onBack: vi.fn(),
    onOpenRelated: vi.fn(),
    onOpenSource: vi.fn(),
    onSelectStory: vi.fn(),
    onSelectStep: vi.fn(),
    resolveChainDebug: (flowId: string, intent: ChainStepOpenIntent) =>
      flowId === 'quote' ? { intent } : undefined,
    onOpenChainDebug: vi.fn(),
    engineering: false,
  };
  const view = render(
    <DomainBoundaryZoomView
      {...props}
      stories={[direct, quote]}
      activeRef="direct#sign"
      sources={[]}
    />,
  );
  expect(screen.getByText('4500')).toBeVisible();
  expect(screen.queryByText('15000')).toBeNull();
  fireEvent.keyDown(screen.getByRole('combobox', { name: '领域故事' }), {
    key: 'ArrowDown',
  });
  fireEvent.click(await screen.findByRole('option', { name: '经报价签约' }));
  expect(props.onSelectStory).toHaveBeenCalledExactlyOnceWith(quote);
  view.rerender(
    <DomainBoundaryZoomView
      {...props}
      stories={[direct, quote]}
      activeStoryId={quote.id}
      activeRef="direct#sign"
      sources={[source]}
    />,
  );
  expect(screen.queryByText('4500')).toBeNull();
  expect(screen.getByText('15000')).toBeVisible();
  const step = screen.getByRole('button', { name: /创建.*contract/ });
  expect(step).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(step);
  expect(props.onSelectStep).toHaveBeenCalledExactlyOnceWith(
    quote,
    quote.steps[0],
  );
  fireEvent.click(screen.getByRole('button', { name: source.label }));
  expect(props.onOpenSource).toHaveBeenCalledExactlyOnceWith(source);
  expect(props.onOpenChainDebug).not.toHaveBeenCalled();
  view.rerender(
    <DomainBoundaryZoomView
      {...props}
      stories={[direct, quote]}
      activeStoryId={quote.id}
      activeRef="quote#sign"
      sources={[source]}
      engineering
      routes={[directRoute, quoteRoute]}
    />,
  );
  expect(props.onOpenChainDebug).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: '联调此步' }));
  expect(props.onOpenChainDebug).toHaveBeenCalledExactlyOnceWith('quote', {
    mode: 'positive',
    stepRef: 'quote#sign',
    sequence: 1,
    routeId: 'quote-route',
  });
  view.rerender(
    <DomainBoundaryZoomView {...props} stories={[]} sources={[source]} />,
  );
  await waitFor(() => expect(screen.queryByRole('combobox')).toBeNull());
  expect(screen.getByText('尚未编写领域故事。')).toBeVisible();
  expect(screen.getByText('弹性边界独立性契约')).toBeVisible();
  expect(screen.getByRole('button', { name: source.label })).toBeVisible();
});

const directRoute = {
  ...reviewRoute('direct-route', 'create', {
    entityRef: 'contract',
    contextRef: 'sales',
  }),
  activatedByStories: ['direct'],
  allowedRoleLabels: [],
};
const quoteRoute = {
  ...reviewRoute('quote-route', 'create', {
    entityRef: 'contract',
    contextRef: 'sales',
  }),
  activatedByStories: ['quote'],
  allowedRoleLabels: [],
};
