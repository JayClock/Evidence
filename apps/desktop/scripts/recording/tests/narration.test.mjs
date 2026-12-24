import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  narrationPlacement,
  renderNarration,
} from '../production/narration.mjs';
import { filmSubtitles } from '../production/subtitles.mjs';

const opening = {
  id: 'opening',
  atFrame: 0,
  endFrame: 10,
  inFrame: 70,
  outFrame: 80,
  narration: { text: '中文旁白样例' },
  captions: {
    zh: [{ inFrame: 1, outFrame: 6, text: '应付80万元。\n缺20万元。' }],
    en: [{ inFrame: 2, outFrame: 8, text: '¥800k due. ¥200k short.' }],
  },
};
const closing = {
  id: 'closing',
  atFrame: 8,
  endFrame: 14,
  inFrame: 15,
  outFrame: 21,
  narration: { text: '中文结尾样例' },
  captions: {
    zh: [{ inFrame: 0, outFrame: 5, text: '已结清。' }],
    en: [{ inFrame: 1, outFrame: 4, text: 'Settled.' }],
  },
};
const film = {
  id: 'sample-film',
  fps: 30,
  frames: 14,
  cuts: [opening, closing],
};

test('narration starts on the timeline and retains the last in-bounds sample', () => {
  assert.deepEqual(narrationPlacement(closing, 9600), {
    id: 'closing',
    start: 12800,
    end: 22400,
  });
  assert.throws(
    () => narrationPlacement(closing, 9601),
    /closing: Narration exceeds cut \(9601 > 9600 samples\); shorten the script/,
  );
  assert.throws(
    () => narrationPlacement(closing, 0),
    /closing: No decoded narration samples/,
  );
});

test('a dissolve may overlap pictures but not the narration samples', () => {
  const adjacent = narrationPlacement(opening, 12800);
  assert.equal(narrationPlacement(closing, 149, adjacent).end, 12949);
  const overlapping = narrationPlacement(opening, 12801);
  assert.throws(
    () => narrationPlacement(closing, 149, overlapping),
    /closing: Narration overlaps cut opening/,
  );
});

test('missing approved audio reports the cut before opening any inputs', async () => {
  const missingAudio = {
    ...film,
    cuts: [
      {
        ...opening,
        narration: {
          ...opening.narration,
          audio: { file: 'opening.wav', sha256: 'a'.repeat(64) },
        },
      },
      closing,
    ],
  };
  await assert.rejects(
    renderNarration(missingAudio, '', 'unused.wav'),
    /sample-film \/ closing: Missing approved narration audio/,
  );
});

test('a changed asset is refused without replacing an existing deliverable', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'narration-test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const output = path.join(dir, 'out.wav');
  const asset = 'opening.txt';
  await writeFile(path.join(dir, asset), 'fixture changed');
  await writeFile(output, 'existing deliverable');
  const changed = {
    ...film,
    frames: opening.endFrame,
    cuts: [
      {
        ...opening,
        narration: {
          ...opening.narration,
          audio: {
            file: asset,
            sha256: createHash('sha256')
              .update('original fixture')
              .digest('hex'),
          },
        },
      },
    ],
  };
  await assert.rejects(
    renderNarration(changed, dir, output, async () => {
      assert.fail('A changed asset cannot use approved cached PCM');
    }),
    /opening: Narration asset SHA-256 does not match/,
  );
  assert.equal(await readFile(output, 'utf8'), 'existing deliverable');
});

test('bilingual WebVTT maps edited cues through the dissolve with per-cut placement', () => {
  assert.equal(
    filmSubtitles(film, 'zh', { opening: 'top', closing: 'bottom' }),
    'WEBVTT\n\n00:00:00.033 --> 00:00:00.200 line:5%\n应付80万元。\n缺20万元。\n\n' +
      '00:00:00.267 --> 00:00:00.433\n已结清。\n\n',
  );
  assert.equal(
    filmSubtitles(film, 'en'),
    'WEBVTT\n\n00:00:00.067 --> 00:00:00.267\n¥800k due. ¥200k short.\n\n' +
      '00:00:00.300 --> 00:00:00.400\nSettled.\n\n',
  );
  assert.throws(
    () => filmSubtitles(film, 'fr'),
    /Expected subtitle language zh or en/,
  );
  assert.throws(
    () => filmSubtitles(film, 'zh', { closing: 'side' }),
    /sample-film \/ closing: Expected subtitle placement top or bottom/,
  );
});
