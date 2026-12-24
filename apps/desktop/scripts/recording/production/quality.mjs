import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const fps = 30;
const sampleRate = 48000;
const samplesPerFrame = sampleRate / fps;
const silencePeakDb = -60;

function timecode(frame) {
  const seconds = Math.floor(frame / fps);
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
    frame % fps,
  ]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

function shot(cut) {
  const { run, scene, shot } = cut.source;
  return `${cut.id} (source ${run}/${scene}/${shot})`;
}

function filmLocation(film, frame) {
  const inFilm = Math.min(frame, film.frames - 1);
  const cuts = film.cuts.filter(
    (c) => c.atFrame <= inFilm && inFilm < c.endFrame,
  );
  return `${film.id} @ ${timecode(frame)} (frame ${frame}) / ${cuts.map(shot).join(' + ')}`;
}

function fraction(text) {
  const [numerator, denominator] = (text ?? '').split('/').map(Number);
  return numerator > 0 && denominator > 0 ? numerator / denominator : NaN;
}

async function probe(file, countFrames = false) {
  try {
    const { stdout, stderr } = await exec(
      'ffprobe',
      [
        '-v',
        'error',
        '-protocol_whitelist',
        'file',
        ...(countFrames
          ? ['-err_detect', 'explode', '-count_frames']
          : ['-show_format']),
        '-show_streams',
        '-of',
        'json',
        resolve(file),
      ],
      { timeout: countFrames ? 120000 : 15000 },
    );
    assert(!stderr.trim(), stderr.trim());
    return JSON.parse(stdout);
  } catch (error) {
    const detail =
      error.stderr?.trim() ||
      (error.code === 'ENOENT'
        ? 'not found on PATH'
        : error.killed
          ? 'timed out'
          : error.message);
    throw new Error(`ffprobe failed: ${detail}`, { cause: error });
  }
}

export async function inspectClip(file, cut) {
  try {
    return validateClipMetadata(await probe(file, true), cut);
  } catch (error) {
    throw new Error(
      `${shot(cut)} @ ${timecode(cut.atFrame)} (frame ${cut.atFrame}): ${error.message}`,
      { cause: error },
    );
  }
}

export function validateClipMetadata({ streams }, cut) {
  const [video] = streams;
  assert(
    streams.length === 1 && video.codec_type === 'video',
    'Expected exactly one video stream and no other tracks',
  );
  const { width, height } = video;
  assert(
    Number.isInteger(width) &&
      Number.isInteger(height) &&
      width > 0 &&
      height > 0 &&
      (width * 10 === height * 16 || width * 9 === height * 16),
    `Expected 16:10 or 16:9 source video, got ${width}x${height}`,
  );
  assert(
    fraction(video.avg_frame_rate) === fps &&
      fraction(video.r_frame_rate) === fps,
    `Expected constant ${fps} fps source video, got ${video.avg_frame_rate} average and ${video.r_frame_rate} nominal`,
  );
  assert(
    Number(video.nb_read_frames) === cut.source.frames,
    `Expected ${cut.source.frames} source frames, decoded ${video.nb_read_frames ?? 'none'}`,
  );
  return { width, height };
}

export function validateFilmMetadata({ streams, format }, film) {
  const head = () => filmLocation(film, 0);
  const tail = () => filmLocation(film, film.frames - 1);
  const video = streams.find((stream) => stream.codec_type === 'video');
  const audio = streams.find((stream) => stream.codec_type === 'audio');
  assert(
    streams.length === 2 && video && audio,
    `${head()}: Expected exactly one video and one audio stream`,
  );
  assert(
    video.codec_name === 'h264' &&
      video.pix_fmt === 'yuv420p' &&
      video.width === 1920 &&
      video.height === 1080,
    `${head()}: Expected 1920x1080 H.264 yuv420p video, got ${video.width}x${video.height} ${video.codec_name} ${video.pix_fmt}`,
  );
  assert(
    fraction(video.avg_frame_rate) === fps &&
      fraction(video.r_frame_rate) === fps,
    `${head()}: Expected ${fps} fps video, got ${video.avg_frame_rate} average and ${video.r_frame_rate} nominal`,
  );
  assert(
    audio.codec_name === 'aac' && Number(audio.sample_rate) === sampleRate,
    `${head()}: Expected AAC audio at ${sampleRate} Hz, got ${audio.codec_name} at ${audio.sample_rate} Hz`,
  );
  assert(
    video.start_pts === 0 && audio.start_pts === 0,
    `${head()}: Expected audio and video to start at frame 0`,
  );
  if (video.nb_frames !== undefined && video.nb_frames !== 'N/A') {
    const declared = Number(video.nb_frames);
    if (declared !== film.frames) {
      const frame =
        Number.isSafeInteger(declared) && declared >= 0
          ? Math.min(declared, film.frames)
          : 0;
      throw new Error(
        `${filmLocation(film, frame)}: Expected ${film.frames} video frames, container declares ${video.nb_frames}`,
      );
    }
  }
  const videoTick = fraction(video.time_base);
  const videoSeconds = video.duration_ts * videoTick;
  assert(
    Math.abs(videoSeconds - film.frames / fps) <= videoTick / 2,
    `${tail()}: Expected video duration of ${film.frames} frames, got ${videoSeconds}s`,
  );
  // Allow encoder padding but do not let it hide a truncated presentation.
  const expectedSeconds = film.frames / fps;
  const audioSeconds = audio.duration_ts * fraction(audio.time_base);
  const audioTailFrames = audioSeconds * fps - film.frames;
  assert(
    audioTailFrames >= -1e-9 && audioTailFrames < 1 - 1e-9,
    `${tail()}: AAC duration ${audioSeconds}s must cover ${expectedSeconds}s with less than one frame of padding`,
  );
  const containerSeconds = Number(format.duration);
  assert(
    Math.abs(containerSeconds * fps - film.frames) < 1 - 1e-9,
    `${tail()}: Container duration ${containerSeconds}s differs from ${expectedSeconds}s by at least one frame`,
  );
}

export function validateDecodedFilm({ frames, samples, peak }, film) {
  if (frames !== film.frames) {
    throw new Error(
      `${filmLocation(film, Math.min(frames, film.frames))}: Expected ${film.frames} decoded video frames, got ${frames}`,
    );
  }
  const expectedSamples = film.frames * samplesPerFrame;
  assert(
    samples >= expectedSamples && samples - expectedSamples < samplesPerFrame,
    `${filmLocation(film, film.frames - 1)}: Expected ${expectedSamples} decoded audio samples per channel (less than one frame of AAC tail padding), got ${samples ?? 'none'}`,
  );
  assert(
    peak > silencePeakDb,
    `${filmLocation(film, 0)}: Audio is silent across the entire film (peak ${peak ?? 'unavailable'} dBFS, must exceed ${silencePeakDb} dBFS)`,
  );
}

async function decodeFilm(file, film) {
  // Decode in presentation order without seeking or duplicating frames. This
  // checks timestamps even inside dissolves, not just at convenient keyframes.
  const child = spawn(
    'ffmpeg',
    [
      '-hide_banner',
      '-nostdin',
      '-nostats',
      '-v',
      'info',
      '-xerror',
      '-err_detect',
      'explode',
      '-protocol_whitelist',
      'file',
      '-copyts',
      '-i',
      resolve(file),
      '-map',
      '0:v:0',
      '-map',
      '0:a:0',
      '-vsync',
      '0',
      '-vf',
      'showinfo=checksum=0',
      '-af',
      'astats=measure_perchannel=none:measure_overall=Peak_level+Number_of_samples',
      '-f',
      'null',
      '-',
    ],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  let frames = 0;
  let tick;
  let videoProblem;
  let peak;
  let samples;
  let diagnostic;
  createInterface({ input: child.stderr }).on('line', (line) => {
    if (line.includes('Parsed_showinfo_')) {
      const config = /\bconfig in time_base: (\d+\/\d+)/.exec(line);
      if (config) tick = fraction(config[1]);
      const frame =
        /\bn:\s*\d+\s+pts:\s*(\S+).*?\bfmt:(\S+).*?\bs:(\d+x\d+)/.exec(line);
      if (!frame) return;
      const [, pts, pixels, size] = frame;
      if (!videoProblem && (pixels !== 'yuv420p' || size !== '1920x1080')) {
        videoProblem = {
          frame: frames,
          detail: `Decoded ${size} ${pixels}, expected 1920x1080 yuv420p`,
        };
      }
      if (
        !videoProblem &&
        !(Math.abs(Number(pts) * tick - frames / fps) <= tick / 2)
      ) {
        videoProblem = {
          frame: frames,
          detail: `Unexpected decoded video timestamp (PTS ${pts})`,
        };
      }
      frames++;
    } else if (line.includes('Parsed_astats_')) {
      const level = /\bPeak level dB: (\S+)/.exec(line);
      if (level) peak = level[1] === '-inf' ? -Infinity : Number(level[1]);
      const count = /\bNumber of samples: (\d+)/.exec(line);
      if (count) samples = Number(count[1]);
    } else if (
      /\b(?:error|invalid|corrupt|failed)\b/i.test(line) &&
      line !== 'Conversion failed!'
    ) {
      diagnostic = line.trim();
    }
  });
  const result = await new Promise((done) => {
    child.once('error', (error) =>
      done(error.code === 'ENOENT' ? 'not found on PATH' : error.message),
    );
    child.once('close', (code, signal) =>
      done(code === 0 ? null : (diagnostic ?? `exit ${code ?? signal}`)),
    );
  });
  if (videoProblem)
    throw new Error(
      `${filmLocation(film, videoProblem.frame)}: ${videoProblem.detail}`,
    );
  if (result)
    throw new Error(
      `${filmLocation(film, frames)}: FFmpeg decode failed near this frame: ${result}`,
    );
  validateDecodedFilm({ frames, samples, peak }, film);
}

export async function checkFilm(file, film) {
  let metadata;
  try {
    metadata = await probe(file);
  } catch (error) {
    throw new Error(`${filmLocation(film, 0)}: ${error.message}`, {
      cause: error,
    });
  }
  validateFilmMetadata(metadata, film);
  await decodeFilm(file, film);
}
