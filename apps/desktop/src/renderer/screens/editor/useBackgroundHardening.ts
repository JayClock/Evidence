import { useEffect, useRef, useState } from 'react';
import {
  createBackgroundHardeningQueue,
  type HardeningFailure,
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
  const [failures, setFailures] = useState<
    ReadonlyMap<string, HardeningFailure>
  >(() => new Map());
  const queue = useRef<ReturnType<typeof createBackgroundHardeningQueue>>(null);
  const previousSettingsRevision = useRef(settingsRevision);
  useEffect(() => {
    if (paused) return;
    const worker = createBackgroundHardeningQueue(
      session,
      (document, job) =>
        window.evidenceAPI.agent.hardenStory({ rootPath, document, job }),
      (job) => {
        setActive(job);
        if (job)
          setFailures((current) => {
            if (!current.has(job.storyId)) return current;
            const next = new Map(current);
            next.delete(job.storyId);
            return next;
          });
      },
      (failure) =>
        setFailures((current) =>
          new Map(current).set(failure.job.storyId, failure),
        ),
    );
    queue.current = worker;
    return () => {
      worker.dispose();
      queue.current = null;
    };
  }, [rootPath, session, paused]);
  useEffect(() => {
    // A new queue already schedules the first pending job on creation.
    if (previousSettingsRevision.current === settingsRevision) return;
    previousSettingsRevision.current = settingsRevision;
    queue.current?.retry();
  }, [settingsRevision]);
  return {
    active: paused ? undefined : active,
    failures,
    retry: () => queue.current?.retry(),
  };
}
