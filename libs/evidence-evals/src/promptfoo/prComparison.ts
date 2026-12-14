import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { columnMetrics } from './matrixReport.js';

type Metrics = Pick<
  ReturnType<typeof columnMetrics>,
  'passRate' | 'pass^3' | 'meanTokens' | 'meanLatencyMs' | 'modelCostUsd'
>;
const change = (base: number | null | undefined, head: number | null) =>
  typeof base === 'number' && base > 0 && head !== null
    ? (head - base) / base
    : null;
export function comparison(base: Metrics | undefined, head: Metrics) {
  const percent = (n: number | null | undefined) =>
    n == null ? '—' : `${(n * 100).toFixed(1)}%`;
  const cell = (
    value: number | null | undefined,
    places: number,
    baseline?: number | null,
  ) => {
    if (value == null) return '—';
    const delta = change(baseline, value);
    return `${value.toFixed(places)}${delta === null ? '' : ` (${delta >= 0 ? '+' : ''}${percent(delta)})`}`;
  };
  const row = (label: string, m?: Metrics, b?: Metrics) =>
    `| ${label} | ${percent(m?.passRate)} | ${percent(m?.['pass^3'])} | ${cell(m?.meanTokens, 0, b?.meanTokens)} | ${cell(m?.meanLatencyMs, 0, b?.meanLatencyMs)} | ${cell(m?.modelCostUsd, 4, b?.modelCostUsd)} |`;
  return [
    (change(base?.meanTokens, head.meanTokens) ?? 0) > 0.2
      ? '⚠️ Efficiency regression\n'
      : '',
    '**Agent regression** · each case must pass 3/3',
    '',
    '| Revision | Pass rate | pass^3 | Mean tokens (Δ%) | Mean latency ms (Δ%) | Cost USD (Δ%) |',
    '|---|---:|---:|---:|---:|---:|',
    row('Base', base),
    row('Head', head, base),
  ]
    .filter((line, i) => line || i > 0)
    .join('\n');
}
function readMetrics(directory: string): Metrics | undefined {
  const json = (name: string) =>
    JSON.parse(readFileSync(path.join(directory, name), 'utf8'));
  if (existsSync(path.join(directory, 'regression-summary.json')))
    return json('regression-summary.json').columns[0];
  if (existsSync(path.join(directory, 'regression.json')))
    return columnMetrics(json('regression.json').results.results);
  return undefined;
}
if (
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url
) {
  const [base, head] = process.argv.slice(2);
  const current = readMetrics(head);
  if (!current) throw new Error('Missing head regression results');
  console.log(comparison(readMetrics(base), current));
}
