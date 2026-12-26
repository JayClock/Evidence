import { expect, it } from 'vitest';
import { isDomainParticipant } from '../index.js';
import type { EntityAST } from '@evidence/schema';

const namedEntity = {
  type: 'entity',
  key: 'resource',
  name: 'Resource',
  label: '资源',
} as const;
const entities = new Map<string, EntityAST>([
  [
    'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    {
      ...namedEntity,
      id: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      category: 'context',
      kind: 'domain',
    },
  ],
  [
    'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
    {
      ...namedEntity,
      id: 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de',
      category: 'context',
      kind: 'contract',
    },
  ],
]);

it.each([
  ['party', 'c972e527-0f1b-5bbd-a650-05566aeecf0b', true],
  ['thing', 'c972e527-0f1b-5bbd-a650-05566aeecf0b', true],
  ['party', 'ff25865e-e1a6-5c54-a4cc-c05b7753a3de', false],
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
