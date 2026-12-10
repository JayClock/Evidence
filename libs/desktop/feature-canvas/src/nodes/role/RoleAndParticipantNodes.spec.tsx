import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { computeFulfillmentLayout } from '@evidence/canvas-interaction';
import { createDomainGraph } from '@evidence/model-core';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { createEmptyDomainModel, type EntityAST } from '@evidence/schema';
import { CATEGORY_TOKENS } from '../../colors';
import { summarizeCards } from '../../cardSummary';
import { TestLeafNode } from '../testSupport';
it.each([
  ['role', 'third_party', 'Role'],
  ['participant', 'thing', 'Thing'],
] as const)(
  'uses the %s %s annotation and identity only in standard mode',
  (category, kind, diagramType) => {
    const doc = createEmptyDomainModel();
    const entity = {
      type: 'entity',
      id: 'test-leaf',
      key: 'test',
      name: 'Test Leaf',
      label: '测试对象',
      contextRef: 'missing',
      ...(category === 'role'
        ? { category, kind: 'third_party' }
        : { category, kind: 'thing' }),
    } satisfies EntityAST;
    doc.entities.push(entity);
    const graph = createDomainGraph(doc);
    const summary = summarizeCards(doc).get(entity.id)!;
    const node = computeFulfillmentLayout(graph).nodeById.get(entity.id)!;
    const { rerender } = render(
      <TestLeafNode node={node} viewMode="standard" summary={summary} />,
    );
    const card = screen.getByRole('button');
    expect(card).toHaveAttribute('data-node-type', `${category}.${kind}`);
    expect(card).not.toHaveAttribute('data-pill');
    expect(card).toHaveTextContent(`<${diagramType}>`);
    expect(card).toHaveTextContent(`${entity.name} · 0 字段`);
    expect(card).toHaveAttribute('title', entity.id);
    expect(card).toHaveStyle({
      width: '180px',
      height: '64px',
      borderRadius: '10px',
    });
    rerender(
      <TestLeafNode node={node} viewMode="simplified" summary={summary} />,
    );
    expect(card).toHaveStyle({
      width: '180px',
      height: '64px',
      borderRadius: '32px',
    });
    expect(card).toHaveAttribute('data-pill', 'true');
    expect(card).not.toHaveTextContent(`<${diagramType}>`);
    expect(card).not.toHaveTextContent(entity.name);
  },
);

it('distinguishes compact pills from an evidence socket and omits badges on the agreement and socket', () => {
  const doc = createDesktopFixture();
  doc.entities.push({
    type: 'entity',
    category: 'role',
    kind: 'evidence',
    id: 'e4e42632-5491-5201-aaff-61901468ecc3',
    key: 'socket',
    name: 'Voucher',
    label: '凭单',
    contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
  });
  const layout = computeFulfillmentLayout(createDomainGraph(doc));
  const summaries = summarizeCards(doc);
  const props = {
    selected: false,
    dimmed: false,
    highlighted: false,
    viewMode: 'simplified' as const,
    onSelect: vi.fn(),
  };
  const { container, rerender } = render(null);
  for (const [id, pill] of [
    ['bab41fd4-d764-53a0-a8a0-5c0daca7879c', true],
    ['d3b950a6-2c37-5e79-ab67-bf0d3bcf8f05', true],
    ['e4e42632-5491-5201-aaff-61901468ecc3', false],
    ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a', false],
  ] as const) {
    const node = layout.nodeById.get(id)!;
    const token = CATEGORY_TOKENS[node.entity.category];
    rerender(
      <TestLeafNode {...props} node={node} summary={summaries.get(id)!} />,
    );
    expect(screen.getByRole('button')).toHaveStyle({
      backgroundColor: token.businessFill,
      borderLeftColor: token.borderMuted,
    });
    expect(container.querySelector('[data-pill]') !== null).toBe(pill);
    expect(container.querySelector('[data-responsible-role]')).toBeNull();
    if (node.nodeType === 'role.evidence') {
      expect(screen.getByRole('button')).toHaveStyle({ borderRadius: '2px' });
      expect(screen.queryByText('能力插槽')).toBeNull();
    }
  }
});
