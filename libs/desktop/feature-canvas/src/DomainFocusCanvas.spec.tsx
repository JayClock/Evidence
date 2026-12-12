import { fireEvent, render, screen } from '@testing-library/react';
import { it, expect, vi } from 'vitest';
import { createDomainGraph } from '@evidence/model-core';
import { catalogIds, createCatalogModel } from '@evidence/model-core/testing';
import { DomainFocusCanvas } from './DomainFocusCanvas';

it('reveals the child, owner and rules, and updates operation badges when selection changes', () => {
  const props = {
    graph: createDomainGraph(createCatalogModel()),
    contextRef: catalogIds.context,
    onExit: vi.fn(),
    onSelect: vi.fn(),
    onDelivery: vi.fn(),
    engineering: false,
    onToggleLens: vi.fn(),
  };
  const route = {
    id: 'create',
    entityRef: catalogIds.chapter,
    method: 'POST' as const,
    selected: false,
    locked: false,
  };
  const view = render(<DomainFocusCanvas {...props} routes={[route]} />);
  expect(screen.getByText('至少一章')).toBeVisible();
  expect(screen.queryByText('POST')).toBeNull();
  fireEvent.click(
    screen.getByRole('button', { name: /thing.chapter.*所属方/ }),
  );
  expect(props.onSelect).toHaveBeenCalledWith(catalogIds.chapter);
  view.rerender(
    <DomainFocusCanvas {...props} routes={[{ ...route, selected: true }]} />,
  );
  expect(screen.getByText('POST')).toBeVisible();
  fireEvent.click(screen.getByText('全局画布'));
  expect(props.onExit).toHaveBeenCalledOnce();
});
