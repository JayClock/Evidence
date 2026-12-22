import { normalizedFacts, verifyBoundary } from './boundary.mjs';
import assert from 'node:assert/strict';
import { cp, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { openEditor, withDesktop } from '../runtime/desktop.mjs';
import { director } from '../runtime/director.mjs';
import { createRun, summary } from '../runtime/manifest.mjs';
import {
  copyDemoWorkspace,
  demoWorkspace,
  treeDigest,
} from '../runtime/workspace.mjs';
import { selectJourney } from '../actions/subscription.mjs';
import { focusSubscription } from './subscription.mjs';
import { readReceipt } from './receipt.mjs';
import { verifyExport } from '../runtime/acceptance.mjs';
import { configure, model, button } from './settings.mjs';
import { ask, finishTurn } from './conversation.mjs';
import { opening } from './channel-film-cues.mjs';
import { checkEncoder } from '../runtime/media.mjs';
import { facts } from './review.mjs';
const change =
  '读者还可以委托云桥支付代付。云桥按委托划款后出具回执。只认可同一账单、实付 39 元且没有超过原申请期限的付款。已有的第三方代付和预付账户要继续使用，原来的开通条件不变。';
const prompts = {
  E05: change,
  E06: '在现有模型保存独立查阅故事 read.subscription-payment-boundary：取 subscribe-core#paid-1 的《订阅款到账确认》，订阅方 role.subscriber 可以按该凭证的 canonical detail 读取。第三方代付合同的支付执行方 role.payment-agent 不是本合同当事方，须列入同一步的 deniedActorRefs。不要修改其他故事、凭证或授权。保存后执行 API 阶段门禁（target: api），如实报告结果。',
  E12: change,
};
const scene = process.argv[2];
assert(
  Object.hasOwn(prompts, scene) &&
    !process.env.CI &&
    !process.env.GITHUB_ACTIONS &&
    process.env.EVIDENCE_LIVE_ATTENDED === '1' &&
    process.env.EVIDENCE_LIVE_SCENE === scene,
  'Local attended approval required',
);
const input = demoWorkspace();
const signal = AbortSignal.timeout(900000);
const filming = scene === 'E12' && process.argv[3] === '--record';
const {
  runDir,
  manifest: m,
  save,
} = await createRun({ id: scene }, filming ? 'record' : 'verify');
console.log(runDir);
const evidence = path.join(runDir, 'evidence');
Object.assign(m, { ai: 'live', model, prompt: prompts[scene] });
try {
  if (filming) m.tools = await checkEncoder(signal);
  await withDesktop(signal, async ({ dashboard, temp, appDigest }) => {
    m.appDigest = appDigest;
    await configure(dashboard);
    const workspace = await copyDemoWorkspace(temp, input);
    await verifyExport({ workspace, signal });
    const source = path.join(workspace, '.evidence/model');
    const page = await openEditor(dashboard, workspace);
    const d = director({ page, workspace, temp, runDir, manifest: m, signal });
    m.before = await treeDigest(source);
    const baseline = await facts(source);
    const priorJourneys = new Set(
      Object.values(baseline)
        .filter((item) => item.type === 'journey')
        .map((item) => item.id),
    );
    m.receipts = {};
    const saved = async () => {
      await page
        .getByText('正在保存…', { exact: true })
        .waitFor({ state: 'hidden' });
      const failure = page
        .getByRole('status')
        .filter({ hasText: /文件已在外部更新|保存失败/ });
      if (await failure.count())
        throw new Error(
          (await failure.getAttribute('title')) || 'Persistence failure',
        );
    };
    async function turn(id, prompt) {
      m.stage = id;
      m.generation = 'requested';
      await save();
      const record = filming && id !== 'late';
      const inquiry = id === 'explain';
      const region = page.getByRole('region', { name: 'AI 指令', exact: true });
      if (record) {
        await d.take(
          inquiry
            ? {
                id: 'question',
                seconds: 7,
                zh: '读者已经扣款，能开通了吗？',
                en: 'A debit went through. Can the reader get access?',
              }
            : opening[0],
          async () => {
            const input = region.getByRole('textbox', { name: '业务场景' });
            await input.fill(prompt);
            await d.hold(inquiry ? 4800 : 9000);
            signal.throwIfAborted();
            await button(region, '发送').click();
          },
        );
        await save();
      }
      const thread = record
        ? await finishTurn(page, { signal })
        : await ask(page, prompt, { signal });
      if (record)
        await d.take(
          inquiry
            ? {
                id: 'explanation',
                seconds: 12,
                zh: [
                  '只读核对，已剪短等待。',
                  '内容提供方出账，支付机构证明实际划款。',
                ],
                en: [
                  'Read-only review. Waiting time shortened.',
                  'The publisher bills. The payment service documents the transfer.',
                ],
              }
            : opening[1],
          async () => {
            await thread.waitFor();
            await thread.hover();
          },
        );
      await writeFile(
        path.join(evidence, id + '.txt'),
        await thread.innerText(),
        { mode: 0o600 },
      );
      await page.screenshot({ path: path.join(evidence, id + '.png') });
      m.generation = 'settled';
      m.receipts[id] = await readReceipt(workspace);
      await save();
      assert(m.receipts[id].complete, 'Incomplete turn');
      if (id !== scene)
        assert(m.receipts[id].readOnly, 'Unverified read-only turn');
      await saved();
      if (await button(page, '收起对话').isVisible())
        await button(page, '收起对话').click();
    }
    try {
      if (scene === 'E12') {
        const focus = (late) =>
          focusSubscription({ page, workspace, manifest: m, evidence, late });
        await focus(false);
        await turn(
          'explain',
          '读者说 39 元已经扣了。请按材料说明谁出账、谁能证明实际付款、什么时候才开通。先别改模型。',
        );
        assert.equal(await treeDigest(source), m.before);
        await selectJourney(d, 'journey-subscribe-prepaid', '预付账户订阅', {});
        const { restore } = await focus(true);
        await turn(
          'late',
          '到账确认超过申请期限后直接拒绝，不增加补偿。现在的推演和验收能覆盖吗？先核对，不修改。',
        );
        assert.equal(await treeDigest(source), m.before);
        await restore();
        assert.equal(await treeDigest(source), m.before);
      }
      await turn(scene, m.prompt);
      if (scene !== 'E06')
        await page
          .getByRole('button', { name: /^交付就绪/ })
          .waitFor({ timeout: 30000 });
    } finally {
      m.after = await treeDigest(source);
      for (const name of [
        'model',
        'config.json',
        'delivery',
        'acceptance',
        'stories',
      ])
        await cp(
          path.join(workspace, '.evidence', name),
          path.join(evidence, 'project/.evidence', name),
          { recursive: true },
        );
      await save();
    }
    assert.notEqual(m.before, m.after, 'No saved change');
    if (scene === 'E06') {
      const after = await facts(source);
      m.boundary = verifyBoundary(baseline, after);
      const tools = m.receipts[scene].tools;
      assert(
        tools.some((t) => t.name === 'run_stage_gate' && t.error === false),
        'Missing stage gate receipt',
      );
      return;
    }
    const dir = path.join(source, 'journeys');
    const journeys = await Promise.all(
      (await readdir(dir))
        .filter((f) => f.endsWith('.json'))
        .map(async (f) =>
          JSON.parse(await readFile(path.join(dir, f), 'utf8')),
        ),
    );
    const selected = journeys.filter(
      (j) =>
        !priorJourneys.has(j.id) ||
        ['journey-subscribe-prepaid', 'journey-subscribe-third-party'].includes(
          j.id,
        ),
    );
    m.journeys = selected.map((j) => j.id);
    await save();
    try {
      assert.equal(selected.length, 3);
      for (const id of [
        'journey-subscribe-prepaid',
        'journey-subscribe-third-party',
      ])
        assert(m.journeys.includes(id));
      for (const j of selected) await selectJourney(d, j.id, j.title, {});
      await page.getByRole('button', { name: /^交付就绪/ }).click();
      await page
        .getByRole('dialog', { name: '交付中心', exact: true })
        .waitFor();
      await page.screenshot({ path: path.join(evidence, 'delivery.png') });
      await page.keyboard.press('Escape');
      await d.check('export --verify', async () => {
        await verifyExport(d);
        return true;
      });
    } finally {
      if (scene === 'E05') {
        const revert = button(page, '撤回本轮');
        if (await revert.isVisible()) {
          await revert.click();
          await saved();
          await d.reopen();
          m.reverted = await treeDigest(source);
          await cp(source, path.join(evidence, 'reverted'), {
            recursive: true,
          });
          assert.deepEqual(
            normalizedFacts(await facts(source)),
            normalizedFacts(baseline),
            'Rollback did not restore the original model',
          );
        } else assert.fail('Checkpoint unavailable');
      } else {
        await d.reopen();
        m.reopened = await treeDigest(source);
        assert.equal(m.reopened, m.after);
      }
    }
  });
  m.status = 'pending-review';
} catch (err) {
  m.status = 'blocked';
  m.error = summary(err);
  throw err;
} finally {
  m.finishedAt = new Date().toISOString();
  await save();
}
