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

it('places only the visible graph and keeps original objects available through a layout retry', () => {
  const graph = graphOf();
  const context = 'e0d0675e-06b3-5915-af89-0107287723fe';
  const request = '9f790b4d-f91f-59f1-afa0-5408679f49dd';
  const collapsed = new Set([context]);
  compute.mockImplementationOnce(() => {
    throw new Error('routing failed');
  });
  const { result, rerender } = renderHook(
    ({ collapsed, generation }) =>
      useCanvasProjection(graph, collapsed, generation),
    { initialProps: { collapsed, generation: 0 } },
  );
  const { semantics, canvas } = result.current;
  expect(canvas.layoutError).toBe('routing failed');
  expect(canvas.projection.hiddenOwners.get(request)).toBe(context);
  expect(semantics.nodeById.get(request)?.contextId).toBe(context);
  expect(compute).toHaveBeenCalledExactlyOnceWith(
    canvas.projection.graph,
    canvas.projection,
  );

  rerender({ collapsed, generation: 1 });
  expect(result.current.semantics).toBe(semantics);
  expect(result.current.canvas.projection).toBe(canvas.projection);
  expect(result.current.canvas.layoutError).toBeNull();
  expect(result.current.canvas.layout.nodeById.has(request)).toBe(false);

  rerender({ collapsed: new Set<string>(), generation: 1 });
  expect(result.current.semantics).toBe(semantics);
  expect(result.current.canvas.layout.nodeById.has(request)).toBe(true);
  expect(compute).toHaveBeenCalledTimes(3);
});
