import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AfterAllExtensionHookContext } from 'promptfoo';
import { afterAll, experimentTrial } from './langfuseReporter.js';

const { create, getExperimentUrl } = vi.hoisted(() => ({
  create: vi.fn(),
  getExperimentUrl: vi.fn(),
}));
vi.mock('@langfuse/client', () => ({
  LangfuseClient: class {
    api = { scores: { create } };
    getExperimentUrl = getExperimentUrl;
  },
}));

const evalId = 'eval-example';
const suite = 'regression';
const trial = experimentTrial(suite, 'request', {
  evaluationId: evalId,
  prompt: { raw: 'request', label: 'prompt' },
  vars: {},
});
const response = {
  metadata: {
    draftMetrics: {
      traceId: 'trace',
      observationId: 'root',
      runId: trial?.runId,
    },
  },
};
const context = {
  evalId,
  config: { tags: { suite } },
  results: [
    {
      response,
      gradingResult: {
        componentResults: [
          {
            assertion: { metric: 'Model and trajectory' },
            score: 1,
            reason: 'checks passed',
          },
          {
            assertion: { metric: 'Business response' },
            score: 0,
            reason: 'missing confirmation',
          },
        ],
      },
    },
  ],
} as unknown as AfterAllExtensionHookContext;

beforeEach(() => {
  vi.stubEnv('LANGFUSE_PUBLIC_KEY', undefined);
  vi.stubEnv('LANGFUSE_SECRET_KEY', undefined);
  vi.stubEnv('LANGFUSE_TRACING_ENVIRONMENT', undefined);
  vi.stubEnv('EVIDENCE_OTEL_CAPTURE_CONTENT', undefined);
  create.mockReset().mockResolvedValue({});
  getExperimentUrl
    .mockReset()
    .mockResolvedValue('https://example.test/project/id/experiments/results');
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function configureLangfuse() {
  vi.stubEnv('LANGFUSE_PUBLIC_KEY', 'test-public');
  vi.stubEnv('LANGFUSE_SECRET_KEY', 'test-secret');
}

it('labels verification runs without changing trial identity', () => {
  vi.stubEnv('LANGFUSE_EXPERIMENT_RUN_NAME', 'p1-verify');
  const labeled = experimentTrial(suite, 'request', {
    evaluationId: evalId,
    prompt: { raw: 'request', label: 'prompt' },
    vars: {},
  });
  expect(labeled).toMatchObject({
    runId: trial?.runId,
    itemId: trial?.itemId,
    runName: `regression-p1-verify-${trial?.runId.slice(0, 12)}`,
  });
});

it('does nothing without both keys', async () => {
  vi.stubEnv('LANGFUSE_PUBLIC_KEY', 'test-public');
  const log = vi.spyOn(console, 'log');
  await afterAll(context);
  expect(create).not.toHaveBeenCalled();
  expect(log).not.toHaveBeenCalled();
});

it('keeps assertion reasons local by default and tolerates offline reporting', async () => {
  configureLangfuse();
  create.mockRejectedValueOnce(new Error('offline'));
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  await afterAll(context);
  expect(create.mock.calls[0][0]).toEqual([
    expect.objectContaining({ value: 1 }),
    expect.objectContaining({ value: 0 }),
  ]);
  expect(JSON.stringify(create.mock.calls)).not.toMatch(
    /checks passed|missing confirmation/,
  );
  expect(warn).toHaveBeenCalledOnce();
});

it('uploads both assertion scores, including failures, to the experiment observation', async () => {
  configureLangfuse();
  vi.stubEnv('EVIDENCE_OTEL_CAPTURE_CONTENT', '1');
  const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  await afterAll(context);
  expect(create).toHaveBeenCalledWith(
    [
      expect.objectContaining({
        traceId: 'trace',
        observationId: 'root',
        name: 'Model and trajectory',
        value: 1,
        comment: 'checks passed',
        environment: 'evaluation',
      }),
      expect.objectContaining({
        traceId: 'trace',
        observationId: 'root',
        name: 'Business response',
        value: 0,
        comment: 'missing confirmation',
      }),
    ],
    expect.objectContaining({ maxRetries: 0 }),
  );
  expect(getExperimentUrl).toHaveBeenCalledWith(trial?.runId);
  expect(log).toHaveBeenCalledWith(
    'Langfuse Experiment: https://example.test/project/id/experiments/results',
  );
});

it('does not re-score cached traces from another run', async () => {
  configureLangfuse();
  await afterAll({ ...context, evalId: 'new-run' });
  expect(create).not.toHaveBeenCalled();
  expect(getExperimentUrl).not.toHaveBeenCalled();
});

it('warns without replacing the Promptfoo verdict if Langfuse rejects the scores', async () => {
  configureLangfuse();
  create.mockResolvedValue({ rejected: 1 });
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  await afterAll(context);
  expect(warn).toHaveBeenCalledOnce();
  expect(getExperimentUrl).not.toHaveBeenCalled();
});

it('keeps case IDs stable across runs but distinct across repeats', () => {
  const call = {
    evaluationId: evalId,
    prompt: { raw: '', label: '' },
    vars: {},
  };
  const first = experimentTrial(suite, 'one', call);
  const next = experimentTrial(suite, 'two', { ...call, evaluationId: 'next' });
  expect(next?.runId).not.toBe(first?.runId);
  expect(next?.itemId).toBe(first?.itemId);
  expect(
    experimentTrial(suite, 'one', { ...call, repeatIndex: 1 })?.itemId,
  ).not.toBe(first?.itemId);
});
