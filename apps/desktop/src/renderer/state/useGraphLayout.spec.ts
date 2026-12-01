import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  computeFulfillmentLayout,
  EMPTY_GRAPH_LAYOUT,
  type CanvasViewMode,
} from '@evidence-poc/evidence-canvas-interaction';
import { createDomainGraph } from '@evidence-poc/evidence-model-core';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';

import { useGraphLayout } from './useGraphLayout';

vi.mock('@evidence-poc/evidence-canvas-interaction', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@evidence-poc/evidence-canvas-interaction')
    >();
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
  it('only recomputes journey geometry when graph or density changes', () => {
    const graph = graphOf();
    const initialProps: { graph: typeof graph; viewMode: CanvasViewMode } = {
      graph,
      viewMode: 'standard',
    };
    const { result, rerender } = renderHook(
      ({ graph, viewMode }) => useGraphLayout(graph, viewMode),
      { initialProps },
    );
    const layout = result.current.layout;
    expect(layout.nodeById.get('evidence.request')?.contextId).toBe(
      'context.procurement',
    );
    expect(
      layout.contextGroupById.get('context.procurement')?.nodeIds,
    ).toContain('evidence.confirmation');
    rerender({ ...initialProps });
    expect(result.current.layout).toBe(layout);
    expect(compute).toHaveBeenCalledOnce();
    rerender({ graph, viewMode: 'simplified' });
    expect(compute).toHaveBeenLastCalledWith(graph, 'simplified', undefined);
    const next = graphOf();
    rerender({ graph: next, viewMode: 'simplified' });
    expect(compute).toHaveBeenLastCalledWith(next, 'simplified', undefined);
  });

  it('clears geometry on failure and recovers on the next graph', () => {
    const { result, rerender } = renderHook(
      ({ graph }) => useGraphLayout(graph, 'standard'),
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
