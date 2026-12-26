import { businessCatalog, businessPresets } from '@evidence/model-core';
import type { ProjectTemplateMeta } from '@evidence/desktop-contracts/projects';

// This is the only editorial choice. Unfeatured archetypes remain discoverable.
const featured = [
  'goods-procurement',
  'content-subscription',
  'insurance-settlement',
];
const priority = new Map(featured.map((id, index) => [id, index]));
const ordered = businessCatalog.archetypes.toSorted(
  (a, b) =>
    (priority.get(a.archetypeId) ?? featured.length) -
    (priority.get(b.archetypeId) ?? featured.length),
);

export interface StarterCatalog {
  cards: readonly ((typeof businessCatalog.archetypes)[number] & {
    featured: boolean;
    template?: ProjectTemplateMeta;
    brief: string;
  })[];
  suggested?: ProjectTemplateMeta;
  standalone: readonly ProjectTemplateMeta[];
}

export function businessStarters(
  templates: readonly ProjectTemplateMeta[],
): StarterCatalog {
  const byArchetype = new Map(
    templates.map((template) => [template.archetypeId, template]),
  );
  const cards = ordered.map((entry) => ({
    ...entry,
    featured: priority.has(entry.archetypeId),
    template: byArchetype.get(entry.archetypeId),
    brief:
      businessPresets.find(
        ({ archetypeId }) => archetypeId === entry.archetypeId,
      )?.content ??
      `${entry.title}。业务主线为${entry.spine}。\n待确认：${entry.assumption}？`,
  }));
  return {
    cards,
    suggested: cards.find(({ template }) => template)?.template ?? templates[0],
    standalone: templates.filter(({ archetypeId }) => !archetypeId),
  };
}

export function patternStarters(ids: readonly string[]) {
  const patterns = businessCatalog.patterns.filter(({ patternId }) =>
    ids.includes(patternId),
  );
  return {
    brief: patterns
      .map(({ title, spine }) => `${title}：${spine}。`)
      .join('\n'),
    examples: businessPresets.filter(({ patternIds }) =>
      ids.every((id) => patternIds.includes(id)),
    ),
  };
}
