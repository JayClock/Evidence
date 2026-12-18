import { describe, expect, it, vi } from 'vitest';
import { createProcurementModel } from '@evidence/model-core/testing';

import { createInProcessMcpSession } from './inProcessMcpSession.js';

const modelRoot = '/repo/.evidence/model';
const setup = (
  options: Partial<Parameters<typeof createInProcessMcpSession>[0]> = {},
) => createInProcessMcpSession({ rootPath: '/repo', modelRoot, ...options });

describe('MCP diagnostics', () => {
  it('reads saved sources without a snapshot and projects key data from the same sensor run', async () => {
    const needsDecision = [
      { path: '9f790b4d-f91f-59f1-afa0-5408679f49dd#penalty_amount' },
    ];
    const derived = [{ path: '9f790b4d-f91f-59f1-afa0-5408679f49dd#total' }];
    const keyData = {
      keyDataCount: 5,
      counts: { 'contract-term': 2, 'needs-decision': 1 },
      needsDecision,
      derived,
      note: '待决清单',
    };
    const report = { issues: [], keyDataSummary: { decisionOwedCount: 1 } };
    const runFullSensors = vi.fn(async () => ({ report, keyData }) as never);
    const { client } = setup({ sensors: { runFullSensors } });
    const scope = 'e0d0675e-06b3-5915-af89-0107287723fe';

    await expect(
      client.readModelDiagnostics({
        method: 'run_sensors',
        scope,
        includeKeyDataDetails: true,
      }),
    ).resolves.toEqual({
      value: { ...report, keyDataAudit: { producedBy: 'native', ...keyData } },
    });
    expect(runFullSensors).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        modelRoot,
        document: undefined,
        scopeRefs: [scope],
      }),
    );
    await expect(
      client.readModelDiagnostics({ method: 'run_sensors' }),
    ).resolves.toEqual({ value: report });
  });

  it('distinguishes an unavailable audit from an empty audit and propagates sensor failures', async () => {
    const runFullSensors = vi.fn(async () => ({ report: {} }) as never);
    const { client } = setup({ sensors: { runFullSensors } });
    const request = {
      method: 'run_sensors',
      includeKeyDataDetails: true,
    } as const;
    await expect(client.readModelDiagnostics(request)).resolves.toMatchObject({
      value: {
        keyDataAudit: {
          producedBy: 'unavailable',
          note: expect.stringContaining('不可用'),
        },
      },
    });
    runFullSensors.mockRejectedValueOnce(new Error('unreadable model'));
    await expect(client.readModelDiagnostics(request)).rejects.toThrow(
      'unreadable model',
    );
  });

  it('refreshes the live sensor report only when requested and does not apply proposed patches', async () => {
    const document = createProcurementModel();
    const runFullSensors = vi.fn(async () => ({ report: {} }) as never);
    const session = setup({
      initial: { document, revision: 3 },
      sensors: { runFullSensors },
    });
    const request = {
      method: 'get_api_diff',
      proposedPatches: [
        { op: 'replace', path: '/manifest/name', value: 'Proposed' },
      ],
    } as const;
    const baseline = await session.client.readModelDiagnostics({
      ...request,
      proposedPatches: [...request.proposedPatches],
    });
    expect(baseline.value).toEqual({
      summary: expect.any(Object),
      diff: expect.any(Object),
      issues: expect.any(Array),
    });
    expect(runFullSensors).not.toHaveBeenCalled();
    await expect(
      session.client.readModelDiagnostics({
        ...request,
        proposedPatches: [...request.proposedPatches],
        refreshSensors: true,
      }),
    ).resolves.toEqual(baseline);
    expect(runFullSensors).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ document }),
    );
    expect(session.latestReport()).toMatchObject({ documentRevision: 3 });
    expect(session.snapshot()).toEqual({ document, revision: 3 });
  });

  it('can keep delivery gates on saved sources even with a live snapshot', async () => {
    const checkStageGate = vi.fn(async () => ({
      passed: true,
      target: 'api' as const,
      scopeRefs: [],
      errors: [],
    }));
    const runFullSensors = vi.fn();
    const { client } = setup({
      initial: { document: createProcurementModel(), revision: 1 },
      stageGateUsesSavedSources: true,
      sensors: { checkStageGate, runFullSensors },
    });
    await expect(client.runStageGate({ target: 'api' })).resolves.toEqual({
      passed: true,
      exitCode: 0,
      blockingReasons: [],
    });
    expect(checkStageGate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        modelRoot,
        document: undefined,
        scopeRefs: 'manifest',
      }),
    );
    checkStageGate.mockRejectedValueOnce(new Error('stage gate crashed'));
    await expect(client.runStageGate({ target: 'api' })).resolves.toEqual({
      passed: false,
      exitCode: 1,
      blockingReasons: ['stage gate crashed'],
    });
  });
});
