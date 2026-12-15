import { createHash } from 'node:crypto';
import { redactTraceText } from '@evidence/agent';
import type {
  AfterAllExtensionHookContext,
  CallApiContextParams,
} from 'promptfoo';
import type { EvidenceMetadata } from './evidenceProvider.js';

const id = (...parts: (string | number)[]) =>
  createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32);

export const hasLangfuseKeys = () =>
  Boolean(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY);
const environment = () =>
  process.env.LANGFUSE_TRACING_ENVIRONMENT || 'evaluation';

export function evalTraceEnv(): NodeJS.ProcessEnv {
  return hasLangfuseKeys()
    ? {
        ...process.env,
        EVIDENCE_OTEL_ENDPOINT: undefined,
        EVIDENCE_OTEL_CAPTURE_CONTENT:
          process.env.EVIDENCE_OTEL_CAPTURE_CONTENT ?? '1',
        LANGFUSE_TRACING_ENVIRONMENT: environment(),
      }
    : process.env;
}

export function experimentTrial(
  suite: string,
  input: string,
  context?: CallApiContextParams,
) {
  if (!context?.evaluationId) return;
  const { evaluationId, repeatIndex = 0 } = context;
  const variant = context.originalProvider?.label || 'default';
  const caseName = context.test?.description || `Case ${context.testIdx ?? 0}`;
  const revision = process.env.GITHUB_SHA?.slice(0, 8) || 'local';
  const runId = id('evidence-eval', suite, evaluationId);
  const runLabel = process.env.LANGFUSE_EXPERIMENT_RUN_NAME?.trim() || revision;
  return {
    runId,
    runName: `${suite}-${runLabel}-${runId.slice(0, 12)}`,
    datasetId: id('evidence-eval', suite),
    itemId: id(caseName, variant, repeatIndex),
    caseName:
      variant === 'default' && !repeatIndex
        ? caseName
        : `${caseName} [${variant}, trial ${repeatIndex + 1}]`,
    variant,
    input,
  };
}

const requestOptions = { timeoutInSeconds: 5, maxRetries: 0 };

/** @public Promptfoo afterAll hook shared by all evaluation suites. */
export async function afterAll({
  config,
  evalId,
  results,
}: AfterAllExtensionHookContext) {
  const suite = config.tags?.suite;
  if (!hasLangfuseKeys() || !suite) return;
  const runId = id('evidence-eval', suite, evalId);
  const trials = results.flatMap(({ response, gradingResult }) => {
    const metrics = (
      response?.metadata as Partial<EvidenceMetadata> | undefined
    )?.draftMetrics;
    if (
      response?.cached ||
      metrics?.runId !== runId ||
      !metrics.traceId ||
      !metrics.observationId
    )
      return [];
    return [
      {
        traceId: metrics.traceId,
        observationId: metrics.observationId,
        gradingResult,
      },
    ];
  });
  if (!trials.length) return;

  try {
    const { LangfuseClient } = await import('@langfuse/client');
    const langfuse = new LangfuseClient();
    const scores = trials.flatMap(({ traceId, observationId, gradingResult }) =>
      (
        gradingResult?.componentResults ??
        (gradingResult ? [gradingResult] : [])
      ).flatMap(({ assertion, score, reason }, index) =>
        Number.isFinite(score)
          ? [
              {
                id: id(traceId, index),
                traceId,
                observationId,
                name:
                  assertion?.metric ?? assertion?.type ?? 'Promptfoo result',
                value: score,
                dataType: 'NUMERIC' as const,
                comment: redactTraceText(reason),
                environment: environment(),
              },
            ]
          : [],
      ),
    );
    for (let start = 0; start < scores.length; start += 100) {
      const result = await langfuse.api.scores.create(
        scores.slice(start, start + 100),
        requestOptions,
      );
      if ('rejected' in result && result.rejected)
        throw new Error('Scores rejected');
    }
    console.log(
      `Langfuse Experiment: ${await langfuse.getExperimentUrl(runId)}`,
    );
  } catch {
    console.warn(
      'Could not report this eval to Langfuse. See the local Promptfoo result.',
    );
  }
}
