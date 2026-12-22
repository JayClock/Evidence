import {
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { assertEvent, assign, createActor, setup } from 'xstate';
import { storyProjectionStepKey, type StoryScene } from '@evidence/model-core';
import type {
  StoryReviewComment,
  StoryReviewFocus,
} from '@evidence/desktop-contracts/agentIpc';

export interface QueuedComment {
  id: number;
  version: number;
  flowId: string;
  stepKey?: string;
  comment: StoryReviewComment;
}

export type ValidateComments = (
  focus: StoryReviewFocus,
  items?: readonly Pick<QueuedComment, 'stepKey'>[],
) => { focus?: StoryReviewFocus; invalid: number[] };

export interface StoryCommentBatch {
  id: string;
  focus: StoryReviewFocus;
  items: readonly QueuedComment[];
  validate: ValidateComments;
}

export interface StoryCommentListPosition {
  commentId: number;
  offset: number;
}

export type StoryCommentStageResult =
  | { accepted: true; onListExited?: () => void }
  | { accepted: false; reason: string };

export type StageStoryComments = (
  batch: StoryCommentBatch,
) => StoryCommentStageResult;

type EditTarget = {
  flowId: string;
  scene: StoryScene;
  fieldName?: string;
  direct: boolean;
};
interface EditDraft extends EditTarget {
  key: string;
  id: number;
  version: number;
  text: string;
}

interface PreparedDraft {
  workspace: string;
  batch: StoryCommentBatch;
  revision: number;
  text: string;
}

type PreparedBatch = {
  batch?: StoryCommentBatch;
  invalid: readonly QueuedComment[];
};
type SendResult = 'stale' | 'failed' | 'committed';

type Submission =
  | { kind: 'queued'; batch: StoryCommentBatch }
  | { kind: 'direct'; draft: EditDraft };

export interface StoryReviewComments {
  queue: readonly QueuedComment[];
  draft?: PreparedDraft;
  subscribe: (listener: () => void) => () => void;
  isSending: () => boolean;
  getFailedDirectDraftId: () => number | undefined;
  forFlow: (flowId?: string | null) => readonly QueuedComment[];
  add: (flowId: string, comment: StoryReviewComment, stepKey?: string) => void;
  remove: (id: number) => void;
  update: (id: number, text: string) => void;
  editorForFlow: (flowId?: string | null) => EditDraft | undefined;
  openEditor: (target: EditTarget) => void;
  edit: (key: string, text: string) => void;
  closeEditor: (key: string) => void;
  saveEditor: (key: string) => void;
  submitDirect: (
    key: string,
    validate: ValidateComments,
    send: (focus: StoryReviewFocus) => Promise<boolean>,
  ) => Promise<void>;
  prepare: (flowId: string, validate: ValidateComments) => PreparedBatch;
  stage: (batch: StoryCommentBatch, revision: number, text: string) => boolean;
  dismiss: (batchId?: string) => void;
  submit: (
    batchId: string,
    revision: number,
    send: () => Promise<boolean>,
  ) => Promise<SendResult>;
}

type Event =
  | { type: 'add'; item: Omit<QueuedComment, 'id' | 'version'> }
  | { type: 'remove'; id: number }
  | { type: 'editQueued'; id: number; text: string }
  | { type: 'openEditor'; target: EditTarget }
  | { type: 'edit'; key: string; text: string }
  | { type: 'closeEditor' | 'saveEditor'; key: string }
  | { type: 'stage'; draft: PreparedDraft }
  | { type: 'dismiss'; batchId?: string }
  | { type: 'send'; submission: Submission }
  | { type: 'committed' | 'failed'; attempt: number }
  | { type: 'invalidDirect'; id: number }
  | { type: 'unbind' };

function commentFromDraft(draft: EditDraft): QueuedComment {
  const { id, version, flowId, scene, fieldName, text } = draft;
  return {
    id,
    version,
    flowId,
    stepKey: storyProjectionStepKey(scene),
    comment: {
      storyId: scene.storyId,
      stepId: scene.stepId,
      stepSequence: scene.stepIndex,
      workObjectRef: scene.activity.workObject.entityId,
      fieldName,
      comment: text.trim(),
    },
  };
}

const reviewCommentsMachine = setup({
  types: {
    context: {} as {
      queue: readonly QueuedComment[];
      editors: ReadonlyMap<string, EditDraft>;
      activeEditorKeys: ReadonlyMap<string, string>;
      nextItem: number;
      attempt: number;
      draft?: PreparedDraft;
      submission?: Submission;
      failedDirectDraftId?: number;
    },
    events: {} as Event,
  },
  actions: {
    stage: assign({
      draft: ({ event }) => {
        assertEvent(event, 'stage');
        return event.draft;
      },
    }),
    clearDraft: assign({ draft: undefined }),
    startSend: assign(({ context, event }) => {
      assertEvent(event, 'send');
      return {
        submission: event.submission,
        attempt: context.attempt + 1,
        failedDirectDraftId:
          event.submission.kind === 'direct'
            ? undefined
            : context.failedDirectDraftId,
      };
    }),
    settle: assign(({ context }) => {
      const { submission, draft, editors, queue } = context;
      if (submission?.kind === 'queued') {
        const versions = new Map(
          submission.batch.items.map(({ id, version }) => [id, version]),
        );
        return {
          queue: queue.filter(
            ({ id, version }) => versions.get(id) !== version,
          ),
          draft: draft?.batch.id === submission.batch.id ? undefined : draft,
        };
      }
      if (submission?.kind === 'direct') {
        const { key, id, version } = submission.draft;
        const current = editors.get(key);
        if (current?.id !== id || current.version !== version) return {};
        const remaining = new Map(editors);
        remaining.delete(key);
        return { editors: remaining };
      }
      return {};
    }),
    markFailure: assign({
      failedDirectDraftId: ({ context }) =>
        context.submission?.kind === 'direct'
          ? context.submission.draft.id
          : context.failedDirectDraftId,
    }),
    clearSubmission: assign({ submission: undefined }),
  },
  guards: {
    hasDraft: ({ context }) => !!context.draft,
    draftMatches: ({ context, event }) =>
      event.type === 'dismiss' &&
      (event.batchId === undefined ||
        context.draft?.batch.id === event.batchId),
    isReceipt: ({ context, event }) =>
      (event.type === 'committed' || event.type === 'failed') &&
      context.attempt === event.attempt,
  },
}).createMachine({
  id: 'story-review-comments',
  initial: 'idle',
  context: {
    queue: [],
    editors: new Map(),
    activeEditorKeys: new Map(),
    nextItem: 0,
    attempt: 0,
  },
  on: {
    add: {
      actions: assign(({ context, event }) => ({
        queue: [
          ...context.queue,
          { ...event.item, id: context.nextItem, version: 0 },
        ],
        nextItem: context.nextItem + 1,
      })),
    },
    remove: {
      actions: assign({
        queue: ({ context, event }) =>
          context.queue.filter(({ id }) => id !== event.id),
      }),
    },
    editQueued: {
      actions: assign({
        queue: ({ context, event }) =>
          context.queue.map((item) =>
            item.id === event.id
              ? {
                  ...item,
                  version: item.version + 1,
                  comment: { ...item.comment, comment: event.text },
                }
              : item,
          ),
      }),
    },
    openEditor: {
      actions: assign(({ context, event }) => {
        const { flowId, scene, fieldName } = event.target;
        const key = JSON.stringify([
          flowId,
          storyProjectionStepKey(scene),
          fieldName,
        ]);
        const previous = context.editors.get(key);
        return {
          nextItem: previous ? context.nextItem : context.nextItem + 1,
          editors: new Map(context.editors).set(key, {
            ...event.target,
            key,
            id: previous?.id ?? context.nextItem,
            version: previous ? previous.version + 1 : 0,
            text: previous?.text ?? '',
          }),
          activeEditorKeys:
            context.activeEditorKeys.get(flowId) === key
              ? context.activeEditorKeys
              : new Map(context.activeEditorKeys).set(flowId, key),
          failedDirectDraftId:
            context.failedDirectDraftId === previous?.id
              ? undefined
              : context.failedDirectDraftId,
        };
      }),
    },
    edit: {
      actions: assign(({ context, event }) => {
        const draft = context.editors.get(event.key);
        return draft
          ? {
              editors: new Map(context.editors).set(event.key, {
                ...draft,
                text: event.text,
                version: draft.version + 1,
              }),
            }
          : {};
      }),
    },
    closeEditor: {
      actions: assign({
        editors: ({ context, event }) => {
          const editors = new Map(context.editors);
          editors.delete(event.key);
          return editors;
        },
      }),
    },
    saveEditor: {
      actions: assign(({ context, event }) => {
        const draft = context.editors.get(event.key);
        if (
          !draft?.text.trim() ||
          context.queue.reduce(
            (count, { flowId }) => count + Number(flowId === draft.flowId),
            0,
          ) >= 50
        )
          return {};
        const editors = new Map(context.editors);
        editors.delete(event.key);
        return { editors, queue: [...context.queue, commentFromDraft(draft)] };
      }),
    },
    invalidDirect: {
      actions: assign({ failedDirectDraftId: ({ event }) => event.id }),
    },
    unbind: {
      target: '.idle',
      actions: [
        'clearDraft',
        'clearSubmission',
        assign({ failedDirectDraftId: undefined }),
      ],
    },
  },
  states: {
    idle: {
      on: {
        stage: { target: 'prepared', actions: 'stage' },
        send: { target: 'sending', actions: 'startSend' },
      },
    },
    prepared: {
      on: {
        stage: { actions: 'stage' },
        dismiss: {
          guard: 'draftMatches',
          target: 'idle',
          actions: 'clearDraft',
        },
        send: { target: 'sending', actions: 'startSend' },
      },
    },
    sending: {
      on: {
        dismiss: { guard: 'draftMatches', actions: 'clearDraft' },
        committed: {
          guard: 'isReceipt',
          target: 'resuming',
          actions: ['settle', 'clearSubmission'],
        },
        failed: {
          guard: 'isReceipt',
          target: 'resuming',
          actions: ['markFailure', 'clearSubmission'],
        },
      },
    },
    resuming: {
      always: [{ guard: 'hasDraft', target: 'prepared' }, { target: 'idle' }],
    },
  },
});

export function useStoryReviewComments(workspace: string): StoryReviewComments {
  const [actor] = useState(() => createActor(reviewCommentsMachine));
  const actions = useMemo(() => {
    const sendBatch = async (
      submission: Submission,
      send: () => Promise<boolean>,
    ): Promise<SendResult> => {
      actor.send({ type: 'send', submission });
      const { attempt } = actor.getSnapshot().context;
      let committed = false;
      try {
        committed = await send();
        const current = actor.getSnapshot();
        return committed &&
          current.matches('sending') &&
          current.context.attempt === attempt
          ? 'committed'
          : 'failed';
      } catch {
        return 'failed';
      } finally {
        actor.send({ type: committed ? 'committed' : 'failed', attempt });
      }
    };
    return {
      subscribe: (listener: () => void) => {
        const subscription = actor.subscribe(listener);
        return () => subscription.unsubscribe();
      },
      getQueue: () => actor.getSnapshot().context.queue,
      getComposerDraft: () => {
        const { draft } = actor.getSnapshot().context;
        return draft?.workspace === workspace ? draft : undefined;
      },
      isSending: () => actor.getSnapshot().matches('sending'),
      getFailedDirectDraftId: () =>
        actor.getSnapshot().context.failedDirectDraftId,
      editorForFlow: (flowId?: string | null) => {
        const { editors, activeEditorKeys } = actor.getSnapshot().context;
        const key = flowId && activeEditorKeys.get(flowId);
        return key ? editors.get(key) : undefined;
      },
      add: (flowId: string, comment: StoryReviewComment, stepKey?: string) =>
        actor.send({ type: 'add', item: { flowId, stepKey, comment } }),
      remove: (id: number) => actor.send({ type: 'remove', id }),
      update: (id: number, text: string) =>
        actor.send({ type: 'editQueued', id, text }),
      openEditor: (target: EditTarget) =>
        actor.send({ type: 'openEditor', target }),
      edit: (key: string, text: string) =>
        actor.send({ type: 'edit', key, text }),
      closeEditor: (key: string) => actor.send({ type: 'closeEditor', key }),
      saveEditor: (key: string) => actor.send({ type: 'saveEditor', key }),
      submitDirect: async (
        key: string,
        validate: ValidateComments,
        send: (focus: StoryReviewFocus) => Promise<boolean>,
      ) => {
        const current = actor.getSnapshot();
        const draft = current.context.editors.get(key);
        if (!draft?.text.trim() || current.matches('sending')) return;
        const item = commentFromDraft(draft);
        const requested = { flowId: draft.flowId, comments: [item.comment] };
        const { focus, invalid } = validate(requested, [item]);
        if (
          invalid.length ||
          focus?.flowId !== draft.flowId ||
          focus.comments.length !== 1
        ) {
          actor.send({ type: 'invalidDirect', id: draft.id });
          return;
        }
        await sendBatch({ kind: 'direct', draft }, () => send(focus));
      },
      prepare: (flowId: string, validate: ValidateComments): PreparedBatch => {
        const items = actor
          .getSnapshot()
          .context.queue.filter((item) => item.flowId === flowId);
        if (!items.length) return { invalid: [] };
        const { focus, invalid } = validate(
          { flowId, comments: items.map(({ comment }) => comment) },
          items,
        );
        const stale = items.filter((_, index) => invalid.includes(index));
        if (stale.length) return { invalid: stale };
        if (focus?.flowId !== flowId || focus.comments.length !== items.length)
          return { invalid: items };
        return {
          batch: { id: crypto.randomUUID(), focus, items, validate },
          invalid: [],
        };
      },
      stage: (batch: StoryCommentBatch, revision: number, text: string) => {
        actor.send({
          type: 'stage',
          draft: { workspace, batch, revision, text },
        });
        const snapshot = actor.getSnapshot();
        return (
          snapshot.matches('prepared') &&
          snapshot.context.draft?.batch.id === batch.id
        );
      },
      dismiss: (batchId?: string) => actor.send({ type: 'dismiss', batchId }),
      submit: async (
        batchId: string,
        revision: number,
        send: () => Promise<boolean>,
      ): Promise<SendResult> => {
        const snapshot = actor.getSnapshot();
        const { draft, queue } = snapshot.context;
        if (!snapshot.matches('prepared') || draft?.batch.id !== batchId)
          return 'failed';
        const { batch } = draft;
        const versions = new Map(queue.map(({ id, version }) => [id, version]));
        const { focus, invalid } = batch.validate(batch.focus, batch.items);
        if (
          draft.revision !== revision ||
          batch.items.some(({ id, version }) => versions.get(id) !== version) ||
          invalid.length ||
          focus?.flowId !== batch.focus.flowId ||
          focus.comments.length !== batch.items.length ||
          focus.comments.some(
            ({ stepSequence }, index) =>
              stepSequence !== batch.focus.comments[index]?.stepSequence,
          )
        ) {
          actor.send({ type: 'dismiss', batchId });
          return 'stale';
        }
        return sendBatch({ kind: 'queued', batch }, send);
      },
    };
  }, [actor, workspace]);
  const queue = useSyncExternalStore(actions.subscribe, actions.getQueue);
  const draft = useSyncExternalStore(
    actions.subscribe,
    actions.getComposerDraft,
  );
  useLayoutEffect(() => {
    actor.start();
    return () => actor.send({ type: 'unbind' });
  }, [actor, workspace]);
  return {
    ...actions,
    queue,
    draft,
    forFlow: (flowId?: string | null) =>
      queue.filter((item) => item.flowId === flowId),
  };
}
