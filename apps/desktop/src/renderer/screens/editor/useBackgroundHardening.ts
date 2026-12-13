import { useEffect, useRef, useState } from 'react';
import {
  createBackgroundHardeningQueue,
  type HardeningJob,
  type ModelSession,
} from '@evidence/model-session';

export function useBackgroundHardening(
  rootPath: string,
  session: ModelSession,
  paused: boolean,
  settingsRevision: number,
) {
  const [active, setActive] = useState<HardeningJob>();
  const queue = useRef<ReturnType<typeof createBackgroundHardeningQueue>>(null);
  useEffect(() => {
    if (paused) return;
    const worker = createBackgroundHardeningQueue(
      session,
      (document, job) =>
        window.evidenceAPI.agent.hardenStory({ rootPath, document, job }),
      setActive,
    );
    queue.current = worker;
    return () => {
      worker.dispose();
      queue.current = null;
    };
  }, [rootPath, session, paused]);
  useEffect(() => {
    queue.current?.retry();
  }, [settingsRevision]);
  return {
    active: paused ? undefined : active,
    retry: () => queue.current?.retry(),
  };
}
