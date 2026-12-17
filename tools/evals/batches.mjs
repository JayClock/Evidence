import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  evidence,
  indexTrials,
  targeted,
} from '../../libs/evidence-evals/scripts/p5/trials.mjs';
export const model = 'auto/gpt-6.2-sol';
export const grader = 'openai:responses:' + model;
const range = (prefix, n) =>
  Array.from({ length: n }, (_, i) => prefix + String(i + 1).padStart(2, '0'));
const regression = [
  ...range('D', 3),
  ...range('R', 11),
  'S01',
  'S02',
  'S03',
  'S05',
  'S06',
  'S07',
  ...range('C', 10),
  'OC02',
  'A01',
  'DP01',
  'V01',
];
export const batches = [
  {
    name: 'development',
    suite: 'grader-calibration',
    ids: range('G', 22),
    repeat: 1,
    echo: true,
  },
  {
    name: 'holdout',
    suite: 'grader-holdout',
    ids: range('H', 8),
    repeat: 1,
    echo: true,
  },
  {
    name: 'A-regression',
    suite: 'regression',
    ids: targeted.regression,
    repeat: 3,
    filter: true,
  },
  {
    name: 'B-homepage',
    suite: 'homepage-presets',
    ids: targeted['homepage-presets'],
    repeat: 3,
    filter: true,
  },
  {
    name: 'homepage-presets',
    suite: 'homepage-presets',
    ids: range('HP', 6),
    repeat: 3,
  },
  { name: 'regression', suite: 'regression', ids: regression, repeat: 3 },
  {
    name: 'staged-evolution',
    suite: 'staged-evolution',
    ids: range('SE', 7),
    repeat: 1,
  },
];
const config = 'libs/evidence-evals/promptfoo/';
const polarity = (id) => (Number(id.slice(1)) % 2 ? 'pass' : 'fail');
export function preflight(root, parse) {
  const yaml = (file) => parse(readFileSync(join(root, config, file), 'utf8'));
  for (const { suite, ids, repeat, echo } of batches.filter((b) => !b.filter)) {
    const suiteConfig = yaml(suite + '.yaml');
    const tests = suiteConfig.tests.flatMap((file) => yaml(file.slice(7)));
    const actual = tests.map((test) => test.description.split(' ')[0]);
    if (
      actual.length !== ids.length ||
      ids.some((id) => !actual.includes(id)) ||
      (suiteConfig.evaluateOptions?.repeat ?? 1) !== repeat ||
      suiteConfig.providers.length !== 1
    )
      throw new Error('Unreviewed batch membership: ' + suite);
    if (echo) {
      const provider = suiteConfig.providers[0];
      if (
        provider.id !== 'file://../dist/promptfoo/evidenceProvider.js' ||
        provider.config?.mode !== 'echo' ||
        suiteConfig.prompts?.length !== 1 ||
        suiteConfig.prompts[0] !== '{{answer}}'
      )
        throw new Error('Expected an echo-only calibration suite: ' + suite);
      for (const test of tests) {
        const id = test.description.split(' ')[0];
        if (test.assert || test.metadata?.expectedJudgeVerdict !== polarity(id))
          throw new Error('Unexpected calibration label: ' + id);
      }
    }
  }
}
export function command(batch, output) {
  return [
    'pnpm',
    'exec',
    'promptfoo',
    'eval',
    '-c',
    config + batch.suite + '.yaml',
    ...(batch.filter
      ? [
          '--filter-pattern',
          '^(' + batch.ids.join('|') + ') ',
          '--max-concurrency',
          String(batch.ids.length * batch.repeat),
        ]
      : []),
    '--no-table',
    '--no-write',
    '--no-cache',
    '--no-share',
    '--output',
    output,
  ];
}
export function validateReport(report, batch) {
  const { suite, ids, repeat, echo } = batch;
  const { stats } = report.results;
  const trials = indexTrials(report, suite, ids, repeat, undefined, {
    structured: true,
    echo,
  });
  let toolFailures = 0;
  for (const { row } of trials) {
    if (
      row.provider?.id !==
        'evidence-' +
          (echo ? 'echo' : 'pi') +
          ':magpie:' +
          model +
          ':default:omit-none' ||
      row.testCase.options?.provider?.id !== grader ||
      row.response?.cached ||
      row.gradingResult.componentResults.some((c) => c.metadata?.cachedResponse)
    )
      throw new Error('Unexpected model, judge or cached result');
    if (echo) {
      if (
        !row.vars?.answer ||
        row.response?.output !== row.vars.answer ||
        row.testCase.metadata?.expectedJudgeVerdict !==
          polarity(row.testCase.description.split(' ')[0])
      )
        throw new Error('Incorrect calibration answer');
    } else
      toolFailures += evidence(row).filter((c) => c.status === 'failed').length;
  }
  const passed = trials.filter((t) => t.row.success).length;
  if (stats.successes !== passed || stats.failures !== trials.length - passed)
    throw new Error('Inconsistent trial counts');
  return {
    passed,
    failed: trials.length - passed,
    errors: stats.errors,
    toolFailures,
  };
}
