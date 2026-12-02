const contextIds = {
  domain: '2b85e248-de95-55af-a8c3-3353b61253a7',
  contract: '498d5625-03bb-50fd-a2b8-e24eceada4a0',
  pre_contract: '01000011-0000-5000-8000-000000000000',
} as const;

import {
  CONTEXT_KINDS,
  EVIDENCE_KINDS,
  PARTICIPANT_KINDS,
  isStoryWorkObject,
  listStoryWorkObjects,
  type ContextEntityAST,
  type EntityAST,
  type ParticipantEntityAST,
  type StoryWorkObjectEntity,
} from '../../index.js';

const namedEntity = {
  type: 'entity',
  key: 'resource',
  name: 'Resource',
  label: '资源',
} as const;
const contexts = CONTEXT_KINDS.map(
  (kind): ContextEntityAST => ({
    ...namedEntity,
    id: contextIds[kind],
    key: `context.${kind.replaceAll('_', '-')}`,
    category: 'context',
    kind,
  }),
);
const participant = {
  ...namedEntity,
  category: 'participant',
  kind: 'party',
  contextRef: '2b85e248-de95-55af-a8c3-3353b61253a7',
  lifecycle: 'creatable',
} as const;
const eligible: StoryWorkObjectEntity[] = [
  ...EVIDENCE_KINDS.map(
    (kind) =>
      ({
        ...namedEntity,
        id: `evidence.${kind}`,
        category: 'evidence',
        kind,
      }) as const,
  ),
  ...PARTICIPANT_KINDS.map((kind) => ({
    ...participant,
    id: `${kind}.resource`,
    kind,
  })),
];
const ineligibleParticipants: ParticipantEntityAST[] = [
  {
    ...participant,
    id: 'b3e02424-2207-5963-a09f-f06804a649d6',
    lifecycle: 'readonly',
  },
  {
    ...participant,
    id: 'ff082b19-d70f-58b3-ab89-dda2953131db',
    lifecycle: undefined,
  },
  {
    ...participant,
    id: '466e7046-a121-5b42-a803-9d67b4baa339',
    contextRef: undefined,
  },
  {
    ...participant,
    id: 'cc81f5df-e73f-5757-a838-b530bfea21f4',
    contextRef: '498d5625-03bb-50fd-a2b8-e24eceada4a0',
  },
  {
    ...participant,
    id: '772010d3-d3c9-59c8-aac4-22251ebeb77a',
    contextRef: contextIds.pre_contract,
  },
  {
    ...participant,
    id: '325cd53e-3a0d-523c-ac29-9fb69d40a67e',
    contextRef: 'ed58c726-317a-593b-a779-8271b19edba4',
  },
  {
    ...participant,
    id: '2ff57016-9a92-5389-ad6b-0489ff665414',
    contextRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
  },
];
const ineligible: EntityAST[] = [
  ...contexts,
  ...ineligibleParticipants,
  {
    ...namedEntity,
    id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    category: 'role',
    kind: 'party',
    contextRef: '498d5625-03bb-50fd-a2b8-e24eceada4a0',
  },
];
const entities = [...ineligible, ...eligible];
const byId = new Map(entities.map((entity) => [entity.id, entity]));

it.each(eligible)('accepts $id as a story work object', (entity) => {
  expect(isStoryWorkObject(entity, byId)).toBe(true);
});

it.each(ineligible)('rejects $id as a story work object', (entity) => {
  expect(isStoryWorkObject(entity, byId)).toBe(false);
});

it('rejects an unresolved work object', () => {
  expect(isStoryWorkObject(byId.get('missing'), byId)).toBe(false);
});

it('lists eligible work objects in model order', () => {
  expect(listStoryWorkObjects(entities)).toEqual(eligible);
});
