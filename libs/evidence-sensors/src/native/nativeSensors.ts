import {
  configForModelDirectory,
  selectionForModelDirectory,
} from '@evidence/model-io';
import { buildDelivery } from '@evidence/api';
import {
  projectAcceptanceTests,
  projectCompiledExample,
} from '@evidence/acceptance';
import type { DomainModelDocument } from '@evidence/schema';
import { checkNativeApiSensor } from './nativeApiSensor.js';

import {
  buildSensorReport,
  buildFmCheckReport,
  finalizeSensorReport,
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
  discipline?: 'L1_FM_CORE' | 'L2_DELIVERY';
  apiMode?: 'draft' | 'release';
  /** Absolute path of `.evidence/model`. */
  modelRoot: string;
  /** Context IDs to completeness-check; omitted means consistency only. */
  scopeRefs?: readonly string[];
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
  if (input.discipline === 'L1_FM_CORE') {
    const currentDigest =
      input.detectInputChange === false
        ? sources.digest
        : await sources.rereadDigest();
    input.signal?.throwIfAborted();
    const { report: fmCheck } = buildFmCheckReport({
      model: sources.model,
      discipline: input.discipline,
      sourceIssues: sources.sourceIssues,
      modelDigest: sources.digest,
      scopeRefs: input.scopeRefs,
      ...(input.detectInputChange !== false && {
        currentDigest: () => currentDigest,
      }),
    });
    return {
      fmCheck,
      report: buildSensorReport({ fmCheck, now: input.now }),
    };
  }
  const { report: fmCheck, traceability } = await runNativeFmCheck(sources, {
    ...(input.scopeRefs === undefined ? {} : { scopeRefs: input.scopeRefs }),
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
    ...runNativeAssumptionGate(sources.model, input.scopeRefs),
  ];

  input.signal?.throwIfAborted();
  let report = baseReport;
  try {
    const { delivery, acceptance } = configForModelDirectory(input.modelRoot);
    const selection = selectionForModelDirectory(input.modelRoot);
    let includeExample: Parameters<typeof buildDelivery>[3] = () => false;
    if (fmCheck.modelValidated && sources.model.stories.length) {
      const snapshot = buildDelivery(
        sources.model,
        selection,
        delivery,
        () => false,
      );
      const projection = projectAcceptanceTests(
        sources.model,
        snapshot.routes,
        undefined,
        snapshot.openapi,
        {
          delivery: snapshot,
          execution: { auth: delivery.auth, acceptance },
          readinessOnly: true,
        },
      );
      includeExample = projectCompiledExample(projection);
      for (const story of projection.storyReadiness) {
        const frontier = story.steps[story.compiledPrefixLength];
        if (!frontier) continue;
        issues.push({
          issueId: `audit_story_complexity:STORY_ACCEPTANCE_FRONTIER:${story.storyId}#${frontier.stepId}`,
          source: 'audit_story_complexity',
          severity: 'warn',
          code: 'STORY_ACCEPTANCE_FRONTIER',
          title: `已生成 ${story.compiledPrefixLength}/${story.totalSteps} 步；推进第 ${frontier.stepSequence} 步`,
          message: frontier.ownGaps.map(({ message }) => message).join('；'),
          targetNodeId: frontier.ownGaps[0]?.entityId,
        });
      }
    }
    const api = await checkNativeApiSensor({
      policy: delivery,
      currentDocument: sources.model,
      selection,
      includeExample,
      ...(input.baseDocument === undefined
        ? {}
        : { baseDocument: input.baseDocument }),
      ...(input.apiMode === undefined ? {} : { mode: input.apiMode }),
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
    report,
    fmCheck,
    ...(keyData === undefined
      ? {}
      : { keyData: keyData as KeyDataAuditReport }),
  };
};
