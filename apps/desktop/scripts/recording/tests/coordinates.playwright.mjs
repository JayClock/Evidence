import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { chromium } from 'playwright-core';
import { capture } from '../runtime/capture.mjs';
import { director } from '../runtime/director.mjs';

const fixture = (body) =>
  'data:text/html,' +
  encodeURIComponent(`
  <!doctype html>
  <style>
    body { margin: 0 }
    button { appearance: none; border: 0; padding: 0 }
  </style>
  ${body}
  <script>
    window.addEventListener('click', (event) => {
      if (event.isTrusted) window.lastClick = performance.timeOrigin + event.timeStamp;
    }, true);
  </script>
`);

// Explicit browser test; no workspace, desktop, FFmpeg, or network required.
test('records real input and clipped geometry across a same-tab navigation', async (t) => {
  const temp = await mkdtemp(path.join(tmpdir(), 'recording-coordinates-'));
  t.after(() => rm(temp, { recursive: true, force: true }));
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL,
  });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 320, height: 240 },
    deviceScaleFactor: 2,
  });
  await page.goto(
    fixture(`
    <div style="margin:12px; width:120px; height:70px; overflow:auto; border:4px solid black; scrollbar-width:none">
      <div style="width:140px; height:45px"></div>
      <button style="width:140px; height:40px" onclick="this.remove()">Remove me</button>
      <div style="height:160px"></div>
      <button style="width:60px; height:36px">Scroll target</button>
      <div style="height:90px"></div>
    </div>
    <button hidden>Hidden</button>
    <div style="width:50px;height:10px;overflow:clip">
      <button style="margin-top:20px">Clipped</button>
    </div>
  `),
  );
  const button = (name) => page.getByRole('button', { name, exact: true });
  let pointerTime;
  let keyboardTime;
  const result = await capture(
    page,
    path.join(temp, 'shot'),
    async (mark) => {
      const remove = button('Remove me');
      await mark(remove, 'partial');
      await page.mouse.move(70, 71, { steps: 4 });
      const hit = await page.evaluate(
        () => document.elementFromPoint(70, 71)?.tagName,
      );
      assert.equal(hit, 'BUTTON');
      await page.mouse.click(70, 71);
      await remove.waitFor({ state: 'detached' });
      pointerTime = await page.evaluate(() => window.lastClick);

      // A mark can reveal a real offscreen target but cannot invent a click.
      await mark(button('Scroll target'), 'scrolled');
      await assert.rejects(
        mark(remove, 'missing'),
        /Mark "missing": .*missing or detached/,
      );
      await assert.rejects(
        mark(page.getByText('Hidden', { exact: true }), 'hidden'),
        /Mark "hidden": hidden or empty/,
      );
      await assert.rejects(
        mark(button('Clipped'), 'clipped'),
        /Mark "clipped": outside the visible clip/,
      );

      await page.goto(
        fixture(`
        <button style="position:absolute;right:1px;bottom:1px;width:80px;height:40px" onclick="this.remove()">Activate</button>
        <div style="width:12px;height:12px;overflow:clip">
          <button style="position:fixed;top:2px;right:-8px;width:24px;height:20px">Corner</button>
        </div>
        <span onclick="this.remove()">Synthetic</span>
    `),
      );
      await page.getByText('Synthetic').evaluate((node) => node.click());
      const activate = button('Activate');
      await activate.press('Enter');
      await activate.waitFor({ state: 'detached' });
      keyboardTime = await page.evaluate(() => window.lastClick);
      await mark(button('Corner'), 'corner');
    },
    AbortSignal.timeout(10000),
    { recordActions: true },
  );

  const { actions } = result;
  assert.equal(result.timestamps[0], 0);
  for (const [index, { time }] of actions.entries()) {
    assert.ok(
      time >= (actions[index - 1]?.time ?? 0) && time <= result.duration,
    );
  }
  const marks = actions.filter(({ kind }) => kind === 'mark');
  assert.deepEqual(
    marks.map(({ label, pointer }) => [label, pointer]),
    [
      ['partial', null],
      ['scrolled', null],
      ['corner', null],
    ],
  );
  assert.deepEqual(marks[0].rect, { x: 16, y: 61, width: 140, height: 40 });
  assert.deepEqual(marks[0].visibleRect, {
    x: 16,
    y: 61,
    width: 120,
    height: 25,
  });
  assert.deepEqual(marks[0].viewport, {
    x: 0,
    y: 0,
    width: 320,
    height: 240,
    scale: 1,
    devicePixelRatio: 2,
  });
  assert.deepEqual(marks[1].visibleRect, marks[1].rect);
  assert.deepEqual(marks[2].rect, { x: 304, y: 2, width: 24, height: 20 });
  assert.deepEqual(marks[2].visibleRect, {
    x: 304,
    y: 2,
    width: 16,
    height: 20,
  });
  const clicks = actions.filter(({ kind }) => kind === 'click');
  assert.deepEqual(
    clicks.map(({ input, pointer, rect }) => ({ input, pointer, rect })),
    [
      { input: 'pointer', pointer: { x: 70, y: 71 }, rect: marks[0].rect },
      {
        input: 'keyboard',
        pointer: null,
        rect: { x: 239, y: 199, width: 80, height: 40 },
      },
    ],
  );
  const move = actions.findLast(
    ({ kind, time }) => kind === 'move' && time <= clicks[0].time,
  );
  assert.deepEqual(move.pointer, clicks[0].pointer);
  assert.deepEqual(move.visibleRect, marks[0].visibleRect);
  assert.ok(
    actions.some(
      ({ kind, scroll, rect }) =>
        kind === 'scroll' && scroll.y > 0 && rect.width === 128,
    ),
  );
  assert.ok(
    actions.some(
      ({ kind, pointer, rect }) =>
        kind === 'key' && pointer === null && rect.x === 239,
    ),
  );
  assert.doesNotMatch(
    JSON.stringify(actions),
    /Remove me|Scroll target|Activate|Synthetic|data:text/,
  );

  // The first-frame time base survives a document change and preserves input timing.
  const elapsed = (clicks[1].time - clicks[0].time) * 1000;
  assert.ok(Math.abs(elapsed - (keyboardTime - pointerTime)) < 0.01);

  const initialPage = await browser.newPage();
  const manifest = { scene: 'enterprise-geometry', mode: 'record', shots: [] };
  const d = director({
    page: initialPage,
    temp,
    manifest,
    signal: AbortSignal.timeout(5000),
  });
  d.page = page;
  // Intentional failure exercises shot-scoped diagnostics before encoding.
  await assert.rejects(
    d.shot('switched-page', async () => {
      await d.mark(button('Corner'), 'current tab');
      await d.mark(button('Activate'), 'stale control');
    }),
    /Shot switched-page: Mark "stale control": target is missing or detached/,
  );
});
