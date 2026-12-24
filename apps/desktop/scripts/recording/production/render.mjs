import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createCanvas } from '@napi-rs/canvas';
import { planFocus } from './focus.mjs';
import { drawHighlight } from './highlight.mjs';
import { drawPointer } from './pointer.mjs';
import { planGraphics } from './title-card.mjs';
import { transitionOpacity } from './transition.mjs';
import { inspectClip } from './quality.mjs';
import { width, height, captionInset } from './callout.mjs';

function ffmpeg(args, input) {
  const process = spawn('ffmpeg', ['-v', 'error', '-nostdin', ...args], {
    stdio: input ? ['pipe', 'ignore', 'pipe'] : ['ignore', 'pipe', 'pipe'],
  });
  let error = '';
  process.stderr.setEncoding('utf8').on('data', (chunk) => {
    if (error.length < 4096) error += chunk;
  });
  // A decoder or encoder may fail before its peer has finished streaming.
  const closed = once(process, 'close').catch((cause) => {
    error = cause.message;
    return [null];
  });
  const done = async () => {
    const [code] = await closed;
    assert.equal(code, 0, error || `FFmpeg exited with ${code}`);
  };
  return { process, done };
}

// Keep only one source frame per active decoder. MP4 presentation order is
// decoded from frame zero so a non-keyframe cut never snaps to an earlier GOP.
async function* decode(layer, start, count) {
  const { file, size, cut } = layer;
  const first = cut.inFrame + start;
  const { process, done } = ffmpeg([
    '-protocol_whitelist',
    'file',
    '-i',
    file,
    '-an',
    '-vf',
    `trim=start_frame=${first}:end_frame=${first + count},setpts=PTS-STARTPTS`,
    '-vsync',
    '0',
    '-pix_fmt',
    'rgba',
    '-f',
    'rawvideo',
    'pipe:1',
  ]);
  const canvas = createCanvas(size.width, size.height);
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(size.width, size.height);
  let offset = 0;
  let frames = 0;
  try {
    for await (const chunk of process.stdout) {
      for (let i = 0; i < chunk.length; ) {
        const length = Math.min(chunk.length - i, image.data.length - offset);
        image.data.set(chunk.subarray(i, i + length), offset);
        offset += length;
        i += length;
        if (offset === image.data.length) {
          ctx.putImageData(image, 0, 0);
          frames++;
          yield canvas;
          offset = 0;
        }
      }
    }
    await done();
    assert(frames === count && !offset, `${cut.id}: incomplete video decode`);
  } finally {
    process.kill();
  }
}

export async function prepareLayer(cut, file, overlays) {
  const size = await inspectClip(file, cut);
  const focus = planFocus(cut, { ...size, overlays });
  const graphics = planGraphics(cut);
  return { cut, file, size, focus, graphics };
}

function paint(ctx, layer, image, frame) {
  const state = layer.focus(frame);
  const box = state.image;
  ctx.save();
  ctx.fillStyle = '#101d27';
  ctx.fillRect(0, 0, width, height);
  // Use the same transform for the recording and its measured overlays. Clip
  // the camera overscan before it can paint into the reserved subtitle band.
  let targets = state.targets;
  if (layer.reserve) {
    const k = (height - captionInset) / height;
    const offset = (width - width * k) / 2;
    ctx.save();
    ctx.translate(offset, 0);
    ctx.scale(k, k);
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();
    if (layer.cut.annotations.length) {
      targets = targets.map((r) => ({
        x: offset + r.x * k,
        y: r.y * k,
        width: r.width * k,
        height: r.height * k,
      }));
    }
  }
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, box.x, box.y, box.width, box.height);
  drawHighlight(ctx, state);
  drawPointer(ctx, state);
  if (layer.reserve) ctx.restore();
  layer.graphics(ctx, frame, targets);
  ctx.restore();
}

// Overlap belongs to the incoming segment. Decode the outgoing tail again only
// for that overlap, rather than buffering it or shifting audio/caption times.
export async function renderSegment(layer, previous, count, destination) {
  const overlap = previous ? layer.cut.transition.frames : 0;
  const tail =
    previous && previous.cut.outFrame - previous.cut.inFrame - overlap;
  const outgoing = overlap ? decode(previous, tail, overlap) : null;
  const blend = overlap ? createCanvas(width, height) : null;
  const screen = createCanvas(width, height);
  const ctx = screen.getContext('2d');
  const { process, done } = ffmpeg(
    [
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgba',
      '-s',
      `${width}x${height}`,
      '-r',
      '30',
      '-i',
      'pipe:0',
      '-an',
      '-c:v',
      'libx264',
      '-threads',
      '4',
      '-preset',
      'veryfast',
      '-crf',
      '17',
      '-pix_fmt',
      'yuv420p',
      '-video_track_timescale',
      '30000',
      destination,
    ],
    true,
  );
  const input = process.stdin;
  let streamError;
  input.on('error', (error) => {
    streamError = error;
  });
  try {
    let frame = 0;
    for await (const image of decode(layer, 0, count)) {
      if (frame < overlap) {
        const prior = await outgoing.next();
        assert(!prior.done, 'Missing dissolve tail');
        paint(ctx, previous, prior.value, tail + frame);
        paint(blend.getContext('2d'), layer, image, frame);
        ctx.globalAlpha = transitionOpacity(layer.cut, frame);
        ctx.drawImage(blend, 0, 0);
        ctx.globalAlpha = 1;
        if (frame + 1 === overlap) assert((await outgoing.next()).done);
      } else paint(ctx, layer, image, frame);
      if (streamError) throw streamError;
      // Wait until the native canvas buffer is no longer in use before repainting.
      await new Promise((resolve, reject) => {
        input.write(screen.data(), (error) =>
          error ? reject(error) : resolve(),
        );
      });
      frame++;
    }
    input.end();
    await done();
  } catch (error) {
    process.kill();
    if (error.code === 'EPIPE') await done();
    throw error;
  } finally {
    await outgoing?.return();
  }
}
