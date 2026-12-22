import {
  ReviewProposalSchema,
  type ReviewDiscussion,
  type ReviewProposal,
} from '@evidence/desktop-contracts/agentIpc';
import { equalJsonData } from '@evidence/schema';
import {
  and,
  assign,
  fromCallback,
  fromPromise,
  raise,
  setup,
  stateIn,
} from 'xstate';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorModeling } from './useEditorModeling';

type ReviewSubject = Pick<
  ReviewDiscussion,
  'target' | 'flowId' | 'step' | 'sequence'
> & { label: string };

type ReviewReceipt = {
  proposal: ReviewProposal;
  status: 'request' | 'running' | 'done' | 'denied' | 'stale' | 'failed';
  error?: string;
};

export type { ReviewReceipt, ReviewSubject };

export const reviewScopeOf = ({
  target,
  flowId,
  step,
  sequence,
}: Omit<ReviewSubject, 'label'>) =>
  JSON.stringify([target, flowId, step?.storyId, step?.stepId, sequence]);

type Workspace = { rootPath: string; persistenceId: string };
type Session = EditorSessionState['session'];
type Submit = EditorModeling['agent']['submit'];

type Request = {
  workspace: Workspace;
  subject: ReviewSubject;
  original: string;
  revision: number;
  previous: string[];
  session: Session;
  submit: Submit;
};

type Reply = { proposal?: ReviewProposal; stale?: boolean; error?: string };

type Submission = {
  workspace: Workspace;
  proposal: ReviewProposal;
  assumptionId: string;
  session: Session;
  submit: Submit;
};

type Signals = {
  revision: number;
  blocked: boolean;
  aiAvailable: boolean;
};

type ReviewEvent =
  | { type: 'WORKSPACE'; workspace: Workspace }
  | { type: 'CLEAR' }
  | { type: 'SUBJECT'; subject?: ReviewSubject }
  | { type: 'EDIT'; text: string }
  | { type: 'RESTORE'; text: string }
  | { type: 'DROP_INPUT' }
  | { type: 'INVALIDATE' }
  | { type: 'CHECK'; signals: Signals }
  | { type: 'ASSISTANT_CHANGED'; id?: string }
  | { type: 'NOTICE'; notice: string }
  | { type: 'SEND'; request: Request }
  | { type: 'REPLY'; reply: Reply }
  | { type: 'DENY'; proposal: ReviewProposal }
  | { type: 'APPROVE'; submission: Submission; aiAvailable: boolean };

type ReviewContext = {
  workspace?: Workspace;
  subject?: ReviewSubject;
  request?: Request;
  submission?: Submission;
  proposal?: ReviewProposal;
  notice?: string;
  restoreDraft?: { text: string };
  receipts: ReadonlyMap<string, ReviewReceipt>;
  inputs: ReadonlyMap<string, string[]>;
  draftText: ReadonlyMap<string, string>;
};

export const emptyReview: ReviewContext = {
  receipts: new Map(),
  inputs: new Map(),
  draftText: new Map(),
};

function discardPreview(
  { rootPath, persistenceId }: Workspace,
  previewId?: string,
) {
  if (previewId)
    void window.evidenceAPI.agent
      .discardReviewPreview({ rootPath, persistenceId, previewId })
      .catch(() => undefined);
}

const requestProposal = fromCallback<ReviewEvent, Request>(
  ({ input, sendBack }) => {
    const {
      workspace,
      subject,
      original,
      revision,
      previous,
      session,
      submit,
    } = input;
    const { target, flowId, step, sequence } = subject;
    let detached = false;
    const reply = (reply: Reply) => sendBack({ type: 'REPLY', reply });
    const request = async () => {
      try {
        const result = await submit(
          original,
          {
            kind: 'canvas',
            readOnly: true,
            reviewDiscussion: {
              target,
              flowId,
              step,
              sequence,
              revision,
              ...(previous.length && { context: previous }),
            },
          },
          '',
          { composerScope: reviewScopeOf(subject) },
        );
        if (!result.success) {
          if (!detached)
            reply({ error: result.cancelled ? undefined : result.error });
          return;
        }
        const previewId = result.reviewProposal?.preview?.id;
        if (detached) {
          discardPreview(workspace, previewId);
          return;
        }
        const parsed = ReviewProposalSchema.safeParse(result.reviewProposal);
        const proposal = parsed.success ? parsed.data : undefined;
        if (
          proposal &&
          proposal.requestId === result.turnId &&
          proposal.rootPath === workspace.rootPath &&
          proposal.revision === revision &&
          proposal.original === original &&
          equalJsonData(proposal.target, target) &&
          proposal.flowId === flowId &&
          equalJsonData(proposal.step, step) &&
          proposal.sequence === sequence
        ) {
          reply({ proposal, stale: session.revision() !== revision });
        } else {
          discardPreview(workspace, previewId);
          reply({ error: '本轮没有可核对的结构化建议。原话已保留。' });
        }
      } catch (error) {
        if (!detached)
          reply({
            error: error instanceof Error ? error.message : '审阅问题未完成。',
          });
      }
    };
    void request();
    return () => {
      detached = true;
    };
  },
);

const markStale = {
  type: 'retireProposal',
  params: { status: 'stale' },
} as const;
const markDenied = {
  type: 'retireProposal',
  params: { status: 'denied' },
} as const;

const submitProposal = fromPromise<void, Submission>(
  async ({ input, signal }) => {
    const { workspace, proposal, assumptionId: id, session, submit } = input;
    const { preview } = proposal;
    try {
      if (!preview) {
        await session.requestEdit(
          {
            operator: 'resolve_assumptions',
            input: { resolutions: [{ id, action: 'confirm' }] },
          },
          { expectedRevision: proposal.revision },
        );
        return;
      }
      const result = await submit(
        '请按已确认的完整业务口径和预览修订，完成后记录决议。',
        {
          kind: 'canvas',
          reviewRequest: {
            kind: 'assumption',
            resolution: preview.resolution,
          },
          reviewExecution: {
            kind: 'assumption',
            revision: proposal.revision,
            previewId: preview.id,
          },
        },
      );
      if (signal.aborted) return;
      if (!result.success) throw Error(result.error);
      const updated = session
        .getDocument()
        .assumptions?.find((item) => item.id === id);
      if (
        updated?.status !== 'user_overridden' ||
        updated.currentChoice !== preview.choice
      )
        throw Error('尚未读到已提交的业务口径，请重新核对当前版本。');
    } catch (error) {
      if (!signal.aborted) discardPreview(workspace, preview?.id);
      throw error;
    }
  },
);

function receiptsWith(
  context: ReviewContext,
  proposal: ReviewProposal,
  status: ReviewReceipt['status'],
  error?: string,
) {
  return new Map(context.receipts).set(proposal.requestId, {
    proposal,
    status,
    error,
  });
}

export const editorReviewMachine = setup({
  types: { context: {} as ReviewContext, events: {} as ReviewEvent },
  actors: { requestProposal, submitProposal },
  guards: {
    currentRequest: ({ context, event }) =>
      event.type === 'SEND' &&
      event.request.workspace === context.workspace &&
      event.request.subject === context.subject,
    currentProposal: ({ context, event }) =>
      event.type === 'DENY' && event.proposal === context.proposal,
    currentApproval: ({ context, event }) =>
      event.type === 'APPROVE' &&
      event.submission.workspace === context.workspace &&
      event.submission.proposal === context.proposal,
    staleApproval: ({ event }) => {
      if (event.type !== 'APPROVE') return false;
      const { proposal, session, assumptionId } = event.submission;
      if (session.revision() !== proposal.revision) return true;
      const assumption = session
        .getDocument()
        .assumptions?.find(({ id }) => id === assumptionId);
      return (
        assumption?.status !== 'ai_assumed' ||
        assumption.currentChoice !== proposal.currentChoice
      );
    },
    canApprove: ({ event }) => {
      if (event.type !== 'APPROVE') return false;
      const {
        assumptionId,
        proposal: { preview, suggestion, currentChoice },
      } = event.submission;
      return preview
        ? event.aiAvailable &&
            suggestion.kind === 'revise' &&
            !suggestion.unresolved.length &&
            preview.resolution.id === assumptionId &&
            preview.beforeChoice === currentChoice &&
            preview.choice === suggestion.choice &&
            (preview.resolution.action === 'override' ||
              preview.resolution.action === 'select_alternative')
        : suggestion.kind === 'keep';
    },
  },
  actions: {
    changeSubject: assign(({ context, event }) =>
      event.type === 'SUBJECT'
        ? {
            subject: event.subject,
            ...(!event.subject || !equalJsonData(context.subject, event.subject)
              ? { notice: undefined, restoreDraft: undefined }
              : {}),
          }
        : {},
    ),
    editDraft: assign(({ context, event }) => {
      if (
        !context.subject ||
        (event.type !== 'EDIT' && event.type !== 'RESTORE')
      )
        return {};
      const key = reviewScopeOf(context.subject);
      const drafts = new Map(context.draftText);
      if (event.text) drafts.set(key, event.text);
      else drafts.delete(key);
      return {
        draftText: drafts,
        ...(event.type === 'RESTORE' && { restoreDraft: { text: event.text } }),
      };
    }),
    dropInput: assign(({ context }) => {
      if (!context.subject) return {};
      const inputs = new Map(context.inputs);
      inputs.delete(reviewScopeOf(context.subject));
      return { inputs };
    }),
    setNotice: assign({
      notice: ({ event }) =>
        event.type === 'NOTICE' ? event.notice : undefined,
    }),
    rememberRequest: assign(({ context, event }) => {
      if (event.type !== 'SEND') return {};
      const { request } = event;
      const { subject, original, previous } = request;
      const key = reviewScopeOf(subject);
      let draftText = context.draftText;
      if (draftText.get(key)?.trim() === original) {
        const drafts = new Map(draftText);
        drafts.delete(key);
        draftText = drafts;
      }
      return {
        request,
        notice: undefined,
        draftText,
        inputs: new Map(context.inputs).set(
          key,
          [...previous, original].slice(-8),
        ),
      };
    }),
    clearRequest: assign({ request: undefined }),
    discardProposal: ({ context }) => {
      if (context.workspace)
        discardPreview(context.workspace, context.proposal?.preview?.id);
    },
    retireProposal: assign(
      ({ context }, { status }: { status: 'stale' | 'denied' }) => ({
        proposal: undefined,
        receipts: receiptsWith(context, context.proposal!, status),
      }),
    ),
    beginSubmission: assign(({ context, event }) => {
      if (event.type !== 'APPROVE') return {};
      return {
        submission: event.submission,
        receipts: receiptsWith(context, event.submission.proposal, 'running'),
      };
    }),
    replaceWorkspace: assign(({ context, event }) => ({
      ...emptyReview,
      workspace:
        event.type === 'WORKSPACE' ? event.workspace : context.workspace,
      draftText:
        event.type === 'WORKSPACE' ? context.draftText : emptyReview.draftText,
      subject: undefined,
      proposal: undefined,
      request: undefined,
      submission: undefined,
      notice: undefined,
      restoreDraft: undefined,
    })),
  },
}).createMachine({
  id: 'review',
  context: emptyReview,
  initial: 'available',
  on: {
    WORKSPACE: [
      {
        guard: stateIn('#review.available.reviewing'),
        target: '.available.idle',
        actions: ['discardProposal', 'replaceWorkspace'],
      },
      { target: '.available.idle', actions: 'replaceWorkspace' },
    ],
    CLEAR: [
      {
        guard: stateIn('#review.available.reviewing'),
        target: '.available.idle',
        actions: ['discardProposal', 'replaceWorkspace'],
      },
      { target: '.available.idle', actions: 'replaceWorkspace' },
    ],
    SUBJECT: { actions: ['changeSubject', raise({ type: 'INVALIDATE' })] },
    EDIT: { actions: ['editDraft', raise({ type: 'INVALIDATE' })] },
    RESTORE: { actions: ['editDraft', raise({ type: 'INVALIDATE' })] },
    DROP_INPUT: { actions: ['dropInput', raise({ type: 'INVALIDATE' })] },
    NOTICE: { actions: 'setNotice' },
  },
  states: {
    available: {
      initial: 'idle',
      on: {
        SEND: {
          guard: 'currentRequest',
          target: '#review.requesting',
          actions: 'rememberRequest',
        },
      },
      states: {
        idle: {},
        reviewing: {
          on: {
            SEND: {
              guard: 'currentRequest',
              target: '#review.requesting',
              actions: ['discardProposal', markStale, 'rememberRequest'],
            },
            INVALIDATE: {
              target: 'stale',
              actions: ['discardProposal', markStale],
            },
            DENY: {
              guard: 'currentProposal',
              target: 'denied',
              actions: ['discardProposal', markDenied],
            },
            DROP_INPUT: {
              target: 'denied',
              actions: ['dropInput', 'discardProposal', markDenied],
            },
            CHECK: {
              guard: ({ context, event: { signals } }) =>
                signals.blocked ||
                context.proposal!.revision !== signals.revision ||
                (!!context.proposal!.preview && !signals.aiAvailable),
              target: 'stale',
              actions: ['discardProposal', markStale],
            },
            ASSISTANT_CHANGED: {
              guard: ({ context, event }) =>
                context.proposal!.requestId !== event.id,
              target: 'stale',
              actions: ['discardProposal', markStale],
            },
            APPROVE: [
              {
                guard: and(['currentApproval', 'staleApproval']),
                target: 'stale',
                actions: ['discardProposal', markStale],
              },
              {
                guard: and(['currentApproval', 'canApprove']),
                target: '#review.submitting',
                actions: 'beginSubmission',
              },
            ],
          },
        },
        stale: {},
        denied: {},
        committed: {},
        failed: {},
      },
    },
    requesting: {
      initial: 'current',
      states: {
        current: {
          on: {
            INVALIDATE: 'stale',
            CHECK: {
              guard: ({ context, event: { signals } }) =>
                signals.blocked ||
                !signals.aiAvailable ||
                context.request!.revision !== signals.revision,
              target: 'stale',
            },
          },
        },
        stale: {},
      },
      invoke: {
        src: 'requestProposal',
        input: ({ context }) => context.request!,
      },
      on: {
        REPLY: [
          {
            guard: and([
              stateIn('#review.requesting.current'),
              ({ event }) => !!event.reply.proposal && !event.reply.stale,
            ]),
            target: '#review.available.reviewing',
            actions: [
              assign(({ context, event }) => ({
                proposal: event.reply.proposal!,
                receipts: receiptsWith(
                  context,
                  event.reply.proposal!,
                  'request',
                ),
              })),
              'clearRequest',
            ],
          },
          {
            guard: ({ event }) => !!event.reply.proposal,
            target: '#review.available.stale',
            actions: [
              ({ context, event }) =>
                discardPreview(
                  context.request!.workspace,
                  event.reply.proposal?.preview?.id,
                ),
              assign(({ context, event }) => ({
                receipts: receiptsWith(context, event.reply.proposal!, 'stale'),
              })),
              'clearRequest',
            ],
          },
          {
            guard: and([
              stateIn('#review.requesting.current'),
              ({ event }) => !!event.reply.error,
            ]),
            target: '#review.available.failed',
            actions: [
              assign({ notice: ({ event }) => event.reply.error }),
              'clearRequest',
            ],
          },
          { target: '#review.available.idle', actions: 'clearRequest' },
        ],
      },
    },
    submitting: {
      invoke: {
        src: 'submitProposal',
        input: ({ context }) => context.submission!,
        onDone: {
          target: '#review.available.committed',
          actions: assign(({ context }) => ({
            receipts: receiptsWith(
              context,
              context.submission!.proposal,
              'done',
            ),
            proposal: undefined,
            submission: undefined,
          })),
        },
        onError: {
          target: '#review.available.failed',
          actions: assign(({ context, event }) => ({
            receipts: receiptsWith(
              context,
              context.submission!.proposal,
              'failed',
              event.error instanceof Error
                ? event.error.message
                : '审阅未完成。',
            ),
            proposal: undefined,
            submission: undefined,
          })),
        },
      },
    },
  },
});
