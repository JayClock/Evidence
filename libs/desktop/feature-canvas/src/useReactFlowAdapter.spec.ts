import { describe, expect, it } from 'vitest';

import {
  applySimulationToFlowHighlight,
  computeContextScope,
  computeFlowHighlight,
  computeFulfillmentLayout,
} from '@evidence-poc/evidence-canvas-interaction';
import {
  createDomainGraph,
  resolveStorySteps,
} from '@evidence-poc/evidence-model-core';
import { createDesktopFixture } from '@evidence-poc/desktop-testing';
import { createDesktopStoryFixture } from '@evidence-poc/desktop-testing/story';

import { summarizeCards } from './cardSummary';
import { boundsOf, convertLayoutToReactFlow } from './useReactFlowAdapter';

const document = createDesktopFixture();
const graph = createDomainGraph(document);
const layout = computeFulfillmentLayout(graph, 'standard');
const summaries = summarizeCards(document);

const convert = (
  overrides: Partial<Parameters<typeof convertLayoutToReactFlow>[0]> = {},
) =>
  convertLayoutToReactFlow({
    layout,
    graph,
    selection: { kind: 'none' },
    highlightedNodeIds: new Set<string>(),
    highlightedEdgeIds: new Set<string>(),
    highlightedContextIds: new Set<string>(),
    dimmed: false,
    scope: null,
    overlay: null,
    summaries,
    hoveredEdgeId: null,
    viewMode: 'standard',
    ...overrides,
  });

describe('convertLayoutToReactFlow', () => {
  it('keeps layout and wiring fixed while distinguishing primary, additive and edge focus', () => {
    const ids = [
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      '6f95bdde-3c9e-530c-a110-0eb3b699638a',
    ];
    const { nodes } = convert({
      selection: {
        kind: 'entities',
        primaryId: ids[1],
        nodeIds: ids,
        attributeName: null,
      },
    });
    expect(
      nodes.every(
        (node) => node.draggable === false && node.connectable === false,
      ),
    ).toBe(true);
    expect(
      nodes
        .filter((node) => node.data.selected)
        .map((node) => node.id)
        .sort(),
    ).toEqual([...ids].sort());
    expect(
      nodes.filter((node) => node.data.primarySelected).map((node) => node.id),
    ).toEqual([ids[1]]);
    const edge = document.relationships[0];
    const { edges } = convert({
      selection: { kind: 'relationship', edgeId: edge.id },
    });
    expect(edges.filter((e) => e.data?.selected).map((e) => e.id)).toEqual([
      edge.id,
    ]);
  });
  it('marks only the hovered edge and leaves the unselected canvas undimmed', () => {
    const hoveredEdgeId = 'relation.buyer-plays-role';
    const { nodes, edges } = convert({ hoveredEdgeId });

    expect(
      edges.filter((edge) => edge.data?.hovered).map((edge) => edge.id),
    ).toEqual([hoveredEdgeId]);
    for (const { data } of [...nodes, ...edges])
      expect(data).toMatchObject({ highlighted: false, dimmed: false });
  });

  it('lets the flow own the highlight, edge layering and the two levels of dimming', () => {
    const doc = createDesktopStoryFixture();
    const story = doc.stories[0]!;
    const flowHighlight = computeFlowHighlight({
      graph,
      layout,
      story,
      resolvedSteps: resolveStorySteps(doc, story.id),
    });
    const result = convert({
      flowHighlight,
      activeFlowStep: 1,
      focusNodeId: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      highlightedNodeIds: new Set(['60db6e9d-fb72-5844-a565-ecfdfeabe61b']),
      hoveredEdgeId: 'relation.buyer-plays-role',
    });
    const muted = result.edges.find(
      (e) => e.id === 'relation.confirmation-references-request',
    )!;
    expect(muted).toMatchObject({
      zIndex: 5,
      data: {
        hoverRole: null,
        stepMuted: true,
        dimmed: false,
        flowOverlay: { reversed: true, role: 'primary' },
      },
    });
    const current = convert({ flowHighlight, activeFlowStep: 3 }).edges.find(
      (edge) => edge.id === muted.id,
    )!;
    expect(current.zIndex).toBeGreaterThan(muted.zIndex!);
    expect(
      result.edges.find((e) => e.id === 'relation.buyer-plays-role'),
    ).toMatchObject({
      zIndex: 2,
      data: { hoverRole: null, hovered: false, dimmed: true, stepMuted: false },
    });
    expect(
      result.nodes.find((n) => n.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a')
        ?.data,
    ).toMatchObject({ stepMuted: false, flowOverlay: { isStart: true } });
    expect(
      result.nodes.find((n) => n.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd')
        ?.data,
    ).toMatchObject({ stepMuted: true, dimmed: false });
    expect(
      result.nodes.find((n) => n.id === '60db6e9d-fb72-5844-a565-ecfdfeabe61b')
        ?.data,
    ).toMatchObject({ highlighted: false, dimmed: true });
  });
  it('keeps current side roles lit and carries temporal progress independently of selection', () => {
    const doc = createDesktopStoryFixture();
    const story = doc.stories[0]!;
    const flow = computeFlowHighlight({
      graph,
      layout,
      story,
      resolvedSteps: resolveStorySteps(doc, story.id),
    })!;
    const flowHighlight = applySimulationToFlowHighlight(flow, {
      activeStep: 1,
      blockedScenes: new Set([3]),
      triggeredRuleCount: 0,
      breachedStep: null,
      forksByStep: new Map(),
    });
    const { edges, nodes } = convert({ flowHighlight, activeFlowStep: 1 });
    expect(
      nodes.find((n) => n.id === '60db6e9d-fb72-5844-a565-ecfdfeabe61b')?.data,
    ).toMatchObject({
      stepMuted: false,
      dimmed: false,
      flowOverlay: { participantRole: 'actor' },
    });
    expect(
      nodes.find((n) => n.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd')?.data
        .flowOverlay,
    ).toMatchObject({ progressState: 'upcoming' });
    expect(
      edges.find((e) => e.id === 'relation.buyer-plays-role')?.data,
    ).toMatchObject({
      stepMuted: false,
      flowOverlay: { participantLink: 'party_link' },
    });
    expect(
      edges.find((e) => e.id === 'relation.confirmation-references-request')
        ?.data?.flowOverlay?.progressState,
    ).toBe('blocked');
  });
  it('adopts nested Contexts and binds relationships whose endpoint is a Context', () => {
    const nestedDocument = createDesktopFixture();
    const context = nestedDocument.entities.find(
      (entity) => entity.id === 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    );
    if (context?.category !== 'context')
      throw new Error('fixture missing Context');
    context.parentContextRef = 'e0d0675e-06b3-5915-af89-0107287723fe';
    nestedDocument.relationships.push({
      type: 'relationship',
      id: 'relation.context-link',
      kind: 'references',
      label: 'Context reference',
      sourceRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      targetRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    });
    const nestedLayout = computeFulfillmentLayout(
      createDomainGraph(nestedDocument),
    );
    const result = convert({
      graph: createDomainGraph(nestedDocument),
      layout: nestedLayout,
    });
    const child = result.nodes.find(
      (node) => node.id === 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    );
    const group = nestedLayout.contextGroupById.get(
      'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    );
    expect(child?.parentId).toBe('e0d0675e-06b3-5915-af89-0107287723fe');
    expect(child?.position).toEqual({ x: group?.box.x, y: group?.box.y });
    expect(
      result.nodes.findIndex(
        (node) => node.id === 'e0d0675e-06b3-5915-af89-0107287723fe',
      ),
    ).toBeLessThan(
      result.nodes.findIndex(
        (node) => node.id === 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      ),
    );
    expect(
      result.edges.find((edge) => edge.id === 'relation.context-link')?.source,
    ).toBe('c972e527-0f1b-5bbd-a650-05566aeecf0b');
  });

  it('lists every Context before the notes pinned to it', () => {
    const { nodes } = convert();
    const firstEntity = nodes.findIndex((node) => node.type === 'entityNode');

    expect(firstEntity).toBe(layout.contextGroups.length);
    expect(nodes.filter((node) => node.type === 'contextGroup')).toHaveLength(
      layout.contextGroups.length,
    );
    expect(nodes.filter((node) => node.type === 'entityNode')).toHaveLength(
      layout.nodes.length,
    );
  });

  it('uses journey local positions directly and keeps free nodes absolute', () => {
    const { nodes } = convert();
    const placed = layout.nodeById.get('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a')!;
    const node = nodes.find(
      (candidate) => candidate.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    )!;

    expect(node.parentId).toBe(placed.contextId);
    expect(node.position).toEqual({
      x: placed.box.x,
      y: placed.box.y,
    });
    expect(node.style).toMatchObject({
      width: placed.box.width,
      height: placed.box.height,
    });

    const free = layout.nodes.find((candidate) => candidate.contextId === null);
    if (free !== undefined) {
      const freeNode = nodes.find((candidate) => candidate.id === free.nodeId)!;
      expect(freeNode.position).toEqual({ x: free.box.x, y: free.box.y });
      expect(freeNode.parentId).toBeUndefined();
    }
  });

  it('draws the card at its own origin so the wrapper owns the geometry', () => {
    const { nodes } = convert();
    const node = nodes.find(
      (candidate) => candidate.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    )!;
    const data = node.data as { node: { box: { x: number; y: number } } };

    expect(data.node.box).toMatchObject({ x: 0, y: 0 });
  });

  it('binds each relationship to its two objects and keeps the route', () => {
    const { edges } = convert();
    const routed = layout.edges.find(
      (edge) =>
        edge.relationshipId === 'relation.confirmation-references-request',
    )!;
    const edge = edges.find(
      (candidate) => candidate.id === routed.relationshipId,
    )!;

    expect(edge.source).toBe(routed.sourceRef);
    expect(edge.target).toBe(routed.targetRef);
    expect(edge.type).toBe('fulfillmentEdge');
    expect((edge.data as { edge: { points: unknown } }).edge.points).toEqual(
      routed.points,
    );
  });

  it('projects the contract signatories and raises only the focused relationships', () => {
    const { edges } = convert({
      focusNodeId: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    });
    const signatories = edges.filter((e) => e.data?.edge.kind === 'role_refs');
    expect(signatories.map((e) => [e.source, e.target])).toEqual([
      [
        '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      ],
      [
        '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
        'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      ],
    ]);
    expect(signatories[0]!.data?.edge).toMatchObject({
      arrow: false,
      dashed: false,
    });
    const plays = edges.find((e) => e.id === 'relation.buyer-plays-role')!;
    expect(plays.data?.hoverRole).toBe('plays_role');
    expect(plays.zIndex).toBeGreaterThan(signatories[1]!.zIndex!);
    expect(signatories[0]!.zIndex).toBe(plays.zIndex);
    expect(
      convert({
        selection: {
          kind: 'entities',
          primaryId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          nodeIds: ['9f790b4d-f91f-59f1-afa0-5408679f49dd'],
          attributeName: null,
        },
      }).edges.find((e) => e.id === 'relation.confirmation-references-request')!
        .data?.hoverRole,
    ).toBe('incoming');
    expect(edges).toHaveLength(document.relationships.length + 2);
  });
  it('skips an edge whose endpoints the layout did not place', () => {
    const narrowed = {
      ...layout,
      edges: [
        ...layout.edges,
        {
          ...layout.edges[0]!,
          relationshipId: 'relation.ghost',
          sourceRef: '123d058d-1428-51c7-ad2a-d7cd4585d3c7',
        },
      ],
      edgeById: layout.edgeById,
    };
    const { edges } = convert({ layout: narrowed });

    expect(edges.some((edge) => edge.id === 'relation.ghost')).toBe(false);
  });

  it('carries selection, highlights and scope into the nodes', () => {
    const { nodes } = convert({
      selection: {
        kind: 'entities',
        primaryId: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
        nodeIds: ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'],
        attributeName: null,
      },
      highlightedNodeIds: new Set(['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a']),
    });
    const selected = nodes.find(
      (candidate) => candidate.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    )!;
    const other = nodes.find(
      (candidate) => candidate.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!;

    expect(selected.data).toMatchObject({ selected: true, highlighted: true });
    expect(other.data).toMatchObject({ selected: false, highlighted: false });
    // A Context is paper: it must never paint over the notes it holds.
    expect(selected.zIndex).toBeGreaterThan(2);
    expect(
      nodes.find((candidate) => candidate.type === 'contextGroup')!.style,
    ).toMatchObject({ zIndex: 0 });
  });

  it('declares the anchors so an edge can render before anything is measured', () => {
    const { nodes } = convert();
    const node = nodes.find(
      (candidate) => candidate.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
    )!;

    expect(node.initialWidth).toBeGreaterThan(0);
    expect(node.handles?.map((handle) => handle.id)).toEqual([
      'source',
      'target',
    ]);
  });

  it('dims the parts of the model outside the focused Context', () => {
    const { nodes } = convert({
      scope: computeContextScope(
        layout,
        'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      ),
    });

    expect(
      nodes.find(
        (candidate) => candidate.id === '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      )!.data,
    ).toMatchObject({ outOfScope: true });
    expect(
      nodes.find(
        (candidate) => candidate.id === '5afa0590-beb3-53e9-a423-4578e2f61936',
      )!.data,
    ).toMatchObject({ outOfScope: false });
  });

  it('describes the box the stage must show', () => {
    expect(boundsOf(layout, null)).toEqual({
      x: layout.bounds.x,
      y: layout.bounds.y,
      width: layout.bounds.width,
      height: layout.bounds.height,
    });
  });
});
