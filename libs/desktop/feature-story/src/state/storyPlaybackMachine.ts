import { assign, setup } from 'xstate';

type PlaybackWorkspace = {
  activeHandle: string | undefined;
  rootPath: string;
};

// A committed target authorizes commands until the scope or call instance changes.
export type PlaybackTarget = {
  playbackScope: string;
  preferredFlowId: string | undefined;
  flowId: string | undefined;
  stepRef: string | undefined;
  stepSequence: number | null | undefined;
  currentProjection: boolean;
};

type Position = { flowId: string; ref?: string; index: number };
type Trial = { kind: 'discuss' } | { kind: 'simulate'; triggerId: string };

type Selection = {
  workspace: PlaybackWorkspace;
  preferredFlowId?: string;
  position?: Position;
  trial?: { target: PlaybackTarget; mode: Trial };
};

type Command =
  | { type: 'bind'; workspace: PlaybackWorkspace; target: PlaybackTarget }
  | { type: 'unbind' }
  | {
      type: 'move';
      target: PlaybackTarget;
      position: Position;
      selectFlow?: boolean;
    }
  | { type: 'discuss'; target: PlaybackTarget }
  | {
      type: 'simulate';
      target: PlaybackTarget;
      triggerId: string;
    }
  | { type: 'resetTrial'; target: PlaybackTarget };

export const storyPlaybackMachine = setup({
  types: {
    input: {} as PlaybackWorkspace,
    context: {} as { target?: PlaybackTarget; selection: Selection },
    events: {} as Command,
  },
  guards: {
    isCurrent: ({ context, event }) =>
      'target' in event && context.target === event.target,
  },
}).createMachine({
  id: 'story-playback',
  context: ({ input }) => ({ selection: { workspace: input } }),
  on: {
    bind: {
      actions: assign(({ context, event }) => {
        const { selection } = context;
        const { workspace, target } = event;
        if (context.target === target) return {};
        const local =
          selection.workspace === workspace && target.stepSequence === undefined
            ? selection
            : undefined;
        const preferredFlowId = local?.preferredFlowId;
        const position =
          target.currentProjection && local?.position?.flowId !== target.flowId
            ? undefined
            : local?.position;
        const trial =
          selection.trial?.target === target ? selection.trial : undefined;
        return {
          target,
          selection:
            selection.workspace === workspace &&
            preferredFlowId === selection.preferredFlowId &&
            position === selection.position &&
            trial === selection.trial
              ? selection
              : { workspace, preferredFlowId, position, trial },
        };
      }),
    },
    unbind: { actions: assign({ target: undefined }) },
    move: {
      guard: 'isCurrent',
      actions: assign(({ context, event }) => {
        const { position, target } = event;
        const { selection } = context;
        const preferredFlowId = event.selectFlow
          ? position.flowId
          : selection.preferredFlowId;
        const changed =
          target.flowId !== position.flowId ||
          target.stepRef !== position.ref ||
          (event.selectFlow && target.preferredFlowId !== preferredFlowId);
        return {
          target: changed ? undefined : target,
          selection: {
            ...selection,
            preferredFlowId,
            position,
            trial: changed ? undefined : selection.trial,
          },
        };
      }),
    },
    discuss: {
      guard: 'isCurrent',
      actions: assign(({ context, event }) => ({
        selection: {
          ...context.selection,
          trial: { target: event.target, mode: { kind: 'discuss' } },
        },
      })),
    },
    simulate: {
      guard: 'isCurrent',
      actions: assign(({ context, event }) => {
        const { selection } = context;
        const mode = selection.trial?.mode;
        if (mode?.kind === 'simulate' && mode.triggerId === event.triggerId)
          return { selection: { ...selection, trial: undefined } };
        return {
          selection: {
            ...selection,
            trial: {
              target: event.target,
              mode: { kind: 'simulate', triggerId: event.triggerId },
            },
          },
        };
      }),
    },
    resetTrial: {
      guard: 'isCurrent',
      actions: assign(({ context }) =>
        context.selection.trial
          ? { selection: { ...context.selection, trial: undefined } }
          : {},
      ),
    },
  },
});
