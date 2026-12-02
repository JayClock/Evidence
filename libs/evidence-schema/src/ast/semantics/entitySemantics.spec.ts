import { expect, it } from 'vitest';
import {
  loadFixtureModel,
  requireEvidence,
} from '../../../tests/support/fixtures.js';
import {
  entityPlacementIssues,
  strictValidateDomainModel,
  type EntityPlacementIssue,
  type EvidenceEntityAST,
  type RoleEntityAST,
} from '../../index.js';

const model = () => {
  const document = loadFixtureModel();
  const role = (
    id: string,
    kind: RoleEntityAST['kind'],
    contextRef: string,
  ): RoleEntityAST => ({
    type: 'entity',
    category: 'role',
    id,
    kind,
    contextRef,
    name: 'Delegate',
    label: '代理人',
  });
  document.entities.push(
    role('role.delegate', 'third_party', 'context.product-procurement'),
    role('role.foreign-delegate', 'third_party', 'context.wechat-payment'),
    role('role.unbound', 'party', 'context.product-procurement'),
  );
  return document;
};

type Case = [
  string,
  Partial<EvidenceEntityAST>,
  EntityPlacementIssue['code'],
  EntityPlacementIssue['path'],
];
const cases: Case[] = [
  [
    'request.payment',
    { callbackRoleRefs: ['role.delegate'] },
    'entity.shape',
    ['callbackRoleRefs', 0],
  ],
  [
    'confirmation.payment',
    { callbackRoleRefs: ['role.buyer'] },
    'entity.shape',
    ['callbackRoleRefs', 0],
  ],
  [
    'confirmation.payment',
    { callbackRoleRefs: ['role.foreign-delegate'] },
    'entity.shape',
    ['callbackRoleRefs', 0],
  ],
  [
    'confirmation.payment',
    { callbackRoleRefs: ['role.delegate', 'role.delegate'] },
    'entity.shape',
    ['callbackRoleRefs', 1],
  ],
  [
    'confirmation.payment',
    { callbackRoleRefs: [] },
    'entity.shape',
    ['callbackRoleRefs'],
  ],
  [
    'confirmation.payment',
    { asyncAcceptance: true },
    'entity.shape',
    ['asyncAcceptance'],
  ],
  [
    'request.payment',
    { asyncAcceptance: false as never },
    'entity.shape',
    ['asyncAcceptance'],
  ],
  [
    'confirmation.payment',
    { fulfillmentAction: 'Pay' },
    'entity.shape',
    ['fulfillmentAction'],
  ],
  [
    'request.payment',
    { fulfillmentAction: '   ' },
    'entity.shape',
    ['fulfillmentAction'],
  ],
  [
    'request.payment',
    { responsibleRoleRef: 'role.wechat-provider' },
    'entity.responsibleRole.foreign',
    ['responsibleRoleRef'],
  ],
  [
    'request.payment',
    { responsibleRoleRef: 'role.unbound' },
    'entity.responsibleRole.foreign',
    ['responsibleRoleRef'],
  ],
  [
    'rfp.product-inquiry',
    { responsibleRoleRef: 'role.buyer' },
    'entity.responsibleRole.foreign',
    ['responsibleRoleRef'],
  ],
  [
    'rfp.product-inquiry',
    { contextRef: undefined },
    'entity.responsibleRole.foreign',
    ['responsibleRoleRef'],
  ],
  [
    'contract.product-procurement',
    { responsibleRoleRef: 'role.inquirer' },
    'entity.responsibleRole.foreign',
    ['responsibleRoleRef'],
  ],
  [
    'contract.product-procurement',
    { roleRefs: ['role.buyer', 'role.seller', 'role.unbound'] },
    'entity.roleRefs.count',
    ['roleRefs'],
  ],
  [
    'contract.product-procurement',
    { roleRefs: ['role.buyer', 'role.buyer'] },
    'entity.roleRefs.count',
    ['roleRefs'],
  ],
  [
    'contract.product-procurement',
    { roleRefs: ['role.buyer', 'role.wechat-provider'] },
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

    const [issue] = entityPlacementIssues(document, candidate);
    document.entities[position] = candidate;
    const suffix = path
      .map((part) => (typeof part === 'number' ? `[${part}]` : `.${part}`))
      .join('');
    expect(strictValidateDomainModel(document).issues).toContainEqual({
      code,
      path: `entities[${position}]${suffix}`,
      objectId: id,
      message: issue!.message,
    });
  },
);

it('accepts request metadata, a local callback delegate, and a local pre-contract Party Role', () => {
  const document = model();
  const candidates: EvidenceEntityAST[] = [
    {
      ...requireEvidence(document, 'request.payment'),
      asyncAcceptance: true,
      fulfillmentAction: 'Pay',
    },
    {
      ...requireEvidence(document, 'confirmation.payment'),
      callbackRoleRefs: ['role.delegate'],
    },
    requireEvidence(document, 'rfp.product-inquiry'),
  ];
  for (const candidate of candidates)
    expect(entityPlacementIssues(document, candidate)).toEqual([]);
});
