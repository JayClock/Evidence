import assert from 'node:assert/strict';
import test from 'node:test';
import scene from './draft-film.mjs';
import { verifyOrder, verifyWindow } from './draft-film-checks.mjs';

test('require the calculated order amount and both inputs', () => {
  const text =
    '订购数量\n3\ni\n约定单价\n¥15.00\ni\n系统自动核定 / 带出\n订单总价\n¥45.00\ni';
  assert.equal(verifyOrder(text).totalMinor, 4500);
  for (const token of ['3', '15.00', '45.00', '系统自动核定'])
    assert.throws(() => verifyOrder(text.replace(token, 'other')));
});
test('check three elapsed days across timezone offsets, not a payment timestamp', () => {
  const text =
    '发起时间\n2026年8月3日 10:00 UTC+08:00\n交付截止时刻\n2026年8月6日 02:00 UTC';
  assert.equal(verifyWindow(text).from, '2026-08-03T02:00:00.000Z');
  for (const earlier of ['09:45', '10:01', 'invalid'])
    assert.throws(() => verifyWindow(text.replace('10:00', earlier)));
});
test('align draft cuts with paired captions and disclose the shortened wait', () => {
  const { cues } = scene;
  const seconds = cues.reduce((s, c) => s + c.seconds, 0);
  assert(seconds >= 60 && seconds <= 90);
  assert.equal(new Set(cues.map((c) => c.id)).size, cues.length);
  for (const cue of cues) assert.equal(cue.en.length, cue.zh.length);
  assert.match(cues[1].zh[0], /剪短等待/);
  assert.match(cues[1].en[0], /shortened/);
});
