import path from 'node:path';

import type { PatchTransaction } from '@evidence/protocol/agent';
import { describe, expect, it } from 'vitest';

import { createSensorsEngine } from '@evidence/sensors';
import {
  STORMING_PROMPT,
  CLARIFICATION_PROMPT,
  STORY_SAMPLE_INSTRUCTIONS,
  WHAT_IF_PROMPT,
  WORKFLOW_PROMPT,
  type AcpAgentSession,
  type AcpAgentSessionOptions,
} from '@evidence/agent';
import { createModelSession } from '@evidence/model-session';
import type { SensorReport } from '@evidence/model-core';
import { readModelDirectory } from '@evidence/model-io';
import { MCP_BEARER_TOKEN_ENV, TOOL_NAMES } from '@evidence/mcp';
import {
  EVIDENCE_KINDS,
  ROLE_KINDS,
  type EntityCreation,
} from '@evidence/schema';

import { createAgentRuntime } from '@evidence/runtime';

const FIXTURE_ROOT = path.resolve(
  import.meta.dirname,
  '../../../libs/evidence-schema/tests/fixtures/product-procurement',
);

const PROJECT_ROOT = '/models/procurement';

const fakeSession = (): AcpAgentSession => ({
  start: async () => undefined,
  getSessionId: () => 'test',
  hasSystemPrompt: () => true,
  getConfigOptions: () => [],
  setConfigOption: async () => [],
  subscribeConfigOptions: () => () => undefined,
  prompt: async () => undefined,
  abort: async () => undefined,
  subscribe: () => () => undefined,
  dispose: async () => undefined,
});

const sensorReport = (): SensorReport => ({
  timestamp: '2026-11-11T09:00:00.000Z',
  passed: false,
  blockCount: 0,
  warnCount: 1,
  infoCount: 0,
  issues: [
    {
      issueId: 'audit_key_data:KEY_DATA_DECISION_OWED:1',
      severity: 'warn',
      source: 'audit_key_data',
      code: 'KEY_DATA_DECISION_OWED',
      message:
        '05d382d1-d743-5da3-8985-3f8277790a2c#requested_minor_units 尚未给出提供方结论',
      targetNodeId:
        '05d382d1-d743-5da3-8985-3f8277790a2c#requested_minor_units',
      contextRef: 'b42f9151-623d-5450-b4a0-8d9713d923bf',
    },
  ],
  keyDataSummary: {
    totalItems: 2,
    resolvedCount: 1,
    decisionOwedCount: 1,
    unresolvedItems: [
      { path: '05d382d1-d743-5da3-8985-3f8277790a2c#requested_minor_units' },
    ],
  },
  isStageGateReady: false,
  unavailableSensors: [],
});

it('keeps the packaged modeling instructions aligned with the MCP tool names', () => {
  const evidenceToolNames = Object.values(TOOL_NAMES);
  for (const prompt of [
    STORMING_PROMPT,
    CLARIFICATION_PROMPT,
    STORY_SAMPLE_INSTRUCTIONS,
    WHAT_IF_PROMPT,
    WORKFLOW_PROMPT,
  ]) {
    // Qualified input fields such as forkSource.values.expired_at are not tool calls.
    const modelKeywords = new Set([
      ...ROLE_KINDS,
      ...EVIDENCE_KINDS,
      'plays_role',
      'proof_role',
      'promote_to_confirmation',
      'breach_branch',
      'pre_contract',
      'signed_at',
      'expired_at',
    ]);
    for (const name of prompt.match(/(?<!\.)\b[a-z]+(?:_[a-z]+)+\b/g) ?? [])
      if (!modelKeywords.has(name)) expect(evidenceToolNames).toContain(name);
  }
});

describe('phase 3 control loop', () => {
  it('runs sensors, applies an agent patch and keeps it undoable', async () => {
    const parsed = await readModelDirectory(FIXTURE_ROOT);
    const session = createModelSession({ document: parsed.document });
    const before = session.getDocument();

    const published: SensorReport[] = [];
    const applied: PatchTransaction[] = [];
    const agentSession = fakeSession();
    let captured: AcpAgentSessionOptions | null = null;
    const auditor: EntityCreation = {
      type: 'entity',
      key: 'party.auditor',
      contextRef: 'f1ce3090-1166-55d6-ab37-36bcecda11bd',
      category: 'participant',
      kind: 'party',
      name: 'Auditor',
      label: '审计员',
    };

    const runtime = createAgentRuntime({
      rootPath: PROJECT_ROOT,
      sensors: {
        runFullSensors: async () => ({ report: sensorReport() }),
      },
      resolveLaunchSpec: async () => ({
        agentId: 'builtin',
        launch: { command: process.execPath },
        supportsMcpPassthrough: true,
      }),
      mcpLaunch: {
        command: process.execPath,
        args: ['/test/cli.js', 'mcp', '--stdio', '--bridge'],
      },
      mcpEndpoint: 'http://127.0.0.1:12345/mcp',
      sessionFactory: (options) => {
        captured = options;

        return agentSession;
      },
      transport: {
        publishSessionState: () => undefined,
        publishEvent: () => undefined,
        publishReport: (report) => published.push(report),
        publishPatch: (tx) => {
          applied.push(tx);
        },
      },
    });

    const outcome = await runtime.runSensors([
      'b42f9151-623d-5450-b4a0-8d9713d923bf',
    ]);

    expect(outcome.report.blockCount).toBe(0);
    expect(outcome.report.isStageGateReady).toBe(false);
    expect(published).toEqual([outcome.report]);

    runtime.notifyModelChanged({
      rootPath: PROJECT_ROOT,
      revision: 1,
      document: before,
      baseDocument: before,
    });
    await runtime.warm();
    await runtime.prompt('初始化');

    const currentToken = () => {
      const token = captured?.mcpServers
        .flatMap((server) => ('env' in server ? server.env : []))
        .find(({ name }) => name === MCP_BEARER_TOKEN_ENV)?.value;
      if (!token) throw new Error('Expected a session token');
      return token;
    };
    const readToken = currentToken();
    agentSession.prompt = async () => {
      // Switching from inspection to writing starts a new MCP session.
      expect(runtime.ownsToken(readToken)).toBe(false);
      const appliedResult = await runtime.requestSessionPatch(
        {
          operator: 'upsert_entities',
          rationale: '补一个审计员参与方',
          command: {
            operator: 'upsert_entities',
            input: {
              entities: [
                {
                  key: auditor.key,
                  name: auditor.name,
                  label: auditor.label,
                  category: 'participant',
                  kind: auditor.kind,
                  contextRef: auditor.contextRef,
                },
              ],
            },
          },
          baseline: before,
        },
        currentToken(),
      );
      expect(appliedResult.success).toBe(true);
    };
    await runtime.prompt('补一个审计员参与方', undefined, 1);
    // No renderer has applied the patch yet, but the main turn has finished.
    expect(session.getDocument()).toBe(before);
    expect(applied).toHaveLength(1);
    const [tx] = applied;
    if (!tx) throw new Error('Expected a committed transaction');
    session.applyCommittedTransaction(tx);
    expect(
      session.getDocument().entities.some((e) => e.key === auditor.key),
    ).toBe(true);

    session.undo();
    expect(session.getDocument()).toEqual(before);

    const sensorResult = await runtime.handleMcpRead(
      { method: 'run_sensors' },
      { sessionToken: currentToken() },
    );

    expect(sensorResult).toMatchObject({
      value: { blockCount: 0, isStageGateReady: false },
    });
    expect(published.length).toBeGreaterThanOrEqual(2);

    runtime.dispose();
  });

  it('checks the same project without an interpreter', async () => {
    const engine = createSensorsEngine();

    const outcome = await engine.runFullSensors({ modelRoot: FIXTURE_ROOT });

    expect(outcome.report.unavailableSensors).toEqual([]);
    expect(outcome.report.blockCount).toBe(0);
    expect(outcome.fmCheck?.valid).toBe(true);
    expect(outcome.keyData?.keyDataCount).toBeGreaterThan(0);
  });
});
