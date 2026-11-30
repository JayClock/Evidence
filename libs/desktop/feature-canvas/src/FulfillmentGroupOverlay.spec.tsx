import { render, screen } from '@testing-library/react';
import {
  computeFlowHighlight,
  computeFulfillmentLayout,
} from '@evidence-poc/evidence-canvas-interaction';
import {
  createDomainGraph,
  resolveStorySteps,
} from '@evidence-poc/evidence-model-core';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { createDesktopStoryFixture } from '@evidence-poc/desktop-testing/story';
import { FulfillmentGroupOverlay } from './FulfillmentGroupOverlay';

it('labels the peer frame and draws the period and its moments only in detailed views', () => {
  const layout = computeFulfillmentLayout(
    createDomainGraph(createDesktopFixture()),
    'standard',
  );
  const { rerender, container } = render(
    <FulfillmentGroupOverlay layout={layout} viewMode="simplified" />,
  );
  expect(
    screen.getByRole('heading', { name: /权责履约：交付请求/ }),
  ).toBeVisible();
  expect(
    container.querySelector('[data-fulfillment-group="evidence.request"]'),
  ).toHaveStyle({
    borderColor: '#e5a4b4',
    backgroundColor: 'rgba(255, 241, 245, 0.3)',
  });
  expect(screen.queryByRole('img')).toBeNull();
  rerender(<FulfillmentGroupOverlay layout={layout} viewMode="standard" />);
  expect(screen.getByRole('img', { name: '时段与时刻时间线' })).toBeVisible();
  expect(
    container.querySelectorAll('[data-timeline="evidence.request"] circle'),
  ).toHaveLength(layout.timelines[0]!.momentXs.length);
});

it('keeps a frame and its timeline visible when only its confirmation participates', () => {
  const doc = createDesktopStoryFixture();
  const story = doc.stories[0]!;
  const graph = createDomainGraph(doc);
  const layout = computeFulfillmentLayout(graph, 'standard');
  const highlight = (index: number) =>
    computeFlowHighlight({
      graph,
      layout,
      story,
      resolvedSteps: [resolveStorySteps(doc, story.id)[index]!],
    });
  const { container, rerender } = render(
    <FulfillmentGroupOverlay
      layout={layout}
      viewMode="standard"
      flowHighlight={highlight(2)}
    />,
  );
  const group = container.querySelector(
    '[data-fulfillment-group="evidence.request"]',
  );
  const timeline = container.querySelector(
    '[data-timeline="evidence.request"]',
  );
  expect(group).toHaveStyle({ opacity: '1' });
  expect(timeline).toHaveAttribute('opacity', '1');
  rerender(
    <FulfillmentGroupOverlay
      layout={layout}
      viewMode="standard"
      flowHighlight={highlight(0)}
    />,
  );
  expect(group).toHaveStyle({ opacity: '0.15' });
  expect(timeline).toHaveAttribute('opacity', '0.15');
});
