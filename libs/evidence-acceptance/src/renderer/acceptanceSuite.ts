import { lstat, readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { parseResponsePath } from '@evidence-poc/evidence-api/delivery';
import type { SuiteProjection } from '../delivery/scenarioProjector.js';
import { canonical } from '../runner/suiteSelection.js';
import { renderBruno } from './brunoRenderer.js';

export const suiteManifest = 'evidence-acceptance.json';
const data = z.custom<Record<string, unknown>>(
  (value) =>
    value !== null && typeof value === 'object' && !Array.isArray(value),
  'Expected a JSON object',
);
const bindings = data.refine(
  (value): value is Record<string, string> =>
    Object.values(value).every((item) => typeof item === 'string'),
  'Expected string bindings',
);
const entryPath = z.string().regex(/^\/(?![/\\])[^\\?#]*$/);
const name = z.string().min(1);
const pollResult = z.object({
  name,
  afterStepRef: name,
  parameters: bindings,
  readerRoleRef: name,
});
const navigation = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('entry'), path: entryPath }),
  z.object({ kind: z.literal('follow-location'), fromStepRef: name }),
  z.object({
    kind: z.literal('follow-hal'),
    fromStepRef: name,
    rel: name,
    optional: z.literal(true).optional(),
    name: name.optional(),
  }),
  z.object({
    kind: z.literal('follow-template'),
    fromStepRef: name,
    key: name,
    optional: z.literal(true).optional(),
  }),
]);
const hypermediaRequirements = {
  requiredLinkRels: z.array(name),
  requiredTemplateKeys: z.array(name).optional(),
};
const suiteVersion = 11;
const manifest = z.object({
  version: z.literal(suiteVersion),
  projection: z.object({
    modelId: z.string().min(1),
    hypermediaFormat: z.enum(['hal', 'hal-forms']),
    flows: z
      .array(
        z.object({
          id: z.string().min(1),
          tags: z.array(z.string()).optional(),
          steps: z
            .array(
              z.object({
                ref: z.string().min(1),
                contextRef: name,

                navigation,
                dependencies: z.array(name),
                route: z.object({
                  method: z.enum(['GET', 'POST']),
                  path: entryPath,
                }),
                asOf: z.string().datetime({ offset: true }),
                actingRoleRef: z.string().min(1),
                status: z.number().int().min(100).max(599),
                requiresLocation: z.literal(true).optional(),
                ...hypermediaRequirements,
                asyncPoll: z
                  .object({
                    maxAttempts: z.number().int().positive().max(1000),
                    intervalMs: z.number().int().nonnegative().max(2147483647),
                    ...hypermediaRequirements,
                    results: z.array(pollResult),
                  })
                  .optional(),
                inputs: data,
                assertions: data,
                capabilityResults: z
                  .record(
                    z.discriminatedUnion('ok', [
                      z.object({ ok: z.literal(true), outputs: data }).strict(),
                      z
                        .object({
                          ok: z.literal(false),
                          errorCode: name,
                          message: z.string().optional(),
                        })
                        .strict(),
                    ]),
                  )
                  .optional(),
                responseSchema: data.optional(),
                parameters: bindings,
                captures: bindings,
              }),
            )
            .nonempty(),
        }),
      )
      .nonempty(),
  }),
});

function parseSuite(text: string): SuiteProjection {
  const { projection } = manifest.parse(JSON.parse(text));
  for (const { steps } of projection.flows) {
    const seen = new Set<string>();
    const captures = new Map<string, number>();
    const indexes = new Map(steps.map(({ ref }, index) => [ref, index]));
    for (const [index, step] of steps.entries()) {
      for (const capture of Object.keys(step.captures)) {
        if (captures.has(capture))
          throw new Error(`Duplicate capture in ${step.ref}: ${capture}`);
        captures.set(capture, index);
      }
    }
    const validBindings = (
      parameters: Record<string, string> | undefined,
      before: number,
    ) =>
      Object.values(parameters ?? {}).every(
        (capture) => (captures.get(capture) ?? Infinity) < before,
      );
    for (const [index, step] of steps.entries()) {
      const { navigation, asyncPoll } = step;
      const dependencies =
        navigation.kind === 'entry'
          ? step.dependencies
          : [...step.dependencies, navigation.fromStepRef];
      if (seen.has(step.ref) || dependencies.some((ref) => !seen.has(ref)))
        throw new Error(`Invalid step reference in ${step.ref}`);
      seen.add(step.ref);
      if (!validBindings(step.parameters, index))
        throw new Error(`Invalid capture binding in ${step.ref}`);
      if ((step.status === 202) !== Boolean(asyncPoll))
        throw new Error(`Invalid polling specification in ${step.ref}`);
      if (
        (navigation.kind === 'follow-template' &&
          (step.route.method !== 'POST' ||
            projection.hypermediaFormat !== 'hal-forms')) ||
        (navigation.kind === 'follow-hal' &&
          step.route.method === 'POST' &&
          projection.hypermediaFormat === 'hal-forms')
      )
        throw new Error(
          `Invalid navigation for ${projection.hypermediaFormat} in ${step.ref}`,
        );
      if (asyncPoll) {
        if (
          asyncPoll.results.some(({ afterStepRef, parameters }) => {
            const confirmation = indexes.get(afterStepRef);
            return (
              confirmation === undefined ||
              confirmation <= index ||
              !validBindings(parameters, confirmation + 1)
            );
          })
        )
          throw new Error(`Invalid confirmation reference in ${step.ref}`);
      }
      [
        ...Object.keys(step.assertions),
        ...Object.values(step.captures),
      ].forEach(parseResponsePath);
    }
  }
  return projection;
}

export function renderAcceptanceSuite(
  projection: SuiteProjection,
  { bruno = true }: { readonly bruno?: boolean } = {},
): Record<string, string> {
  const snapshot = {
    version: suiteVersion,
    projection: {
      modelId: projection.modelId,
      hypermediaFormat: projection.hypermediaFormat,
      flows: projection.flows.map((flow) => ({
        ...flow,
        steps: flow.steps.map(({ route: { method, path }, ...step }) => ({
          ...step,
          route: { method, path },
        })),
      })),
    },
  };
  // Round-trip the canonical representation so native bytes and the metadata
  // always agree, including the order of keys in rendered request bodies.
  const text = canonical(snapshot);
  const parsed = parseSuite(text);
  return {
    ...(bruno && renderBruno(parsed)),
    [suiteManifest]: `${JSON.stringify(JSON.parse(text), null, 2)}\n`,
  };
}

/** Load the executable manifest independently of any optional debugging files. */
export async function readAcceptanceSuite(
  directory: string,
): Promise<SuiteProjection> {
  try {
    if (!(await lstat(directory)).isDirectory())
      throw new Error('Expected a generated acceptance suite directory');
    const file = path.join(directory, suiteManifest);
    if (!(await lstat(file)).isFile())
      throw new Error(`Expected a regular ${suiteManifest} file`);
    return parseSuite(await readFile(file, 'utf8'));
  } catch (error) {
    throw new Error(
      `Invalid generated acceptance suite: ${directory}. Run evidence export --tests. ${error instanceof Error ? error.message : String(error)}`,
      { cause: error },
    );
  }
}
