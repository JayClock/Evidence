import assert from 'node:assert/strict';
import { copyFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { createRun, output } from '../runtime/manifest.mjs';
import { fileDigest } from '../runtime/workspace.mjs';
import { cues } from './channel-film-cues.mjs';

async function source(id) {
  assert.match(id, /^[a-f0-9TZ-]+$/);
  const file = path.join(output, id, 'manifest.json');
  const m = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(m.runId, id);
  assert.equal(m.scene, 'payment-channel');
  return {
    m,
    ref: { runId: id, sha256: await fileDigest(file), status: m.status },
  };
}

// Author a new private edit. Do not change either underlying acceptance outcome.
export async function edit(recordId, verifyId) {
  const { m: r, ref: capture } = await source(recordId);
  const { m: v, ref: replay } = await source(verifyId);
  assert(
    r.mode === 'record' &&
      r.status === 'failed' &&
      r.shots.length === cues.length,
  );
  assert(
    v.mode === 'verify' &&
      v.status === 'passed' &&
      v.assertions.every((a) => a.status === 'passed'),
  );
  for (const key of ['appDigest', 'modelDigest', 'acceptanceDigest']) {
    assert.match(r[key], /^[a-f0-9]{64}$/);
    assert.equal(v[key], r[key]);
  }
  assert.deepEqual({ ...r.source, task: 'G2' }, v.source);
  const checkpoint = 'E09 独立副本术语改名及 Checkpoint 回退';
  assert.equal(r.assertions.at(-1).label, checkpoint);
  assert.equal(r.assertions.at(-1).status, 'failed');
  assert.match(r.failure, /^locator[.]click: Timeout.*撤回术语改名/s);
  const checks = r.assertions.slice(0, -1);
  assert(checks.length > 0 && checks.every((a) => a.status === 'passed'));
  assert.deepEqual(checks, v.assertions.slice(0, checks.length));
  const recovery = v.assertions[checks.length];
  assert.equal(recovery.label, checkpoint);
  assert(
    recovery.observed.allModelFactsRestored &&
      recovery.observed.changed !== r.modelDigest,
  );
  assert.equal(recovery.observed.reopened, r.modelDigest);
  const { manifest, runDir, save } = await createRun({ id: r.scene }, 'record');
  for (const key of [
    'ai',
    'model',
    'generation',
    'tools',
    'appVersion',
    'appDigest',
    'modelDigest',
    'acceptanceDigest',
  ])
    manifest[key] = r[key];
  manifest.source = {
    ...r.source,
    kind: 'private-edit',
    capture: {
      ...capture,
      failedAssertion: checkpoint,
      reason: 'Timeout clicking undo after capture',
    },
    independentVerification: replay,
  };
  for (const [index, cue] of cues.entries()) {
    const shot = r.shots[index];
    assert.equal(shot.id, cue.id);
    assert.equal(shot.status, 'passed');
    assert.equal(shot.file, 'clips/' + cue.id + '.mp4');
    assert.deepEqual(shot.captions, { zh: cue.zh, en: cue.en });
    const target = path.join(runDir, shot.file);
    await copyFile(path.join(output, recordId, shot.file), target);
    assert.equal(await fileDigest(target), shot.video.sha256);
    manifest.shots.push({ ...shot, captureRun: recordId });
  }
  manifest.assertions = [
    {
      label: 'All recorded clips and pre-checkpoint assertions verified',
      status: 'passed',
      observed: { recordId, count: checks.length },
    },
    {
      label: 'Independent checkpoint audit on the same saved revision',
      status: 'passed',
      observed: { verifyId, ...recovery.observed },
    },
  ];
  manifest.finishedAt = new Date().toISOString();
  manifest.status = 'passed';
  await save();
  console.log(runDir);
}
if (import.meta.main) await edit(...process.argv.slice(2));
