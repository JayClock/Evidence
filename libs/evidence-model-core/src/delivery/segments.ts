import type { EvidenceEntityAST } from '@evidence-poc/evidence-schema';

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

/** Instance parameter names follow the singular noun of the allocated resource. */
export const itemParameterOf = (
  entityKey: string,
  style: 'contract' | 'evidence' | 'domain',
): string => {
  if (style === 'contract') return 'contractId';
  const noun = rawSegmentOf(entityKey);
  return (
    (style === 'evidence' ? operationIdFor('', noun) : noun.split('-').at(-1)) +
    'Id'
  );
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

const evidenceQualifiers: Record<EvidenceEntityAST['kind'], string> = {
  rfp: 'rfp',
  proposal: 'proposal',
  contract: 'contract',
  fulfillment_request: 'request',
  fulfillment_confirmation: 'confirmation',
  other_evidence: 'evidence',
};

/** Qualify colliding evidence names before applying deterministic disambiguation. */
export function allocateResourceRoots(
  roots: readonly {
    id: string;
    key: string;
    evidenceKind?: EvidenceEntityAST['kind'];
  }[],
) {
  const counts = new Map<string, number>();
  for (const { key } of roots) {
    const plural = pluralSegmentOf(key);
    counts.set(plural, (counts.get(plural) ?? 0) + 1);
  }
  const nouns = new Map(
    roots.map(({ id, key, evidenceKind }) => [
      id,
      evidenceKind !== undefined && counts.get(pluralSegmentOf(key))! > 1
        ? `${rawSegmentOf(key)}-${evidenceQualifiers[evidenceKind]}`
        : rawSegmentOf(key),
    ]),
  );
  const segments = createSegmentAllocator(
    roots.map(({ id, key }) => ({
      id,
      base: pluralSegmentOf(nouns.get(id)!),
      seed: key,
    })),
  );
  return { segments, nounOf: (id: string) => nouns.get(id)! };
}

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
