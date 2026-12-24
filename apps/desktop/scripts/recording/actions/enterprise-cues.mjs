const captions = {
  o1: [10, '股东向远山制造出资。', 'The shareholder invests in Yuanshan.'],
  o2: [10, '同一家企业也是借款人。', 'The same company must repay the bank.'],
  o3: [
    10,
    '供应商看账期，员工看发薪日。',
    'Supplier bills and wages have their own due dates.',
  ],
  o4: [
    10,
    '车间负责生产，企业负责交货。',
    'The workshop builds. Yuanshan delivers.',
  ],
  f1: [10, '出资30万元，借款50万元。', '¥300k in equity plus a ¥500k loan.'],
  f2: [
    10,
    '买设备付了60万元，还剩20万元。',
    'Equipment cost ¥600k. Cash left: ¥200k.',
  ],
  p1: [12, '原料60万元，账期30天。', '¥600k of materials on 30-day credit.'],
  p2: [
    13,
    '入库产生应付，现金未变。',
    'The bill is due July 8. Cash stays at ¥200k.',
  ],
  c1: [8, '整批领用，材料成本60万元。', 'The batch used ¥600k of materials.'],
  c2: [
    7,
    '工资尚未支付，人工已经发生。',
    '¥200k in labour earned but not yet paid.',
  ],
  c3: [
    10,
    '材料60万元，人工20万元。',
    '¥600k materials + ¥200k labour = ¥800k.',
  ],
  s1: [
    10,
    '签约定价，交货后还要验收。',
    'Signing sets the price. Delivery still needs acceptance.',
  ],
  s2: [
    10,
    '收入100万元 − 成本80万元 = 利润20万元。',
    '¥1m revenue − ¥800k cost = ¥200k profit.',
  ],
  s3: [
    10,
    '现金20万元，来自买设备后的余额。',
    'The ¥200k cash predates the sale.',
  ],
  a1: [10, '到账40万元，仍欠60万元。', '¥400k received. ¥600k still owed.'],
  a2: [
    10,
    '验收时记收入，也记应收。',
    'At acceptance, record revenue and a receivable.',
  ],
  a3: [
    10,
    '成本结转80万元，利润20万元。',
    '¥800k moves out of inventory. Profit: ¥200k.',
  ],
  a4: [
    10,
    '回款抵应收，不重复计收入。',
    'Payment reduces the receivable. No new revenue.',
  ],
  a5: [
    10,
    '资产180万元，负债130万元，权益50万元。',
    'Assets ¥1.8m = liabilities ¥1.3m + equity ¥500k.',
  ],
  a6: [
    10,
    '经营＋40、投资−60、筹资＋80万元。',
    'Operations +¥400k, investing −¥600k, financing +¥800k.',
  ],
  w5: [10, '临时借20万元，付清两项。', 'A ¥200k bridge loan covers the gap.'],
  w6: [
    10,
    '补收60万元，还临时本金20万元。',
    'Collect ¥600k, repay ¥200k. The original loan remains.',
  ],
  e1: [10, '利润能让人随便填吗？', 'Can someone type in a different profit?'],
  e2: [
    10,
    '验收单定收入，完工单定成本。',
    'Trace revenue to acceptance and cost to production.',
  ],
  e3: [
    10,
    '提交验收事实，不能指定利润。',
    'Send acceptance facts, not a profit figure.',
  ],
  e4: [
    10,
    '预期利润：20000000分，即20万元。',
    'Expected profit: 20,000,000 fen, or ¥200k.',
  ],
  e5: [
    10,
    '强填50万元，实际拒绝：HTTP 422。',
    'The ¥500k override returned HTTP 422.',
  ],
  e6: [10, '验收要求不等于实测结果。', 'A test plan is not a test result.'],
  t2: [
    10,
    '有利润，不代表现在能分红。',
    'Profit alone does not authorise a dividend.',
  ],
};
export function cuesFor(...ids) {
  return ids.map((id) => {
    const [seconds, zh, en] = captions[id];
    return { id, seconds, zh, en };
  });
}
