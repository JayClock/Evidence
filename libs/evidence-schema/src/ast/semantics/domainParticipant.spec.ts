import { expect, it } from 'vitest';
import { isDomainParticipant, type EntityAST } from '../../index.js';

const namedEntity = {
  type: 'entity',
  name: 'Resource',
  label: '资源',
} as const;
const entities = new Map<string, EntityAST>([
  [
    'context.catalog',
    {
      ...namedEntity,
      id: 'context.catalog',
      category: 'context',
      kind: 'domain',
    },
  ],
  [
    'context.sale',
    {
      ...namedEntity,
      id: 'context.sale',
      category: 'context',
      kind: 'contract',
    },
  ],
]);

it.each([
  ['party', 'context.catalog', true],
  ['thing', 'context.catalog', true],
  ['party', undefined, false],
  ['party', 'context.sale', false],
  ['thing', 'context.missing', false],
] as const)(
  'checks the Domain ownership of a %s in %s',
  (kind, contextRef, expected) => {
    expect(
      isDomainParticipant(
        {
          ...namedEntity,
          id: `${kind}.resource`,
          category: 'participant',
          kind,
          contextRef,
        },
        entities,
      ),
    ).toBe(expected);
  },
);
