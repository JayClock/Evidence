import assert from 'node:assert/strict';
import { cp, readFile, copyFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import path from 'node:path';
import { selectJourney, documentStep } from '../actions/subscription.mjs';
import { focusStep } from '../actions/story.mjs';
import { verifyExport } from '../runtime/acceptance.mjs';
import { withDesktop, openEditor } from '../runtime/desktop.mjs';
import { director } from '../runtime/director.mjs';
import { createRun, summary } from '../runtime/manifest.mjs';
import { checkEncoder } from '../runtime/media.mjs';
import { snapshotDigests } from '../runtime/snapshots.mjs';
import {
  demoWorkspace,
  treeDigest,
  fileDigest,
} from '../runtime/workspace.mjs';
import { normalizedFacts } from './boundary.mjs';
import { facts } from './review.mjs';
import { button } from './settings.mjs';
import { cues, opening } from './channel-film-cues.mjs';

export { cues };
const model = (workspace) => path.join(workspace, '.evidence/model');
const read = async (file) => JSON.parse(await readFile(file, 'utf8'));
const old = ['journey-subscribe-third-party', 'journey-subscribe-prepaid'];
const grant = '内容提供方出具《阅读权限开通回执》';
const payment = '订阅方登记《订阅款到账确认》';
const delivery = (page) =>
  page.getByRole('button', { name: /^交付就绪/ }).waitFor({ timeout: 60000 });

// Resolve generated IDs from the saved role binding, never from the assistant's reply.
export function channel(before, after) {
  const original = normalizedFacts(before),
    current = normalizedFacts(after);
  for (const [file, item] of Object.entries(original)) {
    if (item.type === 'read_story' && item.origin === 'ai_derived') continue;
    assert.deepEqual(current[file], item, 'Original model changed: ' + file);
  }
  const items = Object.values(current);
  const byId = (id) => {
    const hits = items.filter((x) => x.id === id);
    assert.equal(hits.length, 1, id);
    return hits[0];
  };
  const routes = items.filter(
    (item) => item.type === 'journey' && item.rootStoryId === 'subscribe-core',
  );
  assert.equal(routes.length, 3);
  const journeys = [
    ...old.map(byId),
    routes.find((item) => !old.includes(item.id)),
  ];
  const journey = journeys[2];
  const binding = journey.roleBindings.find(
    (b) => b.slotStepRef === 'subscribe-core#payment-proof-slot',
  );
  const provider = byId(binding.providerStoryId);
  assert(!Object.values(original).some((item) => item.id === provider.id));
  assert.notEqual(
    provider.primaryContextRef,
    byId('subscribe-core').primaryContextRef,
  );
  const proof = provider.steps.find((s) => s.id === binding.returnStepId);
  const receipt = byId(proof.workObjectRef);
  assert.equal(receipt.kind, 'fulfillment_confirmation');
  assert.match(journey.title + provider.title + receipt.label, /云桥/);
  const role = Object.values(original).find(
    (i) => i.key === 'role.payment-proof',
  );
  assert(
    items.some(
      (i) =>
        i.kind === 'plays_role' &&
        i.sourceRef === receipt.id &&
        i.targetRef === role.id,
    ),
  );
  const mandate = provider.steps.find(
    (s) => byId(s.workObjectRef).kind === 'contract',
  );
  const order = provider.steps.find(
    (s) =>
      byId(s.workObjectRef).kind === 'fulfillment_request' &&
      proof.basedOn.includes(s.id),
  );
  assert(
    mandate &&
      order &&
      mandate.sequence < order.sequence &&
      order.sequence < proof.sequence,
  );
  assert.equal(proof.values.paid_minor, 3900);
  assert.equal(
    proof.values.bill_id,
    byId('subscribe-core').steps.find((s) => s.id === 'bill-1').values.id,
  );
  const title = (s) =>
    byId(s.actorRef).label +
    s.activity +
    '《' +
    byId(s.workObjectRef).label +
    '》';
  return {
    journeys,
    mandate: title(mandate),
    order: title(order),
    proof: title(proof),
    receipt,
    proofRef:
      'subscribe-core/@payment-proof-slot/' + provider.id + '#' + proof.id,
  };
}

const linked = {
  'subscribe-core#open': ['subscribe-core#paid-1'],
  'subscribe-core#grant': ['subscribe-core#open'],
};
async function tour(d, plan) {
  const { journeys, receipt, proof, proofRef } = plan;
  const select = async (index) => {
    const j = journeys[index];
    const sources =
      index === 2
        ? { 'subscribe-core#paid-1': ['subscribe-core#bill-1', proofRef] }
        : {};
    await selectJourney(d, j.id, j.title, { ...linked, ...sources });
  };
  await d.take(cues[2], async () => {
    for (const index of [0, 1]) {
      await select(index);
      await documentStep(d, grant, '已出具', {
        开通的专栏编号: 'column-system-design',
      });
      await d.hold(2700);
    }
  });
  await d.take(cues[3], async () => {
    await select(2);
    await d.hold(1200);
    await focusStep(d, plan.mandate);
    await d.hold(5700);
    await focusStep(d, plan.order);
  });
  await d.take(cues[4], async () => {
    await focusStep(d, proof);
    const sheet = d.story
      .locator('[aria-current="step"]')
      .getByRole('article', { name: '业务单据' });
    await sheet
      .getByRole('heading', { name: /扮演《订阅到账依据》/ })
      .waitFor();
    const expand = button(sheet, '展开核对');
    if (await expand.isVisible()) await d.click(expand);
    for (const name of ['paid_minor', 'bill_id']) {
      const label = receipt.attributes.find((a) => a.name === name).label;
      const field = sheet.locator(`[data-story-field="${name}"] dd button`);
      await field.scrollIntoViewIfNeeded();
      await d.check(label, async () => {
        const value = (await field.innerText()).split(
          String.fromCharCode(10),
        )[0];
        assert.match(
          value,
          name === 'paid_minor' ? /^(3900|¥39[.]00)$/ : /^《订阅款申请》$/,
        );
        return value;
      });
      if (d.manifest.mode === 'record') await field.hover({ steps: 16 });
      await d.hold(5400);
    }
  });
  await d.take(cues[5], async () => {
    await documentStep(d, payment, '已登记', {
      到账金额: '¥39.00',
    });
    await d.story
      .locator('[aria-current="step"]')
      .getByText('这一步以《订阅款申请》、《' + receipt.label + '》为依据。', {
        exact: true,
      })
      .waitFor();
    await d.hold(5100);
    await documentStep(d, '内容提供方发出《订阅款申请》', '已发出', {
      截止时间: '2026年8月11日 09:00 UTC',
    });
  });
  await d.take(cues[6], async () => {
    await documentStep(d, '订阅方提交《专栏开通申请》', '已提交');
    await d.hold(4000);
    await documentStep(d, grant, '已出具', {
      开通的专栏编号: 'column-system-design',
    });
  });
  await focusStep(d, proof);
  await d.take(cues[7], async () => {
    await d.hold(1200);
    await d.page.keyboard.press('Shift+D');
    await d.page
      .getByRole('radio', { name: '工程视角', checked: true })
      .waitFor();
    const contract = d.story
      .locator('[aria-current="step"]')
      .getByRole('region', { name: '工程契约 X 光' });
    await d.check('云桥回执契约', async () => {
      for (const name of ['bill_id', 'paid_minor']) {
        await contract
          .getByRole('region', { name: '字段契约与来源锁' })
          .getByText(name, { exact: true })
          .scrollIntoViewIfNeeded();
        await d.hold(4100);
      }
      return ['bill_id', 'paid_minor'];
    });
  });
  await d.page.keyboard.press('Shift+D');
  await d.page
    .getByRole('radio', { name: '业务视角', checked: true })
    .waitFor();
  await d.check('交付物逐字节同步', async () => {
    await verifyExport(d);
    return true;
  });
}

async function checkpoint(d, plan) {
  const { page, workspace } = d;
  const from = model(workspace);
  const before = await facts(from);
  const [file] = Object.entries(before).find(
    ([, v]) => v.id === plan.receipt.id,
  );
  const label = plan.receipt.label,
    edited = label + '（复核）';
  const waitForLabel = async (name) => {
    await button(d.story, '改名 ' + name).waitFor();
    const end = performance.now() + 30000;
    while ((await read(path.join(from, file))).label !== name) {
      assert(performance.now() < end, 'Checkpoint did not reach disk');
      await delay(120, null, { signal: d.signal });
    }
    await delivery(page);
  };
  await d.check('E09 独立副本术语改名及 Checkpoint 回退', async () => {
    await button(d.story, '改名 ' + label).click();
    const dialog = page.getByRole('dialog', { name: '修改统一语言术语' });
    await dialog.getByLabel('新术语').fill(edited);
    await button(dialog, '同步').click();
    await waitForLabel(edited);
    const changed = await treeDigest(from);
    assert.notEqual(changed, d.manifest.modelDigest);
    await copyFile(
      path.join(from, file),
      path.join(d.runDir, 'evidence/renamed.json'),
    );
    await button(page, '撤回术语改名').click();
    await waitForLabel(label);
    page.setDefaultNavigationTimeout(60000);
    await d.reopen();
    const j = plan.journeys[2];
    await selectJourney(d, j.id, j.title, linked);
    await waitForLabel(label);
    await copyFile(
      path.join(from, file),
      path.join(d.runDir, 'evidence/reverted.json'),
    );
    assert.deepEqual(
      normalizedFacts(await facts(from)),
      normalizedFacts(before),
      'Not all saved fields were restored',
    );
    return {
      changed,
      reopened: await treeDigest(from),
      allModelFactsRestored: true,
    };
  });
}

async function importOpening({ manifest, runDir }, parent, source) {
  assert.equal(parent.status, 'pending-review');
  assert.equal(parent.appDigest, manifest.appDigest);
  assert.equal(parent.mode, 'record');
  for (const cue of opening) {
    const matches = parent.shots.filter((s) => s.id === cue.id);
    assert.equal(matches.length, 1);
    const [shot] = matches;
    assert.equal(shot.status, 'passed');
    assert.equal(shot.file, 'clips/' + cue.id + '.mp4');
    assert.deepEqual(shot.captions, { zh: cue.zh, en: cue.en });
    const copy = path.join(runDir, shot.file);
    await copyFile(path.join(source, shot.file), copy);
    assert.equal(await fileDigest(copy), shot.video.sha256);
    manifest.shots.push({ ...shot, parentRun: parent.runId });
  }
}

export async function runChannel(source, mode) {
  assert(['verify', 'record'].includes(mode));
  const input = demoWorkspace();
  const parent = await read(path.join(source, 'manifest.json'));
  assert.equal(parent.scene, 'E12');
  assert.equal(parent.runId, path.basename(source));
  assert.equal(parent.generation, 'settled');
  assert.equal(parent.ai, 'live');
  assert(parent.receipts.E12.complete);
  assert.equal(parent.after, parent.reopened);
  const signal = AbortSignal.timeout(300000);
  const { manifest, runDir, save } = await createRun(
    { id: 'payment-channel' },
    mode,
  );
  console.log(runDir);
  const project = path.join(source, 'evidence/project');
  try {
    if (mode === 'record') manifest.tools = await checkEncoder(signal);
    await withDesktop(
      signal,
      async ({ dashboard, temp, appDigest, appVersion }) => {
        const workspace = path.join(temp, 'subscription');
        await cp(project, workspace, { recursive: true });
        for (const file of [
          'AGENTS.md',
          '.github/workflows',
          '.evidence/INDEX.md',
        ])
          await cp(path.join(input, file), path.join(workspace, file), {
            recursive: true,
          });
        const page = await openEditor(dashboard, workspace).catch(
          async (error) => {
            const editor = dashboard
              .context()
              .pages()
              .find((p) => p !== dashboard);
            if (editor)
              await editor
                .screenshot({
                  path: path.join(runDir, 'diagnostics/launch.png'),
                  timeout: 5000,
                })
                .catch(() => undefined);
            throw error;
          },
        );
        const d = director({ manifest, runDir, page, temp, workspace, signal });
        await delivery(page);
        const plan = channel(
          await facts(model(input)),
          await facts(model(workspace)),
        );
        assert.equal(parent.before, await treeDigest(model(input)));
        Object.assign(manifest, {
          appDigest,
          appVersion,
          ...(await snapshotDigests(workspace)),
          source: {
            task: mode === 'record' ? 'R3' : 'G2',
            snapshot: 'S1',
            evidence: ['E05', 'E09', 'E10', 'E12'],
            parentRun: parent.runId,
            parentDigest: parent.before,
            parentStatus: parent.status,
            journeys: plan.journeys.map((j) => j.id),
            target: ['本地推演', '仅清单'],
          },
        });
        assert.equal(manifest.modelDigest, parent.after);
        if (mode === 'record') {
          await importOpening(d, parent, source);
          manifest.ai = 'live';
          manifest.generation = 'settled';
          manifest.model = parent.model;
        }
        await save();
        try {
          await tour(d, plan);
          assert.equal(await treeDigest(model(workspace)), parent.after);
          await checkpoint(d, plan);
          assert.equal(await treeDigest(model(project)), parent.after);
        } catch (error) {
          if (!signal.aborted)
            await page
              .screenshot({ path: path.join(runDir, 'diagnostics/failed.png') })
              .catch(() => undefined);
          throw error;
        }
      },
    );
    manifest.status = 'passed';
  } catch (error) {
    manifest.status = 'failed';
    manifest.failure = summary(error);
    throw error;
  } finally {
    manifest.finishedAt = new Date().toISOString();
    await save();
  }
}
if (import.meta.main) await runChannel(process.argv[2], process.argv[3]);
