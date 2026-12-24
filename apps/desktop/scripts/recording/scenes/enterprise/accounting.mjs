import assert from 'node:assert/strict';
import {
  cuesFor,
  fields,
  openFlow,
  sheet,
  sourceFor,
  withCasePage,
} from '../../actions/enterprise.mjs';

const id = 'enterprise-accounting';
const flow = 'financial-accounting';
const cues = cuesFor('a1', 'a2', 'a3', 'a4', 'a5', 'a6');
const [a1, a2, a3, a4, a5, a6] = cues;
const signing = 'financial-accounting.handoff#review';
const acceptance = '客户合格验收确认';
const receipt = '客户回款到账确认';
const bankReference = 'SIM-PARTIAL-001';
const cutoff = '2026年7月8日 10:00';
const exact = { exact: true };
const link = (scope, name) => scope.getByRole('link', { name, ...exact });
const table = (scope, name) => scope.getByRole('table', { name, ...exact });
const row = (scope, name) =>
  scope.getByRole('row').filter({
    has: scope.page().getByRole('rowheader', { name, ...exact }),
  });
const valueCell = (record) => record.getByRole('cell').first();

const desktopError = (d) =>
  d.page.getByText(/实时模型同步失败|CLI 连接中断|示例就绪分析失败/).first();

async function requireConnected(d) {
  const error = desktopError(d);
  if (await error.isVisible()) assert.fail(await error.innerText());
}

async function desktop(d) {
  await openFlow(d, flow, '财务核算全程');
  const signingStep = d.story.locator(`[data-story-step-key="${signing}"]`);
  await d.check('财务核算全程 · 第 113 步已编译', async () => {
    const ready = d.story.getByRole('status').filter({
      hasText: /(?:已编译|示例就绪)\s*113\/113\s*步/,
    });
    await ready.or(desktopError(d)).first().waitFor({ timeout: 60000 });
    await requireConnected(d);
    // The summary is roll-up evidence; the step's own status must also be compiled.
    const compiled = signingStep.locator('[title="已就绪"]');
    await compiled.waitFor();
    return {
      status: await ready.innerText(),
      step: signing,
      compiled: await compiled.getAttribute('title'),
    };
  });

  await d.story
    .locator('[data-story-step-key="payment#credit"]')
    .scrollIntoViewIfNeeded();
  await d.take(a1, async () => {
    await d.check('部分到账回单及到期核定', async () => {
      const credit = await sheet(d, 'payment#credit');
      await credit.getByText('已确认到账', exact).waitFor();
      const received = await fields(credit, {
        银行流水号: bankReference,
        发生时间: '2026年7月1日 09:00 UTC+08:00',
        '实收款（分）': 40000000,
      });
      await d.mark(
        credit.getByRole('button', { name: /^实收款（分） / }),
        receipt,
      );
      await d.hold(1400);
      const review = await sheet(d, 'payment#review');
      await review.getByText('已核对', exact).waitFor();
      const outstanding = await fields(review, {
        发生时间: `${cutoff} UTC+08:00`,
        '截止实收（分）': 40000000,
        '未收应收（分）': 60000000,
      });
      await d.mark(
        review.getByRole('button', { name: /^未收应收（分） / }),
        '到期未收应收',
      );
      await d.hold(1200);
      return { received, outstanding };
    });
    await d.check('财务负责人签发 · 五项派生金额', async () => {
      await requireConnected(d);
      const result = await sheet(d, signing);
      const signed = result.getByText('已签发', exact);
      await signed.waitFor();
      const values = await fields(result, {
        发生时间: '2026年7月8日 10:05 UTC+08:00',
        '已验收收入（分）': 100000000,
        '已结转成本（分）': 80000000,
        '银行实收（分）': 40000000,
        '未收金额（分）': 60000000,
        '利润（分）': 20000000,
      });
      await requireConnected(d);
      await d.mark(
        result.getByRole('button', { name: /^利润（分） / }),
        '签发核对利润',
      );
      await d.hold(1700);
      return { state: await signed.innerText(), values };
    });
  });
}

// Follow only the page's own fragment links, and confirm the browser selected the real target.
async function follow(d, target, expectedHash) {
  const hash = await target.getAttribute('href');
  assert.match(hash ?? '', /^#(?:s\d+|v\d+(?:-\d+)?|top)$/u);
  if (expectedHash) assert.equal(hash, expectedHash);
  const destination = new URL(hash, d.page.url());
  await d.click(target);
  await d.page.waitForURL((url) => url.href === destination.href);
  const selected = d.page.locator(`${hash}:target`);
  await selected.waitFor();
  return selected;
}

async function documentFields(document, id, expected) {
  assert.equal(await document.locator('code').innerText(), id);
  const observed = {};
  for (const [field, value] of Object.entries(expected)) {
    const actual = await document
      .getByText(field, exact)
      .locator('xpath=following-sibling::dd[1]')
      .innerText();
    assert.equal(actual, JSON.stringify(value), `${id}: ${field}`);
    observed[field] = actual;
  }
  return { id, fields: observed };
}

async function amounts(scope, expected) {
  const observed = {};
  for (const [label, value] of Object.entries(expected)) {
    const actual = await valueCell(row(scope, label)).innerText();
    assert.equal(actual, value, label);
    observed[label] = actual;
  }
  return observed;
}

async function show(d, target, label) {
  await target.scrollIntoViewIfNeeded();
  await d.mark(target, label);
}

async function ledger(d, page) {
  const nav = page.getByRole('navigation', { name: '查账入口', ...exact });
  const back = link(page, '回到报表');
  const profit = table(page, '利润表');
  const balance = table(page, '资产负债表');
  const cash = table(page, '现金流量表');
  const acceptanceId = 'equipment-sales.accepted-delivery#accept';
  const voucher8 = table(page, '记 8 · 2026年6月20日 10:00:00');

  await d.check('案例账簿实算 · 远山制造到期日口径', async () => {
    const heading = page.getByRole('heading', {
      name: '部分回款 · 到期日查账',
      level: 1,
      ...exact,
    });
    const book = page.getByText('远山制造 / yuanshan-case · 人民币万元', exact);
    const period = page.getByText(
      `2026年6月1日 00:00:00 至 ${cutoff}:00（北京时间，含截止时点）`,
      exact,
    );
    const provenance = page.getByText(/^案例账簿计算，非 Evidence 自动出表。/);
    for (const target of [heading, book, period, provenance])
      await target.waitFor();
    return {
      book: await book.innerText(),
      period: await period.innerText(),
      provenance: await provenance.innerText(),
    };
  });

  await d.take(a2, () =>
    d.check('客户验收原单 → 记 8 收入与应收', async () => {
      await d.hold(1300);
      const document = await follow(d, link(nav, acceptance));
      const source = await documentFields(document, acceptanceId, {
        accepted: true,
        confirmed_at: '2026-06-20T10:00:00+08:00',
        revenue_fen: 100000000,
      });
      await show(
        d,
        document.getByRole('heading', { name: acceptance, ...exact }),
        '验收原单',
      );
      await d.hold(1300);
      await follow(d, link(document, '记 8'), '#v8');
      assert.equal(await voucher8.getByRole('rowheader').count(), 4);
      const entries = await amounts(voucher8, {
        '1 · 应收账款': '借 100',
        '2 · 主营业务收入': '贷 100',
      });
      await show(d, row(voucher8, '2 · 主营业务收入'), '验收确认收入及应收');
      return { source, entries };
    }),
  );

  await d.take(a3, () =>
    d.check('结转成本与利润表反向查原单', async () => {
      const entries = await amounts(voucher8, {
        '3 · 主营业务成本': '借 80',
        '4 · 库存商品': '贷 80',
      });
      const sources = page.locator('#v8').getByText(/^原单及依据：/);
      for (const title of [acceptance, '整批设备交付确认', '完工入库确认']) {
        await link(sources, title).waitFor();
      }
      await show(d, row(voucher8, '3 · 主营业务成本'), '记 8 · 成本结转');
      await d.hold(1600);

      await follow(d, back, '#top');
      const results = await amounts(profit, {
        主营业务收入: '100',
        主营业务成本: '80',
        净利润: '20',
      });
      assert.equal(
        Number(results.主营业务收入) - Number(results.主营业务成本),
        Number(results.净利润),
      );
      const net = row(profit, '净利润');
      await show(d, net, '利润表 · 净利润');
      await d.hold(1350);
      const journalLine = await follow(d, link(net, '记 8 / 3 · -80'), '#v8-3');
      await d.hold(950);
      const document = await follow(d, link(journalLine, acceptance));
      const source = await documentFields(document, acceptanceId, {
        cost_fen: 80000000,
        profit_fen: 20000000,
      });
      return { entries, results, source };
    }),
  );

  await d.take(a4, () =>
    d.check('回款原单 → 记 9 仅冲减应收', async () => {
      await follow(d, back, '#top');
      const document = await follow(d, link(nav, receipt));
      const source = await documentFields(document, 'partial-payment#credit', {
        bank_reference: bankReference,
        paid_fen: 40000000,
        confirmed_at: '2026-07-01T09:00:00+08:00',
      });
      await show(
        d,
        document.getByRole('heading', { name: receipt, ...exact }),
        '部分回款原单',
      );
      await d.hold(1300);
      const voucher = await follow(d, link(document, '记 9'), '#v9');
      const journal = table(voucher, '记 9 · 2026年7月1日 09:00:00');
      assert.equal(await journal.getByRole('rowheader').count(), 2);
      const entries = await amounts(journal, {
        '1 · 银行存款': '借 40',
        '2 · 应收账款': '贷 40',
      });
      await show(d, row(journal, '2 · 应收账款'), '部分到账冲减应收');
      return { source, entries };
    }),
  );

  await d.take(a5, () =>
    d.check('资产负债表 · 180 = 130 + 50（万元）', async () => {
      await follow(d, back, '#top');
      const results = await amounts(balance, {
        银行存款: '60',
        应收账款: '60',
        固定资产: '60',
        银行借款: '50',
        应付账款: '60',
        应付职工薪酬: '20',
        资产合计: '180',
        负债合计: '130',
        所有者权益合计: '50',
        负债及所有者权益合计: '180',
      });
      assert.equal(
        Number(results.资产合计),
        Number(results.负债合计) + Number(results.所有者权益合计),
      );
      await show(d, row(balance, '银行存款'), '资产负债表 · 付款前存款');
      await d.hold(2000);
      await show(
        d,
        row(balance, '负债及所有者权益合计'),
        '资产、负债及所有者权益合计',
      );
      return results;
    }),
  );

  await d.take(a6, () =>
    d.check('现金流量表 · 0 + 40 − 60 + 80 = 60（万元）', async () => {
      const results = await amounts(cash, {
        销售商品收到的现金: '40',
        购建固定资产支付的现金: '-60',
        吸收投资收到的现金: '30',
        取得借款收到的现金: '50',
        购买商品支付的现金: '0',
        支付给职工的现金: '0',
        期初现金: '0',
        经营活动现金净额: '40',
        投资活动现金净额: '-60',
        筹资活动现金净额: '80',
        期末现金: '60',
      });
      assert.equal(
        Number(results.期初现金) +
          Number(results.经营活动现金净额) +
          Number(results.投资活动现金净额) +
          Number(results.筹资活动现金净额),
        Number(results.期末现金),
      );
      const traces = [
        ['销售商品收到的现金', '记 9 / 1 · 40', '#v9-1', receipt],
        ['购建固定资产支付的现金', '记 3 / 2 · -60', '#v3-2', '设备付款凭证'],
        ['吸收投资收到的现金', '记 1 / 1 · 30', '#v1-1', '出资到账确认'],
        ['取得借款收到的现金', '记 2 / 1 · 50', '#v2-1', '放款到账确认'],
      ];
      for (const [label, contribution, hash, original] of traces) {
        assert.equal(
          await link(row(cash, label), contribution).getAttribute('href'),
          hash,
        );
        await link(page.locator(hash), original).waitFor();
      }
      const equipment = row(cash, '购建固定资产支付的现金');
      await show(d, equipment, '现金流量表 · 回款、设备款、出资及放款');
      await d.hold(1400);
      const reportUrl = page.url();
      await follow(d, link(equipment, '记 3 / 2 · -60'), '#v3-2');
      await d.hold(950);
      await page.goBack();
      await page.waitForURL(reportUrl);
      await show(d, row(cash, '期末现金'), '三类现金净额及期末现金');
      return results;
    }),
  );
}

export default {
  id,
  demo: id,
  cues,
  async run(d) {
    sourceFor(
      d,
      flow,
      cues.map(({ id: cueId }) => cueId),
      '桌面实录',
    );
    await desktop(d);
    await withCasePage(d, 'accounting', (page) => ledger(d, page));
  },
};
