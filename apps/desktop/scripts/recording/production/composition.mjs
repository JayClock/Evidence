import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { constants } from 'node:fs';
import {
  copyFile,
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { parseArgs, promisify } from 'node:util';
import { output, summary } from '../runtime/manifest.mjs';
import { checkEncoder } from '../runtime/media.mjs';
import { fileDigest } from '../runtime/workspace.mjs';
import { assembleProduction, traceReferences } from './timeline.mjs';
import { cached, joinSegments, segments } from './segments.mjs';
import { renderNarration } from './narration.mjs';
import { filmSubtitles } from './subtitles.mjs';
import { checkFilm } from './quality.mjs';

const exec = promisify(execFile);

export async function produce({
  runsDir,
  assetsDir,
  edit,
  filmId,
  version,
  directory,
  overlays = true,
  transitions = true,
  posterFrame = 0,
}) {
  assert(
    typeof version === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(version),
    'Expected an explicit version slug',
  );
  const production = await assembleProduction({
    runsDir,
    assetsDir,
    edit,
    filmIds: [filmId],
  });
  const [film] = production.films;
  assert(
    Number.isSafeInteger(posterFrame) &&
      posterFrame >= 0 &&
      posterFrame < film.frames,
    `${filmId}: invalid poster frame`,
  );
  const parent = path.join(directory, film.id, 'zh');
  const destination = path.join(parent, version);
  const cache = path.join(directory, '.cache');
  const collision = `${film.id}: version already exists: ${version}`;
  try {
    await lstat(destination);
    throw new Error(collision);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const encoder = await checkEncoder();
  await mkdir(parent, { recursive: true, mode: 0o700 });
  const staging = await mkdtemp(path.join(parent, '.assembling-'));
  try {
    const bundle = path.join(staging, 'review');
    await mkdir(bundle);
    const audioCodec = [
      await fileDigest(new URL('./narration.mjs', import.meta.url)),
      encoder,
    ];
    const audioKey = [
      audioCodec,
      film.frames,
      film.cuts.map(({ atFrame, endFrame, narration }) => [
        atFrame,
        endFrame,
        narration,
      ]),
    ];
    const cachePCM = (sha, build) =>
      cached(cache, [audioCodec, sha], '.pcm', build);
    const wav = await cached(cache, audioKey, '.wav', (file) =>
      renderNarration(film, assetsDir, file, cachePCM),
    );
    const { files, placements } = await segments(film, {
      runsDir,
      cache,
      overlays,
      transitions,
      encoder,
    });
    const mp4 = path.join(bundle, film.id + '.mp4');
    const mix = await cached(
      cache,
      [
        await fileDigest(new URL('./segments.mjs', import.meta.url)),
        files,
        wav,
      ],
      '.mp4',
      (file) => joinSegments(files, file, wav),
    );
    await copyFile(mix, mp4, constants.COPYFILE_FICLONE);
    await checkFilm(mp4, film);
    for (const lang of ['zh', 'en']) {
      const suffix = lang === 'zh' ? 'zh-CN' : 'en';
      await writeFile(
        path.join(bundle, `${film.id}.${suffix}.vtt`),
        filmSubtitles(film, lang, placements),
      );
    }
    await exec('ffmpeg', [
      '-v',
      'error',
      '-nostdin',
      '-ss',
      String(posterFrame / film.fps),
      '-i',
      mp4,
      '-frames:v',
      '1',
      '-q:v',
      '2',
      path.join(bundle, film.id + '.jpg'),
    ]);
    const hashes = {};
    for (const suffix of ['mp4', 'jpg', 'zh-CN.vtt', 'en.vtt']) {
      const name = `${film.id}.${suffix}`;
      hashes[name] = await fileDigest(path.join(bundle, name));
    }
    await writeFile(
      path.join(staging, 'internal.json'),
      JSON.stringify(
        {
          review: 'pending',
          version,
          frames: film.frames,
          fps: film.fps,
          hashes,
          encoder,
          overlays,
          transitions,
          posterFrame,
          editorial: production.review,
          sources: traceReferences(production),
          cuts: film.cuts.map(
            ({ id, atFrame, endFrame, source, narration }) => ({
              id,
              atFrame,
              endFrame,
              manifest: source.manifestSha256,
              approval: source.review.sha256,
              audio: narration.audio.sha256,
            }),
          ),
        },
        null,
        2,
      ) + '\n',
    );
    // A published version is a non-empty directory. Atomic rename cannot replace it.
    await rename(staging, destination);
    return path.join(destination, 'review');
  } catch (error) {
    await rm(staging, { recursive: true, force: true });
    if (['ENOTEMPTY', 'EEXIST'].includes(error.code))
      throw new Error(collision);
    throw new Error(`${film.id} / ${version}: ${error.message}`, {
      cause: error,
    });
  }
}

if (import.meta.main) {
  const usage =
    'demo:produce --film <id> --lang zh --edit <file> --version <slug> [--runs <dir>] [--assets <dir>] [--poster-frame <frame>] [--no-overlays] [--no-transitions]';
  try {
    const { values } = parseArgs({
      options: {
        film: { type: 'string' },
        lang: { type: 'string' },
        edit: { type: 'string' },
        version: { type: 'string' },
        runs: { type: 'string' },
        assets: { type: 'string' },
        'poster-frame': { type: 'string' },
        'no-overlays': { type: 'boolean' },
        'no-transitions': { type: 'boolean' },
        help: { type: 'boolean' },
      },
    });
    if (values.help) console.log(usage);
    else {
      assert(
        values.film && values.lang === 'zh' && values.edit && values.version,
        usage,
      );
      const dir = await produce({
        runsDir: path.resolve(values.runs ?? output),
        assetsDir: path.resolve(values.assets ?? path.dirname(values.edit)),
        edit: JSON.parse(await readFile(values.edit, 'utf8')),
        filmId: values.film,
        version: values.version,
        directory: path.join(output, 'production'),
        overlays: !values['no-overlays'],
        transitions: !values['no-transitions'],
        posterFrame: Number(values['poster-frame'] ?? 0),
      });
      console.log(
        `Private review pending: ${path.relative(process.cwd(), dir)}`,
      );
    }
  } catch (error) {
    console.error(summary(error));
    process.exitCode = 1;
  }
}
