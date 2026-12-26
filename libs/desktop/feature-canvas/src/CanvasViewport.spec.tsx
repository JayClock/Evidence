import { useSyncExternalStore } from 'react';
import { chooseOption } from '@evidence/desktop-testing/select';
import { useMemo, useState } from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { getViewportForBounds } from '@xyflow/react';
import * as interaction from '@evidence/canvas-interaction';
import {
  applySimulationToFlowHighlight,
  collapseContextProjection,
  computeContextScope,
  computeFlowHighlight,
  computeFulfillmentLayout,
  boundsOfRects,
} from '@evidence/canvas-interaction';
import {
  createDomainGraph,
  resolveStorySteps,
  createDiagnosticIndex,
} from '@evidence/model-core';
import {
  createModelSession,
  executeOperator,
  type ModelSelection,
} from '@evidence/model-session';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { createDesktopStoryFixture } from '@evidence/desktop-testing/story';
import { CanvasViewport } from './CanvasViewport';
import { canvasActionsFor } from './canvasSuggestions';
import { EDGE_STYLES } from './colors';
import {
  cardinalityChipPositions,
  formatFlowSequences,
  longestSegmentMidpoint,
} from './edgeLabels';

const quickActions = () => ({
  renameEntity: vi.fn(),
  renameRelationship: vi.fn(),
  updateCardinality: vi.fn(),
  rebindResponsibleRole: vi.fn(),
  deleteSelection: vi.fn<(selection: ModelSelection) => void>(),
  lockRequestInput: vi.fn(),
});
const document = createDesktopFixture();
const graph = createDomainGraph(document);
const layout = computeFulfillmentLayout(graph);

it('separates both cardinality chips on short routes and leaves a single label on its line', () => {
  const route = [
    { x: 584, y: 374 },
    { x: 544, y: 374 },
  ];
  expect(cardinalityChipPositions(route, true)).toEqual({
    source: { x: 574, y: 364 },
    target: { x: 554, y: 384 },
  });
  expect(cardinalityChipPositions(route, false).source).toEqual({
    x: 574,
    y: 374,
  });
});

const setup = (
  overrides: Partial<React.ComponentProps<typeof CanvasViewport>> = {},
) => {
  const onSelect = vi.fn();
  const onClearSelection = vi.fn();
  const Harness = () => {
    const [session] = useState(() => createModelSession({ document }));
    const selection = useSyncExternalStore(
      session.subscribe,
      session.getSelection,
    );
    const [scopeId, setScopeId] = useState<string | null>(null);
    const scope = useMemo(
      () => computeContextScope(layout, scopeId),
      [scopeId],
    );
    return (
      <CanvasViewport
        document={document}
        graph={graph}
        layout={layout}
        scope={scope}
        onScopeChange={setScopeId}
        viewMode="standard"
        selection={selection}
        focusRequest={null}
        zoomCommand={null}
        hud={(controls) => (
          <button type="button" onClick={controls.fitToContent}>
            {`缩放 ${Math.round(controls.zoom * 100)}%`}
          </button>
        )}
        onSelectEdge={session.selectEdge}
        onSelectNode={(nodeId, additive) => {
          if (additive) session.toggleSelectNode(nodeId);
          else session.select(nodeId);
          onSelect(nodeId);
        }}
        onClearSelection={() => {
          session.clearSelection();
          onClearSelection();
        }}
        {...overrides}
      />
    );
  };
  return { ...render(<Harness />), onSelect, onClearSelection };
};

const viewportTransform = (container: HTMLElement): string =>
  (container.querySelector('.react-flow__viewport') as HTMLElement).style
    .transform;

const expectUndimmedCanvas = (container: HTMLElement) => {
  for (const node of container.querySelectorAll(
    '[data-node-id], [data-context-id]',
  ))
    expect(node).toHaveClass('opacity-100');
  for (const edge of container.querySelectorAll('[data-edge-id]'))
    expect(edge).toHaveAttribute('opacity', '1');
};

/*
 * React Flow measures the pane and every node before it can route an edge, and
 * jsdom never lays anything out. This observer reports a real stage size and
 * hands each observed element back, which is the shape React Flow's measurement
 * hook expects; without it the engine renders cards but no edges.
 */
class MeasuredResizeObserver {
  constructor(private readonly callback: (entries: unknown[]) => void) {}

  observe(target: Element): void {
    this.callback([{ target, contentRect: { width: 900, height: 600 } }]);
  }

  unobserve(): void {
    return undefined;
  }

  disconnect(): void {
    return undefined;
  }
}

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('PointerEvent', MouseEvent);
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('ResizeObserver', MeasuredResizeObserver);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('CanvasViewport', () => {
  it.each([false, true])(
    'preserves every box, route and the zoomed camera when switching lenses (folded: %s)',
    async (folded) => {
      vi.stubGlobal('matchMedia', () => ({ matches: true }));
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(
        900,
      );
      vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(
        600,
      );
      const projection = collapseContextProjection({
        graph,
        collapsedContextIds: new Set(
          folded ? ['e0d0675e-06b3-5915-af89-0107287723fe'] : [],
        ),
      });
      const placed = computeFulfillmentLayout(projection.graph, projection);
      const props = {
        document,
        graph,
        projection,
        layout: placed,
        selection: { kind: 'none' } as const,
        focusRequest: null,
        onSelectEdge: vi.fn(),
        onSelectNode: vi.fn(),
        onClearSelection: vi.fn(),
      };
      const { container, rerender } = render(
        <CanvasViewport {...props} viewMode="simplified" zoomCommand={null} />,
      );
      const fitted = viewportTransform(container);
      const zoomCommand = { direction: 'in', token: 1 } as const;
      rerender(
        <CanvasViewport
          {...props}
          viewMode="simplified"
          zoomCommand={zoomCommand}
        />,
      );
      await waitFor(() =>
        expect(viewportTransform(container)).not.toBe(fitted),
      );
      const snapshot = () => ({
        transform: viewportTransform(container),
        nodes: Array.from(
          container.querySelectorAll<HTMLElement>(
            '[data-node-id], [data-context-id]',
          ),
          (node) => {
            const { left, top, width, height } = node.style;
            const wrapper = node.closest<HTMLElement>('.react-flow__node')!;
            return [
              node.dataset.nodeId ?? node.dataset.contextId,
              left,
              top,
              width,
              height,
              wrapper.style.transform,
            ];
          },
        ),
        edges: Array.from(
          container.querySelectorAll('[data-edge-line]'),
          (line) => [
            line.getAttribute('data-edge-line'),
            line.getAttribute('points'),
          ],
        ),
      });
      const before = snapshot();
      expect(before.nodes).toHaveLength(
        placed.nodes.length + placed.contextGroups.length,
      );
      if (folded) {
        expect(projection.collapsedPlaceholderIds.size).toBeGreaterThan(0);
      } else {
        expect(before.edges.length).toBeGreaterThan(0);
      }
      expect(before.edges).toHaveLength(placed.edges.length);
      expect(before.edges.every(([, points]) => !!points)).toBe(true);
      for (const viewMode of ['standard', 'simplified'] as const) {
        rerender(
          <CanvasViewport
            {...props}
            viewMode={viewMode}
            zoomCommand={zoomCommand}
          />,
        );
        expect(
          container.querySelector('[data-region="canvas-viewport"]'),
        ).toHaveAttribute('data-canvas-mode', viewMode);
        expect(snapshot()).toEqual(before);
      }
    },
  );

  it('opens one zero-space Schema preview after 160ms, or immediately on primary selection', () => {
    const model = createDesktopStoryFixture();
    const id = '9f790b4d-f91f-59f1-afa0-5408679f49dd';
    const request = model.entities.find((entity) => entity.id === id)!;
    request.attributes!.push(
      ...Array.from({ length: 6 }, (_, i) => ({
        name: `extra_${i}`,
        label: `自定义字段 ${i}`,
        meaning: 'Schema preview fixture',
        required: false,
        valueType: 'int' as const,
        ...(i === 5
          ? { keyData: true, derivedByRuleRef: 'rule.schema.5' }
          : {}),
      })),
    );
    model.rules.push(
      ...Array.from({ length: 6 }, (_, i) => ({
        type: 'rule' as const,
        contextRef: model.rules[0]!.contextRef,
        description: '计算自定义字段。',
        bindings: { request: { ref: id } },
        expression: String(i),
        resultType: 'int' as const,
        id: `rule.schema.${i}`,
        kind: 'derivation' as const,
        label: `派生规则 ${i}`,
        target: { entityRef: id, attribute: `extra_${i}` },
      })),
    );
    const modelGraph = createDomainGraph(model);
    const modelLayout = computeFulfillmentLayout(modelGraph);
    const node = modelLayout.nodeById.get(id)!;
    const props = {
      document: model,
      graph: modelGraph,
      layout: modelLayout,
      focusRequest: null,
      zoomCommand: null,
      onSelectNode: vi.fn(),
      onSelectEdge: vi.fn(),
      onClearSelection: vi.fn(),
    };
    const none = { kind: 'none' } as const;
    const { container, rerender } = render(
      <CanvasViewport {...props} viewMode="standard" selection={none} />,
    );
    const card = container.querySelector<HTMLElement>(
      `[data-node-id="${id}"]`,
    )!;
    const preview = () =>
      screen.queryByRole('region', { name: '交付请求的 Schema 预览' });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    fireEvent.mouseEnter(card);
    act(() => vi.advanceTimersByTime(159));
    expect(preview()).toBeNull();
    fireEvent.mouseLeave(card);
    act(() => vi.advanceTimersByTime(160));
    expect(preview()).toBeNull();
    fireEvent.mouseEnter(card);
    act(() => vi.advanceTimersByTime(160));
    const panel = preview()!;
    expect(panel).toBeVisible();
    expect(panel).toHaveClass('absolute', 'w-64', 'pointer-events-none');
    expect(panel).toHaveStyle({
      left: `${node.worldBox.x}px`,
      top: `${node.worldBox.y + node.worldBox.height + 6}px`,
    });
    expect(card.closest('.react-flow__node')).not.toContainElement(panel);
    expect(within(panel).getByText(id)).toBeVisible();
    expect(within(panel).getByText('凭证 · 履约请求')).toBeVisible();
    const derivedField = within(panel).getByText('extra_5').closest('li')!;
    expect(derivedField).toHaveTextContent('int');
    expect(
      within(derivedField).getByRole('img', { name: '核心要素' }),
    ).toBeVisible();
    expect(
      within(derivedField).getByRole('img', { name: '派生字段' }),
    ).toBeVisible();
    expect(within(panel).getByText('另有 3 条规则')).toBeVisible();
    expect(within(panel).queryByText('派生规则 5')).toBeNull();
    fireEvent.mouseLeave(card);
    expect(preview()).toBeNull();
    vi.useRealTimers();

    fireEvent.keyDown(card, { key: 'Enter' });
    expect(props.onSelectNode).toHaveBeenLastCalledWith(id, false);
    const selection: ModelSelection = {
      kind: 'entities',
      nodeIds: [id],
      primaryId: id,
      attributeName: null,
    };
    rerender(
      <CanvasViewport {...props} viewMode="standard" selection={selection} />,
    );
    expect(preview()).toHaveClass('pointer-events-auto');
    expect(preview()).toHaveAttribute('tabindex', '0');
    const scope = computeContextScope(
      modelLayout,
      'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    );
    expect(scope?.nodeIds.has(id)).toBe(false);
    rerender(
      <CanvasViewport
        {...props}
        viewMode="standard"
        selection={selection}
        scope={scope}
      />,
    );
    expect(preview()).toBeNull();

    const story = model.stories[0]!;
    const flowHighlight = computeFlowHighlight({
      graph: modelGraph,
      layout: modelLayout,
      story,
      resolvedSteps: resolveStorySteps(model, story.id),
    });
    rerender(
      <CanvasViewport
        {...props}
        viewMode="standard"
        selection={selection}
        flowHighlight={flowHighlight}
      />,
    );
    expect(preview()).toBeNull();
    rerender(
      <CanvasViewport {...props} viewMode="simplified" selection={selection} />,
    );
    expect(preview()).toBeNull();
  });

  it('prioritizes the derived-field intent within the two-chip limit', () => {
    const document = createDesktopFixture();
    const id = '6f95bdde-3c9e-530c-a110-0eb3b699638a';
    const confirmation = document.entities.find((entity) => entity.id === id);
    assert(confirmation?.attributes);
    confirmation.attributes.push({
      name: 'confirmed_amount',
      label: '确认金额',
      meaning: '按履约结果计算。',
      required: true,
      valueType: 'money',
      derivedByRuleRef: 'rule.confirmed-amount',
    });
    const graph = createDomainGraph(document);
    const focus = { kind: 'entities', nodeIds: [id] } as const;
    expect(
      canvasActionsFor(graph, focus, false).map(({ title }) => title),
    ).toEqual(['探索违约与变化点']);
    expect(canvasActionsFor(graph, focus, true)).toEqual([
      expect.objectContaining({ title: '探索违约与变化点' }),
      { title: '抽离领域计算器', prompt: expect.stringContaining('派生字段') },
    ]);
  });

  it('offers focused AI intents without batch deletion for a multi-selection', () => {
    const { container } = setup({ onQuickMutate: quickActions() });
    const node = (id: string) =>
      container.querySelector(`[data-node-id="${id}"]`)!;
    fireEvent.click(node('9f790b4d-f91f-59f1-afa0-5408679f49dd'));
    fireEvent.click(node('6f95bdde-3c9e-530c-a110-0eb3b699638a'), {
      metaKey: true,
    });
    expect(node('9f790b4d-f91f-59f1-afa0-5408679f49dd')).toHaveAttribute(
      'data-primary-selected',
      'true',
    );
    expect(node('6f95bdde-3c9e-530c-a110-0eb3b699638a')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const nodeIds = [
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      '6f95bdde-3c9e-530c-a110-0eb3b699638a',
    ];
    expect(
      canvasActionsFor(graph, { kind: 'entities', nodeIds }, true),
    ).toContainEqual({
      title: '建立履约关系',
      prompt: expect.stringContaining('确认后再补齐履约关系'),
    });
    fireEvent.click(node('9f790b4d-f91f-59f1-afa0-5408679f49dd'), {
      ctrlKey: true,
    });
    expect(node('6f95bdde-3c9e-530c-a110-0eb3b699638a')).toHaveAttribute(
      'data-primary-selected',
      'true',
    );
    const id = 'relation.confirmation-references-request';
    const hit = container.querySelector(`[data-edge-hit="${id}"]`)!;
    expect(hit).toHaveAttribute('stroke-width', '14');
    fireEvent.click(hit);
    expect(
      canvasActionsFor(graph, { kind: 'relationship', edgeId: id }, true),
    ).toContainEqual(expect.objectContaining({ title: '澄清关系约束' }));
  });
  it('uses the same step gesture for both lenses and preserves spatial pointers', () => {
    const doc = createDesktopStoryFixture();
    const story = doc.stories[0]!;
    const graph = createDomainGraph(doc);
    const onSelectFlowStep = vi.fn();
    const onSelectNode = vi.fn();
    const onSelectEdge = vi.fn();
    const edgeId = 'relation.confirmation-references-request';
    const renderCanvas = (viewMode: 'simplified' | 'standard') => {
      const layout = computeFulfillmentLayout(graph);
      const flowHighlight = computeFlowHighlight({
        graph,
        layout,
        story,
        resolvedSteps: resolveStorySteps(doc, story.id),
      });
      return (
        <CanvasViewport
          document={doc}
          graph={graph}
          layout={layout}
          viewMode={viewMode}
          selection={{ kind: 'relationship', edgeId }}
          flowHighlight={flowHighlight}
          activeFlowStep={2}
          focusRequest={null}
          zoomCommand={null}
          onSelectFlowStep={onSelectFlowStep}
          onSelectNode={onSelectNode}
          onSelectEdge={onSelectEdge}
          onClearSelection={vi.fn()}
        />
      );
    };
    const { container, rerender } = render(renderCanvas('simplified'));
    const requestId = '9f790b4d-f91f-59f1-afa0-5408679f49dd';
    const request = screen.getByRole('button', { name: /^交付请求（/ });
    expect(request).not.toHaveAttribute('aria-keyshortcuts', 'Alt+Enter');
    fireEvent.click(request);
    expect(onSelectFlowStep).toHaveBeenCalledExactlyOnceWith(2);
    expect(onSelectNode).toHaveBeenCalledExactlyOnceWith(requestId, false);
    fireEvent.doubleClick(request);
    expect(onSelectFlowStep).toHaveBeenCalledTimes(1);
    fireEvent.click(request, { altKey: true });
    fireEvent.keyDown(request, { key: 'Enter', altKey: true });
    expect(onSelectFlowStep.mock.calls).toEqual([[2], [2], [2]]);
    expect(onSelectNode.mock.calls).toEqual(Array(3).fill([requestId, false]));

    fireEvent.click(screen.getByRole('button', { name: '步骤 3' }));
    expect(onSelectFlowStep).toHaveBeenLastCalledWith(3);
    expect(onSelectNode).toHaveBeenCalledTimes(3);
    const role = container.querySelector(
      '[data-node-id="60db6e9d-fb72-5844-a565-ecfdfeabe61b"]',
    )!;
    fireEvent.click(role);
    expect(onSelectNode).toHaveBeenLastCalledWith(
      role.getAttribute('data-node-id'),
      false,
    );
    const edge = container.querySelector(`[data-edge-id="${edgeId}"]`)!;
    fireEvent.click(edge.querySelector('[data-edge-hit]')!);
    expect(onSelectEdge).toHaveBeenCalledExactlyOnceWith(edgeId);
    expect(edge).toHaveAttribute('aria-pressed', 'true');
    expect(
      edge.querySelector('polyline[stroke="var(--color-primary)"]'),
    ).toBeInTheDocument();
    expect(onSelectFlowStep).toHaveBeenCalledTimes(4);

    rerender(renderCanvas('standard'));
    const confirmation = screen.getByRole('button', { name: /^交付确认（/ });
    fireEvent.click(confirmation);
    expect(onSelectFlowStep).toHaveBeenCalledTimes(5);
    expect(onSelectFlowStep).toHaveBeenLastCalledWith(3);
    expect(onSelectNode).toHaveBeenLastCalledWith(
      confirmation.getAttribute('data-node-id'),
      false,
    );
    fireEvent.click(confirmation, { ctrlKey: true });
    expect(onSelectFlowStep).toHaveBeenCalledTimes(5);
    expect(onSelectNode).toHaveBeenLastCalledWith(
      confirmation.getAttribute('data-node-id'),
      true,
    );
  });

  it('fits a flow, draws a backward reference in story order and centers only committed steps', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600);
    const doc = createDesktopStoryFixture();
    const story = doc.stories[0]!;
    const graph = createDomainGraph(doc);
    const layout = computeFulfillmentLayout(graph);
    const flow = computeFlowHighlight({
      graph,
      layout,
      story,
      resolvedSteps: resolveStorySteps(doc, story.id),
    })!;
    const Harness = () => {
      const [active, setActive] = useState<number | null>(null);
      const [preview, setPreview] = useState<number | null>(null);
      const [focused, setFocused] = useState(true);
      return (
        <CanvasViewport
          document={doc}
          graph={graph}
          layout={layout}
          viewMode="standard"
          selection={{
            kind: 'entities' as const,
            primaryId: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
            nodeIds: ['60db6e9d-fb72-5844-a565-ecfdfeabe61b'],
            attributeName: null,
          }}
          focusRequest={null}
          zoomCommand={null}
          onSelectNode={vi.fn()}
          onSelectEdge={vi.fn()}
          onClearSelection={vi.fn()}
          flowHighlight={
            focused
              ? applySimulationToFlowHighlight(flow, {
                  activeStep: active,
                  blockedScenes: new Set(),
                  breachedStep: null,
                  triggeredRuleCount: 0,
                  forksByStep: new Map(),
                })
              : null
          }
          activeFlowStep={active}
          previewFlowStep={preview}
          onSelectFlowStep={setActive}
          onPreviewFlowStep={setPreview}
          onClearFlow={() => {
            setFocused(false);
            setActive(null);
          }}
        />
      );
    };
    const { container } = render(<Harness />);
    const fit = getViewportForBounds(flow.bounds!, 900, 600, 0.1, 2, 0.08);
    const initial = `translate(${fit.x}px,${fit.y}px) scale(${fit.zoom})`;
    await waitFor(() => expect(viewportTransform(container)).toBe(initial));
    const edge = container.querySelector(
      '[data-edge-id="relation.confirmation-references-request"]',
    )!;
    const route = layout.edgeById.get(
      'relation.confirmation-references-request',
    )!.points;
    const line = edge.querySelector('[data-edge-line]')!;
    expect(line).toHaveAttribute(
      'points',
      [...route]
        .reverse()
        .map((p) => `${p.x},${p.y}`)
        .join(' '),
    );
    expect(line).toHaveAttribute('stroke', '#2563eb');
    expect(line).not.toHaveAttribute('stroke-dasharray');
    const halo = line.previousElementSibling!;
    expect(halo.tagName).toBe('polyline');
    expect(halo).toHaveAttribute('points', line.getAttribute('points'));
    expect(halo).toHaveAttribute('stroke', 'white');
    expect(halo).toHaveAttribute('stroke-width', '5.5');
    expect(halo).toHaveAttribute('vector-effect', 'non-scaling-stroke');
    expect(halo).not.toHaveAttribute('stroke-dasharray');
    expect(halo).toHaveAttribute('pointer-events', 'none');
    expect(edge.querySelector('[data-edge-arrow]')).toHaveAttribute(
      'fill',
      '#2563eb',
    );
    const primary = container.querySelector(
      '[data-edge-id="relation.delivery-references-contract"]',
    )!;
    expect(primary.querySelector('[data-edge-line]')).toHaveAttribute(
      'stroke',
      '#2563eb',
    );
    expect(primary.querySelector('[data-edge-line]')).not.toHaveAttribute(
      'stroke-dasharray',
    );
    expect(primary.querySelector('[data-edge-arrow]')).toHaveAttribute(
      'fill',
      '#2563eb',
    );
    expect(container.querySelector('[data-hover-role]')).toBeNull();
    expect(
      container.querySelector(
        '[data-node-id="5afa0590-beb3-53e9-a423-4578e2f61936"]',
      ),
    ).toHaveStyle({ opacity: '0.15' });
    const badge = screen.getByRole('button', { name: '步骤 3' });
    expect(badge).toHaveStyle({ backgroundColor: '#2563eb' });
    expect(
      Number(
        container
          .querySelector<HTMLElement>('[data-flow-id]')
          ?.style.getPropertyValue('--flow-inverse-zoom'),
      ),
    ).toBeCloseTo(1 / fit.zoom);
    expect(badge.style.scale).toBe('var(--flow-inverse-zoom, 1)');
    expect(
      container.querySelector('.react-flow__edgelabel-renderer'),
    ).toContainElement(badge);
    const mid = longestSegmentMidpoint(route);
    expect(badge.parentElement!.style.transform).toContain(
      `translate(${mid.x}px, ${mid.y}px)`,
    );
    fireEvent.mouseEnter(line);
    expect(edge.querySelector('[data-responsibility-popover]')).toBeNull();
    fireEvent.mouseLeave(line);
    const requestCard = container.querySelector(
      '[data-node-id="9f790b4d-f91f-59f1-afa0-5408679f49dd"]',
    )!;
    fireEvent.mouseEnter(requestCard);
    expect(screen.getByText('2/3')).toBeVisible();
    fireEvent.mouseLeave(requestCard);
    expect(screen.getByText('3 步')).toBeVisible();
    fireEvent.focus(requestCard);
    expect(screen.getByText('2/3')).toBeVisible();
    fireEvent.blur(requestCard);
    expect(screen.getByText('3 步')).toBeVisible();
    fireEvent.mouseEnter(badge);
    expect(screen.getByText('3/3')).toBeVisible();
    expect(viewportTransform(container)).toBe(initial);
    fireEvent.click(badge);
    fireEvent.mouseLeave(badge);
    expect(screen.getByText('3/3')).toBeVisible();
    expect(screen.queryByRole('region', { name: '当前步叙事' })).toBeNull();
    expect(
      container.querySelector('[data-participant-role="actor"]'),
    ).toHaveTextContent('执行方');
    expect(
      container.querySelector(
        '[data-node-id="35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"]',
      ),
    ).toHaveStyle({ opacity: '0.65' });
    expect(primary).toHaveAttribute('opacity', '0.65');
    expect(primary.querySelector('polyline[stroke="white"]')).toBeNull();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByText('2/3')).toBeVisible();
    expect(edge.querySelector('polyline[stroke="white"]')).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: '当前业务流' })).toBeNull();
    expect(
      container.querySelector('[data-hover-role="plays_role"]'),
    ).toBeInTheDocument();
  });

  it('links whole-story cards and paths while preserving the manual viewport', () => {
    const doc = createDesktopStoryFixture();
    const story = doc.stories[0]!;
    const flow = computeFlowHighlight({
      graph,
      layout,
      story,
      resolvedSteps: resolveStorySteps(doc, story.id),
    })!;
    const request = flow.orderedSteps[1]!;
    const confirmationReference = 'relation.confirmation-references-request';
    const participant = flow.stepParticipants.get(3)!;
    const stepParticipants = new Map(flow.stepParticipants);
    stepParticipants.set(3, {
      ...participant,
      roleifyEdgeIds: [...participant.roleifyEdgeIds, confirmationReference],
    });
    const onSelectStep = vi.fn();
    const summaries = new Map([
      [2, [{ name: 'total', label: '应付总额', value: '¥1,200.00' }]],
    ]);
    const fieldPath = {
      nodeIds: new Set([request.nodeId!, flow.orderedSteps[0]!.nodeId!]),
      edgeIds: new Set(['relation.delivery-references-contract']),
      contextIds: new Set<string>(),
    };
    const view = (
      active: number,
      range: 'step' | 'story' = 'story',
      receiptEvidencePath?: typeof fieldPath,
    ) => (
      <CanvasViewport
        graph={graph}
        document={doc}
        layout={layout}
        selection={{ kind: 'none' }}
        viewMode="simplified"
        companionFlowControls
        storyRange={range}
        storySummaries={summaries}
        receiptEvidencePath={receiptEvidencePath}
        flowHighlight={applySimulationToFlowHighlight(
          { ...flow, stepParticipants },
          {
            activeStep: active,
            blockedScenes: new Set(),
            breachedStep: null,
            triggeredRuleCount: 0,
            forksByStep: new Map(),
          },
        )}
        activeFlowStep={active}
        playback={{
          cameraMode: 'manual',
          onCameraModeChange: vi.fn(),
          onSelectFork: vi.fn(),
        }}
        onSelectFlowStep={onSelectStep}
        focusRequest={null}
        zoomCommand={null}
        onSelectNode={vi.fn()}
        onSelectEdge={vi.fn()}
        onClearSelection={vi.fn()}
      />
    );
    const { container, rerender } = render(view(1));
    const requestCard = container.querySelector(
      `[data-node-id="${request.nodeId}"]`,
    )!;
    const requestNode = requestCard.closest('.react-flow__node');
    const initial = viewportTransform(container);
    expect(requestCard).toHaveAccessibleDescription('应付总额：¥1,200.00');
    fireEvent.keyDown(requestCard, { key: 'Enter' });
    expect(onSelectStep).toHaveBeenLastCalledWith(2);

    rerender(view(2));
    expect(requestCard).toHaveAttribute('aria-current', 'step');
    const edge = container.querySelector(
      `[data-edge-id="${confirmationReference}"]`,
    )!;
    fireEvent.click(edge);
    expect(onSelectStep).toHaveBeenLastCalledWith(3);

    rerender(view(3));
    expect(edge).toHaveAttribute('data-evidence-path', 'true');
    expect(edge.querySelector('polyline[stroke="white"]')).toBeInTheDocument();
    expect(requestCard).toHaveAttribute('data-evidence-path', 'true');
    expect(requestCard).toHaveStyle({ opacity: '1' });
    expect(requestCard).not.toHaveAttribute('aria-current');
    expect(requestCard.closest('.react-flow__node')).toBe(requestNode);
    expect(viewportTransform(container)).toBe(initial);

    rerender(view(3, 'story', fieldPath));
    expect(edge).not.toHaveAttribute('data-evidence-path');
    expect(
      container.querySelector(
        '[data-edge-id="relation.delivery-references-contract"]',
      ),
    ).toHaveAttribute('data-evidence-path', 'true');
    expect(viewportTransform(container)).toBe(initial);

    rerender(view(3, 'step'));
    rerender(view(3));
    expect(viewportTransform(container)).toBe(initial);
  });

  it('follows a long story at reading size in a narrow companion and resumes after an explicit overview', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(320);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(330);
    const doc = createDesktopStoryFixture();
    const story = doc.stories[0]!;
    const base = computeFlowHighlight({
      graph,
      layout,
      story,
      resolvedSteps: resolveStorySteps(doc, story.id),
    })!;
    const positions = new Map(
      base.orderedSteps.map(({ nodeId, sequence }) => [
        nodeId,
        sequence * 2300,
      ]),
    );
    const nodes = layout.nodes.map((node) => {
      const x = positions.get(node.nodeId);
      if (x === undefined) return node;
      return {
        ...node,
        box: { ...node.box, x: node.box.x + x - node.worldBox.x },
        worldBox: { ...node.worldBox, x },
      };
    });
    const extendedLayout = {
      ...layout,
      nodes,
      nodeById: new Map(nodes.map((node) => [node.nodeId, node])),
      bounds: { x: 0, y: 0, width: 7500, height: 800 },
    };
    const flow = { ...base, bounds: extendedLayout.bounds };
    const first = flow.orderedSteps[0]!;
    const last = flow.orderedSteps.at(-1)!;
    const Harness = ({
      step,
      range,
      tracing,
    }: {
      step: number | null;
      range?: 'step';
      tracing?: boolean;
    }) => {
      const [cameraMode, setCameraMode] = useState<'auto' | 'manual'>('auto');
      return (
        <CanvasViewport
          graph={graph}
          document={doc}
          layout={extendedLayout}
          selection={{ kind: 'none' }}
          receiptEvidencePath={
            tracing
              ? {
                  nodeIds: new Set([first.nodeId!, last.nodeId!]),
                  edgeIds: new Set(),
                  contextIds: new Set(),
                }
              : undefined
          }
          traceHop={
            tracing
              ? {
                  entityId: first.nodeId!,
                  fieldName: 'price',
                  fieldLabel: '成交价',
                  value: '¥199.00',
                  kind: 'reference',
                  title: '订单',
                  stepIndex: first.sequence,
                  origin: 'submitted',
                  depth: 1,
                }
              : undefined
          }
          viewMode="simplified"
          companionFlowControls
          storyRange={range}
          flowHighlight={flow}
          activeFlowStep={step}
          frameRequest={
            step === last.sequence
              ? {
                  turnId: 'growth',
                  nodeIds: [first.nodeId!, last.nodeId!],
                  initial: true,
                }
              : undefined
          }
          playback={{
            cameraMode,
            onCameraModeChange: setCameraMode,
            onSelectFork: vi.fn(),
          }}
          hud={({ fitToContent }) => (
            <>
              <button onClick={fitToContent}>总览</button>
              <button onClick={() => setCameraMode('auto')}>重新跟随</button>
            </>
          )}
          focusRequest={null}
          zoomCommand={null}
          onSelectNode={vi.fn()}
          onSelectEdge={vi.fn()}
          onClearSelection={vi.fn()}
        />
      );
    };
    const { container, rerender } = render(<Harness step={null} />);
    const readCamera = () => {
      const transform = viewportTransform(container);
      const match = transform.match(
        /translate\(([^,]+)px,([^,]+)px\) scale\(([^)]+)\)/,
      );
      assert(match);
      return {
        x: Number(match[1]),
        y: Number(match[2]),
        zoom: Number(match[3]),
      };
    };
    const expectReceiptInView = (id: string) => {
      const { x, y, width, height } = extendedLayout.nodeById.get(id)!.worldBox;
      const camera = readCamera();
      expect(camera.zoom).toBeGreaterThanOrEqual(0.9);
      expect(x * camera.zoom + camera.x).toBeGreaterThanOrEqual(0);
      expect(y * camera.zoom + camera.y).toBeGreaterThanOrEqual(0);
      expect((x + width) * camera.zoom + camera.x).toBeLessThanOrEqual(320);
      expect((y + height) * camera.zoom + camera.y).toBeLessThanOrEqual(330);
    };
    const overview = viewportTransform(container);
    expect(readCamera().zoom).toBeLessThan(0.75);
    rerender(<Harness step={first.sequence} />);
    await waitFor(() => expectReceiptInView(first.nodeId!));
    const readingZoom = readCamera().zoom;
    rerender(<Harness step={last.sequence} />);
    await waitFor(() => expectReceiptInView(last.nodeId!));
    rerender(<Harness step={last.sequence} tracing />);
    await waitFor(() => expectReceiptInView(first.nodeId!));
    expect(screen.getByText('¥199.00')).toBeVisible();
    rerender(<Harness step={last.sequence} />);
    await waitFor(() => expectReceiptInView(last.nodeId!));
    expect(readCamera().zoom).toBe(readingZoom);
    expect(
      container.querySelector('[data-story-range="story"]'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '总览' }));
    await waitFor(() => expect(viewportTransform(container)).toBe(overview));
    rerender(<Harness step={first.sequence} />);
    expect(viewportTransform(container)).toBe(overview);
    fireEvent.click(screen.getByRole('button', { name: '重新跟随' }));
    await waitFor(() => expectReceiptInView(first.nodeId!));

    rerender(<Harness step={first.sequence} range="step" />);
    expect(container.querySelector('[data-reading-step]')).toBeInTheDocument();
    await waitFor(() => {
      const camera = readCamera();
      expect(Math.abs(camera.x)).toBeLessThan(320);
      expect(camera.zoom).toBeGreaterThanOrEqual(0.75);
    });
  });

  it('follows only the latest hidden step and skips unchanged reopens', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600);
    const follow = vi.spyOn(interaction, 'computeCameraFollow');
    const doc = createDesktopStoryFixture();
    const story = doc.stories[0]!;
    const flow = computeFlowHighlight({
      graph,
      layout,
      story,
      resolvedSteps: resolveStorySteps(doc, story.id),
    })!;
    const view = (visible: boolean, step: number) => (
      <CanvasViewport
        graph={graph}
        document={doc}
        layout={layout}
        selection={{ kind: 'none' }}
        viewMode="standard"
        flowHighlight={flow}
        activeFlowStep={step}
        visible={visible}
        focusRequest={null}
        zoomCommand={null}
        onSelectNode={vi.fn()}
        onSelectEdge={vi.fn()}
        onClearSelection={vi.fn()}
      />
    );
    const { rerender } = render(view(true, 1));
    expect(follow).toHaveBeenCalledOnce();
    follow.mockClear();
    rerender(view(false, 1));
    rerender(view(true, 1));
    rerender(view(false, 2));
    rerender(view(false, 3));
    expect(follow).not.toHaveBeenCalled();
    rerender(view(true, 3));
    expect(follow).toHaveBeenCalledOnce();
    expect(follow.mock.calls[0]?.[0].workObjectBox).toEqual(
      layout.nodeById.get(flow.orderedSteps[2]!.nodeId!)?.worldBox,
    );
  });

  it('keeps an in-bounds step still and yields the camera only to a user gesture during step navigation', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600);
    const doc = createDesktopStoryFixture();
    const story = doc.stories[0]!;
    const flow = computeFlowHighlight({
      graph,
      layout,
      story,
      resolvedSteps: resolveStorySteps(doc, story.id),
    })!;
    const box = layout.nodeById.get(flow.orderedSteps[0]!.nodeId!)!.worldBox;
    const framed = {
      ...flow,
      stepParticipants: new Map(),
      bounds: {
        x: box.x + box.width / 2 - 400,
        y: box.y + box.height / 2 - 250,
        width: 800,
        height: 500,
      },
    };
    const changeMode = vi.fn();
    const playback = {
      cameraMode: 'auto' as const,
      onCameraModeChange: changeMode,
      onSelectFork: vi.fn(),
    };
    const Harness = () => {
      const [step, setStep] = useState<number | null>(null);
      return (
        <CanvasViewport
          graph={graph}
          document={doc}
          layout={layout}
          selection={{ kind: 'none' as const }}
          viewMode="standard"
          flowHighlight={framed}
          activeFlowStep={step}
          onSelectFlowStep={setStep}
          playback={playback}
          focusRequest={null}
          zoomCommand={null}
          onSelectNode={vi.fn()}
          onSelectEdge={vi.fn()}
          onClearSelection={vi.fn()}
        />
      );
    };
    const { container } = render(<Harness />);
    const initial = viewportTransform(container);
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(viewportTransform(container)).toBe(initial);
    expect(changeMode).not.toHaveBeenCalled();
    const pane = container.querySelector('.react-flow__pane')!;
    for (const [type, x] of [
      ['mousedown', 30],
      ['mousemove', 90],
      ['mouseup', 90],
    ] as const) {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: 40,
        button: 0,
      });
      Object.defineProperty(event, 'view', {
        value: pane.ownerDocument.defaultView,
      });
      fireEvent(pane, event);
    }
    expect(changeMode).toHaveBeenCalledWith('manual');
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

  it.each([
    [null, '#c2410c', '8 4'],
    [3, '#64748b', null],
  ] as const)(
    'styles a revisited branch edge for the focused step %s',
    (activeFlowStep, color, dash) => {
      const doc = createDesktopStoryFixture();
      const main = doc.stories[0]!;
      const branch = {
        ...main,
        id: 'retry',
        kind: 'breach_branch' as const,
        forkedFrom: { storyId: main.id, stepId: 'step-3' },
        steps: [
          {
            ...main.steps[1]!,
            id: 'retry-request',
            sequence: 1,
            activity: '重新交付',
            basedOn: [],
          },
        ],
      };
      doc.stories.push(branch);
      const flowHighlight = computeFlowHighlight({
        graph,
        layout,
        story: branch,
        resolvedSteps: resolveStorySteps(doc, branch.id),
      });
      const { container } = setup({
        document: doc,
        flowHighlight,
        activeFlowStep,
      });
      const edge = container.querySelector(
        '[data-edge-id="relation.confirmation-references-request"]',
      )!;
      const line = edge.querySelector('[data-edge-line]')!;
      expect(line).toHaveAttribute('stroke', color);
      expect(line.getAttribute('stroke-dasharray')).toBe(dash);
      expect(line.previousElementSibling).toHaveAttribute(
        'stroke-width',
        '5.5',
      );
      expect(edge.querySelector('[data-edge-arrow]')).toHaveAttribute(
        'fill',
        color,
      );
      expect(screen.getByRole('button', { name: '步骤 3, 4' })).toHaveStyle({
        backgroundColor: color,
      });
      expect(screen.getByRole('button', { name: '步骤 2' })).toHaveStyle({
        backgroundColor: '#64748b',
      });
    },
  );

  it('expands the correct contract when a folded range badge is activated', () => {
    const doc = createDesktopStoryFixture();
    const story = doc.stories[0]!;
    doc.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'contract',
      id: '43c9fe2c-cf53-5cc3-ae8d-3957647a3d98',
      key: 'bank',
      name: 'Bank',
      label: '银行',
    });
    for (const id of [
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      '6f95bdde-3c9e-530c-a110-0eb3b699638a',
    ]) {
      const node = doc.entities.find((e) => e.id === id)!;
      if (node.category === 'evidence')
        node.contextRef = '43c9fe2c-cf53-5cc3-ae8d-3957647a3d98';
    }
    doc.relationships.push({
      type: 'relationship',
      kind: 'references',
      id: 'request-contract',
      label: '依据采购协议',
      sourceRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      targetRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    });
    const graph = createDomainGraph(doc);
    const projection = collapseContextProjection({
      graph,
      collapsedContextIds: new Set(['43c9fe2c-cf53-5cc3-ae8d-3957647a3d98']),
    });
    const layout = computeFulfillmentLayout(projection.graph, projection);
    const flow = computeFlowHighlight({
      graph,
      layout,
      projection,
      story,
      resolvedSteps: resolveStorySteps(doc, story.id),
    });
    const onFoldContext = vi.fn(),
      onSelectFlowStep = vi.fn();
    setup({
      graph,
      layout,
      document: doc,
      projection,
      flowHighlight: flow,
      onFoldContext,
      onSelectFlowStep,
    });
    fireEvent.click(
      screen.getByRole('button', { name: '步骤 2–3，展开上下文' }),
    );
    expect(onFoldContext).toHaveBeenCalledExactlyOnceWith(
      '43c9fe2c-cf53-5cc3-ae8d-3957647a3d98',
      false,
    );
    expect(onSelectFlowStep).toHaveBeenCalledExactlyOnceWith(2);
    expect(formatFlowSequences([2, 5, 6, 7], true)).toBe('2, 5–7');
    expect(formatFlowSequences([2, 5], false)).toBe('2, 5');
    expect(
      longestSegmentMidpoint([
        { x: 0, y: 0 },
        { x: 0, y: 10 },
        { x: 20, y: 10 },
        { x: 40, y: 10 },
        { x: 40, y: 40 },
      ]),
    ).toEqual({ x: 20, y: 10 });
  });
  it('starts with the whole model fitted without a zoom transition', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600);

    const { container } = setup();
    const { x, y, zoom } = getViewportForBounds(
      layout.bounds,
      900,
      600,
      0.1,
      2,
      0.08,
    );

    expect(viewportTransform(container)).toBe(
      `translate(${x}px,${y}px) scale(${zoom})`,
    );
  });

  it('keeps a fitted board centered when the editor finishes sizing its panes and preserves manual zoom', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const width = vi
      .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
      .mockReturnValue(40);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600);
    const { container } = setup({
      hud: (controls) => <button onClick={controls.resetZoom}>原始大小</button>,
    });
    const paneFit = (w: number) => {
      const { x, y, zoom } = getViewportForBounds(
        layout.bounds,
        w,
        600,
        0.1,
        2,
        0.08,
      );
      return `translate(${x}px,${y}px) scale(${zoom})`;
    };
    expect(viewportTransform(container)).toBe(paneFit(40));
    width.mockReturnValue(900);
    fireEvent(window, new Event('resize'));
    await waitFor(() =>
      expect(viewportTransform(container)).toBe(paneFit(900)),
    );
    fireEvent.click(screen.getByRole('button', { name: '原始大小' }));
    await waitFor(() =>
      expect(viewportTransform(container)).toContain('scale(1)'),
    );
    const manualView = viewportTransform(container);
    width.mockReturnValue(800);
    fireEvent(window, new Event('resize'));
    expect(viewportTransform(container)).toBe(manualView);
  });

  it('keeps context-to-role edges visible after React Flow measures their handles', () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600);
    const doc = createDesktopFixture();
    doc.entities.push(
      {
        type: 'entity',
        category: 'role',
        kind: 'context',
        id: 'c6ae2ccd-a2e5-5341-af93-fbe1e4d272c6',
        key: 'role.provider',
        name: 'Escrow Service',
        label: '托管服务',
        contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      },
      {
        type: 'entity',
        category: 'context',
        kind: 'contract',
        id: '7568ab6f-d30c-5a56-af6c-f8b79cae2fc5',
        key: 'context.provider',
        name: 'Escrow Agreement',
        label: '托管合约',
      },
    );
    doc.relationships.push({
      type: 'relationship',
      id: 'provider.plays',
      kind: 'plays_role',
      sourceRef: '7568ab6f-d30c-5a56-af6c-f8b79cae2fc5',
      targetRef: 'c6ae2ccd-a2e5-5341-af93-fbe1e4d272c6',
      label: '扮演托管服务',
    });
    const graph = createDomainGraph(doc);
    const { container } = setup({
      document: doc,
      graph,
      layout: computeFulfillmentLayout(graph),
    });
    expect(
      container.querySelector(
        '[data-context-id="7568ab6f-d30c-5a56-af6c-f8b79cae2fc5"] .source',
      ),
    ).toBeInTheDocument();
    expect(
      container.querySelector(
        '[data-edge-id="provider.plays"] [data-edge-arrow]',
      ),
    ).toBeInTheDocument();
  });

  it.each(['primary', 'breach_compensation', 'escalation'] as const)(
    'draws a single solid reference for %s and a dashed arrow for plays_role',
    (flowKind) => {
      const model = createDesktopFixture();
      for (const rel of model.relationships) {
        if (rel.kind === 'references') rel.flowKind = flowKind;
        rel.sourceCardinality = { min: 1, max: 1 };
        rel.targetCardinality = { min: 0, max: 'many' };
      }
      const g = createDomainGraph(model);
      const { container } = setup({
        graph: g,
        document: model,
        layout: computeFulfillmentLayout(g),
      });
      const ref = container.querySelector('[data-edge-kind="references"]')!;
      expect(
        ref.querySelectorAll('polyline:not([data-edge-hit])'),
      ).toHaveLength(1);
      expect(ref.querySelector('[data-edge-hit]')).toHaveAttribute(
        'stroke',
        'transparent',
      );
      expect(ref.querySelector('[data-edge-line]')).toHaveAttribute(
        'stroke',
        EDGE_STYLES.engineeringStroke,
      );
      expect(ref.querySelector('[data-edge-line]')).not.toHaveAttribute(
        'stroke-dasharray',
      );
      expect(ref.querySelector('[data-edge-arrow]')).toBeNull();
      expect(ref.querySelectorAll('[data-cardinality-end]')).toHaveLength(2);
      const plays = container.querySelector('[data-edge-kind="plays_role"]')!;
      expect(plays.querySelector('[data-edge-line]')).toHaveAttribute(
        'stroke-dasharray',
        '5 4',
      );
      expect(plays.querySelector('[data-edge-arrow]')).toBeInTheDocument();
      expect(plays.querySelector('[data-cardinality-end]')).toBeNull();
    },
  );
  it('draws a directed signing and lets the modeler cycle both endpoints', () => {
    const model = createDesktopFixture();
    const targetRef = '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a';
    model.entities.push(
      {
        type: 'entity',
        id: 'channel',
        key: 'channel',
        name: 'Sales',
        label: '销售',
        category: 'context',
        kind: 'pre_contract',
      },
      {
        type: 'entity',
        id: 'proposal',
        key: 'proposal',
        name: 'Offer',
        label: '报价单',
        category: 'evidence',
        kind: 'proposal',
        contextRef: 'channel',
      },
    );
    model.relationships.push({
      type: 'relationship',
      id: 'sign',
      kind: 'signs',
      sourceRef: 'proposal',
      targetRef,
      label: '接受报价',
      sourceCardinality: { min: 0, max: 1 },
      targetCardinality: { min: 1, max: 1 },
    });
    const graph = createDomainGraph(model);
    const quick = quickActions();
    const { container } = setup({
      graph,
      document: model,
      layout: computeFulfillmentLayout(graph),
      onQuickMutate: quick,
      selection: {
        kind: 'entities',
        nodeIds: [targetRef],
        primaryId: targetRef,
        attributeName: null,
      },
    });
    const edge = container.querySelector('[data-edge-kind="signs"]')!;
    expect(edge).toHaveAttribute('data-hover-role', 'signs');
    expect(edge).toHaveAccessibleName(/《报价单》→ 签约创建 →《采购协议》/);
    expect(edge.querySelector('[data-edge-line]')).toHaveAttribute(
      'stroke-dasharray',
      EDGE_STYLES.dashed,
    );
    expect(edge.querySelector('[data-edge-arrow]')).toHaveAttribute(
      'fill',
      EDGE_STYLES.signs,
    );
    for (const end of ['source', 'target']) {
      fireEvent.click(
        container.querySelector(
          `[data-cardinality-edge="sign"][data-cardinality-end="${end}"]`,
        )!,
      );
      expect(quick.updateCardinality).toHaveBeenLastCalledWith(
        expect.objectContaining({ relationshipId: 'sign', end }),
      );
    }
  });
  it('shows explicit subjects, compensation and only the typed handoff as a remedy endpoint', () => {
    const subjectDrafts = [
      { key: 'thing.goods', name: 'Purchased Goods', label: '采购商品' },
      { key: 'thing.parts', name: 'Spare Parts', label: '备件' },
    ];
    const traced = executeOperator(createDesktopFixture(), {
      operator: 'trace_evidence',
      input: {
        anchorEvidenceRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
        domainParticipants: subjectDrafts.map((subject) => ({
          ...subject,
          kind: 'thing',
          contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
        })),
        tracesTo: subjectDrafts.map(({ key }) => ({
          label: '标的物',
          targetRef: key,
        })),
        boundaryRoles: [
          {
            key: 'role.delivery-socket',
            label: '到货凭证能力',
            kind: 'evidence',
          },
        ],
      },
    });
    let model = traced.document;
    model = structuredClone(
      executeOperator(model, {
        operator: 'grow_fulfillment',
        input: {
          contractContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
          breachOutcomes: [
            {
              requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
              condition: '逾期未交付',
              outcome: {
                kind: 'remedy_pair',
                remedyRequest: {
                  key: 'request.refund',
                  name: 'Refund Request',
                  label: '退款要求',
                  deadlineMeaning: '退款应在申请后三日内完成',
                },
                remedyConfirmation: {
                  key: 'evidence.refund',
                  name: 'Refund Confirmation',
                  label: '退款确认',
                },
              },
            },
          ],
        },
      }).document,
    );
    const idOf = (key: string) => model.entities.find((e) => e.key === key)!.id;
    model = structuredClone(
      executeOperator(model, {
        operator: 'grow_fulfillment',
        input: {
          contractContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
          breachOutcomes: [
            {
              requestRef: idOf('request.refund'),
              condition: '逾期未退款',
              outcome: {
                kind: 'terminal',
                terminalRemedyKind: 'arbitration',
                handoff: {
                  key: 'evidence.dispute',
                  name: 'Arbitration Referral',
                  label: '移交仲裁',
                },
              },
            },
          ],
        },
      }).document,
    );
    const modelGraph = createDomainGraph(model);
    const { container } = setup({
      document: model,
      graph: modelGraph,
      layout: computeFulfillmentLayout(modelGraph),
    });
    const card = (id: string) =>
      container.querySelector(`[data-node-id="${id}"]`)!;
    expect(
      card('6f95bdde-3c9e-530c-a110-0eb3b699638a').querySelector(
        '[data-subject-matter]',
      ),
    ).toHaveAttribute('title', '采购商品、备件');
    expect(card(idOf('role.delivery-socket'))).toHaveAccessibleName(/凭证角色/);
    expect(card(idOf('request.refund'))).toHaveTextContent('违约补偿');
    expect(card(idOf('evidence.refund'))).toHaveTextContent('违约补偿');
    expect(
      card(idOf('request.refund')).querySelector(
        '[data-flow-badge="terminal-remedy"]',
      ),
    ).toBeNull();
    expect(
      card('9f790b4d-f91f-59f1-afa0-5408679f49dd').querySelector(
        '[data-flow-badge]',
      ),
    ).toBeNull();
    expect(card(idOf('evidence.dispute'))).toHaveTextContent('救济终点 · 仲裁');
  });

  it('thickens only the hovered edge and shows its label until the pointer leaves', () => {
    const { container } = setup();
    const edge = container.querySelector(
      '[data-edge-id="relation.buyer-plays-role"]',
    )!;
    const line = edge.querySelector('[data-edge-line]')!;

    fireEvent.mouseEnter(line);
    expectUndimmedCanvas(container);
    expect([
      ...container.querySelectorAll(
        `[data-edge-line][stroke-width="${EDGE_STYLES.activeWidth}"]`,
      ),
    ]).toEqual([line]);
    expect(
      edge.querySelector('[data-responsibility-popover]'),
    ).toHaveTextContent('采购方企业扮演采购方');

    fireEvent.mouseLeave(line);
    expect(line).toHaveAttribute('stroke-width', String(EDGE_STYLES.width));
    expect(edge.querySelector('[data-responsibility-popover]')).toBeNull();
  });

  it('shows a dimmed edge at full opacity for inspection without changing the selected neighbourhood', () => {
    const { container } = setup({
      selection: {
        kind: 'entities' as const,
        primaryId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
        nodeIds: ['9f790b4d-f91f-59f1-afa0-5408679f49dd'],
        attributeName: null,
      },
    });
    const edge = container.querySelector(
      '[data-edge-id="relation.buyer-plays-role"]',
    )!;
    const line = edge.querySelector('[data-edge-line]')!;
    expect(edge).toHaveAttribute('opacity', '0.16');

    fireEvent.mouseEnter(line);
    expect(edge).toHaveAttribute('opacity', '1');
    expect(
      edge.querySelector('[data-responsibility-popover]'),
    ).toHaveTextContent('采购方企业扮演采购方');
    expect(
      container.querySelector(
        '[data-node-id="60db6e9d-fb72-5844-a565-ecfdfeabe61b"]',
      ),
    ).toHaveClass('opacity-20');
    expect(
      container.querySelector(
        '[data-edge-line="relation.confirmation-references-request"]',
      ),
    ).toHaveAttribute('stroke', EDGE_STYLES.incoming);

    fireEvent.mouseLeave(line);
    expect(edge).toHaveAttribute('opacity', '0.16');
    expect(edge.querySelector('[data-responsibility-popover]')).toBeNull();
  });

  it('reveals the source list of a folded edge on hover or keyboard focus', () => {
    const model = createDesktopFixture();
    for (const sourceRef of [
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      '6f95bdde-3c9e-530c-a110-0eb3b699638a',
    ])
      model.relationships.push({
        type: 'relationship',
        kind: 'references',
        id: `${sourceRef}-inventory`,
        sourceRef,
        targetRef: '5afa0590-beb3-53e9-a423-4578e2f61936',
        label: '引用库存',
      });
    const graph = createDomainGraph(model);
    const projection = collapseContextProjection({
      graph,
      collapsedContextIds: new Set(['e0d0675e-06b3-5915-af89-0107287723fe']),
    });
    const { container } = setup({
      document: model,
      graph,
      projection,
      layout: computeFulfillmentLayout(projection.graph, projection),
    });
    const edge = screen.getByLabelText(/引用：交付确认.*交付请求/);
    const line = edge.querySelector('[data-edge-line]')!;
    const list = () => screen.queryByRole('list', { name: '已收起的关联对象' });

    fireEvent.mouseEnter(line);
    expect(list()).toHaveTextContent('交付确认');
    expect(list()).toHaveTextContent('交付请求');
    expectUndimmedCanvas(container);
    fireEvent.mouseLeave(line);
    expect(list()).toBeNull();
    fireEvent.focus(edge);
    expect(list()).toBeVisible();
    fireEvent.blur(edge);
    expect(list()).toBeNull();
  });

  it('leaves the unselected canvas undimmed while crossing a card or context paper', () => {
    const onPreviewFlowStep = vi.fn();
    const { container, onSelect } = setup({ onPreviewFlowStep });
    const card = container.querySelector(
      '[data-node-id="9f790b4d-f91f-59f1-afa0-5408679f49dd"]',
    )!;
    const paper = container.querySelector(
      '.react-flow__node:has([data-context-id])',
    )!;

    for (const target of [card, paper]) {
      fireEvent.mouseEnter(target);
      expectUndimmedCanvas(container);
      fireEvent.mouseLeave(target);
    }
    fireEvent.focus(card);
    expectUndimmedCanvas(container);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onPreviewFlowStep).not.toHaveBeenCalled();
  });

  it('keeps the clicked neighbourhood and edge colours until another card is activated', () => {
    const { container } = setup({ viewMode: 'simplified' });
    const card = (id: string) =>
      container.querySelector(`[data-node-id="${id}"]`)!;
    const request = card('9f790b4d-f91f-59f1-afa0-5408679f49dd');
    const confirmation = card('6f95bdde-3c9e-530c-a110-0eb3b699638a');
    const buyer = card('60db6e9d-fb72-5844-a565-ecfdfeabe61b');
    const ref = container.querySelector('[data-edge-kind="references"]')!;
    const refLine = ref.querySelector('[data-edge-line]')!;
    const paper = container.querySelector(
      '.react-flow__node:has([data-context-id])',
    )!;

    fireEvent.click(request);
    expect(request).toHaveAttribute('aria-pressed', 'true');
    for (const target of [confirmation, paper]) {
      fireEvent.mouseEnter(target);
      expect(confirmation).toHaveClass('opacity-100', 'ring-2');
      expect(card('5afa0590-beb3-53e9-a423-4578e2f61936')).toHaveClass(
        'opacity-20',
      );
      expect(refLine).toHaveAttribute('stroke', EDGE_STYLES.incoming);
      fireEvent.mouseLeave(target);
    }
    fireEvent.focus(buyer);
    expect(refLine).toHaveAttribute('stroke', EDGE_STYLES.incoming);
    fireEvent.click(confirmation);
    expect(refLine).toHaveAttribute('stroke', EDGE_STYLES.outgoing);
    fireEvent.keyDown(buyer, { key: 'Enter' });
    const plays = container.querySelector(
      '[data-edge-id="relation.buyer-plays-role"]',
    )!;
    expect(plays.querySelector('[data-edge-line]')).toHaveAttribute(
      'stroke',
      EDGE_STYLES.plays_role,
    );
    expect(plays.querySelector('[data-edge-arrow]')).toHaveAttribute(
      'fill',
      EDGE_STYLES.plays_role,
    );
    expect(
      container.querySelector('[data-edge-kind="role_refs"] [data-edge-line]'),
    ).toHaveAttribute('stroke', EDGE_STYLES.role_refs);
    expect(ref).toHaveAttribute('opacity', '0.16');
    fireEvent.click(paper);
    expectUndimmedCanvas(container);
  });

  it('fits the new topology on fold and unfold and moves keyboard focus to the replacement control', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600);
    const Harness = () => {
      const [collapsed, setCollapsed] = useState(false);
      const projection = useMemo(
        () =>
          collapseContextProjection({
            graph,
            collapsedContextIds: new Set(
              collapsed ? ['e0d0675e-06b3-5915-af89-0107287723fe'] : [],
            ),
          }),
        [collapsed],
      );
      return (
        <CanvasViewport
          graph={graph}
          document={document}
          projection={projection}
          layout={computeFulfillmentLayout(projection.graph, projection)}
          viewMode="simplified"
          onFoldContext={(_id, next) => setCollapsed(next)}
          selection={{ kind: 'none' as const }}
          focusRequest={null}
          zoomCommand={null}
          onSelectNode={vi.fn()}
          onSelectEdge={vi.fn()}
          onClearSelection={vi.fn()}
        />
      );
    };
    const { container } = render(<Harness />);
    const initial = viewportTransform(container);
    fireEvent.click(screen.getByRole('button', { name: /收起为合约角色/ }));
    const expand = await screen.findByRole('button', { name: /展开上下文/ });
    expect(expand.parentElement).toHaveClass('bottom-full');
    const projection = collapseContextProjection({
      graph,
      collapsedContextIds: new Set(['e0d0675e-06b3-5915-af89-0107287723fe']),
    });
    const bounds = computeFulfillmentLayout(
      projection.graph,
      projection,
    ).bounds;
    const { x, y, zoom } = getViewportForBounds(bounds, 900, 600, 0.1, 2, 0.08);
    await waitFor(() =>
      expect(viewportTransform(container)).toBe(
        'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')',
      ),
    );
    expect(viewportTransform(container)).not.toBe(initial);
    await waitFor(() => expect(expand).toHaveFocus());
    fireEvent.click(expand);
    await waitFor(() => expect(viewportTransform(container)).toBe(initial));
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: /收起为合约角色/ }),
      ).toHaveFocus(),
    );
  });

  it('draws different registered node types, their Contexts and the routed relationships together', () => {
    const { container } = setup();
    const types = [
      'evidence.contract',
      'evidence.fulfillment_request',
      'evidence.fulfillment_confirmation',
      'role.party',
      'participant.party',
      'context.contract',
      'context.domain',
    ];
    for (const type of types) {
      expect(
        container.getElementsByClassName(`react-flow__node-${type}`).length,
      ).toBeGreaterThan(0);
    }

    expect(
      container.querySelector(
        '[data-node-id="35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"]',
      ),
    ).not.toBeNull();
    expect(
      container.querySelector(
        '[data-node-id="bab41fd4-d764-53a0-a8a0-5c0daca7879c"]',
      ),
    ).not.toBeNull();
    expect(
      container.querySelector(
        '[data-edge-id="relation.confirmation-references-request"]',
      ),
    ).not.toBeNull();
    expect(
      container.querySelector(
        '[data-node-id="9f790b4d-f91f-59f1-afa0-5408679f49dd"]',
      ),
    ).toBeInTheDocument();
    const contexts = [...container.querySelectorAll('[aria-label]')].map(
      (node) => node.getAttribute('aria-label'),
    );
    expect(contexts.some((label) => label?.includes('商品采购'))).toBe(true);
    expect(contexts.join(' ')).not.toContain('Procurement Contract');
    expect(container).toHaveTextContent('Delivery Request');
  });

  it('dims unrelated objects when the stage is scoped to one Context', () => {
    const { container, onSelect } = setup();

    chooseOption(screen.getByLabelText('业务边界'), /商品采购/);

    const outside = container.querySelector(
      '[data-node-id="5afa0590-beb3-53e9-a423-4578e2f61936"]',
    )!;
    expect(outside).toHaveStyle({ opacity: '0.15', pointerEvents: 'none' });
    expect(outside).toHaveAttribute('tabindex', '-1');
    fireEvent.click(outside);
    expect(onSelect).not.toHaveBeenCalled();

    const neighbour = container.querySelector(
      '[data-node-id="bab41fd4-d764-53a0-a8a0-5c0daca7879c"]',
    )!;
    expect(neighbour).not.toHaveAttribute('aria-disabled');
  });

  it('fits the canonical scope and restores the full board', async () => {
    const { container } = setup();
    const before = viewportTransform(container);

    chooseOption(screen.getByLabelText('业务边界'), /商品采购/);

    // React Flow owns the transform; the fit maths still comes from the
    // interaction library, so a scoped stage must not keep the old framing.
    await waitFor(() => expect(viewportTransform(container)).not.toBe(before));
    const scoped = viewportTransform(container);

    chooseOption(screen.getByLabelText('业务边界'), '全部');
    await waitFor(() => expect(viewportTransform(container)).not.toBe(scoped));
  });

  it.each([
    { gesture: 'left drag', button: 0 },
    { gesture: 'middle drag', button: 1 },
    { gesture: 'right drag', button: 2 },
    {
      gesture: 'Shift + left drag',
      button: 0,
      key: 'Shift',
      code: 'ShiftLeft',
    },
    { gesture: 'Space + left drag', button: 0, key: ' ', code: 'Space' },
  ])('pans without selecting on $gesture', async ({ button, key, code }) => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const { container, onSelect, onClearSelection } = setup({
      selection: {
        kind: 'entities' as const,
        primaryId: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
        nodeIds: ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'],
        attributeName: null,
      },
    });
    const pane = container.querySelector('.react-flow__pane')!;
    const before = viewportTransform(container);
    const view = pane.ownerDocument.defaultView!;
    const mouse = (type: string, clientX: number, clientY: number) => {
      const event = new MouseEvent(type, {
        bubbles: true,
        cancelable: true,
        button,
        clientX,
        clientY,
        shiftKey: key === 'Shift',
      });
      // d3 listens on the event's view; jsdom rejects it in MouseEventInit.
      Object.defineProperty(event, 'view', { value: view });
      fireEvent(pane, event);
    };

    if (key) fireEvent.keyDown(window.document.body, { key, code });
    mouse('mousedown', 30, 40);
    mouse('mousemove', 90, 75);
    const after = viewportTransform(container);
    const selectionBox = container.querySelector('.react-flow__selection');
    const selectionModeActive = pane.classList.contains('selection');
    mouse('mouseup', 90, 75);
    if (key) fireEvent.keyUp(window.document.body, { key, code });

    // A drag must not clear selection via the background click. Let d3
    // release its temporary click blocker before the next test uses the pane.
    if (button === 0) mouse('click', 90, 75);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));

    expect(after).not.toBe(before);
    expect(selectionBox).toBeNull();
    expect(selectionModeActive).toBe(false);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onClearSelection).not.toHaveBeenCalled();
    expect(
      container.querySelector(
        '[data-node-id="35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"]',
      ),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('opens a node’s context menu and selects the targeted entity', async () => {
    const { container, onSelect } = setup();
    const target = container.querySelector(
      '[data-node-id="35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"]',
    )!;
    fireEvent.contextMenu(target);
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole('menuitem', { name: '选择对象' }));
    expect(onSelect).toHaveBeenCalledWith(
      '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    );
  });

  it('opens the clicked object or boundary definition while retaining selection', async () => {
    const onViewConcept = vi.fn();
    const { container, onSelect, onClearSelection } = setup({ onViewConcept });
    const selectedId = '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a';
    const selected = container.querySelector(`[data-node-id="${selectedId}"]`)!;
    fireEvent.click(selected);
    onSelect.mockClear();
    const object = layout.nodes.find(({ nodeId }) => nodeId !== selectedId)!;
    const boundary = layout.contextGroups.find(
      ({ nodeType }) => nodeType === 'context.contract',
    )!;
    const entries = [
      ['data-node-id', object.nodeId],
      ['data-context-id', boundary.contextId],
    ] as const;

    for (const [attr, id] of entries) {
      fireEvent.contextMenu(container.querySelector(`[${attr}="${id}"]`)!);
      fireEvent.click(
        await screen.findByRole('menuitem', { name: '查看概念词典' }),
      );
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull());
    }

    expect(onViewConcept.mock.calls).toEqual([
      [object.nodeId],
      [boundary.contextId],
    ]);
    expect(onSelect).not.toHaveBeenCalled();
    expect(onClearSelection).not.toHaveBeenCalled();
    expect(selected).toHaveAttribute('aria-pressed', 'true');

    const boundaryPaper = container.querySelector(
      `[data-context-id="${boundary.contextId}"]`,
    )!;
    fireEvent.click(
      within(boundaryPaper as HTMLElement).getByRole('button', {
        name: boundary.entity.label,
      }),
    );
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(boundary.contextId);
    expect(onClearSelection).not.toHaveBeenCalled();
  });

  it('selects only the activated card and clears selection on empty paper', () => {
    const { container, onSelect, onClearSelection } = setup();
    const card = container.querySelector(
      '[data-node-id="35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"]',
    )!;

    fireEvent.click(card);
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(
      '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    );
    expect(onClearSelection).not.toHaveBeenCalled();

    for (const key of ['Enter', ' ']) {
      onSelect.mockClear();
      fireEvent.keyDown(card, { key });
      fireEvent.keyUp(card, { key });
      expect(onSelect).toHaveBeenCalledExactlyOnceWith(
        '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      );
    }

    fireEvent.click(container.querySelector('.react-flow__pane')!);
    expect(onClearSelection).toHaveBeenCalledOnce();
    const papers = container.querySelectorAll(
      '.react-flow__node:has([data-context-id])',
    );
    expect(papers.length).toBeGreaterThan(1);
    for (const paper of papers) fireEvent.click(paper);
    expect(onClearSelection).toHaveBeenCalledTimes(1 + papers.length);
  });

  it('does not clear the selection when the modeler presses canvas furniture', () => {
    const { onClearSelection } = setup();

    fireEvent.click(screen.getByRole('button', { name: '图例说明' }));
    fireEvent.click(screen.getByRole('button', { name: /缩放 \d+%/ }));

    expect(onClearSelection).not.toHaveBeenCalled();
  });

  it('waits for all grown evidence to be laid out before framing the batch', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const props = {
      document,
      graph,
      layout,
      viewMode: 'standard' as const,
      selection: { kind: 'none' as const },
      focusRequest: null,
      zoomCommand: null,
      onSelectNode: vi.fn(),
      onSelectEdge: vi.fn(),
      onClearSelection: vi.fn(),
      frameRequest: {
        turnId: 'draft',
        initial: true,
        nodeIds: [
          '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          '6f95bdde-3c9e-530c-a110-0eb3b699638a',
        ],
      },
    };
    const nodeById = new Map(layout.nodeById);
    nodeById.delete('6f95bdde-3c9e-530c-a110-0eb3b699638a');
    const { container, rerender } = render(
      <CanvasViewport {...props} layout={{ ...layout, nodeById }} />,
    );
    const before = viewportTransform(container);
    rerender(<CanvasViewport {...props} />);
    await waitFor(() => expect(viewportTransform(container)).not.toBe(before));
    const framed = viewportTransform(container);
    rerender(
      <CanvasViewport
        {...props}
        frameRequest={{
          ...props.frameRequest,
          nodeIds: props.frameRequest.nodeIds.slice(0, 1),
        }}
      />,
    );
    expect(viewportTransform(container)).toBe(framed);
  });

  it.each([
    '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    'relation.buyer-plays-role',
  ])(
    'centres the sidebar target %s without dimming the canvas',
    async (nodeId) => {
      const props = {
        document,
        graph,
        layout,
        viewMode: 'standard' as const,
        selection: { kind: 'none' as const },
        focusRequest: null,
        zoomCommand: null,
        onSelectNode: vi.fn(),
        onSelectEdge: vi.fn(),
        onClearSelection: vi.fn(),
      };
      const { container, rerender } = render(<CanvasViewport {...props} />);
      const before = viewportTransform(container);

      rerender(
        <CanvasViewport {...props} focusRequest={{ nodeId, token: 1 }} />,
      );

      await waitFor(() =>
        expect(viewportTransform(container)).not.toBe(before),
      );
      expectUndimmedCanvas(container);
      if (layout.edgeById.has(nodeId))
        expect(
          container.querySelector('[data-responsibility-popover]'),
        ).toHaveTextContent('采购方企业扮演采购方');
    },
  );

  it('frames all objects of a historical selection above the open dock', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(900);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600);
    const nodeIds = [
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      '6f95bdde-3c9e-530c-a110-0eb3b699638a',
    ];
    const bounds = boundsOfRects(
      nodeIds.map((id) => {
        const node = layout.nodeById.get(id);
        assert(node);
        return node.worldBox;
      }),
    );
    assert(bounds);
    const props = {
      document,
      graph,
      layout,
      viewMode: 'standard' as const,
      selection: { kind: 'none' as const },
      focusRequest: null,
      zoomCommand: null,
      onSelectNode: vi.fn(),
      onSelectEdge: vi.fn(),
      onClearSelection: vi.fn(),
      hud: () => <section aria-label="画布 AI 对话" data-canvas-ai="dock" />,
    };
    const { container, rerender } = render(<CanvasViewport {...props} />);
    const viewport = container.querySelector<HTMLElement>(
      '[data-region="canvas-viewport"]',
    );
    assert(viewport);
    vi.spyOn(viewport, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 100, 900, 600),
    );
    vi.spyOn(
      screen.getByRole('region', { name: '画布 AI 对话' }),
      'getBoundingClientRect',
    ).mockReturnValue(new DOMRect(150, 460, 600, 240));

    rerender(
      <CanvasViewport
        {...props}
        focusRequest={{ nodeIds, token: 1, aboveAiDock: true }}
      />,
    );

    const fitted = getViewportForBounds(bounds, 900, 360, 0.1, 2, 0.5);
    await waitFor(() =>
      expect(viewportTransform(container)).toBe(
        `translate(${fitted.x}px,${fitted.y}px) scale(${fitted.zoom})`,
      ),
    );
  });

  it('collapses inline legend entries at the canvas breakpoint while keeping both tools accessible', () => {
    const width = vi
      .spyOn(HTMLElement.prototype, 'offsetWidth', 'get')
      .mockReturnValue(680);
    setup();
    const legend = within(
      screen.getByRole('complementary', { name: '业务图例' }),
    );
    expect(legend.getByText('参与元素')).toBeVisible();
    width.mockReturnValue(679);
    fireEvent(window, new Event('resize'));
    expect(legend.queryByText('参与元素')).toBeNull();
    expect(legend.getByRole('combobox', { name: '业务边界' })).toBeVisible();
    expect(legend.getByRole('button', { name: '图例说明' })).toBeVisible();
    expect(screen.getByRole('button', { name: /缩放/ })).toBeVisible();
  });

  it('keeps the radar collapsed until it is asked for', () => {
    setup({
      hud: ({ minimapOpen, onToggleMinimap }) => (
        <button onClick={onToggleMinimap}>
          {minimapOpen ? '收起' : '展开'}
        </button>
      ),
    });
    expect(screen.queryByTestId('rf__minimap')).toBeNull();
    expect(screen.queryByRole('button', { name: '显示缩略图' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '展开' }));
    expect(screen.getByTestId('rf__minimap')).toHaveStyle({
      marginTop: '48px',
    });
    fireEvent.click(screen.getByRole('button', { name: '收起' }));
    expect(screen.queryByTestId('rf__minimap')).toBeNull();
  });

  it('lets the island change the paper the model sits on', () => {
    const Harness = () => (
      <CanvasViewport
        document={document}
        graph={graph}
        layout={layout}
        viewMode="standard"
        selection={{ kind: 'none' as const }}
        focusRequest={null}
        zoomCommand={null}
        hud={(controls) => (
          <button type="button" onClick={() => controls.onGridChange('none')}>
            {`底纹 ${controls.grid}`}
          </button>
        )}
        onSelectNode={vi.fn()}
        onSelectEdge={vi.fn()}
        onClearSelection={vi.fn()}
      />
    );
    render(<Harness />);

    expect(
      window.document.querySelector('.react-flow__background'),
    ).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '底纹 dots' }));

    expect(window.document.querySelector('.react-flow__background')).toBeNull();
  });

  it('frames the selected object on a zoom-to-selection command', async () => {
    const props = {
      document,
      graph,
      layout,
      viewMode: 'standard' as const,
      selection: {
        kind: 'entities' as const,
        primaryId: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
        nodeIds: ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'],
        attributeName: null,
      },
      focusRequest: null,
      onSelectNode: vi.fn(),
      onSelectEdge: vi.fn(),
      onClearSelection: vi.fn(),
    };
    const { container, rerender } = render(
      <CanvasViewport {...props} zoomCommand={null} />,
    );
    const before = viewportTransform(container);

    rerender(
      <CanvasViewport
        {...props}
        zoomCommand={{ direction: 'selection', token: 1 }}
      />,
    );

    await waitFor(() => expect(viewportTransform(container)).not.toBe(before));
  });

  it('marks the objects a pending patch touches', () => {
    const [added, modified] = layout.edges;
    const removed = {
      ...document.relationships[0],
      id: 'edge.removed',
    };
    const { container } = setup({
      overlay: {
        marks: new Map([
          ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a', 'modified' as const],
        ]),
        edgeMarks: new Map([
          [added.relationshipId, 'added'],
          [modified.relationshipId, 'modified'],
          [removed.id, 'removed'],
        ]),
        removedEdges: [removed],
        contextRemovals: new Map([
          ['e0d0675e-06b3-5915-af89-0107287723fe', { nodes: 1, edges: 1 }],
        ]),
      },
    });

    expect(
      container.querySelector(
        '[data-overlay-change="modified"][data-overlay-node-id="35f8cb1d-50ea-5a11-a3d0-20b967bfd12a"]',
      ),
    ).not.toBeNull();
    expect(
      container.querySelector(
        `[data-overlay-edge-id="${added.relationshipId}"]`,
      ),
    ).toHaveAttribute('data-overlay-change', 'added');
    expect(
      container.querySelector(
        `[data-overlay-edge-id="${modified.relationshipId}"]`,
      ),
    ).toHaveAttribute('data-overlay-change', 'modified');
    expect(
      container.querySelector('[data-overlay-edge-id="edge.removed"]'),
    ).toHaveAttribute('stroke-dasharray', '6 4');
    expect(screen.getByText('已删除 1 个对象 · 1 条关系')).toBeVisible();
  });

  it('opens the findings of an annotated object', () => {
    const onOpenIssues = vi.fn();
    const index = createDiagnosticIndex(
      {
        timestamp: '2026-11-11T08:00:00.000Z',
        passed: false,
        blockCount: 1,
        warnCount: 0,
        infoCount: 0,
        issues: [
          {
            issueId: 'issue.1',
            severity: 'block',
            source: 'check_fm',
            code: 'FM_TEST',
            message: '缺少责任人',
            targetNodeId: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
          },
        ],
        keyDataSummary: {
          totalItems: 0,
          resolvedCount: 0,
          decisionOwedCount: 0,
          unresolvedItems: [],
        },
        isStageGateReady: false,
        unavailableSensors: [],
      },
      document,
    );

    setup({ diagnostics: index, onOpenIssues });
    fireEvent.click(
      screen.getByLabelText(/35f8cb1d-50ea-5a11-a3d0-20b967bfd12a：阻塞 1 项/),
    );

    expect(onOpenIssues).toHaveBeenCalledTimes(1);
  });

  it('honours a fit request without replaying it on the next layout', () => {
    const props = {
      document,
      graph,
      layout,
      viewMode: 'standard' as const,
      selection: { kind: 'none' as const },
      focusRequest: null,
      zoomCommand: null,
      onSelectNode: vi.fn(),
      onSelectEdge: vi.fn(),
      onClearSelection: vi.fn(),
    };
    const { container, rerender } = render(<CanvasViewport {...props} />);

    act(() => {
      rerender(
        <CanvasViewport
          {...props}
          zoomCommand={{ direction: 'in', token: 1 }}
        />,
      );
    });
    const zoomed = viewportTransform(container);

    rerender(
      <CanvasViewport
        {...props}
        layout={{ ...layout }}
        zoomCommand={{ direction: 'in', token: 1 }}
      />,
    );

    expect(viewportTransform(container)).toBe(zoomed);
  });
});
