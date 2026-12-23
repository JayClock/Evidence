import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, matchesGlob, relative, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const root = fileURLToPath(new URL('../../../../', import.meta.url));
const runner = join(root, 'apps/desktop/tests/parity/faults.mjs');

function expectArchivedFailure(t, script, error, env = process.env) {
  const result = spawnSync(process.execPath, [script], {
    cwd: root,
    env,
    encoding: 'utf8',
    timeout: 15_000,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, error);

  const archive = result.stdout.trim();
  const [sha, runId, ...extra] = relative(
    join(root, 'dist/desktop-parity'),
    archive,
  ).split(sep);
  assert.match(sha, /^[\da-f]{40}$/);
  assert.match(runId, /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/);
  assert.deepEqual(extra, []);
  t.after(() => rmSync(archive, { recursive: true, force: true }));
  const file = join(archive, 'faults.json');
  const report = JSON.parse(readFileSync(file, 'utf8'));
  assert.deepEqual(report, { sha, runs: [], status: 'failed' });

  const workflow = parse(
    readFileSync(join(root, '.github/workflows/desktop.yml'), 'utf8'),
  );
  const upload = workflow.jobs['desktop-build'].steps.find(
    (step) => step.with?.name === 'cli-desktop-parity',
  );
  assert.equal(upload.if, 'always()');
  const reportPath = relative(root, file).split(sep).join('/');
  assert.ok(
    upload.with.path
      .trim()
      .split(/\s+/)
      .some((glob) => matchesGlob(reportPath, glob)),
    `${reportPath} must match the CI upload paths`,
  );
}

test('CI can collect the SHA-stamped report when fault workspace setup fails', (t) => {
  const temporary = mkdtempSync(join(tmpdir(), 'evidence-parity-faults-test-'));
  t.after(() => rmSync(temporary, { recursive: true, force: true }));
  const missing = join(temporary, 'missing');
  expectArchivedFailure(t, runner, /ENOENT.*mkdtemp/, {
    ...process.env,
    TMPDIR: missing,
    TMP: missing,
    TEMP: missing,
  });
});

test('CI can collect the SHA-stamped report when the built RPC modules are missing', (t) => {
  const temporary = mkdtempSync(join(tmpdir(), 'evidence-parity-faults-test-'));
  t.after(() => rmSync(temporary, { recursive: true, force: true }));
  const inIsolation = join(temporary, 'apps/desktop/tests/parity/faults.mjs');
  mkdirSync(dirname(inIsolation), { recursive: true });
  copyFileSync(runner, inIsolation);
  expectArchivedFailure(t, inIsolation, /ERR_MODULE_NOT_FOUND/);
});
