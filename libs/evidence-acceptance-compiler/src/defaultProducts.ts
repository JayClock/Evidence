import { z } from 'zod';
import { freezeContractData, generateContractSchema } from '@evidence/schema';

export const verificationStages = [
  'contract',
  'acceptance',
  'regression',
  'dod',
  'contract-fuzz',
  'implementation-assets',
] as const;
export const verificationTaskIds = [
  'model-check',
  'managed-artifacts',
  'api-compatibility',
  'acceptance',
  'contract-fuzz',
  'implementation-assets',
  'report',
] as const;
export const exportScopes = [
  'openapi',
  'tests',
  'navigation',
  'agents',
  'github',
] as const;
export const reportFormats = [
  'json',
  'markdown',
  'junit',
  'terminal',
  'sarif',
] as const;

const text = z.string().min(1);
const format = z.strictObject({ kind: text, version: text });
const implementation = z.strictObject({ id: text, version: text });
const resource = z.strictObject({
  path: text,
  when: z.enum(['always', 'from-input', 'existing-file']),
});
const productFields = {
  id: text,
  implementation,
  cutover: z.enum(['K2.1', 'P2', 'P3', 'P4', 'P5', 'T1']),
  availability: z.enum(['current', 'planned']),
  inputs: z.array(format).min(1),
  output: format,
  resources: z.array(resource),
  requires: z.array(text),
  extension: z
    .strictObject({
      kind: z.enum(['projector', 'validator']),
      input: format,
      capabilities: z.array(text),
      outputPaths: z.array(text),
      dependencies: z.array(text),
      authorized: z.boolean(),
    })
    .optional(),
};
const inventorySchema = z.strictObject({
  kind: z.literal('DefaultProductInventory'),
  schemaVersion: z.literal(1),
  withoutConfig: z.literal('all-applicable'),
  selection: z.strictObject({
    openapi: z.literal('default-unless-tests-only'),
    tests: z.literal('default-unless-openapi-only'),
    github: z.literal('default-unless-disabled'),
    navigation: z.literal('selected-model-outputs'),
    agents: z.literal('default-with-navigation-unless-disabled'),
    autoSyncWithoutStories: z.literal('retire-owned-acceptance-assets'),
  }),
  products: z
    .array(
      z.discriminatedUnion('phase', [
        z.strictObject({
          ...productFields,
          phase: z.literal('export'),
          scope: z.enum(exportScopes),
        }),
        z.strictObject({
          ...productFields,
          phase: z.literal('verify'),
          stages: z.array(z.enum(verificationStages)).min(1),
          task: z.enum(verificationTaskIds),
          applicability: z.enum([
            'always',
            'baseline-policy',
            'authorized-target',
            'acceptance-selection',
          ]),
          authorization: z.enum(['local-read', 'explicit-execution']),
        }),
        z.strictObject({
          ...productFields,
          phase: z.literal('report'),
          format: z.enum(reportFormats),
          applicability: z.enum([
            'acceptance-result',
            'verification-result',
            'located-static-findings',
          ]),
        }),
      ]),
    )
    .min(1),
});
export type DefaultProduct = z.infer<
  typeof inventorySchema
>['products'][number];
type Product = DefaultProduct;
export type ExportProduct = Extract<Product, { phase: 'export' }>;
type VerifyProduct = Extract<Product, { phase: 'verify' }>;
type ReportProduct = Extract<Product, { phase: 'report' }>;
type Format = Product['output'];
type ExtensionRequirement = NonNullable<Product['extension']>;
type Resource = Product['resources'][number];

const v = (kind: string, version = '1'): Format => ({ kind, version });
const file = (path: string, when: Resource['when'] = 'always'): Resource => ({
  path,
  when,
});
const fm = v('FMSnapshot');
const api = v('ApiContract');
const plan = v('AcceptancePlan');
const verification = v('VerificationPlan');
const report = v('ValidationReport');
const acceptanceReport = v('AcceptanceReport');
const reportExtensions = {
  json: 'json',
  markdown: 'md',
  junit: 'xml',
  sarif: 'sarif',
};
const release = '.evidence/delivery/release';
const acceptance = '.evidence/acceptance';
const implementationAssets = '.evidence/delivery/implementation';
const workflows = [
  file('.github/workflows/evidence-contract-gate.yml'),
  file('.github/workflows/evidence-acceptance.yml'),
  file('.github/workflows/evidence-contract-fuzz.yml'),
];
const brunoFiles = [
  file(`${acceptance}/bruno.json`),
  file(`${acceptance}/collection.bru`),
  file(`${acceptance}/environments/test.bru`),
  file(`${acceptance}/<tier>/<flow>/*.bru`, 'from-input'),
];

function deliver<Id extends string>(
  id: Id,
  scope: ExportProduct['scope'],
  owner: string,
  inputs: Format[],
  output: Format,
  resources: Resource[],
  requires: string[] = [],
  cutover: Product['cutover'] = 'K2.1',
  extension?: ExtensionRequirement,
  availability: ExportProduct['availability'] = cutover === 'K2.1'
    ? 'current'
    : 'planned',
) {
  return {
    id,
    phase: 'export',
    scope,
    implementation: { id: owner, version: '1' },
    availability,
    cutover,
    inputs,
    output,
    resources,
    requires,
    ...(extension && { extension }),
  } as const satisfies ExportProduct;
}

function verify(
  task: VerifyProduct['task'],
  stages: VerifyProduct['stages'],
  owner: string,
  inputs: Format[],
  applicability: VerifyProduct['applicability'],
  requires: string[] = [],
  cutover: Product['cutover'] = 'K2.1',
  output = report,
  extension?: ExtensionRequirement,
): VerifyProduct {
  return {
    id: `verify.${task}`,
    phase: 'verify',
    task,
    stages,
    implementation: { id: owner, version: '1' },
    availability: cutover === 'K2.1' ? 'current' : 'planned',
    cutover,
    inputs,
    output,
    resources: [],
    requires,
    applicability,
    ...(extension && { extension }),
    authorization:
      applicability === 'authorized-target' ||
      applicability === 'acceptance-selection'
        ? 'explicit-execution'
        : 'local-read',
  };
}

function formatReport(
  format: ReportProduct['format'],
  owner: string,
  output: Format,
  applicability: ReportProduct['applicability'] = 'acceptance-result',
  cutover: Product['cutover'] = 'K2.1',
) {
  return {
    id:
      cutover === 'K2.1' ? `report.${format}` : `report.verification.${format}`,
    phase: 'report',
    format,
    implementation: { id: owner, version: '1' },
    availability: cutover === 'K2.1' ? 'current' : 'planned',
    cutover,
    inputs:
      applicability === 'acceptance-result'
        ? [acceptanceReport, report]
        : [report],
    output,
    resources:
      format === 'terminal'
        ? []
        : [
            file(
              `.evidence/reports/<stage>.${reportExtensions[format]}`,
              'from-input',
            ),
          ],
    requires: [],
    applicability,
  } as const satisfies ReportProduct;
}

/** The publication requirements and their cutover stages are independent of registered code. */
export const defaultProductInventory = freezeContractData({
  kind: 'DefaultProductInventory',
  schemaVersion: 1,
  withoutConfig: 'all-applicable',
  selection: {
    openapi: 'default-unless-tests-only',
    tests: 'default-unless-openapi-only',
    github: 'default-unless-disabled',
    navigation: 'selected-model-outputs',
    agents: 'default-with-navigation-unless-disabled',
    autoSyncWithoutStories: 'retire-owned-acceptance-assets',
  },
  products: [
    {
      ...deliver(
        'openapi.single',
        'openapi',
        'api.releaseFilesOf',
        [api],
        v('OpenAPI', '3.1'),
        [file(`${release}/openapi.json`)],
        [],
        'P2',
      ),
      availability: 'current',
    },
    deliver(
      'api.relationships',
      'openapi',
      'api.releaseFilesOf',
      [api],
      v('BusinessRelationships'),
      [
        file(`${release}/topology.json`),
        file(`${release}/interaction-map.json`),
      ],
    ),
    deliver(
      'delivery.status',
      'openapi',
      'pipeline.renderDeliverables',
      [fm, api],
      v('DeliveryStatus'),
      [file(`${release}/delivery-status.json`)],
    ),
    deliver(
      'story.reports',
      'openapi',
      'pipeline.renderStoryReports',
      [fm, api],
      v('StoryReports'),
      [
        file('.evidence/stories/story.md'),
        file('.evidence/stories/journeys.md'),
      ],
    ),
    deliver(
      'acceptance.indexed-suite',
      'tests',
      'acceptance.renderCompiledAcceptancePlan',
      [plan],
      v('IndexedAcceptanceSuite'),
      [file(`${acceptance}/evidence-acceptance.json`)],
    ),
    deliver(
      'acceptance.plan',
      'tests',
      'acceptance.acceptancePlanProjector',
      [plan],
      plan,
      [file(`${acceptance}/evidence-acceptance.json`)],
      [],
      'P2',
    ),
    deliver(
      'bruno.collection',
      'tests',
      'bruno',
      [plan, api],
      v('ProjectionResult'),
      brunoFiles,
      [],
      'K2.1',
      {
        kind: 'projector',
        input: plan,
        capabilities: ['bruno.collection'],
        outputPaths: ['acceptance'],
        dependencies: [],
        authorized: true,
      },
    ),
    deliver(
      'bruno.handoff',
      'tests',
      'bruno',
      [plan, api],
      v('ProjectionResult'),
      [
        file(`${acceptance}/README.md`),
        file(`${acceptance}/bruno-tool-binding.json`),
      ],
      ['bruno.collection'],
      'P4',
      {
        kind: 'projector',
        input: plan,
        capabilities: ['bruno.occurrence-binding'],
        outputPaths: ['acceptance'],
        dependencies: [],
        authorized: true,
      },
      'current',
    ),
    deliver(
      'implementation.legacy-index',
      'tests',
      'acceptance.renderBrunoContractIndex',
      [plan, api],
      v('BrunoContractIndex'),
      [
        file(`${acceptance}/index/manifest.json`),
        file(`${acceptance}/index/triage.json`),
        file(`${acceptance}/index/slices/*.json`, 'from-input'),
      ],
      ['bruno.collection'],
    ),
    deliver(
      'implementation.slices',
      'tests',
      'implementation-slices',
      [fm, api, plan],
      v('ImplementationSliceManifest'),
      [
        file(`${implementationAssets}/manifest.json`),
        file(`${implementationAssets}/slices/*.json`, 'from-input'),
      ],
      ['acceptance.plan'],
      'P3',
    ),
    deliver(
      'implementation.shared',
      'tests',
      'implementation-slices',
      [fm, api, plan],
      v('ImplementationSharedAssets'),
      [
        file(`${implementationAssets}/protocol.json`),
        file(`${implementationAssets}/domain-resources.json`),
        file(`${implementationAssets}/triage.json`),
      ],
      ['implementation.slices'],
      'P3',
    ),
    deliver(
      'acceptance.digests',
      'tests',
      'pipeline.withAcceptanceDigests',
      [
        v('IndexedAcceptanceSuite'),
        v('ProjectionResult'),
        v('BrunoContractIndex'),
      ],
      v('OutputDigests'),
      [file(`${acceptance}/evidence-output-digests.json`)],
      [
        'acceptance.indexed-suite',
        'bruno.handoff',
        'implementation.legacy-index',
      ],
    ),
    deliver(
      'acceptance.plan-digests',
      'tests',
      'pipeline.withAcceptanceDigests',
      [plan, v('ProjectionResult')],
      v('OutputDigests'),
      [file(`${acceptance}/evidence-output-digests.json`)],
      ['acceptance.plan', 'bruno.handoff'],
      'P4',
    ),
    {
      ...deliver(
        'documentation.offline',
        'openapi',
        'pipeline.documentationProjector',
        [v('OpenAPI', '3.1')],
        v('OfflineDocumentation'),
        [
          file('.evidence/delivery/docs/index.html'),
          file('.evidence/delivery/docs/reference.js'),
          file('.evidence/delivery/docs/scalar.js'),
          file('.evidence/delivery/docs/scalar.LICENSE.txt'),
        ],
        ['openapi.single'],
        'P5',
      ),
      availability: 'current',
    },
    deliver(
      'github.workflows',
      'github',
      'pipeline.renderGithubWorkflows',
      [v('WorkspacePolicy')],
      v('GeneratedGitHubWorkflows'),
      workflows,
    ),
    deliver(
      'github.native-workflows',
      'github',
      'pipeline.githubActionsProjector',
      [verification],
      v('NativeGitHubWorkflows'),
      workflows,
      [],
      'T1',
    ),
    deliver(
      'workspace.index',
      'navigation',
      'pipeline.renderWorkspaceIndex',
      [fm, v('DeliveryScope')],
      v('WorkspaceIndex'),
      [file('.evidence/INDEX.md')],
    ),
    deliver(
      'workspace.agents',
      'agents',
      'pipeline.renderAgentsEntryBlock',
      [v('WorkspaceIndex')],
      v('ManagedAgentEntries'),
      [file('AGENTS.md'), file('CLAUDE.md', 'existing-file')],
      ['workspace.index'],
    ),
    verify(
      'model-check',
      ['contract'],
      'cli.check',
      [fm],
      'always',
      [],
      'K2.1',
      v('ModelDiagnostics'),
    ),
    verify(
      'managed-artifacts',
      ['contract'],
      'pipeline.verifyWorkspaceDeliverables',
      [fm, v('PublishedAssets')],
      'always',
      ['verify.model-check'],
      'K2.1',
      v('DeliverableDifferences'),
    ),
    verify(
      'api-compatibility',
      ['contract'],
      'cli.diff.oasdiff',
      [api, v('BaselineApiContract')],
      'baseline-policy',
      ['verify.managed-artifacts'],
      'K2.1',
      v('ApiCompatibilityFindings'),
    ),
    verify(
      'acceptance',
      ['acceptance', 'regression', 'dod'],
      'acceptance.playwright',
      [plan, v('AuthorizedTarget'), v('ExecutionIdentity')],
      'acceptance-selection',
      [],
      'K2.1',
      report,
      {
        kind: 'validator',
        input: v('NativeAcceptanceObservation'),
        capabilities: [
          'response.status',
          'response.json.equal',
          'response.hypermedia',
          'response.problem',
          'response.schema',
          'response.location',
          'response.identity',
          'response.allow',
          'response.etag',
          'request.if-match',
          'request.conditional-get',
          'request.idempotency',
          'request.concurrent',
          'response.poll',
        ],
        outputPaths: [],
        dependencies: [],
        authorized: true,
      },
    ),
    verify(
      'contract-fuzz',
      ['contract-fuzz'],
      'github.schemathesis',
      [api, v('AuthorizedTarget')],
      'authorized-target',
      [],
      'K2.1',
      v('SchemathesisReport'),
    ),
    verify(
      'implementation-assets',
      ['implementation-assets'],
      'implementation-assets',
      [fm, api, plan, v('ImplementationSliceManifest')],
      'always',
      [],
      'P3',
    ),
    verify(
      'report',
      [...verificationStages],
      'verification.report',
      [v('VerificationObservations')],
      'always',
      [],
      'T1',
    ),
    formatReport('json', 'runtime.acceptanceReportJson', v('JSON')),
    formatReport('markdown', 'runtime.markdownReport', v('Markdown')),
    formatReport('junit', 'runtime.junitReport', v('JUnitXML')),
    formatReport('terminal', 'runtime.trafficLightReport', v('TerminalText')),
    formatReport(
      'json',
      'verification.json',
      v('JSON'),
      'verification-result',
      'T1',
    ),
    formatReport(
      'markdown',
      'verification.markdown',
      v('Markdown'),
      'verification-result',
      'T1',
    ),
    formatReport(
      'junit',
      'verification.junit',
      v('JUnitXML'),
      'verification-result',
      'T1',
    ),
    formatReport(
      'sarif',
      'verification.sarif',
      v('SARIF', '2.1.0'),
      'located-static-findings',
      'T1',
    ),
  ],
} as const satisfies z.infer<typeof inventorySchema>);

export function resolveDefaultProducts(
  phase: 'export',
): readonly ExportProduct[];
export function resolveDefaultProducts(
  phase: 'verify',
): readonly VerifyProduct[];
export function resolveDefaultProducts(
  phase: 'report',
): readonly ReportProduct[];
export function resolveDefaultProducts(
  phase: Product['phase'],
): readonly Product[] {
  return defaultProductInventory.products.filter(
    (product) => product.phase === phase,
  );
}

/** Check a declared product against the independently named production entry. */
export function requireDefaultProduct<Phase extends Product['phase']>(
  phase: Phase,
  id: string,
  implementationId: string,
  products: readonly Product[] = defaultProductInventory.products,
): Extract<Product, { phase: Phase }> {
  const matching = products.filter(
    (product): product is Extract<Product, { phase: Phase }> =>
      product.phase === phase && product.id === id,
  );
  const product = matching[0];
  if (
    matching.length !== 1 ||
    !product ||
    product.availability !== 'current' ||
    product.implementation.id !== implementationId ||
    product.implementation.version !== '1'
  )
    throw new Error(
      `DEFAULT_PRODUCT_REGISTRATION: ${id} requires ${implementationId}@1`,
    );
  return product;
}

export function bindDefaultProduct<Args extends unknown[], Result>(
  phase: Product['phase'],
  id: string,
  implementationId: string,
  entry: (...args: Args) => Result,
) {
  return (...args: Args): Result => {
    requireDefaultProduct(phase, id, implementationId);
    if (typeof entry !== 'function')
      throw new Error(
        `DEFAULT_PRODUCT_REGISTRATION: ${id} has no production entry`,
      );
    return entry(...args);
  };
}

export function requireProductOutputs(
  product: ExportProduct,
  hasOutput: (path: string) => boolean,
) {
  for (const { path, when } of product.resources)
    if (when === 'always' && !hasOutput(path))
      throw new Error(`DEFAULT_PRODUCT_OUTPUT: ${product.id} requires ${path}`);
}

export const generateDefaultProductInventorySchema = () =>
  generateContractSchema('default-product-inventory', inventorySchema);
