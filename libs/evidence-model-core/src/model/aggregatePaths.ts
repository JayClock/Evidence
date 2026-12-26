import {
  domainHierarchy,
  rootedAggregateRefs,
  type DomainHierarchy,
} from '../queries/domainHierarchy.js';
import type { ContextEntityAST, DomainModelDocument } from '@evidence/schema';

export const aggregatePaths = (
  document: DomainModelDocument,
  context: ContextEntityAST,
) => rootedAggregatePaths(domainHierarchy(document, context));

/** Materialize full paths only for callers that use every ancestor. */
export function rootedAggregatePaths(hierarchy: DomainHierarchy) {
  const paths = new Map<string, string[]>();
  for (const [id, { parentRef }] of rootedAggregateRefs(hierarchy))
    paths.set(
      id,
      parentRef === undefined ? [id] : [...paths.get(parentRef)!, id],
    );
  return paths;
}
