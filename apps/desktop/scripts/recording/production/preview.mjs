import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { output, summary } from '../runtime/manifest.mjs';
import { checkEncoder } from '../runtime/media.mjs';
import { segments, joinSegments } from './segments.mjs';
import { inspectClip } from './quality.mjs';
import { filmSubtitles } from './subtitles.mjs';
import { motionPreview } from './timeline.mjs';

async function preview(selectors, overlays) {
  const film = await motionPreview(output, selectors);
  const root = path.join(output, 'motion');
  const { files, placements } = await segments(film, {
    runsDir: output,
    cache: path.join(root, '.cache'),
    overlays,
    transitions: false,
    encoder: await checkEncoder(),
  });
  const folder = await mkdtemp(path.join(root, overlays ? 'focus-' : 'plain-'));
  try {
    const file = path.join(folder, 'pending.mp4');
    await joinSegments(files, file);
    const size = await inspectClip(file, {
      id: film.id,
      atFrame: 0,
      source: { ...film.cuts[0].source, frames: film.frames },
    });
    assert(
      size.width === 1920 && size.height === 1080,
      'Unexpected preview size',
    );
    for (const lang of ['zh', 'en']) {
      await writeFile(
        path.join(folder, `pending.${lang === 'zh' ? 'zh-CN' : lang}.vtt`),
        filmSubtitles(film, lang, placements),
      );
    }
    await writeFile(
      path.join(folder, 'internal.json'),
      JSON.stringify(
        {
          review: 'pending',
          audio: false,
          overlays,
          frames: film.frames,
          shots: film.cuts.map(({ source, atFrame, focus }) => ({
            run: source.run,
            shot: source.shot,
            sha256: source.sha256,
            atFrame,
            focus,
          })),
        },
        null,
        2,
      ) + '\n',
    );
    return path.relative(process.cwd(), file);
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
}

if (import.meta.main) {
  try {
    const { values, positionals } = parseArgs({
      options: { 'no-overlays': { type: 'boolean' } },
      allowPositionals: true,
    });
    assert(
      positionals.length,
      'Usage: preview.mjs [--no-overlays] <run>:<shot>[:mark] ...',
    );
    console.log(await preview(positionals, !values['no-overlays']));
  } catch (error) {
    console.error(summary(error));
    process.exitCode = 1;
  }
}
