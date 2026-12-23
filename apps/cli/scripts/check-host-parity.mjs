import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execute, root } from './packages.mjs';

const fixture = path.join(
  root,
  'libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model',
);
const exportArgs = ['export', '--no-agents-md'];
const contract = '.evidence/delivery/release/openapi.json';

async function workspace(scratch, name) {
  const cwd = path.join(scratch, name, 'workspace');
  const home = path.join(scratch, name, 'home');
  const evidence = path.join(cwd, '.evidence');
  await mkdir(evidence, { recursive: true });
  await mkdir(home);
  await cp(fixture, path.join(evidence, 'model'), { recursive: true });
  const env = {
    ...process.env,
    HOME: home,
    USERPROFILE: home,
    APPDATA: home,
    XDG_CONFIG_HOME: home,
  };
  // Don't let a local preload or dependency override mask a broken package.
  delete env.NODE_OPTIONS;
  delete env.NODE_PATH;
  delete env.EVIDENCE_OASDIFF_BIN;
  return { cwd, env };
}

function cli(dir, name) {
  const entry = path.resolve(dir, 'dist/cli.js');
  return async ({ cwd, env }, args, context = '') => {
    try {
      const { stdout } = await execute(process.execPath, [entry, ...args], {
        cwd,
        env,
        timeout: 120_000,
        maxBuffer: 4 * 1024 * 1024,
      });
      return stdout;
    } catch (cause) {
      const details =
        cause.stderr?.trim() || cause.stdout?.trim() || cause.message;
      throw new Error(
        `${name}: ${args.join(' ')}${context} failed\n${details}`,
        {
          cause,
        },
      );
    }
  };
}

export async function checkHostParity(hostDir, installedCliDir) {
  const host = cli(hostDir, 'Desktop CLI host');
  const installed = cli(installedCliDir, 'Installed CLI');
  const scratch = await mkdtemp(path.join(tmpdir(), 'evidence-host-parity-'));
  try {
    const hostWorkspace = await workspace(scratch, 'desktop-host');
    const installedWorkspace = await workspace(scratch, 'installed-cli');

    const hostReport = JSON.parse(
      await host(hostWorkspace, ['check', '--json']),
    );
    const installedReport = JSON.parse(
      await installed(installedWorkspace, ['check', '--json']),
    );
    assert.equal(
      hostReport.valid,
      true,
      'Desktop CLI host model check was not valid',
    );
    assert.deepEqual(hostReport, installedReport, 'Model check reports differ');

    await host(hostWorkspace, exportArgs);
    await installed(installedWorkspace, exportArgs);

    async function matchingArtifact(file) {
      const hostBytes = await readFile(path.join(hostWorkspace.cwd, file));
      const installedBytes = await readFile(
        path.join(installedWorkspace.cwd, file),
      );
      assert.ok(
        hostBytes.equals(installedBytes),
        `Export bytes differ: ${file}`,
      );
      return JSON.parse(hostBytes.toString('utf8'));
    }

    const openapi = await matchingArtifact(contract);
    assert.ok(
      /^3\.1\./.test(openapi.openapi) &&
        Object.keys(openapi.paths ?? {}).length,
      'Expected an OpenAPI 3.1 contract with endpoints',
    );
    const plan = await matchingArtifact(
      '.evidence/acceptance/evidence-acceptance.json',
    );
    assert.ok(
      plan.kind === 'AcceptancePlan' &&
        plan.data?.flows?.some(({ steps }) =>
          steps.some(({ route }) => route?.method && route.path),
        ),
      'Expected an acceptance plan with HTTP steps',
    );

    const diffArgs = ['diff', contract, contract];
    await host(hostWorkspace, diffArgs);
    await installed(installedWorkspace, diffArgs);

    // Check all managed deliverables in both directions, not only the two JSON artifacts.
    const verifyArgs = [...exportArgs, '--verify'];
    await host(installedWorkspace, verifyArgs, ' on the installed CLI export');
    await installed(
      hostWorkspace,
      verifyArgs,
      ' on the Desktop CLI host export',
    );
  } finally {
    await rm(scratch, { recursive: true, force: true, maxRetries: 5 });
  }
}
