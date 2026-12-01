import type { Point, Size } from '../geometry.js';

/** Geometry of a journey before flattening. Children and routes are owner-local. */
export interface LayoutTreeNode extends Partial<Point>, Size {
  id: string;
  straddlesBoundary?: boolean;
  children?: LayoutTreeNode[];
  edges?: LayoutTreeEdge[];
  architectureEdges?: LayoutTreeEdge[];
}

export interface LayoutTreeEdge {
  id: string;
  sourceId: string;
  targetId: string;
  points?: Point[];
}
