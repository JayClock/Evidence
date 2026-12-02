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
  name: 'Resource',
  label: '资源',
} as const;
const contexts = CONTEXT_KINDS.map(
  (kind): ContextEntityAST => ({
    ...namedEntity,
    id: `context.${kind}`,
    category: 'context',
    kind,
  }),
);
const participant = {
  ...namedEntity,
  category: 'participant',
  kind: 'party',
  contextRef: 'context.domain',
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
  { ...participant, id: 'party.readonly', lifecycle: 'readonly' },
  { ...participant, id: 'party.default', lifecycle: undefined },
  { ...participant, id: 'party.global', contextRef: undefined },
  { ...participant, id: 'party.contract', contextRef: 'context.contract' },
  {
    ...participant,
    id: 'party.pre-contract',
    contextRef: 'context.pre_contract',
  },
  { ...participant, id: 'party.unresolved', contextRef: 'context.missing' },
  { ...participant, id: 'party.non-context', contextRef: 'evidence.contract' },
];
const ineligible: EntityAST[] = [
  ...contexts,
  ...ineligibleParticipants,
  {
    ...namedEntity,
    id: 'role.buyer',
    category: 'role',
    kind: 'party',
    contextRef: 'context.contract',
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
