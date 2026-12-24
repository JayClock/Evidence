import enterprise from './enterprise.mjs';

const master = new Map(enterprise.cuts.map((cut) => [cut.id, cut]));
let start = 0;
const cuts = 'i1 c3 s2 w3 w4 w1 s3 e5 t1'.split(' ').map((shot, i) => {
  const cut = { ...master.get(shot), id: 'q' + (i + 1), atFrame: start };
  start += cut.outFrame - cut.inFrame;
  return cut;
});

export default { id: 'enterprise-short', frames: 2700, cuts };
