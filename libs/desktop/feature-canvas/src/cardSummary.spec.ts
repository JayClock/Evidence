import { describe, expect, it } from 'vitest';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { summarizeCards } from './cardSummary';

describe('business card summaries', () => {
  it('uses the declared role, key-data first and distinct explicit rules', () => {
    const document = createDesktopFixture();
    const request = document.entities.find(
      (entity) => entity.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!;
    request.attributes!.push(
      {
        name: 'note',
        label: '备注',
        meaning: '补充说明',
        required: false,
        valueType: 'string',
      },
      {
        name: 'amount',
        label: '金额',
        meaning: '请求金额',
        required: true,
        valueType: 'int',
        keyData: true,
        derivedByRuleRef: 'rule.amount',
      },
      {
        name: 'status',
        label: '状态',
        meaning: '请求状态',
        required: true,
        valueType: 'string',
      },
    );
    document.rules.push({
      type: 'rule',
      contextRef: document.rules[0]!.contextRef,
      description: '计算请求金额。',
      bindings: { request: { ref: request.id } },
      expression: '500',
      resultType: 'int',
      id: 'rule.amount',
      kind: 'derivation',
      label: '金额派生',
      target: { entityRef: request.id, attribute: 'amount' },
    });
    const summary = summarizeCards(document).get(request.id)!;
    expect(summary.responsibility).toBe('供应方');
    expect(summary.attributes.map(({ label }) => label)).toEqual([
      '开始时间',
      '截止时间',
      '金额',
      '备注',
      '状态',
    ]);
    expect(summary.totalAttributes).toBe(5);
    expect(summary.derivedCount).toBe(1);
    expect(summary.rules).toEqual([
      '交付完成（Delivery Completion）',
      '金额派生',
    ]);
    expect(
      summarizeCards(document).get('bab41fd4-d764-53a0-a8a0-5c0daca7879c')!
        .responsibility,
    ).toBeNull();
  });

  it('badges the party that signs a non-contract evidence', () => {
    const document = createDesktopFixture();
    const summaries = summarizeCards(document);

    expect(
      summaries.get('9f790b4d-f91f-59f1-afa0-5408679f49dd')!.partyBadge,
    ).toEqual({
      participants: [
        { id: '0ed8853d-b4f8-5770-ae29-f472dc7e7ef6', label: '供应方企业' },
      ],
      label: '供应方企业',
      total: 1,
    });
    // A contract states both sides by its roles; a badge would name only one.
    expect(
      summaries.get('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a')!.partyBadge,
    ).toBeNull();
    expect(
      summaries.get('bab41fd4-d764-53a0-a8a0-5c0daca7879c')!.partyBadge,
    ).toBeNull();
  });

  it('counts extra players instead of hiding them', () => {
    const document = createDesktopFixture();
    document.entities.push({
      type: 'entity',
      id: '4bc01c2e-8eb0-5d0d-a1ba-2cba03019aa0',
      key: 'participant.supplier-agent',
      contextRef: 'c972e527-0f1b-5bbd-a650-05566aeecf0b',
      category: 'participant',
      kind: 'party',
      name: 'Supplier Agent',
      label: '供应方代理',
    });
    document.relationships.push({
      type: 'relationship',
      id: 'relation.agent-plays-supplier',
      kind: 'plays_role',
      sourceRef: '4bc01c2e-8eb0-5d0d-a1ba-2cba03019aa0',
      targetRef: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
      label: '供应方代理扮演供应方',
    });

    const badge = summarizeCards(document).get(
      '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!.partyBadge!;

    expect(badge.label).toBe('供应方企业');
    expect(badge.total).toBe(2);
    expect(badge.participants.map(({ id }) => id)).toEqual([
      '0ed8853d-b4f8-5770-ae29-f472dc7e7ef6',
      '4bc01c2e-8eb0-5d0d-a1ba-2cba03019aa0',
    ]);
  });

  it('keeps an unresolved responsibility reference separate from its business label', () => {
    const document = createDesktopFixture();
    const request = document.entities.find(
      (entity) => entity.id === '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    )!;
    if (request.category === 'evidence')
      request.responsibleRoleRef = 'role.missing';
    expect(summarizeCards(document).get(request.id)).toMatchObject({
      responsibility: null,
      responsibilityRef: 'role.missing',
    });
    expect(
      summarizeCards(document).get('35f8cb1d-50ea-5a11-a3d0-20b967bfd12a')!
        .responsibility,
    ).toBeNull();
  });
});
