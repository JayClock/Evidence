import assert from 'node:assert/strict';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { capture, MediaError } from './capture.mjs';
import { ready } from './desktop.mjs';
import { encode } from './media.mjs';

export function director({ page, workspace, runDir, temp, manifest, signal }) {
  const { mode } = manifest;
  const hold = (ms) =>
    mode === 'verify' ? Promise.resolve() : delay(ms, null, { signal });
  return {
    page,
    workspace,
    runDir,
    manifest,
    signal,
    hold,
    story: page.getByRole('region', { name: '业务故事', exact: true }),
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
      await page.reload();
      await this.story.waitFor({ timeout: 30000 });
      await ready(page);
    },
    async shot(id, action, durationMs) {
      assert.match(id, /^[a-z0-9-]+$/);
      assert(!manifest.shots.some((shot) => shot.id === id), 'Duplicate shot');
      const shot = { id, status: 'failed' };
      manifest.shots.push(shot);
      async function perform() {
        shot.startedAt = new Date().toISOString();
        const start = performance.now();
        await action();
        if (durationMs) await hold(durationMs - (performance.now() - start));
        shot.endedAt = new Date().toISOString();
      }
      if (mode === 'record') {
        const frames = path.join(temp, id);
        shot.capture = await capture(page, frames, perform, signal);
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
