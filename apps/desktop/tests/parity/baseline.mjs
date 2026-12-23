import assert from 'node:assert/strict';
import { spawnSync, execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  appendFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { copyFixture } from '../../scripts/recording/runtime/workspace.mjs';

const { values } = parseArgs({
  options: { baseline: { type: 'boolean' }, samples: { type: 'boolean' } },
});
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const sha = git('rev-parse', 'HEAD');
const id = randomUUID();
const out = resolve('dist/desktop-parity', sha, id);
mkdirSync(out, { recursive: true, mode: 0o700 });
console.log(out);
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
function tree(dir) {
  return Object.fromEntries(
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile())
      .map((f) => {
        const path = join(f.parentPath, f.name);
        return [
          path.slice(dir.length + 1).replaceAll('\\', '/'),
          hash(readFileSync(path)),
        ];
      })
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}
const manifest = {
  sha,
  id,
  platform: process.platform,
  arch: process.arch,
  node: process.version,
  pnpm: process.env.npm_config_user_agent,
  clock: '2026-03-31T10:00:00Z',
  commands: [],
  samples: [],
  status: 'running',
};
function save() {
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
}
function run(args, cwd, expected = 0) {
  const started = performance.now();
  const result = spawnSync(process.execPath, args, {
    cwd,
    encoding: 'utf8',
    timeout: 150000,
    maxBuffer: 32 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: '1' },
  });
  const elapsed = performance.now() - started;
  if (result.error) throw result.error;
  const { status, stdout, stderr } = result;
  const record = {
    args: args.map((s) => s.replace(out, '<run>')),
    status,
    elapsed,
    stdout: stdout.replaceAll(out, '<run>'),
    stderr: stderr.replaceAll(out, '<run>'),
  };
  manifest.commands.push(record);
  save();
  assert.equal(status, expected, JSON.stringify(record));
  return record;
}
const cli = resolve(
  process.env.EVIDENCE_INSTALLED_CLI ?? 'apps/cli/dist/cli.js',
);
manifest.cli = hash(readFileSync(cli));
const runCli = (cwd, ...args) => run([cli, ...args], cwd);
try {
  const project = await copyFixture(out, 'procurement');
  runCli(project, 'export');
  manifest.source = tree(project);
  const commands = [
    'init',
    'check',
    'story',
    'test',
    'export',
    'diff',
    'compile',
    'inspect',
    'lineage',
    'model',
    'assumption',
    'journey',
    'agent',
    'acp',
    'mcp',
    'app-server',
  ];
  const help = runCli(project, '--help').stdout;
  for (const name of commands) {
    assert(help.includes('  ' + name + ' '));
    runCli(project, name, '--help');
  }
  const inspect = JSON.parse(runCli(project, 'inspect', '--json').stdout);
  const check = JSON.parse(runCli(project, 'check', '--json').stdout);
  assert(check.valid && inspect.entities > 0);
  assert.equal(
    JSON.parse(
      run([cli, 'check', '--json', '--scope', 'not-an-id'], project, 1).stdout,
    ).passed,
    false,
  );
  const story = JSON.parse(runCli(project, 'story', '--format', 'json').stdout);
  assert(story.some(({ flowId }) => flowId === 'payment'));
  runCli(project, 'export', '--verify', '--strict');
  assert.deepEqual(tree(project), manifest.source);
  const contract = join(project, '.evidence/delivery/release/openapi.json');
  const original = readFileSync(contract, 'utf8');
  appendFileSync(contract, '\n');
  assert.match(
    run([cli, 'export', '--verify'], project, 1).stderr,
    /openapi\.json/,
  );
  assert.match(
    run([cli, 'export'], project, 1).stderr,
    /OPENAPI_BASELINE_MODIFIED/,
  );
  assert.equal(readFileSync(contract, 'utf8'), original + '\n');
  writeFileSync(contract, original);
  runCli(project, 'export');
  runCli(project, 'export', '--verify');
  assert.deepEqual(tree(project), manifest.source);
  if (values.samples) {
    for (let i = 0; i < 35; i++) {
      const { elapsed } = runCli(project, 'check', '--json');
      if (i >= 5) manifest.samples.push(elapsed);
    }
  }
  if (values.samples)
    writeFileSync(
      join(out, 'cli-samples.json'),
      JSON.stringify(
        {
          sha,
          id,
          platform: process.platform,
          arch: process.arch,
          cli: manifest.cli,
          samples: manifest.samples,
        },
        null,
        2,
      ),
    );
  const paired = join(out, 'paired');
  const smoke = run(
    [
      'apps/desktop/tests/packaged-smoke.mjs',
      '--check-build',
      '--paired-workspace',
      paired,
    ],
    process.cwd(),
  );
  for (const receipt of [
    'MCP bridge and model reads passed',
    'confirmation undone',
    'signing story undone and published routes protected',
    'signing story redone and delivery synced',
  ])
    assert(smoke.stdout.includes(receipt), receipt);
  const desktop = join(paired, 'workspace');
  manifest.desktop = tree(desktop);
  assert.equal(
    JSON.parse(runCli(desktop, 'inspect', '--json').stdout).modelName,
    'Smoke procurement',
  );
  const verify = run(
    [cli, 'export', '--verify'],
    desktop,
    values.baseline ? 1 : 0,
  );
  if (values.baseline)
    assert.deepEqual(verify.stderr.trim().split(/\r?\n/), [
      'MISSING: .evidence/INDEX.md',
      'MISSING: AGENTS.md (Evidence section)',
    ]);
  assert.deepEqual(tree(desktop), manifest.desktop);
  manifest.status = values.baseline ? 'recorded-with-known-drift' : 'passed';
} catch (error) {
  manifest.status = 'failed';
  throw error;
} finally {
  save();
}
