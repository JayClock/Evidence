import assert from 'node:assert/strict';
import {
  cuesFor,
  openFlow,
  sheet,
  sourceFor,
  withCasePage,
} from '../../actions/enterprise.mjs';

const id = 'enterprise-delivery';
const flow = 'equipment-sales.accepted-delivery';
const acceptanceStep = 'equipment-sales.accepted-delivery#accept';
const acceptanceTitle = '客户合格验收确认';
const operation = 'confirmEquipmentSalesAcceptance';
const path =
  '/equipment-sales-termses/{contractId}/equipment-sales-acceptance-request/confirmation';
const amounts = {
  revenue_fen: 100000000,
  cost_fen: 80000000,
  profit_fen: 20000000,
};
const cases = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6'];
const cues = cuesFor(...cases);
const [e1, e2, e3, e4, e5, e6] = cues;
const exact = (name) => ({ name, exact: true });
const readJSON = async (locator) => JSON.parse(await locator.innerText());

function amountValues(valueOf) {
  const observed = Object.fromEntries(
    Object.keys(amounts).map((key) => [key, valueOf(key)]),
  );
  assert.deepEqual(observed, amounts);
  assert.equal(observed.revenue_fen - observed.cost_fen, observed.profit_fen);
  return observed;
}

async function sources(engineering) {
  const references = {
    contract_price_fen: 100000000,
    finished_cost_fen: 80000000,
  };
  for (const [field, value] of Object.entries(references)) {
    const row = engineering.getByRole('row', {
      name: new RegExp(`\\b${field}\\b`),
    });
    await row.getByRole('cell', exact('前序引用')).waitFor();
    await row.getByRole('cell', exact(String(value))).waitFor();
  }
  await engineering
    .getByRole('row', { name: /\bprofit_fen\b/ })
    .getByRole('cell', exact('规则计算'))
    .waitFor();
  return references;
}

async function openApi(d, source) {
  const summary = source.getByText('OpenAPI 3.1 · POST', { exact: true });
  const json = summary.locator('xpath=ancestor::details[1]').locator('pre');
  await d.click(summary);
  await json.waitFor();
  const contract = await readJSON(json);
  assert.equal(contract.operationId, operation);
  const input = contract.requestBody.content['application/json'].schema;
  assert.equal(input.additionalProperties, false);
  assert.deepEqual(Object.keys(input.properties), ['accepted']);
  assert.deepEqual(input.required, ['accepted']);
  const output =
    contract.responses[201].content['application/hal+json'].schema.$ref;
  assert.equal(output, '#/components/schemas/equipment-sales-acceptance');
  assert.equal(
    contract.responses[422].content['application/problem+json'].schema.$ref,
    '#/components/schemas/ProblemDetails',
  );
  await d.mark(summary, 'OpenAPI 请求约束与响应契约');
  await d.hold(3000);
  await d.click(summary);
  const definition = (kind, value) =>
    source
      .getByRole('definition')
      .filter({ hasText: new RegExp(`^${kind}\\s*${value}$`) });
  await definition('请求传入', 'true').scrollIntoViewIfNeeded();
  await d.mark(definition('请求传入', 'true'), '只提交客户验收事实');
  await d.mark(definition('规则计算', '20000000'), '利润只由服务端计算');
  return {
    operation,
    input: ['accepted'],
    additionalProperties: false,
    output,
  };
}

async function plannedAcceptance(d, delivery, source) {
  await d.click(source.getByRole('button', exact('查看 Bruno 验收步骤')));
  const list = delivery.getByRole('list', exact('验收用例'));
  const selected = list.getByRole('button', {
    name: /正向 · .*验收《客户合格验收确认》.*预期 HTTP 201 · 本次联调 未运行/,
    pressed: true,
  });
  const row = selected.locator('xpath=ancestor::li[1]');
  await d.click(row.getByRole('button', exact('查看详情')));
  await row
    .getByRole('region', exact('本次联调'))
    .getByText('未运行', { exact: true })
    .waitFor();
  const json = row.getByLabel('编译验收请求', { exact: true });
  const {
    ref,
    method,
    path: plannedPath,
    status,
    assertions,
  } = await readJSON(json);
  assert.equal(ref, acceptanceStep);
  assert.equal(method, 'POST');
  assert.equal(plannedPath, path);
  assert.equal(status, 201);
  const observed = amountValues((key) => assertions[`$.${key}`]);
  await d.mark(
    row.getByRole('region', exact('预期结果')),
    'Bruno 预期 HTTP 201 · 未运行',
  );
  await json.scrollIntoViewIfNeeded();
  await d.mark(json, '验收计划中的收入、成本和利润断言（分）');
  return { expectedStatus: status, ...observed };
}

async function realRejection(d, page) {
  await d.click(page.getByRole('button', exact('运行利润覆盖测试')));
  const run = page.getByRole('region', exact('本次执行'));
  await run
    .getByText(`POST ${path}`, { exact: true })
    .waitFor({ timeout: 8000 });
  const request = run.getByRole('region', exact('提交请求'));
  const rejection = run.getByRole('region', exact('拒绝响应'));
  const confirmation = run.getByRole('region', exact('原请求对照'));
  const submitted = await readJSON(request.locator('pre'));
  assert.deepEqual(submitted, { accepted: true, profit_fen: 50000000 });
  const observed = await readJSON(rejection.locator('pre'));
  assert.deepEqual(observed, {
    status: 422,
    code: 'input.forbiddenField',
    pointer: '/profit_fen',
  });
  await rejection.getByRole('heading', exact('拒绝响应 · HTTP 422')).waitFor();
  const accepted = await readJSON(confirmation.locator('pre'));
  assert.equal(accepted.status, 201);
  amountValues((key) => accepted[key]);
  const count = async (key) =>
    Number(
      await run
        .getByText(key, { exact: true })
        .locator('..')
        .locator('dd')
        .innerText(),
    );
  const prerequisites = await count('已执行的发布前置步骤');
  const calls = await count('HTTP 请求数');
  assert(Number.isSafeInteger(prerequisites) && prerequisites > 0);
  assert.equal(calls, prerequisites + 2);
  const meta = (name) =>
    page.locator(`meta[name="evidence-${name}"]`).getAttribute('content');
  const [caseCommit, planDigest, openApiDigest, modelDigest] =
    await Promise.all(
      ['case-commit', 'plan-digest', 'openapi-digest', 'model-digest'].map(
        meta,
      ),
    );
  assert.match(caseCommit, /^[a-f0-9]{40}$/);
  for (const digest of [planDigest, openApiDigest, modelDigest])
    assert.match(digest, /^sha256:[a-f0-9]{64}$/);
  assert.equal(caseCommit, d.manifest.caseCommit);
  assert.equal(planDigest, `sha256:${d.manifest.planDigest}`);
  assert.equal(openApiDigest, `sha256:${d.manifest.openApiDigest}`);
  assert.equal(modelDigest, `sha256:${d.manifest.publishedModelDigest}`);
  await d.mark(request, '实测提交 profit_fen: 50000000');
  await d.mark(rejection, '实测 HTTP 422 · /profit_fen');
  d.manifest.source.http = {
    kind: 'real-loopback-http',
    cue: e5.id,
    caseCommit,
    calls,
    planDigest: d.manifest.planDigest,
    openApiDigest: d.manifest.openApiDigest,
    publishedModelDigest: d.manifest.publishedModelDigest,
    modelDigest: d.manifest.modelDigest,
  };
  return { ...observed, attemptedFen: submitted.profit_fen };
}

async function plannedRejection(d, delivery) {
  await d.click(
    delivery
      .getByRole('radiogroup', exact('验收用例类型'))
      .getByRole('radio', { name: /^反例 · / }),
  );
  const list = delivery.getByRole('list', exact('验收用例'));
  const selected = list.getByRole('button', {
    name: /提交只读字段「revenue_fen」.*预期 HTTP 422 · 本次联调 未运行/,
  });
  await d.click(selected);
  const row = selected.locator('xpath=ancestor::li[1]');
  await d.click(row.getByRole('button', exact('查看详情')));
  await row
    .getByRole('region', exact('本次联调'))
    .getByText('未运行', { exact: true })
    .waitFor();
  const request = await readJSON(row.getByLabel('请求体', { exact: true }));
  assert(Object.hasOwn(request, 'revenue_fen'));
  assert(!Object.hasOwn(request, 'profit_fen'));
  const json = row.getByLabel('拒绝响应断言', { exact: true });
  const expected = await readJSON(json);
  assert.equal(expected['$.status'], 422);
  assert.equal(expected['$.code'], 'input.forbiddenField');
  assert.equal(expected['$.errors[0].pointer'], '/revenue_fen');
  await d.mark(
    row.getByRole('region', exact('预期结果')),
    'Bruno 自动派生计划 · 未运行',
  );
  await json.scrollIntoViewIfNeeded();
  await d.mark(json, '生成的 422 断言指向 /revenue_fen，不是利润实测');
  return {
    expectedStatus: 422,
    rule: expected['$.code'],
    pointer: expected['$.errors[0].pointer'],
  };
}

export default {
  id,
  demo: id,
  cues,
  async run(d) {
    sourceFor(d, flow, cases, '桌面实录');
    await openFlow(d, flow, '整批设备交付与客户验收');
    await sheet(d, acceptanceStep);
    const delivery = d.page.getByRole('dialog', exact('交付中心'));
    const storyApi = delivery.getByRole('region', exact('故事与接口'));
    const source = storyApi.getByRole('region', exact('契约来源'));
    const boundary = storyApi.getByRole('region', exact('契约边界审核'));
    await d.take(e1, async () => {
      await d.click(d.story.getByRole('button', exact('查看契约')));
      const engineering = d.story.getByRole('region', exact('工程契约 X 光'));
      await d.check('验收字段的前序引用', () => sources(engineering));
      await d.click(engineering.getByRole('button', exact('OpenAPI 契约')));
      const title = source.getByRole('heading', exact(acceptanceTitle));
      await title.waitFor();
      await source.getByText(`POST ${path}`, { exact: true }).waitFor();
      await d.mark(title, '交付中心 · 客户合格验收确认');
    });
    // Loading the full operation context can outlast a clip. Wait for the
    // actual task before starting the evidence close-up.
    await d.click(boundary.getByText('实现上下文', { exact: true }));
    await d.click(boundary.getByRole('radio', exact('后端')));
    const task = boundary.getByText('服务端 · Implement 登记客户合格验收确认', {
      exact: true,
    });
    await task.waitFor({ timeout: 120000 });
    await task.scrollIntoViewIfNeeded();
    await d.take(e2, async () => {
      await d.check('能力实现上下文与研发任务', async () => {
        const refs = boundary.getByText(
          /^前置条件 · .*#sign.*production#finish/,
        );
        await refs.waitFor();
        await d.mark(task, '服务端研发任务 · 登记客户合格验收确认');
        await d.mark(refs, '验收合同价和本批完工成本的前置凭证');
        await d.hold(4000);
        const forbidden = boundary.getByText(
          '禁填 · profit_fen · 服务端 · derived',
          { exact: true },
        );
        await forbidden.scrollIntoViewIfNeeded();
        await d.mark(forbidden, '禁止手填利润');
        return {
          operation,
          prerequisites: [
            'equipment-sales.accepted-delivery#sign',
            'production#finish',
          ],
        };
      });
    });
    await d.take(e3, () =>
      d.check('OpenAPI 请求约束与只读结果', () => openApi(d, source)),
    );
    await d.take(e4, () =>
      d.check('Bruno 正向计划 · 收入、成本、利润', () =>
        plannedAcceptance(d, delivery, source),
      ),
    );
    await withCasePage(d, 'http', async (page) => {
      await page.getByRole('heading', exact('本机参考服务实测')).waitFor();
      await d.take(e5, () =>
        d.check('本机参考服务实测 · 禁止写入利润', () =>
          realRejection(d, page),
        ),
      );
    });
    await d.take(e6, () =>
      d.check('Bruno 自动派生计划 · 禁止写入收入 · 未运行', () =>
        plannedRejection(d, delivery),
      ),
    );
  },
};
