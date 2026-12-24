import assert from 'node:assert/strict';
import {
  cuesFor,
  expand,
  fields,
  openFlow,
  sheet,
  sourceFor,
} from '../../actions/enterprise.mjs';

const flow = 'production-management.cost-to-payroll';
const ids = ['c1', 'c2', 'c3'];
const cues = cuesFor(...ids);

export default {
  id: 'enterprise-production',
  demo: 'enterprise-production',
  cues,
  async run(d) {
    sourceFor(d, flow, ids, '桌面实录');
    await openFlow(d, flow, '原料入库、生产成本与工资应付');

    await d.take(cues[0], () =>
      d.check('整批领用材料 60 万、库存余量 0', async () => {
        const issue = await sheet(d, 'production#issue');
        await expand(issue);
        const materials = await fields(issue, {
          发生时间: '2026年6月9日 09:00 UTC+08:00',
          库存批次编号: 'materials-2026-06',
          领料批数: 1,
          '领料成本（分）': 60000000,
          本批实收入库批数: 1,
          '领料后原料余量（批）': 0,
        });
        await d.click(
          issue.getByRole('button', {
            name: '本批实收入库批数 1',
            exact: true,
          }),
        );
        const source = await issue
          .getByText('本批实收入库批数 · 来源：引自《原料验收入库确认》', {
            exact: true,
          })
          .innerText();
        await d.mark(
          issue.getByRole('button', {
            name: '领料后原料余量（批） 0',
            exact: true,
          }),
          '领料后原料余量 0 批',
        );
        return { materials, source };
      }),
    );

    await d.take(cues[1], () =>
      d.check('工资核定 20 万、回看同一笔工时', async () => {
        const assessed = await sheet(d, 'production#assess');
        const wage = await fields(assessed, {
          发生时间: '2026年6月15日 09:00 UTC+08:00',
          '核定直接工资（分）': 20000000,
        });
        const source = await d.story
          .locator('[data-story-step-key="production#assess"]')
          .getByRole('article', { name: '本幕叙事' })
          .getByText('管理层凭《工时确认》核定直接工资。', { exact: true })
          .innerText();
        await d.hold(2300);
        const timesheet = await sheet(d, 'production#hours');
        const hours = await fields(timesheet, {
          发生时间: '2026年6月14日 16:00 UTC+08:00',
          确认工时: 40,
        });
        return { wage, source, hours };
      }),
    );

    await d.take(cues[2], () =>
      d.check('完工成本 80 万，只汇总一次领料成本和核定工资', async () => {
        const completion = await sheet(d, 'production#finish');
        const cost = await fields(completion, {
          发生时间: '2026年6月16日 10:00 UTC+08:00',
          完工入库批数: 1,
          '完工成本（分）': 80000000,
        });
        const step = d.story.locator(
          '[data-story-step-key="production#finish"]',
        );
        const source = await step
          .getByRole('article', { name: '本幕叙事' })
          .getByText(
            '生产部门凭《整批领料确认》和《直接工资核定》确认完工入库。',
            { exact: true },
          )
          .innerText();
        const amount = completion.getByRole('button', {
          name: '完工成本（分） 80000000',
          exact: true,
        });
        await d.click(amount);
        await d.click(
          step.getByRole('button', { name: '追溯字段', exact: true }),
        );
        const contract = step.getByRole('region', { name: '工程契约 X 光' });
        const formula = contract.getByRole('textbox', {
          name: '完工成本（分）的计算公式',
          exact: true,
        });
        await formula.scrollIntoViewIfNeeded();
        const calculation = (await formula.innerText()).trim();
        assert.equal(
          calculation,
          'issue.material_fen + wage.wage_fen',
          '完工成本汇总',
        );
        await d.hold(2000);
        await d.click(
          contract.getByRole('button', {
            name: '在业务凭证查看 production_cost_fen',
            exact: true,
          }),
        );
        await d.mark(amount, '整批完工成本 80 万元');
        return { cost, source, calculation };
      }),
    );

    await d.check('人工应付沿用同一笔直接工资核定', async () => {
      const payable = await sheet(d, 'payroll-agreement.accrue#payable');
      await expand(payable);
      const obligation = await fields(payable, {
        截止时间: '2026年7月8日 02:00 UTC',
        '核定工资应付（分）': 20000000,
      });
      await d.click(
        payable.getByRole('button', {
          name: '核定工资应付（分） 20000000',
          exact: true,
        }),
      );
      const source = await payable
        .getByText('核定工资应付（分） · 来源：引自《直接工资核定》', {
          exact: true,
        })
        .innerText();
      return { obligation, source };
    });
  },
};
