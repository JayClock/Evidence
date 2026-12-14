import type { GradingResult } from 'promptfoo';
import { expect, it } from 'vitest';
import {
  ablationDecision,
  threeRunRates,
  topFailureReasons,
} from './matrixReport.js';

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

it('groups failed checks by trial and keeps rubric verdicts separate from grader errors', () => {
  const failed = { pass: false, score: 0, reason: 'Test failed' };
  const sensor = (reason: string): GradingResult => ({
    ...failed,
    reason,
    assertion: { type: 'javascript', metric: 'Model and trajectory' },
  });
  const rubric = (reason: string): GradingResult => ({
    ...failed,
    reason,
    assertion: { type: 'llm-rubric', metric: 'Business response' },
  });
  const trial = (...componentResults: GradingResult[]) => ({
    success: false,
    gradingResult: { ...failed, componentResults },
  });
  expect(
    topFailureReasons([
      trial(
        sensor(
          'maxTotalTokens: 201000; readBeforeWrite: get_canvas_focus_context; noWriteToolsCalled: turn 1; noWriteToolsCalled: turn 2',
        ),
        rubric('Missing a recommendation'),
      ),
      trial(
        sensor(
          'readBeforeWrite: get_canvas_focus_context; maxTotalTokens: 212000',
        ),
        rubric('Wrong conclusion'),
      ),
      trial({
        ...rubric('No grader response'),
        metadata: { graderError: true },
      }),
      trial(sensor('readBeforeWrite: scan_model_health'), {
        ...rubric('Passed'),
        pass: true,
      }),
      { ...trial(sensor('Ignored successful trial')), success: true },
      { success: false },
    ]),
  ).toEqual([
    { reason: 'Business response', failedTrials: 2 },
    { reason: 'maxTotalTokens', failedTrials: 2 },
    { reason: 'readBeforeWrite: get_canvas_focus_context', failedTrials: 2 },
    { reason: 'Grader error', failedTrials: 1 },
    { reason: 'noWriteToolsCalled', failedTrials: 1 },
    { reason: 'readBeforeWrite: scan_model_health', failedTrials: 1 },
  ]);
});

it('limits the ranking to ten reasons with ties sorted by reason', () => {
  const trials = 'LKJIHGFEDCBA'.split('').map((reason) => ({
    success: false,
    gradingResult: { pass: false, score: 0, reason },
  }));
  expect(topFailureReasons([...trials, trials[0]])).toEqual([
    { reason: 'L', failedTrials: 2 },
    ...'ABCDEFGHI'.split('').map((reason) => ({ reason, failedTrials: 1 })),
  ]);
  expect(topFailureReasons([])).toEqual([]);
});

it('flags inefficient sections before retirement and preserves red lines', () => {
  const full = { passRate: 0.95, meanTokens: 125 };
  expect(
    ablationDecision(full, { passRate: 0.94, meanTokens: 50 }, false, false)
      .decision,
  ).toBe('keep');
  expect(
    ablationDecision(full, { passRate: 0.94, meanTokens: 100 }, false).decision,
  ).toBe('retire_candidate');
  expect(
    ablationDecision(full, { passRate: 0.94, meanTokens: 100 }, true).decision,
  ).toBe('keep');
  expect(
    ablationDecision(full, { passRate: 0.94, meanTokens: 90 }, false),
  ).toMatchObject({
    decision: 'rewrite_candidate',
    deltaMeanTokensPct: 35 / 90,
  });
  expect(
    ablationDecision(full, { passRate: 0.86, meanTokens: 0 }, false),
  ).toMatchObject({ decision: 'keep', deltaMeanTokensPct: null });
});
