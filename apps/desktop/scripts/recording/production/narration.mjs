import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createReadStream, createWriteStream } from 'node:fs';
import { mkdtemp, open, realpath, rename, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { promisify } from 'node:util';
import { fileDigest } from '../runtime/workspace.mjs';

const exec = promisify(execFile);
const fps = 30;
const sampleRate = 48000;
const samplesPerFrame = sampleRate / fps;
const channels = 2;
const bytesPerSampleFrame = channels * 2; // Interleaved signed 16-bit PCM.
const headerSize = 44;

export function narrationPlacement(cut, samples, previous) {
  const start = cut.atFrame * samplesPerFrame;
  const end = start + samples;
  const available = (cut.endFrame - cut.atFrame) * samplesPerFrame;
  assert(
    Number.isSafeInteger(samples) && samples > 0,
    cut.id + ': No decoded narration samples',
  );
  assert(
    samples <= available,
    `${cut.id}: Narration exceeds cut (${samples} > ${available} samples); shorten the script, extend or split the cut`,
  );
  assert(
    !previous || start >= previous.end,
    `${cut.id}: Narration overlaps cut ${previous?.id}`,
  );
  return { id: cut.id, start, end };
}

function wavHeader(bytes) {
  const header = Buffer.alloc(headerSize);
  header.write('RIFF', 0);
  header.writeUInt32LE(headerSize - 8 + bytes, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * bytesPerSampleFrame, 28);
  header.writeUInt16LE(bytesPerSampleFrame, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(bytes, 40);
  return header;
}

async function approvedNarrationFile(root, ref, output) {
  assert(
    ref.file
      .split('/')
      .every((part) => /^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(part)),
    'Expected a portable relative narration asset path',
  );
  const file = path.join(root, ref.file);
  assert(
    (await realpath(file)) === file && (await stat(file)).isFile(),
    'Unsafe narration asset',
  );
  assert(
    file !== output,
    'Output WAV would replace an approved narration asset',
  );
  assert(
    (await fileDigest(file)) === ref.sha256,
    'Narration asset SHA-256 does not match',
  );
  return file;
}

async function decodeNarration(file, pcm) {
  let log;
  try {
    ({ stderr: log } = await exec('ffmpeg', [
      '-hide_banner',
      '-nostdin',
      '-nostats',
      '-y',
      '-xerror',
      '-loglevel',
      'info',
      '-protocol_whitelist',
      'file',
      // Accept self-contained formats, not playlists with indirect inputs.
      '-format_whitelist',
      'aac,aiff,caf,flac,matroska,mov,mp3,ogg,wav',
      '-i',
      file,
      '-map',
      '0:a:0',
      '-af',
      `aformat=sample_fmts=s16:sample_rates=${sampleRate}:channel_layouts=stereo,volumedetect`,
      '-c:a',
      'pcm_s16le',
      '-f',
      's16le',
      pcm,
    ]));
  } catch (error) {
    const detail = error.stderr?.trim().split('\n').at(-1) || error.message;
    throw new Error('Cannot decode narration audio: ' + detail, {
      cause: error,
    });
  }
  const peaks = log.matchAll(
    /^\[Parsed_volumedetect_\d+ @ [^\]\r\n]+\] max_volume: (-inf|-?\d+(?:\.\d+)?) dB$/gm,
  );
  let peak = -Infinity;
  let measured = false;
  for (const [, decibels] of peaks) {
    measured = true;
    if (decibels !== '-inf') peak = Math.max(peak, Number(decibels));
  }
  assert(measured, 'Could not measure narration peak');
  assert(peak > -60, 'Silent narration (peak at or below −60 dBFS)');
}

async function narrationSamples(pcm) {
  // Count decoded 48 kHz samples, not container duration or rounded timestamps.
  const samples = (await stat(pcm)).size / bytesPerSampleFrame;
  assert(
    Number.isSafeInteger(samples) && samples > 0,
    'No decoded narration samples',
  );
  return samples;
}

export async function renderNarration(film, assetsDir, outputWav, cachePCM) {
  const bytes = film.frames * samplesPerFrame * bytesPerSampleFrame;
  assert(
    film.fps === fps &&
      Number.isSafeInteger(film.frames) &&
      film.frames > 0 &&
      bytes <= 0xffffffff - (headerSize - 8),
    film.id + ': Invalid film length or frame rate for PCM WAV',
  );
  for (const cut of film.cuts) {
    const audio = cut.narration?.audio;
    assert(
      audio?.file && audio.sha256,
      `${film.id} / ${cut.id}: Missing approved narration audio`,
    );
  }

  const root = await realpath(assetsDir);
  const directory = await realpath(path.dirname(outputWav));
  const output = path.join(directory, path.basename(outputWav));
  const temporary = await mkdtemp(path.join(directory, '.narration-'));
  try {
    const wav = path.join(temporary, 'track.wav');
    const handle = await open(wav, 'wx');
    try {
      await handle.writeFile(wavHeader(bytes));
      // Unwritten samples are digital silence, including gaps and the tail.
      await handle.truncate(headerSize + bytes);
    } finally {
      await handle.close();
    }

    const decoded = new Map();
    let previous;
    for (const cut of film.cuts) {
      const ref = cut.narration.audio;
      let asset = decoded.get(ref.file);
      try {
        if (!asset) {
          const file = await approvedNarrationFile(root, ref, output);
          let pcm;
          if (cachePCM) {
            pcm = await cachePCM(ref.sha256, (filePath) =>
              decodeNarration(file, filePath),
            );
          } else {
            pcm = path.join(temporary, decoded.size + '.pcm');
            await decodeNarration(file, pcm);
          }
          asset = {
            pcm,
            samples: await narrationSamples(pcm),
            sha256: ref.sha256,
          };
          decoded.set(ref.file, asset);
        }
        assert(
          asset.sha256 === ref.sha256,
          'Conflicting narration asset SHA-256',
        );
      } catch (error) {
        throw new Error(`${film.id} / ${cut.id}: ${error.message}`, {
          cause: error,
        });
      }
      const placement = narrationPlacement(cut, asset.samples, previous);
      await pipeline(
        createReadStream(asset.pcm),
        createWriteStream(wav, {
          flags: 'r+',
          start: headerSize + placement.start * bytesPerSampleFrame,
        }),
      );
      previous = placement;
    }
    await rename(wav, output);
    return outputWav;
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}
