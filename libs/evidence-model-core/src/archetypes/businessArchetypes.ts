import { archetypes, catalogVersion, patterns } from './catalog.js';

// Longest phrase first so that overlapping aliases count once. Only English
// needs word boundaries: Chinese signals commonly adjoin other characters.
function compile<T extends { terms: string[] }>(entry: T) {
  const alternatives = [...entry.terms]
    .sort((a, b) => b.length - a.length)
    .map((term) => {
      const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return /^[a-z]/i.test(term) ? `\\b${literal}\\b` : literal;
    });
  return { entry, expression: new RegExp(alternatives.join('|'), 'gi') };
}

const archetypeSignals = archetypes.map(compile);
const patternSignals = patterns.map(compile);
const questionsById = new Map(
  patterns.map(({ patternId, questions }) => [patternId, questions]),
);
const deposit = compile({ terms: ['押金', 'deposit'] });
const negation =
  /(?:不(?:再|用|做|走|要|需(?:要)?|必|允许|接受|涉及|提供|采用|支持|进行|通过)?|无需|无须|没有|取消了|免去|禁止|拒绝|跳过|省略|免|非|无|\b(?:no|without|not|skip|never|don't|doesn't)(?:\s+(?:need|require|use|a|an|any|the|to))*)\s*$/i;
const deniedAfter =
  /^\s*(?:不需要|已取消|不适用|(?:is |are )?not (?:needed|required)\b)/i;

function signals(text: string, expression: RegExp) {
  const positive = new Map<string, string>();
  let denied = false;
  for (const hit of text.matchAll(expression)) {
    const phrase = hit[0];
    const start = hit.index;
    const end = start + phrase.length;
    if (
      negation.test(text.slice(Math.max(0, start - 48), start)) ||
      deniedAfter.test(text.slice(end, end + 24))
    ) {
      denied = true;
    } else if (!positive.has(phrase.toLowerCase())) {
      positive.set(phrase.toLowerCase(), phrase);
    }
  }
  return { evidence: [...positive.values()], denied };
}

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
  for (const { entry, expression } of patternSignals) {
    const signal = signals(text, expression);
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
  const depositSignal = signals(text, deposit.expression);
  if (depositSignal.evidence.length) {
    questions.add(
      depositSignal.denied
        ? '是否需要收取押金，分别适用于哪些情形？'
        : '押金由谁收取和保管，依据什么记录处理？',
    );
  }
  const ranked = [];
  for (const { entry, expression } of archetypeSignals) {
    const { evidence, denied: excluded } = signals(text, expression);
    if (!evidence.length) continue;
    // A whole spine can imply a step the brief explicitly rejects.
    if (
      denied.has('request-quote') &&
      entry.patternIds.includes('request-quote')
    )
      continue;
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
