import { it, expect } from 'vitest';
import { createCatalogModel, catalogIds } from '@evidence/model-core/testing';
import { createDomainGraph } from '@evidence/model-core';
import { businessCanvasGraph, domainContextOf } from './domainFocus.js';
it('keeps internal children out of the global canvas and resolves their full domain on demand', () => {
  const model = createCatalogModel();
  const graph = createDomainGraph(model);
  expect(
    businessCanvasGraph(graph).getEntity(catalogIds.chapter),
  ).toBeUndefined();
  expect(domainContextOf(graph, catalogIds.chapter)?.id).toBe(
    catalogIds.context,
  );
  expect(
    businessCanvasGraph(graph).getEntity(catalogIds.publisher),
  ).toBeDefined();
});
