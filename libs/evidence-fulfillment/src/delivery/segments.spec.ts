import {
  createEntitySegmentAllocator,
  createSegmentAllocator,
  pluralSegmentOf,
  rawSegmentOf,
} from './segments.js';

it('pluralizes business nouns without substituting metamodel categories', () => {
  expect(
    [
      'rfp.product-inquiry',
      'request.delivery',
      'contract.product-procurement',
      'thing.product',
    ].map(pluralSegmentOf),
  ).toEqual([
    'product-inquiries',
    'deliveries',
    'product-procurements',
    'products',
  ]);
});

it('disambiguates same-path siblings by business key independently of their IDs and order', () => {
  const keys = ['contract.purchase', 'proposal.purchase', 'thing.product'];
  const allocate = (ids: readonly string[]) => {
    const keyById = new Map(ids.map((id, i) => [id, keys[i]!]));
    return createEntitySegmentAllocator(
      [...ids].reverse(),
      (id) => keyById.get(id)!,
      pluralSegmentOf,
    );
  };
  const first = [
    '01a00000-0000-5000-8000-000000000000',
    'fe000000-0000-5000-8000-000000000000',
    '02a00000-0000-5000-8000-000000000000',
  ];
  const second = [...first].reverse();
  const before = allocate(first);
  const after = allocate(second);
  expect(first.map(before.segmentOf)).toEqual(second.map(after.segmentOf));
  expect(before.segmentOf(first[0]!)).not.toBe(before.segmentOf(first[1]!));
  expect(before.segmentOf(first[2]!)).toBe('products');
});

it('keeps stable relationship IDs as the naming seeds for branch collisions', () => {
  const candidates = ['first', 'second'].map((name) => ({
    id: `relation.${name}`,
    base: rawSegmentOf('request.refund'),
    seed: `relation.${name}`,
  }));
  const branch = createSegmentAllocator(candidates);
  expect(branch.segmentOf('relation.first')).toMatch(/^refund-[a-z0-9]+$/);
  expect(branch.segmentOf('relation.first')).not.toBe(
    branch.segmentOf('relation.second'),
  );
});
