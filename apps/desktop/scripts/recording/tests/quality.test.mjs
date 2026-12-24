import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import {
  checkFilm,
  inspectClip,
  validateClipMetadata,
  validateDecodedFilm,
  validateFilmMetadata,
} from '../production/quality.mjs';

const exec = promisify(execFile);
const film = {
  id: 'short-review',
  fps: 30,
  frames: 60,
  cuts: [
    {
      id: 'opening',
      atFrame: 0,
      endFrame: 40,
      inFrame: 0,
      outFrame: 40,
      source: {
        run: 'run-one',
        scene: 'order',
        shot: 'order-start',
        frames: 40,
      },
      transition: { type: 'cut', frames: 0 },
    },
    {
      id: 'closing',
      atFrame: 36,
      endFrame: 60,
      inFrame: 0,
      outFrame: 24,
      source: {
        run: 'run-two',
        scene: 'stock',
        shot: 'stock-save',
        frames: 24,
      },
      transition: { type: 'dissolve', frames: 4 },
    },
  ],
};

function media() {
  return {
    streams: [
      {
        codec_type: 'video',
        codec_name: 'h264',
        pix_fmt: 'yuv420p',
        width: 1920,
        height: 1080,
        avg_frame_rate: '30/1',
        r_frame_rate: '30/1',
        time_base: '1/15360',
        start_pts: 0,
        duration_ts: 30720,
        nb_frames: '60',
      },
      {
        codec_type: 'audio',
        codec_name: 'aac',
        sample_rate: '48000',
        time_base: '1/48000',
        start_pts: 0,
        duration_ts: 96000,
      },
    ],
    format: { duration: '2.000000' },
  };
}

test('rejects incorrect or additional picture and audio streams', () => {
  for (const [index, changes, message] of [
    [0, { width: 1440, height: 900 }, '1920x1080 H.264 yuv420p'],
    [0, { codec_name: 'hevc' }, '1920x1080 H.264 yuv420p'],
    [0, { pix_fmt: 'yuv444p' }, '1920x1080 H.264 yuv420p'],
    [0, { avg_frame_rate: '30000/1001' }, 'Expected 30 fps video'],
    [1, { codec_name: 'mp3' }, 'Expected AAC audio at 48000 Hz'],
    [1, { sample_rate: '44100' }, 'Expected AAC audio at 48000 Hz'],
    [1, { start_pts: 1600 }, 'start at frame 0'],
  ]) {
    const report = media();
    Object.assign(report.streams[index], changes);
    assert.throws(
      () => validateFilmMetadata(report, film),
      (error) =>
        error.message.startsWith(
          'short-review @ 00:00:00:00 (frame 0) / opening (source run-one/order/order-start)',
        ) && error.message.includes(message),
      JSON.stringify(changes),
    );
  }
  const report = media();
  report.streams.push({ ...report.streams[1] });
  assert.throws(
    () => validateFilmMetadata(report, film),
    /exactly one video and one audio stream/,
  );
});

test('accepts sub-frame AAC padding but rejects full-frame drift or truncated video', () => {
  const padded = media();
  padded.streams[1].duration_ts += 1599;
  padded.format.duration = '2.033313';
  validateFilmMetadata(padded, film);

  const tail =
    /short-review @ 00:00:01:29 \(frame 59\) \/ closing \(source run-two\/stock\/stock-save\)/;
  padded.streams[1].duration_ts++;
  assert.throws(
    () => validateFilmMetadata(padded, film),
    (error) =>
      tail.test(error.message) && error.message.includes('AAC duration'),
  );
  padded.streams[1].duration_ts = 95999;
  assert.throws(
    () => validateFilmMetadata(padded, film),
    /AAC duration.*must cover/,
  );

  const badContainer = media();
  badContainer.format.duration = '2.034000';
  assert.throws(
    () => validateFilmMetadata(badContainer, film),
    /Container duration.*at least one frame/,
  );

  const shortVideo = media();
  shortVideo.streams[0].duration_ts -= 512;
  assert.throws(
    () => validateFilmMetadata(shortVideo, film),
    (error) =>
      tail.test(error.message) &&
      error.message.includes('Expected video duration of 60 frames'),
  );
});

test('locates a missing video frame in both sources during a dissolve', () => {
  const report = media();
  report.streams[0].nb_frames = '39';
  assert.throws(
    () => validateFilmMetadata(report, film),
    /short-review @ 00:00:01:09 \(frame 39\) \/ opening \(source run-one\/order\/order-start\) \+ closing \(source run-two\/stock\/stock-save\): Expected 60 video frames, container declares 39/,
  );
});

test('rejects truncated or silent decoded audio despite conforming stream metadata', () => {
  const observations = { frames: 60, samples: 97023, peak: -14 };
  validateDecodedFilm(observations, film);
  assert.throws(
    () => validateDecodedFilm({ ...observations, samples: 95999 }, film),
    /frame 59.*closing.*Expected 96000 decoded audio samples/,
  );
  assert.throws(
    () => validateDecodedFilm({ ...observations, samples: 97600 }, film),
    /frame 59.*closing.*less than one frame of AAC tail padding/,
  );
  assert.throws(
    () => validateDecodedFilm({ ...observations, peak: -Infinity }, film),
    /frame 0.*opening.*silent across the entire film/,
  );
  assert.throws(
    () => validateDecodedFilm({ ...observations, frames: 59 }, film),
    /frame 59.*closing.*Expected 60 decoded video frames, got 59/,
  );
});

test('raw clips must be single-track 30 fps with the selected frame count and aspect', () => {
  const cut = film.cuts[0];
  const [stream, extra] = media().streams;
  const input = { ...stream, nb_read_frames: String(cut.source.frames) };
  for (const height of [900, 810]) {
    assert.deepEqual(
      validateClipMetadata(
        { streams: [{ ...input, width: 1440, height }] },
        cut,
      ),
      { width: 1440, height },
    );
  }
  for (const [streams, reason] of [
    [[input, extra], /one video stream/],
    [[{ ...input, height: 1920 }], /16:10 or 16:9/],
    [[{ ...input, avg_frame_rate: '24/1' }], /constant 30 fps/],
    [[{ ...input, r_frame_rate: '60/1' }], /constant 30 fps/],
    [
      [{ ...input, nb_read_frames: '39' }],
      /Expected 40 source frames, decoded 39/,
    ],
  ])
    assert.throws(() => validateClipMetadata({ streams }, cut), reason);
});

const mediaTest = process.env.EVIDENCE_TEST_MEDIA === '1' ? test : test.skip;

async function videoFixtures(t) {
  const directory = await mkdtemp(join(tmpdir(), 'recording-quality-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return async (name, size, rate = 30, tracks = 1) => {
    const file = join(directory, `${name}.mp4`);
    await exec(
      'ffmpeg',
      [
        '-v',
        'error',
        '-nostdin',
        '-f',
        'lavfi',
        '-i',
        `color=c=blue:s=${size}:r=${rate}:d=0.2`,
        '-map',
        '0:v',
        ...(tracks === 2 ? ['-map', '0:v'] : []),
        '-an',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        file,
      ],
      { timeout: 10000 },
    );
    return file;
  };
}

mediaTest(
  'inspects decoded source frame count and supports both capture sizes',
  async (t) => {
    const fixture = await videoFixtures(t);
    const source = { ...film.cuts[1].source, frames: 6 };
    const cut = { ...film.cuts[1], source };
    const tall = await fixture('tall', '160x100');
    assert.deepEqual(await inspectClip(tall, cut), { width: 160, height: 100 });
    const wide = await fixture('wide', '160x90');
    assert.deepEqual(await inspectClip(wide, cut), { width: 160, height: 90 });
    await assert.rejects(
      inspectClip(wide, { ...cut, source: { ...source, frames: 7 } }),
      /closing \(source run-two\/stock\/stock-save\) @ 00:00:01:06 \(frame 36\): Expected 7 source frames, decoded 6/,
    );
    await assert.rejects(
      checkFilm(wide, film),
      /short-review @ 00:00:00:00 .*Expected exactly one video and one audio stream/,
    );
  },
);

mediaTest(
  'rejects source aspect ratio, frame rate and extra track mismatches',
  async (t) => {
    const fixture = await videoFixtures(t);
    const cut = {
      ...film.cuts[0],
      source: { ...film.cuts[0].source, frames: 6 },
    };
    await assert.rejects(
      inspectClip(await fixture('square', '96x96'), cut),
      /Expected 16:10 or 16:9/,
    );
    await assert.rejects(
      inspectClip(await fixture('slow', '160x90', 24), cut),
      /Expected constant 30 fps/,
    );
    await assert.rejects(
      inspectClip(await fixture('extra', '160x90', 30, 2), cut),
      /Expected exactly one video stream and no other tracks/,
    );
  },
);
