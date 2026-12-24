// The editorial copy and media approvals are local inputs, not part of the cut.
const groups = [
  ['intro', 'graphic', 'i1 i2 i3'],
  ['draft', 'ai', 'd1 d2 d3'],
  ['draft', 'graphic', 'd4'],
  ['overview', 'desktop', 'o1 o2 o3 o4'],
  ['financing', 'desktop', 'f1 f2'],
  ['procurement', 'desktop', 'p1 p2'],
  ['production', 'desktop', 'c1 c2 c3'],
  ['sales', 'desktop', 's1 s2 s3'],
  ['accounting', 'desktop', 'a1'],
  ['accounting', 'ledger', 'a2 a3 a4 a5 a6'],
  ['whatif', 'simulation', 'w1 w2 w3 w4'],
  ['recovery', 'desktop', 'w5 w6'],
  ['delivery', 'desktop', 'e1 e2 e3 e4'],
  ['delivery', 'http', 'e5'],
  ['delivery', 'desktop', 'e6'],
  ['outro', 'graphic', 't1'],
  ['distribution', 'desktop', 't2'],
  ['outro', 'graphic', 't3'],
];
const seconds = { p1: 12, p2: 13, c1: 8, c2: 7 };
let start = 0;
const cuts = groups.flatMap(([suffix, type, ids]) =>
  ids.split(' ').map((id) => {
    const outFrame = (seconds[id] ?? 10) * 30;
    const cut = {
      id,
      source: { scene: 'enterprise-' + suffix, shot: id, type },
      atFrame: start,
      inFrame: 0,
      outFrame,
    };
    start += outFrame;
    return cut;
  }),
);

export default { id: 'enterprise', frames: 12600, cuts };
