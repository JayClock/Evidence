import { fileURLToPath } from 'node:url';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, onTestFinished } from 'vitest';
import { buildDeliveryWithExamples } from '@evidence/api';
import { evaluateRuleOnExample } from '@evidence/cel';
import {
  readModelDirectory,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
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

export function exampleRoot(name: string) {
  const relative =
    name === 'home-renovation'
      ? '../../../evidence-model-core/tests/fixtures/acceptance/home-renovation'
      : `../../../../examples/${name}`;
  return fileURLToPath(new URL(relative, import.meta.url));
}

export async function loadExample(name: string) {
  const root = exampleRoot(name);
  const { document, issues } = await readModelDirectory(
    `${root}/.evidence/model`,
  );
  expect(issues).toEqual([]);
  const { delivery, acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(root),
  );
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
  const flow = (id: string) => flows.find((item) => item.id === id)!;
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
    flows,
    flow,
    evaluate,
  };
}

export const step = (flow: AcceptanceFlow, ref: string) =>
  flow.steps.find((item) => item.ref === ref)!;

export async function persistExamplePlan(plan: AcceptancePlan) {
  const suitePath = await mkdtemp(join(tmpdir(), 'evidence-example-plan-'));
  onTestFinished(() => rm(suitePath, { recursive: true, force: true }));
  await writeFile(
    join(suitePath, suiteManifest),
    renderAcceptanceManifest(plan),
  );
  return { suitePath, plan: await readAcceptanceSuite(suitePath) };
}

export async function loadExamplePlan(name: string) {
  const example = await loadExample(name);
  const plan = buildAcceptancePlan(
    example.document,
    example.projection,
    undefined,
    example.deliveryPolicy,
  );
  return { ...example, ...(await persistExamplePlan(plan)) };
}
