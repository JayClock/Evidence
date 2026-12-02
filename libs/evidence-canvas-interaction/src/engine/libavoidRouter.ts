import type { Avoid, ConnEndLike, ShapeRef } from 'libavoid-js';
import {
  normalizeRect,
  rect,
  rectCenter,
  rectsIntersect,
  type Point,
  type Rect,
} from '../geometry.js';
import { getAvoidInstance } from './routerRuntime.js';

const CLEARANCE = 12;
const TOP_CONTROLS_HEIGHT = 36;
const SHARED_PORTS = 1;

interface RoutingEdge {
  id: string;
  sourceId: string;
  targetId: string;
  required: boolean;
}

function facePorts(box: Rect, directions: Avoid['ConnDirFlag'], middle = 0.5) {
  return [
    { x: 0, y: middle, dx: -1, dy: 0, directions: directions.ConnDirLeft },
    { x: 1, y: middle, dx: 1, dy: 0, directions: directions.ConnDirRight },
    { x: middle, y: 0, dx: 0, dy: -1, directions: directions.ConnDirUp },
    { x: middle, y: 1, dx: 0, dy: 1, directions: directions.ConnDirDown },
  ].map(({ x, y, dx, dy, directions }, index) => {
    const face = { x: box.x + x * box.width, y: box.y + y * box.height };
    return {
      pin: index + 2,
      face,
      directions,
      exit: normalizeRect(face, {
        x: face.x + dx * CLEARANCE,
        y: face.y + dy * CLEARANCE,
      }),
    };
  });
}

type Port = ReturnType<typeof facePorts>[number];

function loopFaces(ports: Port[]): Port[] {
  const first = ports[0];
  if (!first) return [];
  const adjacent = ports.find(
    (port) => (port.exit.width === 0) !== (first.exit.width === 0),
  );
  const second = adjacent ?? ports[1];
  return second ? [first, second] : [];
}

interface Endpoint {
  box: Rect;
  shape?: ShapeRef;
  ports: Port[];
  loopPorts: Port[];
}

function connectorEnd(
  from: Endpoint,
  toward: Endpoint,
  loopIndex: number,
): ConnEndLike | undefined {
  if (from === toward) {
    const port = from.loopPorts[loopIndex];
    if (port)
      return from.shape
        ? { shape: from.shape, pin: port.pin }
        : { ...port.face, directions: port.directions };
    return undefined;
  }
  if (from.shape) return { shape: from.shape, pin: SHARED_PORTS };

  // Context faces are free endpoints. Select the nearest unblocked face
  // without adding a shape that would make the entire frame an obstacle.
  const center = rectCenter(toward.box);
  let nearest: Port | undefined;
  let distance = Infinity;
  for (const port of from.ports) {
    const cost =
      Math.abs(port.face.x - center.x) + Math.abs(port.face.y - center.y);
    if (cost < distance) {
      nearest = port;
      distance = cost;
    }
  }
  return nearest && { ...nearest.face, directions: nearest.directions };
}

function compress(path: readonly Point[]) {
  const points: Point[] = [];
  for (const { x, y } of path) {
    const last = points.at(-1);
    if (last?.x === x && last.y === y) continue;
    const previous = points.at(-2);
    if (
      previous &&
      last &&
      ((previous.x === x &&
        last.x === x &&
        (last.y - previous.y) * (y - last.y) > 0) ||
        (previous.y === y &&
          last.y === y &&
          (last.x - previous.x) * (x - last.x) > 0))
    )
      points.pop();
    points.push({ x, y });
  }
  return points;
}

/** Route every business and architecture edge in the same nudging transaction. */
export function routeOrthogonalEdges({
  boxes,
  cards,
  topControls,
  edges,
}: {
  boxes: ReadonlyMap<string, Rect>;
  cards: ReadonlySet<string>;
  topControls?: { has(id: string): boolean };
  edges: readonly RoutingEdge[];
}): Map<string, Point[]> {
  const avoid = getAvoidInstance();
  const routes = new Map<string, Point[]>();
  if (!edges.length) return routes;

  const router = new avoid.Router(avoid.RouterFlag.OrthogonalRouting);
  try {
    const { ConnDirFlag, RoutingParameter, RoutingOption } = avoid;
    router.setRoutingParameter(RoutingParameter.segmentPenalty, 30);
    router.setRoutingParameter(RoutingParameter.anglePenalty, 20);
    router.setRoutingParameter(RoutingParameter.fixedSharedPathPenalty, 100);
    router.setRoutingParameter(RoutingParameter.shapeBufferDistance, CLEARANCE);
    router.setRoutingParameter(RoutingParameter.idealNudgingDistance, 8);
    router.setRoutingOption(
      RoutingOption.nudgeOrthogonalSegmentsConnectedToShapes,
      true,
    );
    router.setRoutingOption(
      RoutingOption.nudgeSharedPathsWithCommonEndPoint,
      true,
    );

    const loopNodes = new Set(
      edges
        .filter(({ sourceId, targetId }) => sourceId === targetId)
        .map(({ sourceId }) => sourceId),
    );
    // Stable registration order gives libavoid stable tie-breaking and lane order.
    const cardShapes = [...cards].sort().flatMap((id) => {
      const box = boxes.get(id);
      if (!box) return [];
      const top = topControls?.has(id) ? TOP_CONTROLS_HEIGHT : 0;
      const shape = router.addShape(
        rect(box.x, box.y - top, box.width, box.height + top),
      );
      return [{ id, box, shape, top }];
    });
    const obstacles = cardShapes.map(({ id, shape }) => ({
      id,
      box: shape.routingBox(),
    }));
    const clearPorts = (id: string, ports: Port[]) =>
      ports.filter(({ exit }) =>
        obstacles.every(
          ({ id: obstacleId, box }) =>
            id === obstacleId || !rectsIntersect(exit, box),
        ),
      );
    const endpoints = new Map<string, Endpoint>();
    for (const { id, box, shape, top } of cardShapes) {
      const clearsControls = ({ directions }: Port) =>
        !top || directions !== ConnDirFlag.ConnDirUp;
      const ports = facePorts(box, ConnDirFlag).filter(clearsControls);
      const addPin = (port: Port, classId: number) =>
        shape
          .addPin({
            classId,
            x: port.face.x - box.x,
            y: port.face.y - box.y + top,
            proportional: false,
            directions: port.directions,
          })
          .setExclusive(false);
      // Libavoid merges co-located pins in its visibility graph. Give the loop
      // its own nearby pins so ordinary edges can still use the shared class.
      const loopPorts = loopNodes.has(id)
        ? loopFaces(
            clearPorts(
              id,
              facePorts(box, ConnDirFlag, 0.6).filter(clearsControls),
            ),
          )
        : [];
      for (const port of loopPorts) addPin(port, port.pin);
      for (const port of ports) addPin(port, SHARED_PORTS);
      endpoints.set(id, { box, shape, ports, loopPorts });
    }
    const endpointOf = (id: string) => {
      const existing = endpoints.get(id);
      if (existing) return existing;
      const box = boxes.get(id);
      if (!box) return undefined;
      const ports = clearPorts(id, facePorts(box, ConnDirFlag));
      const endpoint = { box, ports, loopPorts: loopFaces(ports) };
      endpoints.set(id, endpoint);
      return endpoint;
    };

    const connections = [...edges]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((edge) => {
        const source = endpointOf(edge.sourceId);
        const target = endpointOf(edge.targetId);
        const from = source && target && connectorEnd(source, target, 0);
        const to = source && target && connectorEnd(target, source, 1);
        return {
          edge,
          connector: from && to ? router.addConnector(from, to) : undefined,
        };
      });
    router.processTransaction();

    for (const { edge, connector } of connections) {
      // libavoid can return a straight placeholder when routing failed.
      const points =
        connector?.hasValidRoute() && !connector.hasCrossingObstacles()
          ? compress(connector.displayRoute())
          : [];
      if (points.length >= 2) routes.set(edge.id, points);
      else if (edge.required)
        throw new Error(
          `No clear route from ${edge.sourceId} to ${edge.targetId}`,
        );
    }
    return routes;
  } finally {
    // libavoid 0.5 owns the shapes, pins and connectors through the router.
    router.delete();
  }
}
