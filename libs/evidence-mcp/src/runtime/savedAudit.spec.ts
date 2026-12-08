import { describe, expect, it } from 'vitest';

import { createInProcessMcpSession } from './inProcessMcpSession.js';

const createMcpSensorService = ({
  createEngine,
}: {
  createEngine: () => NonNullable<
    Parameters<typeof createInProcessMcpSession>[0]['sensors']
  >;
}) =>
  createInProcessMcpSession({
    rootPath: '/repo',
    modelRoot: '/repo/.evidence/model',
    sensors: createEngine(),
    auditSavedSources: true,
  }).client;

const engineThat = (outcome: {
  keyData?: unknown;
  error?: Error;
  gate?: unknown;
  gateError?: Error;
}) => ({
  runFullSensors: async () => {
    if (outcome.error !== undefined) {
      throw outcome.error;
    }

    return { report: {}, keyData: outcome.keyData };
  },
  checkStageGate: async () => {
    if (outcome.gateError !== undefined) {
      throw outcome.gateError;
    }

    return outcome.gate;
  },
});

describe('saved MCP audit reads', () => {
  it('projects the audit report the pinned checker produced', async () => {
    const service = createMcpSensorService({
      createEngine: () =>
        engineThat({
          keyData: {
            keyDataCount: 5,
            counts: { 'contract-term': 2, 'needs-decision': 1 },
            needsDecision: [
              { path: '9f790b4d-f91f-59f1-afa0-5408679f49dd#penalty_amount' },
            ],
            note: '待决清单',
          },
        }) as never,
    });

    await expect(service.getKeyDataAudit()).resolves.toMatchObject({
      producedBy: 'native',
      keyDataCount: 5,
      counts: { 'contract-term': 2 },
      note: '待决清单',
    });
  });

  it('reports the audit as unavailable instead of empty when the model cannot be read', async () => {
    const service = createMcpSensorService({
      createEngine: () =>
        engineThat({ error: new Error('unreadable model') }) as never,
    });

    const audit = await service.getKeyDataAudit();

    expect(audit.producedBy).toBe('unavailable');
    expect(audit.keyDataCount).toBe(0);
    expect(audit.note).toContain('不可用');
  });

  it('maps a gate verdict and closes it on failure', async () => {
    const passing = createMcpSensorService({
      createEngine: () =>
        engineThat({
          gate: { passed: true, target: 'api', errors: [] },
        }) as never,
    });
    const failing = createMcpSensorService({
      createEngine: () =>
        engineThat({ gateError: new Error('stage gate crashed') }) as never,
    });

    await expect(passing.runStageGate({ target: 'api' })).resolves.toEqual({
      passed: true,
      exitCode: 0,
      blockingReasons: [],
    });

    await expect(
      failing.runStageGate({ target: 'api' }),
    ).resolves.toMatchObject({
      passed: false,
      exitCode: 1,
      blockingReasons: ['stage gate crashed'],
    });
  });
});
