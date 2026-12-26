import { expect, it } from 'vitest';
import {
  matchBusinessArchetype,
  matchBusinessPatterns,
} from './businessArchetypes.js';
import { archetypes } from './catalog.js';

// v1 keys, keywords and tie order frozen at 713dcb7. No external checkouts.
const baseline = [
  [
    'commodity-rfp',
    'goods-procurement',
    '采购 询价 报价 quotation rfq procurement',
  ],
  [
    'freight-dispatch',
    'freight-transport',
    '货运 派单 司机 freight dispatch carrier',
  ],
  ['insurance-claim', 'insurance-settlement', '保险 理赔 保单 insurance claim'],
  ['sprint-delivery', 'iterative-delivery', '迭代 冲刺 交付 sprint backlog'],
  [
    'video-vip-membership',
    'video-entitlement',
    '视频 会员 权益 video vip membership',
  ],
  [
    'column-subscription',
    'content-subscription',
    '订阅 专栏 内容 column subscription',
  ],
  [
    'performance-agreement',
    'goal-assessment',
    '绩效 考核 目标 performance target',
  ],
  [
    'multi-channel-retail',
    'retail-order',
    '零售 门店 电商 retail store channel',
  ],
  [
    'venue-booking-cancellation',
    'venue-reservation',
    '预约 场地 取消 venue booking cancellation',
  ],
  [
    'saas-usage-billing',
    'metered-billing',
    '用量 计费 账单 saas usage billing',
  ],
  [
    'home-renovation',
    'renovation-project',
    '装修 工程 施工 renovation construction',
  ],
  [
    'lab-testing-commission',
    'laboratory-service',
    '检测 实验室 样本 lab testing sample',
  ],
];

function oldMatches(input: string) {
  const text = input.toLowerCase();
  return baseline
    .map(([, id, terms]) => ({
      id,
      score: terms.split(' ').filter((term) => text.includes(term)).length,
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ id }) => id);
}

it('keeps all historical example keys traceable without deriving IDs from labels', () => {
  expect(
    new Map(
      archetypes.map(({ example, archetypeId }) => [example, archetypeId]),
    ),
  ).toEqual(new Map(baseline.map(([key, id]) => [key, id])));
  expect(oldMatches('FrEiGhT RFQ 理赔 保险 零售')).toEqual([
    'insurance-settlement',
    'goods-procurement',
    'freight-transport',
  ]);
});

const rental = '先询价租设备，按月结算用量，退租检查后退押金';
const direct = '不需要报价，按固定价格直接签约';
// Expected sets are closed: any extra suggestion needs review. The first
// archetype is preferred. A question can come from a candidate or a gap.
type Sample = [brief: string, primary: string[], local: string[], ask?: RegExp];
const samples: Sample[] = [
  ['采购商品询价', ['goods-procurement'], ['request-quote'], /有效期/],
  ['FrEiGhT dispatch 货运', ['freight-transport'], [], /运输责任/],
  [
    '保险理赔需第三方核验',
    ['insurance-settlement'],
    ['third-party-verification'],
    /出具凭证/,
  ],
  [
    'Sprint backlog 逐条登记',
    ['iterative-delivery'],
    ['itemized-delivery'],
    /重复项/,
  ],
  ['视频会员权益', ['video-entitlement'], [], /时点/],
  ['专栏订阅', ['content-subscription'], [], /已开放内容/],
  ['绩效考核', ['goal-assessment'], [], /重复计入/],
  ['retail store', ['retail-order'], [], /发货方/],
  ['场地预约取消后退款', ['venue-reservation'], ['conditional-refund'], /可退/],
  ['SaaS 按月计费用量', ['metered-billing'], ['periodic-billing'], /账期/],
  [
    '装修施工分阶段验收',
    ['renovation-project'],
    ['staged-delivery'],
    /下一阶段/,
  ],
  [
    '实验室委托检测，结果回调',
    ['laboratory-service'],
    ['async-fulfillment'],
    /关联请求/,
  ],
  [
    '设备询价，报价有效期',
    ['goods-procurement'],
    ['request-quote', 'validity-window'],
    /价格/,
  ],
  [
    '托运结算跨合同引用签收回执',
    ['freight-transport'],
    ['cross-contract-reference'],
    /哪份合同/,
  ],
  ['送检', ['laboratory-service'], [], /重采/],
  [
    rental,
    ['goods-procurement', 'metered-billing'],
    ['request-quote', 'periodic-billing', 'conditional-refund'],
    /押金/,
  ],
  [
    'RFQ for equipment, monthly usage billing and deposit refund after inspection',
    ['metered-billing', 'goods-procurement'],
    ['request-quote', 'periodic-billing', 'conditional-refund'],
    /保管/,
  ],
  [direct, [], ['direct-contract'], /条款/],
  ['No quotation required, sign directly', [], ['direct-contract'], /条款/],
  [
    '已有订单按固定价直接签约，原文要求报价，补充说明无需报价',
    [],
    ['direct-contract'],
    /不一致/,
  ],
  ['退租时自行检查，不需要第三方核验', [], []],
  ['更新目标和内容，取消提醒', [], []],
  ['restore a collaboration disclaimer and a sample', [], []],
  ['整理海洋声呐航迹', [], []],
  ['今天晴天', [], []],
  ['   ', [], []],
];

function guidanceRisks(text: string, allowsVerifier = false) {
  const risks: string[] = [];
  if (/48\s*(?:小时|hours?)|四十八小时/i.test(text))
    risks.push('unsupported deadline');
  if (!allowsVerifier && /第三方|third.party/i.test(text))
    risks.push('unsupported verifier');
  if (/货号|\d+\s*元|[¥￥$]\d/.test(text)) risks.push('copied item or price');
  return risks;
}

it('identifies which unsupported terms a proposed candidate would import', () => {
  const unsafe = {
    ...matchBusinessPatterns('设备询价').patterns[0],
    spine: '48 小时内由第三方验收，收取 300 元',
  };
  expect(guidanceRisks(JSON.stringify(unsafe))).toEqual([
    'unsupported deadline',
    'unsupported verifier',
    'copied item or price',
  ]);
});

it.each(samples)('grounds suggestions in %s', (brief, expected, local, ask) => {
  const result = matchBusinessPatterns(brief);
  const { matches, patterns, questions } = result;
  expect(matches.map((item) => item.archetypeId)).toEqual(expected);
  expect(patterns.map((item) => item.patternId).sort()).toEqual(
    [...local].sort(),
  );
  const suggestions = [...matches, ...patterns];
  for (const item of suggestions) {
    expect(item.source).toBe('builtin');
    expect(item.evidence.length).toBeGreaterThan(0);
    for (const phrase of item.evidence) expect(brief).toContain(phrase);
  }
  if (ask)
    expect(
      [
        ...questions,
        ...matches.map((item) => item.assumption),
        ...patterns.flatMap((item) => item.questions),
      ].join('\n'),
    ).toMatch(ask);
  else expect(questions).toEqual([]);
  expect(
    guidanceRisks(
      JSON.stringify([suggestions, questions]),
      local.includes('third-party-verification'),
    ),
  ).toEqual([]);
});

it('does not turn a service quotation into a goods purchase', () => {
  const result = matchBusinessPatterns(
    '官网改版，工作室先给客户报价，分阶段验收。',
  );
  expect(result.matches).toEqual([]);
  expect(result.patterns.map(({ patternId }) => patternId)).toEqual([
    'request-quote',
    'staged-delivery',
  ]);
});

it('keeps related questions separate from evidence and exposes only role candidates', () => {
  const { patterns, questions } = matchBusinessPatterns(rental);
  expect(patterns).toMatchObject([
    {
      patternId: 'conditional-refund',
      evidence: ['退押金'],
      roles: ['退款方', '收款方'],
    },
    {
      patternId: 'periodic-billing',
      evidence: ['按月结算'],
      roles: ['计费方', '付费方'],
    },
    {
      patternId: 'request-quote',
      evidence: ['询价'],
      roles: ['询价方', '报价方'],
    },
  ]);
  expect(questions.join(' ')).toMatch(/有效期/);
  expect(matchBusinessPatterns('无需有效期，设备询价').questions).toEqual([]);
});

it('excludes only spines requiring a denied step', () => {
  const result = matchBusinessPatterns('采购无需报价，零售不需要条件退款');
  expect(result.matches.map((item) => item.archetypeId)).toEqual([
    'retail-order',
  ]);
  expect(result.patterns).toEqual([]);
});

it('asks about conflicting deposit terms without suggesting a refund', () => {
  const result = matchBusinessPatterns('普通客户交押金，会员免押金');
  expect(result.questions).toEqual(['是否需要收取押金，分别适用于哪些情形？']);
  expect(result.patterns).toEqual([]);
  expect(matchBusinessPatterns('no deposit').questions).toEqual([]);
  expect(matchBusinessPatterns('押金不需要了。').questions).toEqual([]);
});

it('deduplicates repeated signals, preserves original case and breaks ties by business ID', () => {
  const first = matchBusinessPatterns('RFQ 货运 保险 迭代');
  const repeated = matchBusinessPatterns(
    'RFQ rfq RFQ 货运 保险 迭代 迭代 迭代',
  );
  expect(first.matches.map((item) => item.archetypeId)).toEqual([
    'freight-transport',
    'goods-procurement',
    'insurance-settlement',
  ]);
  expect(repeated.matches).toEqual(first.matches);
  expect(repeated.patterns).toEqual(first.patterns);
  expect(first.patterns[0].evidence).toEqual(['RFQ']);
  expect(matchBusinessArchetype(first.businessBrief)).toEqual(first.matches);
});

it('does not leak renamed examples or returned roles into later queries', () => {
  const previous = matchBusinessPatterns('设备询价');
  previous.matches[0].title = '新标题';
  previous.matches[0].example = 'moved-example';
  previous.patterns[0].roles.push('第三方');
  const next = matchBusinessPatterns('设备询价');
  expect(next.matches[0].archetypeId).toBe('goods-procurement');
  expect(next.patterns[0].roles).toEqual(['询价方', '报价方']);
});

it('keeps six independent dimensions when a contract includes both billing and returns', () => {
  const { patterns } = matchBusinessPatterns(
    '设备询价，报价有效期，分阶段交付，按月计费，退押金，跨合同引用收据',
  );
  expect(patterns.map((item) => item.patternId)).toEqual([
    'request-quote',
    'conditional-refund',
    'cross-contract-reference',
    'periodic-billing',
    'staged-delivery',
    'validity-window',
  ]);
});

it('ranks local signals independently and truncates after the sixth pattern', () => {
  const input =
    '询价并报价，有效期，直接签约，分项交付，分阶段，结果回调，周期计费，退押金，第三方核验，跨合同引用';
  expect(
    matchBusinessPatterns(input).patterns.map((item) => item.patternId),
  ).toEqual([
    'request-quote',
    'async-fulfillment',
    'conditional-refund',
    'cross-contract-reference',
    'direct-contract',
    'itemized-delivery',
  ]);
});

it('compares the same briefs and ID labels with the frozen substring matcher', () => {
  function score(match: (text: string) => string[]) {
    const counts = { first: 0, found: 0, missed: 0, extra: 0, unrelated: 0 };
    for (const [brief, expected, local] of samples) {
      const ids = match(brief);
      if (expected.length && ids[0] === expected[0]) counts.first++;
      counts.found += expected.filter((id) => ids.includes(id)).length;
      counts.missed += expected.filter((id) => !ids.includes(id)).length;
      counts.extra += ids.filter((id) => !expected.includes(id)).length;
      if (!expected.length && !local.length && ids.length) counts.unrelated++;
    }
    return counts;
  }
  const before = score(oldMatches);
  const after = score((text) =>
    matchBusinessArchetype(text).map((item) => item.archetypeId),
  );
  console.table({ before, after });
  expect(after.first).toBeGreaterThanOrEqual(before.first);
  expect(after.extra).toBeLessThan(before.extra);
  expect(after.missed).toBeLessThanOrEqual(before.missed);
});
