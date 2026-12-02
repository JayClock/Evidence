import { describe, expect, it } from 'vitest';

import {
  buildSensorReport,
  finalizeSensorReport,
  fmCheckIssues,
  keyDataSummaryOf,
  stageGateSummaryOf,
} from './sensorReport.js';

describe('fmCheckIssues', () => {
  it('turns static inconsistency into blocking findings', () => {
    const issues = fmCheckIssues({
      valid: false,
      errors: ['request.payment: 缺少确认端'],
      gaps: ['global pursuit is not closed'],
    });

    expect(issues.map(({ severity, code }) => ({ severity, code }))).toEqual([
      { severity: 'block', code: 'FM_INCONSISTENT' },
      { severity: 'warn', code: 'FM_SCOPE_GAP' },
    ]);
    expect(issues[0]?.suggestion).toContain('重新运行一致性检查');
  });

  it('reports stale model evidence without inventing simulation findings', () => {
    const issues = fmCheckIssues({
      valid: true,
      errors: [],
      gaps: [],
      inputChanged: true,
    });

    expect(issues.map(({ severity, code }) => `${severity}:${code}`)).toEqual([
      'warn:FM_INPUT_CHANGED',
    ]);
  });

  it('stays silent on a clean report', () => {
    expect(
      fmCheckIssues({
        valid: true,
        errors: [],
        gaps: [],
      }),
    ).toEqual([]);
  });

  it('keeps naming advice a warning that points at the object', () => {
    const issues = fmCheckIssues({
      valid: true,
      errors: [],
      gaps: [],
      advisories: [
        {
          code: 'ROLE_DOMAIN_NAME_NOT_ANTHROPOMORPHIC',
          entityId: 'ac90415c-97ba-5cad-a166-e371c4a0d3c4',
          message: '领域组件「折扣算法」建议改名。',
          suggestion: '折扣计算器',
        },
      ],
    });

    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({
      severity: 'warn',
      code: 'ROLE_DOMAIN_NAME_NOT_ANTHROPOMORPHIC',
      targetNodeId: 'ac90415c-97ba-5cad-a166-e371c4a0d3c4',
    });
    expect(issues[0]?.suggestion).toContain('折扣计算器');
  });

  it('keeps the connectivity advice for every isolated contract even when labels coincide', () => {
    const suggestion = '通过能力插槽或共享领域上下文建立协同。';
    const report = buildSensorReport({
      fmCheck: {
        valid: true,
        advisories: [
          'd1d45954-c6c7-5def-a4f4-dd2b434390af',
          '1c914bcd-53a7-5df1-a915-ed35ac7499ee',
        ].map((entityId) => ({
          code: 'CONTRACT_CONTEXT_ISOLATED',
          entityId,
          message: '合同上下文「采购」缺少协作关系。',
          suggestion,
        })),
      },
    });
    const warnings = report.issues.filter(
      (issue) => issue.code === 'CONTRACT_CONTEXT_ISOLATED',
    );
    expect(warnings).toMatchObject([
      {
        targetNodeId: 'd1d45954-c6c7-5def-a4f4-dd2b434390af',
        severity: 'warn',
        suggestion,
      },
      {
        targetNodeId: '1c914bcd-53a7-5df1-a915-ed35ac7499ee',
        severity: 'warn',
        suggestion,
      },
    ]);
    expect(report.blockCount).toBe(0);
  });
});

describe('keyDataSummaryOf', () => {
  it('counts inventoried items against the decision list', () => {
    const { summary, issues } = keyDataSummaryOf({
      keyDataCount: 60,
      needsDecision: [
        {
          path: '186b3e07-8be8-5cea-ad93-f899c416d066#requested_minor_units',
          contextRef: '417a5fe1-fa4f-553e-ad26-2fc054d04171',
        },
        { path: '56f272c4-3923-57fe-a3a8-63d6189daea8#expired_at' },
      ],
    });

    expect(summary.totalItems).toBe(60);
    expect(summary.decisionOwedCount).toBe(2);
    expect(summary.resolvedCount).toBe(58);
    expect(summary.unresolvedItems).toEqual([
      {
        path: '186b3e07-8be8-5cea-ad93-f899c416d066#requested_minor_units',
        contextRef: '417a5fe1-fa4f-553e-ad26-2fc054d04171',
      },
      { path: '56f272c4-3923-57fe-a3a8-63d6189daea8#expired_at' },
    ]);
    expect(issues).toHaveLength(2);
    expect(issues[0]?.severity).toBe('warn');
    expect(issues[0]?.targetNodeId).toBe(
      '186b3e07-8be8-5cea-ad93-f899c416d066#requested_minor_units',
    );
    expect(issues[0]?.contextRef).toBe('417a5fe1-fa4f-553e-ad26-2fc054d04171');
  });

  it('reports a resolved ledger as info', () => {
    const { summary, issues } = keyDataSummaryOf({
      keyDataCount: 4,
      needsDecision: [],
    });

    expect(summary.resolvedCount).toBe(4);
    expect(issues).toEqual([
      expect.objectContaining({ severity: 'info', code: 'KEY_DATA_RESOLVED' }),
    ]);
  });
});

describe('buildSensorReport', () => {
  it('keeps a model with owed decisions consistent but gates it shut', () => {
    const report = buildSensorReport({
      fmCheck: { valid: true, errors: [], gaps: [] },
      keyData: {
        keyDataCount: 10,
        needsDecision: [
          { path: '186b3e07-8be8-5cea-ad93-f899c416d066#expired_at' },
        ],
      },
      stageGate: {
        target: 'api',
        passed: true,
        scopeRefs: ['417a5fe1-fa4f-553e-ad26-2fc054d04171'],
        errors: [],
      },
      now: () => new Date('2026-11-11T08:00:00.000Z'),
    });

    expect(report.timestamp).toBe('2026-11-11T08:00:00.000Z');
    expect(report.passed).toBe(true);
    expect(report.blockCount).toBe(0);
    expect(report.warnCount).toBe(1);
    expect(report.keyDataSummary.decisionOwedCount).toBe(1);
    expect(report.isStageGateReady).toBe(false);
  });

  it('blocks when the pinned interpreter is gone', () => {
    const report = buildSensorReport({
      unavailableSensors: ['check_fm', 'audit_key_data'],
    });

    expect(report.passed).toBe(false);
    expect(report.blockCount).toBe(2);
    expect(report.isStageGateReady).toBe(false);
    expect(report.issues.map(({ code }) => code)).toEqual([
      'SENSOR_UNAVAILABLE',
      'SENSOR_UNAVAILABLE',
    ]);
  });

  it('reports an empty ledger when the audit did not run', () => {
    expect(buildSensorReport({}).keyDataSummary).toEqual({
      totalItems: 0,
      resolvedCount: 0,
      decisionOwedCount: 0,
      unresolvedItems: [],
    });
  });
});

describe('finalizeSensorReport', () => {
  it('recounts severities and de-duplicates identical findings', () => {
    const base = buildSensorReport({
      fmCheck: { valid: true, errors: [], gaps: [] },
    });
    const report = finalizeSensorReport({
      issues: [
        ...base.issues,
        {
          issueId: 'fm:1',
          severity: 'block',
          source: 'check_fm',
          code: 'FM_INCONSISTENT',
          message: 'Entity 引用不存在',
        },
        {
          issueId: 'fm:1',
          severity: 'block',
          source: 'check_fm',
          code: 'FM_INCONSISTENT',
          message: 'Entity 引用不存在',
        },
      ],
      keyDataSummary: base.keyDataSummary,
    });

    expect(report.issues).toHaveLength(1);
    expect(report.blockCount).toBe(1);
    expect(report.passed).toBe(false);
  });
});

describe('stageGateSummaryOf', () => {
  it('defaults missing fields to a closed gate', () => {
    expect(stageGateSummaryOf({})).toEqual({
      target: 'api',
      passed: false,
      scopeRefs: [],
      errors: [],
    });
  });

  it('keeps the target and scopes from the saved report', () => {
    expect(
      stageGateSummaryOf({
        target: 'api',
        passed: true,
        scopeRefs: ['417a5fe1-fa4f-553e-ad26-2fc054d04171'],
      }),
    ).toEqual({
      target: 'api',
      passed: true,
      scopeRefs: ['417a5fe1-fa4f-553e-ad26-2fc054d04171'],
      errors: [],
    });
  });
});
