import { rect } from '../geometry.js';
import type {
  DomainGraphLayout,
  FulfillmentPairEdge,
  LayoutEdge,
  ResponsibilityLink,
} from './types.js';

/** Geometry and node types only: entity records and runtime Map indexes stay local. */
export type PlacedNode = Omit<DomainGraphLayout['nodes'][number], 'entity'>;
export type PlacedContext = Omit<
  DomainGraphLayout['contextGroups'][number],
  'entity'
>;

export interface SerializableGraphLayout {
  bounds: DomainGraphLayout['bounds'];
  nodes: readonly PlacedNode[];
  contextGroups: readonly PlacedContext[];
  edges: readonly LayoutEdge[];
  fulfillmentPairs: readonly FulfillmentPairEdge[];
  responsibilityLinks: readonly ResponsibilityLink[];
}

export const EMPTY_GRAPH_LAYOUT: SerializableGraphLayout = {
  bounds: rect(0, 0, 0, 0),
  nodes: [],
  contextGroups: [],
  edges: [],
  fulfillmentPairs: [],
  responsibilityLinks: [],
};

export const toSerializableLayout = (
  layout: DomainGraphLayout,
): SerializableGraphLayout => ({
  bounds: layout.bounds,
  nodes: layout.nodes.map(
    ({ nodeId, nodeType, contextId, box, worldBox, straddlesBoundary }) => ({
      nodeId,
      nodeType,
      contextId,
      box,
      worldBox,
      ...(straddlesBoundary && { straddlesBoundary }),
    }),
  ),
  contextGroups: layout.contextGroups.map(
    ({ contextId, nodeType, box, worldBox, titleBox, nodeIds }) => ({
      contextId,
      nodeType,
      box,
      worldBox,
      titleBox,
      nodeIds,
    }),
  ),
  edges: layout.edges,
  fulfillmentPairs: layout.fulfillmentPairs,
  responsibilityLinks: layout.responsibilityLinks,
});
