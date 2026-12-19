import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import {
  withDesktop,
  openEditor,
} from '../../apps/desktop/scripts/recording/runtime/desktop.mjs';
import { copyExample } from '../../apps/desktop/scripts/recording/runtime/workspace.mjs';
import {
  selectStory,
  focusStep,
} from '../../apps/desktop/scripts/recording/actions/story.mjs';
const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: process.env.P6_CHECKOUT || process.cwd(),
  encoding: 'utf8',
}).trim();
const run = resolve('dist/p6', sha, randomUUID());
mkdirSync(run, { recursive: true });
console.log(run);
const count = Number(process.argv[2] ?? 30),
  warmup = count === 30 ? 5 : 0;
assert(Number.isSafeInteger(count) && count > 0);
const report = {
  sha,
  platform: process.platform,
  arch: process.arch,
  warmup,
  count,
  samples: [],
  status: 'failed',
};
const save = () =>
  writeFileSync(join(run, 'performance.json'), JSON.stringify(report, null, 2));
const ps = () =>
  execFileSync('ps', ['-axo', 'pid=,ppid=,rss='], { encoding: 'utf8' })
    .trim()
    .split(String.fromCharCode(10))
    .map((row) => row.trim().split(/ +/).map(Number));
function children(pid) {
  const tree = ps(),
    ids = new Set([pid]);
  let prior;
  do {
    prior = ids.size;
    for (const [child, parent] of tree) if (ids.has(parent)) ids.add(child);
  } while (prior !== ids.size);
  return {
    processCount: ids.size,
    rssKiB: tree
      .filter(([child]) => ids.has(child))
      .reduce((sum, row) => sum + row[2], 0),
    pids: ids,
  };
}
const last = new Set();
try {
  await withDesktop(
    new AbortController().signal,
    async ({ dashboard, temp, appDigest }) => {
      report.appDigest = appDigest;
      const browser = dashboard.context().browser();
      const cdp = await browser.newBrowserCDPSession();
      const pid = (
        await cdp.send('SystemInfo.getProcessInfo')
      ).processInfo.find((item) => item.type === 'browser').id;
      const fixture = await copyExample(temp, 'commodity-rfp');
      let root = fixture;
      const file = () =>
        join(
          root,
          '.evidence/model/entities/evidence-contract--commodity-order.json',
        );
      const read = () => JSON.parse(readFileSync(file(), 'utf8'));
      const id = read().id;
      assert(
        (
          await dashboard.evaluate(() =>
            window.evidenceAPI.settings.updateAppPreferences({
              closeDashboardOnOpen: false,
              canvasLens: 'business',
            }),
          )
        ).success,
      );
      for (let i = 0; i < count + warmup; i++) {
        root = join(temp, '采购项目 ' + i);
        cpSync(fixture, root, { recursive: true });
        const t = performance.now();
        const page = await openEditor(dashboard, root);
        try {
          const story = page.getByRole('region', { name: '业务故事' });
          const d = { page, story, click: (button) => button.click() };
          await page.getByRole('treeitem', { name: '直接签约' }).waitFor();
          const opened = performance.now();
          await selectStory(d, 'direct-order', '直接签约');
          await focusStep(d, '供货方出具《商品交付回执》');
          await story
            .getByRole('heading', {
              name: '《商品交付回执》 · direct-order-deliver',
            })
            .waitFor();
          const shown = performance.now();
          const node = page.locator('[data-node-id="' + id + '"]');
          await node.focus();
          await page.keyboard.press('Enter');
          await page.getByRole('radio', { name: '工程视角' }).click();
          const rename = '重命名对象名称';
          await page.getByRole('button', { name: rename }).click();
          const form = page.getByRole('dialog', { name: rename });
          const label = '采购订单' + i;
          await form.getByRole('textbox', { name: '对象名称' }).fill(label);
          const start = performance.now();
          await form.getByRole('button', { name: '保存' }).click();
          const displayed = node
            .getByText(label, { exact: true })
            .first()
            .waitFor()
            .then(() => performance.now() - start);
          const saved = (async () => {
            while (performance.now() - start < 10000) {
              try {
                if (read().label === label) return performance.now() - start;
              } catch {}
              await delay(10);
            }
            throw Error('rename did not persist');
          })();
          const [renameMs, saveMs] = await Promise.all([displayed, saved]);
          await page.getByRole('radio', { name: '业务视角' }).click();
          const memory = children(pid);
          for (const child of memory.pids) last.add(child);
          await page.close({ runBeforeUnload: true });
          if (!page.isClosed()) await page.waitForEvent('close');
          const sample = {
            openMs: opened - t,
            storyMs: shown - opened,
            renameMs,
            saveMs,
            rssKiB: memory.rssKiB,
            processes: memory.processCount,
            afterClose: children(pid).processCount,
          };
          console.log(i, JSON.stringify(sample));
          if (i >= warmup) report.samples.push(sample);
          save();
        } catch (error) {
          if (!page.isClosed())
            console.error(
              (await page.locator('body').innerText()).slice(0, 650),
            );
          throw error;
        }
      }
    },
  );
  await delay(800);
  report.survivors = ps().filter(([pid]) => last.has(pid)).length;
  assert.equal(report.survivors, 0);
  report.summary = Object.fromEntries(
    Object.keys(report.samples[0]).map((key) => {
      const values = report.samples
        .map((sample) => sample[key])
        .sort((a, b) => a - b);
      const p = (q) => values[Math.ceil(values.length * q) - 1];
      return [key, { p50: p(0.5), p95: p(0.95), peak: p(1) }];
    }),
  );
  report.status = 'passed';
  console.log(report.summary);
} finally {
  save();
}
