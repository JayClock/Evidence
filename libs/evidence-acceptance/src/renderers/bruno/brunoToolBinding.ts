import type { DeliveryBundle } from '@evidence/api';
import {
  acceptanceObligationPrefix,
  acceptancePlanDigest,
  acceptanceTiers,
  consumeAcceptancePlan,
  implementationOccurrenceKey,
  readVersionedContract,
  type AcceptancePlan,
  type AcceptancePlanSource,
  type AcceptanceTier,
} from '@evidence/acceptance-compiler';
import { equalJsonData } from '@evidence/schema';
import { validatePlanOpenApi } from '../../suite/planOpenApi.js';
import { brunoProjectionOf } from './brunoProjection.js';
import {
  brunoEnvironment,
  brunoStages,
  layoutBrunoFlows,
  renderBruno,
} from './brunoRenderer.js';
import { brunoCommand, indexPaths } from './contractIndexProtocol.js';

import {
  brunoToolBindingSchema,
  type BrunoToolBinding,
  type PackedBrunoFlow,
} from './packedBrunoBindings.js';

export interface BrunoImplementationProjection {
  binding: BrunoToolBinding;
  files: Record<string, string>;
}

type BrunoDelivery = Pick<
  DeliveryBundle,
  'modelId' | 'digests' | 'routes' | 'openapi'
>;
const commonConfig = [
  'bruno.json',
  'collection.bru',
  `environments/${brunoEnvironment}.bru`,
];

function buildBrunoProjection(
  raw: unknown,
  delivery: BrunoDelivery,
  expectedSource?: AcceptancePlanSource,
) {
  const { plan, suite } = consumeAcceptancePlan(raw, expectedSource);
  if (
    plan.source.modelId !== delivery.modelId ||
    plan.source.modelDigest !== delivery.digests.model
  )
    throw new Error('BRUNO_BINDING_SOURCE: delivery does not match the plan');
  validatePlanOpenApi(plan, delivery.openapi);
  const projection = brunoProjectionOf(suite);
  const layout = layoutBrunoFlows(projection.flows);
  const layouts = new Map(layout.map((entry) => [entry.flow.id, entry]));
  const obligations = Map.groupBy(
    plan.data.obligations,
    implementationOccurrenceKey,
  );
  const flows = plan.data.flows.map((flow): PackedBrunoFlow => {
    const rendered = layouts.get(flow.id);
    let requestCount = 0;
    const steps = flow.steps.map((step) => {
      const { occurrenceId } = step;
      if (rendered) {
        requestCount += step.conditionalGet ? 2 : 1;
        if (rendered.flow.steps[requestCount - 1]?.ref !== occurrenceId)
          throw new Error(`BRUNO_BINDING_LAYOUT: ${flow.id}/${occurrenceId}`);
      }
      const checked =
        obligations.get(
          implementationOccurrenceKey({ flowId: flow.id, occurrenceId }),
        ) ?? [];
      const prefix = acceptanceObligationPrefix(flow.id, occurrenceId);
      const suffix = ({ obligationId }: (typeof checked)[number]) =>
        obligationId.slice(prefix.length);
      const negative =
        step.provenance.purpose === 'negative'
          ? (flow.derivation ?? flow.counterexample)
          : undefined;
      return {
        occurrenceId,
        routeId: step.route.id,
        operationId: step.route.operationId,
        method: step.route.method,
        path: step.route.path,
        ...(negative && {
          negativeOf: {
            flowId: negative.sourceFlowId,
            occurrenceId: negative.sourceStepRef,
          },
        }),
        obligations: checked.map(suffix).sort(),
        unsupported: checked
          .filter(
            ({ requires }) =>
              !rendered ||
              requires.includes('response.poll') ||
              requires.includes('response.schema'),
          )
          .map(suffix)
          .sort(),
        ...(rendered && { requestCount }),
      };
    });
    return {
      flowId: flow.id,
      tier: flow.tier,
      steps,
      entry: rendered
        ? {
            status: 'available',
            folder: rendered.folder,
            requestFiles: rendered.requestPaths.map((file) =>
              file.slice(rendered.folder.length + 1),
            ),
            configFiles: [
              ...commonConfig,
              `${brunoStages[flow.tier].folder}/folder.bru`,
              `${rendered.folder}/folder.bru`,
            ],
          }
        : {
            status: 'native-only',
            reason:
              'Run formal acceptance with evidence test. Bruno cannot run this flow’s idempotency or concurrent requests.',
          },
    };
  });
  function gate(tiers: readonly AcceptanceTier[], bail = false) {
    const included = layout.filter(({ flow }) => tiers.includes(flow.tier));
    const folders = tiers
      .filter((tier) => included.some(({ flow }) => flow.tier === tier))
      .map((tier) => brunoStages[tier].folder);
    return {
      flowCount: included.length,
      requestCount: included.reduce(
        (sum, { requestPaths }) => sum + requestPaths.length,
        0,
      ),
      command: folders.length
        ? brunoCommand(folders, { recursive: true, bail })
        : null,
    };
  }
  const binding: BrunoToolBinding = {
    kind: 'BrunoToolBinding',
    schemaVersion: 1,
    source: plan.source,
    data: {
      planDigest: acceptancePlanDigest(plan),
      cwd: indexPaths.acceptanceDir,
      cwdBase: 'project-root',
      requestFileBase: 'collection-root',
      environment: brunoEnvironment,
      environmentFile: `environments/${brunoEnvironment}.bru`,
      environmentPlaceholders: [
        'host',
        'auth_*',
        ...(plan.data.execution.acceptance.clockHeader ? ['asOf*'] : []),
      ],
      isolation:
        'Reset the test ledger and reload seeds before each independent flow, including derived flows and retries. When isolation is manual, run one folder at a time.',
      limitations: [
        'Use formal acceptance for idempotency, true concurrency, async polling, and full response-schema obligations. Prefixes stop after a failing request.',
        'Request counts cover plan-mapped requests. The collection can also contain auxiliary summary checks.',
      ],
      gates: {
        smoke: gate(['smoke'], true),
        happy: gate(['happy']),
        ruleCounterexamples: gate(['rule_counterexample']),
        full: gate(acceptanceTiers),
      },
      flows,
    },
  };
  return { binding, projection, layout };
}

export function projectBrunoImplementation(
  plan: unknown,
  delivery: BrunoDelivery,
  expectedSource?: AcceptancePlanSource,
): BrunoImplementationProjection {
  const { binding, projection, layout } = buildBrunoProjection(
    plan,
    delivery,
    expectedSource,
  );
  const files = renderBruno(
    projection,
    {
      delivery,
      cacheByPath: new Map(
        delivery.routes.flatMap(({ method, path, cacheContract }) =>
          method === 'GET' && cacheContract ? [[path, cacheContract]] : [],
        ),
      ),
    },
    layout,
  );
  const validated = readVersionedContract(
    brunoToolBindingSchema,
    binding,
    'BRUNO_BINDING_SHAPE',
  );
  validateBrunoBindingFiles(validated, files);
  return { binding: validated, files };
}

export function validateBrunoToolBinding(
  input: unknown,
  plan: AcceptancePlan,
  delivery: BrunoDelivery,
): BrunoToolBinding {
  const binding = readVersionedContract(
    brunoToolBindingSchema,
    input,
    'BRUNO_BINDING_SHAPE',
  );
  const { binding: expected } = buildBrunoProjection(plan, delivery);
  if (
    !equalJsonData(binding.source, expected.source) ||
    binding.data.planDigest !== expected.data.planDigest
  )
    throw new Error('BRUNO_BINDING_SOURCE: acceptance plan identity differs');
  const { flows, ...metadata } = binding.data;
  const { flows: expectedFlows, ...expectedMetadata } = expected.data;
  if (flows.length !== expectedFlows.length)
    throw new Error('BRUNO_BINDING_OCCURRENCE: flow inventory differs');
  for (const [index, expectedFlow] of expectedFlows.entries())
    if (!equalJsonData(flows[index], expectedFlow))
      throw new Error(`BRUNO_BINDING_OCCURRENCE: ${expectedFlow.flowId}`);
  if (!equalJsonData(metadata, expectedMetadata))
    throw new Error(
      'BRUNO_BINDING_CONFIGURATION: collection or gate identity differs',
    );
  return binding;
}

export function validateBrunoBindingFiles(
  binding: BrunoToolBinding,
  files: Readonly<Record<string, string | Uint8Array>>,
): void {
  const required = new Set(commonConfig);
  for (const { entry } of binding.data.flows)
    if (entry.status === 'available') {
      for (const file of entry.configFiles) required.add(file);
      for (const file of entry.requestFiles)
        required.add(`${entry.folder}/${file}`);
    }
  for (const file of required)
    if (!Object.hasOwn(files, file) || !files[file]?.length)
      throw new Error(`BRUNO_BINDING_FILE: ${file}`);
}
