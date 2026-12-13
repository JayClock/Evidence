import { expect, it } from 'vitest';
import {
  validateAttributeSource,
  type AttributeAST,
  type AttributeSource,
  type ContextEntityAST,
  type EntityAST,
  type EvidenceEntityAST,
  type ParticipantEntityAST,
  type RelationshipAST,
} from '../index.js';

const named = { type: 'entity', name: 'Resource', label: '资源' } as const;
const keyOf = (id: string) => id.replaceAll('_', '-').replaceAll('.', '-');
const amount = {
  name: 'amount',
  label: '金额',
  meaning: '交易金额',
  valueType: 'int',
  required: true,
} as const;
const evidence = (kind: EvidenceEntityAST['kind']): EvidenceEntityAST => ({
  ...named,
  id: `evidence.${kind.replaceAll('_', '-')}`,
  key: `evidence.${kind.replaceAll('_', '-')}`,
  category: 'evidence',
  kind,
  contextRef: 'context.trade',
  attributes: [
    amount,
    { ...amount, name: 'untyped_amount', valueType: undefined as never },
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
  provider: EntityAST,
  attribute: string = amount.name,
): AttributeSource => ({
  kind: 'reference',
  entityRef: provider.id,
  attribute,
});

it.each([
  [request, { kind: 'fact' }],
  [confirmation, { kind: 'fact' }],
  [other, { kind: 'fact' }],
  [request, reference(contract)],
  [request, reference(publisher)],
  [request, reference(thing)],
  [confirmation, reference(request)],
  [confirmation, reference(request, 'untyped_amount')],
] satisfies [EntityAST, AttributeSource][])(
  'accepts %j with %j',
  (entity, source) => {
    expect(
      validateAttributeSource(entity, { ...amount, source }, entities),
    ).toBeNull();
  },
);

it.each([
  [contract, { kind: 'fact' }, 'Fulfillment Request'],
  [confirmation, reference(nonDomainParty), 'not a valid reference provider'],
  [confirmation, reference(nonDomainThing), 'not a valid reference provider'],
  [confirmation, reference(confirmation), 'not a valid reference provider'],
  [confirmation, reference(request, 'missing'), 'Unknown source attribute'],
  [
    confirmation,
    {
      kind: 'reference',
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
  const source = reference(contract);
  const attribute = { ...amount, source, valueType: 'string' } as const;
  expect(
    validateAttributeSource(confirmation, attribute, entities)?.reason,
  ).toContain('same value type');
  expect(
    validateAttributeSource(
      confirmation,
      { ...attribute, valueType: undefined as never },
      entities,
    ),
  ).toBeNull();
});

it('requires a compatible field on every linked signing basis for a channel reference', () => {
  const channel: ContextEntityAST = {
    ...named,
    id: 'context.negotiation',
    key: 'context.negotiation',
    category: 'context',
    kind: 'pre_contract',
  };
  const first = { ...evidence('proposal'), contextRef: channel.id };
  const second = { ...first, id: 'evidence.second-offer' };
  const providers = new Map(entities);
  for (const provider of [channel, first, second]) {
    providers.set(provider.id, provider);
  }
  const links: RelationshipAST[] = [first, second].map((basis) => ({
    type: 'relationship',
    id: `sign-${basis.id}`,
    kind: 'references',
    sourceRef: contract.id,
    targetRef: basis.id,
    label: '签约依据',
  }));
  const attribute = { ...amount, source: reference(channel) };
  expect(
    validateAttributeSource(contract, attribute, providers, links),
  ).toBeNull();
  providers.set(second.id, {
    ...second,
    attributes: [{ ...amount, valueType: 'string' }],
  });
  expect(
    validateAttributeSource(contract, attribute, providers, links)?.reason,
  ).toContain('every linked signing basis');
});

it('does not accept a direct source alongside a derivation rule', () => {
  const attribute: Pick<
    AttributeAST,
    'name' | 'valueType' | 'derivedByRuleRef'
  > = {
    name: 'amount',
    valueType: 'int',
    derivedByRuleRef: 'rule.amount',
  };
  expect(validateAttributeSource(request, attribute, entities)).toBeNull();
  expect(
    validateAttributeSource(
      request,
      { ...attribute, source: { kind: 'fact' } },
      entities,
    )?.reason,
  ).toContain('conflicts with the derivation rule');
});
