import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { createDesktopFixture } from '@evidence/desktop-testing';
import { createDomainGraph } from '@evidence/model-core';
import { CanvasSelectionActions } from './CanvasSelectionActions';

const graph = createDomainGraph(createDesktopFixture());
const boundary = graph.document.entities.find(
  ({ category }) => category === 'context',
)!;
const evidence = graph.document.entities.find(
  ({ category }) => category === 'evidence',
)!;

it.each([false, true])(
  'opens a selected boundary definition (engineering lens: %s)',
  (engineeringLens) => {
    const onViewConcept = vi.fn();
    render(
      <CanvasSelectionActions
        graph={graph}
        engineeringLens={engineeringLens}
        selection={{
          kind: 'entities',
          primaryId: boundary.id,
          nodeIds: [boundary.id],
          attributeName: null,
        }}
        onViewConcept={onViewConcept}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '查看概念词典' }));

    expect(onViewConcept).toHaveBeenCalledExactlyOnceWith(boundary.id);
  },
);

it('opens the index for multiple selected objects without targeting the primary object', () => {
  const onViewConcept = vi.fn();
  render(
    <CanvasSelectionActions
      graph={graph}
      engineeringLens
      selection={{
        kind: 'entities',
        primaryId: evidence.id,
        nodeIds: [boundary.id, evidence.id],
        attributeName: null,
      }}
      onViewConcept={onViewConcept}
    />,
  );

  fireEvent.click(screen.getByRole('button', { name: '查看概念词典' }));

  expect(onViewConcept).toHaveBeenCalledExactlyOnceWith(undefined);
});
