import { focusStep, selectStory } from '../actions/story.mjs';
import { checkHandoffs } from '../actions/handoffs.mjs';
import { freightCheck } from '../runtime/acceptance.mjs';

export default {
  id: 'freight',
  example: 'freight-dispatch',
  async run(d) {
    const baseline = 'on-time-settlement';
    const late = 'late-settlement';
    const journey = 'journey-late-delivery-settlement';
    d.manifest.source = {
      task: 'R2',
      evidence: ['E11'],
      snapshot: 'F0',
      flows: [baseline, late, journey],
      target: ['本地推演', '混合'],
      scope:
        '只验证货主签收后的按期与延迟结算，未覆盖拒收。运单和撮合使用上游替身。撮合服务商回传回执与运费支付方签发结算单使用直接入口，未验证角色从上游链接自主发现入口。',
      exclusions: ['承运方出具平台撮合回执', '结算开票方发起结算', '货主拒收'],
    };
    await checkHandoffs(d);
    for (const [flow, title, payable, penalty] of [
      [baseline, '按期送达后的运费结算与开票', 850, 0],
      [late, '延迟送达后的运费结算与开票', 800, 50],
    ]) {
      if (flow === late)
        await d.shot('late-arrival', async () => {
          const search = d.page.getByRole('searchbox', {
            name: '搜索流程或步骤',
          });
          await search.fill('货物延迟送达与签收');
          await selectStory(
            d,
            'late-waybill-fulfillment',
            '货物延迟送达与签收',
          );
          await search.fill('');
          await focusStep(d, '承运方出具《卸货送达回执》');
          await d.story
            .getByRole('article', { name: '本幕叙事' })
            .getByText(/晚26小时.*逾期2天/)
            .scrollIntoViewIfNeeded();
          await d.hold(2000);
          await focusStep(d, '托运方签发《货主签收回执》');
          await d.story
            .getByRole('heading', { name: /《货主签收回执》/ })
            .scrollIntoViewIfNeeded();
          await d.hold(2000);
        });
      await d.shot(flow, async () => {
        await selectStory(d, flow, title);
        await focusStep(d, '运费支付方签发《运费结算单》');
        const receipt = d.story.getByRole('article', { name: '业务单据' });
        await receipt
          .getByRole('heading', {
            name: '《运费结算单》 · ' + flow + '-settle',
          })
          .waitFor();
        await d.click(receipt.getByRole('button', { name: '展开核对' }));
        await d.check('桌面 · ' + title, async () => {
          for (const [field, value] of [
            ['结算应付运费', payable],
            ['实际逾期扣款', penalty],
          ]) {
            await receipt
              .getByRole('button', { name: '查看' + field + '的数值来源' })
              .getByText('¥' + value.toFixed(2), { exact: true })
              .scrollIntoViewIfNeeded();
          }
          return { flow, payable, penalty };
        });
        await d.hold(2000);
      });
      await d.check('CLI · ' + flow, () =>
        freightCheck(d, flow, payable * 100),
      );
    }
    await d.check('CLI · ' + journey, () => freightCheck(d, journey, 80000));
  },
};
