import assert from 'node:assert/strict';
import { webvtt } from '../runtime/webvtt.mjs';

export function filmSubtitles(film, lang, placements = {}) {
  assert(lang === 'zh' || lang === 'en', 'Expected subtitle language zh or en');
  const cues = [];
  for (const cut of film.cuts) {
    const placement = Object.hasOwn(placements, cut.id)
      ? placements[cut.id]
      : 'bottom';
    assert(
      placement === 'top' || placement === 'bottom',
      film.id + ' / ' + cut.id + ': Expected subtitle placement top or bottom',
    );
    for (const cue of cut.captions[lang]) {
      cues.push({
        startMs: ((cut.atFrame + cue.inFrame) * 1000) / film.fps,
        endMs: ((cut.atFrame + cue.outFrame) * 1000) / film.fps,
        text: cue.text,
        top: placement === 'top',
      });
    }
  }
  return webvtt(cues);
}
