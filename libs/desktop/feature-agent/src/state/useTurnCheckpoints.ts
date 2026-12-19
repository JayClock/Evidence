import { useSyncExternalStore } from 'react';
import type {
  EditorClient,
  TurnCheckpoint,
} from '@evidence/model-session/view';

export const checkpointFlowId = ({
  changes,
  afterDocument,
}: TurnCheckpoint) => {
  const changedStories = new Set([
    ...changes.addedStoryIds,
    ...changes.modifiedStoryIds,
  ]);
  const affected = new Set(changes.affectedIds);
  const affectedStory = afterDocument.stories.find(({ steps }) =>
    steps.some(({ workObjectRef }) => affected.has(workObjectRef)),
  );
  return (
    changes.addedJourneyIds[0] ??
    changes.addedStoryIds[0] ??
    changes.modifiedJourneyIds[0] ??
    afterDocument.journeys.find(({ rootStoryId }) =>
      changedStories.has(rootStoryId),
    )?.id ??
    changes.modifiedStoryIds[0] ??
    affectedStory?.id
  );
};

export const useTurnCheckpoints = (session: EditorClient) => {
  const history = useSyncExternalStore(
    session.subscribe,
    session.getCheckpoints,
  );
  const document = useSyncExternalStore(session.subscribe, session.getDocument);
  const latest = history.at(-1);
  return {
    history,
    latest,
    canRevert: latest?.afterDocument === document,
    revert: () =>
      latest?.afterDocument === session.getDocument() &&
      !!latest &&
      session.restoreCheckpoint(latest.turnId),
    restore: (id: string) => session.restoreCheckpoint(id, 'after'),
  };
};
