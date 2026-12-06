import { fileURLToPath } from 'node:url';
import { expect } from 'vitest';
import { buildDelivery } from '@evidence-poc/evidence-api';
import { evaluateRuleOnExample } from '@evidence-poc/evidence-cel';
import {
  readDeliverySelection,
  readModelDirectory,
} from '@evidence-poc/evidence-model-io';
import { projectAcceptanceTests } from '../../src/compiler/projectSuite.js';
import type { AcceptanceFlow } from '../../src/compiler/types.js';

export async function loadExample(name: string) {
  const { document, issues } = await readModelDirectory(
    fileURLToPath(
      new URL(`../../../../examples/${name}/.evidence/model`, import.meta.url),
    ),
  );
  expect(issues).toEqual([]);
  const selection = readDeliverySelection(
    fileURLToPath(new URL(`../../../../examples/${name}`, import.meta.url)),
  );
  const snapshot = buildDelivery(document, undefined, selection);
  expect(
    snapshot.diagnostics.filter(({ severity }) => severity === 'error'),
  ).toEqual([]);
  expect(snapshot.openapi.openapi).toBe('3.1.0');
  const { flows } = projectAcceptanceTests(
    document,
    snapshot.routes,
    undefined,
    snapshot.openapi,
    { delivery: snapshot },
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
