import {
  rectBottom,
  rectCenter,
  rectRight,
  type Point,
  type Rect,
} from '../geometry.js';

const CLEARANCE = 12;

/** Ports have an outward stub so the first and last segments meet the card face. */
const portsOf = (box: Rect) => {
  const { x, y } = rectCenter(box);
  return [
    { face: { x: box.x, y }, stub: { x: box.x - CLEARANCE, y } },
    {
      face: { x: rectRight(box), y },
      stub: { x: rectRight(box) + CLEARANCE, y },
    },
    { face: { x, y: box.y }, stub: { x, y: box.y - CLEARANCE } },
    {
      face: { x, y: rectBottom(box) },
      stub: { x, y: rectBottom(box) + CLEARANCE },
    },
  ];
};

const compress = (path: Point[]) => {
  const points: Point[] = [];
  for (const p of path) {
    const last = points.at(-1);
    if (last?.x === p.x && last.y === p.y) continue;
    const previous = points.at(-2);
    if (
      previous &&
      last &&
      ((previous.x === last.x && last.x === p.x) ||
        (previous.y === last.y && last.y === p.y))
    )
      points.pop();
    points.push(p);
  }
  return points;
};

/** A shared rectilinear grid through ports and clear gutters. Contexts are
 * valid endpoints, but their transparent interiors remain traversable. */
export function createOrthogonalRouter(
  boxes: ReadonlyMap<string, Rect>,
  cards: ReadonlySet<string>,
  topControls?: { has(id: string): boolean },
) {
  const ports = new Map(Array.from(boxes, ([id, box]) => [id, portsOf(box)]));
  const xs = new Set<number>();
  const ys = new Set<number>();
  for (const entries of ports.values())
    for (const { stub } of entries) {
      xs.add(stub.x);
      ys.add(stub.y);
    }
  const obstacles = [...cards].map((id) => {
    const box = boxes.get(id)!;
    const top = box.y - CLEARANCE - (topControls?.has(id) ? 36 : 0);
    ys.add(top);
    return {
      left: box.x - CLEARANCE,
      right: rectRight(box) + CLEARANCE,
      top,
      bottom: rectBottom(box) + CLEARANCE,
    };
  });
  const columns = [...xs].sort((a, b) => a - b);
  const rows = [...ys].sort((a, b) => a - b);
  const columnOf = new Map(columns.map((x, i) => [x, i]));
  const rowOf = new Map(rows.map((y, i) => [y, i]));
  const width = columns.length;
  const index = (p: Point) => rowOf.get(p.y)! * width + columnOf.get(p.x)!;
  const point = (cell: number) => ({
    x: columns[cell % width]!,
    y: rows[Math.floor(cell / width)]!,
  });
  const blocked = new Uint8Array(width * rows.length);
  for (const box of obstacles) {
    for (let y = rowOf.get(box.top)! + 1; y < rowOf.get(box.bottom)!; y++)
      blocked.fill(
        1,
        y * width + columnOf.get(box.left)! + 1,
        y * width + columnOf.get(box.right)!,
      );
  }
  // A straddling role can cover the midpoint of a context face. Exclude
  // occupied ports before searching, including the short segment to the face.
  const usablePorts = new Map(
    Array.from(ports, ([id, entries]) => [
      id,
      entries.filter(
        ({ face, stub }) =>
          !blocked[index(stub)] &&
          (cards.has(id) ||
            !obstacles.some(
              (box) =>
                Math.max(face.x, stub.x) > box.left &&
                Math.min(face.x, stub.x) < box.right &&
                Math.max(face.y, stub.y) > box.top &&
                Math.min(face.y, stub.y) < box.bottom,
            )),
      ),
    ]),
  );

  return (from: string, to: string): Point[] => {
    const source = usablePorts.get(from)!;
    const target = usablePorts.get(to)!;
    // A self reference needs two different faces to form a visible loop.
    const starts = from === to ? source.slice(0, 1) : source;
    const ends = new Map(
      (from === to ? target.slice(1) : target).map((port) => [
        index(port.stub),
        port.face,
      ]),
    );
    const previous = new Int32Array(blocked.length).fill(-1);
    const queue: number[] = [];
    for (const { stub } of starts) {
      const cell = index(stub);
      previous[cell] = cell;
      queue.push(cell);
    }
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head]!;
      const end = ends.get(cell);
      if (end) {
        const path = [end];
        let cursor = cell;
        while (previous[cursor] !== cursor) {
          path.push(point(cursor));
          cursor = previous[cursor]!;
        }
        path.push(
          point(cursor),
          starts.find((port) => index(port.stub) === cursor)!.face,
        );
        return compress(path.reverse());
      }
      const visit = (next: number) => {
        if (previous[next] !== -1 || blocked[next]) return;
        previous[next] = cell;
        queue.push(next);
      };
      if (cell % width > 0) visit(cell - 1);
      if (cell % width < width - 1) visit(cell + 1);
      if (cell >= width) visit(cell - width);
      if (cell + width < blocked.length) visit(cell + width);
    }
    throw new Error(`No clear route from ${from} to ${to}`);
  };
}
