import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { GlossaryOccurrence, TermRef } from './glossaryTypes';
import type { LedgerGate } from './entityLedgerProjection';
import { semanticTermKey as termKey } from '@evidence/model-core';

export type GlossaryView = 'dictionary' | 'list';
export type GlossaryCategory =
  | 'all'
  | 'recent'
  | 'evidence'
  | 'participant'
  | 'role'
  | 'context'
  | 'field'
  | 'rule';
export type ListCategory =
  | 'all'
  | 'evidence'
  | 'participant'
  | 'role'
  | 'bound_route';

export interface ScrollPosition {
  top: number;
  left: number;
}

interface ReadingPosition {
  term?: TermRef;
  occurrence?: Pick<
    GlossaryOccurrence,
    | 'flowId'
    | 'stepKey'
    | 'entityId'
    | 'attribute'
    | 'reason'
    | 'snapshot'
    | 'storyId'
    | 'authorStepRef'
    | 'journeyId'
    | 'sourceKind'
  >;
  frame: number;
  compareTerm?: TermRef;
  compareOpen: boolean;
  expandedIndirect?: boolean;
}

interface ReadingPage {
  view: GlossaryView;
  reading: ReadingPosition;
  narrowReading: boolean;
}

export interface ListPosition {
  scroll?: ScrollPosition;
  restoreRowId?: string;
}

interface ReadingAnchor {
  scroll?: ScrollPosition;
  focusKey?: string;
}

interface ViewportPositions {
  index?: ScrollPosition;
  list: ListPosition;
  reading: Map<number, ReadingAnchor>;
  followId?: number;
}

interface GlossarySession {
  page: ReadingPage;
  history: readonly ReadingPage[];
  dictionaryQuery: string;
  dictionaryCategory: GlossaryCategory;
  listQuery: string;
  listCategory: ListCategory;
  listContext: string | null;
  listGate?: LedgerGate;
  selectedRowId?: string;
  engineering: boolean;
  collapsedGroups: readonly string[];
  latestFrame: number;
}

export interface WorkspaceHistory {
  requests: Map<
    number,
    { session: GlossarySession; positions: ViewportPositions }
  >;
  recent: readonly TermRef[];
}

function newReading(
  frame: number,
  term?: TermRef,
  occurrence?: GlossaryOccurrence,
): ReadingPosition {
  const location = occurrence && {
    flowId: occurrence.flowId,
    stepKey: occurrence.stepKey,
    entityId: occurrence.entityId,
    attribute: occurrence.attribute,
    reason: occurrence.reason,
    snapshot: occurrence.snapshot,
    storyId: occurrence.storyId,
    authorStepRef: occurrence.authorStepRef,
    journeyId: occurrence.journeyId,
    sourceKind: occurrence.sourceKind,
  };
  return { term, occurrence: location, frame, compareOpen: false };
}

interface SessionOptions {
  workspaceHistory: WorkspaceHistory;
  requestId: number;
  target?: TermRef;
  occurrence?: GlossaryOccurrence;
  initiallyTechnical: boolean;
}

/** Each mounted session is keyed by workspace and request in the dialog. */
export function useGlossarySession({
  workspaceHistory,
  requestId,
  target,
  occurrence,
  initiallyTechnical,
}: SessionOptions) {
  const saved = workspaceHistory.requests.get(requestId);
  const positions = useRef<ViewportPositions>(undefined);
  if (!positions.current)
    positions.current = saved?.positions ?? { list: {}, reading: new Map() };

  const [session, setSession] = useState<GlossarySession>(() => {
    return (
      saved?.session ?? {
        page: {
          view: 'dictionary',
          reading: newReading(0, target, occurrence),
          narrowReading: target !== undefined,
        },
        history: [],
        dictionaryQuery: '',
        dictionaryCategory: 'all',
        listQuery: '',
        listCategory: 'all',
        listContext: null,
        engineering: initiallyTechnical,
        collapsedGroups: [],
        latestFrame: 0,
      }
    );
  });
  const [recent, setRecent] = useState(workspaceHistory.recent);

  useLayoutEffect(() => {
    const { requests } = workspaceHistory;
    requests.delete(requestId);
    if (positions.current)
      requests.set(requestId, { session, positions: positions.current });
    const oldest = requests.keys().next().value;
    if (oldest !== undefined && requests.size > 32) requests.delete(oldest);
    workspaceHistory.recent = recent;
    const frames = new Set([
      session.page.reading.frame,
      ...session.history.map(({ reading }) => reading.frame),
    ]);
    const anchors = positions.current?.reading;
    if (anchors && anchors.size > frames.size) {
      for (const frame of anchors.keys())
        if (!frames.has(frame)) anchors.delete(frame);
    }
  }, [workspaceHistory, requestId, session, recent]);

  function update(changes: Partial<GlossarySession>) {
    setSession((previous) => ({ ...previous, ...changes }));
  }

  function updatePage(changes: Partial<ReadingPage>) {
    setSession((previous) => ({
      ...previous,
      page: { ...previous.page, ...changes },
    }));
  }

  function updateReading(changes: Partial<ReadingPosition>) {
    setSession((previous) => ({
      ...previous,
      page: {
        ...previous.page,
        reading: { ...previous.page.reading, ...changes },
      },
    }));
  }

  const markRead = useCallback((term: TermRef) => {
    const key = termKey(term);
    setRecent((previous) =>
      previous[0] && termKey(previous[0]) === key
        ? previous
        : [term, ...previous.filter((entry) => termKey(entry) !== key)].slice(
            0,
            12,
          ),
    );
  }, []);

  const readTerm = useCallback(
    (term: TermRef, source?: GlossaryOccurrence, fromCitation = false) => {
      if (
        !fromCitation &&
        session.page.view === 'list' &&
        term.kind === 'object' &&
        positions.current
      ) {
        positions.current.list.restoreRowId = term.entityId;
      }
      setSession((previous) => {
        const { page } = previous;
        const samePosition =
          page.reading.term !== undefined &&
          termKey(page.reading.term) === termKey(term) &&
          page.reading.occurrence?.flowId === source?.flowId &&
          page.reading.occurrence?.stepKey === source?.stepKey &&
          page.reading.occurrence?.entityId === source?.entityId &&
          page.reading.occurrence?.attribute === source?.attribute &&
          page.reading.occurrence?.snapshot?.modelDigest ===
            source?.snapshot?.modelDigest &&
          page.reading.occurrence?.snapshot?.modelId ===
            source?.snapshot?.modelId &&
          page.reading.occurrence?.authorStepRef === source?.authorStepRef &&
          page.reading.occurrence?.sourceKind === source?.sourceKind &&
          page.reading.occurrence?.reason === source?.reason;
        const fromList = page.view === 'list';
        const rowId =
          fromList && !fromCitation && term.kind === 'object'
            ? term.entityId
            : undefined;
        return {
          ...previous,
          selectedRowId: rowId ?? previous.selectedRowId,
          latestFrame: samePosition
            ? previous.latestFrame
            : previous.latestFrame + 1,
          history:
            samePosition && !fromList
              ? previous.history
              : [...previous.history.slice(-31), page],
          page: {
            view: 'dictionary',
            reading: samePosition
              ? page.reading
              : newReading(previous.latestFrame + 1, term, source),
            narrowReading: true,
          },
        };
      });
    },
    [session.page.view],
  );

  function goBack() {
    setSession((previous) => {
      const page = previous.history.at(-1);
      return page
        ? { ...previous, page, history: previous.history.slice(0, -1) }
        : previous;
    });
  }

  return {
    session,
    recent,
    positions,
    update,
    updatePage,
    updateReading,
    markRead,
    readTerm,
    goBack,
  };
}
