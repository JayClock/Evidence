import { projectModelStories } from '@evidence/model-core';
import { analyzeStoryDeleteImpact } from '@evidence/model-session';
import {
  listBusinessCounterexamples,
  runBusinessCounterexamples,
  saveBusinessCounterexample,
} from '../../businessCounterexamples.js';
import { runJourney, simulateStory } from '../../simulation.js';
import { reviewStoryChanges } from '../../storyChangeReview.js';
import type { SessionHandlers } from '../request.js';

export const storyHandlers = {
  'story.compare': (call, { params: { flowId, variantId, checkpointId } }) => {
    const { document, checkpoints } = call.snapshot;
    const project = (doc: typeof document, targetFlowId: string) =>
      projectModelStories(doc, { targetFlowId }).selected?.projection;
    if (checkpointId) {
      const checkpoint = checkpoints.find((c) => c.turnId === checkpointId);
      if (!checkpoint) throw Error('CHECKPOINT_NOT_FOUND');
      return call.view({
        before: project(checkpoint.beforeDocument, flowId),
        after: project(checkpoint.afterDocument, flowId),
      });
    }
    if (!variantId) throw Error('INVALID_PARAMS');
    return call.view({
      before: project(document, flowId),
      after: project(document, variantId),
    });
  },
  'story.reviewChanges': async (call, { params: { baseline } }) => {
    const { document, checkpoints } = call.snapshot;
    let baselineDocument;
    if (baseline.kind === 'opening') baselineDocument = call.session.baseline;
    if (baseline.kind === 'checkpoint') {
      const checkpoint = checkpoints.find(
        (item) => item.turnId === baseline.checkpointId,
      );
      if (!checkpoint) throw Error('CHECKPOINT_NOT_FOUND');
      baselineDocument =
        baseline.position === 'before'
          ? checkpoint.beforeDocument
          : checkpoint.afterDocument;
    }
    const result = await reviewStoryChanges(
      call.root,
      document,
      baselineDocument,
    );
    call.signal?.throwIfAborted();
    call.assertCurrentRevision();
    return call.view(result);
  },
  'story.deleteImpact': (call, { params }) =>
    call.view(
      analyzeStoryDeleteImpact(call.snapshot.document, params.storyId, params),
    ),
  'story.step': (call, { params }) =>
    call.view(call.stories().step(params.flowId, params.stepRef)),
  'story.read': (call, { params }) =>
    call.view(call.stories().read(params.flowId)),
  'story.simulate': (call, { params: { flowId, changes } }) => {
    const { stepRef, triggerId } = changes;
    if (
      typeof stepRef !== 'string' ||
      (triggerId !== undefined && typeof triggerId !== 'string')
    )
      throw Error('INVALID_PARAMS');
    return call.view(
      simulateStory(
        call.root,
        call.snapshot.document,
        flowId,
        stepRef,
        triggerId,
      ),
    );
  },
  'story.counterexamples': (call) =>
    call.view({ cases: listBusinessCounterexamples(call.root) }),
  'story.saveCounterexample': async (call, { params }) => {
    if (call.snapshot.readOnly) throw Error('READ_ONLY');
    return call.view(
      await saveBusinessCounterexample(call.root, call.stories(), params),
    );
  },
  'story.runCounterexamples': (call, { params }) =>
    call.view({
      results: runBusinessCounterexamples(call.root, call.stories(), params.id),
    }),
  'journey.run': (call, { params }) =>
    call.view(runJourney(call.root, call.snapshot.document, params.flowId)),
} satisfies Partial<SessionHandlers>;
