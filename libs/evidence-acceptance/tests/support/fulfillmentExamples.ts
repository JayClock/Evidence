import { fileURLToPath } from 'node:url';
import { expect } from 'vitest';
import { buildDelivery } from '@evidence/api';
import { evaluateRuleOnExample } from '@evidence/cel';
import {
  readDeliverySelection,
  readModelDirectory,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
} from '@evidence/model-io';
import {
  projectAcceptanceTests,
  type AcceptanceFlow,
} from '@evidence/acceptance-compiler';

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
  const selection = readDeliverySelection(root);
  const { delivery, acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(root),
  );
  const snapshot = buildDelivery(document, selection, delivery);
  expect(
    snapshot.diagnostics.filter(({ severity }) => severity === 'error'),
  ).toEqual([]);
  expect(snapshot.openapi.openapi).toBe('3.1.0');
  const { flows } = projectAcceptanceTests(
    document,
    snapshot.routes,
    undefined,
    snapshot.openapi,
    { delivery: snapshot, execution: { auth: delivery.auth, acceptance } },
  );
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
  return { document, snapshot, flows, flow, evaluate };
}

export const step = (flow: AcceptanceFlow, ref: string) =>
  flow.steps.find((item) => item.ref === ref)!;
