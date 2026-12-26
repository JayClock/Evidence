import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { beforeAll, expect, it, onTestFinished } from 'vitest';
import {
  acceptancePlanDigest,
  buildAcceptancePlan,
  type AcceptancePlan,
} from '@evidence/acceptance-compiler';
import {
  defaultProductInventory,
  generateDefaultProductInventorySchema,
} from '@evidence/acceptance-compiler/products';
import {
  buildVerificationPlan,
  generateValidationReportSchema,
  generateVerificationPlanSchema,
  readValidationReport,
  readVerificationPlan,
  verificationPlanDigest,
} from '@evidence/acceptance-compiler/verification';
import { buildDelivery } from '@evidence/api';
import {
  apiContractOf,
  bindOpenApiOperations,
  projectApiOpenApi,
  readApiContract,
  readOpenApiOperationBindings,
} from '@evidence/api/delivery';
import {
  buildFmCheckReport,
  createDomainGraph,
  digestOf,
  evaluateModelCheck,
  generateModelCheckEvaluationSchema,
  generateModelCheckSchema,
  generateSemanticResultSchema,
  modelCheckOf,
  readModelCheck,
  readModelCheckEvaluation,
  readSemanticResult,
  readSemanticTermKey,
  semanticQueryOf,
  semanticTermKey,
} from '@evidence/model-core';
import { prettyCanonicalJson } from '@evidence/schema';
import {
  generateProjectionResultSchema,
  readProjectionResult,
} from '../../src/implementationContracts.js';
import { projectBrunoImplementation } from '../../src/extensions.js';
import { prepareAcceptancePlan } from '../../src/runner/index.js';
import { renderAcceptanceManifest } from '../../src/renderers/suiteRenderer.js';
import { parseSuite } from '../../src/suite/schema.js';
import { acceptanceValidationReport } from '../../src/runner/acceptanceValidationReport.js';
import {
  loadExample,
  loadPaymentFixture,
} from '../support/fulfillmentExamples.js';
import {
  paymentProfiles,
  startPaymentServer,
} from '../support/paymentServer.mjs';

function roundTrip<T>(
  owner: string,
  name: string,
  sample: T,
  generated?: object,
): T {
  const file = new URL(
    `../../../${owner}/schemas/${name}.schema.json`,
    import.meta.url,
  );
  const bytes = readFileSync(file, 'utf8');
  if (generated) expect(bytes).toBe(`${JSON.stringify(generated, null, 2)}\n`);
  const ajv = new Ajv2020({ strict: false });
  addFormats.default(ajv);
  const json = ajv.compile(JSON.parse(bytes));
  const restored = JSON.parse(prettyCanonicalJson(sample)) as T;
  expect(json(restored), JSON.stringify(json.errors)).toBe(true);
  expect(json({ ...restored, data: null })).toBe(false);
  expect(restored).toEqual(sample);
  return restored;
}

type Example = Awaited<ReturnType<typeof loadExample>>;
let example: Example;
let plan: AcceptancePlan;
beforeAll(async () => {
  example = await loadExample('commodity-rfp');
  plan = parseSuite(
    renderAcceptanceManifest(
      buildAcceptancePlan(
        example.document,
        example.projection,
        { kind: 'workspace' },
        example.deliveryPolicy,
      ),
    ),
  );
});

it('round-trips the bundled default product inventory through the published schema', () => {
  const wire = readFileSync(
    new URL(
      '../../../evidence-acceptance-compiler/schemas/default-product-inventory.json',
      import.meta.url,
    ),
    'utf8',
  );
  const inventory = roundTrip(
    'evidence-acceptance-compiler',
    'default-product-inventory',
    defaultProductInventory,
    generateDefaultProductInventorySchema(),
  );
  expect(wire).toBe(prettyCanonicalJson(inventory));
});

it('rejects version pollution and unknown fields in the default product inventory', () => {
  const validate = new Ajv2020({ strict: false }).compile(
    generateDefaultProductInventorySchema(),
  );
  const inventory = defaultProductInventory;
  expect(validate(inventory)).toBe(true);
  expect(validate({ ...inventory, schemaVersion: 1 })).toBe(false);
  expect(validate({ ...inventory, unknown: true })).toBe(false);
  for (const [id, change] of [
    [
      'bruno.collection',
      { inputs: [{ kind: 'AcceptancePlan', version: '1' }] },
    ],
    [
      'bruno.collection',
      { output: { kind: 'ProjectionResult', version: '1' } },
    ],
    ['openapi.single', { output: { kind: 'OpenAPI' } }],
  ] as const) {
    const products = inventory.products.map((product) =>
      product.id === id ? { ...product, ...change } : product,
    );
    expect(validate({ ...inventory, products })).toBe(false);
  }
});

it('round-trips the real FM check, evaluation, semantic query, API and Bruno results', () => {
  const { document, snapshot, deliveryPolicy } = example;
  const { report } = buildFmCheckReport({ model: document });
  const modelCheck = roundTrip(
    'evidence-model-core',
    'model-check',
    modelCheckOf(report, document.manifest.id),
    generateModelCheckSchema(),
  );
  expect(readModelCheck(modelCheck)).toEqual(modelCheck);
  expect(() => readModelCheck({ ...modelCheck, schemaVersion: 2 })).toThrow(
    'MODEL_CHECK_SHAPE',
  );
  expect(() =>
    readModelCheck({
      ...modelCheck,
      source: { ...modelCheck.source, modelDigest: digestOf('wrong snapshot') },
    }),
  ).toThrow('MODEL_CHECK_SOURCE');
  const evaluation = roundTrip(
    'evidence-model-core',
    'model-check-evaluation',
    evaluateModelCheck(modelCheck),
    generateModelCheckEvaluationSchema(),
  );
  expect(readModelCheckEvaluation(evaluation)).toEqual(evaluation);
  expect(() =>
    readModelCheckEvaluation({ ...evaluation, schemaVersion: 2 }),
  ).toThrow('MODEL_CHECK_EVALUATION_SHAPE');
  const entity = document.entities.find(
    (item) => item.category === 'evidence',
  )!;
  const query = semanticQueryOf(createDomainGraph(document), plan.source);
  const semantic = roundTrip(
    'evidence-model-core',
    'semantic-result',
    query({ kind: 'object', entityId: entity.id }, 0),
    generateSemanticResultSchema(),
  );
  expect(readSemanticResult(semantic)).toEqual(semantic);
  const ruleEvidence = query({ kind: 'rule', ruleId: 'rule.order-total' });
  expect(ruleEvidence.data).toMatchObject({
    coverage: 'complete',
    reads: expect.arrayContaining([
      expect.objectContaining({
        attribute: 'quantity',
        evidence: { file: expect.any(String), pointer: '#/expression' },
      }),
    ]),
    writes: [
      expect.objectContaining({
        attribute: 'total_amount_minor',
        evidence: { file: expect.any(String), pointer: '#/target' },
      }),
    ],
  });
  if (ruleEvidence.data.status !== 'found')
    throw new Error('Missing order total rule');
  const invalidEvidence = structuredClone(ruleEvidence);
  if (invalidEvidence.data.status !== 'found')
    throw new Error('Missing cloned rule');
  invalidEvidence.data.reads[0]!.evidence.pointer = '#/trigger';
  expect(() => readSemanticResult(invalidEvidence)).toThrow(
    'SEMANTIC_RESULT_FIELD_EVIDENCE',
  );
  const total = {
    kind: 'field',
    entityId: '58bdffd7-04fb-5037-9f60-d1ae62f1a4d5',
    attribute: 'total_amount_minor',
  } as const;
  expect(query(total).data).toMatchObject({
    fieldSource: {
      kind: 'derived',
      direction: 'write',
      ruleId: 'rule.order-total',
    },
  });
  const orderTotal = document.rules.find(
    ({ id }) => id === 'rule.order-total',
  )!;
  const duplicateRuleQuery = semanticQueryOf(
    createDomainGraph({
      ...document,
      rules: [...document.rules, { ...orderTotal, expression: '0' }],
    }),
  );
  expect(
    duplicateRuleQuery({ kind: 'rule', ruleId: orderTotal.id }).data,
  ).toMatchObject({ status: 'ambiguous', code: 'SEMANTIC_TARGET_AMBIGUOUS' });
  expect(duplicateRuleQuery(total).data).toMatchObject({
    status: 'found',
    fieldSource: {
      kind: 'unresolved',
      reason: 'Derivation rule identity is ambiguous',
      ruleId: orderTotal.id,
    },
  });
  expect(semantic.data).toMatchObject({
    target: { entityId: entity.id },
    omittedRelationships: expect.any(Number),
  });
  expect(query({ kind: 'object', entityId: entity.label }).data).toMatchObject({
    code: 'SEMANTIC_TARGET_MISSING',
  });
  const field = {
    kind: 'field',
    entityId: entity.id,
    attribute: entity.attributes![0]!.name,
  } as const;
  expect(readSemanticTermKey(semanticTermKey(field))).toEqual(field);
  expect(() => readSemanticTermKey('["field","id","name","extra"]')).toThrow(
    'SEMANTIC_TERM_KEY',
  );
  expect(
    query({ ...field, attribute: `${field.attribute}_renamed` }).data,
  ).toMatchObject({
    code: 'SEMANTIC_TARGET_MISSING',
  });
  const duplicate = { ...document, entities: [...document.entities, entity] };
  expect(
    semanticQueryOf(createDomainGraph(duplicate))({
      kind: 'object',
      entityId: entity.id,
    }).data,
  ).toMatchObject({ code: 'SEMANTIC_TARGET_AMBIGUOUS' });
  expect(() => readSemanticResult({ ...semantic, schemaVersion: 3 })).toThrow(
    'SEMANTIC_RESULT_SHAPE',
  );
  const api = roundTrip(
    'evidence-api',
    'api-contract',
    apiContractOf(document, snapshot, deliveryPolicy, plan.source),
  );
  expect(readApiContract(api)).toEqual(api);
  expect(projectApiOpenApi(api)).toEqual(snapshot.openapi);
  expect(() => readApiContract({ ...api, schemaVersion: 2 })).toThrow(
    'API_CONTRACT_SHAPE',
  );
  expect(() => projectApiOpenApi({ ...api, schemaVersion: 2 })).toThrow(
    'API_CONTRACT_SHAPE',
  );
  expect(() =>
    readApiContract({
      ...api,
      data: { ...api.data, routes: [...api.data.routes, api.data.routes[0]] },
    }),
  ).toThrow('API_CONTRACT_OPERATION');
  const bindings = roundTrip(
    'evidence-api',
    'openapi-operation-bindings',
    bindOpenApiOperations(api, snapshot.openapi),
  );
  expect(readOpenApiOperationBindings(bindings, api, snapshot.openapi)).toEqual(
    bindings,
  );
  expect(() =>
    readOpenApiOperationBindings(
      { ...bindings, schemaVersion: 2 },
      api,
      snapshot.openapi,
    ),
  ).toThrow('OPENAPI_BINDINGS_SHAPE');
  for (const $ref of [
    '#/components/schemas/Missing',
    'external.json#/schemas/Result',
  ]) {
    const invalid = structuredClone(snapshot.openapi);
    Object.assign(invalid.components.schemas, { Invalid: { $ref } });
    expect(() => bindOpenApiOperations(api, invalid)).toThrow(
      'OPENAPI_BINDINGS_REFERENCE',
    );
  }
  const forged = structuredClone(bindings);
  forged.data.operations[0]!.pointer = '#/paths/~1mismatched/get';
  expect(() =>
    readOpenApiOperationBindings(forged, api, snapshot.openapi),
  ).toThrow('OPENAPI_BINDINGS_IDENTITY');
  const projected = roundTrip(
    'evidence-acceptance',
    'projection-result',
    projectBrunoImplementation(plan, snapshot),
    generateProjectionResultSchema(),
  );
  expect(readProjectionResult(projected, plan)).toEqual(projected);
  expect(() =>
    readProjectionResult({ ...projected, schemaVersion: 2 }, plan),
  ).toThrow('PROJECTION_RESULT_SHAPE');
  expect(() =>
    readProjectionResult(projected, {
      ...plan,
      source: { ...plan.source, policyDigest: digestOf('another policy') },
    }),
  ).toThrow('PROJECTION_RESULT_SOURCE');
  const swappedRequests = structuredClone(projected);
  const runnable = swappedRequests.data.binding.data.flows.find(
    ({ entry }) =>
      entry.status === 'available' && entry.requestFiles.length > 1,
  );
  if (runnable?.entry.status !== 'available')
    throw new Error('Expected an ordered Bruno prefix');
  [runnable.entry.requestFiles[0], runnable.entry.requestFiles[1]] = [
    runnable.entry.requestFiles[1]!,
    runnable.entry.requestFiles[0]!,
  ];
  expect(() => readProjectionResult(swappedRequests, plan)).toThrow(
    'BRUNO_BINDING_OCCURRENCE',
  );

  const missingAsset = structuredClone(projected);
  delete missingAsset.data.files['bruno.json'];
  expect(() => readProjectionResult(missingAsset, plan)).toThrow(
    'BRUNO_BINDING_FILE: bruno.json',
  );
  const alienObligation = structuredClone(projected);
  const step = alienObligation.data.binding.data.flows
    .flatMap(({ steps }) => steps)
    .find(({ unsupported }) => unsupported.length)!;
  const original = step.unsupported[0]!;
  step.unsupported[0] = 'no-such-obligation';
  expect(() => readProjectionResult(alienObligation, plan)).toThrow(
    'BRUNO_BINDING_OBLIGATION',
  );
  step.unsupported[0] = original;
  step.obligations.push('no-such-obligation');
  expect(() => readProjectionResult(alienObligation, plan)).toThrow(
    'BRUNO_BINDING_OBLIGATION',
  );
}, 15_000);

it('requires an explicit bearer policy and exact capability binding fields in both API readers', () => {
  const { document, deliveryPolicy } = example;
  const policy = {
    ...deliveryPolicy,
    auth: { ...deliveryPolicy.auth, scheme: 'bearer' as const },
  };
  const delivery = buildDelivery(document, policy);
  const api = apiContractOf(document, delivery, policy);
  const ajv = new Ajv2020({ strict: false });
  addFormats.default(ajv);
  const validate = ajv.compile(
    JSON.parse(
      readFileSync(
        new URL(
          '../../../evidence-api/schemas/api-contract.schema.json',
          import.meta.url,
        ),
        'utf8',
      ),
    ),
  );
  expect(validate(api)).toBe(true);
  const missingAuth = structuredClone(api);
  const protectedRoute = missingAuth.data.routes.find(
    ({ requiresAuth }) => requiresAuth,
  )!;
  Reflect.deleteProperty(protectedRoute, 'requiresAuth');
  expect(validate(missingAuth)).toBe(false);
  expect(() => projectApiOpenApi(missingAuth)).toThrow(
    /API_CONTRACT_SHAPE.*requiresAuth/,
  );

  const unknownBindingField = structuredClone(api);
  const capabilityRoute = unknownBindingField.data.routes.find(
    ({ capabilities }) => capabilities.length,
  )!;
  expect(JSON.stringify(capabilityRoute.capabilities)).toBe(
    JSON.stringify(
      delivery.routes.find(({ id }) => id === capabilityRoute.id)!.capabilities,
    ),
  );
  Object.assign(capabilityRoute.capabilities[0]!.bindings[0]!, { extra: true });
  expect(validate(unknownBindingField)).toBe(false);
  expect(() => readApiContract(unknownBindingField)).toThrow(
    /API_CONTRACT_SHAPE.*bindings.*extra/,
  );
});

it('freezes the selected flow and rejects evidence reuse after a clock override', async () => {
  const { document, projection, deliveryPolicy, snapshot, flow } =
    await loadPaymentFixture();
  const plan = buildAcceptancePlan(
    document,
    projection,
    undefined,
    deliveryPolicy,
  );
  const authProfiles = paymentProfiles();
  const reference = await startPaymentServer('none', {
    strictAuth: true,
    idempotency: true,
  });
  onTestFinished(reference.close);
  const options = {
    current: { plan, openApi: snapshot.openapi },
    suitePath: 'acceptance',
    targetUrl: reference.url,
    authProfiles,
    exactFlowId: 'payment',
    tiers: [flow('payment').tier],
  };
  const selectedTiers = [...options.tiers];
  const pending = prepareAcceptancePlan(options);
  options.exactFlowId = 'another-flow';
  options.tiers.length = 0;
  const prepared = await pending;
  expect(prepared.verificationPlan.data.scope).toMatchObject({
    exactFlowId: 'payment',
    tiers: selectedTiers,
  });
  const obligations = plan.data.obligations.filter(
    ({ flowId }) => flowId === 'payment',
  );
  expect(
    prepared.verificationPlan.data.tasks.find(
      ({ taskId }) => taskId === 'acceptance',
    )?.obligations,
  ).toEqual(obligations.map(({ obligationId }) => obligationId));
  const report = await prepared.execute();
  expect(new Set(report.steps.map(({ flow }) => flow))).toEqual(
    new Set(['payment']),
  );
  expect(report.validation.data.conclusion).toBe('passed');

  const later = await prepareAcceptancePlan({
    ...options,
    exactFlowId: 'payment',
    tiers: selectedTiers,
    asOf: '2026-02-01T00:00:00.000Z',
  });
  expect(later.verificationPlan.data.tasks).toEqual(
    prepared.verificationPlan.data.tasks,
  );
  expect(later.selectionDigest).not.toBe(prepared.selectionDigest);
  const {
    planDigest: verificationDigest,
    runId,
    startedAt,
  } = report.validation.data;
  expect(() =>
    acceptanceValidationReport(later.verificationPlan, obligations, {
      verificationDigest,
      runId,
      startedAt,
      report,
    }),
  ).toThrow('VALIDATION_REPORT_PLAN');
}, 15_000);

it('freezes real dependencies and obligations and rejects cross-plan evidence before publication', async () => {
  const candidate = {
    source: plan.source,
    inputDigest: acceptancePlanDigest(plan),
  };
  const target = 'http://localhost:8080';
  const authority = { candidate, authorizedTargets: new Set([target]) };
  const input = {
    stage: 'contract' as const,
    candidate,
    baselineRequired: false,
    target,
    scope: { selectionDigest: digestOf('contract gate') },
    policy: { allowPending: false, strictDrift: true, concurrency: 1 },
  };
  const contractGate = roundTrip(
    'evidence-acceptance-compiler',
    'verification-plan',
    buildVerificationPlan(input, authority),
    generateVerificationPlanSchema(),
  );
  expect(readVerificationPlan(contractGate, authority)).toEqual(contractGate);
  expect(contractGate.data.tasks.map(({ taskId }) => taskId)).toEqual([
    'model-check',
    'managed-artifacts',
    'api-compatibility',
    'report',
  ]);
  const invalid = structuredClone(contractGate);
  invalid.data.tasks[0]!.requires.push('report');
  expect(() => readVerificationPlan(invalid, authority)).toThrow(
    'VERIFICATION_PLAN_CYCLE',
  );
  expect(() =>
    readVerificationPlan({ ...contractGate, schemaVersion: 2 }, authority),
  ).toThrow('VERIFICATION_PLAN_SHAPE');
  expect(() =>
    readVerificationPlan(contractGate, {
      ...authority,
      authorizedTargets: new Set(),
    }),
  ).toThrow('VERIFICATION_PLAN_TARGET');
  const alien = {
    ...candidate,
    source: { ...candidate.source, modelId: 'other-model' },
  };
  expect(() =>
    buildVerificationPlan(
      { ...input, baseline: alien },
      { ...authority, baseline: alien },
    ),
  ).toThrow('VERIFICATION_PLAN_BASELINE');
  const malformed = structuredClone(plan);
  malformed.source.modelId = 'other-model';
  let preflight = 0;
  const prepareOptions = {
    current: { plan, openApi: example.snapshot.openapi },
    targetUrl: target,
    suitePath: 'acceptance',
    preflight: async () => {
      preflight++;
    },
  };
  await expect(
    prepareAcceptancePlan({
      ...prepareOptions,
      gate: 'regression',
      baseline: { plan: malformed },
    }),
  ).rejects.toThrow();
  await expect(
    prepareAcceptancePlan({
      ...prepareOptions,
      targetUrl: 'http://localhost:8080#unauthorized',
    }),
  ).rejects.toThrow('without credentials or fragment');
  expect(preflight).toBe(0);
  const obligation = plan.data.obligations.find(
    ({ assertion }) => assertion.kind === 'json-equal',
  )!;
  const verification = buildVerificationPlan(
    { ...input, stage: 'acceptance' },
    { ...authority, acceptanceObligations: [obligation.obligationId] },
  );
  // This transport double reports one observed assertion of the compiled real case.
  const observations = {
    verificationDigest: verificationPlanDigest(verification),
    runId: 'fixture-run',
    startedAt: '2026-01-01T00:00:00.000Z',
    report: {
      suitePath: 'acceptance',
      planDigest: candidate.inputDigest,
      targetUrl: target,
      passed: true,
      totalDurationMs: 0,
      steps: [
        {
          id: 'receipt',
          flow: obligation.flowId,
          name: obligation.occurrenceId,
          occurrenceId: obligation.occurrenceId,
          tier: 'smoke' as const,
          method: 'POST',
          url: target,
          passed: true,
          skipped: false,
          durationMs: 0,
          assertions: [
            {
              obligationId: obligation.obligationId,
              passed: true,
              path: 'jsonpath',
              expected: obligation.assertion.expected,
              actual: obligation.assertion.expected,
            },
          ],
        },
      ],
      tiers: {
        smoke: { passed: 1, failed: 0, skipped: 0, total: 1 },
        happy: { passed: 0, failed: 0, skipped: 0, total: 0 },
        rule_counterexample: { passed: 0, failed: 0, skipped: 0, total: 0 },
        derived_negative: { passed: 0, failed: 0, skipped: 0, total: 0 },
      },
    },
  };
  const report = acceptanceValidationReport(
    verification,
    [obligation],
    observations,
  );
  expect(report.data.evidence[0]).toMatchObject({ runId: observations.runId });
  expect(() => {
    report.data.evidence[0]!.runId = 'different-run';
  }).toThrow(TypeError);
  const restored = roundTrip(
    'evidence-acceptance-compiler',
    'validation-report',
    report,
    generateValidationReportSchema(),
  );
  expect(readValidationReport(restored, verification).data.conclusion).toBe(
    'passed',
  );
  expect(() =>
    readValidationReport({ ...restored, schemaVersion: 2 }, verification),
  ).toThrow('VALIDATION_REPORT_SHAPE');
  expect(() => readValidationReport(restored, contractGate)).toThrow(
    'VALIDATION_REPORT_PLAN',
  );
  expect(() =>
    readValidationReport(
      {
        ...restored,
        data: {
          ...restored.data,
          evidence: [...restored.data.evidence, ...restored.data.evidence],
        },
      },
      verification,
    ),
  ).toThrow('VALIDATION_REPORT_EVIDENCE');
  restored.data.evidence[0]!.planDigest = verificationPlanDigest(contractGate);
  expect(() => readValidationReport(restored, verification)).toThrow(
    'VALIDATION_REPORT_EVIDENCE',
  );
}, 15_000);
