import { expect, it } from 'vitest';
import {
  loadFixtureModel,
  requireEvidence,
} from '../../tests/support/fixtures.js';
import {
  entityPlacementIssues,
  strictValidateDomainModel,
  type EntityPlacementIssue,
} from '../index.js';
import {
  EvidenceStageSchema,
  type EvidenceEntityAST,
  type RoleEntityAST,
} from '@evidence/schema';

const model = () => {
  const document = loadFixtureModel();
  const role = (
    id: string,
    key: string,
    kind: RoleEntityAST['kind'],
    contextRef: string,
  ): RoleEntityAST => ({
    type: 'entity',
    key,
    category: 'role',
    id,
    kind,
    contextRef,
    name: 'Delegate',
    label: '代理人',
  });
  document.entities.push(
    role(
      '94b558a1-71c6-5952-a99e-bc351ff4ce78',
      'role.delegate',
      'third_party',
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
    ),
    role(
      '01000010-0000-5000-8000-000000000000',
      'role.foreign-delegate',
      'third_party',
      'c5bedf93-d5a9-597b-83b4-dd0597ac2c92',
    ),
    role(
      '1f39a463-23a9-5c9c-a875-adba13196308',
      'role.unbound',
      'party',
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
    ),
  );
  return document;
};

it.each([
  ['pre_contract', ['rfp', 'proposal']],
  ['contract', ['contract', 'fulfillment']],
  ['domain', []],
] as const)(
  'validates explicit supporting evidence stages in a %s context',
  (kind, allowed) => {
    const document = loadFixtureModel();
    const context = document.entities.find(
      (item) => item.category === 'context' && item.kind === kind,
    )!;
    const evidence = requireEvidence(
      document,
      '5f4b9e51-5c38-5657-ac39-e7af452ad0e4',
    );
    evidence.contextRef = context.id;
    evidence.responsibleRoleRef = document.entities.find(
      (item) =>
        item.category === 'role' &&
        item.kind === 'party' &&
        item.contextRef === context.id,
    )?.id;
    if (!evidence.responsibleRoleRef) {
      const id = '1331c386-b865-44b5-ae5e-a0c5c457e430';
      document.entities.push({
        type: 'entity',
        category: 'role',
        kind: 'party',
        id,
        contextRef: context.id,
        key: 'role.support',
        name: 'Support',
        label: '经办角色',
      });
      evidence.responsibleRoleRef = id;
    }
    document.relationships = document.relationships.filter(
      ({ sourceRef, targetRef }) =>
        sourceRef !== evidence.id && targetRef !== evidence.id,
    );
    const stageIssues = () =>
      strictValidateDomainModel(document).issues.filter(
        ({ objectId, path }) =>
          objectId === evidence.id && path.endsWith('.stage'),
      );
    for (const stage of EvidenceStageSchema.options) {
      evidence.stage = stage;
      const issues = entityPlacementIssues(document, evidence);
      const validated = stageIssues();
      if (allowed.some((candidate) => candidate === stage)) {
        expect(issues).toEqual([]);
        expect(validated).toEqual([]);
      } else {
        expect(issues).toEqual([
          expect.objectContaining({ code: 'entity.shape', path: ['stage'] }),
        ]);
        expect(validated).toEqual([
          expect.objectContaining({
            code: 'entity.shape',
            path: expect.stringMatching(/\.stage$/u),
          }),
        ]);
      }
    }
    delete evidence.stage;
    expect(stageIssues()).toEqual([]);
  },
);

type Case = [
  string,
  Partial<EvidenceEntityAST>,
  EntityPlacementIssue['code'],
  EntityPlacementIssue['path'],
];
const cases: Case[] = [
  [
    '05d382d1-d743-5da3-8985-3f8277790a2c',
    { callbackRoleRefs: ['94b558a1-71c6-5952-a99e-bc351ff4ce78'] },
    'entity.shape',
    ['callbackRoleRefs', 0],
  ],
  [
    '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    { callbackRoleRefs: ['9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634'] },
    'entity.shape',
    ['callbackRoleRefs', 0],
  ],
  [
    '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    { callbackRoleRefs: ['602cea17-3d9c-5dcb-a0b3-a8838553f399'] },
    'entity.shape',
    ['callbackRoleRefs', 0],
  ],
  [
    '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    {
      callbackRoleRefs: [
        '94b558a1-71c6-5952-a99e-bc351ff4ce78',
        '94b558a1-71c6-5952-a99e-bc351ff4ce78',
      ],
    },
    'entity.shape',
    ['callbackRoleRefs', 1],
  ],
  [
    '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    { callbackRoleRefs: [] },
    'entity.shape',
    ['callbackRoleRefs'],
  ],
  [
    '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    { asyncAcceptance: true },
    'entity.shape',
    ['asyncAcceptance'],
  ],
  [
    '05d382d1-d743-5da3-8985-3f8277790a2c',
    { asyncAcceptance: false as never },
    'entity.shape',
    ['asyncAcceptance'],
  ],
  [
    '3625d3a3-dedc-5dee-86b0-05af5d63dac2',
    { fulfillmentAction: 'Pay' },
    'entity.shape',
    ['fulfillmentAction'],
  ],
  [
    '05d382d1-d743-5da3-8985-3f8277790a2c',
    { fulfillmentAction: '   ' },
    'entity.shape',
    ['fulfillmentAction'],
  ],
  [
    '05d382d1-d743-5da3-8985-3f8277790a2c',
    { responsibleRoleRef: '60634e6a-d225-5aea-a71b-b25b6a6e7f63' },
    'entity.responsibleRole.foreign',
    ['responsibleRoleRef'],
  ],
  [
    '05d382d1-d743-5da3-8985-3f8277790a2c',
    { responsibleRoleRef: '1f39a463-23a9-5c9c-a875-adba13196308' },
    'entity.responsibleRole.foreign',
    ['responsibleRoleRef'],
  ],
  [
    '95232770-9aee-515f-aaef-2b64df229d8a',
    { responsibleRoleRef: '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634' },
    'entity.responsibleRole.foreign',
    ['responsibleRoleRef'],
  ],
  [
    '95232770-9aee-515f-aaef-2b64df229d8a',
    { contextRef: undefined } as Partial<EvidenceEntityAST>,
    'entity.contextRef.missing',
    ['contextRef'],
  ],
  [
    '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
    { responsibleRoleRef: '27e04af5-c639-590b-b968-20a97d292cbf' },
    'entity.responsibleRole.foreign',
    ['responsibleRoleRef'],
  ],
  [
    '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
    {
      roleRefs: [
        '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
        '22667a55-c54f-56d5-a518-5e0c4b24d730',
        '1f39a463-23a9-5c9c-a875-adba13196308',
      ],
    },
    'entity.roleRefs.count',
    ['roleRefs'],
  ],
  [
    '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
    {
      roleRefs: [
        '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
        '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
      ],
    },
    'entity.roleRefs.count',
    ['roleRefs'],
  ],
  [
    '25cc1ca8-aa76-5b05-9b4f-cc85b10747f4',
    {
      roleRefs: [
        '9e7cfa2e-e7ed-5fc0-8b6a-750c12ec6634',
        '60634e6a-d225-5aea-a71b-b25b6a6e7f63',
      ],
    },
    'entity.roleRefs.foreign',
    ['roleRefs'],
  ],
];

it.each(cases)(
  'reports the same placement issue for %s with %j in the document',
  (id, patch, code, path) => {
    const document = model();
    const original = requireEvidence(document, id);
    const position = document.entities.indexOf(original);
    const candidate = { ...original, ...patch };
    expect(entityPlacementIssues(document, candidate)).toEqual([
      expect.objectContaining({ code, path }),
    ]);

    document.entities[position] = candidate;
    const suffix = path
      .map((part) => (typeof part === 'number' ? `[${part}]` : `.${part}`))
      .join('');
    expect(strictValidateDomainModel(document).issues).toContainEqual(
      expect.objectContaining({
        code,
        path: `entities[${position}]${suffix}`,
        objectId: id,
      }),
    );
  },
);

it('accepts request metadata, a local callback delegate, and a local pre-contract Party Role', () => {
  const document = model();
  const candidates: EvidenceEntityAST[] = [
    {
      ...requireEvidence(document, '05d382d1-d743-5da3-8985-3f8277790a2c'),
      asyncAcceptance: true,
      fulfillmentAction: 'Pay',
    },
    {
      ...requireEvidence(document, '3625d3a3-dedc-5dee-86b0-05af5d63dac2'),
      callbackRoleRefs: ['94b558a1-71c6-5952-a99e-bc351ff4ce78'],
    },
    requireEvidence(document, '95232770-9aee-515f-aaef-2b64df229d8a'),
  ];
  for (const candidate of candidates)
    expect(entityPlacementIssues(document, candidate)).toEqual([]);
});
