import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { computeFulfillmentLayout } from '@evidence/canvas-interaction';
import { createDomainGraph } from '@evidence/model-core';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { CATEGORY_TOKENS } from '../../colors';
import { summarizeCards } from '../../cardSummary';
import { TestLeafNode } from '../testSupport';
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
  const layout = computeFulfillmentLayout(createDomainGraph(doc), 'simplified');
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
