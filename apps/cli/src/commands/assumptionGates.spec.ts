import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it, vi } from 'vitest';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { initializeWorkspace, writeModelDirectory } from '@evidence/model-io';
import { parseRequest, parseResult, state } from '@evidence/protocol';
import { createRuntimeHost } from '@evidence/runtime';
import { checkModel } from '@evidence/runtime/queries';
import { dispatch } from '../router.js';

it('checks current assumptions without blocking local exports or relying on saved metadata', async () => {
  const root = await realpath(
    await mkdtemp(path.join(tmpdir(), 'evidence-strict-')),
  );
  try {
    const model = createProcurementModel();
    const story = createPaymentStory();
    model.stories = [story];
    model.assumptions = (['high', 'medium', 'low'] as const).map((impact) => ({
      id: `assumption.${impact}`,
      type: 'assumption',
      status: 'ai_assumed',
      category: 'rights_direction',
      impact,
      summary: `Decision ${impact}`,
      rationale: 'Terms are not yet confirmed.',
      currentChoice: 'Buyer sends',
      alternatives: [
        {
          id: 'supplier',
          label: 'Supplier sends',
          businessEffect: 'Changes the responsible party.',
        },
      ],
      targetRefs: [{ storyId: story.id, stepId: story.steps[0]!.id }],
    }));
    const workspace = await initializeWorkspace(root, model);
    const run = async (...args: string[]) => {
      const stderr: string[] = [];
      const stdout: string[] = [];
      const code = await dispatch(args, {
        cwd: root,
        color: false,
        stdout: (text) => stdout.push(text),
        stderr: (text) => stderr.push(text),
      });
      return { code, stderr: stderr.join('\n'), stdout: stdout.join('\n') };
    };
    async function compareEntries(
      strict: boolean,
      checkValid: boolean,
      deliveryValid: boolean,
    ) {
      const flags = strict ? ['--strict'] : [];
      const check = await run('check', '--json', ...flags);
      const delivery = await run('export', '--verify', ...flags);
      const host = createRuntimeHost(vi.fn());
      try {
        const { sessionId, revision } = state.parse(
          await host.handle(
            parseRequest('workspace.open', { root, readOnly: true }),
          ),
        );
        const checkRequest = parseRequest('check.run', {
          sessionId,
          revision,
          strict,
        });
        const rpcCheck = parseResult(
          await host.handle(checkRequest),
          checkRequest,
        );
        const deliveryRequest = parseRequest('delivery.verify', {
          sessionId,
          revision,
          strict,
        });
        const rpcDelivery = parseResult(
          await host.handle(deliveryRequest),
          deliveryRequest,
        );
        const checkData = JSON.parse(check.stdout);
        expect(checkData).toEqual(rpcCheck.data);
        expect(checkData.valid).toBe(checkValid);
        expect(check.code).toBe(checkValid ? 0 : 1);
        expect(rpcDelivery.data).toMatchObject({
          valid: deliveryValid,
          pendingAssumptions: checkData.pendingAssumptions,
        });
        expect(delivery.code).toBe(deliveryValid ? 0 : 1);
        return { check, checkData, delivery, deliveryData: rpcDelivery.data };
      } finally {
        await host.shutdown(true);
      }
    }

    expect(await run('export', '--strict')).toMatchObject({
      code: 1,
      stderr: expect.stringContaining('--strict requires --verify'),
    });
    expect(await run('export')).toMatchObject({
      code: 0,
      stderr: expect.stringContaining('WARN ASSUMPTION_UNRESOLVED'),
    });
    const statusFile = path.join(workspace.release, 'delivery-status.json');
    const saved = await readFile(statusFile, 'utf8');
    const savedAssumptions = JSON.parse(saved).pendingAssumptions;
    expect(savedAssumptions).toHaveLength(3);
    const defaultMode = await compareEntries(false, true, true);
    expect(defaultMode.check.stderr).toContain('WARN ASSUMPTION_UNRESOLVED');
    expect(defaultMode.delivery.stderr).toContain('WARN ASSUMPTION_UNRESOLVED');
    expect(defaultMode.checkData.pendingAssumptions).toEqual(savedAssumptions);
    expect(defaultMode.deliveryData).toMatchObject({ differences: [] });
    expect(checkModel(model, undefined, true)).toMatchObject({
      valid: false,
      report: { valid: true },
      modelCheck: { data: { valid: true } },
    });

    const strictMode = await compareEntries(true, false, false);
    expect(strictMode.deliveryData).toMatchObject({ differences: [] });
    expect(strictMode.checkData.pendingAssumptions).toEqual(savedAssumptions);
    const textCheck = await run('check', '--strict');
    expect(textCheck.code).toBe(1);
    expect(textCheck.stdout).toContain(
      'FAILED: unresolved business assumptions',
    );
    for (const command of [strictMode.check, strictMode.delivery, textCheck]) {
      for (const { id, summary, impact } of model.assumptions)
        expect(command.stderr).toContain(
          `ERROR ASSUMPTION_UNRESOLVED: ${id} [${impact}] ${summary} (stories: ${story.id})`,
        );
    }
    expect(await readFile(statusFile, 'utf8')).toBe(saved);

    for (const assumption of model.assumptions)
      assumption.status = 'user_confirmed';
    await writeModelDirectory(workspace.model, model);
    const stale = await compareEntries(true, true, false);
    expect(stale.check.stderr).toBe('');
    expect(stale.delivery.stderr).toContain(
      'MODIFIED: .evidence/delivery/release/delivery-status.json',
    );
    expect(stale.checkData.pendingAssumptions).toEqual([]);
    expect(stale.deliveryData).toMatchObject({
      differences: expect.arrayContaining([
        expect.objectContaining({
          kind: 'modified',
          path: '.evidence/delivery/release/delivery-status.json',
        }),
      ]),
    });

    expect((await run('export')).code).toBe(0);
    const fresh = await compareEntries(true, true, true);
    expect(fresh.delivery.stderr).not.toContain('ASSUMPTION_UNRESOLVED');
    expect(fresh.deliveryData).toMatchObject({
      differences: [],
      pendingAssumptions: [],
    });
    expect(
      JSON.parse(await readFile(statusFile, 'utf8')).pendingAssumptions,
    ).toEqual([]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
