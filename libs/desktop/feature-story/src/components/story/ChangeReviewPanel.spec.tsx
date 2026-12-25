import type {
  EvidenceStoryApi,
  StoryChangeReviewResult,
} from '@evidence/desktop-contracts/story';
import { createRehearsablePaymentModel } from '@evidence/model-core/testing';
import { createModelSession } from '@evidence/model-session';
import { chooseOption } from '@evidence/desktop-testing/select';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import {
  deferredStoryRead,
  storyQueryTestProvider,
} from '../../../test-support/storyQueryProvider';
import { ChangeReviewPanel } from './ChangeReviewPanel';

it('compares the selected version and ignores a slower result for the previous selection', async () => {
  const opening = createRehearsablePaymentModel();
  const current = structuredClone(opening);
  const session = createModelSession({ document: opening });
  session.captureCheckpoint('payment-edit');
  const initial = deferredStoryRead<StoryChangeReviewResult>();
  const selected = deferredStoryRead<StoryChangeReviewResult>();
  const review = vi
    .fn<EvidenceStoryApi['reviewChanges']>()
    .mockReturnValueOnce(initial.promise)
    .mockReturnValueOnce(selected.promise);
  render(
    <ChangeReviewPanel
      openingDocument={opening}
      checkpoints={session.getCheckpoints()}
      document={current}
      handle="test-handle"
      rootPath="/payment"
      revision={4}
      review={review}
      onOpen={() => undefined}
    />,
    { wrapper: storyQueryTestProvider() },
  );
  fireEvent.click(screen.getByRole('button', { name: '变更与回归' }));
  expect(screen.getByRole('dialog', { name: '变更与回归' })).toBeVisible();
  const select = screen.getByLabelText('选择基线');
  await act(async () => undefined);
  expect(review).toHaveBeenNthCalledWith(1, {
    rootPath: '/payment',
    revision: 4,
    baseline: { kind: 'opening' },
  });
  chooseOption(select, /检查点 · 变更后/);
  await act(async () => undefined);
  expect(review).toHaveBeenNthCalledWith(2, {
    rootPath: '/payment',
    revision: 4,
    baseline: {
      kind: 'checkpoint',
      checkpointId: 'payment-edit',
      position: 'after',
    },
  });
  await act(async () => {
    selected.resolve({
      contract: { kind: 'unavailable', message: '检查点无法生成契约' },
    });
    initial.resolve({
      contract: { kind: 'unavailable', message: '打开时契约无法生成' },
    });
  });
  expect(screen.getByText(/检查点无法生成契约/)).toBeVisible();
  expect(screen.queryByText(/打开时契约无法生成/)).toBeNull();
});
