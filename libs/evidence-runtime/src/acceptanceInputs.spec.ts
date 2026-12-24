import { createServer } from 'node:http';
import { once } from 'node:events';
import {
  mkdtempSync,
  mkdirSync,
  cpSync,
  rmSync,
  writeFileSync,
  readFileSync,
  appendFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { expect, it, onTestFinished } from 'vitest';
import { openWorkspace } from '@evidence/model-io';
import { digestOf } from '@evidence/model-core';
import { digestBytes, prettyCanonicalJson } from '@evidence/schema';
import {
  parseSuite,
  readAcceptanceSuite,
  suiteManifest,
} from '@evidence/acceptance';
import { acceptancePlanDigest } from '@evidence/acceptance-compiler';
import {
  readPublishedContract,
  deliveryStatusFile,
  openApiEntry,
  openApiFile,
  type DeliveryContract,
} from '@evidence/api';
import { acceptWorkspace } from './acceptance.js';
import { acceptanceInputs } from './acceptanceInputs.js';
import { deliverySource, deliverWorkspace } from './delivery.js';

async function fixture(mode: 'full' | 'tests' | 'model' = 'full') {
  const root = mkdtempSync(resolve(tmpdir(), 'acceptance-source-'));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  cpSync(
    resolve(
      import.meta.dirname,
      '../../evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
    ),
    resolve(root, '.evidence/model'),
    { recursive: true },
  );
  if (mode !== 'model')
    await deliverWorkspace(root, {
      openapi: mode === 'full',
      tests: true,
      overrides: { githubWorkflows: false },
    });
  return openWorkspace(root);
}

it('checks the complete disk plan and single OpenAPI independently of Bruno and the digest sidecar', async () => {
  const w = await fixture();

  const manifest = resolve(w.acceptance, suiteManifest);
  const current = await acceptanceInputs(w.root);
  writeFileSync(resolve(w.acceptance, 'collection.bru'), 'modified');
  rmSync(resolve(w.acceptance, 'evidence-output-digests.json'));
  await current.verify();
  expect(current.current.identity.contractMode).toBe('published');
  const diskPlan = parseSuite(readFileSync(manifest, 'utf8'));
  const equivalent = JSON.stringify(diskPlan, null, 2);
  writeFileSync(manifest, equivalent);
  const reformatted = (await acceptanceInputs(w.root)).current;
  expect(reformatted.identity).toEqual(current.current.identity);
  expect(reformatted.plan).toEqual(diskPlan);
  expect(reformatted.identity.suiteDigest).toBe(
    acceptancePlanDigest(diskPlan).slice('sha256:'.length),
  );
  for (const invalid of [
    { projection: diskPlan.data, stepDefinitions: [] },
    { ...diskPlan, schemaVersion: 2 },
    { ...diskPlan, data: { ...diskPlan.data, exampleValues: {} } },
    { ...diskPlan, data: { ...diskPlan.data, obligations: [] } },
  ]) {
    writeFileSync(manifest, JSON.stringify(invalid));
    await expect(acceptanceInputs(w.root)).rejects.toThrow(
      /^ACCEPTANCE_INPUT_INVALID: .*Run evidence export --tests/,
    );
  }
  const changed = structuredClone(diskPlan);
  const [original, sample] = Object.entries(changed.data.examples)[0]!;
  sample.value.total = 123;
  const replacement = digestOf(sample);
  changed.data.examples[replacement] = sample;
  delete changed.data.examples[original];
  for (const flow of changed.data.flows)
    for (const step of flow.steps)
      if (step.exampleRef === original) step.exampleRef = replacement;
  // This is valid plan data, but it was never generated from this model.
  expect(
    parseSuite(JSON.stringify(changed)).data.examples[replacement],
  ).toEqual(sample);
  writeFileSync(manifest, JSON.stringify(changed));
  await expect(acceptanceInputs(w.root)).rejects.toThrow(
    'ACCEPTANCE_INPUT_STALE',
  );
  writeFileSync(manifest, equivalent);
  const file = resolve(w.release, 'openapi.json');
  const edited = JSON.parse(readFileSync(file, 'utf8'));
  edited.info.description = 'edited';
  writeFileSync(file, JSON.stringify(edited));
  await expect(acceptanceInputs(w.root)).rejects.toThrow(
    'ACCEPTANCE_INPUT_STALE',
  );
  edited.paths = { '/orders': { $ref: './paths/orders.json' } };
  writeFileSync(file, JSON.stringify(edited));
  await expect(acceptanceInputs(w.root)).rejects.toThrow(
    'OPENAPI_SPLIT_OBSOLETE',
  );
  rmSync(file);
  await expect(acceptanceInputs(w.root)).rejects.toThrow(
    'OPENAPI_BASELINE_MISSING',
  );
}, 20000);

it('keeps development choices out of the acceptance configuration identity', async () => {
  const workspace = await fixture('tests');
  const before = (await acceptanceInputs(workspace.root)).current.identity;
  writeFileSync(
    workspace.config,
    JSON.stringify({
      delivery: {
        development: { mock: ['http', 'msw'], types: ['typescript'] },
      },
    }),
  );
  const after = (await acceptanceInputs(workspace.root)).current.identity;
  expect(after.configDigest).toBe(before.configDigest);
  expect(after.suiteDigest).toBe(before.suiteDigest);
}, 20000);

it('detects input changes between capture and handoff, including model-only baselines and tests-only workspaces', async () => {
  const [w, base] = await Promise.all([fixture('tests'), fixture('model')]);
  const inputs = await acceptanceInputs(w.root, base.root);
  expect(inputs.current.identity.contractMode).toBe('manifest');
  expect(inputs.baseline?.identity.contractMode).toBe('manifest');
  await inputs.verify();
  for (const file of [
    w.manifest,
    base.manifest,
    resolve(w.acceptance, suiteManifest),
  ]) {
    const content = readFileSync(file);
    appendFileSync(file, ' ');
    await expect(inputs.verify()).rejects.toThrow('ACCEPTANCE_INPUT_CHANGED');
    writeFileSync(file, content);
  }
  mkdirSync(base.acceptance, { recursive: true });
  const addedManifest = resolve(base.acceptance, suiteManifest);
  writeFileSync(addedManifest, JSON.stringify({ projection: { flows: [] } }));
  await expect(inputs.verify()).rejects.toThrow('ACCEPTANCE_INPUT_CHANGED');
  expect(readFileSync(addedManifest, 'utf8')).toContain('"projection"');
  rmSync(addedManifest);
  writeFileSync(w.config, '{"acceptance":{"timeoutMs":7000}}');
  await expect(inputs.verify()).rejects.toThrow('ACCEPTANCE_INPUT_CHANGED');
}, 20000);

it('checks generation under a second short read section before the first request', async () => {
  const w = await fixture();
  const { sourceDigest } = await deliverySource(w.root);
  let generation = 0;
  const inputs = await acceptanceInputs(w.root, undefined, {
    sourceDigest,
    isCurrent: () => true,
    publication: { read: (collect) => collect(++generation) },
  });
  expect(generation).toBe(1);
  expect(inputs.current.plan.source).toEqual(
    (await readAcceptanceSuite(w.acceptance)).source,
  );
  await expect(inputs.verify()).rejects.toThrow('ACCEPTANCE_INPUT_CHANGED');
  expect(generation).toBe(2);
}, 20000);

it('never sends HEAD if the final check sees replaced files, an expired session, or cancellation', async () => {
  const [w, base] = await Promise.all([fixture(), fixture('model')]);
  const { sourceDigest } = await deliverySource(w.root);
  const { data: suite } = await readAcceptanceSuite(w.acceptance);
  const methods: string[] = [];
  let insideRead = false;
  let callsInsideRead = 0;
  const server = createServer((request, response) => {
    if (insideRead) callsInsideRead++;
    methods.push(request.method!);
    if (request.method === 'HEAD') {
      rmSync(w.evidence, { recursive: true, force: true });
      rmSync(base.evidence, { recursive: true, force: true });
    }
    response.writeHead(503).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  onTestFinished(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No test server');
  const targetUrl = 'http://127.0.0.1:' + address.port;
  const profileToken = 'fixture-only-role-token';
  const authProfiles = {
    primary: Object.fromEntries(
      suite.flows.flatMap((flow) =>
        flow.steps.map((step) => [step.actingRoleRef, { token: profileToken }]),
      ),
    ),
  };
  let current = true;
  const run = (interpose: (pass: number) => void, signal?: AbortSignal) => {
    let pass = 0;
    return acceptWorkspace(w.root, {
      targetUrl,
      signal,
      gate: 'regression',
      baselineRoot: base.root,
      authProfiles,
      tiers: ['smoke'],
      binding: {
        sourceDigest,
        isCurrent: () => current,
        publication: {
          async read(collect) {
            insideRead = true;
            try {
              const result = await collect(1);
              interpose(++pass);
              return result;
            } finally {
              insideRead = false;
            }
          },
        },
      },
    });
  };
  mkdirSync(base.release, { recursive: true });
  writeFileSync(
    resolve(base.release, 'openapi.json'),
    JSON.stringify({
      openapi: '3.1.0',
      info: { title: 'Previous', version: '1' },
      paths: { '/orders': { $ref: './paths/orders.json' } },
    }),
  );
  await expect(run(() => undefined)).rejects.toThrow('OPENAPI_SPLIT_OBSOLETE');
  rmSync(base.release, { recursive: true });
  for (const file of [
    resolve(w.release, 'openapi.json'),
    base.manifest,
    resolve(w.acceptance, suiteManifest),
  ]) {
    const bytes = readFileSync(file);
    await expect(
      run((pass) => {
        if (pass === 1) appendFileSync(file, ' ');
      }),
    ).rejects.toThrow('ACCEPTANCE_INPUT_CHANGED');
    writeFileSync(file, bytes);
  }
  await expect(
    run((pass) => {
      if (pass === 2) current = false;
    }),
  ).rejects.toThrow('ACCEPTANCE_INPUT_CHANGED');
  current = true;
  const abort = new AbortController();
  await expect(
    run((pass) => {
      if (pass === 2) abort.abort(Error('cancelled before handoff'));
    }, abort.signal),
  ).rejects.toThrow('cancelled before handoff');
  expect(methods).toEqual([]);
  const report = await run(() => undefined);
  expect(methods).toEqual(['HEAD', 'POST']);
  expect(callsInsideRead).toBe(0);
  expect(report.input).toMatchObject({
    current: { sourceDigest, contractMode: 'published' },
    baseline: { contractMode: 'manifest' },
    executedSide: 'baseline',
  });
  expect(report.suites[0]?.steps[0]?.status).toBe(503);
  expect(report.suites[0]?.planDigest).toMatch(/^sha256:[a-f0-9]{64}$/);
  expect(report.passed).toBe(false);
  expect(JSON.stringify(report)).not.toContain(profileToken);
}, 30000);

it('preserves released deprecated operations for validation only and refuses unreviewed removals', async () => {
  const w = await fixture();
  const document = readPublishedContract(w.root) as unknown as DeliveryContract;
  const retired = '/retired';
  const entry = resolve(w.release, openApiEntry);
  const statusPath = resolve(w.release, deliveryStatusFile);
  const status = JSON.parse(readFileSync(statusPath, 'utf8'));
  const publish = (deprecated: boolean) => {
    document.paths[retired] = {
      get: {
        operationId: 'retiredOperation',
        deprecated,
        responses: { 200: { description: 'Previous endpoint' } },
      },
    };
    const { content } = openApiFile(document);
    writeFileSync(entry, content);
    status.outputs[openApiEntry] = digestBytes(content);
    writeFileSync(statusPath, prettyCanonicalJson(status));
  };
  publish(false);
  await expect(acceptanceInputs(w.root)).rejects.toThrow(
    'API_CONTRACT_STORY_REMOVED',
  );
  publish(true);
  const { current } = await acceptanceInputs(w.root);
  expect(current.openApi).toMatchObject({
    paths: { [retired]: { get: { deprecated: true } } },
  });
  expect(current.stubSource!.document.paths[retired]).toBeUndefined();
  const json = JSON.parse(readFileSync(entry, 'utf8'));
  json.paths[retired].$ref = 'https://example.invalid/remote.json';
  writeFileSync(entry, JSON.stringify(json));
  await expect(acceptanceInputs(w.root)).rejects.toThrow(
    'ACCEPTANCE_INPUT_INVALID',
  );
}, 20000);
