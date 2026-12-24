import {
  cuesFor,
  openFlow,
  sheet,
  sourceFor,
} from '../../actions/enterprise.mjs';
const id = 'enterprise-overview';
const ids = ['o1', 'o2', 'o3', 'o4'];
const cues = cuesFor(...ids);
const flow = 'capital-to-delivery';
const party = (name) => `${name}（参与方）`;
const role = (name) => `${name}（参与方角色）`;

async function show(d, ref, agreement, companyRole, counterRole, counterparty) {
  await d.check(agreement, async () => {
    const card = await sheet(d, ref);
    const map = d.page.getByRole('complementary', { name: '伴随四色图' });
    const node = (name) => map.getByRole('button', { name, exact: true });
    const names = [
      agreement,
      party('远山制造'),
      role(companyRole),
      role(counterRole),
    ];
    if (counterparty) names.push(party(counterparty));
    for (const name of names) await node(name).waitFor();
    await card.scrollIntoViewIfNeeded();
    const company = node(party('远山制造'));
    await d.click(company);
    await d.mark(company, '远山制造');
    await d.mark(node(role(companyRole)), companyRole);
    await d.mark(node(names.at(-1)), counterparty ?? counterRole);
    return { ref, names };
  });
}
export default {
  id,
  demo: id,
  cues,
  async run(d) {
    sourceFor(d, flow, ids, '桌面实录');
    await openFlow(d, flow, '从筹资到整批设备销售验收');
    await d.take(cues[0], () =>
      show(
        d,
        'production/materials/device/equity#sign',
        '股东出资约定',
        '受资方',
        '出资方',
        '股东',
      ),
    );
    await d.take(cues[1], () =>
      show(
        d,
        'production/materials/device/loan#sign',
        '银行借款约定',
        '借款人',
        '贷款人',
        '贷款银行',
      ),
    );
    await d.take(cues[2], async () => {
      await show(
        d,
        'production/materials#sign',
        '原料赊购约定',
        '原料采购方',
        '原料供货方',
        '供应商',
      );
      await d.hold(4500);
      await show(d, 'payroll#sign', '薪酬约定', '用人单位', '员工', '员工');
    });
    await d.take(cues[3], async () => {
      await show(
        d,
        'production#task',
        '内部生产任务约定',
        '管理层',
        '生产部门',
      );
      await d.hold(4500);
      await show(
        d,
        'equipment-sales.accepted-delivery#sign',
        '整批设备销售约定',
        '销售方',
        '购买方',
        '客户',
      );
    });
  },
};
