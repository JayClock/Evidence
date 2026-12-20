import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { focusStep } from './story.mjs';

async function acceptance(d) {
  const file = path.join(
    d.workspace,
    '.evidence/acceptance/evidence-acceptance.json',
  );
  return JSON.parse(await readFile(file, 'utf8'));
}

// The desk abbreviates references to document names. Check the exact source
// steps separately, without presenting the exported plan as an HTTP result.
export function journeyLinks({ projection, stepDefinitions }, id, expected) {
  const flows = projection.flows.filter((flow) => flow.id === id);
  assert.equal(flows.length, 1, id);
  const steps = flows[0].steps.map((i) => stepDefinitions[i]);
  const links = {};
  for (const [ref, sources] of Object.entries(expected)) {
    const matches = steps.filter((step) => step.ref === ref);
    assert.equal(matches.length, 1, ref);
    const actual = matches[0].dependencies.filter(
      (source) => !source.endsWith('#discover'),
    );
    assert.deepEqual(actual.toSorted(), sources.toSorted(), ref);
    for (const source of sources)
      assert.ok(
        steps
          .slice(0, steps.indexOf(matches[0]))
          .some((step) => step.ref === source),
        source,
      );
    links[ref] = actual;
  }
  return { target: ['仅清单'], id, links };
}

export async function selectJourney(d, id, title, expected) {
  await d.check(title + ' · 验收清单依据', async () =>
    journeyLinks(await acceptance(d), id, expected),
  );
  await d.check(title, async () => {
    const rail = d.page.getByRole('region', {
      name: '端到端旅程',
      exact: true,
    });
    await d.click(rail.getByTitle(title, { exact: true }));
    await rail.getByRole('button', { name: title, pressed: true }).waitFor();
    await d.page.locator('[data-flow-id="' + id + '"]').waitFor();
    await d.story
      .getByRole('heading', { name: title, level: 1, exact: true })
      .waitFor();
    const count = await d.story.locator('[data-story-step]').count();
    assert.ok(count > 0);
    const progress = d.story
      .getByRole('status')
      .filter({ hasText: '示例就绪' });
    await progress.getByText(count + '/' + count, { exact: true }).waitFor();
    const status = await progress.innerText();
    return { id, status };
  });
}

// Inspect the active document, including collapsed calculated and referenced fields.
export async function documentStep(
  d,
  name,
  state,
  fields = {},
  { time, heading, position, pauses = {} } = {},
) {
  let document;
  await d.check(name, async () => {
    const scope = time
      ? d.story.locator('[data-story-step]').filter({ hasText: time })
      : d.story;
    await focusStep({ story: scope }, name);
    const card = d.story.locator('[aria-current="step"]').filter({
      has: d.page.getByRole('button', { name, exact: true, expanded: true }),
    });
    const sheet = card.getByRole('article', { name: '业务单据' });
    const title = sheet.getByRole('heading', { level: 4 });
    document = (await title.textContent()).replace(/^凭证示例/, '');
    assert.ok(document.startsWith(name.slice(name.indexOf('《'))), document);
    if (heading) assert.ok(document.includes(heading), document);
    if (position) {
      const [current, total] = position.split('/');
      await d.story
        .getByRole('group', { name: '故事演练' })
        .getByText(current.padStart(2, '0') + ' / ' + total.padStart(2, '0'), {
          exact: true,
        })
        .waitFor();
    }
    await sheet.getByText(state, { exact: true }).waitFor();
    const expand = sheet.getByRole('button', { name: '展开核对', exact: true });
    if (await expand.isVisible()) await d.click(expand);
    const observed = {};
    for (const [label, expected] of Object.entries(fields)) {
      const field = sheet.getByRole('button', {
        name: label + ' ' + expected,
        exact: true,
      });
      await field.scrollIntoViewIfNeeded();
      observed[label] = await field
        .getByText(expected, { exact: true })
        .innerText();
      assert.equal(observed[label], expected);
      if (pauses[label]) {
        if (d.manifest.mode !== 'verify') await field.hover({ steps: 16 });
        await d.hold(pauses[label]);
      }
    }
    const warnings = await card
      .getByRole('list', { name: '本步交付诊断' })
      .getByRole('listitem')
      .allInnerTexts();
    if (!Object.keys(pauses).length)
      await d.hold(Object.keys(fields).length ? 2000 : 800);
    return { document, state, position, fields: observed, warnings };
  });
  return document;
}

// Only an exported negative case. No request to the subscription backend.
export function prepaidDeadline({ projection, stepDefinitions }) {
  const matches = projection.flows.filter(
    ({ derivation }) =>
      derivation?.sourceStepRef === 'subscribe-core#paid-1' &&
      derivation.rule === 'state.deadline_expired',
  );
  assert.equal(
    matches.length,
    1,
    'Expected a single exported late confirmation case',
  );
  const [{ id, derivation, steps }] = matches;
  assert.equal(derivation.sourceFlowId, 'journey-subscribe-prepaid');
  const reject = stepDefinitions[steps.at(-1)];
  assert.equal(reject.ref, id + '#reject');
  assert.equal(reject.status, 409);
  assert.equal(reject.assertions['$.code'], 'state.conflict');
  assert.equal(reject.assertions['$.status'], 409);
  assert.ok(
    reject.dependencies.includes(
      'subscribe-core/@payment-proof-slot/prepaid-deduct#deducted-1',
    ),
  );
  return {
    target: ['仅清单'],
    id,
    ...derivation,
    expectedStatus: reject.status,
    expectedCode: reject.assertions['$.code'],
  };
}

export async function checkDeadlineExport(d) {
  await d.check('预付账户超时用例归属（未执行 HTTP）', async () =>
    prepaidDeadline(await acceptance(d)),
  );
}
