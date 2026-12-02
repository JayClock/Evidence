import { createDesktopStoryFixture } from '@evidence-poc/desktop-testing/story';
import {
  applySimulationToFlowHighlight,
  computeFlowHighlight,
  computeFulfillmentLayout,
  placeStoryCallout,
  type CalloutPlacementResult,
} from '@evidence-poc/evidence-canvas-interaction';
import {
  createDomainGraph,
  resolveStorySteps,
} from '@evidence-poc/evidence-model-core';
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useStoryCalloutPlacement } from './useStoryCalloutPlacement';

vi.mock(
  '@evidence-poc/evidence-canvas-interaction',
  async (importOriginal) => ({
    ...(await importOriginal<
      typeof import('@evidence-poc/evidence-canvas-interaction')
    >()),
    placeStoryCallout: vi.fn(),
  }),
);

function pendingPlacement() {
  let resolve!: (placement: CalloutPlacementResult) => void;
  const promise = new Promise<CalloutPlacementResult>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

it('discards stale step and viewport results and docks immediately at distant zoom', async () => {
  const document = createDesktopStoryFixture();
  const graph = createDomainGraph(document);
  const story = document.stories[0]!;
  const layout = computeFulfillmentLayout(graph);
  const resolvedSteps = resolveStorySteps(document, story.id);
  const base = computeFlowHighlight({ graph, layout, story, resolvedSteps });
  if (!base) throw new Error('Expected a flow highlight for the story fixture');
  const flowForStep = (activeStep: number) =>
    applySimulationToFlowHighlight(base, {
      activeStep,
      blockedScenes: new Set(),
      breachedStep: null,
      triggeredRuleCount: 0,
      forksByStep: new Map(),
    });
  const first = pendingPlacement();
  const second = pendingPlacement();
  const afterZoom = pendingPlacement();
  const compute = vi.mocked(placeStoryCallout);
  compute
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise)
    .mockReturnValueOnce(afterZoom.promise);
  const viewport = { x: 0, y: 0, width: 960, height: 720, zoom: 1 };
  const one = { flow: flowForStep(1), layout, viewport };
  const two = { ...one, flow: flowForStep(2) };
  const { result, rerender } = renderHook(useStoryCalloutPlacement, {
    initialProps: one,
  });
  rerender(two);
  const newPlacement = {
    side: 'right',
    rect: { x: 300, y: 200, width: 272, height: 64 },
    score: 0,
  } as const;
  await act(async () => second.resolve(newPlacement));
  await act(async () => first.resolve({ ...newPlacement, side: 'left' }));
  expect(result.current.placement).toEqual(newPlacement);

  rerender({ ...two, viewport: { ...viewport, zoom: 1.2 } });
  expect(result.current.placement).toEqual(newPlacement);
  rerender({ ...two, viewport: { ...viewport, zoom: 0.3 } });
  expect(result.current.placement).toMatchObject({
    side: 'docked',
    rect: null,
  });
  await act(async () => afterZoom.resolve(newPlacement));
  expect(result.current.placement).toMatchObject({
    side: 'docked',
    rect: null,
  });
  expect(compute).toHaveBeenCalledTimes(3);
});
