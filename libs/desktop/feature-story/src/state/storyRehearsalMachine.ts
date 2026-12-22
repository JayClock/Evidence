import { assign, enqueueActions, fromCallback, setup } from 'xstate';
import type { StoryPlaybackController } from './useStoryPlayback';

export const STORY_REHEARSAL_INTERVAL = 3800;

type RehearsalPlayback = Pick<
  StoryPlaybackController,
  | 'activeFlowId'
  | 'canNext'
  | 'currentStepSequence'
  | 'error'
  | 'first'
  | 'flows'
  | 'forksByStep'
  | 'hasSandboxBreach'
  | 'journeyPreview'
  | 'loading'
  | 'next'
  | 'playbackScope'
  | 'stale'
  | 'step'
  | 'stepCount'
  | 'stepDetailReady'
  | 'stepNumber'
>;

interface RehearsalView {
  playback: RehearsalPlayback;
  unavailable: boolean;
  engineering: boolean;
  suspended: boolean;
  interruption?: number;
  interactionInterruption?: number;
  cursorVersion?: number;
  onStart?: () => void;
  reveal: () => void;
}

interface Destination {
  position: number;
  ref: string;
}

type RehearsalEvent =
  | { type: 'START' }
  | { type: 'STOP' }
  | { type: 'OBSERVE'; view: RehearsalView };

const sameCursor = (previous: RehearsalView, current: RehearsalView) =>
  previous.cursorVersion === current.cursorVersion &&
  previous.playback.stepNumber === current.playback.stepNumber &&
  previous.playback.step?.ref === current.playback.step?.ref;

export const isRehearsalReady = ({
  unavailable,
  playback: { loading, stale, error },
}: RehearsalView) => !unavailable && !loading && !stale && !error;

const interrupted = (previous: RehearsalView, current: RehearsalView) =>
  !isRehearsalReady(current) ||
  current.suspended ||
  previous.playback.playbackScope !== current.playback.playbackScope ||
  previous.playback.activeFlowId !== current.playback.activeFlowId ||
  previous.engineering !== current.engineering ||
  (current.interruption !== undefined &&
    previous.interruption !== current.interruption) ||
  previous.interactionInterruption !== current.interactionInterruption;

const canContinue = ({ playback }: RehearsalView) =>
  playback.stepNumber < playback.stepCount &&
  playback.canNext &&
  !playback.forksByStep?.get(playback.currentStepSequence)?.length &&
  !playback.journeyPreview?.triggeredRuleIds.length &&
  !playback.hasSandboxBreach;

const destinationAt = (
  playback: RehearsalPlayback,
  position: number,
): Destination | undefined => {
  const flow = playback.flows.find(
    ({ flowId }) => flowId === playback.activeFlowId,
  );
  if (!flow) return undefined;
  let index = 0;
  for (const step of flow.steps) {
    if (!flow.journey && step.origin !== 'local') continue;
    if (++index === position) return { position, ref: step.ref };
  }
  return undefined;
};

const observeInteractions = fromCallback(({ sendBack }) => {
  const stop = () => sendBack({ type: 'STOP' });
  const onVisibility = () => {
    if (document.hidden) stop();
  };
  const onFocus = ({ target }: FocusEvent) => {
    if (
      target instanceof Element &&
      target.closest(
        '[data-canvas-composer], [data-canvas-thread-toggle], [data-workbench-chain-debug], [role="dialog"], [role="menu"], [role="listbox"]',
      )
    )
      stop();
  };
  const onClick = ({ target }: MouseEvent) => {
    if (
      target instanceof Element &&
      target.closest(
        'button, a, summary, input, select, [role="button"], [role="treeitem"], [role="menuitem"]',
      ) &&
      !target.closest('[data-story-transport]')
    )
      stop();
  };
  window.addEventListener('blur', stop);
  document.addEventListener('visibilitychange', onVisibility);
  document.addEventListener('focusin', onFocus);
  document.addEventListener('click', onClick, true);
  onVisibility();
  return () => {
    window.removeEventListener('blur', stop);
    document.removeEventListener('visibilitychange', onVisibility);
    document.removeEventListener('focusin', onFocus);
    document.removeEventListener('click', onClick, true);
  };
});

export const storyRehearsalMachine = setup({
  types: {} as {
    context: { view: RehearsalView; destination?: Destination };
    input: RehearsalView;
    events: RehearsalEvent;
  },
  actors: { observeInteractions },
  actions: {
    observe: assign({
      view: ({ context, event }) =>
        event.type === 'OBSERVE' ? event.view : context.view,
    }),
    reveal: ({ context: { view } }) => {
      view.onStart?.();
      view.reveal();
    },
    move: enqueueActions(
      ({ context, enqueue }, direction: 'first' | 'next') => {
        const { playback } = context.view;
        const position = direction === 'first' ? 1 : playback.stepNumber + 1;
        const destination = destinationAt(playback, position);
        if (!destination) {
          enqueue.raise({ type: 'STOP' });
          return;
        }
        enqueue.assign({ destination });
        enqueue(() => playback[direction]());
      },
    ),
    forgetDestination: assign({ destination: undefined }),
  },
}).createMachine({
  id: 'storyRehearsal',
  context: ({ input }) => ({ view: input }),
  initial: 'paused',
  on: { OBSERVE: { actions: 'observe' } },
  states: {
    paused: {
      on: {
        START: {
          guard: ({ context: { view } }) =>
            isRehearsalReady(view) && view.playback.stepCount >= 2,
          target: 'active',
          actions: 'reveal',
        },
      },
    },
    active: {
      invoke: { src: 'observeInteractions' },
      initial: 'preparing',
      on: {
        STOP: '#storyRehearsal.paused',
        OBSERVE: [
          {
            guard: ({ context, event }) =>
              interrupted(context.view, event.view),
            target: '#storyRehearsal.paused',
            actions: 'observe',
          },
          {
            guard: ({ context: { view, destination }, event }) => {
              const { playback, cursorVersion } = event.view;
              return (
                destination !== undefined &&
                destination.position === playback.stepNumber &&
                destination.ref === playback.step?.ref &&
                cursorVersion ===
                  (view.cursorVersion === undefined
                    ? undefined
                    : view.cursorVersion + 1)
              );
            },
            target: '.waitingForDetail',
            actions: 'observe',
          },
          {
            guard: ({ context, event }) =>
              !sameCursor(context.view, event.view),
            target: '#storyRehearsal.paused',
            actions: 'observe',
          },
          { actions: 'observe' },
        ],
      },
      states: {
        preparing: {
          // Opening the rehearsal can dismiss a panel. Check the committed view first.
          on: {
            OBSERVE: [
              {
                guard: ({ context, event }) =>
                  !interrupted(context.view, event.view) &&
                  sameCursor(context.view, event.view),
                target: 'starting',
                actions: 'observe',
              },
              { target: '#storyRehearsal.paused', actions: 'observe' },
            ],
          },
        },
        starting: {
          always: [
            {
              guard: ({
                context: {
                  view: { playback },
                },
              }) =>
                playback.stepNumber === 0 ||
                playback.stepNumber === playback.stepCount,
              target: 'waitingForCursor',
              actions: { type: 'move', params: 'first' },
            },
            { target: 'waitingForDetail' },
          ],
        },
        waitingForCursor: { exit: 'forgetDestination' },
        waitingForDetail: {
          always: [
            {
              guard: ({ context }) => !canContinue(context.view),
              target: '#storyRehearsal.paused',
            },
            {
              guard: ({ context }) => context.view.playback.stepDetailReady,
              target: 'dwelling',
            },
          ],
        },
        dwelling: {
          always: [
            {
              guard: ({ context }) => !canContinue(context.view),
              target: '#storyRehearsal.paused',
            },
            {
              guard: ({ context }) => !context.view.playback.stepDetailReady,
              target: 'waitingForDetail',
            },
          ],
          after: {
            [STORY_REHEARSAL_INTERVAL]: {
              target: 'waitingForCursor',
              actions: { type: 'move', params: 'next' },
            },
          },
        },
      },
    },
  },
});
