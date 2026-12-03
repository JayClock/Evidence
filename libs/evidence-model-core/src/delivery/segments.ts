/**
 * Turning business keys into URL segments.
 *
 * A business key can be dotted (`request.payment`), and a URL segment cannot be. The
 * last dotted part is the business name the modeler already uses, so folding it
 * into a path keeps the address readable: `/procurements/{contractId}/payment`.
 */

/** Alias map id → segment, so two objects never answer to one path. */
export interface SegmentAllocator {
  segmentOf(id: string): string;
}

/** The last dotted part of a business key, lower-cased and safe inside a path. */
export const rawSegmentOf = (entityKey: string): string => {
  const last = entityKey.split('.').at(-1) ?? entityKey;
  const folded = last
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();

  return folded === '' ? 'resource' : folded;
};

/** English business nouns keep their model spelling, with only the final word pluralized. */
export const pluralSegmentOf = (entityKey: string): string => {
  const segment = rawSegmentOf(entityKey);
  const irregular: Record<string, string> = {
    person: 'people',
    child: 'children',
    analysis: 'analyses',
    status: 'statuses',
  };
  const words = segment.split('-');
  const word = words.pop()!;
  words.push(
    irregular[word] ??
      (/[^aeiou]y$/.test(word)
        ? word.slice(0, -1) + 'ies'
        : /(?:s|x|z|ch|sh)$/.test(word)
          ? word + 'es'
          : word + 's'),
  );
  return words.join('-');
};

/** Instance parameter names follow the business noun; contracts retain their common root key. */
export const itemParameterOf = (
  entityKey: string,
  style: 'contract' | 'resource' = 'resource',
): string => {
  if (style === 'contract') return 'contractId';
  return (rawSegmentOf(entityKey).split('-').at(-1) ?? 'item') + 'Id';
};

/** A deterministic suffix depends on the stable seed, never enumeration order or a counter. */
const stableSuffix = (seed: string): string => {
  let hash = 2166136261;
  for (const character of seed)
    hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
  return (hash >>> 0).toString(36);
};

interface SegmentCandidate {
  id: string;
  base: string;
  seed: string;
}

/** Allocate within one URI namespace. Index IDs are never used as naming seeds. */
export const createSegmentAllocator = (
  candidates: readonly SegmentCandidate[],
  reserved: readonly string[] = [],
): SegmentAllocator => {
  const groups = new Map<string, Map<string, string>>();
  for (const { id, base, seed } of candidates) {
    const group = groups.get(base) ?? new Map<string, string>();
    group.set(id, seed);
    groups.set(base, group);
  }
  const assignment = new Map<string, string>();
  for (const [base, group] of groups) {
    for (const [id, seed] of group)
      assignment.set(
        id,
        group.size === 1 && !reserved.includes(base)
          ? base
          : base + '-' + stableSuffix(seed),
      );
  }
  if (
    new Set([...assignment.values(), ...reserved]).size !==
    assignment.size + reserved.length
  )
    throw new Error('API segment allocation collision');
  return {
    segmentOf: (id) => {
      const segment = assignment.get(id);
      if (segment === undefined)
        throw new Error(`No API segment allocated for '${id}'.`);
      return segment;
    },
  };
};

export const createEntitySegmentAllocator = (
  refs: readonly string[],
  keyOf: (ref: string) => string,
  segmentFor: (key: string, ref: string) => string = rawSegmentOf,
  reserved?: readonly string[],
): SegmentAllocator =>
  createSegmentAllocator(
    refs.map((id) => {
      const key = keyOf(id);
      return { id, base: segmentFor(key, id), seed: key };
    }),
    reserved,
  );

/**
 * The one service a Context becomes.
 *
 * A Context is already a boundary with its own knowledge and its own rate of
 * change, so the service id is derived from it rather than assigned by hand: two
 * runs of the projector name the same services.
 */
export const serviceIdOf = (contextKey: string): string =>
  `service.${contextKey.replace(/^context\./, '')}`;

/** `signContractProductProcurement` — an operation id OpenAPI can key on. */
export const operationIdFor = (verb: string, businessName: string): string => {
  const words =
    `${verb} ${businessName.replaceAll('.', ' ').replaceAll('-', ' ')}`
      .split(/\s+/)
      .filter((word) => word !== '');

  return words
    .map((word, index) =>
      index === 0
        ? word.toLowerCase()
        : `${word.charAt(0).toUpperCase()}${word.slice(1)}`,
    )
    .join('');
};
