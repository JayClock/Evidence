import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { constants } from 'node:fs';
import { once } from 'node:events';
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright-core';
import { startPiModel } from '../../../test-fixtures/piModel.mjs';
import { answerQuestion } from './fixtures/questionModel.mjs';
import {
  checkQuestions,
  checkBreakpoints,
  checkControl,
  checkDraft,
  checkDirectOrder,
  checkTouchTargets,
  openChainCommand,
  resizeWorkbench,
} from './workbench-layout.mjs';
import {
  checkDeliveryFocus,
  checkPaneMotion,
  stableCamera,
  checkDockExit,
  checkStoryMotion,
  motionEvidence,
} from './workbench-motion.mjs';
import pkg from '../package.json' with { type: 'json' };
import { checkAppServer } from '../../cli/scripts/app-server-smoke.mjs';
import {
  acceptancePlan,
  assertDefaultDelivery,
  defaultDeliveryCases,
  prepareDefaultDeliveryCase,
} from '../../cli/scripts/default-delivery-manifest.mjs';
import { execute } from '../../cli/scripts/packages.mjs';
import { verifyHost } from '../../cli/scripts/host-bundle.mjs';

const {
  values: {
    arch,
    'check-build': checkBuild,
    'runtime-only': runtimeOnly,
    'motion-only': motionOnly,
    'questions-only': questionsOnly,
    'paired-workspace': pairedWorkspace,
    'installed-dir': installedDir,
  },
} = parseArgs({
  options: {
    arch: { type: 'string', default: process.arch },
    'check-build': { type: 'boolean' },
    'runtime-only': { type: 'boolean' },
    'motion-only': { type: 'boolean' },
    'questions-only': { type: 'boolean' },
    'paired-workspace': { type: 'string' },
    'installed-dir': { type: 'string' },
  },
});
const { platform } = process;
const out = fileURLToPath(
  new URL(checkBuild ? '../out/check/' : '../out/', import.meta.url),
);
const temp = await realpath(
  await mkdtemp(path.join(tmpdir(), 'desktop-smoke-')),
);
const source =
  (checkBuild && process.env.EVIDENCE_DEMO_CHECK_BUILD) ||
  path.join(out, `${pkg.productName}-${platform}-${arch}`);
const bundle =
  installedDir ?? (runtimeOnly ? source : path.join(temp, 'installed'));
const mac = platform === 'darwin';
const contents = path.join(bundle, pkg.productName + '.app', 'Contents');
const resources = mac
  ? path.join(contents, 'Resources')
  : path.join(bundle, 'resources');
const exe = path.join(
  mac ? path.join(contents, 'MacOS') : bundle,
  platform === 'win32' ? 'evidence-modeling.exe' : 'evidence-modeling',
);
const cliEntry = path.join(resources, 'cli-host', 'dist', 'cli.js');
const workspace = path.join(temp, 'workspace');
const env = {
  ...process.env,
  HOME: temp,
  EVIDENCE_WORKSPACE_PARENT: temp,
  EVIDENCE_REGISTER_NEW_MCP_HOME: temp,
  USERPROFILE: temp,
  APPDATA: temp,
  XDG_CONFIG_HOME: temp,
  EVIDENCE_DISABLE_AUTO_UPDATE: '1',
};
delete env.ELECTRON_RUN_AS_NODE;
delete env.EVIDENCE_OASDIFF_BIN;
if (platform !== 'win32') env.SHELL = '/bin/sh';
const children = new Map();
function launch(args, extra = {}) {
  const child = spawn(exe, args, {
    cwd: temp,
    env: { ...env, ...extra },
    stdio: 'pipe',
  });
  const closed = once(child, 'close');
  children.set(child, closed);
  child.on('error', (error) => console.error(error));
  return child;
}

async function until(promise, ms, label) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Timed out: ${label}`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function withRpc(args, extra, check) {
  const child = launch(args, { ...extra, ELECTRON_RUN_AS_NODE: '1' });
  child.stderr.pipe(process.stderr);
  const lines = createInterface({ input: child.stdout })[
    Symbol.asyncIterator
  ]();
  let serial = 0;
  const send = (message) =>
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...message }) + '\n');
  async function request(method, params) {
    const id = ++serial;
    send({ id, method, params });
    for (;;) {
      const { value, done } = await lines.next();
      assert(!done, `${method}: unexpected EOF`);
      const reply = JSON.parse(value);
      if (reply.id !== id) continue;
      assert(!reply.error, JSON.stringify(reply.error));
      return reply.result;
    }
  }
  await until(check(request, send), 30000, args.at(-1));
  child.stdin.end();
  const [code] = await until(children.get(child), 10000, 'stdio shutdown');
  assert.equal(code, 0);
}

async function checkMotion(editor) {
  const panes = [
    '#flow-navigator',
    '#workbench-story',
    '#workbench-canvas',
  ].map((selector) => editor.locator(selector));
  const bounds = () => Promise.all(panes.map((pane) => pane.boundingBox()));
  const stage = editor.locator('[data-region="workspace-stage"]');
  const sheet = editor.locator('[data-workbench-delivery]');
  const glossary = editor.getByRole('dialog', { name: '业务概念词典' });
  const dock = editor.locator('[data-surface-motion="dock"]');
  const expectTiming = async (
    surface,
    expected,
    property = 'transitionDuration',
  ) => {
    const durations = await surface.evaluate(
      (element, key) =>
        getComputedStyle(element)
          [key].split(',')
          .map((time) =>
            time.trim().endsWith('ms')
              ? parseFloat(time)
              : parseFloat(time) * 1000,
          ),
      property,
    );
    assert.equal(
      Math.max(...durations),
      expected,
      `${property} for ${surface}`,
    );
  };
  const frame = () =>
    editor.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await editor.emulateMedia({ reducedMotion });
    const reduced = reducedMotion === 'reduce';
    await checkStoryMotion(editor, reduced);
    await expectTiming(stage, reduced ? 0 : 200);
    const lens = editor.getByRole('radiogroup', { name: '工作台视角' });
    const thumb = lens.locator('[data-slot="segment-indicator"]');
    await expectTiming(thumb, reduced ? 0 : 100);
    const camera = await stableCamera(editor);
    const geometry = await bounds();
    assert(geometry.every(Boolean));
    for (const checked of [true, false]) {
      await editor.keyboard.press('Shift+D');
      await editor.getByRole('radio', { name: '工程视角', checked }).waitFor();
      assert.deepEqual(await bounds(), geometry);
      assert.equal(await stableCamera(editor), camera);
    }
    await checkPaneMotion(editor, stage, reduced);
    await editor.keyboard.press('ControlOrMeta+B');
    await editor.waitForFunction(
      () =>
        document.querySelector('#flow-navigator')?.getBoundingClientRect()
          .width === 0,
    );
    assert.equal(await panes[0].getAttribute('inert'), '');
    await editor.keyboard.press('ControlOrMeta+B');
    await editor.waitForFunction(
      (width) =>
        document.querySelector('#flow-navigator')?.getBoundingClientRect()
          .width === width,
      geometry[0].width,
    );
    assert.deepEqual(await bounds(), geometry);

    await editor.keyboard.press('ControlOrMeta+K');
    const palette = editor.getByRole('dialog', { name: '快速命令' });
    await palette.waitFor();
    await expectTiming(palette, 0);
    const query = palette.getByRole('combobox');
    await query.press('ArrowDown');
    assert(await query.getAttribute('aria-activedescendant'));
    await query.press('Escape');
    await palette.waitFor({ state: 'detached' });

    await editor.keyboard.press('ControlOrMeta+1');
    await glossary.waitFor();
    await expectTiming(glossary, reduced ? 0 : 240);
    await editor.keyboard.press('Escape');
    await glossary.waitFor({ state: 'detached' });

    await editor.keyboard.press('ControlOrMeta+L');
    await dock.waitFor();
    await expectTiming(dock, reduced ? 0 : 200);
    await checkDockExit(editor, dock, reduced);
    await dock.waitFor({ state: 'hidden' });

    for (let round = 0; round < 3; round++) {
      await editor.keyboard.press('ControlOrMeta+E');
      await sheet.waitFor();
      await expectTiming(sheet, reduced ? 0 : 240);
      const tabs = sheet.getByRole('tablist', { name: '交付视图' });
      assert.equal(await tabs.getByRole('tab').count(), 3);
      await sheet
        .getByRole('button', { name: '交付前检查', expanded: true })
        .waitFor();
      // Commit the enter style before reversing; a same-frame open/close
      // can legitimately unmount without starting a CSS transition.
      if (!reduced && round < 2) await frame();
      await editor.keyboard.press('ControlOrMeta+E');
      if (!reduced && round < 2) {
        assert.equal(await sheet.getAttribute('data-state'), 'closed');
        await expectTiming(sheet, 160);
        await frame();
      } else {
        await sheet.waitFor({ state: 'detached' });
      }
    }
    await checkDeliveryFocus(editor, sheet, reduced);
    await editor.getByRole('button', { name: '打开快速命令' }).click();
    await palette.waitFor();
    await editor.keyboard.press('Escape');
    assert.deepEqual(await bounds(), geometry);
  }
}

async function checkAssumptionMotion(editor, context) {
  const fixture = fileURLToPath(
    new URL(
      '../../../libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model/',
      import.meta.url,
    ),
  );
  const project = path.join(temp, 'motion-fixture');
  const model = path.join(project, '.evidence', 'model');
  await cp(fixture, model, { recursive: true });
  await mkdir(path.join(model, 'assumptions'), { recursive: true });
  await writeFile(
    path.join(model, 'assumptions', 'assumption--motion.json'),
    JSON.stringify({
      type: 'assumption',
      id: 'assumption.motion',
      category: 'pricing_and_derivation',
      impact: 'high',
      status: 'ai_assumed',
      summary: '现付不计折扣',
      rationale: '等待人工确认。',
      currentChoice: '不计折扣',
      alternatives: [
        { id: 'discount', label: '计入折扣', businessEffect: '结算金额减少。' },
      ],
      targetRefs: [{ storyId: 'payment', stepId: 'signed' }],
    }),
  );
  const [page] = await Promise.all([
    context.waitForEvent('page'),
    editor.evaluate(
      (root) => window.evidenceAPI.projects.openEditorWindow(root),
      project,
    ),
  ]);
  const inbox = page.getByRole('region', { name: '待确认收件箱' });
  const review = page.getByRole('region', { name: '业务故事' });
  const topBar = page.getByRole('banner', { name: '工作台顶栏' });
  const pending = topBar.getByRole('button', { name: '待确认 1' });
  const blockedDelivery = topBar.getByRole('button', {
    name: /^交付 · [1-9]\d* 项阻断$/,
  });
  const disclosure = inbox.locator('[data-exit]');
  for (const reducedMotion of ['no-preference', 'reduce']) {
    await page.emulateMedia({ reducedMotion });
    await pending.waitFor();
    await checkControl(pending, 'xs');
    await checkControl(blockedDelivery, 'md');
    await pending.click();
    const confirm = review.getByRole('button', { name: '沿用当前口径' });
    if (reducedMotion === 'reduce') {
      await checkTouchTargets(
        page,
        inbox.getByLabel('审阅筛选').locator('button'),
        confirm,
        review.getByRole('button', { name: '添加修改意见' }),
      );
    }
    // The CLI acknowledges the decision asynchronously. Observe the transition
    // before clicking so the 160 ms exit cannot disappear between driver calls.
    if (reducedMotion === 'no-preference') {
      await disclosure.evaluate((el) => {
        window.disclosureExit = new Promise((resolve) => {
          const observer = new MutationObserver(() => {
            if (el.getAttribute('data-state') !== 'closed') return;
            observer.disconnect();
            resolve({
              state: el.getAttribute('data-state'),
              duration: getComputedStyle(el).transitionDuration,
            });
          });
          observer.observe(el, {
            attributes: true,
            attributeFilter: ['data-state'],
          });
        });
      });
    }
    await confirm.click();
    if (reducedMotion === 'no-preference')
      assert.deepEqual(
        await until(
          page.evaluate(() => window.disclosureExit),
          5000,
          'Assumption exit after acknowledgement',
        ),
        { state: 'closed', duration: '0.16s, 0.16s' },
      );
    await inbox.getByText('暂无待确认项').waitFor();
    await pending.waitFor({ state: 'detached' });
    const confirmed = review.getByRole('button', { name: /已审阅 1\/1/ });
    await confirmed.waitFor();
    if (reducedMotion === 'reduce') {
      assert.equal(
        await confirmed.evaluate(
          (el) => getComputedStyle(el).transitionDuration,
        ),
        '0s',
      );
    }
    if (reducedMotion === 'reduce') {
      await review.getByRole('button', { name: '故事工具' }).click();
      await page.getByRole('menuitem', { name: '审阅记录' }).click();
    } else await confirmed.click();
    const records = page.getByRole('dialog', { name: '本故事审阅清单' });
    await records.getByRole('heading', { name: '审阅记录' }).waitFor();
    await records.getByRole('button', { name: '定位' }).click();
    const card = review.locator(
      '[data-assumption-id="assumption.motion"][data-pending="false"]',
    );
    await card.locator(':scope:focus').waitFor();
    await card.getByText(/已拍板.*不计折扣/).waitFor();
    await card.getByRole('button', { name: '重新审阅' }).click();
    await pending.waitFor();
    await blockedDelivery.waitFor();
  }
  // Reopening updates the inbox before the write finishes. The editor guards
  // beforeunload until the save status clears.
  await topBar.getByRole('status').waitFor({ state: 'detached' });
  await Promise.all([
    page.waitForEvent('close'),
    page.close({ runBeforeUnload: true }),
  ]);
}

let lastCompleted;
let model;
function checkpoint(stage) {
  lastCompleted = stage;
  console.log('Packaged smoke:', stage);
}

async function checkDesktopDefaults(context, editor) {
  const cli = (cwd, ...args) =>
    execute(exe, [cliEntry, ...args], {
      cwd,
      env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
      timeout: 30000,
    });
  for (const testCase of defaultDeliveryCases) {
    const root = path.join(temp, testCase.id);
    await prepareDefaultDeliveryCase(root, testCase, {
      initialize: (cwd) => cli(cwd, 'init', '--name', 'New delivery workspace'),
    });
    const [page] = await Promise.all([
      context.waitForEvent('page'),
      editor.evaluate(
        (directory) => window.evidenceAPI.projects.openEditorWindow(directory),
        root,
      ),
    ]);
    await page.locator('[data-node-id]').first().waitFor();
    // Wait for the authored flow, not the empty workspace created by init.
    const deadline = AbortSignal.timeout(30000);
    for (;;) {
      deadline.throwIfAborted();
      try {
        const plan = JSON.parse(
          await readFile(path.join(root, acceptancePlan), 'utf8'),
        );
        if (plan.data.flows.some(({ id }) => id === testCase.authoredFlow))
          break;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      await delay(100, undefined, { signal: deadline });
    }
    await Promise.all([
      page.waitForEvent('close'),
      page.close({ runBeforeUnload: true }),
    ]);
    const desktop = await assertDefaultDelivery(root, testCase);
    await cli(root, 'export', '--verify');
    await cli(root, 'export');
    assert.deepEqual(await assertDefaultDelivery(root, testCase), desktop);
    checkpoint(`${testCase.id}: desktop sync matches the bundled CLI`);
  }
  await editor.bringToFront();
}

async function run() {
  const buildId = await verifyHost(
    path.join(resources, 'cli-host'),
    platform,
    arch,
  );
  checkAppServer(exe, [cliEntry], {
    cwd: temp,
    env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
    buildId,
  });
  checkpoint('bundled app-server handshake and protocol mismatch passed');
  const questions = [];
  const probe = 'Read the packaged Pi probe workspace';
  const probeName = 'Packaged Pi probe';
  const probeAnswer = 'Read the workspace through MCP.';
  const agentDir = questionsOnly
    ? path.join(temp, 'profile', 'pi-agent')
    : path.join(temp, 'pi-agent');
  model = await startPiModel(agentDir, ({ prompt, toolResults, tools }) => {
    if (!prompt.endsWith(probe)) return answerQuestion(prompt, questions);
    if (!toolResults.length) {
      assert(tools.includes('get_domain_model'));
      return { tool: { name: 'get_domain_model', arguments: {} } };
    }
    assert.equal(JSON.parse(toolResults[0]).document.manifest.name, probeName);
    return { text: probeAnswer };
  });
  const probeWorkspace = path.join(temp, 'pi-probe');
  await mkdir(probeWorkspace);
  const cli = (...args) =>
    execute(exe, [cliEntry, ...args], {
      cwd: probeWorkspace,
      env: { ...env, ...model.env, ELECTRON_RUN_AS_NODE: '1' },
      timeout: 30000,
    });
  await cli('init', '--no-github', '--name', probeName);
  assert.equal(
    (await cli('agent', 'exec', '--prompt', probe)).stdout.trim(),
    probeAnswer,
  );
  checkpoint('Pi model turn and MCP read passed');
  if (runtimeOnly) return;

  await mkdir(workspace);
  await mkdir(path.join(temp, '.cursor'));
  const claude = mac
    ? path.join(temp, 'Library', 'Application Support', 'Claude')
    : platform === 'win32'
      ? path.join(temp, 'Claude')
      : undefined;
  if (claude) await mkdir(claude, { recursive: true });
  // Windows expands the Documents known folder relative to our temporary USERPROFILE.
  if (platform === 'win32')
    await mkdir(path.join(temp, 'Documents'), { recursive: true });
  // Playwright _electron.launch requires the Node CLI inspector fuse. Attach only to Chromium.
  const gui = launch(
    [
      '--remote-debugging-port=0',
      ...(mac ? ['--use-mock-keychain'] : ['--password-store=basic']),
      `--user-data-dir=${path.join(temp, 'profile')}`,
      ...(platform === 'linux' && process.env.CI ? ['--no-sandbox'] : []),
    ],
    // The delivery preview must use the bundled binary, not a CLI override.
    { EVIDENCE_OASDIFF_BIN: path.join(temp, 'must-not-run') },
  );
  const stderr = createInterface({ input: gui.stderr });
  const listening = new Promise((resolve, reject) => {
    stderr.on('line', (line) => {
      const match = line.match(/DevTools listening on (ws:\/\/\S+)/);
      if (match) resolve(match[1]);
      else console.error(line);
    });
    gui.once('exit', (code) => reject(new Error(`GUI exited with ${code}`)));
  });
  const browser = await chromium.connectOverCDP(
    await until(listening, 30000, 'GUI startup'),
  );
  const context = browser.contexts()[0];
  const errors = [];
  async function quit() {
    assert.deepEqual(errors, []);
    if (mac && installedDir) {
      // Closing the dashboard can leave the macOS app running. Quit only our process.
      execFileSync('/usr/bin/osascript', [
        '-l',
        'JavaScript',
        '-e',
        `ObjC.import('AppKit'); $.NSRunningApplication.runningApplicationWithProcessIdentifier(${gui.pid}).terminate`,
      ]);
    } else {
      const cdp = await browser.newBrowserCDPSession();
      await cdp.send('Browser.close').catch(() => undefined);
    }
    const [exitCode] = await until(children.get(gui), 10000, 'GUI shutdown');
    assert.equal(exitCode, 0);
  }
  context.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  context.on('weberror', (event) =>
    errors.push(event.error().stack ?? event.error().message),
  );
  const dashboard = context.pages()[0] ?? (await context.waitForEvent('page'));
  await dashboard.waitForURL('evidence://app/index.html#/dashboard');
  const versionLabel = dashboard.getByText(`v${pkg.version} · 履约建模法`);
  await versionLabel.waitFor();
  // Reload after the initial WASM stream finishes to capture a full navigation.
  await dashboard.reload();
  await versionLabel.waitFor();
  const ai = await dashboard.evaluate(() =>
    window.evidenceAPI.aiConfig.getStatus(),
  );
  assert(
    ai.availableModels.length > 0,
    ai.error || 'Bundled Pi model catalog is empty',
  );
  const templates = dashboard.getByRole('region', { name: '从业务模式开始' });
  await templates.getByRole('button', { name: /服务蓝图起点/ }).waitFor();
  await templates.getByRole('button', { name: /全部 .* 个范式/ }).click();
  await templates
    .getByRole('article', { name: '检测委托' })
    .getByRole('button', { name: /使用模板/ })
    .waitFor();
  await templates.getByRole('button', { name: '收起目录' }).click();
  if (installedDir) {
    checkpoint(
      `installed ${pkg.version} dashboard and templates loaded from ${exe}`,
    );
    return quit();
  }
  if (questionsOnly) {
    const { providerId, modelId } = model.config;
    const status = await dashboard.evaluate(
      (selection) => window.evidenceAPI.aiConfig.selectModel(selection),
      { providerId, modelId },
    );
    assert.equal(status.activeProviderId, providerId, status.error);
    assert.equal(status.activeModelId, modelId, status.error);
  }
  if (motionOnly) await checkDraft(dashboard, context);
  const document = await dashboard.evaluate(async (targetPath) => {
    const api = window.evidenceAPI.projects;
    const result = await api.create({
      targetPath,
      name: 'Smoke procurement',
      templateId: 'procurement',
    });
    if (!result.success) throw new Error(result.error);
    return result.document;
  }, workspace);
  await dashboard.reload();
  const [editor] = await Promise.all([
    context.waitForEvent('page'),
    dashboard.waitForEvent('close'),
    dashboard
      .getByRole('button', { name: '打开工作台：Smoke procurement' })
      .click(),
  ]);
  // The following assertions exercise the docked layout even on small CI displays.
  await resizeWorkbench(editor, 1440, 900);
  await editor.locator('[data-node-id]').first().waitFor();
  await editor.locator('svg path[d]').first().waitFor({ state: 'attached' });
  console.log(
    'Packaged dashboard, procurement template and routed canvas passed',
  );

  const topBar = editor.getByRole('banner', { name: '工作台顶栏' });
  const review = editor.getByRole('region', { name: '业务故事' });
  const canvasTools = editor.getByRole('group', { name: '画布工具' });
  const canvas = editor.locator('[data-region="canvas-viewport"]');
  const stage = editor.locator('[data-region="story-first-stage"]');
  const composer = stage.locator('[data-region="editor-ai-composer"]');
  const inputRow = composer.locator('[data-slot="editor-ai-input-row"]');
  const world = canvas.locator('.react-flow__viewport');
  await review.waitFor();
  assert.equal(await review.getByLabel('业务检查器').count(), 0);
  assert.equal(
    await review.getByRole('navigation', { name: '争议待核对' }).count(),
    0,
  );
  assert.equal(
    await topBar
      .getByRole('button', { name: /待确认|待拍板|模型检查|重新检查/ })
      .count(),
    0,
  );
  assert.equal(
    await editor
      .getByRole('complementary', { name: '业务流' })
      .getByRole('button', { name: /待确认|待拍板/ })
      .count(),
    0,
  );
  const graph = editor.getByRole('complementary', { name: '伴随四色图' });
  const canvasBounds = await canvas.boundingBox();
  const graphBounds = await graph.boundingBox();
  const stageBounds = await stage.boundingBox();
  const composerBounds = await composer.boundingBox();
  const inputRowBounds = await inputRow.boundingBox();
  assert(
    canvasBounds &&
      graphBounds &&
      stageBounds &&
      composerBounds &&
      inputRowBounds,
  );
  assert.equal(stageBounds.x + stageBounds.width, graphBounds.x);
  assert.equal(graphBounds.y, (await topBar.boundingBox()).height);
  assert(
    canvasBounds.y > graphBounds.y,
    'The concept glossary toolbar belongs above the graph',
  );
  assert.equal(inputRowBounds.height, 44);
  assert.equal(
    composerBounds.x + composerBounds.width / 2,
    stageBounds.x + stageBounds.width / 2,
  );
  const contract = document.entities.find(
    ({ category, kind }) => category === 'evidence' && kind === 'contract',
  );
  assert(contract, 'The procurement template has no contract');
  const selection = canvas.locator(`[data-node-id="${contract.id}"]`);
  await selection.waitFor();
  await selection.focus();
  await editor.keyboard.press('Enter');
  await editor.keyboard.press('ControlOrMeta+0');
  await editor.waitForFunction(() =>
    document
      .querySelector('.react-flow__viewport')
      ?.style.transform.includes('scale(1)'),
  );
  // scale(1) can arrive one frame before the last fractional translation.
  // Wait for the camera to settle; retain exact equality across lens changes.
  const camera = await stableCamera(editor);

  await editor.keyboard.press('Shift+D');
  await topBar
    .getByRole('radio', { name: '工程视角', checked: true })
    .waitFor();
  await canvasTools.waitFor();
  await review.waitFor();
  await review.getByRole('region', { name: '工程契约 X 光' }).first().waitFor();
  await review.getByRole('region', { name: '字段契约与来源锁' }).waitFor();
  await openChainCommand(editor);
  const chain = editor.getByRole('dialog', { name: '链式联调' });
  const modes = chain.getByRole('tablist', { name: '联调用例' });
  await modes.getByRole('tab', { name: '正向联调', selected: true }).waitFor();
  await modes.getByRole('tab', { name: /^负向用例/ }).waitFor();
  assert.equal(await modes.getByRole('tab').count(), 2);
  assert.deepEqual(await canvas.boundingBox(), canvasBounds);
  assert.equal(
    await world.evaluate((element) => element.style.transform),
    camera,
  );
  await chain.getByRole('button', { name: '关闭' }).click();
  await chain.waitFor({ state: 'hidden' });
  const glossaryTrigger = graph.getByRole('button', {
    name: '概念词典',
    exact: true,
  });
  await glossaryTrigger.focus();
  await editor.keyboard.press('ControlOrMeta+1');
  const glossary = editor.getByRole('dialog', { name: '业务概念词典' });
  await glossary.getByRole('searchbox', { name: '搜索词典' }).waitFor();
  assert.equal(
    await glossary.getByRole('button', { name: '导出 CSV' }).count(),
    0,
  );
  assert.deepEqual(await canvas.boundingBox(), canvasBounds);
  await glossary.getByRole('radio', { name: '列表', exact: true }).click();
  const searchObjects = glossary.getByRole('searchbox', { name: '搜索列表' });
  const engineeringInfo = glossary.getByRole('button', { name: '工程信息' });
  if ((await engineeringInfo.getAttribute('aria-pressed')) === 'true')
    await engineeringInfo.click();
  await searchObjects.fill(contract.id);
  const rows = glossary.getByRole('table', { name: '业务对象列表' });
  await rows
    .getByRole('button', { name: contract.label, exact: true })
    .waitFor();
  assert.equal(await rows.getAttribute('aria-rowcount'), '2');
  const [download] = await Promise.all([
    editor.waitForEvent('download'),
    glossary.getByRole('button', { name: '导出 CSV' }).click(),
  ]);
  const csv = await readFile(await download.path());
  assert.deepEqual([...csv.subarray(0, 3)], [0xef, 0xbb, 0xbf]);
  const csvText = csv.toString('utf8');
  assert.match(csvText, /^\uFEFF"实体标识 \(ID\)"[^\r\n]+\r\n/);
  assert(csvText.includes(`\r\n"${contract.id}",`));
  assert.equal([...csvText.matchAll(/\r\n"[a-f\d-]{36}",/g)].length, 1);
  await editor.keyboard.press('Escape');
  await glossary.waitFor({ state: 'hidden' });
  await glossaryTrigger.and(graph.locator(':focus')).waitFor();

  await editor.keyboard.press('ControlOrMeta+E');
  const deliveryView = editor.getByRole('dialog', { name: '交付' });
  await deliveryView
    .getByRole('button', { name: '交付前检查', expanded: true })
    .waitFor();
  assert.deepEqual(await canvas.boundingBox(), canvasBounds);
  assert.equal(
    await world.evaluate((element) => element.style.transform),
    camera,
  );
  const preflight = deliveryView.getByRole('region', { name: '交付前检查' });
  await preflight.waitFor();
  const blocked = (await preflight.getByRole('status').textContent()).match(
    /^(\d+) 项阻断交付$/,
  );
  if (blocked)
    await topBar
      .getByRole('button', {
        name: `交付 · ${blocked[1]} 项阻断`,
        includeHidden: true,
      })
      .waitFor();
  await deliveryView.getByRole('tab', { name: 'OpenAPI 3.1 契约' }).click();
  await deliveryView
    .getByRole('tab', { name: 'OpenAPI 3.1 契约', selected: true })
    .waitFor();
  await deliveryView.getByRole('tab', { name: '会话变更' }).click();
  await deliveryView.getByRole('region', { name: 'API 增量变更' }).waitFor();
  await deliveryView.getByRole('tab', { name: 'Bruno 黑盒验收' }).click();
  await editor.keyboard.press('ControlOrMeta+E');
  await deliveryView.waitFor({ state: 'hidden' });
  await topBar.getByRole('radio', { name: '业务视角' }).click();
  await review.waitFor();
  assert.deepEqual(await canvas.boundingBox(), canvasBounds);
  assert.equal(
    await world.evaluate((element) => element.style.transform),
    camera,
  );
  assert.equal(await selection.getAttribute('aria-pressed'), 'true');

  const thread = editor.getByRole('region', { name: '画布 AI 对话' });
  await editor.keyboard.press('ControlOrMeta+L');
  await thread.waitFor();
  assert(
    await editor
      .getByRole('textbox', { name: '业务场景' })
      .evaluate((element) => document.activeElement === element),
  );
  await selection.focus();
  await editor.keyboard.press('Enter');
  await thread.waitFor();
  await editor.keyboard.press('Escape');
  await thread.waitFor({ state: 'hidden' });
  assert.deepEqual(await canvas.boundingBox(), canvasBounds);
  console.log(
    'Packaged workbench geometry, camera, selection and shortcuts passed',
  );

  if (motionOnly || questionsOnly) {
    if (questionsOnly) await checkQuestions(editor, context, temp, questions);
    else {
      try {
        await checkMotion(editor);
      } catch (error) {
        await motionEvidence(editor, error);
      } finally {
        await editor.emulateMedia({ reducedMotion: null });
      }
      await checkBreakpoints(editor);
      await checkDirectOrder(editor, context, temp);
      await checkAssumptionMotion(editor, context);
      console.log(
        'Packaged workbench motion passed in both motion preferences',
      );
    }
    return quit();
  }

  const preview = await editor.evaluate(
    (input) => window.evidenceAPI.projects.deliveryLivePreview(input),
    { rootPath: workspace, revision: 0 },
  );
  assert(preview.success, preview.error);
  assert.deepEqual(preview.analysis.diff?.changes, []);

  // A valid compiled story exercises the bundled Prism response validator,
  // not just contract projection or a mocked renderer receipt.
  const fixture = fileURLToPath(
    new URL(
      '../../../libs/evidence-model-core/tests/fixtures/acceptance/procurement/.evidence/model/',
      import.meta.url,
    ),
  );
  const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'));
  const chainResults = [];
  for (const instanceId of ['agreement-001', 'agreement-2', 'contract-003']) {
    const rootPath = path.join(temp, 'chain-' + instanceId);
    const model = path.join(rootPath, '.evidence', 'model');
    await cp(fixture, model, { recursive: true });
    const file = path.join(model, 'stories/story--payment.json');
    const story = JSON.parse(await readFile(file, 'utf8'));
    story.steps[0].values.id = instanceId;
    await writeFile(file, JSON.stringify(story, null, 2));
    const [page] = await Promise.all([
      context.waitForEvent('page'),
      editor.evaluate(
        (root) => window.evidenceAPI.projects.openEditorWindow(root),
        rootPath,
      ),
    ]);
    await page.locator('[data-node-id]').first().waitFor();
    const receipt = await page.evaluate(
      async ({ rootPath, flowId }) => {
        const chain = window.evidenceAPI.chainDebug;
        if ('exportSuite' in chain)
          throw Error('Manual chain export is still exposed');
        const id = crypto.randomUUID();
        try {
          const snapshot = await chain.startSession({
            rootPath,
            revision: 0,
            flowId,
            id,
            target: { mode: 'stub' },
          });
          const entry = snapshot.steps.find(({ url }) => url);
          if (!entry) throw Error('No runnable chain entry');
          const { receipt } = await chain.invoke({ id, stepRef: entry.ref });
          const reset = await chain.resetSession(id);
          if (reset.steps.some((step) => step.receipt))
            throw Error('Chain reset kept a receipt');
          return receipt;
        } finally {
          await chain.stopSession(id);
        }
      },
      { rootPath, flowId: story.id },
    );
    chainResults.push({ instanceId, receipt });
    await Promise.all([
      page.waitForEvent('close'),
      page.close({ runBeforeUnload: true }),
    ]);
  }
  await editor.bringToFront();
  for (const { instanceId, receipt } of chainResults) {
    assert.deepEqual(receipt.driftIssues ?? [], []);
    assert(receipt.passed, JSON.stringify(receipt));
    assert(
      receipt.assertions.some(
        ({ path, passed }) => path === 'schema' && passed,
      ),
    );
    assert.equal(receipt.body.id, instanceId);
  }
  checkpoint('HATEOAS response validation passed');

  const config = JSON.parse(
    await readFile(path.join(temp, '.cursor/mcp.json'), 'utf8'),
  );
  const entry = config.mcpServers['evidence-desktop'];
  // Cursor registers HTTP. Use its credentials to exercise the bundled stdio
  // adapter independently, including on platforms without Claude Desktop.
  assert.equal(typeof entry?.url, 'string', 'Missing Cursor MCP endpoint');
  const endpoint = new URL(entry.url);
  assert.equal(endpoint.origin, `http://127.0.0.1:${endpoint.port}`);
  const auth = entry.headers?.Authorization;
  assert(
    typeof auth === 'string' && auth.startsWith('Bearer ') && auth.length > 7,
    'Missing Cursor MCP bearer token',
  );
  const proxyEnv = {
    EVIDENCE_MCP_HTTP_URL: entry.url,
    EVIDENCE_MCP_BEARER_TOKEN: auth.slice('Bearer '.length),
  };
  if (claude) {
    const { mcpServers } = JSON.parse(
      await readFile(path.join(claude, 'claude_desktop_config.json'), 'utf8'),
    );
    const current = mcpServers['evidence-desktop'];
    assert(
      current.command === exe &&
        JSON.stringify(current.args) ===
          JSON.stringify([cliEntry, 'mcp', '--stdio', '--bridge']),
      'Unexpected Claude launch command',
    );
    assert(
      current.env.ELECTRON_RUN_AS_NODE === '1' &&
        current.env.EVIDENCE_MCP_BEARER_TOKEN ===
          proxyEnv.EVIDENCE_MCP_BEARER_TOKEN &&
        current.env.EVIDENCE_MCP_HTTP_URL === entry.url,
      'Inconsistent bridge registration',
    );
  }
  const storyId = 'smoke-signing';
  const assumptionId = 'assumption.packaged-smoke';
  await withRpc(
    [cliEntry, 'mcp', '--stdio', '--bridge'],
    proxyEnv,
    async (request, send) => {
      const info = await request('initialize', {
        protocolVersion: '2025-03-26',
        capabilities: {},
        clientInfo: { name: 'smoke', version: '1' },
      });
      assert(info.serverInfo.name);
      send({ method: 'notifications/initialized' });
      const { tools } = await request('tools/list', {});
      for (const name of [
        'get_app_state',
        'get_domain_model',
        'get_modeling_bootstrap_context',
        'get_focus_context',
        'upsert_relationships',
        'run_sensors',
        'search_model_entities',
        'inspect_story',
        'upsert_stories',
        'record_assumptions',
        'evaluate_rule_or_scenario',
        'inspect_context_map',
        'get_api_topology',
        'preview_openapi_contract',
        'get_canvas_screenshot',
        'run_stage_gate',
        'get_api_diff',
      ]) {
        assert(
          tools.some((tool) => tool.name === name),
          `Missing MCP tool ${name}`,
        );
      }
      const callTool = async (name, args = {}) => {
        const response = request('tools/call', { name, arguments: args });
        if (name === 'upsert_stories' || name === 'record_assumptions')
          checkpoint(name + ' submitted');
        const result = await response;
        assert(!result.isError, `${name}: ${result.content[0].text}`);
        return JSON.parse(result.content[0].text);
      };
      assert.equal((await callTool('get_app_state')).isRunning, true);
      const screenshot = await request('tools/call', {
        name: 'get_canvas_screenshot',
        arguments: {},
      });
      assert(!screenshot.isError, screenshot.content[0].text);
      const image = screenshot.content.find((part) => part.type === 'image');
      assert.equal(image?.mimeType, 'image/png');
      assert.equal(
        Buffer.from(image.data, 'base64').subarray(0, 8).toString('hex'),
        '89504e470d0a1a0a',
      );
      await editor.waitForFunction(
        () => document.body.dataset.evidenceCapture === 'false',
      );
      checkpoint('MCP returned a PNG and restored canvas controls');
      assert.ok((await callTool('get_focus_context')).selection);
      const index = await callTool('search_model_entities', {
        category: 'context',
        limit: 1,
      });
      assert(index.total > 0);
      const [context] = index.items;
      assert.equal(
        (
          await callTool('get_focus_context', {
            target: { kind: 'entities', nodeRefs: [context.id] },
          })
        ).entity.id,
        context.id,
      );
      const readStories = async () =>
        (await callTool('inspect_story', { includeDrift: false })).stories;
      const initialStories = await readStories();
      assert(Array.isArray(initialStories));
      assert.equal(
        (await callTool('run_sensors', { includeKeyDataDetails: true }))
          .keyDataAudit.producedBy,
        'native',
      );
      checkpoint(
        'MCP bridge and model reads passed (' + tools.length + ' tools)',
      );
      const stepId = 'signed';
      const asOf = '2026-03-31T10:00:00Z';
      assert(contract.contextRef && contract.roleRefs?.length >= 2);
      // This starter declares an agreed total, no instance id and an occurrence
      // clock supplied by asOf. The separate HATEOAS fixture does declare an id.
      const signing = (extra = {}) => ({
        stories: [
          {
            kind: 'fulfillment',
            story: {
              type: 'story',
              kind: 'primary',
              id: storyId,
              title: '签署采购协议',
              primaryContextRef: contract.contextRef,
              steps: [
                {
                  id: stepId,
                  sequence: 1,
                  actorRef: contract.roleRefs[0],
                  targetActorRef: contract.roleRefs[1],
                  activity: '签署',
                  workObjectRef: contract.id,
                  asOf,
                  basedOn: [],
                  values: {
                    quantity: 1,
                    total_minor_units: 100,
                    ...extra,
                  },
                },
              ],
            },
          },
        ],
      });
      for (const [field, value] of Object.entries({
        id: 'smoke-contract',
        signed_at: asOf,
      })) {
        const rejected = await request('tools/call', {
          name: 'upsert_stories',
          arguments: signing({ [field]: value }),
        });
        assert.equal(
          rejected.isError,
          true,
          'Unexpectedly accepted values.' + field,
        );
        const { error } = rejected.structuredContent;
        assert.equal(error.code, 'story.value');
        assert.deepEqual(error.target.path, [
          'stories',
          0,
          'steps',
          0,
          'values',
          field,
        ]);
        assert.match(rejected.content[0].text, /\bOPERATION_FAILED\b/);
        assert(
          !JSON.stringify(rejected).includes(value),
          'Rejected value echoed to MCP',
        );
        assert.deepEqual(
          await readStories(),
          initialStories,
          `Rejected values.${field} changed the saved stories`,
        );
      }
      checkpoint('procurement input rejections verified');
      const written = await callTool('upsert_stories', signing());
      assert.equal(written.saveStatus, 'saved');
      assert(written.createdIds.includes(storyId));
      assert(
        written.rehearsals.some(
          ({ storyId: id, totalSteps, documentRevision, kind }) =>
            id === storyId &&
            totalSteps === 1 &&
            documentRevision === written.revision &&
            kind === 'offline-replay',
        ),
      );
      checkpoint('signing saved and replayed at revision ' + written.revision);
      const recorded = await callTool('record_assumptions', {
        assumptions: [
          {
            type: 'assumption',
            id: assumptionId,
            impact: 'high',
            status: 'ai_assumed',
            category: 'pricing_and_derivation',
            summary: '现付不计折扣',
            rationale: '折扣条件尚待确认。',
            currentChoice: '不计折扣',
            alternatives: [
              {
                id: 'discount',
                label: '计入折扣',
                businessEffect: '结算金额减少。',
              },
            ],
            targetRefs: [{ storyId, stepId }],
          },
        ],
      });
      assert.equal(recorded.saveStatus, 'saved');
      assert(recorded.createdIds.includes(assumptionId));
      assert(recorded.revision > written.revision);
      checkpoint('assumption saved at revision ' + recorded.revision);
    },
  );

  // Renderer and delivery waits are independent of the stdio session timeout.
  const navigation = editor.getByRole('complementary', { name: '业务流' });
  if (!(await navigation.isVisible()))
    await topBar.getByRole('button', { name: '展开流程导航' }).click();
  const story = navigation.getByRole('treeitem', { name: /签署采购协议/ });
  await story.waitFor();
  checkpoint('editor synchronized the signing story');
  const inbox = navigation.getByRole('region', { name: '待确认收件箱' });
  const pending = inbox.getByRole('button', { name: /现付不计折扣/ });
  const empty = inbox.getByText('暂无待确认项');
  const count = review.getByText('本故事待确认 1 项');
  await pending.click();
  await count.waitFor();
  await review.getByRole('heading', { name: '现付不计折扣' }).waitFor();
  checkpoint('pending assumption visible in the story');

  const delivery = path.join(workspace, '.evidence', 'delivery', 'release');
  const readStatus = () =>
    readJson(path.join(delivery, 'delivery-status.json'));
  const readContract = () => readJson(path.join(delivery, 'openapi.json'));
  const nextDelivery = (kind, after = -1) =>
    until(
      editor.evaluate(
        ({ kind, after }) =>
          new Promise((resolve) => {
            const unsubscribe = window.evidenceAPI.projects.onArtifactStatus(
              ({ persistenceId, revision, delivery }) => {
                if (revision <= after || delivery.kind !== kind) return;
                unsubscribe();
                resolve({ persistenceId, revision, delivery });
              },
            );
          }),
        { kind, after },
      ),
      30000,
      'delivery ' + kind,
    );
  const waitForPending = async () => {
    const deadline = AbortSignal.timeout(30000);
    let status;
    while (!deadline.aborted) {
      try {
        status = await readStatus();
        if (
          status.pendingAssumptions.some(
            ({ id, storyIds }) =>
              id === assumptionId && storyIds.includes(storyId),
          )
        ) {
          assert.equal(status.status, 'synced', JSON.stringify(status.issues));
          assert.equal(status.modelId, document.manifest.id);
          return status;
        }
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      await delay(100);
    }
    assert.fail(
      'Timed out waiting for pending delivery: ' + JSON.stringify(status),
    );
  };
  // Observe the intermediate revision so a stale initial manifest cannot pass.
  const changed = await waitForPending();
  assert.notEqual(changed.modelDigest, preview.analysis.modelDigest);
  checkpoint('pending assumption persisted in delivery');
  await review.getByRole('button', { name: '沿用当前口径' }).click();
  await review.getByRole('button', { name: /已审阅 1\/1/ }).waitFor();
  await empty.waitFor();
  checkpoint('assumption confirmed');
  await editor.keyboard.press('ControlOrMeta+Z');
  await pending.waitFor();
  await count.waitFor();
  checkpoint('confirmation undone');
  const [saved] = await Promise.all([
    nextDelivery('synced'),
    editor.keyboard.press('ControlOrMeta+Z'),
    pending.waitFor({ state: 'detached' }),
    empty.waitFor(),
    count.waitFor({ state: 'hidden' }),
  ]);
  checkpoint('assumption undone');
  const signed = await readStatus();
  assert.deepEqual(signed.pendingAssumptions, []);
  assert.notEqual(signed.modelDigest, changed.modelDigest);
  assert.notEqual(signed.modelDigest, preview.analysis.modelDigest);
  const openapi = await readContract();
  assert.equal(openapi.openapi, '3.1.0');
  assert(openapi.paths['/procurements']);
  checkpoint('signed delivery synchronized without pending assumptions');

  // Removing the last story retires published routes. The old synced manifest
  // must survive this blocked revision and cannot itself prove recovery.
  const [removal] = await Promise.all([
    nextDelivery('blocked', saved.revision),
    editor.keyboard.press('ControlOrMeta+Z'),
    story.waitFor({ state: 'detached' }),
  ]);
  assert.match(
    removal.delivery.error,
    /API_CONTRACT_STORY_REMOVED: .*POST \/procurements/,
  );
  assert.deepEqual(await readStatus(), signed);
  assert.deepEqual(await readContract(), openapi);
  checkpoint('signing story undone and published routes protected');
  const [restored] = await Promise.all([
    nextDelivery('synced', removal.revision),
    editor.keyboard.press('ControlOrMeta+Shift+Z'),
    story.waitFor(),
  ]);
  checkpoint(
    'signing story redone and delivery synced at revision ' + restored.revision,
  );
  assert.deepEqual(await readStatus(), signed);
  for (const name of ['scalar.js', 'scalar.LICENSE.txt']) {
    const published = await readFile(path.join(delivery, '..', 'docs', name));
    const packaged = await readFile(
      path.join(resources, 'cli-host', 'scalar', name),
    );
    assert(
      published.equals(packaged),
      `Desktop exported different ${name} bytes`,
    );
  }
  const operation = openapi.paths['/procurements'].post;
  const [documentation] = await Promise.all([
    context.waitForEvent('page'),
    editor
      .evaluate(
        (target) => window.evidenceAPI.projects.openDocumentation(target),
        {
          handle: restored.persistenceId,
          revision: restored.revision,
          modelDigest: signed.modelDigest,
          openApiDigest: signed.outputs['openapi.json'],
          operationId: operation.operationId,
          method: 'POST',
          path: '/procurements',
        },
      )
      .then((opened) => assert(opened.success, opened.error)),
  ]);
  await documentation
    .getByRole('heading', { name: operation.summary, exact: true })
    .waitFor();
  assert.match(documentation.url(), /#.*operation-/);
  assert.equal(
    await documentation.evaluate(() => typeof window.evidenceAPI),
    'undefined',
  );
  await documentation.close();
  checkpoint(
    'Offline Scalar opened at the selected operation in the packaged viewer',
  );
  await checkDesktopDefaults(context, editor);
  await quit();
  checkpoint('Live delivery, bundled oasdiff and persisted manifests passed');
  if (pairedWorkspace) {
    // Only the synthetic project, never the isolated profile or MCP credentials.
    await mkdir(pairedWorkspace);
    await cp(workspace, path.join(pairedWorkspace, 'workspace'), {
      recursive: true,
      errorOnExist: true,
      force: false,
    });
  }
}

try {
  // Copying the installed tree on Windows can consume most of the UI test budget.
  if (!runtimeOnly && !installedDir)
    await cp(source, bundle, {
      recursive: true,
      verbatimSymlinks: true,
      mode: constants.COPYFILE_FICLONE,
    });
  // Motion checks also exercise both preferences and every viewport width.
  await until(run(), motionOnly ? 180_000 : 120_000, 'packaged smoke');
} catch (error) {
  if (lastCompleted) console.error('Last completed stage:', lastCompleted);
  throw error;
} finally {
  for (const child of children.keys())
    if (child.exitCode === null && child.signalCode === null)
      child.kill('SIGKILL');
  await Promise.allSettled(children.values());
  await model?.close();
  await rm(temp, { recursive: true, force: true, maxRetries: 3 });
}
