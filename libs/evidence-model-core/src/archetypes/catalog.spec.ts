import { expect, it } from 'vitest';
import { z } from 'zod';
import {
  archetypes,
  catalogVersion,
  clarificationRules,
  patterns,
} from './catalog.js';

// The catalog is compiled code. Validate once in CI, never on a user's query.
const text = z.string().trim().min(1);
const id = z.string().regex(/^[a-z]+(?:-[a-z]+)*$/);
const entry = {
  title: text,
  terms: z.array(text).min(1),
  spine: text,
  reason: text,
};
const schema = z
  .strictObject({
    catalogVersion: z.int().positive(),
    clarificationRules: z.array(
      z.strictObject({
        terms: z.array(text).min(1),
        question: text,
        conflictQuestion: text,
      }),
    ),
    patterns: z
      .array(
        z.strictObject({
          ...entry,
          patternId: id,
          category: z.enum([
            'formation',
            'fulfillment',
            'accounting',
            'evidence',
          ]),
          roles: z.array(text).min(1),
          questions: z.array(text).min(1),
          related: z.array(id),
          // A pattern is always a leaf, even if it links to other questions.
          patternIds: z.never().optional(),
        }),
      )
      .min(1),
    archetypes: z
      .array(
        z.strictObject({
          ...entry,
          archetypeId: id,
          example: text,
          assumption: text,
          patternIds: z.array(id),
          excludeWhenDenied: z.array(id).min(1).optional(),
        }),
      )
      .min(1),
  })
  .superRefine((catalog, context) => {
    const ids = new Set<string>();
    const examples = new Set<string>();
    function unique(seen: Set<string>, key: string, path: (string | number)[]) {
      if (seen.has(key))
        context.addIssue({ code: 'custom', path, message: `Duplicate ${key}` });
      seen.add(key);
    }
    const leaves = new Set(catalog.patterns.map(({ patternId }) => patternId));
    function references(keys: string[], path: (string | number)[]) {
      const seen = new Set<string>();
      keys.forEach((key, index) => {
        unique(seen, key, [...path, index]);
        if (!leaves.has(key))
          context.addIssue({
            code: 'custom',
            path: [...path, index],
            message: `Expected a leaf pattern, got ${key}`,
          });
      });
    }
    catalog.patterns.forEach(({ patternId, related }, index) => {
      unique(ids, patternId, ['patterns', index, 'patternId']);
      references(related, ['patterns', index, 'related']);
    });
    catalog.archetypes.forEach(
      ({ archetypeId, example, patternIds, excludeWhenDenied }, index) => {
        unique(ids, archetypeId, ['archetypes', index, 'archetypeId']);
        unique(examples, example, ['archetypes', index, 'example']);
        references(patternIds, ['archetypes', index, 'patternIds']);
        const seen = new Set<string>();
        excludeWhenDenied?.forEach((key, i) => {
          const path = ['archetypes', index, 'excludeWhenDenied', i];
          unique(seen, key, path);
          if (!patternIds.includes(key))
            context.addIssue({
              code: 'custom',
              path,
              message: `Unrelated pattern ${key}`,
            });
        });
      },
    );
  });

const catalog = { catalogVersion, archetypes, patterns, clarificationRules };

it('accepts only one level of composition, with independent one-hop question links', () => {
  schema.parse(catalog);
  const linked = structuredClone(catalog);
  const [left, right] = linked.patterns;
  left.related = [right.patternId];
  right.related = [left.patternId];
  schema.parse(linked);
});

it.each<[string, (draft: typeof catalog) => void]>([
  [
    'catalogVersion',
    (draft) => {
      draft.catalogVersion = 0;
    },
  ],
  [
    'patterns.1.patternId',
    ({ patterns }) => {
      patterns[1].patternId = patterns[0].patternId;
    },
  ],
  [
    'archetypes.1.archetypeId',
    ({ archetypes }) => {
      archetypes[1].archetypeId = archetypes[0].archetypeId;
    },
  ],
  [
    'patterns.0.spine',
    ({ patterns }) => {
      patterns[0].spine = ' ';
    },
  ],
  [
    'patterns.0.related.0',
    ({ patterns }) => {
      patterns[0].related = ['unknown'];
    },
  ],
  [
    'archetypes.0.patternIds.0',
    ({ archetypes }) => {
      archetypes[0].patternIds = [archetypes[0].archetypeId];
    },
  ],
  [
    'archetypes.0.excludeWhenDenied.0',
    ({ archetypes }) => {
      archetypes[0].excludeWhenDenied = ['async-fulfillment'];
    },
  ],
  [
    'clarificationRules.0.conflictQuestion',
    ({ clarificationRules }) => {
      clarificationRules[0].conflictQuestion = '';
    },
  ],
  [
    'patterns.0.patternIds',
    ({ patterns }) => {
      Object.assign(patterns[0], { patternIds: [patterns[0].patternId] });
    },
  ],
])('locates invalid metadata at %s', (path, mutate) => {
  const draft = structuredClone(catalog);
  mutate(draft);
  const result = schema.safeParse(draft);
  expect(result.error?.issues.map((issue) => issue.path.join('.'))).toContain(
    path,
  );
});
