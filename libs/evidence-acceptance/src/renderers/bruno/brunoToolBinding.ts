import type { DeliveryBundle } from '@evidence/api';
import {
  AcceptancePlanError,
  acceptancePlanDigest,
  acceptanceTiers,
  consumeAcceptancePlan,
  implementationOccurrenceKey,
  readCompiledAcceptancePlan,
  readVersionedContract,
  type AcceptancePlan,
  type AcceptancePlanSource,
  type CompiledAcceptancePlan,
  type ExtensionProjection,
  type Projector,
  type AcceptanceTier,
  type SuiteFlow,
  type SuiteProjection,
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
import { brunoCommonFiles } from './brunoToolBindingSchema.js';

import {
  brunoToolBindingSchema,
  type BrunoToolBinding,
  type PackedBrunoFlow,
} from './packedBrunoBindings.js';

import {
  brunoObligationCoverage,
  readProjectionResult,
  type ProjectionResult,
} from './projectionResult.js';

export type BrunoDelivery = Pick<
  DeliveryBundle,
  'modelId' | 'digests' | 'routes' | 'openapi'
>;
export type BrunoRenderDelivery = Pick<BrunoDelivery, 'routes' | 'openapi'> &
  Partial<Pick<BrunoDelivery, 'digests'>>;

function assertBrunoDelivery(plan: AcceptancePlan, delivery: BrunoDelivery) {
  if (
    plan.source.modelId !== delivery.modelId ||
    plan.source.modelDigest !== delivery.digests.model
  )
    throw new Error('BRUNO_BINDING_SOURCE: delivery does not match the plan');
  validatePlanOpenApi(plan, delivery.openapi);
}

export const brunoLedgerIsolation =
  'Reset the test ledger and reload seeds before each independent flow, including derived flows and retries. When isolation is manual, run one folder at a time.';

function buildBrunoProjection(plan: AcceptancePlan, suite: SuiteProjection) {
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
        ...brunoObligationCoverage(checked, flow.id, occurrenceId, !!rendered),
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
              ...brunoCommonFiles,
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
      isolation: brunoLedgerIsolation,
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

export const brunoProjector: Projector<
  {
    readonly plan: AcceptancePlan;
    readonly delivery: BrunoDelivery;
  },
  ProjectionResult
> = {
  descriptor: {
    kind: 'projector',
    id: 'bruno',
    implementationVersion: '1',
    input: { kind: 'AcceptancePlan', versions: ['1'] },
    output: { kind: 'ProjectionResult', version: '1' },
    capabilities: ['bruno.collection', 'bruno.occurrence-binding'],
    capabilityEvidence: [
      {
        capability: 'bruno.collection',
        fixtureId: 'bruno-collection-v1',
        fixtureVersion: '1',
      },
      {
        capability: 'bruno.occurrence-binding',
        fixtureId: 'bruno-occurrence-binding-v1',
        fixtureVersion: '1',
      },
    ],
    dependencies: [],
    outputPaths: ['implementation/bruno-tool-binding.json'],
    stateGroups: ['bruno-acceptance-publication'],
    environments: [],
    requiresAuthorization: true,
  },
  project({ plan, delivery }, context) {
    const { id, implementationVersion, output } = this.descriptor;
    const consumed = consumeAcceptancePlan(plan);
    assertBrunoDelivery(consumed.plan, delivery);
    return {
      kind: 'ExtensionProjection',
      schemaVersion: 1,
      descriptor: { id, implementationVersion, output },
      input: context.input,
      provenance: context.provenance,
      output: renderBrunoPlanCore(consumed.plan, consumed.suite, delivery)
        .result,
      diagnostics: [],
    };
  },
};

export interface BrunoPlanOutput {
  readonly suite: SuiteProjection;
  readonly result: ProjectionResult;
  readonly projection: SuiteProjection;
  readonly layout: {
    readonly flow: SuiteFlow;
    readonly folder: string;
    readonly seq: number;
    readonly requestPaths: string[];
  }[];
}

/** Both publication consumers use the same renderer and binding inventory. */
function renderBrunoPlanCore(
  plan: AcceptancePlan,
  suite: SuiteProjection,
  delivery?: BrunoRenderDelivery,
): BrunoPlanOutput {
  const { binding, projection, layout } = buildBrunoProjection(plan, suite);
  const files = renderBruno(
    projection,
    {
      delivery,
      cacheByPath: new Map(
        (
          delivery?.routes ??
          suite.flows.flatMap(({ steps }) => steps.map(({ route }) => route))
        ).flatMap(({ method, path, cacheContract }) =>
          method === 'GET' && cacheContract ? [[path, cacheContract]] : [],
        ),
      ),
    },
    layout,
  );
  const result = readProjectionResult(
    {
      kind: 'ProjectionResult',
      schemaVersion: 1,
      source: binding.source,
      data: {
        format: 'bruno',
        formatVersion: 1,
        binding,
        files,
        diagnostics: [],
      },
    },
    plan,
  );
  return { suite, result, projection, layout };
}

type BrunoPlanInput = {
  readonly input: AcceptancePlan | CompiledAcceptancePlan;
  readonly expectedSource?: AcceptancePlanSource;
  readonly delivery?: BrunoRenderDelivery;
};

export const brunoPlanProjector: Projector<BrunoPlanInput, BrunoPlanOutput> = {
  descriptor: {
    kind: 'projector',
    id: 'bruno.plan',
    implementationVersion: '1',
    input: { kind: 'AcceptancePlan', versions: ['1'] },
    output: { kind: 'BrunoPlan', version: '1' },
    capabilities: ['bruno.collection'],
    capabilityEvidence: [
      {
        capability: 'bruno.collection',
        fixtureId: 'bruno-collection-v1',
        fixtureVersion: '1',
      },
    ],
    dependencies: [],
    outputPaths: ['acceptance'],
    stateGroups: ['bruno-acceptance-rendering'],
    environments: [],
    requiresAuthorization: true,
  },
  project(
    { input, delivery, expectedSource },
    context,
  ): ExtensionProjection<BrunoPlanOutput> {
    context.signal.throwIfAborted();
    const { plan, suite } =
      'plan' in input
        ? readCompiledAcceptancePlan(input)
        : consumeAcceptancePlan(input, expectedSource);
    if (
      (expectedSource && !equalJsonData(expectedSource, plan.source)) ||
      (delivery?.digests && delivery.digests.model !== plan.source.modelDigest)
    )
      throw new AcceptancePlanError(
        'SNAPSHOT',
        'Bruno input does not match the plan model',
      );
    if (delivery) {
      if (!delivery.openapi)
        throw new AcceptancePlanError(
          'BINDING',
          'Bruno rendering requires the delivery OpenAPI',
        );
      validatePlanOpenApi(plan, delivery.openapi);
    }
    const output = renderBrunoPlanCore(plan, suite, delivery);
    if (output.result.data.binding.data.planDigest !== context.input.digest)
      throw new Error(
        'BRUNO_BINDING_SOURCE: projection input does not match the plan',
      );
    return {
      kind: 'ExtensionProjection',
      schemaVersion: 1,
      descriptor: {
        id: 'bruno.plan',
        implementationVersion: '1',
        output: { kind: 'BrunoPlan', version: '1' },
      },
      input: context.input,
      provenance: context.provenance,
      output,
      diagnostics: [],
    };
  },
};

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
  const consumed = consumeAcceptancePlan(plan);
  assertBrunoDelivery(consumed.plan, delivery);
  const { binding: expected } = buildBrunoProjection(
    consumed.plan,
    consumed.suite,
  );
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
