import { mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import { initializeWorkspace, writeModelDirectory } from '@evidence/model-io';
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
    const check = await run('check', '--json');
    expect(check).toMatchObject({
      code: 0,
      stderr: expect.stringContaining('WARN ASSUMPTION_UNRESOLVED'),
    });
    expect(JSON.parse(check.stdout)).toMatchObject({
      valid: true,
      pendingAssumptions: JSON.parse(saved).pendingAssumptions,
    });
    expect(await run('export', '--verify')).toMatchObject({
      code: 0,
      stderr: expect.stringContaining('WARN ASSUMPTION_UNRESOLVED'),
    });
    for (const args of [['check'], ['export', '--verify']]) {
      const failed = await run(...args, '--strict');
      expect(failed.code).toBe(1);
      for (const { id, summary, impact } of model.assumptions)
        expect(failed.stderr).toContain(
          `ERROR ASSUMPTION_UNRESOLVED: ${id} [${impact}] ${summary} (stories: ${story.id})`,
        );
    }
    expect(await readFile(statusFile, 'utf8')).toBe(saved);
    for (const assumption of model.assumptions)
      assumption.status = 'user_confirmed';
    await writeModelDirectory(workspace.model, model);
    expect(await run('check', '--strict')).toMatchObject({
      code: 0,
      stderr: '',
    });
    expect(await run('export', '--verify', '--strict')).toMatchObject({
      code: 1,
      stderr: expect.stringContaining(
        'MODIFIED: .evidence/delivery/release/delivery-status.json',
      ),
    });
    expect((await run('export')).code).toBe(0);
    expect(await run('export', '--verify', '--strict')).toMatchObject({
      code: 0,
      stderr: expect.not.stringContaining('ASSUMPTION_UNRESOLVED'),
    });
    expect(
      JSON.parse(await readFile(statusFile, 'utf8')).pendingAssumptions,
    ).toEqual([]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
