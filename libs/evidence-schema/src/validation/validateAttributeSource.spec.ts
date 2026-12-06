import { expect, it } from 'vitest';
import {
  validateAttributeSource,
  type AttributeAST,
  type AttributeSource,
  type EntityAST,
  type EvidenceEntityAST,
  type ParticipantEntityAST,
} from '../index.js';

const named = { type: 'entity', name: 'Resource', label: '资源' } as const;
const keyOf = (id: string) => id.replaceAll('_', '-').replaceAll('.', '-');
const amount = {
  name: 'amount',
  label: '金额',
  meaning: '交易金额',
  valueType: 'int',
} as const;
const evidence = (kind: EvidenceEntityAST['kind']): EvidenceEntityAST => ({
  ...named,
  id: `evidence.${kind.replaceAll('_', '-')}`,
  key: `evidence.${kind.replaceAll('_', '-')}`,
  category: 'evidence',
  kind,
  attributes: [
    amount,
    { ...amount, name: 'untyped_amount', valueType: undefined },
  ],
});
const participant = (
  id: string,
  kind: ParticipantEntityAST['kind'],
  contextRef: string,
): ParticipantEntityAST => ({
  ...named,
  id,
  key: keyOf(id),
  category: 'participant',
  kind,
  contextRef,
  attributes: [amount],
});
const contract = evidence('contract');
const request = evidence('fulfillment_request');
const confirmation = evidence('fulfillment_confirmation');
const other = evidence('other_evidence');
const publisher = participant(
  '13dc0364-ba36-50cb-a3cc-8a207f944d61',
  'party',
  'c972e527-0f1b-5bbd-a650-05566aeecf0b',
);
const thing = participant(
  'thing.offer',
  'thing',
  'c972e527-0f1b-5bbd-a650-05566aeecf0b',
);
const nonDomainParty = participant(
  'party.agent',
  'party',
  '05310dfc-5ec1-5b30-a90f-da60ce735658',
);
const nonDomainThing = participant(
  'thing.orphan',
  'thing',
  '05310dfc-5ec1-5b30-a90f-da60ce735658',
);
const items: EntityAST[] = [
  contract,
  request,
  confirmation,
  other,
  publisher,
  thing,
  nonDomainParty,
  nonDomainThing,
  {
    ...named,
    id: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    key: 'context.domain',
    category: 'context',
    kind: 'domain',
  },
  {
    ...named,
    id: '05310dfc-5ec1-5b30-a90f-da60ce735658',
    key: 'context.contract',
    category: 'context',
    kind: 'contract',
  },
];
const entities = new Map(items.map((entity) => [entity.id, entity]));
const reference = (
  kind: 'contract-term' | 'domain-source' | 'preceding-evidence',
  provider: EntityAST,
  attribute: string = amount.name,
): AttributeSource => ({ kind, entityRef: provider.id, attribute });

it.each([
  [request, { kind: 'request-input' }],
  [confirmation, { kind: 'result-fact' }],
  [other, { kind: 'result-fact' }],
  [request, reference('contract-term', contract)],
  [request, reference('domain-source', publisher)],
  [request, reference('domain-source', thing)],
  [confirmation, reference('preceding-evidence', request)],
  [confirmation, reference('preceding-evidence', request, 'untyped_amount')],
] satisfies [EntityAST, AttributeSource][])(
  'accepts %j with %j',
  (entity, source) => {
    expect(
      validateAttributeSource(entity, { ...amount, source }, entities),
    ).toBeNull();
  },
);

it.each([
  [contract, { kind: 'request-input' }, 'Fulfillment Request'],
  [contract, { kind: 'result-fact' }, 'Fulfillment Confirmation'],
  [
    confirmation,
    reference('contract-term', request),
    'not a valid contract-term provider',
  ],
  [
    confirmation,
    reference('domain-source', nonDomainParty),
    'not a valid domain-source provider',
  ],
  [
    confirmation,
    reference('domain-source', nonDomainThing),
    'not a valid domain-source provider',
  ],
  [
    confirmation,
    reference('preceding-evidence', publisher),
    'not a valid preceding-evidence provider',
  ],
  [
    confirmation,
    reference('preceding-evidence', confirmation),
    'not a valid preceding-evidence provider',
  ],
  [
    confirmation,
    reference('preceding-evidence', request, 'missing'),
    'Unknown source attribute',
  ],
  [
    confirmation,
    {
      kind: 'preceding-evidence',
      entityRef: '326376e9-a4e1-581a-a905-cb31080d3f47',
      attribute: 'amount',
    },
    'Unknown source attribute',
  ],
] satisfies [EntityAST, AttributeSource, string][])(
  'rejects %j with %j',
  (entity, source, reason) => {
    expect(
      validateAttributeSource(entity, { ...amount, source }, entities),
    ).toEqual({ reason: expect.stringContaining(reason) });
  },
);

it('requires matching value types only when both fields declare one', () => {
  const source = reference('contract-term', contract);
  const attribute = { ...amount, source, valueType: 'string' } as const;
  expect(
    validateAttributeSource(confirmation, attribute, entities)?.reason,
  ).toContain('same value type');
  expect(
    validateAttributeSource(
      confirmation,
      { ...attribute, valueType: undefined },
      entities,
    ),
  ).toBeNull();
});

it('does not accept a direct source alongside a derivation rule', () => {
  const attribute: Pick<AttributeAST, 'name' | 'derivedByRuleRef'> = {
    name: 'amount',
    derivedByRuleRef: 'rule.amount',
  };
  expect(validateAttributeSource(request, attribute, entities)).toBeNull();
  expect(
    validateAttributeSource(
      request,
      { ...attribute, source: { kind: 'request-input' } },
      entities,
    )?.reason,
  ).toContain('conflicts with the derivation rule');
});
