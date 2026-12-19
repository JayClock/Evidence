import { useCanvasProjection } from './useCanvasProjection';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  computeFulfillmentLayout,
  EMPTY_GRAPH_LAYOUT,
  type CanvasViewMode,
} from '@evidence/canvas-interaction';
import { createDomainGraph } from '@evidence/model-core';
import { createDesktopFixture } from '@evidence/desktop-testing';

import { useGraphLayout } from './useGraphLayout';

vi.mock('@evidence/canvas-interaction', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('@evidence/canvas-interaction')>();
  return {
    ...actual,
    computeFulfillmentLayout: vi.fn(actual.computeFulfillmentLayout),
  };
});

const compute = vi.mocked(computeFulfillmentLayout);
const graphOf = () => createDomainGraph(createDesktopFixture());

beforeEach(() => {
  compute.mockClear();
});

describe('useGraphLayout', () => {
  it('reuses the exact layout on lens switches and recomputes only when the graph changes', () => {
    const graph = graphOf();
    const initialProps: { graph: typeof graph; viewMode: CanvasViewMode } = {
      graph,
      viewMode: 'standard',
    };
    const { result, rerender } = renderHook(
      ({ graph }) => useGraphLayout(graph),
      { initialProps },
    );
    const layout = result.current.layout;
    expect(
      layout.nodeById.get('9f790b4d-f91f-59f1-afa0-5408679f49dd')?.contextId,
    ).toBe('e0d0675e-06b3-5915-af89-0107287723fe');
    expect(
      layout.contextGroupById.get('e0d0675e-06b3-5915-af89-0107287723fe')
        ?.nodeIds,
    ).toContain('6f95bdde-3c9e-530c-a110-0eb3b699638a');
    rerender({ ...initialProps });
    expect(result.current.layout).toBe(layout);
    expect(compute).toHaveBeenCalledOnce();
    rerender({ graph, viewMode: 'simplified' });
    expect(result.current.layout).toBe(layout);
    expect(compute).toHaveBeenCalledOnce();
    const next = graphOf();
    rerender({ graph: next, viewMode: 'simplified' });
    expect(compute).toHaveBeenCalledTimes(2);
    expect(compute).toHaveBeenLastCalledWith(next, undefined);
  });

  it('clears geometry on failure and recovers on the next graph', () => {
    const { result, rerender } = renderHook(
      ({ graph }) => useGraphLayout(graph),
      { initialProps: { graph: graphOf() } },
    );
    compute.mockImplementationOnce(() => {
      throw new Error('bad layout');
    });
    rerender({ graph: graphOf() });
    expect(result.current.layout).toMatchObject(EMPTY_GRAPH_LAYOUT);
    expect(result.current.layout.nodeById.size).toBe(0);
    expect(result.current.layoutError).toBe('bad layout');
    rerender({ graph: graphOf() });
    expect(result.current.layoutError).toBeNull();
    expect(result.current.layout.nodes.length).toBeGreaterThan(0);
  });
});

it('keeps full geometry stable while switching the visible context projection', () => {
  const graph = graphOf();
  const context = 'e0d0675e-06b3-5915-af89-0107287723fe';
  const expanded = new Set<string>();
  const { result, rerender } = renderHook(
    (collapsed) => useCanvasProjection(graph, collapsed),
    { initialProps: expanded },
  );
  const full = result.current.placement;
  const visible = result.current.canvas;
  const calls = compute.mock.calls.length;
  rerender(expanded);
  expect(result.current.canvas).toBe(visible);
  expect(compute).toHaveBeenCalledTimes(calls);
  rerender(new Set([context]));
  expect(result.current.placement).toBe(full);
  expect(result.current.canvas.projection.hiddenOwners.get(context)).toBe(
    context,
  );
  expect(compute).toHaveBeenCalledTimes(calls + 1);
  rerender(expanded);
  expect(result.current.canvas.projection.hiddenOwners.size).toBe(0);
  expect(result.current.placement).toBe(full);
});
