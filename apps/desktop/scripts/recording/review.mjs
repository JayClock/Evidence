import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify, parseArgs } from 'node:util';
import { output } from './runtime/manifest.mjs';
import { fileDigest, treeDigest } from './runtime/workspace.mjs';
import { overview } from './overview.mjs';
import draft from './live/draft-film.mjs';
import { cues } from './live/channel-film-cues.mjs';
import { verifySnapshot } from './runtime/snapshots.mjs';
import { scenes } from './scenes/subscription.mjs';
import http from './scenes/http-acceptance.mjs';
import freight from './scenes/freight.mjs';
import { enterprise } from './scenes/enterprise.mjs';
const exec = promisify(execFile);
const poster = {
  overview: 'third-party-proof',
  'draft-review': 'order-total',
  'payment-channel': 'channel-proof',
  'subscription-proof': 'third-party-proof',
  'story-whatif': 'late-confirmation',
  royalty: 'royalty-settlement',
  'discontinued-refund': 'reader-refunded',
  'http-acceptance': 'reject-total',
  freight: 'late-settlement',
  'enterprise-whatif': 'w4',
  'enterprise-overview': 'o4',
  'enterprise-financing': 'f2',
  'enterprise-procurement': 'p2',
  'enterprise-production': 'c3',
  'enterprise-sales': 's2',
  'enterprise-accounting': 'a5',
  'enterprise-recovery': 'w6',
  'enterprise-distribution': 't2',
  'enterprise-delivery': 'e5',
};
const stamp = (ms) => new Date(Math.round(ms)).toISOString().slice(11, 23);
export function subtitles(shots, language) {
  let elapsed = 0;
  const lines = ['WEBVTT', ''];
  for (const { id, captions, video } of shots) {
    const items = captions[language];
    assert(items.length > 0 && captions.zh.length === captions.en.length);
    const ms = video.seconds * 1000;
    assert(Number.isFinite(ms) && ms >= items.length * 1000);
    const start = elapsed;
    items.forEach((s, i) => {
      assert(
        s.trim() &&
          s.split('\n').length <= 2 &&
          !/(?:-->|[<>]|\r|\n\n|https?:|localhost|127\.0\.0\.1|\/Users\/|Bearer |api[_-]?key)/i.test(
            s,
          ),
        'Unsafe or malformed caption',
      );
      lines.push(
        stamp(start + (ms * i) / items.length) +
          ' --> ' +
          stamp(start + (ms * (i + 1)) / items.length) +
          ([
            'stub',
            'confirm',
            'reject-total',
            'pending-choice',
            'confirm-choice',
            'w1',
            'w2',
            'w3',
            'w4',
          ].includes(id)
            ? ' line:5%'
            : ''),
        s,
        '',
      );
    });
    elapsed += ms;
  }
  return lines.join('\n') + '\n';
}
async function review(run, command) {
  assert.match(run, /^[\da-fZT-]+$/);
  const dir = path.join(output, run);
  const m = JSON.parse(await readFile(path.join(dir, 'manifest.json'), 'utf8'));
  assert.equal(m.runId, run);
  assert(
    m.mode === 'record' &&
      m.status === 'passed' &&
      m.source?.evidence?.length &&
      m.assertions.length &&
      m.assertions.every((a) => a.status === 'passed'),
  );
  const scene = [
    ...scenes,
    http,
    freight,
    ...enterprise,
    draft,
    overview,
    { id: 'payment-channel', cues },
  ].find((s) => s.id === m.scene);
  assert(scene?.cues?.length && scene.cues.length === m.shots.length);
  if (m.scene === overview.id) {
    assert(
      m.source.parents?.length === 4 &&
        m.shots.every((s) => s.from && m.source.parents.includes(s.from.run)),
    );
    for (const shot of m.shots) {
      assert.match(shot.from.run, /^[0-9a-fTZ-]+$/);
      assert.match(shot.id, /^[a-z0-9-]+$/);
      assert.equal(
        await fileDigest(
          path.join(output, shot.from.run, 'clips', shot.id + '.mp4'),
        ),
        shot.from.sha256,
      );
    }
  } else if (m.scene === draft.id || m.scene === 'payment-channel') {
    const draftRun = m.scene === draft.id;
    const id = draftRun ? m.source.parent : m.source.parentRun;
    assert.match(id, /^[0-9a-fTZ-]+$/);
    const origin = path.join(output, id);
    const parent = JSON.parse(
      await readFile(path.join(origin, 'manifest.json'), 'utf8'),
    );
    assert(
      parent.runId === id &&
        parent.status === 'pending-review' &&
        parent.appDigest === m.appDigest &&
        parent.ai === 'live' &&
        parent.generation === 'settled',
    );
    assert(m.ai === 'live' && m.generation === 'settled' && m.modelDigest);
    assert.equal(
      await treeDigest(path.join(origin, 'evidence/project/.evidence/model')),
      m.modelDigest,
    );
    if (draftRun)
      assert(m.after && m.reopened === m.after && parent.receipt.complete);
    else
      assert(
        parent.receipts.E12.complete &&
          parent.reopened === parent.after &&
          parent.after === m.modelDigest,
      );
    for (const s of m.shots.slice(0, 2)) {
      const original = parent.shots.find((p) => p.id === s.id);
      assert.equal(original?.video.sha256, s.video.sha256);
    }
  } else {
    assert.equal(m.input, scene.fixture ?? scene.demo);
    verifySnapshot(m, m.afterSnapshot);
    if (enterprise.includes(scene)) {
      assert.equal(
        m.preflight?.status,
        'passed',
        'Demo export was not verified',
      );
      verifySnapshot(m.sourceSnapshot, m, 'Demo copy differs from source');
      verifySnapshot(m.sourceSnapshot, m.afterSourceSnapshot);
    }
  }
  const base = scene.id;
  const dest = path.join(dir, 'publish');
  const opts = { cwd: dest, timeout: 120000 };
  const files = [
    base + '.mp4',
    base + '.jpg',
    base + '.zh-CN.vtt',
    base + '.en.vtt',
  ];
  let seconds = 0,
    seek;
  for (const [i, shot] of m.shots.entries()) {
    const cue = scene.cues[i];
    assert.equal(shot.id, cue.id);
    assert.equal(shot.status, 'passed');
    assert.equal(shot.file, 'clips/' + cue.id + '.mp4');
    assert.equal(
      await fileDigest(path.join(dir, shot.file)),
      shot.video.sha256,
    );
    assert(Math.abs(cue.seconds - shot.video.seconds) <= 0.2);
    for (const lang of ['zh', 'en'])
      assert.deepEqual(shot.captions[lang], [cue[lang]].flat());
    if (shot.id === poster[base]) seek = seconds + shot.video.seconds * 0.83;
    seconds += shot.video.seconds;
  }
  assert(Number.isFinite(seek), 'Missing poster cue');
  const ff = (...args) =>
    exec('ffmpeg', ['-v', 'error', '-nostdin', '-y', ...args], opts);
  if (command === 'assemble') {
    await mkdir(dest, { recursive: true });
    await writeFile(
      path.join(dir, 'cuts.txt'),
      m.shots.map((s) => 'file ' + s.file).join('\n') + '\n',
    );
    await ff(
      '-f',
      'concat',
      '-i',
      '../cuts.txt',
      '-vf',
      'fps=30',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '18',
      '-threads',
      '4',
      '-movflags',
      '+faststart',
      files[0],
    );
  }
  for (const [i, lang] of ['zh', 'en'].entries()) {
    const file = path.join(dest, files[i + 2]);
    const expected = subtitles(m.shots, lang);
    if (command === 'assemble') await writeFile(file, expected);
    else assert.equal(await readFile(file, 'utf8'), expected);
  }
  const { stdout } = await exec(
    'ffprobe',
    ['-v', 'error', '-show_streams', '-of', 'json', files[0]],
    opts,
  );
  const { streams } = JSON.parse(stdout);
  assert.equal(streams.length, 1);
  const v = streams[0];
  assert(
    v.width === 1440 &&
      v.height === 900 &&
      v.codec_name === 'h264' &&
      v.pix_fmt === 'yuv420p' &&
      v.avg_frame_rate === '30/1' &&
      Math.abs(+v.duration - seconds) < 0.1,
    'Unexpected assembled video',
  );
  if (command !== 'check')
    await ff(
      '-ss',
      String(seek),
      '-i',
      files[0],
      '-frames:v',
      '1',
      '-q:v',
      '3',
      files[1],
    );
  const assets = {};
  for (const f of files) {
    const file = path.join(dest, f);
    assets[f] = {
      bytes: (await stat(file)).size,
      sha256: await fileDigest(file),
    };
  }
  const report = path.join(dir, 'review.json');
  if (command !== 'assemble') {
    const previous = JSON.parse(await readFile(report, 'utf8'));
    for (const f of files)
      if (command === 'check' || f !== files[1])
        assert.deepEqual(assets[f], previous.assets[f]);
  }
  if (command !== 'check') {
    await writeFile(
      report + '.tmp',
      JSON.stringify(
        {
          run,
          scene: base,
          seconds,
          seek,
          assets,
          review: 'pending',
          manual: ['privacy', 'business', 'captions', 'playback'],
          overBudget:
            assets[files[0]].bytes > (seconds * 10485760) / 60 ||
            assets[files[1]].bytes > 307200,
        },
        null,
        2,
      ) + '\n',
    );
    await rename(report + '.tmp', report);
  }
  console.log(run, base, seconds, 'seconds · private preview, review pending');
}
if (import.meta.main) {
  const [cmd, ...args] = process.argv.slice(2);
  assert(['assemble', 'check', 'posters'].includes(cmd));
  const { values } = parseArgs({ args, options: { run: { type: 'string' } } });
  await review(values.run, cmd);
}
