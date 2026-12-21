import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { resizeWorkbench, switchLensByShortcut } from './workbench-layout.mjs';

// Arm before dispatch: the whole exit can fit between two CDP round trips.
// Seek all related transitions on the same timeline, not successive frames.
export async function armMotion(page, selector, property) {
  await page.evaluate(
    ({ selector, property }) => {
      const observer = new MutationObserver(() => {
        const animations = [...document.querySelectorAll(selector)].flatMap(
          (el) => el.getAnimations(),
        );
        if (!animations.some((a) => a.transitionProperty === property)) return;
        observer.disconnect();
        animations.forEach((a) => a.pause());
        window.motionSample = animations;
      });
      observer.observe(document.body, {
        subtree: true,
        attributes: true,
        childList: true,
      });
    },
    { selector, property },
  );
}

export async function seekMotion(page, fraction) {
  await page.evaluate((fraction) => {
    if (!window.motionSample) throw Error('Expected transition did not start');
    for (const animation of window.motionSample) {
      animation.currentTime =
        fraction * animation.effect.getComputedTiming().duration;
    }
  }, fraction);
}

export async function resumeMotion(page) {
  await page.evaluate(() => {
    for (const animation of window.motionSample) {
      if (animation.playState === 'paused') animation.play();
    }
    delete window.motionSample;
  });
}

export async function settle(locator) {
  await locator.evaluateAll((elements) =>
    Promise.allSettled(
      elements.flatMap((el) => el.getAnimations().map((a) => a.finished)),
    ),
  );
}

export async function motionEvidence(page, error) {
  const screenshot = path.join(
    process.env.EVIDENCE_LAYOUT_SHOTS || tmpdir(),
    `motion-failure-${Date.now()}.png`,
  );
  console.error(
    'Motion failed',
    screenshot,
    await page
      .evaluate(() => ({
        viewport: [window.innerWidth, window.innerHeight],
        reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
        focus: document.activeElement?.outerHTML.slice(0, 180),
        camera: document.querySelector('.react-flow__viewport')?.style
          .transform,
        surfaces: [
          ...document.querySelectorAll(
            '[data-surface-motion], [data-workbench-pane]',
          ),
        ].map((el) => ({
          name: el.id || el.dataset.surfaceMotion,
          rect: el.getBoundingClientRect().toJSON(),
          opacity: getComputedStyle(el).opacity,
        })),
      }))
      .then(JSON.stringify)
      .catch(String),
  );
  await page.screenshot({ path: screenshot }).catch(console.error);
  throw error;
}

export function stableCamera(page) {
  return page
    .locator('[data-region="canvas-viewport"] .react-flow__viewport')
    .evaluate(async (el) => {
      let transform = el.style.transform;
      for (let stable = 0; stable < 3; ) {
        await new Promise(requestAnimationFrame);
        stable = transform === el.style.transform ? stable + 1 : 0;
        transform = el.style.transform;
      }
      return transform;
    });
}

export async function checkPaneMotion(page, stage, reduced) {
  const measure = (fraction) =>
    stage.evaluate((el, fraction) => {
      const box = (selector) =>
        el.querySelector(selector).getBoundingClientRect();
      const rail = box('#flow-navigator');
      const graph = box('#workbench-canvas');
      const nav = box('[aria-label="业务流"]');
      const canvas = box('[data-region="canvas-viewport"]');
      const tools = box('[aria-label="画布工具"]');
      return {
        fraction,
        tracks: [rail.width, graph.width],
        content: [
          nav.x,
          nav.width,
          canvas.right,
          canvas.width,
          canvas.height,
          tools.height,
        ],
        camera: el.querySelector('.react-flow__viewport').style.transform,
      };
    }, fraction);
  const splitter = (name) => page.getByRole('separator', { name });
  const left = splitter('调整流程导航宽度');
  const right = splitter('调整伴随图宽度');
  const resized = () =>
    page
      .locator('[data-region="workspace-stage"][data-resizing]')
      .waitFor({ state: 'detached' });
  const defaults = (await measure(0)).tracks;
  for (const custom of [false, true]) {
    if (custom) {
      await left.press('ArrowRight');
      await right.press('ArrowLeft');
      await resized();
      assert.deepEqual(
        (await measure(1)).tracks,
        defaults.map((w) => w + 12),
      );
    }
    await stableCamera(page);
    const start = await measure(0);
    if (custom) {
      for (const checked of [true, false]) {
        await switchLensByShortcut(page);
        await page.getByRole('radio', { name: '工程视角', checked }).waitFor();
        assert.deepEqual((await measure(0)).tracks, start.tracks);
        assert.equal(await stableCamera(page), start.camera);
      }
    }
    for (const [index, key] of [
      'ControlOrMeta+B',
      'ControlOrMeta+I',
    ].entries()) {
      for (const opening of [false, true]) {
        if (!reduced)
          await armMotion(
            page,
            '[data-region="workspace-stage"]',
            'grid-template-columns',
          );
        await page.keyboard.press(key);
        const samples = [];
        if (!reduced) {
          for (const fraction of [0.2, 0.5, 0.8]) {
            await seekMotion(page, fraction);
            samples.push(await measure(fraction));
          }
          await resumeMotion(page);
        }
        await settle(stage);
        await stableCamera(page);
        samples.push(await measure(1));
        const evidence = JSON.stringify({
          custom,
          key,
          opening,
          start,
          samples,
        });
        for (const sample of samples) {
          assert.deepEqual(sample.content, start.content, evidence);
          assert.equal(sample.camera, start.camera, evidence);
        }
        assert.equal(
          samples.at(-1).tracks[index],
          opening ? start.tracks[index] : 0,
          evidence,
        );
        if (!reduced)
          assert(
            samples.some(
              (s) =>
                s.tracks[index] > 0 && s.tracks[index] < start.tracks[index],
            ),
            evidence,
          );
      }
      await page.keyboard.press(key);
      await page.keyboard.press(key);
      await settle(stage);
      await stableCamera(page);
      assert.deepEqual(await measure(0), start);
    }
  }
  await left.press('Home');
  await resized();
  const handle = await right.boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + 20);
  await page.mouse.down();
  await page.mouse.move(handle.x - 240, handle.y + 20);
  await page.waitForFunction(() =>
    document
      .querySelector('[data-region="workspace-stage"]')
      ?.hasAttribute('data-resizing'),
  );
  const dragged = (await measure(1)).tracks[1];
  assert(dragged > defaults[1] + 12);
  assert(await stage.evaluate((el) => !el.getAnimations().length));
  await page.mouse.up();
  await resized();
  // Keep the previous inner width while clipped; reopen to the new clamp,
  // then recover the user's width when the workspace has room again.
  const viewport = await page.evaluate(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));
  await page.keyboard.press('ControlOrMeta+I');
  await settle(stage);
  const hidden = await measure(1);
  await resizeWorkbench(page, 1180, viewport.height);
  assert.equal((await measure(1)).content[3], hidden.content[3]);
  await page.keyboard.press('ControlOrMeta+I');
  await settle(stage);
  const limited = await measure(1);
  assert.equal(limited.tracks[0], 254);
  assert.equal(limited.tracks[1], 1180 - limited.tracks[0] - 360);
  assert.equal(limited.content[3], limited.tracks[1] - 1);
  await resizeWorkbench(page, viewport.width, viewport.height);
  await settle(stage);
  assert.equal((await measure(1)).tracks[1], dragged);
  await right.dblclick();
  await resized();
  assert.deepEqual((await measure(1)).tracks, defaults);
  await stableCamera(page);
}

export async function checkDeliveryFocus(page, sheet, reduced) {
  const toggle = () => page.keyboard.press('ControlOrMeta+E');
  const assertInside = async (action) => {
    assert.equal(await sheet.count(), 1);
    const inside = await sheet.evaluate(
      (el) =>
        el.dataset.state === 'open' && el.contains(document.activeElement),
    );
    assert(
      inside,
      JSON.stringify({
        action,
        trace: await page.evaluate(() => window.sheetTrace),
      }),
    );
  };
  await page.evaluate(() => {
    window.sheetTrace = [];
    const trace = new AbortController();
    window.stopSheetTrace = () => trace.abort();
    const log = (event) =>
      window.sheetTrace.push([
        event.type,
        event.target.tagName,
        event.target.getAttribute('role'),
      ]);
    document.addEventListener(
      'focusScope.autoFocusOnMount',
      (event) => {
        log(event);
        event.target.addEventListener('focusScope.autoFocusOnUnmount', log, {
          signal: trace.signal,
        });
      },
      { capture: true, signal: trace.signal },
    );
    document.addEventListener('focusin', log, { signal: trace.signal });
  });
  await toggle();
  await sheet.waitFor();
  for (const fraction of [0.3, 0.7]) {
    await settle(sheet);
    const tab = sheet.getByRole('button', {
      name: '交付前检查',
      expanded: true,
    });
    await tab.focus();
    const node = await sheet.elementHandle();
    if (!reduced)
      await armMotion(
        page,
        '[data-workbench-delivery], [data-slot="sheet-overlay"]',
        'opacity',
      );
    await toggle();
    if (reduced) await sheet.waitFor({ state: 'detached' });
    else {
      await seekMotion(page, fraction);
      assert.equal(await sheet.getAttribute('data-state'), 'closed');
      const opacity = await sheet.evaluate((el) =>
        Number(getComputedStyle(el).opacity),
      );
      assert(opacity > 0 && opacity < 1, JSON.stringify({ fraction, opacity }));
    }
    await toggle();
    await sheet.waitFor();
    if (!reduced) {
      assert(await sheet.evaluate((el, prev) => el === prev, node));
      await resumeMotion(page);
    }
    await settle(sheet);
    await assertInside('reopen at ' + fraction);
    if (!reduced)
      assert(await tab.evaluate((el) => el === document.activeElement));
    for (const key of ['Shift+Tab', 'Tab']) {
      await page.keyboard.press(key);
      await assertInside(key);
    }
  }
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'detached' });
  const origin = page.locator('[data-workbench-trigger="delivery"]');
  await origin.focus();
  for (let i = 0; i < 5; i++) await toggle();
  await sheet.waitFor();
  await settle(sheet);
  await assertInside('five toggles');
  await page.keyboard.press('Escape');
  await sheet.waitFor({ state: 'detached' });
  await origin.and(page.locator(':focus')).waitFor();
  await page.evaluate(() => {
    window.stopSheetTrace();
    delete window.stopSheetTrace;
    delete window.sheetTrace;
  });
}

export async function checkDockExit(page, dock, reduced) {
  const body = dock.locator('[data-canvas-ai="dock"]');
  const input = page.getByRole('textbox', { name: '业务场景' });
  const toggle = page.locator('[data-canvas-thread-toggle]');
  const draft = await input.inputValue();
  const story = page.getByRole('region', { name: '业务故事', exact: true });
  const before = await story.boundingBox();
  await input.fill('第一行');
  const single = await input.boundingBox();
  await input.press('End');
  await input.press('Shift+Enter');
  await input.press('2');
  assert.equal(await input.inputValue(), '第一行\n2');
  assert((await input.boundingBox()).height > single.height);
  assert.deepEqual(await story.boundingBox(), before);
  await input.fill('未发送的草稿');
  await settle(dock);
  const height = (await dock.boundingBox()).height;
  const thread = await body.elementHandle();
  const readerHeight = (await body.boundingBox()).height;
  await body.getByRole('button', { name: '展开阅读' }).click();
  const restore = body.getByRole('button', { name: '恢复大小', pressed: true });
  await restore.waitFor();
  assert((await body.boundingBox()).height > readerHeight);
  await restore.click();
  assert.equal((await body.boundingBox()).height, readerHeight);
  await input.focus();
  if (!reduced)
    await armMotion(page, '[data-surface-motion="dock"]', 'opacity');
  await page.keyboard.press('Escape');
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false');
  assert(await toggle.evaluate((el) => document.activeElement === el));
  if (!reduced) {
    for (const fraction of [0, 0.35, 0.9]) {
      await seekMotion(page, fraction);
      const sample = await dock.evaluate((el) => ({
        height: el.getBoundingClientRect().height,
        opacity: Number(getComputedStyle(el).opacity),
        inert: el.inert,
        composer: el
          .closest('[data-region="editor-ai-composer"]')
          .getBoundingClientRect().height,
      }));
      const evidence = JSON.stringify({
        action: 'close dock',
        fraction,
        height,
        sample,
      });
      assert(Math.abs(sample.height - height) <= 1, evidence);
      assert(
        sample.inert && sample.opacity > 0 && (!fraction || sample.opacity < 1),
        evidence,
      );
      assert.equal(sample.composer, 44, evidence);
    }
    await page.keyboard.press('ControlOrMeta+L');
    await resumeMotion(page);
    await settle(dock);
    assert.equal(await body.count(), 1);
    assert(await body.evaluate((el, previous) => el === previous, thread));
    assert.equal(await input.inputValue(), '未发送的草稿');
    assert(await input.evaluate((el) => el === document.activeElement));
    await page.keyboard.press('Escape');
  }
  await body.waitFor({ state: 'hidden' });
  assert.equal(await dock.getAttribute('aria-hidden'), 'true');
  assert(await dock.evaluate((el) => el.inert));
  assert.equal(
    await toggle.getAttribute('aria-controls'),
    await dock.getAttribute('id'),
  );
  await toggle.press('Enter');
  await body.waitFor();
  assert(await body.evaluate((el, previous) => el === previous, thread));
  assert.equal(await input.inputValue(), '未发送的草稿');
  assert(await body.evaluate((el) => document.activeElement === el));
  await input.fill(draft);
  await page.keyboard.press('Escape');
  await body.waitFor({ state: 'hidden' });
}

export async function checkStoryMotion(page, reduced) {
  const rows = page
    .getByRole('region', { name: '业务故事' })
    .locator('[data-story-step]');
  const toggle = (i) =>
    rows.nth(i).locator('[aria-expanded][aria-controls]').first();
  const initial = await rows.evaluateAll((items) =>
    items.findIndex((el) => el.matches('[aria-current=step]')),
  );
  const details = '[data-story-step] [data-motion-disclosure][id]';
  const tracks = page.locator(details);
  const measure = (fraction) =>
    rows.evaluateAll((items, fraction) => {
      const [first, second, third] = items;
      const detail = (row) =>
        document.getElementById(
          row
            .querySelector('[aria-expanded][aria-controls]')
            .getAttribute('aria-controls'),
        );
      return {
        fraction,
        heights: [first, second].map(
          (row) => detail(row).getBoundingClientRect().height,
        ),
        top:
          third.getBoundingClientRect().top - first.getBoundingClientRect().top,
      };
    }, fraction);
  if ((await toggle(0).getAttribute('aria-expanded')) !== 'true')
    await toggle(0).click();
  await settle(tracks);
  for (const target of [1, 0]) {
    const samples = [await measure(0)];
    if (!reduced) await armMotion(page, details, 'grid-template-rows');
    await toggle(target).click();
    if (!reduced) {
      for (const fraction of [0.15, 0.35, 0.65, 0.85]) {
        await seekMotion(page, fraction);
        samples.push(await measure(fraction));
      }
      await resumeMotion(page);
    }
    await settle(tracks);
    samples.push(await measure(1));
    const start = samples[0],
      end = samples.at(-1);
    const evidence = JSON.stringify({ target, samples });
    assert.equal(end.heights[1 - target], 0, evidence);
    assert(end.heights[target] > 0, evidence);
    for (const [i, sample] of samples.entries()) {
      assert(
        sample.top >= Math.min(start.top, end.top) - 1 &&
          sample.top <= Math.max(start.top, end.top) + 1,
        evidence,
      );
      if (!i) continue;
      assert(
        sample.heights[target] >= samples[i - 1].heights[target],
        evidence,
      );
      assert(
        sample.heights[1 - target] <= samples[i - 1].heights[1 - target],
        evidence,
      );
    }
    if (!reduced)
      for (const i of [0, 1])
        assert(
          samples.some(
            (s) =>
              s.heights[i] > 0 &&
              s.heights[i] < Math.max(start.heights[i], end.heights[i]),
          ),
          evidence,
        );
  }
  for (const i of [1, 2]) await toggle(i).press('Enter');
  await settle(tracks);
  assert.deepEqual(
    await rows.evaluateAll((items) =>
      items.map(
        (el) =>
          el.querySelector('[aria-expanded][aria-controls]').ariaExpanded ===
          'true',
      ),
    ),
    Array.from({ length: await rows.count() }, (_, i) => i === 2),
  );
  if (initial !== 2) await toggle(Math.max(0, initial)).click();
  await settle(tracks);
  if (reduced) {
    const closed = page.locator('[data-motion-disclosure][data-state=closed]');
    const heights = await closed.evaluateAll((items) =>
      items
        .filter((el) => el.firstElementChild?.childElementCount)
        .map((el) => el.getBoundingClientRect().height),
    );
    assert(
      heights.length && heights.every((height) => height === 0),
      JSON.stringify(heights),
    );
  }
}
