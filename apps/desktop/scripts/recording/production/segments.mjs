import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  mkdir,
  mkdtemp,
  readFile,
  rename,
  rm,
  writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { fileDigest } from '../runtime/workspace.mjs';
import { prepareLayer, renderSegment } from './render.mjs';
import { captionInset, height } from './callout.mjs';

const exec = promisify(execFile);
const digest = (value) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');

// A cache hit can save encoding, never source approval or source verification.
export async function cached(cache, key, extension, build) {
  await mkdir(cache, { recursive: true, mode: 0o700 });
  const target = path.join(cache, digest(key) + extension);
  try {
    const checksum = await readFile(target + '.sha256', 'utf8');
    if (checksum === (await fileDigest(target))) return target;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const staging = await mkdtemp(path.join(cache, 'render-'));
  try {
    const file = path.join(staging, 'asset' + extension);
    await build(file);
    await writeFile(file + '.sha256', await fileDigest(file));
    await rename(file, target);
    await rename(file + '.sha256', target + '.sha256');
    return target;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

function visual({ source, inFrame, outFrame, annotations, focus, graphic }) {
  return digest([
    source.sha256,
    source.basis,
    source.actions,
    inFrame,
    outFrame,
    annotations,
    focus,
    graphic,
  ]);
}

// Reserve the top/bottom caption bands throughout the cut, including protected
// targets from the other side of a dissolve. Never hide a number to fit a cue.
function placement(layers, index, transitions) {
  const { cut, focus } = layers[index];
  const next = layers[index + 1];
  const prev = layers[index - 1];
  const length = cut.outFrame - cut.inFrame;
  const start = cut.transition.frames;
  const end = length - (next?.cut.transition.frames ?? 0);
  let top = true;
  let bottom = true;
  for (let f = 0; f < length; f++) {
    const boxes = f < end || transitions ? [...focus(f).targets] : [];
    if (f < start && transitions)
      boxes.push(
        ...prev.focus(prev.cut.outFrame - prev.cut.inFrame - start + f).targets,
      );
    if (f >= end) boxes.push(...next.focus(f - end).targets);
    for (const box of boxes) {
      if (box.y < captionInset) top = false;
      if (box.y + box.height > height - captionInset) bottom = false;
    }
  }
  assert(
    top || bottom,
    `${cut.id}: protected targets occupy both subtitle bands; split the cut or change focus`,
  );
  return bottom ? 'bottom' : 'top';
}

export async function segments(
  film,
  { runsDir, cache, overlays, transitions, encoder },
) {
  const layers = [];
  for (const cut of film.cuts) {
    try {
      const file = path.join(runsDir, cut.source.run, cut.source.file);
      layers.push(await prepareLayer(cut, file, overlays));
    } catch (error) {
      throw new Error(
        `${film.id} / ${cut.id} / ${cut.source.shot}: ${error.message}`,
      );
    }
  }
  const placements = {};
  const files = [];
  const renderer = await Promise.all(
    [
      'render',
      'focus',
      'pointer',
      'highlight',
      'title-card',
      'callout',
      'comparison',
      'transition',
    ].map((name) => fileDigest(new URL(`./${name}.mjs`, import.meta.url))),
  );
  for (const [i, layer] of layers.entries()) {
    const { cut } = layer;
    const previous =
      transitions && cut.transition.frames ? layers[i - 1] : null;
    const length = (layers[i + 1]?.cut.atFrame ?? film.frames) - cut.atFrame;
    try {
      placements[cut.id] = placement(layers, i, transitions);
      const key = [
        renderer,
        encoder,
        overlays,
        visual(cut),
        length,
        previous && [visual(previous.cut), cut.transition.frames],
      ];
      const file = await cached(cache, key, '.mp4', (out) =>
        renderSegment(layer, previous, length, out),
      );
      files.push({ file, length });
    } catch (error) {
      throw new Error(
        `${film.id} / ${cut.id} @ ${cut.atFrame} / ${cut.source.shot}: ${error.message}`,
      );
    }
  }
  return { placements, files };
}

export async function joinSegments(files, destination, audio) {
  // Demux only generated cache basenames, not arbitrary paths from editorial JSON.
  const cwd = path.dirname(files[0].file);
  let frames = 0;
  const micros = (n) => Math.round((n * 1e6) / 30);
  const list = files.map(({ file, length }) => {
    assert(
      path.dirname(file) === cwd &&
        /^[a-f0-9]{64}\.mp4$/.test(path.basename(file)),
    );
    // MP4 rounds movie duration to milliseconds. Use absolute frame boundaries
    // to prevent concat from accumulating one-frame errors across short cuts.
    const us = micros(frames + length) - micros(frames);
    frames += length;
    return `file ${path.basename(file)}\nduration ${(us / 1e6).toFixed(6)}`;
  });
  const name =
    path.basename(destination) + '-' + digest(destination) + '.ffconcat';
  const file = path.join(cwd, name);
  await writeFile(file, list.join('\n') + '\n', { flag: 'wx' });
  try {
    await exec(
      'ffmpeg',
      [
        '-v',
        'error',
        '-nostdin',
        '-f',
        'concat',
        '-i',
        name,
        ...(audio
          ? [
              '-i',
              audio,
              '-map',
              '0:v:0',
              '-map',
              '1:a:0',
              '-c:a',
              'aac',
              '-b:a',
              '160k',
            ]
          : ['-an']),
        '-c:v',
        'copy',
        '-map_metadata',
        '-1',
        '-movflags',
        '+faststart',
        destination,
      ],
      { cwd },
    );
  } finally {
    await rm(file, { force: true });
  }
}
