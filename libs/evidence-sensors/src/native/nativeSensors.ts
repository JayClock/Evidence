import { configForModelDirectory } from '@evidence/model-io';
import { buildDelivery } from '@evidence/api';
import {
  projectAcceptanceTests,
  projectCompiledExample,
} from '@evidence/acceptance';
import type { DomainModelDocument } from '@evidence/schema';
import { checkNativeApiSensor } from './nativeApiSensor.js';

import {
  buildSensorReport,
  finalizeSensorReport,
  modelCheckOf,
  type KeyDataAuditReport,
} from '@evidence/model-core';
import type { SensorOutcome } from '../sensorsEngine.js';

import {
  loadModelSources,
  modelSourcesFromDocument,
  runNativeFmCheck,
} from './modelSources.js';
import { runNativeKeyDataAudit } from './nativeKeyDataAudit.js';
import { runNativeStoryComplexity } from './nativeStoryComplexity.js';
import { runNativeAssumptionGate } from './nativeAssumptionGate.js';
import { runNativeNegativeCoverage } from './nativeNegativeCoverage.js';

/**
 * The native sensor set, in one pass over one model read.
 *
 * The document, its stories and the digest are loaded once, so every
 * sensor describes the same bytes. That is what makes a fresh verdict comparable
 * with a saved one.
 */

export interface NativeSensorsInput {
  document?: DomainModelDocument;
  baseDocument?: DomainModelDocument;
  /** Absolute path of `.evidence/model`. */
  modelRoot: string;
  /** Context IDs to completeness-check; omitted means consistency only. */
  scopeRefs?: readonly string[] | 'manifest';
  signal?: AbortSignal;
  /** Skip the second digest read, which a debounced background run does not need. */
  detectInputChange?: boolean;
  /** Injected clock, so a report's timestamp is reproducible in a test. */
  now?: () => Date;
}

export type NativeSensorsOutcome = SensorOutcome;

/**
 * Runs the whole native sensor set and folds the reports into one verdict.
 *
 * The model is the only input: there is no interview record to reconcile, so a
 * verdict describes what the sources say and nothing else.
 */
export const runNativeSensors = async (
  input: NativeSensorsInput,
): Promise<NativeSensorsOutcome> => {
  input.signal?.throwIfAborted();
  const sources =
    input.document === undefined
      ? await loadModelSources(input.modelRoot)
      : modelSourcesFromDocument(input.document);
  const scopeRefs =
    input.scopeRefs === 'manifest'
      ? sources.model.manifest.entryContextRefs
      : input.scopeRefs;
  const { report: fmCheck, traceability } = await runNativeFmCheck(sources, {
    ...(scopeRefs === undefined ? {} : { scopeRefs }),
    ...(input.detectInputChange === false ? { detectInputChange: false } : {}),
  });
  const keyData = runNativeKeyDataAudit(sources.model, traceability);

  const baseReport = buildSensorReport({
    fmCheck,
    ...(keyData === undefined ? {} : { keyData }),
    ...(input.now === undefined ? {} : { now: input.now }),
  });
  const issues = [
    ...baseReport.issues,
    ...runNativeNegativeCoverage(sources.model),
    ...runNativeStoryComplexity(sources.model),
    ...runNativeAssumptionGate(sources.model, scopeRefs),
  ];

  input.signal?.throwIfAborted();
  let report = baseReport;
  let storyRehearsals: typeof report.storyRehearsals;
  try {
    const { delivery, acceptance } = configForModelDirectory(input.modelRoot);
    let includeExample: Parameters<typeof buildDelivery>[2] = () => false;
    if (
      sources.model.stories.length ||
      sources.model.domainStories?.length ||
      sources.model.readStories.length
    ) {
      const snapshot = buildDelivery(sources.model, delivery, () => false);
      const projection = projectAcceptanceTests(
        sources.model,
        snapshot.routes,
        undefined,
        snapshot.openapi,
        {
          delivery: snapshot,
          execution: { auth: delivery.auth, acceptance },
          readinessOnly: true,
          isolatePrefixes: true,
        },
      );
      includeExample = projectCompiledExample(projection);
      storyRehearsals = projection.storyReadiness
        .filter(({ template }) => !template)
        .map(({ storyId, compiledPrefixLength, totalSteps }) => ({
          storyId,
          compiledPrefixLength,
          totalSteps,
        }));
      for (const story of projection.storyReadiness) {
        const frontier = story.steps[story.compiledPrefixLength];
        if (story.template || !frontier?.ownGaps.length) continue;
        issues.push({
          issueId: `audit_story_complexity:STORY_ACCEPTANCE_FRONTIER:${story.storyId}#${frontier.stepId}`,
          source: 'audit_story_complexity',
          severity: frontier.ownGaps.some(
            ({ category }) => category === 'modeling' || category === 'example',
          )
            ? 'block'
            : 'warn',
          code: 'STORY_ACCEPTANCE_FRONTIER',
          title: `已生成 ${story.compiledPrefixLength}/${story.totalSteps} 步；推进第 ${frontier.stepSequence} 步`,
          message: frontier.ownGaps
            .map(
              ({ stepId, message }) => `${story.storyId}#${stepId}: ${message}`,
            )
            .join('；'),
          targetNodeId: frontier.ownGaps[0]?.entityId,
        });
      }
    }
    const api = await checkNativeApiSensor({
      policy: delivery,
      currentDocument: sources.model,
      includeExample,
      ...(input.baseDocument === undefined
        ? {}
        : { baseDocument: input.baseDocument }),
    });
    report = finalizeSensorReport({
      ...baseReport,
      issues: [...issues, ...api.issues],
      apiSummary: api.summary,
      ...(input.now === undefined ? {} : { now: input.now }),
    });
  } catch (error) {
    report = finalizeSensorReport({
      ...baseReport,
      issues: [
        ...issues,
        {
          issueId: 'audit_api:SENSOR_UNAVAILABLE',
          source: 'audit_api',
          severity: 'block',
          code: 'SENSOR_UNAVAILABLE',
          message: `API 分析不可用: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
      unavailableSensors: [...baseReport.unavailableSensors, 'audit_api'],
      ...(input.now === undefined ? {} : { now: input.now }),
    });
  }

  return {
    report: storyRehearsals ? { ...report, storyRehearsals } : report,
    fmCheck,
    modelCheck: modelCheckOf(fmCheck, sources.model.manifest.id),
    ...(keyData === undefined
      ? {}
      : { keyData: keyData as KeyDataAuditReport }),
  };
};
