import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { copyFile, rename } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { MediaError } from './capture.mjs';
import { fileDigest } from './workspace.mjs';

const exec = promisify(execFile);
export async function checkEncoder(signal) {
  const options = { signal, timeout: 10000 };
  const { stdout } = await exec(
    'ffmpeg',
    ['-hide_banner', '-encoders'],
    options,
  );
  assert.match(stdout, /\blibx264\b/, 'Missing libx264');
  const versions = {};
  for (const name of ['ffmpeg', 'ffprobe'])
    versions[name] = (await exec(name, ['-version'], options)).stdout.split(
      '\n',
    )[0];
  return versions;
}

async function probe(file, signal) {
  const { stdout } = await exec(
    'ffprobe',
    ['-v', 'error', '-show_streams', '-of', 'json', file],
    { signal, timeout: 15000 },
  );
  const { streams } = JSON.parse(stdout);
  assert.equal(streams.length, 1, 'Expected video only');
  return streams[0];
}

export async function encode(directory, file, duration, signal) {
  try {
    const { width, height } = await probe(
      path.join(directory, '0.jpg'),
      signal,
    );
    assert(
      width >= 1440 && height >= 900 && width * 10 === height * 16,
      'Unexpected capture dimensions ' + width + 'x' + height,
    );
    const staging = path.join(directory, 'clip.mp4');
    await exec(
      'ffmpeg',
      [
        '-v',
        'error',
        '-nostdin',
        '-f',
        'concat',
        '-i',
        'frames.ffconcat',
        '-vf',
        'fps=30',
        '-t',
        duration.toFixed(6),
        '-an',
        '-c:v',
        'libx264',
        '-crf',
        '19',
        '-pix_fmt',
        'yuv420p',
        '-movflags',
        '+faststart',
        'clip.mp4',
      ],
      { cwd: directory, signal, timeout: 120000 },
    );
    const stream = await probe(staging, signal);
    assert.equal(stream.width, width);
    assert.equal(stream.height, height);
    assert.equal(stream.codec_name, 'h264');
    assert.equal(stream.pix_fmt, 'yuv420p');
    assert.equal(stream.avg_frame_rate, '30/1');
    assert(
      Math.abs(+stream.duration - duration) <= 0.2,
      'Video duration drift',
    );
    const sha256 = await fileDigest(staging, signal);
    // Temp frames and output may be on different volumes. Stage beside the destination.
    await copyFile(staging, file + '.partial');
    await rename(file + '.partial', file);
    return { width, height, seconds: +stream.duration, fps: 30, sha256 };
  } catch (error) {
    throw new MediaError(error.message, { cause: error });
  }
}
