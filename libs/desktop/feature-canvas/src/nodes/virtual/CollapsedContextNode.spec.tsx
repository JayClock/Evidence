import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  computeFulfillmentLayout,
  type FlowNodeOverlay,
} from '@evidence/canvas-interaction';
import { createDomainGraph } from '@evidence/model-core';
import { createEmptyDomainModel, type RoleEntityAST } from '@evidence/schema';
import { summarizeCards } from '../../cardSummary';
import { TestLeafNode } from '../testSupport';

it('renders an opaque placeholder id as an expandable Flow target, never an inspectable entity', () => {
  const entity: RoleEntityAST = {
    type: 'entity',
    id: 'opaque-id',
    category: 'role',
    kind: 'context',
    contextRef: 'missing-host',
    key: 'bank',
    name: 'Escrow Agreement',
    label: '托管合同',
  };
  const doc = createEmptyDomainModel();
  doc.entities.push(entity);
  const placeholders = new Map([
    [entity.id, [{ contextId: 'bank', label: entity.label, requestCount: 2 }]],
  ]);
  const layout = computeFulfillmentLayout(createDomainGraph(doc), {
    collapsedPlaceholderIds: new Set([entity.id]),
    placeholders,
  });
  const node = layout.nodeById.get(entity.id)!;
  const summary = summarizeCards(doc).get(entity.id)!;
  const onSelectFlowStep = vi.fn(),
    onSelectNode = vi.fn(),
    onInspect = vi.fn(),
    onFoldContext = vi.fn();
  const interaction = {
    placeholders,
    onSelectFlowStep,
    onSelectNode,
    onInspect,
    onFoldContext,
  };
  const { rerender } = render(
    <TestLeafNode
      node={node}
      summary={summary}
      viewMode="standard"
      interaction={interaction}
    />,
  );
  const card = screen.getByRole('group', { name: /托管合同/ });
  expect(card).toHaveAttribute('data-node-type', 'virtual.collapsed_context');
  expect(card).not.toHaveTextContent(entity.name);
  expect(card).toHaveStyle({ width: '220px', height: '104px' });
  expect(card.querySelector('[data-node-telemetry], [data-pill]')).toBeNull();
  expect(within(card).getByText('<Context>')).toBeVisible();
  fireEvent.contextMenu(card);
  fireEvent.doubleClick(card);
  expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  expect(onInspect).not.toHaveBeenCalled();
  const expand = screen.getByRole('button', { name: /展开上下文：托管合同/ });
  expect(expand).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(expand);
  expect(onFoldContext).toHaveBeenCalledExactlyOnceWith('bank', false);

  const flowOverlay: FlowNodeOverlay = {
    nodeId: entity.id,
    sequences: [2],
    fallbackSequences: [],
    role: 'primary',
    isStart: false,
    isEnd: false,
    isForkPoint: false,
    participantRole: 'recipient',
  };
  rerender(
    <TestLeafNode
      node={node}
      summary={summary}
      viewMode="standard"
      flowOverlay={flowOverlay}
      interaction={{ ...interaction, flowActive: true }}
    />,
  );
  const activeCard = screen.getByRole('button', { name: /^托管合同/ });
  expect(within(activeCard).getByText('接收方')).toBeVisible();
  fireEvent.click(activeCard);
  expect(onSelectFlowStep).toHaveBeenCalledExactlyOnceWith(2);
  expect(onSelectNode).not.toHaveBeenCalled();
  expect(onInspect).not.toHaveBeenCalled();
});
