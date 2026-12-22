// Run with EVIDENCE_DEMO_CHECK_BUILD pointing at a complete earlier build.
import assert from 'node:assert/strict';
import {
  focusStep,
  selectStory,
} from '../../apps/desktop/scripts/recording/actions/story.mjs';
import { cp, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import {
  withDesktop,
  openEditor,
} from '../../apps/desktop/scripts/recording/runtime/desktop.mjs';
import { treeDigest } from '../../apps/desktop/scripts/recording/runtime/workspace.mjs';
assert(process.env.EVIDENCE_DEMO_CHECK_BUILD, 'Specify the rollback bundle');
const run = resolve(process.argv[2]);
const report = JSON.parse(await readFile(join(run, 'installed.json'), 'utf8'));
assert.equal(report.status, 'passed');
const source = join(run, '付款 交接');
assert.equal(await treeDigest(source), report.digest);
const rollback = { sha: report.sha, status: 'failed' };
try {
  await withDesktop(
    new AbortController().signal,
    async ({ dashboard, temp, appDigest }) => {
      rollback.app = appDigest;
      assert.notEqual(appDigest, report.app);
      const root = join(temp, '回退演练');
      await cp(source, root, { recursive: true });
      const model = join(root, '.evidence/model');
      rollback.model = await treeDigest(model);
      const contract = JSON.parse(
        await readFile(
          join(model, 'entities/evidence-contract--agreement.json'),
          'utf8',
        ),
      );
      const page = await openEditor(dashboard, root);
      const story = {
        page,
        story: page.getByRole('region', { name: '业务故事' }),
        click: (button) => button.click(),
      };
      await selectStory(story, 'payment', 'payment');
      await focusStep(story, `买方签署《${contract.label}》`);
      await page
        .locator('[data-node-id="' + contract.id + '"]')
        .getByText(contract.label, { exact: true })
        .first()
        .waitFor();
      assert.equal(await treeDigest(model), rollback.model);
    },
  );
  assert.equal(await treeDigest(source), report.digest);
  rollback.status = 'passed';
  console.log('Previous build reopened the edited payment agreement');
} finally {
  await writeFile(
    join(run, 'rollback.json'),
    JSON.stringify(rollback, null, 2),
    { flag: 'wx' },
  );
}
