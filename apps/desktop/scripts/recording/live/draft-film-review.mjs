import assert from 'node:assert/strict';
import { cp, readFile } from 'node:fs/promises';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { focusStep } from '../actions/story.mjs';
import { openEditor, withDesktop } from '../runtime/desktop.mjs';
import { director } from '../runtime/director.mjs';
import { createRun, output, summary } from '../runtime/manifest.mjs';
import { checkEncoder } from '../runtime/media.mjs';
import { fileDigest, treeDigest } from '../runtime/workspace.mjs';
import { facts, checkReview } from './review.mjs';
import { button } from './settings.mjs';
import { brief } from './draft-film-source.mjs';
import scene from './draft-film.mjs';
import { verifyWindow, verifyOrder } from './draft-film-checks.mjs';

async function inspect(d, title, expand) {
  const step = d.story.getByRole('button', { name: title });
  await step.waitFor();
  const name = await step.getAttribute('aria-label');
  await focusStep(d, name);
  const sheet = d.story
    .locator('[aria-current="step"]')
    .filter({
      has: d.page.getByRole('button', { name, exact: true, expanded: true }),
    })
    .getByRole('article', { name: '业务单据' });
  await sheet.waitFor();
  if (expand) {
    await d.hold(2200);
    const more = button(sheet, '展开核对');
    if (await more.count()) {
      await d.click(more);
      await button(sheet, '收起').waitFor();
    }
  }
  await sheet.scrollIntoViewIfNeeded();
  return sheet.innerText();
}
async function record(runId, id) {
  assert.match(runId, /^[a-zA-Z0-9-]+$/);
  const source = path.join(output, runId);
  const parent = JSON.parse(
    await readFile(path.join(source, 'manifest.json'), 'utf8'),
  );
  assert(
    parent.runId === runId &&
      parent.prompt === brief &&
      parent.scene === 'draft-film-source' &&
      parent.ai === 'live' &&
      parent.generation === 'settled' &&
      parent.receipt.complete &&
      parent.status === 'pending-review',
  );
  assert.equal(parent.shots.length, 2);
  const project = path.join(source, 'evidence/project');
  const initial = path.join(project, '.evidence/model');
  assert.equal(await treeDigest(initial), parent.modelDigest);
  const before = await facts(initial);
  const file = Object.keys(before).find(
    (k) => before[k].type === 'assumption' && before[k].id === id,
  );
  const target = before[file];
  assert(
    target?.status === 'ai_assumed' &&
      target.impact === 'high' &&
      target.targetRefs?.length &&
      target.alternatives.some((a) => a.businessEffect?.trim()),
  );
  const { runDir, manifest: m, save } = await createRun(scene, 'record');
  console.log(m.runId);
  const signal = AbortSignal.timeout(180000);
  const { model, modelDigest, appDigest, appVersion, receipt, generation } =
    parent;
  Object.assign(m, {
    ai: 'live',
    model,
    modelDigest,
    appDigest,
    appVersion,
    receipt,
    generation,
    source: {
      task: 'R3',
      evidence: ['E01', 'E08'],
      snapshot: 'A0',
      parent: runId,
      target: ['真实起草', '演练副本'],
      method: 'live + saved draft',
      waitShortened: true,
    },
  });
  const dest = path.join(runDir, 'evidence/review');
  const cues = scene.cues;
  async function edit(input, action) {
    await withDesktop(signal, async (ctx) => {
      assert.equal(ctx.appDigest, appDigest);
      const workspace = path.join(ctx.temp, 'draft');
      await cp(input, workspace, { recursive: true });
      const page = await openEditor(ctx.dashboard, workspace);
      const d = director({
        workspace,
        runDir,
        manifest: m,
        signal,
        page,
        temp: ctx.temp,
      });
      try {
        await action(d, path.join(workspace, '.evidence/model'));
      } catch (e) {
        await page
          .screenshot({ path: path.join(runDir, 'diagnostics/state.png') })
          .catch(() => undefined);
        throw e;
      }
    });
  }
  try {
    m.tools = await checkEncoder(signal);
    for (const [i, shot] of parent.shots.entries()) {
      assert.equal(shot.status, 'passed');
      assert.equal(shot.id, cues[i].id);
      assert.equal(shot.file, 'clips/' + shot.id + '.mp4');
      const copy = path.join(runDir, shot.file);
      await cp(path.join(source, shot.file), copy);
      assert.equal(await fileDigest(copy), shot.video.sha256);
      m.shots.push({ ...shot, parent: runId });
    }
    await save();
    await edit(project, async (d, dir) => {
      const { page } = d;
      await d.check('打开起草副本，来源一致', async () => {
        assert.equal(await treeDigest(dir), modelDigest);
        return modelDigest;
      });
      await d.take(cues[2], () =>
        d.check('系统核定订单总价', async () =>
          verifyOrder(await inspect(d, /^采购方.*《采购订单》$/, true)),
        ),
      );
      await d.take(cues[3], () =>
        d.check('自交付申请发起计算 72 小时', async () =>
          verifyWindow(await inspect(d, /^采购方.*《交付申请》$/, true)),
        ),
      );
      await d.take(cues[4], () =>
        d.check('交付回执所载发货单编号和实交数量', async () => {
          const text = await inspect(d, /^供货方.*《交付回执》$/, false);
          assert.match(text, /实交件数\n3\n/);
          assert.match(text, /发货单编号\n[\w-]+\n/);
          return text;
        }),
      );
      const card = page.locator(`[data-assumption-id=${JSON.stringify(id)}]`);
      const confirm = button(card, '沿用当前口径');
      await d.take(cues[5], async () => {
        await d.click(
          page
            .getByRole('banner', { name: '工作台顶栏' })
            .getByRole('button', { name: /^待确认 [1-9]/ }),
        );
        const inbox = page.getByRole('region', { name: '待确认收件箱' });
        await d.click(
          inbox.getByRole('button').filter({ hasText: target.summary }),
        );
        await confirm.scrollIntoViewIfNeeded();
        await page.screenshot({
          path: path.join(runDir, 'evidence/before.png'),
        });
      });
      await d.take(cues[6], async () => {
        await d.hold(2000);
        await d.click(confirm);
        await card
          .getByText('已拍板 · ' + target.currentChoice, { exact: true })
          .waitFor();
        await page.screenshot({
          path: path.join(runDir, 'evidence/confirmed.png'),
        });
      });
      await d.check('只改变所选假设状态', async () => {
        const until = Date.now() + 12000;
        while (Date.now() < until) {
          if (
            JSON.parse(await readFile(path.join(dir, file), 'utf8')).status ===
            'user_confirmed'
          )
            break;
          await delay(100, undefined, { signal });
        }
        m.change = checkReview(before, await facts(dir), id);
        m.after = await treeDigest(dir);
        await cp(dir, path.join(dest, '.evidence/model'), { recursive: true });
        return m.change;
      });
      await save();
    });
    await edit(dest, async (d, dir) => {
      await d.check('重开并核对已确认口径', async () => {
        m.reopened = await treeDigest(dir);
        assert.equal(m.reopened, m.after);
        return checkReview(before, await facts(dir), id);
      });
      await d.take(cues[7], () =>
        d.check('拍板后总价未变', async () =>
          verifyOrder(await inspect(d, /^采购方.*《采购订单》$/, true)),
        ),
      );
      await d.page.screenshot({
        path: path.join(runDir, 'evidence/reopened.png'),
      });
    });
    assert.equal(await treeDigest(initial), modelDigest);
    m.status = 'passed';
  } catch (err) {
    m.status = 'failed';
    m.error = summary(err);
    throw err;
  } finally {
    m.finishedAt = new Date().toISOString();
    await save();
  }
}
if (import.meta.main) await record(...process.argv.slice(2));
