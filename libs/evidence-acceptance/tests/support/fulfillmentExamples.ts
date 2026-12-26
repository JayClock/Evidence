import { fileURLToPath } from 'node:url';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, onTestFinished } from 'vitest';
import {
  buildDeliveryWithExamples,
  synthesizeReadStories,
} from '@evidence/api';
import { evaluateRuleOnExample } from '@evidence/cel';
import {
  workspaceConfigSchema,
  type WorkspaceConfig,
} from '@evidence/delivery-contracts';
import type { DomainModelDocument } from '@evidence/schema';
import {
  initializeWorkspace,
  readModelDirectory,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  writeWorkspaceConfig,
} from '@evidence/model-io';
import {
  buildAcceptancePlan,
  projectAcceptanceTests,
  projectCompiledExample,
  type AcceptanceFlow,
  type AcceptancePlan,
} from '@evidence/acceptance-compiler';
import { renderAcceptanceManifest } from '../../src/renderers/suiteRenderer.js';
import { readAcceptanceSuite } from '../../src/suite/io.js';
import { suiteManifest } from '../../src/suite/schema.js';

const workspaceFixtures = {
  'home-renovation': 'acceptance/home-renovation',
  procurement: 'acceptance/procurement',
  'procurement-deposit': 'acceptance/procurement-deposit',

  'column-subscription': 'regression/column-subscription',
  'commodity-rfp': 'regression/commodity-rfp',
  'freight-dispatch': 'regression/freight-dispatch',
  'lab-testing-commission': 'regression/lab-testing-commission',
  'multi-channel-retail': 'regression/multi-channel-retail',
  'order-evolution/v1': 'regression/order-evolution/v1',
  'order-evolution/v2': 'regression/order-evolution/v2',
  'shared-evidence-performance': 'models/shared-evidence-performance',
} as const;

export function exampleRoot(name: string) {
  if (!Object.hasOwn(workspaceFixtures, name))
    throw Error(`Unknown acceptance fixture: ${name}`);
  const relative = workspaceFixtures[name as keyof typeof workspaceFixtures];
  return fileURLToPath(
    new URL(
      `../../../evidence-model-core/tests/fixtures/${relative}`,
      import.meta.url,
    ),
  );
}

export async function readFixtureModel(name: string) {
  const root = exampleRoot(name);
  const source =
    name === 'shared-evidence-performance'
      ? root
      : join(root, '.evidence', 'model');
  const { document, issues } = await readModelDirectory(source);
  expect(issues).toEqual([]);
  expect(document.entities.length).toBeGreaterThan(0);
  if (
    workspaceFixtures[name as keyof typeof workspaceFixtures].startsWith(
      'regression/',
    )
  ) {
    const { delivery } = resolveWorkspaceConfig(readWorkspaceConfig(root));
    document.readStories = synthesizeReadStories(document, {
      exposeTopLevelCollections: delivery.hypermedia.exposeTopLevelCollections,
    });
  }
  return document;
}

export async function loadExample(name: string, config?: WorkspaceConfig) {
  const document = await readFixtureModel(name);
  const resolvedConfig = resolveWorkspaceConfig(
    config ?? readWorkspaceConfig(exampleRoot(name)),
  );
  const { delivery, acceptance } = resolvedConfig;
  // A delegated receipt only has a concrete value in the compiled journey.
  const { delivery: snapshot, value: projection } = buildDeliveryWithExamples(
    document,
    { policy: delivery },
    (candidate) => {
      const value = projectAcceptanceTests(
        document,
        candidate.routes,
        undefined,
        candidate.openapi,
        { delivery: candidate, execution: { auth: delivery.auth, acceptance } },
      );
      return { value, includeExample: projectCompiledExample(value) };
    },
  );
  expect(
    snapshot.diagnostics.filter(({ severity }) => severity === 'error'),
  ).toEqual([]);
  expect(snapshot.openapi.openapi).toBe('3.1.0');
  const { flows } = projection;
  expect(flows.some(({ origin }) => origin === 'authored')).toBe(true);
  const flow = (id: string) => {
    const chosen = flows.find((item) => item.id === id);
    if (!chosen)
      throw Error(`Missing flow ${id} in acceptance fixture ${name}`);
    return chosen;
  };
  const evaluate = (
    id: string,
    bindings: Record<string, unknown>,
    asOf: string,
  ) =>
    evaluateRuleOnExample(
      document,
      document.rules.find((rule) => rule.id === id)!,
      { bindings, asOf },
    );
  return {
    document,
    snapshot,
    projection,
    deliveryPolicy: delivery,
    config: resolvedConfig,
    flows,
    flow,
    evaluate,
  };
}

export const step = (flow: AcceptanceFlow, ref: string) =>
  flow.steps.find((item) => item.ref === ref)!;

const paymentConfig = workspaceConfigSchema.parse({
  delivery: {
    auth: { scheme: 'header' },
    idempotency: {
      collectionWriteMode: 'required',
      payloadMismatchStatus: 422,
    },
    cache: { etag: 'all-get' },
  },
  acceptance: {
    ownership: { mode: 'strict', rejectionStatus: 404 },
    verifyConditionalGet: true,
    singletonRaceConcurrency: 4,
  },
});

export function loadPaymentFixture() {
  return loadExample('procurement', paymentConfig);
}

export async function persistExamplePlan(plan: AcceptancePlan) {
  const suitePath = await mkdtemp(join(tmpdir(), 'evidence-example-plan-'));
  onTestFinished(() => rm(suitePath, { recursive: true, force: true }));
  await writeFile(
    join(suitePath, suiteManifest),
    renderAcceptanceManifest(plan),
  );
  return { suitePath, plan: await readAcceptanceSuite(suitePath) };
}

export async function prepareFixtureWorkspace(
  document: DomainModelDocument,
  config: WorkspaceConfig,
) {
  const workspaceRoot = await mkdtemp(
    join(tmpdir(), 'evidence-acceptance-model-'),
  );
  onTestFinished(() => rm(workspaceRoot, { recursive: true, force: true }));
  await initializeWorkspace(workspaceRoot, document);
  await writeWorkspaceConfig(workspaceRoot, config);
  return workspaceRoot;
}

export async function loadExamplePlan(name: string) {
  const example = await loadExample(name);
  const plan = buildAcceptancePlan(
    example.document,
    example.projection,
    undefined,
    example.deliveryPolicy,
  );
  const [workspaceRoot, published] = await Promise.all([
    prepareFixtureWorkspace(example.document, example.config),
    persistExamplePlan(plan),
  ]);
  return { ...example, workspaceRoot, ...published };
}
