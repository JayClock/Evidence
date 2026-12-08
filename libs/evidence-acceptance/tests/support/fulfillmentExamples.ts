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

export async function loadExample(name: string) {
  const { document, issues } = await readModelDirectory(
    fileURLToPath(
      new URL(`../../../../examples/${name}/.evidence/model`, import.meta.url),
    ),
  );
  expect(issues).toEqual([]);
  const root = fileURLToPath(
    new URL(`../../../../examples/${name}`, import.meta.url),
  );
  const selection = readDeliverySelection(root);
  const { delivery, acceptance } = resolveWorkspaceConfig(
    readWorkspaceConfig(root),
  );
  const snapshot = buildDelivery(
    document,
    delivery.hypermediaFormat,
    selection,
    delivery,
  );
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
