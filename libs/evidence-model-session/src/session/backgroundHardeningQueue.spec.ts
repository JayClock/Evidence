import { expect, it, vi } from 'vitest';
import {
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import type { Assumption } from '@evidence/schema';
import {
  createBackgroundHardeningQueue,
  pendingHardeningJobs,
  type HardeningRunResult,
} from './backgroundHardeningQueue.js';
import { createModelSession } from './createModelSession.js';

function setup() {
  const document = createProcurementModel();
  const story = createPaymentStory();
  document.stories = [story];
  const assumption: Assumption = {
    id: 'assumption.signing',
    type: 'assumption',
    category: 'pre_contract_boundary',
    impact: 'high',
    status: 'ai_assumed',
    summary: '签署即时生效',
    rationale: '材料未列生效条件',
    currentChoice: '双方签署即生效',
    alternatives: [
      {
        id: 'after-payment',
        label: '付款后生效',
        businessEffect: '签署和生效分时',
      },
    ],
    targetRefs: [{ storyId: story.id, stepId: story.steps[0]!.id }],
  };
  document.assumptions = [assumption];
  const session = createModelSession({ document });
  const decide = (action: 'confirm' | 'reopen') =>
    session.dispatch({
      operator: 'resolve_assumptions',
      input: { resolutions: [{ id: assumption.id, action }] },
    });
  return { session, story, decide };
}

it('keeps a signing revision stable when parsing supplies the keyData default', () => {
  const { session, story, decide } = setup();
  decide('confirm');
  const document = structuredClone(session.getDocument());
  const contract = document.entities.find(
    ({ id }) => id === story.steps[0]!.workObjectRef,
  )!;
  const quantity = contract.attributes!.find(
    ({ name }) => name === 'quantity',
  )!;
  delete quantity.keyData;
  const revision = () => pendingHardeningJobs(document)[0]!.baseRevision;
  const original = revision();
  quantity.keyData = false;
  expect(revision()).toBe(original);
  quantity.keyData = true;
  expect(revision()).not.toBe(original);
});

it('queues only after local confirmation and discards a worker answer after reopening', async () => {
  const { session, story, decide } = setup();
  const completion = Promise.withResolvers<HardeningRunResult>();
  const run = vi.fn(() => completion.promise);
  const active = vi.fn();
  const worker = createBackgroundHardeningQueue(session, run, active);
  expect(run).not.toHaveBeenCalled();
  decide('confirm');
  await vi.waitFor(() => expect(run).toHaveBeenCalledTimes(1));
  expect(session.getCheckpoints()[0]?.changes.assumptionDelta).toMatchObject([
    { before: 'ai_assumed', after: 'user_confirmed' },
  ]);
  decide('reopen');
  completion.resolve({ ok: true, engineering: {} });
  await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith());
  expect(session.getDocument().stories[0]?.deliveryRevisions).toBeUndefined();
  expect(pendingHardeningJobs(session.getDocument())).toEqual([]);
  expect(session.getDocument().stories[0]?.steps).toEqual(story.steps);
  worker.dispose();
});

it('accepts a validated scoped edit across an unrelated write and rejects scope expansion', () => {
  const { session, story, decide } = setup();
  decide('confirm');
  const job = pendingHardeningJobs(session.getDocument())[0]!;
  session.dispatch({
    operator: 'update_model_manifest',
    input: { name: '采购模型' },
  });
  const before = session.getDocument();
  expect(() =>
    session.dispatch({
      operator: 'harden_subgraph_to_l2',
      input: {
        ...job,
        engineering: {
          rules: [{ id: 'rule.unapproved', patch: { expression: 'true' } }],
        },
      },
    }),
  ).toThrow('局部硬化修改超出');
  expect(session.getDocument()).toBe(before);
  session.dispatch({
    operator: 'harden_subgraph_to_l2',
    input: { ...job, engineering: {} },
  });
  expect(
    session.getDocument().stories[0]?.deliveryRevisions?.[job.stepId],
  ).toBe(job.baseRevision);
  expect(session.getDocument().stories[0]?.steps).toEqual(story.steps);
  expect(session.getDocument().manifest.name).toBe('采购模型');
});

it('reports the failing revision, retains all gaps and commits only a successful retry', async () => {
  const { session, decide } = setup();
  decide('confirm');
  const job = pendingHardeningJobs(session.getDocument())[0]!;
  const gaps = ['rule.deposit: invalid sample', 'missing payment'];
  const run = vi
    .fn<() => Promise<HardeningRunResult>>()
    .mockResolvedValueOnce({ ok: false, reason: gaps[0]!, gaps })
    .mockRejectedValueOnce(new Error('IPC disconnected'))
    .mockResolvedValue({ ok: true, engineering: {} });
  const failed = vi.fn();
  const worker = createBackgroundHardeningQueue(session, run, vi.fn(), failed);
  await vi.waitFor(() =>
    expect(failed).toHaveBeenCalledWith({ job, reason: gaps[0], gaps }),
  );
  expect(pendingHardeningJobs(session.getDocument())).toEqual([job]);
  worker.retry();
  await vi.waitFor(() =>
    expect(failed).toHaveBeenLastCalledWith(
      expect.objectContaining({ job, reason: 'IPC disconnected' }),
    ),
  );
  worker.retry();
  await vi.waitFor(() =>
    expect(pendingHardeningJobs(session.getDocument())).toEqual([]),
  );
  expect(failed).toHaveBeenCalledTimes(2);
  worker.dispose();
});

it('discards a failure from a revision reopened during validation', async () => {
  const { session, decide } = setup();
  decide('confirm');
  const result = Promise.withResolvers<HardeningRunResult>();
  const failed = vi.fn();
  const active = vi.fn();
  const worker = createBackgroundHardeningQueue(
    session,
    () => result.promise,
    active,
    failed,
  );
  decide('reopen');
  result.resolve({ ok: false, reason: 'obsolete failure' });
  await vi.waitFor(() => expect(active).toHaveBeenLastCalledWith());
  expect(failed).not.toHaveBeenCalled();
  worker.dispose();
});
