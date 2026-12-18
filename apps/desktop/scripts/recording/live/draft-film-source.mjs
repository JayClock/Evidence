import assert from 'node:assert/strict';
import { cp, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { ready, withDesktop } from '../runtime/desktop.mjs';
import { director } from '../runtime/director.mjs';
import { createRun, summary } from '../runtime/manifest.mjs';
import { checkEncoder } from '../runtime/media.mjs';
import { treeDigest } from '../runtime/workspace.mjs';
import { authorize } from './index.mjs';
import { button, configure, model } from './settings.mjs';
import { finishTurn } from './conversation.mjs';
import { readReceipt } from './receipt.mjs';
import scene from './draft-film.mjs';

export const brief =
  '采购方向供货方订购 3 件商品，每件 15 元，总价由系统核算。付款后采购方提交交付申请，供货方应在申请发起后 72 小时内交齐并提供发货单。开票要有付款和交付回执。';

// A single live request. Later editorial takes always use an isolated copy of this run.
if (import.meta.main) {
  authorize(scene.id);
  const signal = AbortSignal.timeout(600000);
  const { runDir, manifest, save } = await createRun(
    { id: 'draft-film-source' },
    'record',
  );
  console.log(manifest.runId);
  const evidence = path.join(runDir, 'evidence');
  Object.assign(manifest, {
    ai: 'live',
    model,
    prompt: brief,
    source: { snapshot: 'A0', evidence: ['E01'], task: 'R3' },
  });
  try {
    manifest.tools = await checkEncoder(signal);
    await withDesktop(signal, async (ctx) => {
      const { temp, dashboard, appDigest, appVersion } = ctx;
      Object.assign(manifest, { appDigest, appVersion });
      const direct = (page) =>
        director({ page, runDir, temp, manifest, signal });
      await configure(dashboard);
      const input = dashboard.getByRole('textbox', {
        name: '业务原文',
        exact: true,
      });
      const start = button(dashboard, '开始 AI 起草');
      await input.waitFor();
      const opening = direct(dashboard);
      await opening.take(scene.cues[0], async () => {
        await opening.click(input);
        for (const line of brief.match(/[^。，]+[。，]/g)) {
          await dashboard.keyboard.insertText(line);
          await opening.hold(850);
        }
        assert.equal(await input.inputValue(), brief);
        await start.hover({ steps: 18 });
      });
      manifest.generation = 'requested';
      await save();
      signal.throwIfAborted();
      const [page] = await Promise.all([
        dashboard.context().waitForEvent('page', { timeout: 30000 }),
        start.click(),
      ]);
      await ready(page);
      const drafts = path.join(temp, 'profile/drafts');
      const entries = (await readdir(drafts, { withFileTypes: true })).filter(
        (e) => e.isDirectory(),
      );
      assert.equal(entries.length, 1);
      const workspace = path.join(drafts, entries[0].name);
      const source = path.join(workspace, '.evidence/model');
      const d = direct(page);
      try {
        const thread = await finishTurn(page, { signal });
        await writeFile(
          path.join(evidence, 'conversation.txt'),
          await thread.innerText(),
          { mode: 0o600 },
        );
        await page
          .getByText('正在保存…', { exact: true })
          .waitFor({ state: 'hidden' });
        await d.check('采购起草完成并已保存', async () => {
          assert.equal(
            await page.getByText(/^(文件已在外部更新|保存失败)$/).count(),
            0,
          );
          manifest.receipt = await readReceipt(workspace);
          assert(manifest.receipt.complete);
          assert(
            manifest.receipt.tools.some(
              (tool) => tool.name === 'grow_contract' && tool.error === false,
            ),
          );
          return manifest.receipt.tools.length;
        });
        manifest.generation = 'settled';
        await d.take(scene.cues[1], async () => {
          await d.hold(4750);
          await d.click(button(page, '收起对话'));
          await d.story.waitFor();
        });
      } finally {
        await page.screenshot({ path: path.join(evidence, 'result.png') });
        manifest.modelDigest = await treeDigest(source);
        await cp(source, path.join(evidence, 'project/.evidence/model'), {
          recursive: true,
        });
        await save();
      }
    });
    manifest.status = 'pending-review';
  } catch (error) {
    manifest.status = 'blocked';
    manifest.error = summary(error);
    throw error;
  } finally {
    manifest.finishedAt = new Date().toISOString();
    await save();
  }
}
