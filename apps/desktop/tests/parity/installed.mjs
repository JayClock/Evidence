import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  verifyHost,
  verifyHostResources,
} from '../../../cli/scripts/host-bundle.mjs';
import pkg from '../../package.json' with { type: 'json' };
import { openRenameForm } from './rename.mjs';
import {
  focusStep,
  selectStory,
} from '../../scripts/recording/actions/story.mjs';
import {
  checkBuild,
  withDesktop,
  openEditor,
  isolatedEnvironment,
} from '../../scripts/recording/runtime/desktop.mjs';
import {
  copyFixture,
  fileDigest,
  treeDigest,
} from '../../scripts/recording/runtime/workspace.mjs';
const cli = resolve(process.env.EVIDENCE_INSTALLED_CLI);
const sha = execFileSync('git', ['rev-parse', 'HEAD'], {
  encoding: 'utf8',
}).trim();
const run = resolve('dist/desktop-parity', sha, randomUUID());
mkdirSync(run, { recursive: true, mode: 0o700 });
console.log(run);
const report = {
  sha,
  cli: await fileDigest(cli),
  status: 'failed',
  checks: [],
};
const contract = '.evidence/model/entities/evidence-contract--agreement.json';
const label = '付款协议（已核验）';
const modelName = '终端起草的付款协议';
const saved = join(run, '付款 交接');
const read = (root) => JSON.parse(readFileSync(join(root, contract), 'utf8'));
function evidence(root, ...args) {
  const result = execFileSync(process.execPath, [cli, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: isolatedEnvironment(run),
    timeout: 90000,
    maxBuffer: 32 * 1024 * 1024,
  }).trim();
  report.checks.push(args[0]);
  return result;
}
try {
  // Compare the two installations, not a staging directory another build may replace.
  const resources =
    process.platform === 'darwin'
      ? join(checkBuild, pkg.productName + '.app', 'Contents', 'Resources')
      : join(checkBuild, 'resources');
  report.buildId = await verifyHostResources(resolve(cli, '../..'));
  assert.equal(
    await verifyHost(join(resources, 'cli-host')),
    report.buildId,
    'The installed CLI and desktop host have different code, resources or protocol',
  );
  const blank = join(run, 'blank');
  mkdirSync(blank);
  evidence(blank, 'init', '--name', 'My model', '--no-github');
  assert.equal(
    JSON.parse(evidence(blank, 'inspect', '--json')).modelName,
    'My model',
  );
  await withDesktop(
    new AbortController().signal,
    async ({ dashboard, temp, appDigest }) => {
      report.app = appDigest;
      const root = await copyFixture(temp, 'procurement');
      const ops = join(run, 'ops.json');
      writeFileSync(
        ops,
        JSON.stringify([
          { operator: 'update_model_manifest', input: { name: modelName } },
        ]),
      );
      const digest = evidence(root, 'inspect', '--digest');
      assert.equal(
        JSON.parse(
          evidence(
            root,
            'model',
            'apply',
            '--input',
            ops,
            '--if-digest',
            digest,
            '--json',
          ),
        ).persistedRevision,
        1,
      );
      assert.equal(
        JSON.parse(evidence(root, 'inspect', '--json')).modelName,
        modelName,
      );
      evidence(root, 'check');
      evidence(root, 'story');
      evidence(root, 'export');
      evidence(root, 'export', '--verify', '--strict');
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
      const page = await openEditor(dashboard, root);
      const story = {
        page,
        story: page.getByRole('region', { name: '业务故事' }),
        click: (button) => button.click(),
      };
      await selectStory(story, 'payment', 'payment');
      await focusStep(story, '买方签署《采购协议》');
      const opened = await page.evaluate(async (root) => {
        const result = await window.evidenceAPI.projects.open(root);
        return result.success ? result.snapshot.document.manifest.name : null;
      }, root);
      assert.equal(opened, modelName);
      const node = page.locator('[data-node-id="' + read(root).id + '"]');
      const form = await openRenameForm(page, node);
      await form.getByRole('textbox', { name: '对象名称' }).fill(label);
      const synced = page.evaluate(
        () =>
          new Promise((resolve, reject) => {
            const timer = setTimeout(() => {
              off();
              reject(new Error('Missing revision 1 delivery'));
            }, 30000);
            const off = window.evidenceAPI.projects.onArtifactStatus(
              ({ revision, delivery }) => {
                if (revision > 0 && delivery.kind === 'synced') {
                  clearTimeout(timer);
                  off();
                  resolve(revision);
                }
              },
            );
          }),
      );
      const [revision] = await Promise.all([
        synced,
        form.getByRole('button', { name: '保存' }).click(),
      ]);
      assert.equal(revision, 1);
      assert.equal(read(root).label, label);
      await page.close({ runBeforeUnload: true });
      if (!page.isClosed()) await page.waitForEvent('close');
      evidence(root, 'export', '--verify', '--strict');
      cpSync(root, saved, { recursive: true });
      report.digest = await treeDigest(saved);
    },
  );
  assert.equal(
    JSON.parse(evidence(saved, 'inspect', '--json')).modelName,
    modelName,
  );
  assert.equal(read(saved).label, label);
  evidence(saved, 'export', '--verify', '--strict');
  assert.equal(await treeDigest(saved), report.digest);
  report.status = 'passed';
  console.log('CLI to desktop to CLI passed');
} finally {
  writeFileSync(join(run, 'installed.json'), JSON.stringify(report, null, 2));
}
