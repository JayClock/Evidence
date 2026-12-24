import {
  children,
  processes,
  sampleChildren,
  summary,
} from './performance-metrics.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { openRenameForm } from './rename.mjs';
import {
  withDesktop,
  openEditor,
  checkBuild,
  isolatedEnvironment,
} from '../../scripts/recording/runtime/desktop.mjs';
import pkg from '../../package.json' with { type: 'json' };
import { copyFixture } from '../../scripts/recording/runtime/workspace.mjs';
import {
  selectStory,
  focusStep,
} from '../../scripts/recording/actions/story.mjs';
const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: process.env.EVIDENCE_PERFORMANCE_CHECKOUT || process.cwd(),
  encoding: 'utf8',
}).trim();
const run = resolve('dist/desktop-parity', sha, randomUUID());
mkdirSync(run, { recursive: true });
console.log(run);
const count = Number(process.argv[2] ?? 30),
  warmup = count === 30 ? 5 : 0;
assert(Number.isSafeInteger(count) && count > 0);
const mode = process.argv[3] ?? 'fresh';
assert(
  ['fresh', 'same', 'alternate', 'delivered', 'stories'].includes(mode),
  'Expected fresh, same, alternate, delivered or stories',
);
const report = {
  mode,
  node: process.version,
  memorySource:
    process.platform === 'win32' ? 'Win32_Process.WorkingSetSize' : 'ps rss',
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
const last = new Set();

// Observe the first receipt independently of editor shell and font readiness.
async function measureStories(dashboard, root, sampleIndex) {
  const start = performance.now();
  const [page] = await Promise.all([
    dashboard.context().waitForEvent('page'),
    dashboard.evaluate(
      (path) => window.evidenceAPI.projects.openEditorWindow(path),
      root,
    ),
  ]);
  try {
    await page.setViewportSize({ width: 1440, height: 900 });
    const story = page.getByRole('region', { name: '业务故事', exact: true });
    const direct = page.getByRole('treeitem', { name: /^主线 · 直接签约/ });
    const quoted = page.getByRole('treeitem', { name: /经询价报价签约(?!：)/ });
    const step = (id) =>
      story.locator(
        `[data-story-step-key="${id}#sign"] [data-story-step-toggle]`,
      );
    const visible = (locator) =>
      locator
        .waitFor({ state: 'visible', timeout: 30000 })
        .then(() => performance.now());
    const [tree, first, analyzed] = await Promise.all([
      visible(direct),
      visible(step('direct-order')),
      visible(story.and(page.locator('[data-story-analysis="ready"]'))),
    ]);
    const switchAt = performance.now();
    await quoted.click();
    const switched = await visible(step('order-from-quotation'));
    await direct.click();
    const returned = await visible(step('direct-order'));
    if (sampleIndex === 0)
      await story.screenshot({ path: join(run, 'story.png') });
    return {
      treeMs: tree - start,
      firstStepMs: first - start,
      treeToStepMs: Math.max(0, first - tree),
      analysisMs: analyzed - start,
      firstSwitchMs: switched - switchAt,
      cachedReturnMs: returned - switched,
    };
  } finally {
    await page.close({ runBeforeUnload: true });
    if (!page.isClosed()) await page.waitForEvent('close');
  }
}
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
      const fixture = await copyFixture(
        temp,
        mode === 'stories' ? 'commodity-rfp' : 'procurement',
      );
      const resources =
        process.platform === 'darwin'
          ? resolve(
              checkBuild,
              pkg.productName + '.app',
              'Contents',
              'Resources',
            )
          : resolve(checkBuild, 'resources');
      execFileSync(
        process.execPath,
        [join(resources, 'cli-host/dist/cli.js'), 'export'],
        {
          cwd: fixture,
          env: isolatedEnvironment(temp),
          encoding: 'utf8',
          timeout: 90000,
        },
      );
      let root = fixture;
      const file = () =>
        join(
          root,
          '.evidence/model/entities/evidence-contract--agreement.json',
        );
      const read = () => JSON.parse(readFileSync(file(), 'utf8'));
      const id = mode === 'stories' ? undefined : read().id;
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
      let previousClose;
      const pendingSamples = [];
      // Keep the original fresh-directory timing. In all other modes copy the
      // fixtures before starting the clock, including the first warmup.
      const dirs =
        mode === 'same' ? 1 : mode === 'alternate' ? 2 : count + warmup;
      const roots = Array.from({ length: dirs }, (_, i) =>
        join(temp, '付款工作区 ' + i),
      );
      if (mode !== 'fresh')
        for (const dir of roots) cpSync(fixture, dir, { recursive: true });
      const lockDir = join(temp, '.evidence-runtime/writers');
      const writers = () =>
        existsSync(lockDir) ? readdirSync(lockDir).length : 0;
      for (let i = 0; i < count + warmup; i++) {
        root = roots[i % dirs];
        if (mode === 'fresh') cpSync(fixture, root, { recursive: true });
        if (mode === 'stories') {
          const sample = await measureStories(dashboard, root, i - warmup);
          previousClose = performance.now();
          for (const child of children(pid).pids) last.add(child);
          if (i >= warmup) report.samples.push(sample);
          console.log(i, JSON.stringify(sample));
          save();
          continue;
        }
        const t = performance.now();
        let pageCreated;
        dashboard.context().once('page', () => {
          pageCreated = performance.now();
        });
        const page = await openEditor(dashboard, root);
        const storyReady = performance.now();
        try {
          const story = page.getByRole('region', { name: '业务故事' });
          const d = { page, story, click: (button) => button.click() };
          await page
            .getByRole('treeitem', { name: /主线 · payment/ })
            .waitFor();
          const opened = performance.now();
          await selectStory(d, 'payment', 'payment');
          await focusStep(d, '买方出具《货款支付确认》');
          await story
            .getByRole('heading', {
              name: '《货款支付确认》 · confirmation-001',
            })
            .waitFor();
          const shown = performance.now();
          // The graph shows only the current step. Reused workspaces may already
          // have a renamed contract, so locate the signing step by its action.
          await focusStep(d, /^买方签署《.+》$/);
          const node = page.locator('[data-node-id="' + id + '"]');
          const form = await openRenameForm(page, node);
          const label = '付款协议' + i;
          await form.getByRole('textbox', { name: '对象名称' }).fill(label);
          if (mode === 'delivered')
            await page.evaluate(() => {
              window.deliveryReady = false;
              const off = window.evidenceAPI.projects.onArtifactStatus(
                ({ revision, delivery }) => {
                  if (revision > 0 && delivery.kind === 'synced') {
                    off();
                    window.deliveryReady = true;
                  }
                },
              );
            });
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
              } catch (error) {
                if (error.code !== 'ENOENT') throw error;
              }
              await delay(10);
            }
            throw Error('rename did not persist');
          })();
          const [renameMs, saveMs] = await Promise.all([displayed, saved]);
          await page
            .getByRole('radio', { name: '业务视角' })
            .click({ timeout: 45000 });
          let deliveredMs;
          if (mode === 'delivered') {
            await page.waitForFunction(() => window.deliveryReady, undefined, {
              timeout: 60000,
            });
            deliveredMs = performance.now() - start;
          }
          const memory = children(pid);
          for (const child of memory.pids) last.add(child);
          const closeStarted = performance.now();
          await page.close({ runBeforeUnload: true });
          if (!page.isClosed()) await page.waitForEvent('close');
          const closed = performance.now();
          const sample = {
            pageCreatedMs: pageCreated - t,
            readyMs: storyReady - t,
            ...(previousClose !== undefined && {
              switchMs: opened - previousClose,
            }),
            closeMs: closed - closeStarted,
            ...(deliveredMs !== undefined && { deliveredMs }),
            writerEntriesAfterClose: writers(),
            openMs: opened - t,
            storyMs: shown - opened,
            renameMs,
            saveMs,
            rssKiB: memory.rssKiB,
            processes: memory.processCount,
          };
          // Do not wait for a ps or PowerShell subprocess between windows.
          pendingSamples.push(
            sampleChildren(pid).then(
              ({ processCount }) => {
                sample.afterClose = processCount;
              },
              (error) => error,
            ),
          );
          previousClose = closeStarted;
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
      // Close may detach a saved workspace while publication still holds its
      // writer lease. Measure that tail separately before shutting down the app.
      const until = performance.now() + 90000;
      while (writers() && performance.now() < until) await delay(20);
      assert.equal(writers(), 0, 'workspace lease still held after last close');
      report.lastReleaseMs = performance.now() - previousClose;
      for (const error of await Promise.all(pendingSamples))
        if (error) throw error;
    },
  );
  await delay(800);
  report.survivors = processes().filter(([pid]) => last.has(pid)).length;
  assert.equal(report.survivors, 0);
  report.summary = summary(report.samples);
  report.status = 'passed';
  console.log(report.summary);
} finally {
  save();
}
