import { render, screen } from '@testing-library/react';
import { computeFulfillmentLayout } from '@evidence-poc/evidence-canvas-interaction';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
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
  expect(screen.queryByRole('img')).toBeNull();
  rerender(<FulfillmentGroupOverlay layout={layout} viewMode="standard" />);
  expect(screen.getByRole('img', { name: '时段与时刻时间线' })).toBeVisible();
  expect(
    container.querySelectorAll('[data-timeline="evidence.request"] circle'),
  ).toHaveLength(layout.timelines[0]!.momentXs.length);
});
