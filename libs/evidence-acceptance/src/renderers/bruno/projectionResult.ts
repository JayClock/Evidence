import { deliveryAssetPathSchema } from '../../deliveryAssetPath.js';
import {
  compactCanonicalJson,
  contractSourceSchema,
  equalJsonData,
  generateContractSchema,
  readContract,
} from '@evidence/schema';
import { z } from 'zod';
import {
  acceptanceObligationPrefix,
  acceptancePlanDigest,
  type AcceptanceTier,
  type AcceptanceObligation,
  type AcceptancePlan,
} from '@evidence/acceptance-compiler';
import {
  implementationOccurrenceKey,
  implementationNegativeSource,
  type ImplementationContext,
} from '@evidence/acceptance-compiler/implementation';
import {
  brunoCommonFiles,
  brunoToolBindingFile,
} from './brunoToolBindingSchema.js';
import { buildBrunoSlices, checkBrunoSliceReferences } from './brunoSlices.js';
import { brunoToolBindingSchema } from './packedBrunoBindings.js';
import { brunoInitialRequestRef } from './brunoProjection.js';
import {
  brunoFlowFolder,
  brunoRequestPath,
  brunoStages,
} from './brunoLayout.js';

/** Bruno assets and their existing occurrence-to-request and expression-coverage map. */
export const projectionResultSchema = z.strictObject({
  kind: z.literal('ProjectionResult'),
  source: contractSourceSchema,
  data: z.strictObject({
    format: z.literal('bruno'),
    binding: brunoToolBindingSchema,
    files: z.record(deliveryAssetPathSchema, z.string()),
    diagnostics: z.array(
      z.strictObject({ code: z.string().min(1), message: z.string().min(1) }),
    ),
  }),
});
export type ProjectionResult = z.infer<typeof projectionResultSchema>;

export function brunoObligationCoverage(
  obligations: readonly AcceptanceObligation[],
  flowId: string,
  occurrenceId: string,
  available: boolean,
) {
  const prefix = acceptanceObligationPrefix(flowId, occurrenceId);
  const suffix = ({ obligationId }: AcceptanceObligation) =>
    obligationId.slice(prefix.length);
  return {
    obligations: obligations.map(suffix).sort(),
    unsupported: obligations
      .filter(
        ({ requires }) =>
          !available ||
          requires.includes('response.poll') ||
          requires.includes('response.schema') ||
          requires.includes('response.location') ||
          requires.includes('response.identity'),
      )
      .map(suffix)
      .sort(),
  };
}

export function readProjectionResult(
  input: unknown,
  plan: AcceptancePlan,
  context?: ImplementationContext,
): ProjectionResult {
  const result = readContract(
    projectionResultSchema,
    input,
    'PROJECTION_RESULT_SHAPE',
  );
  const { binding, files } = result.data;
  if (
    binding.data.planDigest !== acceptancePlanDigest(plan) ||
    !equalJsonData(binding.source, result.source) ||
    !equalJsonData(plan.source, result.source)
  )
    throw new Error(
      'PROJECTION_RESULT_SOURCE: projection belongs to a different plan or source',
    );
  const names = new Set<string>();
  for (const file of Object.keys(files)) {
    const lower = file.toLowerCase();
    if (
      names.has(lower) ||
      file
        .split('/')
        .some(
          (segment) =>
            segment.endsWith('.') ||
            /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(segment),
        )
    )
      throw new Error(
        `PROJECTION_RESULT_PATH: invalid or conflicting asset ${file}`,
      );
    names.add(lower);
  }
  const required = new Set<string>(brunoCommonFiles);
  const obligations = Map.groupBy(
    plan.data.obligations,
    implementationOccurrenceKey,
  );
  if (binding.data.flows.length !== plan.data.flows.length)
    throw new Error('BRUNO_BINDING_OCCURRENCE: flow inventory differs');
  const tiers = new Map<AcceptanceTier, number>();
  for (const [
    flowIndex,
    { entry, flowId, steps, tier },
  ] of binding.data.flows.entries()) {
    const expected = plan.data.flows[flowIndex]!;
    const runnable = !expected.steps.some(
      ({ idempotencyMode, raceCount }) => idempotencyMode || raceCount,
    );
    if (
      flowId !== expected.id ||
      tier !== expected.tier ||
      steps.length !== expected.steps.length ||
      (entry.status === 'available') !== runnable
    )
      throw new Error(`BRUNO_BINDING_OCCURRENCE: ${flowId}`);
    const tierIndex = tiers.get(tier) ?? 0;
    const folder = brunoFlowFolder(tier, flowId, tierIndex);
    const paths: string[] = [];
    for (const [index, step] of steps.entries()) {
      const { occurrenceId, conditionalGet, provenance, route } =
        expected.steps[index]!;
      if (runnable) {
        if (conditionalGet)
          paths.push(
            brunoRequestPath(
              folder,
              paths.length,
              brunoInitialRequestRef(occurrenceId),
            ),
          );
        paths.push(brunoRequestPath(folder, paths.length, occurrenceId));
      }
      if (
        step.occurrenceId !== occurrenceId ||
        step.routeId !== route.id ||
        step.operationId !== route.operationId ||
        step.method !== route.method ||
        step.path !== route.path ||
        step.requestCount !== (runnable ? paths.length : undefined) ||
        !equalJsonData(
          step.negativeOf ?? null,
          provenance.purpose === 'negative'
            ? (implementationNegativeSource(expected) ?? null)
            : null,
        )
      )
        throw new Error(
          `BRUNO_BINDING_OCCURRENCE: ${flowId}/${step.occurrenceId}`,
        );
      const key = implementationOccurrenceKey({ flowId, occurrenceId });
      const coverage = brunoObligationCoverage(
        obligations.get(key) ?? [],
        flowId,
        occurrenceId,
        entry.status === 'available',
      );
      if (
        !equalJsonData(step.obligations, coverage.obligations) ||
        !equalJsonData(step.unsupported, coverage.unsupported)
      )
        throw new Error(`BRUNO_BINDING_OBLIGATION: ${flowId}/${occurrenceId}`);
    }
    if (entry.status !== 'available') continue;
    tiers.set(tier, tierIndex + 1);
    const configFiles = [
      ...brunoCommonFiles,
      `${brunoStages[tier].folder}/folder.bru`,
      `${folder}/folder.bru`,
    ];
    if (
      entry.folder !== folder ||
      !equalJsonData(entry.configFiles, configFiles) ||
      !equalJsonData(
        entry.requestFiles,
        paths.map((file) => file.slice(folder.length + 1)),
      )
    )
      throw new Error(`BRUNO_BINDING_OCCURRENCE: ${flowId}`);
    for (const file of configFiles) required.add(file);
    for (const file of paths) required.add(file);
  }
  for (const file of required)
    if (!Object.hasOwn(files, file) || !files[file]?.length)
      throw new Error(`BRUNO_BINDING_FILE: ${file}`);
  if (context) {
    if (
      !equalJsonData(
        binding.data.bySlice,
        buildBrunoSlices(plan, context, binding.data),
      )
    )
      throw new Error(
        'BRUNO_BINDING_SLICE: implementation slice inventory differs',
      );
  } else {
    checkBrunoSliceReferences(binding);
  }
  if (files[brunoToolBindingFile] !== `${compactCanonicalJson(binding)}\n`)
    throw new Error(`BRUNO_BINDING_FILE: ${brunoToolBindingFile}`);
  return result;
}

export const generateProjectionResultSchema = () =>
  generateContractSchema('projection-result', projectionResultSchema);
