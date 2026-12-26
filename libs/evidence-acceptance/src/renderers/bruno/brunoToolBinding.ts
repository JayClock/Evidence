import type { DeliveryBundle } from '@evidence/api';
import {
  AcceptancePlanError,
  acceptancePlanDigest,
  consumeAcceptancePlan,
  readCompiledAcceptancePlan,
  type AcceptancePlan,
  type CompiledAcceptancePlan,
  type SuiteProjection,
} from '@evidence/acceptance-compiler';
import type { Projector } from '@evidence/acceptance-compiler/extensions';
import {
  implementationNegativeSource,
  implementationOccurrenceKey,
  type ImplementationContext,
} from '@evidence/acceptance-compiler/implementation';
import {
  compactCanonicalJson,
  equalJsonData,
  readContract,
} from '@evidence/schema';
import { validatePlanOpenApi } from '../../suite/planOpenApi.js';
import { brunoProjectionOf } from './brunoProjection.js';
import {
  brunoCredentialPlaceholders,
  brunoEnvironment,
  brunoGates,
  renderBruno,
  type BrunoCredential,
} from './brunoRenderer.js';
import {
  brunoStages,
  layoutBrunoFlows,
  type BrunoFlowLayout,
} from './brunoLayout.js';
import { indexPaths } from '../../implementationGuidance.js';
import {
  brunoCommonFiles,
  brunoToolBindingFile,
} from './brunoToolBindingSchema.js';
import { buildBrunoSlices, checkBrunoSliceReferences } from './brunoSlices.js';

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
  Partial<Pick<BrunoDelivery, 'digests' | 'modelId'>>;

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

function buildBrunoProjection(
  plan: AcceptancePlan,
  layout: BrunoFlowLayout[],
  credentials: readonly BrunoCredential[],
  context?: ImplementationContext,
) {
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
      const negativeOf =
        step.provenance.purpose === 'negative'
          ? implementationNegativeSource(flow)
          : undefined;
      return {
        occurrenceId,
        routeId: step.route.id,
        operationId: step.route.operationId,
        method: step.route.method,
        path: step.route.path,
        ...(negativeOf && { negativeOf }),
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
  const binding: BrunoToolBinding = {
    kind: 'BrunoToolBinding',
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
        ...credentials.map(({ variable }) => variable),
        ...(plan.data.execution.acceptance.clockHeader ? ['asOf*'] : []),
      ],
      isolation: brunoLedgerIsolation,
      limitations: [
        'Use formal acceptance for idempotency, true concurrency, async polling, and full response-schema obligations. Prefixes stop after a failing request.',
        'Location and generated identity checks in Bruno cover conventional ASCII HTTP(S) hostnames and dotted-decimal IPv4. Full URL semantics, including IPv6, internationalized or escaped hostnames, and noncanonical address syntax, require formal acceptance.',
        'Request counts cover plan-mapped requests. The collection can also contain auxiliary summary checks.',
      ],
      gates: brunoGates(layout),
      flows,
      bySlice: context
        ? buildBrunoSlices(plan, context, {
            flows,
            cwd: indexPaths.acceptanceDir,
            environment: brunoEnvironment,
          })
        : {},
    },
  };
  return binding;
}

export const brunoHandoffFiles = ['README.md', brunoToolBindingFile] as const;

export function renderBrunoReadme(rawPlan: unknown, rawBinding: unknown) {
  const { plan, suite } = consumeAcceptancePlan(rawPlan);
  const binding = readContract(
    brunoToolBindingSchema,
    rawBinding,
    'bruno-tool-binding.json',
  );
  if (
    !equalJsonData(binding.source, plan.source) ||
    binding.data.planDigest !== acceptancePlanDigest(plan)
  )
    throw new Error(
      'bruno-tool-binding.json: HTTP acceptance plan identity differs',
    );
  const projection = brunoProjectionOf(suite);
  return renderBrunoHandoff(
    binding,
    brunoCredentialPlaceholders(
      layoutBrunoFlows(projection.flows),
      projection.execution,
    ),
  )['README.md'];
}
function renderBrunoHandoff(
  binding: BrunoToolBinding,
  credentials: readonly BrunoCredential[],
) {
  const { planDigest, environmentFile, isolation, limitations, gates, flows } =
    binding.data;
  const tiers = (['smoke', 'happy', 'ruleCounterexamples', 'full'] as const)
    .map((name) => [name, gates[name]] as const)
    .map(
      ([name, gate]) =>
        `- ${name} (${gate.flowCount} flows, ${gate.requestCount} mapped requests)\n${gate.command ? `\n  \`\`\`sh\n  ${gate.command}\n  \`\`\`\n` : '  No runnable flows.\n'}`,
    );
  const nativeOnly = flows.filter(
    ({ entry }) => entry.status === 'native-only',
  ).length;
  const credentialRows = credentials.map(({ variable, roleRef, actorSlot }) => {
    const role = roleRef.replace(
      /[&<>|`\\*_~[\]]/g,
      (character) => `&#${character.charCodeAt(0)};`,
    );
    return `| \`${variable}\` | ${role} | \`${actorSlot}\` |`;
  });
  return {
    [brunoHandoffFiles[0]]: [
      '# Bruno acceptance',
      '',
      `Plan digest \`${planDigest}\`. The collection runs with official Bruno CLI 4.3.0 in its safe sandbox.`,
      '',
      `Pass \`--env-var "host=$BRUNO_TEST_HOST"\` to target a different test service origin. Set \`BRUNO_TEST_HOST\` to that origin, for example \`http://127.0.0.1:8080\`. Evidence manages \`${environmentFile}\` and its business clocks.`,
      '',
      ...(credentialRows.length
        ? [
            '## Local test credentials',
            '',
            'Match each credential to its role reference and identity slot below. Append one `--env-var "<Bruno variable>=$LOCAL_TEST_CREDENTIAL"` per variable used by the flow. Use a separate local credential for the `foreign` slot.',
            '',
            '| Bruno variable | Role reference | Identity slot |',
            '| --- | --- | --- |',
            ...credentialRows,
            '',
          ]
        : []),
      'From the collection directory, run one flow with `bru run <tier>/<flow> --env test --sandbox safe --bail --env-var "host=$BRUNO_TEST_HOST"`. Each flow folder has the scenario name in its metadata.',
      '',
      isolation,
      '',
      '## Commands from the project root',
      '',
      'Use tier commands when the test environment provides per-flow isolation.',
      '',
      ...tiers,
      '## Assertion coverage and failure lookup',
      '',
      `\`${brunoHandoffFiles[1]}\` maps each flow and occurrence to its ordered requests, negative-case source, and obligation IDs. The full ID is the percent-encoded flow ID, a slash, the percent-encoded occurrence ID, a slash, and the obligation suffix. \`requestCount\` is the end of the occurrence’s request prefix. \`unsupported\` lists obligations requiring formal acceptance.`,
      '',
      `${nativeOnly} flows require the native runner.`,
      ...limitations.map((limit) => `- ${limit}`),
      '',
      `Use the failed request name and its assertion to locate the occurrence. From the project root, open \`${indexPaths.manifestFile}\` to find a capability's slice key. Look up that key under \`bySlice\` in \`${brunoHandoffFiles[1]}\` for runnable prefixes and negative cases. \`${indexPaths.triageFile}\` lists common failure causes.`,
      '',
    ].join('\n'),
    [brunoHandoffFiles[1]]: `${compactCanonicalJson(binding)}\n`,
  };
}

export function assertBrunoHandoff(
  plan: AcceptancePlan,
  layout: BrunoFlowLayout[],
  files: Readonly<Record<string, string>>,
  context?: ImplementationContext,
) {
  const credentials = brunoCredentialPlaceholders(layout, plan.data.execution);
  const expected = renderBrunoHandoff(
    buildBrunoProjection(plan, layout, credentials, context),
    credentials,
  );
  for (const file of brunoHandoffFiles)
    if (files[file] !== expected[file])
      throw new Error(
        `DEFAULT_PRODUCT_OUTPUT: required or invalid ${indexPaths.acceptanceDir}/${file}`,
      );
}

export const brunoProjector: Projector<
  {
    readonly plan: AcceptancePlan | CompiledAcceptancePlan;
    readonly delivery?: BrunoRenderDelivery;
    readonly context?: ImplementationContext;
  },
  ProjectionResult
> = {
  descriptor: {
    kind: 'projector',
    id: 'bruno',
    implementationVersion: '1',
    input: { kind: 'AcceptancePlan' },
    output: { kind: 'ProjectionResult' },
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
    outputPaths: ['acceptance'],
    stateGroups: ['bruno-acceptance-publication'],
    environments: [],
    requiresAuthorization: true,
  },
  project({ plan, delivery, context: implementationContext }, context) {
    const { id, implementationVersion, output } = this.descriptor;
    context.signal.throwIfAborted();
    const consumed =
      'plan' in plan
        ? readCompiledAcceptancePlan(plan)
        : consumeAcceptancePlan(plan);
    if (
      (delivery?.modelId !== undefined &&
        delivery.modelId !== consumed.plan.source.modelId) ||
      (delivery?.digests &&
        delivery.digests.model !== consumed.plan.source.modelDigest) ||
      context.input.digest !== acceptancePlanDigest(consumed.plan)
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
      validatePlanOpenApi(consumed.plan, delivery.openapi);
    }
    return {
      kind: 'ExtensionProjection',
      descriptor: { id, implementationVersion, output },
      input: context.input,
      provenance: context.provenance,
      output: renderBrunoPlanCore(
        consumed.plan,
        consumed.suite,
        delivery,
        implementationContext,
      ),
      diagnostics: [],
    };
  },
};

export interface BrunoPlanOutput {
  readonly plan: AcceptancePlan;
  readonly suite: SuiteProjection;
  readonly result: ProjectionResult;
  readonly layout: BrunoFlowLayout[];
}

function renderBrunoPlanCore(
  plan: AcceptancePlan,
  suite: SuiteProjection,
  delivery?: BrunoRenderDelivery,
  context?: ImplementationContext,
): ProjectionResult {
  const projection = brunoProjectionOf(suite);
  const layout = layoutBrunoFlows(projection.flows);
  const credentials = brunoCredentialPlaceholders(layout, projection.execution);
  const binding = buildBrunoProjection(plan, layout, credentials, context);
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
  Object.assign(files, renderBrunoHandoff(binding, credentials));
  return readProjectionResult(
    {
      kind: 'ProjectionResult',
      source: binding.source,
      data: {
        format: 'bruno',
        binding,
        files,
        diagnostics: [],
      },
    },
    plan,
    context,
  );
}

export function validateBrunoToolBinding(
  input: unknown,
  plan: AcceptancePlan,
  delivery: BrunoDelivery,
  context?: ImplementationContext,
): BrunoToolBinding {
  const binding = readContract(
    brunoToolBindingSchema,
    input,
    'BRUNO_BINDING_SHAPE',
  );
  const consumed = consumeAcceptancePlan(plan);
  assertBrunoDelivery(consumed.plan, delivery);
  const layout = layoutBrunoFlows(brunoProjectionOf(consumed.suite).flows);
  const expected = buildBrunoProjection(
    consumed.plan,
    layout,
    brunoCredentialPlaceholders(layout, consumed.suite.execution),
    context,
  );
  if (
    !equalJsonData(binding.source, expected.source) ||
    binding.data.planDigest !== expected.data.planDigest
  )
    throw new Error('BRUNO_BINDING_SOURCE: acceptance plan identity differs');
  const { flows, bySlice, ...metadata } = binding.data;
  const {
    flows: expectedFlows,
    bySlice: expectedSlices,
    ...expectedMetadata
  } = expected.data;
  if (flows.length !== expectedFlows.length)
    throw new Error('BRUNO_BINDING_OCCURRENCE: flow inventory differs');
  for (const [index, expectedFlow] of expectedFlows.entries())
    if (!equalJsonData(flows[index], expectedFlow))
      throw new Error(`BRUNO_BINDING_OCCURRENCE: ${expectedFlow.flowId}`);
  if (!equalJsonData(metadata, expectedMetadata))
    throw new Error(
      'BRUNO_BINDING_CONFIGURATION: collection or gate identity differs',
    );
  if (context) {
    if (!equalJsonData(bySlice, expectedSlices))
      throw new Error(
        'BRUNO_BINDING_SLICE: implementation slice inventory differs',
      );
  } else {
    checkBrunoSliceReferences(binding);
  }
  return binding;
}
