import { queryWorkspaceImplementation } from '@evidence/delivery-pipeline';
import { acceptWorkspace } from '../../acceptance.js';
import {
  deliveryVerification,
  planAndDeliver,
  reviewRemovals,
} from '../../delivery.js';
import { EditorError } from '../../editor.js';
import { operationHandler, type SessionHandlers } from '../request.js';

export const deliveryHandlers = {
  'delivery.preview': async (call) => {
    // Rendering a large publication can block the event loop long enough
    // to starve the preview's native comparator pipes and timeout.
    const { session } = call;
    const { document, revision } = call.snapshot;
    try {
      const result = await session.previews.request(
        {
          rootPath: call.root,
          revision,
          document,
          baseDocument: session.baseline,
        },
        call.stories().index,
      );
      call.signal?.throwIfAborted();
      return call.view(result);
    } finally {
      // A failed comparison must not suppress publication of a saved model.
      session.automation?.startInitial();
    }
  },
  'delivery.context': async (call, { params: { target, audience } }) => {
    const snapshot = call.editor.implementationSnapshot(call.snapshot.document);
    return call.view(
      await queryWorkspaceImplementation(
        call.root,
        snapshot.document,
        { target, audience },
        snapshot.sourcePaths,
      ),
    );
  },
  'delivery.diff': async (call) => {
    await call.requireSaved();
    return {
      ...call.view(await reviewRemovals(call.root)),
      sourceDigest: call.editor.state().sourceDigest,
    };
  },
  'delivery.verify': async (call, { params }) => {
    const digest = await call.requireSaved();
    const result = await planAndDeliver(
      call.root,
      { verify: true },
      () => call.editor.state().revision === call.snapshot.revision,
      digest,
      call.session.owner?.publication,
    );
    return {
      ...call.view(deliveryVerification(result, params.strict).data),
      sourceDigest: digest,
    };
  },
  'delivery.export': operationHandler<'delivery.export'>(
    async (call, { params: { confirmRemoval } }) => {
      const digest = await call.requireSavedAtRevision();
      const { revision } = call.snapshot;
      const { plan } = await planAndDeliver(
        call.root,
        { removal: confirmRemoval ? { confirm: confirmRemoval } : undefined },
        () => call.editor.state().revision === revision,
        digest,
        call.session.owner?.publication,
      );
      return {
        data: { stats: plan.stats },
        afterCommit: () => call.session.emit(revision, 'delivered'),
      };
    },
  ),
  'acceptance.run': async (
    call,
    { params: { taskId, target, scope, asOf } },
  ) => {
    const { session, editor, root } = call;
    const { revision } = call.snapshot;
    const sourceDigest = await call.requireSaved();
    const isCurrent = () => {
      const state = editor.state();
      return (
        session.isOpen &&
        state.revision === revision &&
        state.persistedRevision === revision &&
        state.sourceDigest === sourceDigest
      );
    };
    if (!isCurrent())
      throw new EditorError('REVISION_CONFLICT', editor.state().revision);
    return session.startTask(taskId, call.signal, (signal) =>
      acceptWorkspace(root, {
        signal,
        scope,
        asOf,
        targetUrl: target,
        binding: {
          sourceDigest,
          isCurrent,
          publication: session.owner?.publication,
        },
      }),
    );
  },
} satisfies Partial<SessionHandlers>;
