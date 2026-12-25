import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buildDelivery, deliveryStatusFile, openApiFile } from '@evidence/api';
import { createRehearsablePaymentModel } from '@evidence/model-core/testing';
import { initializeWorkspace } from '@evidence/model-io';
import { parseRequest, state, type Method } from '@evidence/protocol';
import { digestBytes } from '@evidence/schema';
import { expect, it } from 'vitest';
import { reviewStoryChanges } from './storyChangeReview.js';
import { createRuntimeHost } from './host.js';

it('compares offline values and rule outcomes against the selected model snapshot', async () => {
  const baseline = createRehearsablePaymentModel();
  const current = structuredClone(baseline);
  const total = current.rules.find(({ id }) => id === 'rule.contract-total')!;
  total.expression = 'contract.quantity * 150';
  const directory = await mkdtemp(path.join(tmpdir(), 'change-review-'));
  try {
    await initializeWorkspace(directory, baseline);
    const review = await reviewStoryChanges(directory, current, baseline);
    expect(review.receipts).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          flowId: 'payment',
          stepRef: 'payment#sign',
          fields: expect.arrayContaining([
            { name: 'total_minor_units', before: 200, after: 300 },
          ]),
        }),
      ]),
    );
    expect(review.contract).toMatchObject({
      kind: 'compared',
      diff: { hasBreakingChanges: false },
    });

    current.stories[0]!.steps[0]!.expect = { '$["total_minor_units"]': 200 };
    const failure = await reviewStoryChanges(directory, current, baseline);
    expect(failure.readiness).toMatchObject({
      before: {
        kind: 'ready',
        flows: [{ storyId: 'payment', fullyReady: true }],
      },
      after: {
        kind: 'ready',
        flows: [
          {
            storyId: 'payment',
            fullyReady: false,
            steps: expect.arrayContaining([
              expect.objectContaining({
                stepKey: 'payment#sign',
                ownGaps: expect.arrayContaining([
                  expect.objectContaining({
                    kind: 'rule_failure',
                    ruleFailure: {
                      ruleId: total.id,
                      values: { actual: 200, expected: 300 },
                    },
                  }),
                ]),
              }),
            ]),
          },
        ],
      },
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it('resolves a checkpoint independently of the opening model and checks revision', async () => {
  const document = createRehearsablePaymentModel();
  const root = await mkdtemp(path.join(tmpdir(), 'change-review-rpc-'));
  const host = createRuntimeHost(() => undefined);
  const call = (method: Method, params: unknown) =>
    host.handle(parseRequest(method, params));
  try {
    await initializeWorkspace(root, document);
    const { sessionId, revision } = state.parse(
      await call('workspace.open', { root }),
    );
    await call('model.apply', {
      sessionId,
      expectedRevision: revision,
      operationId: 'rename-model',
      operator: 'update_model_manifest',
      input: { name: '检查点中的付款模型' },
    });
    const checkpoint = (await call('checkpoint.create', {
      sessionId,
      expectedRevision: revision + 1,
      operationId: 'save-checkpoint',
    })) as { checkpointId: string };
    const query = { sessionId, revision: revision + 1 };
    const byCheckpoint = await call('story.reviewChanges', {
      ...query,
      baseline: {
        kind: 'checkpoint',
        checkpointId: checkpoint.checkpointId,
        position: 'after',
      },
    });
    expect(byCheckpoint).toMatchObject({
      data: { contract: { kind: 'compared', diff: { details: {} } } },
    });
    const byOpening = await call('story.reviewChanges', {
      ...query,
      baseline: { kind: 'opening' },
    });
    expect(byOpening).not.toEqual(byCheckpoint);
    await expect(
      call('story.reviewChanges', {
        ...query,
        revision,
        baseline: { kind: 'opening' },
      }),
    ).rejects.toThrow('REVISION_CONFLICT');
  } finally {
    await host.shutdown(true);
    await rm(root, { recursive: true, force: true });
  }
});

it('uses the verified published release and identifies removed operations', async () => {
  const baseline = createRehearsablePaymentModel();
  const current = structuredClone(baseline);
  current.stories = [];
  const directory = await mkdtemp(
    path.join(tmpdir(), 'change-review-breaking-'),
  );
  try {
    const workspace = await initializeWorkspace(directory, baseline);
    const contract = buildDelivery(baseline, undefined, () => false).openapi;
    const { path: file, content } = openApiFile(contract);
    const digest = digestBytes(content);
    await mkdir(workspace.release, { recursive: true });
    await writeFile(path.join(workspace.release, file), content);
    await writeFile(
      path.join(workspace.release, deliveryStatusFile),
      JSON.stringify({
        status: 'synced',
        modelId: baseline.manifest.id,
        outputs: { [file]: digest },
      }),
    );
    const result = await reviewStoryChanges(directory, current, undefined);
    expect(result.contract).toMatchObject({
      kind: 'compared',
      diff: {
        baseModelDigest: digest,
        hasBreakingChanges: true,
        changes: expect.arrayContaining([
          expect.objectContaining({ level: 3 }),
        ]),
      },
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
it('reports a missing published contract independently of the model baseline', async () => {
  const document = createRehearsablePaymentModel();
  const directory = await mkdtemp(
    path.join(tmpdir(), 'change-review-published-'),
  );
  try {
    await initializeWorkspace(directory, document);
    const result = await reviewStoryChanges(directory, document, undefined);
    expect(result).toEqual({
      contract: {
        kind: 'unavailable',
        message: '此工作区没有已发布的 OpenAPI 契约。',
      },
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
