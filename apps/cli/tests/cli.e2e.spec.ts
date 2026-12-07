import { spawn, execFile } from 'node:child_process';
import { once } from 'node:events';
import {
  cpSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { selectAllRoutes } from '@evidence-poc/evidence-api/testing';
import { readModelDirectory } from '@evidence-poc/evidence-model-io';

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

it('watches a saved model and repairs a partial aggregate without touching blocked artifacts', async () => {
  const source = path.join(root, '.evidence/model');
  // Start the watcher with delivery outputs belonging only to this model.
  rmSync(path.join(root, '.evidence/delivery'), {
    recursive: true,
    force: true,
  });
  rmSync(source, { recursive: true });
  cpSync(
    path.join(repo, 'libs/evidence-api/tests/fixtures/full-lifecycle/fm'),
    source,
    { recursive: true },
  );
  const delivery = path.join(root, '.evidence/delivery');
  mkdirSync(delivery, { recursive: true });
  const selectionFile = path.join(delivery, 'selection.json');
  const select = (ids: string[]) =>
    writeFileSync(
      selectionFile,
      JSON.stringify({ schemaVersion: '1.0', selectedOptionalRouteIds: ids }),
    );
  const { document } = await readModelDirectory(source);
  select(selectAllRoutes(document).selectedOptionalRouteIds);
  const rulesDir = path.join(source, 'rules');
  const rulePath = readdirSync(rulesDir)
    .map((file) => path.join(rulesDir, file))
    .find(
      (file) =>
        JSON.parse(readFileSync(file, 'utf8')).contextRef ===
        'b42f9151-623d-5450-b4a0-8d9713d923bf',
    );
  if (!rulePath) throw new Error('Missing procurement rule in the fixture');
  const original = readFileSync(rulePath, 'utf8');
  const writeRule = (content: string) => {
    const staging = `${rulePath}.tmp`;
    writeFileSync(staging, content);
    renameSync(staging, rulePath);
  };
  const aggregate = path.join(root, '.evidence/delivery/openapi.json');
  const local = path.join(
    root,
    '.evidence/delivery/contexts/b42f9151-623d-5450-b4a0-8d9713d923bf/openapi.json',
  );
  const child = spawn(process.execPath, [cli, 'export', '--watch'], {
    cwd: root,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (chunk) => {
    output += String(chunk);
  });
  child.stderr.on('data', (chunk) => {
    output += String(chunk);
  });
  // Each sync waits for two stable reads and then projects and publishes the contracts.
  const syncTimeout = 8_000;
  const expectAggregate = (state: string) =>
    expect
      .poll(
        () => {
          try {
            const { contexts } = JSON.parse(
              readFileSync(
                path.join(root, '.evidence/delivery/delivery-status.json'),
                'utf8',
              ),
            );
            return contexts.some(
              ({ status }: { status: string }) => status === 'blocked',
            )
              ? 'partial'
              : 'complete';
          } catch {
            return undefined;
          }
        },
        { timeout: syncTimeout, message: `Waiting for ${state} aggregate` },
      )
      .toBe(state);
  try {
    await expectAggregate('complete');
    const previous = readFileSync(local);
    writeRule(JSON.stringify({ ...JSON.parse(original), expression: '(' }));
    await expectAggregate('partial');
    expect(readFileSync(local)).toEqual(previous);
    writeRule(original);
    await expectAggregate('complete');
    select([]);
    await expect
      .poll(() => JSON.parse(readFileSync(aggregate, 'utf8')).paths, {
        timeout: syncTimeout,
      })
      .toEqual({});
  } catch (error) {
    throw new Error(`Context watcher failed: ${output}`, { cause: error });
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const exit = once(child, 'exit');
      child.kill('SIGTERM');
      await exit;
    }
  }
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
