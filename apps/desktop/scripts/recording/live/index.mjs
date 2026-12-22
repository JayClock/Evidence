import assert from 'node:assert/strict';
import { cp, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { withDesktop, ready, openEditor } from '../runtime/desktop.mjs';
import { createRun } from '../runtime/manifest.mjs';
import { demoWorkspace, treeDigest } from '../runtime/workspace.mjs';
import { button, configure, model, endpoint } from './settings.mjs';
import { ask, finishTurn } from './conversation.mjs';
import { readReceipt } from './receipt.mjs';
import { subscription } from './subscription.mjs';

const prompts = {
  'subscription-explain':
    '读者说 39 元已经扣了。请按材料说明谁出账、谁能证明实际付款、什么时候才开通。先别改模型。',
  'late-confirmation':
    '到账确认超过申请期限后直接拒绝，不增加补偿。现在的推演和验收能覆盖吗？先核对，不修改。',
  'draft-review':
    '采购方向供货方订购 3 件商品，每件 15 元，总价由系统核算。付款后采购方提交交付申请，供货方应在申请发起后 72 小时内交齐并提供发货单。开票要有付款和交付回执。',
};

export function authorize(scene, env = process.env) {
  if (
    !Object.hasOwn(prompts, scene) ||
    env.CI ||
    env.GITHUB_ACTIONS ||
    env.EVIDENCE_LIVE_SCENE !== scene ||
    env.EVIDENCE_LIVE_ATTENDED !== '1'
  )
    throw new Error(
      'Live desktop AI needs explicit scene approval, an attending operator and a local session.',
    );
}

async function draft({ dashboard, temp, signal, manifest, save }) {
  const source = dashboard.getByRole('textbox', {
    name: '业务原文',
    exact: true,
  });
  await source.fill(manifest.prompt);
  const start = button(dashboard, '开始 AI 起草');
  await start.waitFor();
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
    (entry) => entry.isDirectory(),
  );
  assert.equal(entries.length, 1);
  return { page, workspace: path.join(drafts, entries[0].name) };
}

export async function runLive({ scene, signal }) {
  authorize(scene);
  signal.throwIfAborted();
  const drafting = scene === 'draft-review';
  const input = drafting ? undefined : demoWorkspace();
  const { runDir, manifest, save } = await createRun({ id: scene }, 'verify');
  const evidence = path.join(runDir, 'evidence');
  Object.assign(manifest, {
    ai: 'live',
    model,
    endpoint,
    prompt: prompts[scene],
    stage: 'configure',
    review: 'pending',
  });
  await save();
  try {
    await withDesktop(signal, async (ctx) => {
      Object.assign(manifest, {
        appDigest: ctx.appDigest,
        appVersion: ctx.appVersion,
      });
      await configure(ctx.dashboard);
      manifest.stage = 'prepare';
      await save();
      const prepare = drafting ? draft : subscription;
      const { page, workspace, restore } = await prepare({
        ...ctx,
        evidence,
        input,
        manifest,
        signal,
        save,
      });
      manifest.stage = 'turn';
      manifest.generation = 'requested';
      await save();
      try {
        const thread = drafting
          ? await finishTurn(page, { signal })
          : await ask(page, manifest.prompt, { signal });
        manifest.generation = 'settled';
        await writeFile(
          path.join(evidence, 'conversation.txt'),
          await thread.innerText(),
          { mode: 0o600 },
        );
      } finally {
        if (!page.isClosed())
          await page.screenshot({ path: path.join(evidence, 'result.png') });
        const source = path.join(workspace, '.evidence/model');
        manifest.after = await treeDigest(source);
        if (drafting)
          await cp(source, path.join(evidence, 'project/.evidence/model'), {
            recursive: true,
          });
        manifest.receipt = await readReceipt(workspace);
        await save();
        if (restore) {
          await restore();
          manifest.restored = await treeDigest(source);
          assert.equal(
            manifest.restored,
            manifest.after,
            'Restore changed the source',
          );
        }
      }
      assert.ok(manifest.receipt.complete, 'Incomplete model turn');
      if (!drafting) {
        assert.equal(
          manifest.after,
          manifest.before,
          'Source changed during read-only check',
        );
        assert.ok(
          manifest.receipt.readOnly,
          'Read-only tool history not proven',
        );
      }
    });
    if (scene === 'draft-review') {
      manifest.stage = 'reopen';
      await save();
      await withDesktop(signal, async ({ dashboard, temp, appDigest }) => {
        assert.equal(appDigest, manifest.appDigest);
        const copy = path.join(temp, 'draft');
        await cp(path.join(evidence, 'project'), copy, { recursive: true });
        const page = await openEditor(dashboard, copy);
        manifest.reopened = await treeDigest(
          path.join(copy, '.evidence/model'),
        );
        assert.equal(manifest.reopened, manifest.after);
        await page.screenshot({ path: path.join(evidence, 'reopened.png') });
      });
    }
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
