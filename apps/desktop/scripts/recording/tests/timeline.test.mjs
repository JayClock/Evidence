import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import enterprise from '../films/enterprise.mjs';
import short from '../films/enterprise-short.mjs';
import {
  assembleProduction,
  motionPreview,
  traceReferences,
} from '../production/timeline.mjs';

const digest = (data) => createHash('sha256').update(data).digest('hex');
const stamp = '2026-07-01T00:00:00.000Z';
const who = { reviewer: 'local-reviewer', reviewedAt: stamp };
const provenance = {
  caseCommit: 'f'.repeat(40),
  planDigest: digest('plan'),
  modelDigest: digest('model'),
  acceptanceDigest: digest('acceptance'),
  publishedModelDigest: digest('published model'),
  openApiDigest: digest('openapi'),
};
const editorial = (text) => ({
  narration: { text },
  captions: { zh: text, en: 'Reviewed local caption' },
});

async function library(t, shotIds = enterprise.cuts.map(({ id }) => id)) {
  const runsDir = await mkdtemp(path.join(tmpdir(), 'cut-test-'));
  t.after(() => rm(runsDir, { recursive: true, force: true }));
  const edit = {
    review: { status: 'approved', ...who },
    sources: {},
    films: {},
  };
  const recordings = new Map();
  for (const { id, source, outFrame } of enterprise.cuts.filter(({ id }) =>
    shotIds.includes(id),
  )) {
    const run = `run-${source.scene}-${source.type}`;
    if (!recordings.has(run)) {
      const manifest = {
        runId: run,
        scene: source.scene,
        mode: 'record',
        status: 'passed',
        finishedAt: stamp,
        ...provenance,
        source: {
          evidence: [],
          types: {},
          workspace: '/Users/private/do-not-project',
        },
        assertions: [{ label: 'Observed in source', status: 'passed' }],
        shots: [],
      };
      recordings.set(run, {
        manifest,
        review: {
          ...who,
          run,
          scene: source.scene,
          review: 'approved',
          checks: {
            privacy: true,
            business: true,
            captions: true,
            playback: true,
          },
          shots: {},
        },
        clips: new Map(),
      });
    }
    const { manifest, review, clips } = recordings.get(run);
    const { type } = source;
    const file = `clips/${id}.mp4`;
    // Hash distinct local byte fixtures; no playback or encoder is needed by the planner.
    const bytes = Buffer.from('private raw clip bytes: ' + id);
    const sha256 = digest(bytes);
    edit.sources[id] = { run, sha256 };
    clips.set(file, bytes);
    manifest.source.evidence.push(id.toUpperCase());
    manifest.source.types[id] = type;
    manifest.shots.push({
      id,
      file,
      status: 'passed',
      video: { fps: 30, sha256, seconds: outFrame / 30 },
      captions: { zh: ['源字幕'], en: ['Original caption'] },
      actions: [
        {
          label: 'Value panel',
          timeMs: 100,
          rect: { x: 25, y: 40, width: 200, height: 30 },
        },
      ],
    });
    review.shots[id] = { type, sha256 };
    if (type === 'ai')
      Object.assign(manifest, {
        ai: 'live',
        generation: 'settled',
        receipt: { complete: true },
        reopened: manifest.modelDigest,
        after: manifest.modelDigest,
        status: 'pending-review',
      });
    if (type === 'ledger') manifest.source.story = 'financial-accounting';
    if (type === 'http') {
      manifest.source.http = {
        kind: 'real-loopback-http',
        cue: id,
        calls: 1,
        caseCommit: manifest.caseCommit,
        planDigest: manifest.planDigest,
        modelDigest: manifest.modelDigest,
        openApiDigest: manifest.openApiDigest,
        publishedModelDigest: manifest.publishedModelDigest,
      };
      manifest.assertions.push({
        label: '本机参考服务实测 · 禁止写入利润',
        status: 'passed',
        observed: {
          attemptedFen: 50000000,
          status: 422,
          code: 'input.forbiddenField',
          pointer: '/profit_fen',
        },
      });
    }
  }
  for (const { id, source } of enterprise.cuts.filter(({ id }) =>
    shotIds.includes(id),
  )) {
    if (source.type !== 'graphic') continue;
    recordings.get(edit.sources[id].run).review.shots[id].basis = [
      { scene: 'enterprise-sales', shot: 's2', ...edit.sources.s2 },
    ];
  }
  for (const film of [enterprise, short]) {
    edit.films[film.id] = Object.fromEntries(
      film.cuts.map(({ id }) => [id, editorial('审定 ' + id)]),
    );
  }
  async function persist(
    run,
    { manifest, review, clips },
    { refresh = true } = {},
  ) {
    const folder = path.join(runsDir, run);
    await mkdir(path.join(folder, 'clips'), { recursive: true });
    const raw = JSON.stringify(manifest);
    if (refresh) review.manifestSha256 = digest(raw);
    await Promise.all([
      ...Array.from(clips, ([file, bytes]) =>
        writeFile(path.join(folder, file), bytes),
      ),
      writeFile(path.join(folder, 'manifest.json'), raw),
      writeFile(
        path.join(folder, 'timeline-review.json'),
        JSON.stringify(review),
      ),
    ]);
  }
  await Promise.all(Array.from(recordings, ([run, rec]) => persist(run, rec)));
  return { runsDir, edit, recordings, persist };
}

function standalone(edit, cuts, frames = 60) {
  edit.standalone = [{ id: 'proof', frames, cuts }];
  edit.films.proof = Object.fromEntries(
    cuts.map(({ id }) => [id, editorial('审定 ' + id)]),
  );
  return { edit, filmIds: ['proof'] };
}

const cut = (
  id,
  source,
  atFrame = 0,
  inFrame = 0,
  outFrame = 30,
  transition,
) => ({ id, source, atFrame, inFrame, outFrame, transition });

test('motion preview verifies offline bytes but never grants production approval', async (t) => {
  const { edit, runsDir, recordings, persist } = await library(t, ['s2']);
  const { run } = edit.sources.s2;
  const recording = recordings.get(run);
  recording.manifest.ai = 'off';
  recording.review.review = 'pending';
  await persist(run, recording);
  const args = standalone(edit, [cut('proof-cut', 's2')], 30);
  const [selection] = (await motionPreview(runsDir, [run + ':s2'])).cuts;
  assert.equal(selection.source.sha256, edit.sources.s2.sha256);
  assert.equal(selection.outFrame, 300);
  await assert.rejects(
    assembleProduction({ runsDir, ...args }),
    /not approved/,
  );
  recording.manifest.ai = 'live';
  await persist(run, recording);
  await assert.rejects(
    motionPreview(runsDir, [run + ':s2']),
    /offline recording/,
  );
  recording.manifest.ai = 'off';
  recording.clips.set('clips/s2.mp4', Buffer.from('changed'));
  await persist(run, recording);
  await assert.rejects(motionPreview(runsDir, [run + ':s2']), /s2.*SHA-256/);
});

// Explicit local codec check only. The caller supplies a short, non-musical
// audio sample; no case checkout, recorded UI or credentials are involved.
test(
  'offline package keeps exact dissolve frames, isolated revisions and both VTT tracks',
  {
    skip: !process.env.EVIDENCE_TEST_AUDIO,
  },
  async (t) => {
    const { produce } = await import('../production/composition.mjs');
    const { edit, runsDir, recordings, persist } = await library(t, [
      's1',
      's2',
    ]);
    const { run } = edit.sources.s1;
    const recording = recordings.get(run);
    for (const [i, shot] of recording.manifest.shots.entries()) {
      const file = path.join(runsDir, run, shot.file);
      execFileSync('ffmpeg', [
        '-nostdin',
        '-v',
        'error',
        '-y',
        '-f',
        'lavfi',
        '-i',
        `color=${i ? 'blue' : 'red'}:s=320x200:r=30:d=3`,
        '-c:v',
        'libx264',
        '-an',
        file,
      ]);
      const bytes = await readFile(file);
      recording.clips.set(shot.file, bytes);
      shot.actions = [];
      shot.video.seconds = 3;
      shot.video.sha256 =
        recording.review.shots[shot.id].sha256 =
        edit.sources[shot.id].sha256 =
          digest(bytes);
    }
    await persist(run, recording);
    standalone(
      edit,
      [
        cut('first', 's1', 0, 4, 72),
        cut('second', 's2', 62, 5, 69, { type: 'dissolve', frames: 6 }),
      ],
      126,
    );
    const a = edit.films.proof.first;
    a.captions = {
      zh: [{ inFrame: 0, outFrame: 62, text: '第一段' }],
      en: [{ inFrame: 0, outFrame: 62, text: 'First' }],
    };
    const directory = path.join(runsDir, 'output');
    const job = {
      runsDir,
      assetsDir: runsDir,
      edit,
      filmId: 'proof',
      version: 'a',
      directory,
    };
    await assert.rejects(produce(job), /first.*Missing approved narration/);
    const bytes = await readFile(process.env.EVIDENCE_TEST_AUDIO);
    await writeFile(path.join(runsDir, 'sample.audio'), bytes);
    for (const copy of Object.values(edit.films.proof))
      copy.narration.audio = { file: 'sample.audio', sha256: digest(bytes) };
    const dir = await produce(job);
    assert.deepEqual((await readdir(dir)).sort(), [
      'proof.en.vtt',
      'proof.jpg',
      'proof.mp4',
      'proof.zh-CN.vtt',
    ]);
    const movie = path.join(dir, 'proof.mp4');
    const pixel = (frame) =>
      execFileSync('ffmpeg', [
        '-v',
        'error',
        '-ss',
        String(frame / 30),
        '-i',
        movie,
        '-frames:v',
        '1',
        '-vf',
        'crop=2:2:960:540',
        '-pix_fmt',
        'rgb24',
        '-f',
        'rawvideo',
        'pipe:1',
      ]);
    assert(pixel(61)[0] > 230);
    const middle = pixel(65);
    assert(middle[0] > 65 && middle[2] > 65);
    assert(pixel(68)[2] > 230);
    await assert.rejects(produce(job), /version already exists/);
    a.captions.en[0].text = 'First revised';
    const revision = await produce({ ...job, version: 'b', posterFrame: 80 });
    assert.match(
      await readFile(path.join(revision, 'proof.en.vtt'), 'utf8'),
      /First revised/,
    );
    assert.doesNotMatch(
      await readFile(path.join(dir, 'proof.en.vtt'), 'utf8'),
      /revised/,
    );
    assert.equal(
      digest(await readFile(movie)),
      digest(await readFile(path.join(revision, 'proof.mp4'))),
    );
    assert.notEqual(
      digest(await readFile(path.join(dir, 'proof.jpg'))),
      digest(await readFile(path.join(revision, 'proof.jpg'))),
    );
  },
);

test('approved local recordings make both exact cuts, independent of any case checkout', async (t) => {
  const { edit, runsDir } = await library(t);
  edit.films.enterprise.s2.captions = 'source';
  const result = await assembleProduction({ runsDir, edit });
  assert.deepEqual(
    result.films.map(({ id, frames, cuts }) => [id, frames, cuts.length]),
    [
      ['enterprise', 12600, 42],
      ['enterprise-short', 2700, 9],
    ],
  );
  for (const { cuts, frames, fps } of result.films) {
    assert.equal(fps, 30);
    assert.equal(cuts[0].atFrame, 0);
    assert.equal(cuts.at(-1).endFrame, frames);
    for (const [i, item] of cuts.entries()) {
      assert.equal(item.atFrame, cuts[i - 1]?.endFrame ?? 0);
      assert.equal(item.endFrame - item.atFrame, item.outFrame - item.inFrame);
    }
  }
  const [main, brief] = result.films;
  const master = new Map(main.cuts.map((item) => [item.id, item]));
  const starts = {
    p1: 3900,
    p2: 4260,
    c1: 4650,
    c2: 4890,
    c3: 5100,
    w5: 9300,
    e5: 11100,
    t2: 12000,
  };
  for (const [id, start] of Object.entries(starts))
    assert.equal(master.get(id).atFrame, start);
  assert.deepEqual(
    brief.cuts.map(({ id, source, atFrame }) => [id, source.shot, atFrame]),
    [
      ['q1', 'i1', 0],
      ['q2', 'c3', 300],
      ['q3', 's2', 600],
      ['q4', 'w3', 900],
      ['q5', 'w4', 1200],
      ['q6', 'w1', 1500],
      ['q7', 's3', 1800],
      ['q8', 'e5', 2100],
      ['q9', 't1', 2400],
    ],
  );
  for (const item of brief.cuts) {
    const original = master.get(item.source.shot);
    assert.deepEqual(item.source, original.source);
    assert.notEqual(item.narration.text, original.narration.text);
    assert.equal(item.outFrame - item.inFrame, 300);
  }
  assert.equal(master.get('w5').source.scene, 'enterprise-recovery');
  assert.equal(master.get('t2').source.scene, 'enterprise-distribution');
  assert.equal(master.get('e5').source.type, 'http');
  assert.equal(master.get('a6').source.type, 'ledger');
  assert.equal(master.get('s2').source.actions[0].rect.x, 25);
  assert.equal(master.get('s2').captions.zh[0].text, '源字幕');
  assert(!JSON.stringify(result).includes('/Users/private'));
  assert(!JSON.stringify(result).includes(runsDir));

  const editPath = path.join(runsDir, 'edit.json');
  await writeFile(editPath, JSON.stringify(edit));
  const program = fileURLToPath(
    new URL('../production/timeline.mjs', import.meta.url),
  );
  const env = { ...process.env };
  delete env.EVIDENCE_DEMO_WORKSPACE;
  const args = ['--runs', runsDir, '--edit', editPath];
  const invoke = (command, rest = []) =>
    execFileSync(process.execPath, [program, command, ...args, ...rest], {
      env,
      encoding: 'utf8',
    });
  assert.deepEqual(JSON.parse(invoke('assemble')), result);
  assert.deepEqual(
    JSON.parse(invoke('references', ['--shot', 'w3'])).map(({ film, cut }) => [
      film,
      cut,
    ]),
    [
      ['enterprise', 'w3'],
      ['enterprise-short', 'q4'],
    ],
  );
  await rm(path.join(runsDir, edit.sources.i1.run, 'clips', 'i1.mp4'));
  const rejected = spawnSync(process.execPath, [program, 'assemble', ...args], {
    env,
    encoding: 'utf8',
  });
  assert.equal(rejected.status, 1);
  assert.equal(rejected.stdout, '');
  assert.match(
    rejected.stderr,
    /enterprise \/ enterprise-intro \/ i1: Missing or unsafe local asset/,
  );
});

test('replacing a source locates both films and standalone cuts; copy edits reuse the same selected footage', async (t) => {
  const { edit, runsDir, recordings, persist } = await library(t);
  standalone(edit, [cut('repayment', 'w3')], 30);
  const before = await assembleProduction({ runsDir, edit });
  const old = edit.sources.w3;
  const run = 'new-repayment-take';
  const replacement = structuredClone(recordings.get(old.run));
  replacement.manifest.runId = replacement.review.run = run;
  const bytes = Buffer.from('new take of the same real receipt');
  const sha256 = digest(bytes);
  replacement.clips.set('clips/w3.mp4', bytes);
  replacement.manifest.shots.find(({ id }) => id === 'w3').video.sha256 =
    replacement.review.shots.w3.sha256 = sha256;
  await persist(run, replacement);
  edit.sources.w3 = { run, sha256 };
  const after = await assembleProduction({ runsDir, edit });
  const find = (film) =>
    traceReferences(film, { scene: 'enterprise-whatif', shot: 'w3' });
  assert.deepEqual(
    find(after).map(({ film, cut, kind }) => [film, cut, kind]),
    [
      ['enterprise', 'w3', 'film'],
      ['enterprise-short', 'q4', 'film'],
      ['proof', 'repayment', 'standalone'],
    ],
  );
  assert(
    find(before).every(
      (ref) => ref.run === old.run && ref.sha256 === old.sha256,
    ),
  );
  assert(find(after).every((ref) => ref.run === run && ref.sha256 === sha256));
  assert.equal(
    traceReferences(after, { shot: 's2' }).filter((ref) => ref.via === 'basis')
      .length,
    8,
  );
  edit.films['enterprise-short'].q4 = editorial('修订旁白及字幕');
  const revised = await assembleProduction({ runsDir, edit });
  assert.deepEqual(find(revised), find(after));
  assert.equal(revised.films[1].cuts[3].narration.text, '修订旁白及字幕');
  assert.equal(revised.films[1].cuts[3].captions.zh[0].text, '修订旁白及字幕');
});

test('overlaps are counted once, but gaps, repeated frames and out-of-bounds trims fail closed', async (t) => {
  const { edit, runsDir } = await library(t, ['o1', 'o2', 'o3']);
  const invalid = (cuts, frames, reason) =>
    assert.rejects(
      assembleProduction({ runsDir, ...standalone(edit, cuts, frames) }),
      reason,
    );
  const dissolve = { type: 'dissolve', frames: 10 };
  const config = standalone(
    edit,
    [cut('first', 'o1'), cut('second', 'o2', 20, 0, 30, dissolve)],
    50,
  );
  edit.films.proof.first.captions = {
    zh: [{ inFrame: 0, outFrame: 20, text: '前' }],
    en: [{ inFrame: 0, outFrame: 20, text: 'First' }],
  };
  const {
    films: [proof],
  } = await assembleProduction({ runsDir, ...config });
  assert.deepEqual(
    proof.cuts.map(({ atFrame, endFrame, transition }) => [
      atFrame,
      endFrame,
      transition.frames,
    ]),
    [
      [0, 30, 0],
      [20, 50, 10],
    ],
  );
  await invalid(
    [cut('first', 'o1', 1)],
    31,
    /proof \/ enterprise-overview \/ first ← o1: Unexpected gap/,
  );
  await invalid(
    [cut('first', 'o1'), cut('second', 'o2', 31)],
    61,
    /second ← o2: Unexpected gap/,
  );
  await invalid(
    [cut('first', 'o1'), cut('second', 'o2', 29)],
    59,
    /second ← o2: Unexpected gap or overlap/,
  );
  await invalid(
    [cut('first', 'o1'), cut('second', 'o2', 30)],
    61,
    /second: last frame/,
  );
  await invalid(
    [cut('first', 'o1', 0, 275, 305)],
    30,
    /first ← o1: Source in\/out points exceed/,
  );
  await invalid(
    [cut('first', 'o1', 0, 25, 20)],
    30,
    /first ← o1: Invalid source in\/out/,
  );
  await invalid(
    [cut('first', 'o1'), cut('second', 'o2', 20, 0, 30, dissolve)],
    50,
    /second ← o2: Overlapping zh captions across cuts/,
  );
  const long = { type: 'dissolve', frames: 20 };
  const triple = standalone(
    edit,
    [
      cut('first', 'o1'),
      cut('second', 'o2', 10, 0, 30, long),
      cut('third', 'o3', 20, 0, 30, long),
    ],
    50,
  );
  edit.films.proof.first.captions = {
    zh: [{ inFrame: 0, outFrame: 10, text: '前' }],
    en: [{ inFrame: 0, outFrame: 10, text: 'First' }],
  };
  await assert.rejects(
    assembleProduction({ runsDir, ...triple }),
    /third ← o3: Transitions cause a triple overlap/,
  );
  const repeat = cut('second', 'o1', 30, 10, 40);
  await invalid(
    [cut('first', 'o1'), repeat],
    60,
    /second ← o1: Duplicate source frames require explicit repeat/,
  );
  const repeated = await assembleProduction({
    runsDir,
    ...standalone(edit, [cut('first', 'o1'), { ...repeat, repeat: true }], 60),
  });
  assert.equal(traceReferences(repeated, { shot: 'o1' }).length, 2);
  await invalid(
    [cut('first', 'o1'), cut('first', 'o2', 30)],
    60,
    /first ← o2: Invalid or duplicate cut/,
  );

  const badCaption = standalone(edit, [cut('first', 'o1')], 30);
  edit.films.proof.first.captions.en = [
    { inFrame: 12, outFrame: 31, text: 'Late cue' },
  ];
  await assert.rejects(
    assembleProduction({ runsDir, ...badCaption }),
    /first ← o1: en captions in\/out points are outside/,
  );
});

test('unsafe, unreviewed, stale and missing raw evidence is rejected with film, scene and shot', async (t) => {
  const { edit, runsDir, recordings, persist } = await library(t, ['o1']);
  const config = { runsDir, ...standalone(edit, [cut('detail', 'o1')], 30) };
  const original = edit.sources.o1;
  const raw = recordings.get(original.run);
  const clip = path.join(runsDir, original.run, 'clips/o1.mp4');
  const manifestFile = path.join(runsDir, original.run, 'manifest.json');
  const prefix = 'proof / enterprise-overview / detail ← o1: ';
  const reject = (message) =>
    assert.rejects(
      assembleProduction(config),
      (error) =>
        error.message.startsWith(prefix) && error.message.includes(message),
    );

  delete edit.sources.o1;
  await reject('Missing selected raw clip');
  edit.sources.o1 = { ...original, run: '../outside' };
  await reject('Missing run or invalid raw clip SHA-256');
  edit.sources.o1 = { ...original, sha256: digest('another selection') };
  await reject('Selected, recorded and reviewed clip SHA-256 values differ');
  edit.sources.o1 = original;
  await writeFile(manifestFile, (await readFile(manifestFile, 'utf8')) + '\n');
  await reject('Reviewed manifest SHA-256 is stale');
  raw.review.review = 'pending';
  await persist(original.run, raw);
  await reject('not approved for privacy, business, captions and playback');
  raw.review.review = 'approved';
  raw.review.shots = {};
  await persist(original.run, raw);
  await reject('Shot is unreviewed');
  raw.review.shots.o1 = { type: 'desktop', sha256: original.sha256 };
  delete raw.manifest.source.types.o1;
  await persist(original.run, raw);
  await reject('Missing or invalid source type');
  raw.manifest.source.types.o1 = 'simulation';
  await persist(original.run, raw);
  await reject('Recording source type does not match the cut');
  raw.manifest.source.types.o1 = 'desktop';
  await persist(original.run, raw);
  await writeFile(clip, 'changed raw footage');
  await reject('Raw asset SHA-256 does not match');
  await rm(clip);
  const elsewhere = path.join(runsDir, 'unassociated.mp4');
  await writeFile(elsewhere, raw.clips.get('clips/o1.mp4'));
  await symlink(elsewhere, clip);
  await reject('Missing or unsafe local asset');
  await rm(clip);
  await reject('Missing or unsafe local asset');
});

test('draft, graphic, case ledger and HTTP types cannot silently substitute other provenance', async (t) => {
  const { edit, runsDir, recordings, persist } = await library(t, [
    'i1',
    'd1',
    'a2',
    's2',
    'e5',
    'o1',
  ]);
  for (const [id, message, mutate] of [
    [
      'i1',
      /Graphic is missing reviewed data basis/,
      ({ review }) => {
        delete review.shots.i1.basis;
      },
    ],
    [
      'd1',
      /Missing completed live AI receipt/,
      ({ manifest }) => {
        manifest.receipt.complete = false;
      },
    ],
    [
      'a2',
      /Missing reviewed case ledger provenance/,
      ({ manifest }) => {
        manifest.source.story = 'partial-payment';
      },
    ],
    [
      'e5',
      /Missing matching real case HTTP rejection evidence/,
      ({ manifest }) => {
        manifest.source.http.kind = 'plan-only';
      },
    ],
    [
      'e5',
      /Missing matching real case HTTP rejection evidence/,
      ({ manifest }) => {
        manifest.source.http.openApiDigest = digest('other OpenAPI');
      },
    ],
    [
      'e5',
      /Missing matching real case HTTP rejection evidence/,
      ({ manifest }) => {
        manifest.assertions.at(-1).observed.attemptedFen = 20000000;
      },
    ],
  ]) {
    const { run } = edit.sources[id];
    const altered = structuredClone(recordings.get(run));
    mutate(altered);
    await persist(run, altered);
    await assert.rejects(
      assembleProduction({
        runsDir,
        ...standalone(edit, [cut('detail', id)], 30),
      }),
      message,
    );
    await persist(run, recordings.get(run));
  }
  const { run } = edit.sources.s2;
  const mixed = recordings.get(run);
  mixed.manifest.acceptanceDigest = digest(
    'different published case acceptance',
  );
  await persist(run, mixed);
  await assert.rejects(
    assembleProduction({
      runsDir,
      ...standalone(
        edit,
        [cut('case-one', 'o1'), cut('case-two', 's2', 30)],
        60,
      ),
    }),
    /proof \/ enterprise-sales \/ case-two ← s2: Case commit, model or acceptance provenance differs/,
  );
});

test('optional human narration must be a local reviewed asset with current raw bytes', async (t) => {
  const { edit, runsDir } = await library(t, ['o1']);
  const config = { runsDir, ...standalone(edit, [cut('spoken', 'o1')], 30) };
  const bytes = Buffer.from('approved local voice recording');
  const file = 'voice.wav';
  await writeFile(path.join(runsDir, file), bytes);
  edit.films.proof.spoken.narration.audio = { file, sha256: digest(bytes) };
  const result = await assembleProduction(config);
  assert.deepEqual(result.films[0].cuts[0].narration.audio, {
    file,
    sha256: digest(bytes),
  });
  await writeFile(path.join(runsDir, file), 'unreviewed replacement voice');
  await assert.rejects(
    assembleProduction(config),
    /spoken ← o1: Raw asset SHA-256 does not match: voice.wav/,
  );
  edit.films.proof.spoken.narration.audio.file = '../voice.wav';
  await assert.rejects(
    assembleProduction(config),
    /spoken ← o1: Expected a portable relative asset path/,
  );
  edit.review.status = 'pending';
  await assert.rejects(
    assembleProduction(config),
    /Editorial metadata is not approved/,
  );
});
