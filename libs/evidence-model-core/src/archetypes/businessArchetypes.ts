import {
  archetypes,
  catalogVersion,
  clarificationRules,
  patterns,
} from './catalog.js';
import { compileSignal } from './signals.js';

const archetypeSignals = archetypes.map(compileSignal);
const patternSignals = patterns.map(compileSignal);
const clarificationSignals = clarificationRules.map(compileSignal);
const questionsById = new Map(
  patterns.map(({ patternId, questions }) => [patternId, questions]),
);

function rank<T extends { id: string; evidence: string[] }>(a: T, b: T) {
  return (
    b.evidence.length - a.evidence.length ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
}

function suggestions(text: string) {
  const questions = new Set<string>();
  const denied = new Set<string>();
  const candidates = [];
  for (const { entry, match } of patternSignals) {
    const signal = match(text);
    if (signal.denied) {
      denied.add(entry.patternId);
      if (signal.evidence.length) {
        questions.add(`材料对“${entry.title}”的说法不一致，哪些情形适用？`);
      }
    } else if (signal.evidence.length) {
      candidates.push({
        id: entry.patternId,
        entry,
        evidence: signal.evidence,
      });
    }
  }
  const selected = candidates.sort(rank).slice(0, 6);
  for (const { entry } of selected) {
    for (const id of entry.related) {
      if (denied.has(id) || candidates.some((item) => item.id === id)) continue;
      questionsById.get(id)?.forEach((question) => questions.add(question));
    }
  }
  for (const { entry, match } of clarificationSignals) {
    const signal = match(text);
    if (signal.evidence.length)
      questions.add(signal.denied ? entry.conflictQuestion : entry.question);
  }
  const ranked = [];
  for (const { entry, match } of archetypeSignals) {
    if (entry.excludeWhenDenied?.some((id) => denied.has(id))) continue;
    const { evidence, denied: excluded } = match(text);
    if (!evidence.length) continue;
    if (excluded) {
      questions.add(`“${entry.title}”适用于哪些业务环节？`);
      continue;
    }
    ranked.push({ id: entry.archetypeId, entry, evidence });
  }
  return {
    matches: ranked
      .sort(rank)
      .slice(0, 3)
      .map(({ entry, evidence }) => {
        const { archetypeId, example, title, spine, assumption, reason } =
          entry;
        return {
          archetypeId,
          example,
          title,
          spine,
          assumption,
          source: 'builtin' as const,
          evidence,
          reason,
        };
      }),
    patterns: selected.map(({ entry, evidence }) => {
      const { patternId, title, spine, roles, questions, reason } = entry;
      return {
        patternId,
        title,
        spine,
        roles: [...roles],
        questions: [...questions],
        source: 'builtin' as const,
        evidence,
        reason,
      };
    }),
    questions: [...questions],
  };
}

export function matchBusinessPatterns(summary: string) {
  const businessBrief = summary.trim();
  return {
    matchVersion: 2 as const,
    catalogVersion,
    businessBrief,
    ...suggestions(businessBrief),
  };
}

/** Array API retained for existing model-core consumers. */
export function matchBusinessArchetype(summary: string) {
  return matchBusinessPatterns(summary).matches;
}
