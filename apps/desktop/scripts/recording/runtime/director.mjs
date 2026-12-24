import assert from 'node:assert/strict';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { capture, MediaError } from './capture.mjs';
import { ready } from './desktop.mjs';
import { encode } from './media.mjs';

export function director({ page, workspace, runDir, temp, manifest, signal }) {
  const { mode } = manifest;
  const recordActions =
    mode === 'record' && manifest.scene.startsWith('enterprise-');
  let activeMark;
  let storyPage;
  let story;
  const hold = (ms) =>
    mode === 'verify' ? Promise.resolve() : delay(ms, null, { signal });
  return {
    page,
    workspace,
    runDir,
    temp,
    manifest,
    signal,
    // Reserve room for pointer movement within narrated shots.
    hold: (ms) => hold(manifest.scene === 'purchase-probe' ? ms : ms * 0.8),
    get story() {
      if (storyPage !== this.page) {
        storyPage = this.page;
        story = storyPage.getByRole('region', {
          name: '业务故事',
          exact: true,
        });
      }
      return story;
    },
    async mark(target, label) {
      await activeMark?.(target, label);
    },
    async click(target) {
      await target.scrollIntoViewIfNeeded();
      if (mode !== 'verify') {
        await target.hover({ steps: 16 });
        await hold(200);
      }
      await target.click();
    },
    async check(label, assertion) {
      signal.throwIfAborted();
      const result = { label, status: 'failed' };
      manifest.assertions.push(result);
      result.observed = await assertion();
      result.status = 'passed';
    },
    async reopen() {
      await this.page.reload();
      await this.story.waitFor({ timeout: 30000 });
      await ready(this.page);
    },
    async take({ id, seconds, zh, en }, action) {
      assert(Number.isFinite(seconds) && seconds > 0);
      const lines = [zh, en].map((value) => [value].flat());
      assert(
        lines[0].length &&
          lines[0].length === lines[1].length &&
          lines.flat().every((line) => typeof line === 'string' && line.trim()),
      );
      // Hide the transient loopback URL while retaining the backend indicator.
      if (
        mode === 'record' &&
        manifest.scene === 'http-acceptance' &&
        ['confirm', 'reject-total'].includes(id)
      ) {
        const selector =
          'button[aria-label^="配置联调环境：http"] span.truncate';
        const label = this.page.locator(selector);
        await label.waitFor({ state: 'attached' });
        await this.page.addStyleTag({
          content: selector + ' { visibility:hidden !important }',
        });
        assert.equal(await label.isVisible(), false);
      }
      await this.shot(id, action, seconds * 1000);
      manifest.shots.at(-1).captions = { zh: lines[0], en: lines[1] };
    },
    async shot(id, action, durationMs) {
      assert.match(id, /^[a-z0-9-]+$/);
      assert(!manifest.shots.some((shot) => shot.id === id), 'Duplicate shot');
      const shot = { id, status: 'failed' };
      manifest.shots.push(shot);
      async function perform(mark) {
        shot.startedAt = new Date().toISOString();
        const start = performance.now();
        if (mark)
          activeMark = async (target, label) => {
            assert(
              typeof label === 'string' && label.trim(),
              `Shot ${id}: mark requires a label`,
            );
            try {
              await mark(target, label);
            } catch (error) {
              throw new Error(`Shot ${id}: ${error.message}`, { cause: error });
            }
          };
        try {
          await action();
          if (durationMs) await hold(durationMs - (performance.now() - start));
          shot.endedAt = new Date().toISOString();
        } finally {
          activeMark = undefined;
        }
      }
      if (mode === 'record') {
        const frames = path.join(temp, id);
        const { actions, ...footage } = await capture(
          this.page,
          frames,
          perform,
          signal,
          { recordActions },
        );
        shot.capture = footage;
        if (actions) shot.actions = actions;
        shot.file = 'clips/' + id + '.mp4';
        shot.video = await encode(
          frames,
          path.join(runDir, shot.file),
          shot.capture.duration,
          signal,
        );
        if (
          durationMs &&
          Math.abs(shot.video.seconds * 1000 - durationMs) > 200
        )
          throw new MediaError('Shot duration drift');
      } else await perform();
      shot.status = 'passed';
    },
  };
}
