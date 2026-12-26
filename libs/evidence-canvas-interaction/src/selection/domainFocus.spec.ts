import { it, expect } from 'vitest';
import { createCatalogModel, catalogIds } from '@evidence/model-core/testing';
import { createDomainGraph } from '@evidence/model-core';
import {
  buildCanvasSemanticIndex,
  resolveCanvasIssueTarget,
} from './canvasSemanticIndex.js';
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
    resolveCanvasIssueTarget(buildCanvasSemanticIndex(graph), {
      targetNodeId: catalogIds.chapter,
    }),
  ).toEqual({ kind: 'node', id: catalogIds.chapter, attributeName: null });
  expect(
    businessCanvasGraph(graph).getEntity(catalogIds.publisher),
  ).toBeDefined();
});
