import { expect, it } from 'vitest';
import { comparison } from './prComparison.js';
it('prints paired metrics and warns only above the token threshold', () => {
  const base = {
    passRate: 1,
    'pass^3': 0.9,
    meanTokens: 100,
    meanLatencyMs: 200,
    modelCostUsd: 0.1,
  };
  expect(comparison(base, { ...base, meanTokens: 121 })).toContain(
    '⚠️ Efficiency regression',
  );
  const text = comparison(base, {
    ...base,
    meanTokens: 120,
    meanLatencyMs: 100,
    modelCostUsd: 0.075,
  });
  expect(text).toContain(
    '| Head | 100.0% | 90.0% | 120 (+20.0%) | 100 (-50.0%) | 0.0750 (-25.0%) |',
  );
  expect(text).not.toContain('⚠️');
  expect(comparison(undefined, base)).toContain('| Base | — | — | — | — | — |');
  expect(comparison({ ...base, meanTokens: 0 }, base)).not.toMatch(
    /Infinity|NaN|⚠️/,
  );
});
