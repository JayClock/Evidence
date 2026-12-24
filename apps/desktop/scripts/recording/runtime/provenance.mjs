import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileDigest } from './workspace.mjs';

const exec = promisify(execFile);
export async function caseRevision(cwd, signal) {
  const git = async (...args) =>
    (await exec('git', args, { cwd, signal })).stdout.trim();
  assert.equal(
    await git('rev-parse', '--show-prefix'),
    '',
    'Expected the case repository root',
  );
  const head = await git('rev-parse', 'HEAD');
  assert.match(head, /^[a-f0-9]{40}$/);
  assert.equal(
    await git('status', '--porcelain', '--untracked-files=normal'),
    '',
    'Expected a clean case checkout',
  );
  return head;
}

export async function publication(workspace, signal) {
  const root = path.join(workspace, '.evidence');
  const m = JSON.parse(
    await readFile(path.join(root, 'delivery/implementation/manifest.json'), {
      encoding: 'utf8',
      signal,
    }),
  );
  assert.equal(m.kind, 'ImplementationManifest');
  assert.equal(m.source.kind, 'workspace');
  assert.match(m.source.modelDigest, /^sha256:[a-f0-9]{64}$/);
  const planDigest = await fileDigest(
    path.join(root, 'acceptance/evidence-acceptance.json'),
    signal,
  );
  const openApiDigest = await fileDigest(
    path.join(root, 'delivery/release/openapi.json'),
    signal,
  );
  assert.equal(
    m.data.planDigest,
    `sha256:${planDigest}`,
    'Acceptance plan digest mismatch',
  );
  assert.equal(
    m.data.openApi.byteDigest,
    `sha256:${openApiDigest}`,
    'OpenAPI digest mismatch',
  );
  return {
    planDigest,
    openApiDigest,
    publishedModelDigest: m.source.modelDigest.slice(7),
  };
}
