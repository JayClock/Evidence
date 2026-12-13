import {
  createEmptyDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  fixtureEntity,
  fixtureRelationship,
  fixtureRule,
  timestamp,
} from '@evidence/model-core/testing';

/** Compact two-context model used by renderer tests. */
export const createDesktopFixture = (): DomainModelDocument => ({
  ...createEmptyDomainModel({
    id: 'desktop-fixture',
    name: '桌面端夹具（Desktop Fixture）',
    entryContextRefs: ['e0d0675e-06b3-5915-af89-0107287723fe'],
  }),
  entities: [
    fixtureEntity({
      id: 'e0d0675e-06b3-5915-af89-0107287723fe',
      key: 'context.procurement',
      category: 'context',
      kind: 'contract',
      name: 'Procurement',
      label: '商品采购',
      rootRefs: ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a'],
    }),
    fixtureEntity({
      id: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      key: 'context.catalog',
      category: 'context',
      kind: 'domain',
      name: 'Catalog',
      label: '商品目录',
      rootRefs: ['5afa0590-beb3-53e9-a423-4578e2f61936'],
    }),
    fixtureEntity({
      id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      key: 'role.buyer',
      category: 'role',
      kind: 'party',
      name: 'Buyer',
      label: '采购方',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    }),
    fixtureEntity({
      id: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      key: 'role.supplier',
      category: 'role',
      kind: 'party',
      name: 'Supplier',
      label: '供应方',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    }),
    fixtureEntity({
      id: '5afa0590-beb3-53e9-a423-4578e2f61936',
      key: 'thing.inventory',
      category: 'participant',
      kind: 'thing',
      name: 'Inventory',
      label: '库存',
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    }),
    fixtureEntity({
      id: 'bab41fd4-d764-53a0-a8a0-5c0daca7879c',
      key: 'participant.buyer',
      category: 'participant',
      kind: 'party',
      name: 'Buyer Org',
      label: '采购方企业',
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    }),
    fixtureEntity({
      id: '0ed8853d-b4f8-5770-ae29-f472dc7e7ef6',
      key: 'participant.supplier',
      category: 'participant',
      kind: 'party',
      name: 'Supplier Org',
      label: '供应方企业',
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
    }),
    fixtureEntity({
      id: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      key: 'evidence.contract',
      category: 'evidence',
      kind: 'contract',
      name: 'Procurement Contract',
      label: '采购协议',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      roleRefs: [
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      ],
      attributes: [timestamp('occurrence', 'signed_at', '签署时间')],
    }),
    fixtureEntity({
      id: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      key: 'evidence.request',
      category: 'evidence',
      kind: 'fulfillment_request',
      name: 'Delivery Request',
      label: '交付请求',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      responsibleRoleRef: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      attributes: [
        timestamp('start', 'started_at', '开始时间'),
        timestamp('deadline', 'expired_at', '截止时间'),
      ],
    }),
    fixtureEntity({
      id: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
      key: 'evidence.confirmation',
      category: 'evidence',
      kind: 'fulfillment_confirmation',
      name: 'Delivery Confirmation',
      label: '交付确认',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      responsibleRoleRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      attributes: [timestamp('occurrence', 'confirmed_at', '确认时间')],
    }),
  ],
  relationships: [
    fixtureRelationship({
      id: 'relation.buyer-plays-role',
      kind: 'plays_role',
      sourceRef: 'bab41fd4-d764-53a0-a8a0-5c0daca7879c',
      targetRef: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      label: '采购方企业扮演采购方',
    }),
    fixtureRelationship({
      id: 'relation.supplier-plays-role',
      kind: 'plays_role',
      sourceRef: '0ed8853d-b4f8-5770-ae29-f472dc7e7ef6',
      targetRef: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      label: '供应方企业扮演供应方',
    }),
    fixtureRelationship({
      id: 'relation.confirmation-references-request',
      kind: 'references',
      sourceRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
      targetRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      label: '交付确认回应交付请求',
    }),
    fixtureRelationship({
      id: 'relation.delivery-references-contract',
      kind: 'references',
      sourceRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      targetRef: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a',
      label: '交付请求依据采购合同',
    }),
  ],
  rules: [
    fixtureRule({
      id: 'rule.delivery-completion',
      kind: 'completion',
      trigger: {
        event: 'on_emit',
        subjectRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
        requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      },
      label: '交付完成（Delivery Completion）',
      description: '交付确认到达即视为交付请求完成。',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      bindings: {
        request: { ref: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
        confirmation: { ref: '6f95bdde-3c9e-530c-a110-0eb3b699638a' },
      },
      expression: 'confirmation.confirmed_at <= request.expired_at',
      resultType: 'bool',
    }),
  ],
});

/** Two direct confirmations from one carrier contract for warning navigation. */
export const createDesktopArchitectureFixture = (): DomainModelDocument => {
  const document = createDesktopFixture();
  const context = '8f48cdbe-082f-5872-ac0e-24f9de7b0acc';
  const contract = 'ec63d357-381a-43a7-aa9d-c8b0a0f9df0b';
  const request = '0351bd0c-0799-4d10-8e71-12eae084fea0';
  const carrier = '40a2c7af-69a0-43ef-ac4a-c2da365cf688';
  const sender = 'e3210f4a-ff37-488d-8ec5-06058d835f79';
  document.entities.push(
    fixtureEntity({
      category: 'context',
      kind: 'contract',
      id: context,
      key: 'context.carrier',
      name: 'Carrier',
      label: '承运合同',
      rootRefs: [contract],
    }),
    fixtureEntity({
      category: 'role',
      kind: 'party',
      id: carrier,
      contextRef: context,
      key: 'role.carrier',
      name: 'Carrier',
      label: '承运方',
    }),
    fixtureEntity({
      category: 'role',
      kind: 'party',
      id: sender,
      contextRef: context,
      key: 'role.sender',
      name: 'Sender',
      label: '托运方',
    }),
    fixtureEntity({
      category: 'evidence',
      kind: 'contract',
      id: contract,
      contextRef: context,
      key: 'contract.carriage',
      name: 'Carriage Contract',
      label: '承运合同',
      roleRefs: [carrier, sender],
      attributes: [timestamp('occurrence', 'signed_at', '签约时间')],
    }),
    fixtureEntity({
      category: 'evidence',
      kind: 'fulfillment_request',
      id: request,
      contextRef: context,
      key: 'request.carriage',
      name: 'Carriage Request',
      label: '承运申请',
      responsibleRoleRef: sender,
      attributes: [
        timestamp('start', 'started_at', '发起时间'),
        timestamp('deadline', 'expired_at', '截止时间'),
      ],
    }),
  );
  document.relationships.push(
    fixtureRelationship({
      kind: 'references',
      id: 'relation.carrier-contract',
      label: '承运依据合同',
      sourceRef: request,
      targetRef: contract,
    }),
  );
  for (const index of [1, 2]) {
    const id = [
      'f2aede9a-d862-5e96-a6a3-edb30b42433c',
      '2351bd27-7519-5fc5-a12c-0407bc2b51ca',
    ][index - 1]!;
    document.entities.push(
      fixtureEntity({
        category: 'evidence',
        kind: 'fulfillment_confirmation',
        id,
        key: `evidence.carrier-receipt-${index}`,
        name: `Carrier Receipt ${index}`,
        label: `承运回执 ${index}`,
        contextRef: context,
        responsibleRoleRef: carrier,
        attributes: [timestamp('occurrence', 'confirmed_at', '确认时间')],
      }),
    );
    document.relationships.push(
      fixtureRelationship({
        kind: 'references',
        id: `relation.carriage-pair-${index}`,
        label: '承运回执回应请求',
        sourceRef: id,
        targetRef: request,
      }),
      fixtureRelationship({
        kind: 'references',
        id: `relation.carrier-${index}`,
        label: `引用承运回执 ${index}`,
        sourceRef: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
        targetRef: id,
      }),
    );
  }
  return document;
};
