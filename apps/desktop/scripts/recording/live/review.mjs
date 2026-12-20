import assert from 'node:assert/strict';
import { cp, readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { openEditor, withDesktop } from '../runtime/desktop.mjs';
import { createRun, output } from '../runtime/manifest.mjs';
import { treeDigest } from '../runtime/workspace.mjs';
import { button } from './settings.mjs';

export async function facts(dir) {
  const files = await readdir(dir, { recursive: true });
  return Object.fromEntries(
    await Promise.all(
      files
        .filter((f) => f.endsWith('.json'))
        .map(async (file) => [
          file,
          JSON.parse(await readFile(path.join(dir, file), 'utf8')),
        ]),
    ),
  );
}

export function checkReview(before, after, id) {
  const hits = Object.entries(before).filter(
    ([, v]) => v.type === 'assumption' && v.id === id,
  );
  assert.equal(hits.length, 1);
  const [[file, item]] = hits;
  assert.equal(item.status, 'ai_assumed');
  assert.ok(item.alternatives.some((choice) => choice.businessEffect?.trim()));
  assert.ok(
    isDeepStrictEqual(after, {
      ...before,
      [file]: { ...item, status: 'user_confirmed' },
    }),
    'Expected only the selected assumption status to change',
  );
  return {
    id,
    summary: item.summary,
    choice: item.currentChoice,
    impact: item.targetRefs,
    alternatives: item.alternatives,
  };
}

// Rehearse an explicit choice in an isolated copy with the AI disabled. The
// source is never edited and this exercise conveys no production approval.
export async function reviewCopy({ runId, id, choice, signal }) {
  assert.match(runId, /^[0-9a-zA-Z-]+$/);
  const source = path.join(output, runId);
  const parent = JSON.parse(
    await readFile(path.join(source, 'manifest.json'), 'utf8'),
  );
  assert.equal(parent.scene, 'draft-review');
  assert.equal(parent.generation, 'settled');
  assert.equal(parent.status, 'pending-review');
  const project = path.join(source, 'evidence/project');
  const from = path.join(project, '.evidence/model');
  assert.equal(await treeDigest(from), parent.reopened);
  const before = await facts(from);
  const target = Object.values(before).find(
    (item) => item.type === 'assumption' && item.id === id,
  );
  assert.ok(
    target && target.status === 'ai_assumed' && target.currentChoice === choice,
  );
  const { manifest, runDir, save } = await createRun(
    { id: 'review-copy' },
    'verify',
  );
  const dest = path.join(runDir, 'evidence/project');
  Object.assign(manifest, {
    parent: runId,
    before: parent.reopened,
    appDigest: parent.appDigest,
    scope: 'E08 · isolated rehearsal only',
  });
  try {
    await withDesktop(signal, async ({ temp, dashboard, appDigest }) => {
      assert.equal(appDigest, manifest.appDigest);
      const copy = path.join(temp, 'review');
      await cp(project, copy, { recursive: true });
      const page = await openEditor(dashboard, copy);
      await page
        .getByRole('banner', { name: '工作台顶栏' })
        .getByRole('button', { name: /^待确认 [1-9]/ })
        .click();
      const inbox = page.getByRole('region', { name: '待确认收件箱' });
      await inbox
        .getByRole('button')
        .filter({ hasText: target.summary })
        .click();
      const card = page.locator(`[data-assumption-id=${JSON.stringify(id)}]`);
      const confirm = button(card, '沿用当前口径');
      await confirm.scrollIntoViewIfNeeded();
      await page.screenshot({ path: path.join(runDir, 'evidence/before.png') });
      await confirm.click();
      await card.getByText('已拍板 · ' + choice, { exact: true }).waitFor();
      const model = path.join(copy, '.evidence/model');
      // The workbench updates before its asynchronous disk save completes.
      const changed = Object.keys(before).find(
        (file) => before[file] === target,
      );
      const deadline = Date.now() + 12000;
      while (Date.now() < deadline) {
        const value = JSON.parse(
          await readFile(path.join(model, changed), 'utf8'),
        );
        if (value.status === 'user_confirmed') break;
        await delay(100, undefined, { signal });
      }
      await page.screenshot({
        path: path.join(runDir, 'evidence/confirmed.png'),
      });
      manifest.change = checkReview(before, await facts(model), id);
      manifest.after = await treeDigest(model);
      await cp(model, path.join(dest, '.evidence/model'), { recursive: true });
      await save();
    });
    await withDesktop(signal, async ({ temp, dashboard, appDigest }) => {
      assert.equal(appDigest, manifest.appDigest);
      const copy = path.join(temp, 'reopen');
      await cp(dest, copy, { recursive: true });
      const page = await openEditor(dashboard, copy);
      manifest.reopened = await treeDigest(path.join(copy, '.evidence/model'));
      assert.equal(manifest.reopened, manifest.after);
      checkReview(before, await facts(path.join(copy, '.evidence/model')), id);
      await page.screenshot({
        path: path.join(runDir, 'evidence/reopened.png'),
      });
    });
    assert.equal(await treeDigest(from), parent.reopened);
    manifest.status = 'pending-review';
    return { manifest, runDir };
  } catch (error) {
    manifest.status = signal.aborted ? 'interrupted' : 'blocked';
    throw error;
  } finally {
    manifest.finishedAt = new Date().toISOString();
    await save();
  }
}
