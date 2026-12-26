import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { once } from 'node:events';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, expect, it, onTestFinished, vi } from 'vitest';
import {
  readValidationReport,
  type VerificationPlan,
} from '@evidence/acceptance-compiler/verification';
import {
  deliveryStatusFile,
  openApiEntry,
  synthesizeReadStories,
} from '@evidence/api';
import {
  readModelRoot,
  readStableModelRoot,
  WORKSPACE_RELATIVE_PATHS as paths,
  workspacePaths,
  writeModelDirectory,
} from '@evidence/model-io';
import { digestBytes } from '@evidence/schema';
import { deliverWorkspace } from './delivery.js';
import { verifyContract } from './verificationContract.js';
import { verifyContractFuzz } from './verificationFuzz.js';
import { writeVerificationReports } from './verificationReports.js';

const fixtureDirectory = path.resolve(
  import.meta.dirname,
  '../../evidence-model-core/tests/fixtures/regression/order-evolution',
);
const openApiFile = `${paths.releaseDir}/${openApiEntry}`;
const implementationManifest = `${paths.implementationDir}/manifest.json`;
let scratch: string;
let published: string;

async function publishRelease(root: string, version: 'v1' | 'v2') {
  const { document, issues } = await readModelRoot(
    path.join(fixtureDirectory, version, paths.modelDir),
  );
  expect(issues).toEqual([]);
  document.readStories = synthesizeReadStories(document);
  await writeModelDirectory(workspacePaths(root).model, document);
  await deliverWorkspace(root, {});
}

beforeAll(async () => {
  scratch = mkdtempSync(path.join(tmpdir(), 'verification-contract-'));
  published = path.join(scratch, 'published');
  await publishRelease(published, 'v1');
});

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true });
});

function checkout(mode: 'full' | 'model' | 'empty' = 'full') {
  const root = mkdtempSync(path.join(scratch, 'checkout-'));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  if (mode === 'full') cpSync(published, root, { recursive: true });
  if (mode === 'model')
    cpSync(workspacePaths(published).model, workspacePaths(root).model, {
      recursive: true,
    });
  return root;
}

function compatibility(plan: VerificationPlan) {
  return plan.data.tasks.find(({ taskId }) => taskId === 'api-compatibility');
}

it('passes the two required read-only checks on a first release', async () => {
  const root = checkout();
  const { plan, validation } = await verifyContract(root, {});
  expect(compatibility(plan)).toMatchObject({
    applicability: 'not-applicable',
    required: false,
  });
  expect(validation.data).toMatchObject({
    completion: 'complete',
    conclusion: 'passed',
    coverage: { required: 2, executed: 2, passed: 2 },
    disposition: { allowContinue: true },
    items: [
      { taskId: 'model-check', observation: 'passed' },
      { taskId: 'managed-artifacts', observation: 'passed' },
    ],
  });
  expect(plan.data.candidate.source).toMatchObject({
    kind: 'workspace',
    modelDigest: (await readStableModelRoot(workspacePaths(root).model)).digest,
  });
  expect(
    readValidationReport(JSON.parse(JSON.stringify(validation)), plan),
  ).toEqual(validation);
});

it('only accepts an unused checkout as a first release when a baseline is optional', async () => {
  const baselineRoot = checkout('empty');
  mkdirSync(path.join(baselineRoot, paths.evidenceDir));
  const first = await verifyContract(published, { baselineRoot });
  expect(compatibility(first.plan)?.applicability).toBe('not-applicable');
  expect(first.validation.data.disposition.allowContinue).toBe(true);

  for (const input of [
    { baselineRoot, baselineRequired: true },
    { baselineRequired: true },
  ]) {
    const required = await verifyContract(published, input);
    expect(compatibility(required.plan)).toMatchObject({
      applicability: 'missing-input',
      required: true,
    });
    expect(required.validation.data).toMatchObject({
      conclusion: 'incomplete',
      coverage: { required: 3, executed: 2, passed: 2 },
      disposition: { allowContinue: false },
    });
    expect(required.validation.data.items[2]).toMatchObject({
      observation: 'missing',
      code: 'OPENAPI_BASELINE_MISSING',
    });
  }
}, 10_000);

it('blocks an existing model or a partial publication without an API baseline', async () => {
  const baselineRoot = checkout('model');
  for (const root of [baselineRoot, checkout('full')]) {
    rmSync(path.join(root, openApiFile), { force: true });
    const { plan, validation } = await verifyContract(published, {
      baselineRoot: root,
    });
    expect(compatibility(plan)).toMatchObject({
      applicability: 'missing-input',
      required: true,
    });
    expect(validation.data).toMatchObject({
      conclusion: 'incomplete',
      findings: [
        {
          taskId: 'api-compatibility',
          code: 'OPENAPI_BASELINE_MISSING',
        },
      ],
    });
  }
});

it('reports retired OpenAPI without probing a target or replacing historical reports', async () => {
  const candidate = checkout();
  const baseline = checkout();
  const entry = path.join(baseline, openApiFile);
  const owned = JSON.parse(readFileSync(entry, 'utf8'));
  const output = [
    path.join(workspacePaths(candidate).reports, 'contract.json'),
    path.join(workspacePaths(baseline).reports, 'contract-fuzz.json'),
    path.join(workspacePaths(baseline).reports, 'schemathesis.xml'),
  ];
  for (const file of output) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, path.basename(file));
  }
  let requests = 0;
  const server = createServer((_request, response) => {
    requests++;
    response.writeHead(503).end();
  });
  server.listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    const targetUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    for (const [document, code] of [
      [
        { ...owned, paths: { '/orders': { $ref: './paths/orders.json' } } },
        'OPENAPI_SPLIT_OBSOLETE',
      ],
      [{ ...owned, openapi: '3.0.3' }, 'OPENAPI_INVALID'],
    ] as const) {
      const legacy = JSON.stringify(document);
      writeFileSync(entry, legacy);
      const contract = await verifyContract(candidate, {
        baselineRoot: baseline,
      });
      const fuzz = await verifyContractFuzz(baseline, { targetUrl });
      expect(fuzz.schemathesis).toBeUndefined();
      for (const [root, result] of [
        [candidate, contract],
        [baseline, fuzz],
      ] as const) {
        expect(result.validation.data).toMatchObject({
          conclusion: 'error',
          disposition: { allowContinue: false },
          findings: expect.arrayContaining([expect.objectContaining({ code })]),
        });
        await writeVerificationReports(root, result);
      }
      expect(requests).toBe(0);
      expect(readFileSync(entry, 'utf8')).toBe(legacy);
      for (const file of output)
        expect(readFileSync(file, 'utf8')).toBe(path.basename(file));
    }
  } finally {
    await server[Symbol.asyncDispose]();
  }
});

it('blocks split OpenAPI and wrong checkouts without exposing raw input', async () => {
  const legacy = checkout();
  const openapi = path.join(legacy, openApiFile);
  const document = JSON.parse(readFileSync(openapi, 'utf8'));
  document.paths = { '/private': { $ref: './paths/private-credential.json' } };
  writeFileSync(openapi, JSON.stringify(document));

  const other = checkout();
  const workspace = workspacePaths(other);
  const manifest = JSON.parse(readFileSync(workspace.manifest, 'utf8'));
  manifest.id = 'other-model';
  writeFileSync(workspace.manifest, JSON.stringify(manifest));
  const statusFile = path.join(workspace.release, deliveryStatusFile);
  const status = JSON.parse(readFileSync(statusFile, 'utf8'));
  status.modelId = manifest.id;
  writeFileSync(statusFile, JSON.stringify(status));

  for (const [baselineRoot, code] of [
    [legacy, 'OPENAPI_SPLIT_OBSOLETE'],
    [other, 'API_MODEL_MISMATCH'],
    [published, 'BASELINE_IS_CANDIDATE'],
  ] as const) {
    const { plan, validation } = await verifyContract(published, {
      baselineRoot,
    });
    expect(compatibility(plan)).toMatchObject({
      applicability: 'missing-input',
      required: true,
    });
    expect(validation.data).toMatchObject({
      conclusion: 'error',
      disposition: { allowContinue: false },
    });
    expect(validation.data.findings).toEqual([
      expect.objectContaining({
        taskId: 'api-compatibility',
        code,
      }),
    ]);
    expect(validation.data.findings[0]).not.toHaveProperty('file');
    const output = JSON.stringify({ plan, validation });
    expect(output).not.toContain(scratch);
    expect(output).not.toContain('private-credential');
  }
}, 10_000);

it('blocks a modified baseline even when its replacement is valid OpenAPI', async () => {
  const baselineRoot = checkout();
  const file = path.join(baselineRoot, openApiFile);
  const bytes = readFileSync(file, 'utf8');
  writeFileSync(file, `${bytes}\n`);
  const { validation } = await verifyContract(published, { baselineRoot });
  expect(validation.data).toMatchObject({
    conclusion: 'error',
    findings: [
      {
        taskId: 'api-compatibility',
        code: 'OPENAPI_BASELINE_MODIFIED',
      },
    ],
  });
});

it('locates malformed model source without exposing the JSON parser message', async () => {
  const root = checkout('model');
  const file = `${paths.rulesDir}/invalid.json`;
  writeFileSync(path.join(root, file), '{"field":"private-malformed-source"');
  const { validation } = await verifyContract(root, {
    baselineRoot: published,
  });
  expect(validation.data).toMatchObject({
    conclusion: 'failed',
    coverage: { required: 3, executed: 1, passed: 0 },
    findings: [{ taskId: 'model-check', code: 'FM_SOURCE_INVALID', file }],
  });
  expect(JSON.stringify(validation)).not.toContain('private-malformed-source');
});

it('reports unresolved assumptions and stops before checking outputs or comparing the API', async () => {
  const root = checkout('model');
  const workspace = workspacePaths(root);
  const { document } = await readStableModelRoot(workspace.model);
  document.assumptions = [
    {
      type: 'assumption',
      id: 'assumption.review',
      category: 'rights_direction',
      status: 'ai_assumed',
      impact: 'medium',
      summary: 'private-review-details',
      rationale: 'Confirm responsibility',
      currentChoice: 'Current issuer',
      alternatives: [
        {
          id: 'other-issuer',
          label: 'Other issuer',
          businessEffect: 'Changes who issues the evidence',
        },
      ],
      targetRefs: [{ storyId: document.stories[0]!.id }],
    },
  ];
  await writeModelDirectory(workspace.model, document);
  const { validation } = await verifyContract(root, {
    baselineRoot: published,
  });
  expect(validation.data.items).toEqual([
    expect.objectContaining({
      taskId: 'model-check',
      observation: 'failed',
      code: 'ASSUMPTION_UNRESOLVED',
    }),
    expect.objectContaining({
      taskId: 'managed-artifacts',
      observation: 'skipped',
    }),
    expect.objectContaining({
      taskId: 'api-compatibility',
      observation: 'skipped',
    }),
  ]);
  expect(validation.data.findings).toEqual([
    expect.objectContaining({
      code: 'ASSUMPTION_UNRESOLVED',
      file: expect.stringMatching(/^\.evidence\/model\/assumptions\//),
    }),
  ]);
  expect(validation.data.coverage).toEqual({
    required: 3,
    executed: 1,
    passed: 0,
  });
  expect(JSON.stringify(validation)).not.toContain('private-review-details');
});

it('binds the actual candidate publication and locates the changed Bruno binding', async () => {
  const root = checkout();
  const before = await verifyContract(root, {});
  const binding = `${paths.acceptanceDir}/bruno-tool-binding.json`;
  for (const file of [binding, openApiFile]) {
    const target = path.join(root, file);
    writeFileSync(target, readFileSync(target, 'utf8') + '\n');
  }
  const after = await verifyContract(root, {});
  expect(after.plan.data.candidate.inputDigest).not.toEqual(
    before.plan.data.candidate.inputDigest,
  );
  expect(after.validation.data.findings).toContainEqual(
    expect.objectContaining({
      code: 'IMPLEMENTATION_ASSET_BYTES',
      file: binding,
    }),
  );
});

it('preserves managed drift and independent implementation findings without repairing files', async () => {
  const root = checkout();
  const manifest = path.join(root, implementationManifest);
  const inventory = JSON.parse(readFileSync(manifest, 'utf8'));
  const card = inventory.data.slices.shift().file;
  const cardFile = `${paths.implementationDir}/${card}`;
  rmSync(path.join(root, cardFile));
  const modified = JSON.stringify(inventory);
  writeFileSync(manifest, modified);

  const { plan, validation } = await verifyContract(root, {
    baselineRoot: published,
  });
  expect(compatibility(plan)?.requires).toEqual(['managed-artifacts']);
  expect(validation.data).toMatchObject({
    conclusion: 'failed',
    coverage: { required: 3, executed: 2, passed: 1 },
  });
  expect(validation.data.items[2]).toMatchObject({
    taskId: 'api-compatibility',
    observation: 'skipped',
  });
  expect(validation.data.findings).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        code: 'MANAGED_ARTIFACT_MISSING',
        file: cardFile,
      }),
      expect.objectContaining({
        code: 'IMPLEMENTATION_ASSET_MISSING',
        file: cardFile,
      }),
    ]),
  );
  expect(readFileSync(manifest, 'utf8')).toBe(modified);
  expect(() => readFileSync(path.join(root, cardFile))).toThrow('ENOENT');
});

it('applies the agent entry override while still checking the workspace index', async () => {
  const root = checkout('model');
  await deliverWorkspace(root, { overrides: { agentsMd: false } });
  expect(
    (await verifyContract(root, { agentsMd: false })).validation.data
      .conclusion,
  ).toBe('passed');
  rmSync(path.join(root, paths.indexFile));
  const { validation } = await verifyContract(root, { agentsMd: false });
  expect(validation.data.findings).toContainEqual(
    expect.objectContaining({
      code: 'MANAGED_ARTIFACT_MISSING',
      file: paths.indexFile,
    }),
  );
}, 10_000);

it('binds the actual baseline publication and runs native oasdiff after checking the candidate', async () => {
  const root = checkout();
  const result = await verifyContract(root, {
    baselineRoot: published,
    baselineRequired: true,
  });
  const bytes = readFileSync(path.join(published, openApiFile));
  expect(result.plan.data.baseline).toMatchObject({
    source: {
      kind: 'published',
      artifactDigest: `sha256:${digestBytes(bytes)}`,
    },
    inputDigest: `sha256:${digestBytes(bytes)}`,
  });
  expect(result.validation.data).toMatchObject({
    conclusion: 'passed',
    coverage: { required: 3, executed: 3, passed: 3 },
  });
  expect(result.validation.data.items[2]).toMatchObject({
    taskId: 'api-compatibility',
    observation: 'passed',
  });
});

it('records real native breaking findings from two independently generated releases', async () => {
  const baselineRoot = checkout('empty');
  await publishRelease(baselineRoot, 'v2');
  const { validation } = await verifyContract(published, { baselineRoot });
  expect(validation.data).toMatchObject({
    conclusion: 'failed',
    coverage: { required: 3, executed: 3, passed: 2 },
    disposition: { allowContinue: false },
  });
  expect(validation.data.items[2]).toMatchObject({
    taskId: 'api-compatibility',
    observation: 'failed',
    code: 'API_BREAKING_CHANGE',
  });
  expect(validation.data.findings).toContainEqual(
    expect.objectContaining({ taskId: 'api-compatibility', file: openApiFile }),
  );
});

it('records native execution failures without leaking the binary path', async () => {
  const root = checkout();
  vi.stubEnv(
    'EVIDENCE_OASDIFF_BIN',
    path.join(scratch, 'private-oasdiff-path'),
  );
  onTestFinished(() => {
    vi.unstubAllEnvs();
  });
  const { validation } = await verifyContract(root, {
    baselineRoot: published,
  });
  expect(validation.data).toMatchObject({
    conclusion: 'error',
    coverage: { required: 3, executed: 3, passed: 2 },
    disposition: { allowContinue: false },
  });
  expect(validation.data.items[2]).toMatchObject({
    taskId: 'api-compatibility',
    observation: 'error',
    code: 'OASDIFF_ERROR',
  });
  expect(JSON.stringify(validation)).not.toContain('private-oasdiff-path');
});
