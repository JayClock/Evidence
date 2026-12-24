import assert from 'node:assert/strict';

const stamp = (ms) => new Date(Math.round(ms)).toISOString().slice(11, 23);

export function webvtt(cues) {
  const lines = ['WEBVTT', ''];
  let previous = 0;
  for (const { startMs, endMs, text, top } of cues) {
    assert(
      Math.round(startMs) >= previous &&
        Math.round(endMs) > Math.round(startMs) &&
        Math.round(endMs) < 86400000,
      'Invalid or overlapping caption timing',
    );
    assert(
      text.trim() &&
        text.split('\n').length <= 2 &&
        !/(?:-->|[<>]|\r|\n\n|https?:|localhost|127\.0\.0\.1|\/Users\/|Bearer |api[_-]?key)/i.test(
          text,
        ),
      'Unsafe or malformed caption',
    );
    previous = Math.round(endMs);
    lines.push(
      `${stamp(startMs)} --> ${stamp(endMs)}${top ? ' line:5%' : ''}`,
      text,
      '',
    );
  }
  return lines.join('\n') + '\n';
}
