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
  'typescript',
  'scenarios',
  'msw',
  'development',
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
const contract = z.strictObject({ kind: text });
const openApi = { kind: 'OpenAPI', version: '3.1' } as const;
const sarif = { kind: 'SARIF', version: '2.1.0' } as const;
const format = z.union([
  z.strictObject({ kind: text.regex(/^(?!(?:OpenAPI|SARIF)$)/) }),
  z.strictObject({
    kind: z.literal(openApi.kind),
    version: z.literal(openApi.version),
  }),
  z.strictObject({
    kind: z.literal(sarif.kind),
    version: z.literal(sarif.version),
  }),
]);
const implementation = z.strictObject({ id: text, version: text });
const resource = z.strictObject({
  path: text,
  when: z.enum(['always', 'from-input', 'existing-file']),
});
const productFields = {
  id: text,
  implementation,
  cutover: z.enum(['K2.1', 'P2', 'P3', 'P4', 'P5', 'T1', 'C3']),
  availability: z.enum(['current', 'planned']),
  inputs: z.array(format).min(1),
  output: format,
  resources: z.array(resource),
  requires: z.array(text),
  extension: z
    .strictObject({
      kind: z.enum(['projector', 'validator']),
      input: contract,
      capabilities: z.array(text),
      outputPaths: z.array(text),
      dependencies: z.array(text),
      authorized: z.boolean(),
    })
    .optional(),
};
const inventorySchema = z.strictObject({
  kind: z.literal('DefaultProductInventory'),
  withoutConfig: z.literal('all-applicable'),
  selection: z.strictObject({
    openapi: z.literal('default-unless-tests-only'),
    tests: z.literal('default-unless-openapi-only'),
    github: z.literal('default-unless-disabled'),
    development: z.literal('explicit-targets-only'),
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

const contractOf = (kind: string): z.infer<typeof contract> => ({ kind });
const file = (path: string, when: Resource['when'] = 'always'): Resource => ({
  path,
  when,
});
const fm = contractOf('FMSnapshot');
const api = contractOf('ApiContract');
const plan = contractOf('AcceptancePlan');
const verification = contractOf('VerificationPlan');
const report = contractOf('ValidationReport');
const acceptanceReport = contractOf('AcceptanceReport');
const reportExtensions = {
  json: 'json',
  markdown: 'md',
  junit: 'xml',
  sarif: 'sarif',
};
const release = '.evidence/delivery/release';
const acceptance = '.evidence/acceptance';
const implementationAssets = '.evidence/delivery/implementation';
const development = '.evidence/delivery/development';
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
  implementationVersion = '1',
) {
  return {
    id,
    phase: 'export',
    scope,
    implementation: { id: owner, version: implementationVersion },
    availability: 'current',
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
    availability: 'current',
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
    availability: 'current',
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
  withoutConfig: 'all-applicable',
  selection: {
    openapi: 'default-unless-tests-only',
    tests: 'default-unless-openapi-only',
    github: 'default-unless-disabled',
    development: 'explicit-targets-only',
    navigation: 'selected-model-outputs',
    agents: 'default-with-navigation-unless-disabled',
    autoSyncWithoutStories: 'retire-owned-acceptance-assets',
  },
  products: [
    deliver(
      'openapi.single',
      'openapi',
      'api.releaseFilesOf',
      [api],
      openApi,
      [file(`${release}/openapi.json`)],
      [],
      'P2',
    ),
    deliver(
      'api.relationships',
      'openapi',
      'api.releaseFilesOf',
      [api],
      contractOf('BusinessRelationships'),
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
      contractOf('DeliveryStatus'),
      [file(`${release}/delivery-status.json`)],
    ),
    deliver(
      'story.reports',
      'openapi',
      'pipeline.renderStoryReports',
      [fm, api],
      contractOf('StoryReports'),
      [
        file('.evidence/stories/stories.json'),
        file('.evidence/stories/story.md'),
        file('.evidence/stories/journeys.md'),
      ],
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
      'development.typescript',
      'typescript',
      'pipeline.typescript',
      [openApi],
      contractOf('TypeScriptDeclarations'),
      [file(`${development}/types/api.d.ts`)],
      ['openapi.single'],
    ),
    deliver(
      'development.scenarios',
      'scenarios',
      'pipeline.scenarios',
      [openApi, plan],
      contractOf('DevelopmentScenarios'),
      [file(`${development}/mock/scenarios.json`)],
      ['openapi.single', 'acceptance.plan'],
    ),
    deliver(
      'development.msw',
      'msw',
      'pipeline.msw',
      [contractOf('DevelopmentScenarios')],
      contractOf('MswHandlers'),
      [file(`${development}/mock/msw/handlers.ts`)],
      ['development.scenarios'],
    ),
    deliver(
      'development.manifest',
      'development',
      'pipeline.developmentManifest',
      [openApi, contractOf('DevelopmentProducts')],
      contractOf('DevelopmentManifest'),
      [file(`${development}/manifest.json`)],
      ['openapi.single'],
    ),
    deliver(
      'bruno.collection',
      'tests',
      'bruno',
      [plan, api],
      contractOf('ProjectionResult'),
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
      contractOf('ProjectionResult'),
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
    ),
    deliver(
      'implementation.slices',
      'tests',
      'implementation-slices',
      [fm, api, plan],
      contractOf('ImplementationContext'),
      [
        file(`${implementationAssets}/manifest.json`),
        file(`${implementationAssets}/slices/*.json`, 'from-input'),
      ],
      ['acceptance.plan'],
      'P3',
      {
        kind: 'projector',
        input: contractOf('ImplementationContext'),
        capabilities: ['implementation.slice'],
        outputPaths: ['implementation/manifest.json', 'implementation/slices'],
        dependencies: [],
        authorized: true,
      },
      '2',
    ),
    deliver(
      'implementation.shared',
      'tests',
      'implementation-slices',
      [fm, api, plan],
      contractOf('ImplementationSharedAssets'),
      [
        file(`${implementationAssets}/protocol.json`),
        file(`${implementationAssets}/domain-resources.json`),
        file(`${implementationAssets}/triage.json`),
      ],
      ['implementation.slices'],
      'P3',
      undefined,
      '2',
    ),
    deliver(
      'implementation.plan',
      'tests',
      'implementation-slices',
      [contractOf('ImplementationContext')],
      contractOf('ImplementationPlan'),
      ['plan.json', 'tasks.md', 'interactions.md'].map((name) =>
        file(`${implementationAssets}/${name}`),
      ),
      ['implementation.slices'],
      'C3',
      undefined,
      '2',
    ),
    deliver(
      'acceptance.plan-digests',
      'tests',
      'pipeline.withAcceptanceDigests',
      [plan, contractOf('ProjectionResult')],
      contractOf('OutputDigests'),
      [file(`${acceptance}/evidence-output-digests.json`)],
      ['acceptance.plan', 'bruno.handoff'],
      'P4',
    ),
    deliver(
      'documentation.offline',
      'openapi',
      'pipeline.documentationProjector',
      [openApi],
      contractOf('OfflineDocumentation'),
      [
        file('.evidence/delivery/docs/index.html'),
        file('.evidence/delivery/docs/reference.js'),
        file('.evidence/delivery/docs/scalar.js'),
        file('.evidence/delivery/docs/scalar.LICENSE.txt'),
      ],
      ['openapi.single'],
      'P5',
    ),
    deliver(
      'github.native-workflows',
      'github',
      'pipeline.githubActionsProjector',
      [verification],
      contractOf('NativeGitHubWorkflows'),
      workflows,
      [],
      'T1',
    ),
    deliver(
      'workspace.index',
      'navigation',
      'pipeline.renderWorkspaceIndex',
      [contractOf('PublishedAssets'), contractOf('DeliveryScope')],
      contractOf('WorkspaceIndex'),
      [file('.evidence/markdown.json'), file('.evidence/INDEX.md')],
    ),
    deliver(
      'workspace.agents',
      'agents',
      'pipeline.renderAgentsEntryBlock',
      [contractOf('WorkspaceIndex')],
      contractOf('ManagedAgentEntries'),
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
      contractOf('ModelDiagnostics'),
    ),
    verify(
      'managed-artifacts',
      ['contract'],
      'pipeline.verifyWorkspaceDeliverables',
      [fm, contractOf('PublishedAssets')],
      'always',
      ['verify.model-check'],
      'K2.1',
      contractOf('DeliverableDifferences'),
    ),
    verify(
      'api-compatibility',
      ['contract'],
      'cli.diff.oasdiff',
      [api, contractOf('BaselineApiContract')],
      'baseline-policy',
      ['verify.managed-artifacts'],
      'K2.1',
      contractOf('ApiCompatibilityFindings'),
    ),
    verify(
      'acceptance',
      ['acceptance', 'regression', 'dod'],
      'acceptance.playwright',
      [plan, contractOf('AuthorizedTarget'), contractOf('ExecutionIdentity')],
      'acceptance-selection',
      [],
      'K2.1',
      report,
      {
        kind: 'validator',
        input: contractOf('NativeAcceptanceObservation'),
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
      'cli.schemathesis',
      [api, contractOf('AuthorizedTarget')],
      'authorized-target',
      [],
      'K2.1',
      contractOf('SchemathesisReport'),
    ),
    verify(
      'implementation-assets',
      ['implementation-assets'],
      'implementation-assets',
      [fm, api, plan, contractOf('ImplementationManifest')],
      'always',
      [],
      'P3',
      report,
      {
        kind: 'validator',
        input: contractOf('ImplementationPublication'),
        capabilities: ['publication.integrity'],
        outputPaths: [],
        dependencies: ['bruno', 'implementation-slices'],
        authorized: false,
      },
    ),
    verify(
      'report',
      [...verificationStages],
      'verification.report',
      [contractOf('VerificationObservations')],
      'always',
      [],
      'T1',
    ),
    formatReport('json', 'runtime.acceptanceReportJson', contractOf('JSON')),
    formatReport('markdown', 'runtime.markdownReport', contractOf('Markdown')),
    formatReport('junit', 'runtime.junitReport', contractOf('JUnitXML')),
    formatReport(
      'terminal',
      'runtime.trafficLightReport',
      contractOf('TerminalText'),
    ),
    formatReport(
      'json',
      'verification.json',
      contractOf('JSON'),
      'verification-result',
      'T1',
    ),
    formatReport(
      'markdown',
      'verification.markdown',
      contractOf('Markdown'),
      'verification-result',
      'T1',
    ),
    formatReport(
      'junit',
      'verification.junit',
      contractOf('JUnitXML'),
      'verification-result',
      'T1',
    ),
    formatReport(
      'sarif',
      'verification.sarif',
      sarif,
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
  implementationVersion = '1',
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
    product.implementation.version !== implementationVersion
  )
    throw new Error(
      `DEFAULT_PRODUCT_REGISTRATION: ${id} requires ${implementationId}@${implementationVersion}`,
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
