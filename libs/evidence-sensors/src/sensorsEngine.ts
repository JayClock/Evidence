import { API_NETWORK_DIAGNOSTIC_CODES } from '@evidence/api';
import type { DomainModelDocument } from '@evidence/schema';
import {
  stageGateSummaryOf,
  type FmCheckReport,
  type ModelCheck,
  type KeyDataAuditReport,
  type SensorReport,
  type StageGateSummary,
} from '@evidence/model-core';
import { checkNativeStageGate } from './native/nativeStageGate.js';
import { runNativeSensors } from './native/nativeSensors.js';

/**
 * The sensor engine.
 *
 * One implementation, in-process: every check reads the model tree once and
 * runs every check from that read.
 */

export interface SensorsEngineOptions {
  /** Injected clock, so a report's timestamp is reproducible in a test. */
  now?: () => Date;
}

export interface RunSensorsInput {
  document?: DomainModelDocument;
  baseDocument?: DomainModelDocument;
  /** Absolute path of `.evidence/model`. */
  modelRoot: string;
  /** Context IDs to completeness-check; omitted means consistency only. */
  scopeRefs?: readonly string[];
  signal?: AbortSignal;
}

export interface SensorOutcome {
  report: SensorReport;
  fmCheck?: FmCheckReport;
  modelCheck?: ModelCheck;
  keyData?: KeyDataAuditReport;
}

export interface StageGateInput {
  document?: DomainModelDocument;
  /** Optional published contract baseline; never inferred from the latest edit. */
  baseDocument?: DomainModelDocument;
  target: 'api';
  /** Absolute path of `.evidence/model`. */
  modelRoot: string;
  /** Explicitly request the checked model's entry contexts or supply a bounded list. */
  scopeRefs?: readonly string[] | 'manifest';
  /** Saved `check` report; a fresh one is produced when omitted. */
  fmCheck?: FmCheckReport;
  signal?: AbortSignal;
}

/** Runs every sensor against one model root. */
export const createSensorsEngine = ({
  now = () => new Date(),
}: SensorsEngineOptions = {}) => {
  const runFullSensors = async (
    input: RunSensorsInput,
  ): Promise<SensorOutcome> =>
    runNativeSensors({
      ...input,
      modelRoot: input.modelRoot,
      ...(input.scopeRefs === undefined ? {} : { scopeRefs: input.scopeRefs }),
      ...(input.signal === undefined ? {} : { signal: input.signal }),
      now,
    });

  /**
   * FM authorization still comes from a scope check. API hand-off additionally
   * rechecks the saved model and compares any supplied baseline.
   */
  const checkStageGate = async (
    input: StageGateInput,
  ): Promise<StageGateSummary> => {
    const fresh = await runNativeSensors({
      now,
      modelRoot: input.modelRoot,
      document: input.document,
      ...(input.baseDocument === undefined
        ? {}
        : { baseDocument: input.baseDocument }),
      ...(input.scopeRefs === undefined ? {} : { scopeRefs: input.scopeRefs }),
      ...(input.signal === undefined ? {} : { signal: input.signal }),
    });
    const gate = stageGateSummaryOf(
      checkNativeStageGate({
        target: input.target,
        fmCheck: input.fmCheck ?? fresh.modelCheck,
        scopes:
          input.scopeRefs === 'manifest'
            ? (fresh.fmCheck?.scopeRefs ?? [])
            : (input.scopeRefs ?? []),
      }),
    );
    const apiErrors = fresh.report.issues
      .filter(
        (issue) =>
          (issue.source === 'audit_api' ||
            issue.code === 'STORY_ACCEPTANCE_FRONTIER') &&
          (issue.severity === 'block' ||
            (issue.severity === 'warn' &&
              !API_NETWORK_DIAGNOSTIC_CODES.some(
                (code) => code === issue.code,
              ))),
      )
      .map((issue) => `${issue.code}: ${issue.message}`);
    if (
      input.fmCheck !== undefined &&
      input.fmCheck.modelDigest !== fresh.fmCheck?.modelDigest
    ) {
      apiErrors.push('FM 检查与当前模型摘要不一致，请重新检查。');
    }
    return {
      ...gate,
      passed: gate.passed && apiErrors.length === 0,
      errors: [...gate.errors, ...apiErrors],
    };
  };

  return {
    runFullSensors,
    checkStageGate,
  };
};

export type SensorsEngine = ReturnType<typeof createSensorsEngine>;
