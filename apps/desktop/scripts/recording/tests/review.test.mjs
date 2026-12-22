import assert from 'node:assert/strict';
import test from 'node:test';
import { subtitles } from '../review.mjs';
const shot = {
  id: 'confirm',
  captions: { zh: ['付款确认', '成功'], en: ['Confirm payment', 'Accepted'] },
  video: { seconds: 6.033333 },
};
test('bilingual subtitles follow measured cuts and avoid bottom assertions', () => {
  const render = (lang) =>
    subtitles([shot, shot], lang)
      .split('\n')
      .filter((line) => line.includes('-->'));
  assert.deepEqual(render('zh'), render('en'));
  assert.equal(render('zh')[2], '00:00:06.033 --> 00:00:09.050 line:5%');
});
test('reject missing translations, leaked addresses, overlapping markup and excess lines', () => {
  for (const text of [
    '',
    'http://localhost:1234',
    '/Users/person',
    '00 --> 01',
    'a\nb\nc',
    '<b>',
  ])
    assert.throws(() =>
      subtitles([{ ...shot, captions: { zh: [text], en: ['hello'] } }], 'zh'),
    );
  assert.throws(() =>
    subtitles([{ ...shot, captions: { zh: ['a'], en: [] } }], 'zh'),
  );
});
