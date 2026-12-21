import { spawn, execFile } from 'node:child_process';
import { once } from 'node:events';
import {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  readAcceptanceSuite,
  validateImplementationManifest,
} from '@evidence/acceptance';
import { workspacePaths } from '@evidence/model-io';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const cli = path.join(repo, 'apps/cli/dist/cli.js');
let root: string;
beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'evidence-cli-e2e-'));
  cpSync(
    path.join(
      repo,
      'libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence',
    ),
    path.join(root, '.evidence'),
    { recursive: true },
  );
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

function invoke(args: string[]) {
  return new Promise<{ code: number; stdout: string; stderr: string }>(
    (resolve) => {
      const env: NodeJS.ProcessEnv = { ...process.env, NO_COLOR: '1' };
      delete env.FORCE_COLOR;
      execFile(
        process.execPath,
        [cli, ...args],
        { cwd: root, env, timeout: 15000 },
        (error, stdout, stderr) => {
          resolve({
            code: error ? (typeof error.code === 'number' ? error.code : 1) : 0,
            stdout,
            stderr,
          });
        },
      );
    },
  );
}

it('watches saved model and settings changes, preserving the last valid release and acceptance plan on errors', async () => {
  const workspace = workspacePaths(root);
  const writeAtomic = (file: string, content: string) => {
    const staging = `${file}.tmp`;
    writeFileSync(staging, content);
    renameSync(staging, file);
  };
  const rule = path.join(workspace.model, 'rules', 'rule--signing-check.json');
  const contract = JSON.parse(
    readFileSync(
      path.join(
        workspace.model,
        'entities',
        'evidence-contract--agreement.json',
      ),
      'utf8',
    ),
  );
  const release = path.join(workspace.release, 'openapi.json');
  const planFile = path.join(workspace.acceptance, 'evidence-acceptance.json');
  const implementation = path.join(
    workspace.delivery,
    'implementation',
    'manifest.json',
  );
  const protocol = path.join(
    workspace.delivery,
    'implementation',
    'protocol.json',
  );
  const child = spawn(process.execPath, [cli, 'export', '--watch'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const exited = once(child, 'exit');
  let output = '';
  child.stdout.on('data', (chunk) => {
    output += String(chunk);
  });
  child.stderr.on('data', (chunk) => {
    output += String(chunk);
  });
  const timeout = 8_000;
  const waitFor = (message: string) =>
    expect.poll(() => output, { timeout }).toContain(message);
  const sync = 'OpenAPI and acceptance synchronized';
  try {
    await waitFor(sync);
    const bruno = path.join(
      workspace.acceptance,
      readdirSync(workspace.acceptance, { recursive: true })
        .map(String)
        .find(
          (file) =>
            /[\\/]\d+-.*\.bru$/.test(file) &&
            readFileSync(
              path.join(workspace.acceptance, file),
              'utf8',
            ).includes('x-evidence-asof'),
        )!,
    );
    const snapshot = () =>
      [release, planFile, bruno, implementation, protocol].map((file) =>
        readFileSync(file, 'utf8'),
      );
    const previous = snapshot();
    const initialPlan = await readAcceptanceSuite(workspace.acceptance);
    expect(initialPlan).toMatchObject({
      kind: 'AcceptancePlan',
      schemaVersion: 1,
      data: { execution: { acceptance: { clockHeader: 'x-evidence-asof' } } },
    });
    expect(readFileSync(protocol, 'utf8')).toContain(
      '"asOf": "x-evidence-asof"',
    );

    output = '';
    writeAtomic(
      rule,
      // Block the first step so there is no executable prefix to publish.
      JSON.stringify({
        type: 'rule',
        id: 'rule.signing-check',
        kind: 'precondition',
        contextRef: contract.contextRef,
        trigger: { event: 'before_emit', subjectRef: contract.id },
        label: 'Signing check',
        description: 'Check the agreement before signing',
        bindings: { agreement: { ref: contract.id } },
        expression: '(',
        resultType: 'bool',
      }),
    );
    await waitFor('Delivery blocked:');
    expect(snapshot()).toEqual(previous);

    output = '';
    rmSync(rule);
    writeAtomic(
      workspace.manifest,
      JSON.stringify({
        ...JSON.parse(readFileSync(workspace.manifest, 'utf8')),
        name: 'Updated procurement',
      }),
    );
    await waitFor(sync);
    expect(readFileSync(release, 'utf8')).toContain('Updated procurement');
    const updatedPlan = await readAcceptanceSuite(workspace.acceptance);
    expect(updatedPlan.source.modelDigest).not.toBe(
      initialPlan.source.modelDigest,
    );
    expect(
      validateImplementationManifest(
        JSON.parse(readFileSync(implementation, 'utf8')),
      ).source,
    ).toEqual(updatedPlan.source);

    output = '';
    writeAtomic(
      workspace.config,
      JSON.stringify({
        acceptance: { clockHeader: 'x-test-clock' },
      }),
    );
    await waitFor(sync);
    expect(
      (await readAcceptanceSuite(workspace.acceptance)).data.execution
        .acceptance.clockHeader,
    ).toBe('x-test-clock');
    expect(readFileSync(protocol, 'utf8')).toContain('"asOf": "x-test-clock"');
    expect(readFileSync(bruno, 'utf8')).toContain('x-test-clock');

    output = '';
    writeFileSync(bruno, 'local changes');
    const beforeConflict = snapshot();
    writeAtomic(
      workspace.config,
      JSON.stringify({
        acceptance: { clockHeader: 'x-next-clock' },
      }),
    );
    await waitFor('Delivery failed:');
    expect(snapshot()).toEqual(beforeConflict);
  } catch (error) {
    throw new Error(`Delivery watcher failed: ${output}`, { cause: error });
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
      await exited;
    }
  }
  if (process.platform !== 'win32') expect(await exited).toEqual([143, null]);
}, 40_000);

describe('built evidence binary full lifecycle', () => {
  it('checks a model and exports its OpenAPI and Bruno flows from the project directory', async () => {
    const check = await invoke(['check', '--json']);
    expect(check.code, check.stderr).toBe(0);
    expect(JSON.parse(check.stdout).valid).toBe(true);
    const exported = await invoke(['export']);
    expect(exported.code, exported.stderr).toBe(0);
    expect(exported.stdout).toMatch(
      /Acceptance: [1-9]\d* flows, [1-9]\d* steps/,
    );
    expect(
      JSON.parse(
        readFileSync(
          path.join(root, '.evidence/delivery/release/openapi.json'),
          'utf8',
        ),
      ).openapi,
    ).toBe('3.1.0');
    expect(
      JSON.parse(
        readFileSync(
          path.join(root, '.evidence/acceptance/bruno.json'),
          'utf8',
        ),
      ).type,
    ).toBe('collection');
  });

  it('distinguishes an unknown baseline from a comparable model without publishing either side', async () => {
    const unknown = await invoke(['impact']);
    expect(unknown.code).toBe(1);
    expect(JSON.parse(unknown.stdout).status).toBe('unknown');
    const next = path.join(root, 'deposit');
    cpSync(
      path.join(
        repo,
        'libs/evidence-model-core/tests/fixtures/acceptance/procurement-deposit/.evidence/model',
      ),
      path.join(next, '.evidence/model'),
      { recursive: true },
    );
    const compared = await invoke([
      'impact',
      '--workspace',
      'deposit',
      '--baseline-workspace',
      '.',
    ]);
    expect(compared.code, compared.stderr).toBe(0);
    expect(JSON.parse(compared.stdout)).toMatchObject({
      status: 'comparable',
      direct: expect.arrayContaining([
        expect.objectContaining({ reason: 'added' }),
      ]),
    });
    for (const dir of [root, next]) {
      expect(existsSync(workspacePaths(dir).delivery)).toBe(false);
      expect(existsSync(workspacePaths(dir).acceptance)).toBe(false);
    }
  });
  it('reports a missing implementation card without writing and rebuilds it on export', async () => {
    const workspace = workspacePaths(root);
    const exported = await invoke(['export']);
    expect(exported.code, exported.stderr).toBe(0);
    const implementation = path.join(workspace.delivery, 'implementation');
    const manifestPath = path.join(implementation, 'manifest.json');
    const manifestBytes = readFileSync(manifestPath);
    const manifestMtime = statSync(manifestPath).mtimeMs;
    const manifest = validateImplementationManifest(
      JSON.parse(manifestBytes.toString('utf8')),
    );
    const card = path.join(implementation, manifest.data.slices[0]!.file);
    const original = readFileSync(card);
    rmSync(card);

    const missing = await invoke(['export', '--verify']);
    expect(missing.code, missing.stderr).toBe(1);
    expect(missing.stderr).toContain(`MISSING: ${path.relative(root, card)}`);
    expect(existsSync(card)).toBe(false);
    expect(readFileSync(manifestPath)).toEqual(manifestBytes);
    expect(statSync(manifestPath).mtimeMs).toBe(manifestMtime);
    expect(existsSync(path.join(workspace.acceptance, 'index'))).toBe(false);

    const regenerated = await invoke(['export']);
    expect(regenerated.code, regenerated.stderr).toBe(0);
    expect(readFileSync(card)).toEqual(original);
    const verified = await invoke(['export', '--verify']);
    expect(verified.code, verified.stderr).toBe(0);
  });

  it('reports invalid paths and parameters without false greens or broken JSON', async () => {
    for (const args of [
      ['check', 'missing.evidence.json', '--json'],
      ['test', '--json'],
      [
        'test',
        '--target',
        'http://localhost:8080',
        '--scenarios',
        'missing',
        '--json',
      ],
      ['export', '--out', 'bad', '--json'],
    ]) {
      const result = await invoke(args);
      expect(result.code).toBe(1);
      expect(JSON.parse(result.stdout)).toMatchObject({ passed: false });
      expect(result.stderr).toBe('');
    }
  });
});
