import { expect, it } from 'vitest';
import { threeRunRates } from './matrixReport.js';

it('counts cases passing any or all three independent trials', () => {
  const trials = [
    [true, false, true],
    [true, true, true],
    [false, false, false],
  ].flatMap((group, id) =>
    group.map((success, repeatIndex) => ({
      repeatGroupId: String(id),
      repeatIndex,
      success,
    })),
  );
  expect(threeRunRates(trials)).toEqual({ 'pass@3': 2 / 3, 'pass^3': 1 / 3 });
  for (const incomplete of [
    [],
    trials.slice(1),
    [trials[1], ...trials.slice(1)],
  ]) {
    expect(threeRunRates(incomplete)).toEqual({
      'pass@3': null,
      'pass^3': null,
    });
  }
});
