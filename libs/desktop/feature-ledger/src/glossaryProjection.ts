import {
  type GlossaryProjection,
  type GlossaryRouteIndex,
  type GlossaryStoryIndex,
  type GlossaryTerm,
} from '@evidence/model-core';

export function searchGlossary(
  projection: GlossaryProjection,
  query: string,
  stories?: GlossaryStoryIndex,
  routes?: GlossaryRouteIndex,
): readonly GlossaryTerm[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return projection.terms;
  const exact: GlossaryTerm[] = [];
  const related: GlossaryTerm[] = [];
  for (const [key, term] of projection.byKey) {
    const hostId = term.kind === 'rule' ? undefined : term.entity.id;
    if (term.exactTerms.includes(needle)) exact.push(term);
    else if (
      term.searchTerms.some((candidate) => candidate.includes(needle)) ||
      (term.kind === 'object' &&
        term.relationshipTerms.some((candidate) =>
          candidate.includes(needle),
        )) ||
      stories?.searchTerms
        .get(key)
        ?.some((candidate) => candidate.includes(needle)) ||
      (hostId &&
        routes
          ?.get(hostId)
          ?.some(({ searchTerm }) => searchTerm.includes(needle)))
    )
      related.push(term);
  }
  return [...exact, ...related];
}
