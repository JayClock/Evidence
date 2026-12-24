import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import enterprise from '../films/enterprise.mjs';
import short from '../films/enterprise-short.mjs';

const fps = 30;
const masters = [enterprise, short];
const sources = new Map(enterprise.cuts.map(({ id, source }) => [id, source]));
const caseTypes = new Set(['desktop', 'simulation', 'ledger', 'http']);
const caseKeys = [
  'caseCommit',
  'planDigest',
  'modelDigest',
  'acceptanceDigest',
  'publishedModelDigest',
  'openApiDigest',
];
const idPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const runPattern = /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/;
const sha256 = (s) => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const own = (obj, key) =>
  obj && Object.hasOwn(obj, key) ? obj[key] : undefined;
const frame = (n) => Number.isSafeInteger(n) && n >= 0;
const unsafe =
  /(?:-->|[<>\r\0]|\n\n|\b\w+:\/\/|localhost|127\.0\.0\.1|(?:\/|\\)(?:Users|home|private|tmp|var)(?:\/|\\)|[A-Za-z]:[\\/]|Bearer |api[_-]?key)/i;

function text(value, label) {
  assert(
    typeof value === 'string' && value.trim() && !unsafe.test(value),
    `Unsafe or empty ${label}`,
  );
  return value;
}

function reviewDate(value) {
  const ms = Date.parse(value);
  assert(
    typeof value === 'string' &&
      /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value) &&
      Number.isFinite(ms) &&
      new Date(ms).toISOString().slice(0, 19) === value.slice(0, 19),
    'Invalid review or recording date',
  );
  return ms;
}

function reviewer(record) {
  const name = text(record?.reviewer, 'reviewer ID');
  assert(/^[\p{L}\p{N}_.@-]+$/u.test(name), 'Invalid reviewer ID');
  reviewDate(record.reviewedAt);
  return { reviewer: name, reviewedAt: record.reviewedAt };
}

// Only normal, nonempty files inside an explicit local library can be inputs.
async function localFile(root, relative) {
  assert(
    typeof relative === 'string' &&
      relative
        .split('/')
        .every((part) => /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(part)),
    'Expected a portable relative asset path',
  );
  const file = path.join(root, relative);
  try {
    assert.equal(await realpath(file), file);
    const entry = await stat(file);
    assert(entry.isFile() && entry.size > 0);
  } catch {
    throw new Error('Missing or unsafe local asset: ' + relative);
  }
  return file;
}

async function json(file, label) {
  try {
    const bytes = await readFile(file);
    return {
      value: JSON.parse(bytes),
      sha256: createHash('sha256').update(bytes).digest('hex'),
    };
  } catch {
    throw new Error('Cannot read ' + label + ' JSON');
  }
}

async function verifyFile(root, file, expected) {
  const stream = createReadStream(await localFile(root, file));
  const hash = createHash('sha256');
  try {
    for await (const bytes of stream) hash.update(bytes);
  } catch {
    throw new Error('Cannot read approved asset: ' + file);
  }
  assert(
    hash.digest('hex') === expected,
    'Raw asset SHA-256 does not match: ' + file,
  );
}

function actionMetadata(value) {
  // Preserve coordinates and timestamps as recorded, in the source timebase.
  if (typeof value === 'string') text(value, 'recorded action metadata');
  else if (Array.isArray(value)) value.forEach(actionMetadata);
  else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      text(key, 'recorded action field');
      actionMetadata(item);
    }
  } else
    assert(
      value === null || typeof value === 'boolean' || Number.isFinite(value),
      'Invalid recorded action metadata',
    );
  return value;
}

function caseProvenance(manifest, type, shot) {
  assert(
    typeof manifest.caseCommit === 'string' &&
      /^[a-f0-9]{40}$/.test(manifest.caseCommit),
    'Missing or invalid case commit',
  );
  for (const key of caseKeys.slice(1))
    assert(sha256(manifest[key]), `Missing or invalid ${key}`);
  if (type === 'ledger') {
    assert(
      manifest.source.story === 'financial-accounting',
      'Missing reviewed case ledger provenance',
    );
  }
  if (type === 'http') {
    const proof = manifest.source.http;
    const check = manifest.assertions.find(
      (item) => item.label === '本机参考服务实测 · 禁止写入利润',
    )?.observed;
    assert(
      proof?.kind === 'real-loopback-http' &&
        proof.cue === shot &&
        proof.caseCommit === manifest.caseCommit &&
        proof.modelDigest === manifest.modelDigest &&
        proof.planDigest === manifest.planDigest &&
        proof.openApiDigest === manifest.openApiDigest &&
        proof.publishedModelDigest === manifest.publishedModelDigest &&
        Number.isSafeInteger(proof.calls) &&
        proof.calls > 0 &&
        check?.status === 422 &&
        check.code === 'input.forbiddenField' &&
        check.pointer === '/profit_fen' &&
        check.attemptedFen === 50000000,
      'Missing matching real case HTTP rejection evidence; plans and stubs are not accepted',
    );
  }
  return Object.fromEntries(caseKeys.map((key) => [key, manifest[key]]));
}

function draftProvenance(manifest, approval) {
  const selected = approval.receipt;
  const receipt =
    selected === undefined
      ? manifest.receipt
      : own(manifest.receipts, selected);
  assert(
    manifest.ai === 'live' &&
      manifest.generation === 'settled' &&
      receipt?.complete === true &&
      sha256(manifest.modelDigest) &&
      manifest.reopened === manifest.modelDigest &&
      (manifest.after === undefined || manifest.after === manifest.reopened),
    'Missing completed live AI receipt or matching reopened model digest',
  );
  if (selected !== undefined)
    assert(
      typeof selected === 'string' && runPattern.test(selected),
      'Invalid live receipt ID',
    );
  return {
    field: selected === undefined ? 'receipt' : 'receipts.' + selected,
    modelDigest: manifest.modelDigest,
  };
}

function assetLibrary(root) {
  const runs = new Map();
  const clips = new Map();
  const checks = ['privacy', 'business', 'captions', 'playback'];
  let baseline;

  async function load(run) {
    if (!runs.has(run)) {
      const raw = await json(
        await localFile(root, `${run}/manifest.json`),
        'recording manifest',
      );
      const reviewed = await json(
        await localFile(root, `${run}/timeline-review.json`),
        'timeline review',
      );
      const manifest = raw.value;
      const review = reviewed.value;
      assert(
        manifest?.runId === run &&
          manifest.mode === 'record' &&
          ['passed', 'pending-review'].includes(manifest.status) &&
          Array.isArray(manifest.assertions) &&
          manifest.assertions.length > 0 &&
          manifest.assertions.every((a) => a?.status === 'passed'),
        'Source recording did not pass its assertions',
      );
      assert(
        review?.run === run &&
          review.scene === manifest.scene &&
          review.review === 'approved' &&
          checks.every((key) => own(review.checks, key) === true),
        'Source recording is not approved for privacy, business, captions and playback',
      );
      assert(
        review.manifestSha256 === raw.sha256,
        'Reviewed manifest SHA-256 is stale',
      );
      const who = reviewer(review);
      assert(
        reviewDate(who.reviewedAt) >= reviewDate(manifest.finishedAt),
        'Review predates recording completion',
      );
      assert(Array.isArray(manifest.shots), 'Missing recording shots');
      const shots = new Map();
      for (const shot of manifest.shots) {
        assert(
          typeof shot?.id === 'string' &&
            idPattern.test(shot.id) &&
            !shots.has(shot.id),
          'Invalid or duplicate recording shot ID',
        );
        shots.set(shot.id, shot);
      }
      runs.set(run, {
        manifest,
        review,
        who,
        shots,
        manifestSha256: raw.sha256,
        reviewSha256: reviewed.sha256,
      });
    }
    return runs.get(run);
  }

  async function resolve(ref, expectedType, isBasis = false) {
    const { run, scene, shot: id, sha256: digest } = ref;
    assert(
      typeof run === 'string' && runPattern.test(run) && sha256(digest),
      'Missing run or invalid raw clip SHA-256 selection',
    );
    assert(
      typeof scene === 'string' &&
        idPattern.test(scene) &&
        typeof id === 'string' &&
        idPattern.test(id),
      'Invalid scene or shot reference',
    );
    const { manifest, review, who, shots, manifestSha256, reviewSha256 } =
      await load(run);
    assert(
      manifest.scene === scene,
      'Recording scene does not match selected source',
    );
    const shot = shots.get(id);
    assert(shot?.status === 'passed', 'Missing or failed recording shot');
    assert(
      Array.isArray(manifest.source?.evidence) &&
        (manifest.source.evidence.includes(id) ||
          manifest.source.evidence.includes(id.toUpperCase())),
      'Shot is not listed in recording evidence',
    );
    const type = own(manifest.source.types, id);
    assert(
      caseTypes.has(type) || type === 'ai' || type === 'graphic',
      'Missing or invalid source type',
    );
    assert(
      expectedType === undefined || type === expectedType,
      'Recording source type does not match the cut',
    );
    assert(
      !isBasis || type !== 'graphic',
      'Graphic data basis must be a reviewed original source',
    );
    assert(
      manifest.status === 'passed' || type === 'ai',
      'Source recording has not passed',
    );
    const approval = own(review.shots, id);
    assert(
      approval?.type === type,
      'Shot is unreviewed or has conflicting reviewed source type',
    );
    const file = 'clips/' + id + '.mp4';
    assert(shot.file === file, 'Unexpected raw recording clip path');
    assert(
      shot.video?.sha256 === digest && approval.sha256 === digest,
      'Selected, recorded and reviewed clip SHA-256 values differ',
    );
    const exactFrames = shot.video.seconds * fps;
    const frames = Math.round(exactFrames);
    assert(
      shot.video.fps === fps &&
        typeof shot.video.seconds === 'number' &&
        frame(frames) &&
        frames > 0 &&
        Math.abs(frames - exactFrames) < 0.001,
      'Raw clip does not have a valid 30 FPS frame count',
    );
    const key = run + '/' + id;
    if (!clips.has(key)) {
      const origin = {
        run,
        scene,
        shot: id,
        type,
        file,
        sha256: digest,
        frames,
        manifestSha256,
        review: { ...who, sha256: reviewSha256 },
      };
      if (caseTypes.has(type)) {
        origin.case = caseProvenance(manifest, type, id);
        if (baseline) {
          assert(
            caseKeys.every((field) => baseline[field] === origin.case[field]),
            'Case commit, model or acceptance provenance differs from other selected footage',
          );
        } else baseline = origin.case;
      } else if (type === 'ai')
        origin.receipt = draftProvenance(manifest, approval);
      else {
        assert(
          Array.isArray(approval.basis) && approval.basis.length > 0,
          'Graphic is missing reviewed data basis',
        );
        const seen = new Set();
        origin.basis = [];
        for (const basis of approval.basis) {
          assert(
            basis && typeof basis === 'object',
            'Invalid graphic data basis',
          );
          const evidence = (await resolve(basis, undefined, true)).origin;
          const key = evidence.run + '/' + evidence.shot;
          assert(!seen.has(key), 'Duplicate graphic data basis');
          seen.add(key);
          origin.basis.push({
            run: evidence.run,
            scene: evidence.scene,
            shot: evidence.shot,
            type: evidence.type,
            file: evidence.file,
            sha256: evidence.sha256,
            manifestSha256: evidence.manifestSha256,
            review: evidence.review,
            ...(evidence.case && { case: evidence.case }),
            ...(evidence.receipt && { receipt: evidence.receipt }),
          });
        }
      }
      await verifyFile(root, run + '/' + file, digest);
      if (shot.actions !== undefined) {
        assert(Array.isArray(shot.actions), 'Invalid recorded actions');
        origin.actions = actionMetadata(shot.actions);
      }
      clips.set(key, { origin, captions: shot.captions });
    }
    return clips.get(key);
  }
  return resolve;
}

function cues(input, length, label, caption = false) {
  const items =
    typeof input === 'string'
      ? [{ inFrame: 0, outFrame: length, text: input }]
      : input;
  assert(
    Array.isArray(items) && (!caption || items.length > 0),
    `Missing ${label}`,
  );
  let end = 0;
  return items.map((item) => {
    assert(
      frame(item?.inFrame) &&
        frame(item.outFrame) &&
        item.inFrame < item.outFrame &&
        item.outFrame <= length,
      `${label} in/out points are outside the cut`,
    );
    if (caption) {
      assert(item.inFrame >= end, `Overlapping ${label}`);
      end = item.outFrame;
    }
    const value = text(item.text, label);
    if (caption)
      assert(value.split('\n').length <= 2, `${label} exceeds two lines`);
    return { inFrame: item.inFrame, outFrame: item.outFrame, text: value };
  });
}

function sourceCaptions(captions, begin, end, frames) {
  assert(
    Array.isArray(captions?.zh) &&
      captions.zh.length > 0 &&
      captions.zh.length === captions.en?.length &&
      Array.isArray(captions.en),
    'Missing paired recording captions',
  );
  return Object.fromEntries(
    ['zh', 'en'].map((lang) => [
      lang,
      captions[lang].flatMap((value, i, all) => {
        const from = Math.max(begin, Math.round((i * frames) / all.length));
        const to = Math.min(end, Math.round(((i + 1) * frames) / all.length));
        return from < to
          ? [{ inFrame: from - begin, outFrame: to - begin, text: value }]
          : [];
      }),
    ]),
  );
}

// Pending, offline captures may only be inspected as whole, silent shots. This
// does not read or create approval records and is never a production resolver.
export async function motionPreview(runsDir, selectors) {
  const root = await realpath(runsDir);
  const cuts = [];
  let frames = 0;
  let baseline;
  for (const selector of selectors) {
    try {
      const [run, id, mark, ...extra] = selector.split(':');
      assert(
        runPattern.test(run) &&
          id &&
          idPattern.test(id) &&
          !extra.length &&
          (mark === undefined || /^\d+$/.test(mark)),
        'Expected run:shot[:mark]',
      );
      const raw = await json(
        await localFile(root, `${run}/manifest.json`),
        'recording manifest',
      );
      const m = raw.value;
      assert(
        m.runId === run &&
          m.mode === 'record' &&
          m.status === 'passed' &&
          m.ai === 'off' &&
          m.assertions?.length &&
          m.assertions.every((a) => a.status === 'passed'),
        'Expected passed offline recording',
      );
      const shot = m.shots.find((s) => s.id === id);
      const type = own(m.source?.types, id);
      assert(
        shot?.status === 'passed' &&
          caseTypes.has(type) &&
          shot.file === `clips/${id}.mp4`,
        'Unknown or failed shot',
      );
      const provenance = caseProvenance(m, type, id);
      baseline ??= provenance;
      assert.deepEqual(
        provenance,
        baseline,
        'Inconsistent preview case versions',
      );
      const length = Math.round(shot.video.seconds * fps);
      assert(
        shot.video.fps === fps &&
          frame(length) &&
          length > 0 &&
          sha256(shot.video.sha256),
        'Invalid original',
      );
      await verifyFile(root, `${run}/${shot.file}`, shot.video.sha256);
      cuts.push({
        id: `${id}-${cuts.length}`,
        atFrame: frames,
        endFrame: frames + length,
        inFrame: 0,
        outFrame: length,
        transition: { type: 'cut', frames: 0 },
        ...(mark !== undefined && { focus: { mark: Number(mark) } }),
        source: {
          run,
          scene: m.scene,
          type,
          file: shot.file,
          shot: id,
          sha256: shot.video.sha256,
          frames: length,
          actions: actionMetadata(shot.actions ?? []),
        },
        captions: sourceCaptions(shot.captions, 0, length, length),
        annotations: [],
      });
      frames += length;
    } catch (error) {
      throw new Error(`${selector}: ${error.message}`);
    }
  }
  assert(cuts.length, 'Missing preview shots');
  return { id: 'private-preview', fps, frames, cuts };
}

function selectDefinitions(edit, filmIds) {
  const definitions = new Map(masters.map((film) => [film.id, film]));
  if (edit.standalone !== undefined) {
    assert(
      Array.isArray(edit.standalone),
      'Expected an array of standalone cuts',
    );
    for (const film of edit.standalone) {
      assert(
        typeof film?.id === 'string' &&
          idPattern.test(film.id) &&
          !definitions.has(film.id),
        'Invalid or duplicate standalone ID',
      );
      definitions.set(film.id, { ...film, kind: 'standalone' });
    }
  }
  if (filmIds === undefined) return definitions.values();
  assert(new Set(filmIds).size === filmIds.length, 'Duplicate requested film');
  return filmIds.map((id) => {
    assert(definitions.has(id), 'Unknown film or standalone cut: ' + id);
    return definitions.get(id);
  });
}

function transitionFor(cut, previous, length) {
  const transition =
    cut.transition === undefined ? { type: 'cut', frames: 0 } : cut.transition;
  assert(transition && frame(transition.frames), 'Invalid transition');
  const overlap = transition.frames;
  if (transition.type === 'cut')
    assert(overlap === 0, 'Hard cuts cannot overlap');
  else {
    assert(
      transition.type === 'dissolve' && overlap > 0,
      'Invalid transition type or duration',
    );
    assert(
      previous &&
        overlap < length &&
        overlap < previous.outFrame - previous.inFrame,
      'Transition exceeds available cut frames',
    );
    assert(
      overlap + previous.transition.frames <=
        previous.outFrame - previous.inFrame,
      'Transitions cause a triple overlap',
    );
  }
  return { type: transition.type, frames: overlap };
}

async function arrange(film, edit, resolve, narrationAsset) {
  const { id, frames, cuts, kind = 'film' } = film;
  assert(
    frame(frames) && frames > 0 && Array.isArray(cuts) && cuts.length,
    id + ': invalid film length or empty cuts',
  );
  const selected = [];
  const ids = new Set();
  const used = new Map();
  const trackEnd = { zh: 0, en: 0 };
  let end = 0;
  for (const cut of cuts) {
    const source = kind === 'film' ? cut.source : sources.get(cut?.source);
    const label = `${id} / ${source?.scene ?? '(unknown scene)'} / ${cut?.id ?? '(missing shot)'}${source?.shot && source.shot !== cut.id ? ' ← ' + source.shot : ''}`;
    try {
      assert(
        typeof cut?.id === 'string' &&
          idPattern.test(cut.id) &&
          !ids.has(cut.id) &&
          source,
        'Invalid or duplicate cut ID/source',
      );
      ids.add(cut.id);
      const { inFrame, outFrame } = cut;
      assert(
        frame(inFrame) && frame(outFrame) && inFrame < outFrame,
        'Invalid source in/out points',
      );
      const length = outFrame - inFrame;
      const transition = transitionFor(cut, selected.at(-1), length);
      const atFrame = end - transition.frames;
      assert(
        frame(cut.atFrame) && cut.atFrame === atFrame,
        'Unexpected gap or overlap on the timeline',
      );
      end = atFrame + length;
      assert(frame(end) && end <= frames, 'Cut exceeds film length');

      const binding = own(edit.sources, source.shot);
      assert(
        binding && typeof binding === 'object',
        'Missing selected raw clip',
      );
      const { origin, captions: original } = await resolve(
        { ...binding, scene: source.scene, shot: source.shot },
        source.type,
      );
      assert(
        outFrame <= origin.frames,
        'Source in/out points exceed recorded frames',
      );
      const key = origin.run + '/' + origin.shot;
      const intervals = used.get(key) ?? [];
      const repeats = intervals.some(
        ([start, stop]) => inFrame < stop && start < outFrame,
      );
      assert(
        cut.repeat === undefined || cut.repeat === true,
        'Invalid repeat declaration',
      );
      assert(
        repeats === (cut.repeat === true),
        repeats
          ? 'Duplicate source frames require explicit repeat'
          : 'Repeat flag without repeated source frames',
      );
      intervals.push([inFrame, outFrame]);
      used.set(key, intervals);

      const copy = own(own(edit.films, id), cut.id);
      assert(copy, 'Missing approved editorial metadata');
      const narration = { text: text(copy.narration?.text, 'narration text') };
      if (copy.narration.audio !== undefined)
        narration.audio = await narrationAsset(copy.narration.audio);
      let captions = copy.captions;
      if (captions === 'source') {
        assert(
          id !== short.id,
          'Short cut requires independently edited bilingual subtitles',
        );
        captions = sourceCaptions(original, inFrame, outFrame, origin.frames);
      }
      const tracks = {};
      for (const lang of ['zh', 'en']) {
        const track = cues(
          own(captions, lang),
          length,
          lang + ' captions',
          true,
        );
        assert(
          atFrame + track[0].inFrame >= trackEnd[lang],
          `Overlapping ${lang} captions across cuts`,
        );
        trackEnd[lang] = atFrame + track.at(-1).outFrame;
        tracks[lang] = track;
      }
      const annotations =
        copy.annotations === undefined
          ? []
          : cues(copy.annotations, length, 'annotations');
      selected.push({
        id: cut.id,
        atFrame,
        endFrame: end,
        inFrame,
        outFrame,
        source: origin,
        narration,
        captions: tracks,
        annotations,
        ...(copy.focus !== undefined && { focus: actionMetadata(copy.focus) }),
        ...(copy.graphic !== undefined && {
          graphic: actionMetadata(copy.graphic),
        }),
        transition,
      });
    } catch (error) {
      throw new Error(`${label}: ${error.message}`);
    }
  }
  assert(
    end === frames,
    `${id} / ${selected.at(-1).source.scene} / ${selected.at(-1).id}: last frame does not reach the film length`,
  );
  return { id, kind, fps, frames, cuts: selected };
}

export async function assembleProduction({
  runsDir,
  edit,
  assetsDir = runsDir,
  filmIds,
}) {
  assert(
    edit?.review?.status === 'approved',
    'Editorial metadata is not approved',
  );
  const review = reviewer(edit.review);
  const resolve = assetLibrary(await realpath(runsDir));
  const assets = await realpath(assetsDir);
  const audio = new Map();
  const narrationAsset = async (ref) => {
    assert(sha256(ref?.sha256), 'Missing approved narration asset SHA-256');
    if (!audio.has(ref.file)) {
      await verifyFile(assets, ref.file, ref.sha256);
      audio.set(ref.file, ref.sha256);
    }
    assert(
      audio.get(ref.file) === ref.sha256,
      'Conflicting narration asset SHA-256',
    );
    return { file: ref.file, sha256: ref.sha256 };
  };
  const films = [];
  for (const film of selectDefinitions(edit, filmIds))
    films.push(await arrange(film, edit, resolve, narrationAsset));
  return { fps, review, films };
}

export function traceReferences({ films }, { scene, shot, run } = {}) {
  const refs = [];
  for (const film of films) {
    for (const cut of film.cuts) {
      const add = ({ scene: s, shot: c, run: r, sha256 }, via) => {
        if (
          (!scene || scene === s) &&
          (!shot || shot === c) &&
          (!run || run === r)
        ) {
          refs.push({
            scene: s,
            shot: c,
            run: r,
            sha256,
            film: film.id,
            kind: film.kind,
            cut: cut.id,
            atFrame: cut.atFrame,
            via,
          });
        }
      };
      add(cut.source, 'clip');
      for (const basis of cut.source.basis ?? []) add(basis, 'basis');
    }
  }
  return refs;
}

async function cli([command, ...args]) {
  const usage =
    'Usage: timeline.mjs assemble|references --runs <dir> --edit <file> [--assets <dir>] [--film <id>] [--scene <id> --shot <id> --run <id>]';
  if (command === '--help') return console.log(usage);
  assert(command === 'assemble' || command === 'references', usage);
  const { values } = parseArgs({
    args,
    options: {
      runs: { type: 'string' },
      edit: { type: 'string' },
      assets: { type: 'string' },
      film: { type: 'string', multiple: true },
      scene: { type: 'string' },
      shot: { type: 'string' },
      run: { type: 'string' },
    },
  });
  assert(values.runs && values.edit, usage);
  assert(
    command === 'references' || !(values.scene || values.shot || values.run),
    'Source filters are only for references',
  );
  const edit = (await json(values.edit, 'edit')).value;
  const result = await assembleProduction({
    runsDir: values.runs,
    edit,
    assetsDir: values.assets ?? path.dirname(values.edit),
    filmIds: values.film,
  });
  console.log(
    JSON.stringify(
      command === 'references' ? traceReferences(result, values) : result,
      null,
      2,
    ),
  );
}

if (import.meta.main) {
  try {
    await cli(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
