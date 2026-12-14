import {
  createEmptyDomainModel,
  evidenceTimeRolesOf,
  canonicalTimeAttributeName,
  type EvidenceKind,
  type DomainModelDocument,
} from '@evidence/schema';
import { timestamp } from '@evidence/model-core/testing';

export const identities: Record<string, string> = {
  'thing.novel': '01000003-0000-5000-8000-000000000000',
  'proposal.standard.adaptation-proposal':
    '01000004-0000-5000-8000-000000000000',
  'a-channel': 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
  'confirmation.payment': '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
  'context.adaptation': '93604415-a0cd-5604-a482-ded24f02fd93',
  'context.catalog': 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
  'context.offers': '5b24463f-34c0-5091-ad93-85a003dff382',
  'contract-context': 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
  'contract.contract': '261518d9-9491-57f6-a3ca-768fea4efcc3',
  'contract.order': '677e6d80-e43f-5f90-a616-f7cd63ddb3cb',
  domain: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
  'party.sponsor': 'f43514dc-53f7-55c4-a176-d4ebe3320458',
  'party.author': 'db942500-8b0d-588a-ab91-4faa999c3afe',
  'party.producer': '7646390d-2331-5b17-a2b6-842d141a49ef',
  'proposal.adapt': '3330cb4e-0087-5830-ac95-946cdf73c4df',
  'proposal.adaptation': '5141f627-776d-52fa-acb5-614c224b389c',
  'proposal.adaptation-proposal': 'ce87f324-19f5-5cc3-a9a7-ecb41e8abfbe',
  'proposal.offer': '36d5d2fe-c64c-5695-abe3-d6dfa0cfa51f',
  'proposal.proposal': 'c659f0f5-9849-5e59-ab49-4084b808c102',
  'proposal.second': '3c4721b6-88ca-54f4-ad40-3b1dc5123df4',
  'proposal.top-level': '8f20cbd8-6c9a-5d23-ad54-577d420df541',
  'request.payment': '186b3e07-8be8-5cea-ad93-f899c416d066',
  'rfp.promotion': 'c05b959e-488e-5234-afa3-a2929dce1a40',
  'role.adaptation-offerer': 'ba7b2212-79a0-59bb-a1a2-a92c2c2d880b',
  'role.advertiser': 'b87f1b7f-ae7f-5789-a4b3-86e318c4b72b',
  'role.agent': 'a1eb48fa-2bed-52e0-a783-8b8d7775a30b',
  'role.callback': 'e3d4ff8a-30f9-53d2-a28f-03de43e28592',
  'role.campaign-bidder': 'ca870648-c502-5b1e-acb9-2b0ddc2eea0f',
  'role.pricing': 'ac90415c-97ba-5cad-a166-e371c4a0d3c4',
  'role.promoter': 'c3f9e7d5-2cab-50ff-a21c-1a809933b49c',
  'role.provider': 'c6ae2ccd-a2e5-5341-af93-fbe1e4d272c6',
  'role.receipt': '77c39b00-c635-5e6f-aa78-f8a9bedaa92d',
  'thing.ad': '7e327288-26b4-52a4-a2aa-ff308fa05e2c',
  'thing.column': '82aae343-c8ab-5187-a945-0ef6d01f597f',
  'thing.content': '54446aa0-876a-51c1-ac08-0d31321876fc',
  'thing.license': 'b652d146-bc45-567b-a323-462717e6a9f8',
  'thing.tag': 'f9f77edc-a057-52f9-a57e-f172bd0d7167',
};

export const byId = new Map(
  Object.entries(identities).map(([key, id]) => [id, key]),
);

export const named = (key: string) => ({
  type: 'entity' as const,
  id: identities[key]!,
  key,
  name: key,
  label: key,
});

export function link(
  document: DomainModelDocument,
  sourceRef: string,
  targetRef: string,
  max: 1 | 'many' = 'many',
  kind: 'references' | 'plays_role' | 'signs' = 'references',
) {
  document.relationships.push({
    type: 'relationship',
    id: `relation.${sourceRef}-${targetRef}`,
    label: `${sourceRef} to ${targetRef}`,
    sourceRef,
    targetRef,
    kind,
    ...(kind === 'references' && { sourceCardinality: { min: 0, max } }),
    ...(kind === 'signs' && { targetCardinality: { min: 0, max } }),
  });
}

export const evidenceTimes = (kind: EvidenceKind) =>
  evidenceTimeRolesOf({ kind }).map((role) => {
    const name = canonicalTimeAttributeName(kind, role)!;
    return timestamp(role, name, name);
  });

export function model(): DomainModelDocument {
  const document = createEmptyDomainModel();
  document.entities.push(
    {
      ...named('domain'),
      category: 'context',
      kind: 'domain',
      rootRefs: [
        'db942500-8b0d-588a-ab91-4faa999c3afe',
        'f9f77edc-a057-52f9-a57e-f172bd0d7167',
        'f43514dc-53f7-55c4-a176-d4ebe3320458',
      ],
    },
    {
      ...named('party.author'),
      category: 'participant',
      kind: 'party',
      contextRef: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',

      attributes: [
        {
          name: 'display_name',
          label: 'Name',
          meaning: 'Name',
          valueType: 'string',
          required: false,
        },
        {
          name: 'account_number',
          label: 'Account number',
          meaning: 'Assigned by the service',
          valueType: 'id',
          required: false,
          source: { kind: 'fact' },
        },
      ],
    },
    {
      ...named('party.sponsor'),
      category: 'participant',
      kind: 'party',
      contextRef: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
    },
    {
      ...named('thing.column'),
      category: 'participant',
      kind: 'thing',
      contextRef: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
    },
    {
      ...named('thing.content'),
      category: 'participant',
      kind: 'thing',
      contextRef: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
    },
    {
      ...named('thing.tag'),
      category: 'participant',
      kind: 'thing',
      contextRef: 'cd8f4493-dcc5-5824-a60d-3d2bce78b5c3',
    },
  );
  link(
    document,
    '82aae343-c8ab-5187-a945-0ef6d01f597f',
    'db942500-8b0d-588a-ab91-4faa999c3afe',
  );
  link(
    document,
    '54446aa0-876a-51c1-ac08-0d31321876fc',
    '82aae343-c8ab-5187-a945-0ef6d01f597f',
  );
  link(
    document,
    'f9f77edc-a057-52f9-a57e-f172bd0d7167',
    'db942500-8b0d-588a-ab91-4faa999c3afe',
  );
  return document;
}

export function promotion(document: DomainModelDocument, anchorRef: string) {
  document.entities.push(
    {
      ...named('a-channel'),
      category: 'context',
      kind: 'pre_contract',
      rootRefs: ['c05b959e-488e-5234-afa3-a2929dce1a40'],
    },
    {
      ...named('contract-context'),
      category: 'context',
      kind: 'contract',
      rootRefs: ['677e6d80-e43f-5f90-a616-f7cd63ddb3cb'],
    },
    {
      ...named('rfp.promotion'),
      category: 'evidence',
      kind: 'rfp',
      attributes: evidenceTimes('rfp'),
      ...(document.entities.find(({ id }) => id === anchorRef)?.kind ===
        'party' && { subjectMatter: 'service' }),
      contextRef: 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
      responsibleRoleRef: 'c3f9e7d5-2cab-50ff-a21c-1a809933b49c',
    },
    {
      ...named('proposal.proposal'),
      category: 'evidence',
      kind: 'proposal',
      attributes: evidenceTimes('proposal'),
      contextRef: 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
      responsibleRoleRef: 'ca870648-c502-5b1e-acb9-2b0ddc2eea0f',
    },
    {
      ...named('contract.order'),
      category: 'evidence',
      kind: 'contract',
      attributes: evidenceTimes('contract'),
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
      roleRefs: [
        'b87f1b7f-ae7f-5789-a4b3-86e318c4b72b',
        'a1eb48fa-2bed-52e0-a783-8b8d7775a30b',
      ],
    },
    {
      ...named('request.payment'),
      category: 'evidence',
      kind: 'fulfillment_request',
      attributes: evidenceTimes('fulfillment_request'),
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
      responsibleRoleRef: 'b87f1b7f-ae7f-5789-a4b3-86e318c4b72b',
    },
    {
      ...named('confirmation.payment'),
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      attributes: evidenceTimes('fulfillment_confirmation'),
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
      responsibleRoleRef: 'a1eb48fa-2bed-52e0-a783-8b8d7775a30b',
    },
    {
      ...named('role.advertiser'),
      category: 'role',
      kind: 'party',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
    },
    {
      ...named('role.agent'),
      category: 'role',
      kind: 'party',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
    },
    {
      ...named('role.promoter'),
      category: 'role',
      kind: 'party',
      contextRef: 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
    },
    {
      ...named('role.campaign-bidder'),
      category: 'role',
      kind: 'party',
      contextRef: 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
    },
    {
      ...named('role.pricing'),
      category: 'role',
      kind: 'domain',
      contextRef: 'b05b27ff-e9cb-514f-aa61-9c8cf3c542f7',
    },
    {
      ...named('role.callback'),
      category: 'role',
      kind: 'third_party',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
    },
    {
      ...named('role.receipt'),
      category: 'role',
      kind: 'evidence',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
    },
    {
      ...named('role.provider'),
      category: 'role',
      kind: 'context',
      contextRef: 'ac99d2a1-a0e9-5a55-a0e1-ee84206513e1',
    },
  );
  link(
    document,
    'db942500-8b0d-588a-ab91-4faa999c3afe',
    'b87f1b7f-ae7f-5789-a4b3-86e318c4b72b',
    1,
    'plays_role',
  );
  link(
    document,
    'f43514dc-53f7-55c4-a176-d4ebe3320458',
    'a1eb48fa-2bed-52e0-a783-8b8d7775a30b',
    1,
    'plays_role',
  );
  link(
    document,
    'db942500-8b0d-588a-ab91-4faa999c3afe',
    'c3f9e7d5-2cab-50ff-a21c-1a809933b49c',
    1,
    'plays_role',
  );
  link(
    document,
    'f43514dc-53f7-55c4-a176-d4ebe3320458',
    'ca870648-c502-5b1e-acb9-2b0ddc2eea0f',
    1,
    'plays_role',
  );
  link(document, 'c05b959e-488e-5234-afa3-a2929dce1a40', anchorRef, 1);
  document.relationships.at(-1)!.targetCardinality = { min: 1, max: 1 };
  link(
    document,
    'c659f0f5-9849-5e59-ab49-4084b808c102',
    'c05b959e-488e-5234-afa3-a2929dce1a40',
    1,
  );
  link(
    document,
    'c659f0f5-9849-5e59-ab49-4084b808c102',
    '677e6d80-e43f-5f90-a616-f7cd63ddb3cb',
    1,
    'signs',
  );
  link(
    document,
    '677e6d80-e43f-5f90-a616-f7cd63ddb3cb',
    'db942500-8b0d-588a-ab91-4faa999c3afe',
    1,
  );
  link(
    document,
    '186b3e07-8be8-5cea-ad93-f899c416d066',
    '677e6d80-e43f-5f90-a616-f7cd63ddb3cb',
    1,
  );
  link(
    document,
    '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    '186b3e07-8be8-5cea-ad93-f899c416d066',
    1,
  );
}

export const proposalRef = 'ce87f324-19f5-5cc3-a9a7-ecb41e8abfbe';

export function adaptation(anchorRef: string, max?: 1 | 'many') {
  const document = createEmptyDomainModel();
  const signer = '7765c139-daa2-4097-be1d-da37d58ffdbc';
  const fulfiller = '5dbce3ca-415c-4129-a511-ae2ae1978785';
  document.entities.push(
    {
      ...named('context.catalog'),
      category: 'context',
      kind: 'domain',
      rootRefs: [anchorRef],
    },
    {
      ...named(byId.get(anchorRef)!),
      category: 'participant',
      kind:
        anchorRef === 'db942500-8b0d-588a-ab91-4faa999c3afe'
          ? 'party'
          : 'thing',
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    },
    {
      ...named('context.offers'),
      category: 'context',
      kind: 'pre_contract',
    },
    {
      ...named(byId.get(proposalRef)!),
      category: 'evidence',
      kind: 'proposal',
      attributes: evidenceTimes('proposal'),
      ...(anchorRef === identities['party.author'] && {
        subjectMatter: 'service',
      }),
      contextRef: '5b24463f-34c0-5091-ad93-85a003dff382',
      responsibleRoleRef: 'ba7b2212-79a0-59bb-a1a2-a92c2c2d880b',
    },
    {
      ...named('role.adaptation-offerer'),
      category: 'role',
      kind: 'party',
      contextRef: '5b24463f-34c0-5091-ad93-85a003dff382',
    },
    {
      ...named('party.producer'),
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      category: 'participant',
      kind: 'party',
    },
    {
      ...named('context.adaptation'),
      category: 'context',
      kind: 'contract',
      rootRefs: ['261518d9-9491-57f6-a3ca-768fea4efcc3'],
    },
    {
      ...named('contract.contract'),
      category: 'evidence',
      kind: 'contract',
      attributes: evidenceTimes('contract'),
      roleRefs: [signer, fulfiller],
      contextRef: '93604415-a0cd-5604-a482-ded24f02fd93',
    },
    {
      ...named('request.payment'),
      category: 'evidence',
      kind: 'fulfillment_request',
      attributes: evidenceTimes('fulfillment_request'),
      responsibleRoleRef: signer,
      contextRef: '93604415-a0cd-5604-a482-ded24f02fd93',
    },
    {
      ...named('confirmation.payment'),
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      attributes: evidenceTimes('fulfillment_confirmation'),
      responsibleRoleRef: fulfiller,
      contextRef: '93604415-a0cd-5604-a482-ded24f02fd93',
    },
  );
  for (const [i, id] of [signer, fulfiller].entries())
    document.entities.push({
      type: 'entity',
      category: 'role',
      kind: 'party',
      id,
      contextRef: identities['context.adaptation']!,
      key: `role.adaptation-${i}`,
      name: 'Adaptation Party',
      label: '改编业务方',
    });
  link(
    document,
    '7646390d-2331-5b17-a2b6-842d141a49ef',
    'ba7b2212-79a0-59bb-a1a2-a92c2c2d880b',
    1,
    'plays_role',
  );
  link(document, proposalRef, anchorRef, max);
  document.relationships.at(-1)!.targetCardinality = { min: 1, max: 1 };
  link(
    document,
    proposalRef,
    '261518d9-9491-57f6-a3ca-768fea4efcc3',
    max,
    'signs',
  );
  link(
    document,
    '186b3e07-8be8-5cea-ad93-f899c416d066',
    '261518d9-9491-57f6-a3ca-768fea4efcc3',
    1,
  );
  link(
    document,
    '462c8452-5d3d-53b2-a9a6-e4450c3c83f1',
    '186b3e07-8be8-5cea-ad93-f899c416d066',
    1,
  );
  return document;
}
