import {
  useCallback,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from 'react';
import { createActor, type ActorRefFrom, type InputFrom } from 'xstate';
import {
  isRehearsalReady,
  storyRehearsalMachine,
} from './storyRehearsalMachine';

export { STORY_REHEARSAL_INTERVAL } from './storyRehearsalMachine';

const notPlaying = () => false;

export function useStoryRehearsal(
  view: InputFrom<typeof storyRehearsalMachine>,
) {
  const actor = useRef<ActorRefFrom<typeof storyRehearsalMachine>>(null);
  const observe = useEffectEvent(() => view);

  useLayoutEffect(() => {
    const rehearsal = createActor(storyRehearsalMachine, { input: observe() });
    actor.current = rehearsal.start();
    return () => {
      actor.current = null;
      rehearsal.stop();
    };
  }, []);

  useLayoutEffect(() => {
    actor.current?.send({ type: 'OBSERVE', view: observe() });
  });

  const subscribe = useCallback((notify: () => void) => {
    const subscription = actor.current?.subscribe(notify);
    return () => subscription?.unsubscribe();
  }, []);
  const getPlaying = useCallback(
    () => actor.current?.getSnapshot().matches('active') ?? false,
    [],
  );
  const playing = useSyncExternalStore(subscribe, getPlaying, notPlaying);
  const start = useCallback(() => actor.current?.send({ type: 'START' }), []);
  const stop = useCallback(() => actor.current?.send({ type: 'STOP' }), []);

  return { playing, ready: isRehearsalReady(view), start, stop };
}
