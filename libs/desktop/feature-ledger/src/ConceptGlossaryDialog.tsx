import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ArrowLeft, Code2 } from 'lucide-react';
import {
  Alert,
  AlertDescription,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  Empty,
  EmptyTitle,
  Input,
  ScrollArea,
  SelectField,
  SelectItem,
  ToggleGroup,
  ToggleGroupItem,
  cn,
} from '@evidence/desktop-ui-kit';
import {
  type DiagnosticIndex,
  semanticTermKey as termKey,
  type GlossaryRouteIndex,
  type WorkspaceSearchRecords,
} from '@evidence/model-core';
import {
  GLOSSARY_GROUP_LABELS,
  GlossaryIndex,
  glossaryGroupOf,
} from './GlossaryIndex';
import { GlossaryReader } from './GlossaryReader';
import { ObjectListView } from './ObjectListView';
import {
  filterEntityLedger,
  LEDGER_GATE_LABELS,
  projectObjectRows,
  type LedgerEntityRow,
  type LedgerGate,
  type SearchableLedgerRow,
} from './entityLedgerProjection';
import { searchGlossary } from './glossaryProjection';
import type {
  GlossaryOccurrence,
  GlossaryQuestion,
  TermRef,
} from './glossaryTypes';
import {
  useGlossarySession,
  type GlossaryCategory,
  type ListCategory,
  type ListPosition,
  type ScrollPosition,
  type WorkspaceHistory,
} from './useGlossarySession';

interface ConceptGlossaryDialogProps {
  open: boolean;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
  records: WorkspaceSearchRecords;
  diagnostics: DiagnosticIndex | null;
  diagnosticsComplete?: boolean;
  diagnosticsNotice?: string | null;
  projectName: string;
  routes?: GlossaryRouteIndex;
  initiallyTechnical?: boolean;
  workspaceId: string;
  requestId: number;
  target?: TermRef;
  followTerm?: { term: TermRef; id: number };
  occurrence?: GlossaryOccurrence;
  renderStoryAction?: (entityId: string) => ReactNode;
  onRevealOnGraph: (id: string) => void;
  onAsk?: (question: GlossaryQuestion) => void;
  onLocateStory?: (item: GlossaryOccurrence) => void;
  onViewContract?: (item: GlossaryOccurrence) => void;
  onViewRoute?: (routeId: string, entityId: string, attribute?: string) => void;
  canDebug?: (item: GlossaryOccurrence) => boolean;
  onDebug?: (item: GlossaryOccurrence) => void;
  canViewContract?: (item: GlossaryOccurrence) => boolean;
  onReturn?: () => void;
  returnLabel?: string;
}

const LIST_CATEGORIES = {
  all: '全部对象',
  evidence: GLOSSARY_GROUP_LABELS.evidence,
  participant: GLOSSARY_GROUP_LABELS.participant,
  role: GLOSSARY_GROUP_LABELS.role,
  bound_route: '已绑定接口',
};
const DICTIONARY_CATEGORIES = {
  all: '全部词条',
  recent: '最近查看',
  ...GLOSSARY_GROUP_LABELS,
};
const ALL_CONTEXTS = 'all-contexts';
const ALL_GATES = 'all-gates';

type FocusDestination = 'search' | 'reader' | 'restore-reader';

export function ConceptGlossaryDialog(props: ConceptGlossaryDialogProps) {
  const { workspaceId, records, diagnostics, diagnosticsComplete, routes } =
    props;
  const getListRows = useMemo(() => {
    let rows: SearchableLedgerRow[] | undefined;
    return (
      category: ListCategory,
      query: string,
      context: string | null,
      gate?: LedgerGate,
    ) => {
      rows ??= projectObjectRows(
        diagnostics,
        records.projection.objects,
        records.stories,
        routes,
        diagnosticsComplete,
      );
      return filterEntityLedger(
        rows,
        category,
        query,
        context ?? undefined,
        gate,
      );
    };
  }, [diagnostics, diagnosticsComplete, records, routes]);
  const workspaceHistory = useMemo<WorkspaceHistory>(
    () => ({ requests: new Map(), recent: [] }),
    [workspaceId],
  );
  const sessionKey = JSON.stringify([workspaceId, props.requestId]);
  const activeSession = useRef(sessionKey);
  useLayoutEffect(() => {
    activeSession.current = sessionKey;
  }, [sessionKey]);

  return (
    <GlossaryDialogSession
      key={sessionKey}
      {...props}
      workspaceHistory={workspaceHistory}
      getListRows={getListRows}
      onCloseAutoFocus={(event) => {
        if (activeSession.current === sessionKey) props.onCloseAutoFocus(event);
        else event.preventDefault();
      }}
    />
  );
}

function GlossaryDialogSession({
  open,
  onClose,
  onCloseAutoFocus,
  diagnostics,
  diagnosticsComplete = true,
  diagnosticsNotice,
  projectName,
  records,
  routes: routeIndex,
  getListRows,
  initiallyTechnical = false,
  workspaceHistory,
  requestId,
  target,
  followTerm,
  occurrence,
  renderStoryAction,
  onRevealOnGraph,
  onAsk,
  onLocateStory,
  onViewContract,
  onViewRoute,
  canDebug,
  onDebug,
  canViewContract,
  onReturn,
  returnLabel,
}: ConceptGlossaryDialogProps & {
  workspaceHistory: WorkspaceHistory;
  getListRows: (
    category: ListCategory,
    query: string,
    context: string | null,
    gate?: LedgerGate,
  ) => LedgerEntityRow[];
}) {
  const {
    session,
    recent,
    positions,
    update,
    updatePage,
    updateReading,
    markRead,
    readTerm,
    goBack,
  } = useGlossarySession({
    workspaceHistory,
    requestId,
    target,
    occurrence,
    initiallyTechnical,
  });
  const { page, history } = session;
  const { view, reading, narrowReading } = page;
  const inList = view === 'list';
  const query = inList ? session.listQuery : session.dictionaryQuery;
  const projection = open ? records.projection : undefined;
  const stories = open && !inList ? records.stories : undefined;
  const contextChoices = useMemo(
    () =>
      projection?.objects.filter(
        (term) => term.entity.category === 'context',
      ) ?? [],
    [projection],
  );
  const listRows = useMemo(
    () =>
      open && inList
        ? getListRows(
            session.listCategory,
            session.listQuery,
            session.listContext,
            session.listGate,
          )
        : [],
    [
      getListRows,
      inList,
      open,
      session.listCategory,
      session.listContext,
      session.listGate,
      session.listQuery,
    ],
  );
  const indexTerms = useMemo(() => {
    if (inList || !projection) return [];
    const category = session.dictionaryCategory;
    const hasQuery = Boolean(session.dictionaryQuery.trim());
    if (category === 'recent' && !hasQuery) {
      return recent.flatMap(
        (term) => projection.byKey.get(termKey(term)) ?? [],
      );
    }
    const matches = hasQuery
      ? searchGlossary(projection, session.dictionaryQuery, stories, routeIndex)
      : projection.terms;
    if (category === 'all') return matches;
    if (category === 'recent') {
      const keys = new Set(recent.map(termKey));
      return matches.filter((term) => keys.has(termKey(term.ref)));
    }
    return matches.filter((term) => glossaryGroupOf(term) === category);
  }, [
    inList,
    projection,
    recent,
    routeIndex,
    session.dictionaryCategory,
    session.dictionaryQuery,
    stories,
  ]);

  const requested = reading.term;
  const exactTerm = requested && projection?.byKey.get(termKey(requested));
  const fallback =
    !exactTerm && requested?.kind === 'field'
      ? projection?.byKey.get(
          termKey({ kind: 'object', entityId: requested.entityId }),
        )
      : undefined;
  const resolvedTerm = exactTerm ?? fallback;
  const compareTerm =
    reading.compareTerm && projection?.byKey.get(termKey(reading.compareTerm));
  const savedOccurrence = reading.occurrence;
  const matchingOccurrences =
    exactTerm && savedOccurrence
      ? stories?.byTerm
          .get(termKey(exactTerm.ref))
          ?.filter(
            (entry) =>
              entry.flowId === savedOccurrence.flowId &&
              entry.stepKey === savedOccurrence.stepKey &&
              entry.entityId === savedOccurrence.entityId &&
              entry.attribute === savedOccurrence.attribute &&
              (!savedOccurrence.snapshot ||
                (entry.snapshot?.modelDigest ===
                  savedOccurrence.snapshot.modelDigest &&
                  entry.snapshot?.modelId ===
                    savedOccurrence.snapshot.modelId)) &&
              (!savedOccurrence.authorStepRef ||
                entry.authorStepRef === savedOccurrence.authorStepRef) &&
              (!savedOccurrence.storyId ||
                entry.storyId === savedOccurrence.storyId) &&
              (!savedOccurrence.journeyId ||
                entry.journeyId === savedOccurrence.journeyId) &&
              (!savedOccurrence.sourceKind ||
                entry.sourceKind === savedOccurrence.sourceKind) &&
              (savedOccurrence.reason === undefined ||
                entry.reason === savedOccurrence.reason),
          )
      : undefined;
  const currentOccurrence =
    matchingOccurrences?.length === 1 ? matchingOccurrences[0] : undefined;
  const termNotice =
    requested && projection && !exactTerm
      ? fallback
        ? '请求的字段已失效，已显示所属对象。'
        : '请求的词条在当前版本中已失效。'
      : undefined;
  const comparisonNotice =
    reading.compareOpen && reading.compareTerm && projection && !compareTerm
      ? '配对词条在当前版本中已失效。'
      : undefined;
  const occurrenceNotice =
    reading.occurrence && exactTerm && !currentOccurrence
      ? '原故事位置在当前版本中无法恢复。'
      : undefined;

  useLayoutEffect(() => {
    if (open && !inList && resolvedTerm) markRead(resolvedTerm.ref);
  }, [inList, markRead, open, resolvedTerm]);

  const search = useRef<HTMLInputElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const composing = useRef(false);
  const pendingFocus = useRef<FocusDestination>(undefined);
  const [focusVersion, setFocusVersion] = useState(0);
  const showMissingRow = useCallback(() => {
    if (positions.current) positions.current.list.restoreRowId = undefined;
    search.current?.focus();
  }, [positions]);
  const getListPosition = useCallback(
    () => positions.current?.list,
    [positions],
  );
  const getIndexScroll = useCallback(
    () => positions.current?.index,
    [positions],
  );
  const getReadingScroll = useCallback(
    () => positions.current?.reading.get(reading.frame)?.scroll,
    [positions, reading.frame],
  );

  const focusReading = useCallback(
    (restore: boolean) => {
      const heading = content.current?.querySelector<HTMLElement>(
        '[data-glossary-heading]',
      );
      const focusKey = restore
        ? positions.current?.reading.get(reading.frame)?.focusKey
        : undefined;
      const savedFocus = focusKey
        ? Array.from(
            content.current?.querySelectorAll<HTMLElement>(
              '[data-glossary-focus]',
            ) ?? [],
          ).find(
            (element) =>
              element.dataset.glossaryFocus === focusKey &&
              !element.matches(':disabled'),
          )
        : undefined;
      const destination = savedFocus ?? heading;
      destination?.focus({ preventScroll: true });
      if (!destination || document.activeElement !== destination)
        search.current?.focus();
    },
    [positions, reading.frame],
  );

  useLayoutEffect(() => {
    if (!open || !pendingFocus.current) return;
    const destination = pendingFocus.current;
    pendingFocus.current = undefined;
    if (destination === 'search' || termNotice) search.current?.focus();
    else focusReading(destination === 'restore-reader');
  }, [focusReading, focusVersion, open, termNotice]);

  useLayoutEffect(() => {
    const viewport = positions.current;
    if (
      !open ||
      !followTerm ||
      !viewport ||
      (viewport.followId !== undefined && viewport.followId >= followTerm.id)
    )
      return;
    viewport.followId = followTerm.id;
    if (requested && termKey(requested) === termKey(followTerm.term)) return;
    if (inList && viewport.list.restoreRowId === undefined)
      viewport.list.restoreRowId = session.selectedRowId;
    readTerm(followTerm.term, undefined, true);
    pendingFocus.current = 'reader';
  }, [
    followTerm,
    inList,
    open,
    positions,
    readTerm,
    requested,
    session.selectedRowId,
  ]);

  useLayoutEffect(() => {
    if (open && !inList && (termNotice || occurrenceNotice))
      search.current?.focus();
  }, [inList, occurrenceNotice, open, termNotice]);

  function rememberReaderFocus() {
    const active = document.activeElement?.closest<HTMLElement>(
      '[data-glossary-focus]',
    );
    if (!positions.current) return;
    const anchors = positions.current.reading;
    const focusKey = content.current?.contains(active ?? null)
      ? active?.dataset.glossaryFocus
      : undefined;
    // A click can hand off before the browser dispatches the last scroll event.
    const viewport = active?.closest<HTMLElement>(
      '[data-glossary-reader] [data-radix-scroll-area-viewport]',
    );
    anchors.set(reading.frame, {
      focusKey,
      scroll: viewport
        ? { top: viewport.scrollTop, left: viewport.scrollLeft }
        : anchors.get(reading.frame)?.scroll,
    });
  }

  function selectTerm(term: TermRef, source?: GlossaryOccurrence) {
    if (!inList) rememberReaderFocus();
    readTerm(term, source);
    pendingFocus.current = 'reader';
    setFocusVersion((version) => version + 1);
  }

  function clearFilters() {
    update(
      inList
        ? {
            listQuery: '',
            listCategory: 'all',
            listContext: null,
            listGate: undefined,
          }
        : { dictionaryQuery: '', dictionaryCategory: 'all' },
    );
    search.current?.focus();
  }

  const filtersActive = inList
    ? query !== '' ||
      session.listCategory !== 'all' ||
      session.listContext !== null ||
      session.listGate !== undefined
    : query !== '' || session.dictionaryCategory !== 'all';
  const showIndex = !narrowReading || !resolvedTerm;
  const bindingsUnavailable =
    session.listCategory === 'bound_route' && routeIndex === undefined;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <DialogContent
        ref={content}
        data-workbench-glossary=""
        className="flex h-[min(80dvh,var(--spacing-ledger-dialog-max-height))] max-w-[min(94vw,var(--spacing-ledger-dialog-max-width))] flex-col overflow-clip overscroll-contain max-[731px]:h-dvh max-[731px]:max-w-none max-[731px]:rounded-none"
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          if (
            !inList &&
            resolvedTerm &&
            !termNotice &&
            !occurrenceNotice &&
            (narrowReading || !window.matchMedia?.('(width < 731px)').matches)
          ) {
            focusReading(true);
          } else if (
            !inList ||
            !content.current?.contains(document.activeElement)
          ) {
            search.current?.focus();
          }
        }}
        onCloseAutoFocus={onCloseAutoFocus}
      >
        <header className="shrink-0 border-b border-border px-4 pt-2.5 pb-3">
          <DialogTitle asChild className="pr-9 text-base font-semibold">
            <h1>业务概念词典</h1>
          </DialogTitle>
          <DialogDescription className="sr-only">
            查阅业务对象、字段、规则及其来源
          </DialogDescription>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Input
              ref={search}
              type="search"
              aria-label={inList ? '搜索列表' : '搜索词典'}
              placeholder={
                inList ? '搜索对象、角色、接口…' : '搜索概念、字段、规则…'
              }
              className="min-w-40 flex-1"
              value={query}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (inList) update({ listQuery: value });
                else {
                  update({ dictionaryQuery: value });
                  updatePage({ narrowReading: false });
                }
              }}
              onCompositionStart={() => {
                composing.current = true;
              }}
              onCompositionEnd={() => {
                composing.current = false;
              }}
              onKeyDown={(event) => {
                if (
                  event.key !== 'Enter' ||
                  composing.current ||
                  event.nativeEvent.isComposing ||
                  event.nativeEvent.keyCode === 229
                )
                  return;
                event.preventDefault();
                if (inList) {
                  if (listRows[0])
                    selectTerm({ kind: 'object', entityId: listRows[0].id });
                } else if (indexTerms[0]) selectTerm(indexTerms[0].ref);
              }}
            />
            {inList ? (
              <SelectField
                aria-label="分类筛选"
                value={session.listCategory}
                onValueChange={(value) => {
                  update({ listCategory: value as ListCategory });
                }}
              >
                {Object.entries(LIST_CATEGORIES).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectField>
            ) : (
              <SelectField
                aria-label="分类筛选"
                value={session.dictionaryCategory}
                onValueChange={(value) => {
                  update({ dictionaryCategory: value as GlossaryCategory });
                  updatePage({ narrowReading: false });
                }}
              >
                {Object.entries(DICTIONARY_CATEGORIES).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectField>
            )}
            <ToggleGroup
              aria-label="词典视图"
              type="single"
              segmented
              value={view}
              onValueChange={(value) => {
                if (value === 'list' || value === 'dictionary')
                  updatePage({ view: value });
              }}
            >
              <ToggleGroupItem value="dictionary">词典</ToggleGroupItem>
              <ToggleGroupItem value="list">列表</ToggleGroupItem>
            </ToggleGroup>
            <Button
              size="sm"
              variant={session.engineering ? 'secondary' : 'outline'}
              aria-pressed={session.engineering}
              onClick={() => update({ engineering: !session.engineering })}
            >
              <Code2 aria-hidden="true" />
              工程信息
            </Button>
          </div>
        </header>
        <div aria-live="polite">
          {session.engineering && diagnosticsNotice && (
            <p className="px-3 pt-2 text-xs text-muted-foreground">
              {diagnosticsNotice}
            </p>
          )}
        </div>
        {!inList && (termNotice || comparisonNotice || occurrenceNotice) ? (
          <Alert className="mx-3 mt-2 shrink-0" role="status">
            <AlertDescription>
              {termNotice ?? comparisonNotice ?? occurrenceNotice}
            </AlertDescription>
          </Alert>
        ) : null}
        {inList ? (
          <div className="flex min-h-0 flex-1 flex-col">
            {open && (
              <GlossaryList
                getPosition={getListPosition}
                filterKey={JSON.stringify([
                  session.listCategory,
                  session.listContext,
                  session.listGate,
                  session.listQuery,
                ])}
                rows={listRows}
                projectName={projectName}
                showTechnical={session.engineering}
                bindingsKnown={routeIndex !== undefined}
                toolbarFilters={
                  <>
                    <SelectField
                      aria-label="业务边界"
                      value={session.listContext ?? ALL_CONTEXTS}
                      onValueChange={(value) => {
                        update({
                          listContext: value === ALL_CONTEXTS ? null : value,
                        });
                      }}
                    >
                      <SelectItem value={ALL_CONTEXTS}>全部业务边界</SelectItem>
                      {contextChoices.map(({ entity, label }) => (
                        <SelectItem key={entity.id} value={entity.id}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectField>
                    <SelectField
                      aria-label="检查状态"
                      value={session.listGate ?? ALL_GATES}
                      onValueChange={(value) =>
                        update({
                          listGate:
                            value === ALL_GATES
                              ? undefined
                              : (value as LedgerGate),
                        })
                      }
                    >
                      <SelectItem value={ALL_GATES}>全部检查状态</SelectItem>
                      {Object.entries(LEDGER_GATE_LABELS).map(
                        ([value, label]) => (
                          <SelectItem key={value} value={value}>
                            {label}
                          </SelectItem>
                        ),
                      )}
                    </SelectField>
                    {filtersActive && (
                      <Button size="xs" variant="ghost" onClick={clearFilters}>
                        清空筛选
                      </Button>
                    )}
                  </>
                }
                emptyMessage={
                  bindingsUnavailable
                    ? null
                    : session.listCategory === 'bound_route' &&
                        !query.trim() &&
                        !session.listContext &&
                        !session.listGate
                      ? '当前暂无已绑定接口的业务对象。'
                      : undefined
                }
                selectedRowId={session.selectedRowId}
                onMissingFocusedRow={showMissingRow}
                onSelect={(entityId) =>
                  selectTerm({ kind: 'object', entityId })
                }
                onRevealOnGraph={(id) => {
                  if (positions.current)
                    positions.current.list.restoreRowId = id;
                  onRevealOnGraph(id);
                }}
                renderStoryAction={renderStoryAction}
              />
            )}
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,250px)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] max-[731px]:grid-cols-1">
            <GlossaryIndex
              terms={indexTerms}
              selected={resolvedTerm?.ref}
              engineering={session.engineering}
              searched={Boolean(query.trim())}
              recent={session.dictionaryCategory === 'recent'}
              className={cn(!showIndex && 'max-[731px]:hidden')}
              getScroll={getIndexScroll}
              onScrollPositionChange={(scroll) => {
                if (open && positions.current) positions.current.index = scroll;
              }}
              collapsedGroups={session.collapsedGroups}
              onSetCollapsed={(label, collapsed) =>
                update({
                  collapsedGroups: collapsed
                    ? [...session.collapsedGroups, label]
                    : session.collapsedGroups.filter(
                        (group) => group !== label,
                      ),
                })
              }
              onSelect={selectTerm}
              onClear={filtersActive ? clearFilters : undefined}
            />
            <ReadingArea
              getScroll={getReadingScroll}
              onScrollPositionChange={(scroll) => {
                // Exit animation keeps the empty viewport mounted at scrollTop 0.
                if (!open || !positions.current) return;
                const anchors = positions.current.reading;
                anchors.set(reading.frame, {
                  ...anchors.get(reading.frame),
                  scroll,
                });
              }}
              className={cn(showIndex && 'max-[731px]:hidden')}
            >
              {projection && stories && resolvedTerm ? (
                <GlossaryReader
                  projection={projection}
                  term={resolvedTerm.ref}
                  occurrence={currentOccurrence}
                  occurrences={stories.byTerm}
                  occurrenceCounts={stories.definitionCounts}
                  routes={routeIndex}
                  diagnostics={diagnostics}
                  diagnosticsComplete={diagnosticsComplete}
                  engineering={session.engineering}
                  compareTerm={compareTerm?.ref}
                  compareOpen={reading.compareOpen}
                  onCompareTermChange={(term) =>
                    updateReading({ compareTerm: term })
                  }
                  onCompareOpenChange={(compareOpen) =>
                    updateReading({ compareOpen })
                  }
                  expandedIndirect={reading.expandedIndirect ?? false}
                  onExpandedIndirectChange={(expandedIndirect) =>
                    updateReading({ expandedIndirect })
                  }
                  onOpenTerm={selectTerm}
                  onLocate={(entityId) => {
                    rememberReaderFocus();
                    onRevealOnGraph(entityId);
                  }}
                  onViewStory={
                    onLocateStory &&
                    ((item) => {
                      rememberReaderFocus();
                      onLocateStory(item);
                    })
                  }
                  canViewContract={canViewContract}
                  onViewContract={
                    onViewContract &&
                    ((item) => {
                      rememberReaderFocus();
                      onViewContract(item);
                    })
                  }
                  onViewRoute={
                    onViewRoute &&
                    ((routeId, entityId, attribute) => {
                      rememberReaderFocus();
                      onViewRoute(routeId, entityId, attribute);
                    })
                  }
                  canDebug={canDebug}
                  onChainDebug={
                    onDebug &&
                    ((item) => {
                      rememberReaderFocus();
                      onDebug(item);
                    })
                  }
                  onAskAI={
                    onAsk &&
                    ((question) => {
                      rememberReaderFocus();
                      onAsk(question);
                    })
                  }
                />
              ) : (
                <Empty className="min-h-32">
                  <EmptyTitle>从索引选择一个词条。</EmptyTitle>
                </Empty>
              )}
            </ReadingArea>
          </div>
        )}
        {onReturn || history.length > 0 || (!inList && resolvedTerm) ? (
          <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border px-4 py-2">
            {onReturn ? (
              <Button size="xs" variant="outline" onClick={onReturn}>
                <ArrowLeft aria-hidden="true" />
                {returnLabel ?? '返回来源'}
              </Button>
            ) : null}
            {history.length ? (
              <Button
                size="xs"
                variant="ghost"
                onClick={() => {
                  const previous = history.at(-1);
                  goBack();
                  if (previous?.view !== 'list') {
                    pendingFocus.current = previous?.reading.term
                      ? 'restore-reader'
                      : 'search';
                    setFocusVersion((version) => version + 1);
                  }
                }}
              >
                上一页
              </Button>
            ) : null}
            {!inList && resolvedTerm ? (
              <Button
                className="ml-auto min-[731px]:hidden"
                size="xs"
                variant="ghost"
                onClick={() => {
                  updatePage({ narrowReading: showIndex });
                  pendingFocus.current = showIndex
                    ? 'restore-reader'
                    : 'search';
                  setFocusVersion((version) => version + 1);
                }}
              >
                {showIndex ? '查看词条' : '索引'}
              </Button>
            ) : null}
          </footer>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ReadingArea({
  children,
  className,
  getScroll,
  onScrollPositionChange,
}: {
  children: ReactNode;
  className?: string;
  getScroll: () => ScrollPosition | undefined;
  onScrollPositionChange: (position: ScrollPosition) => void;
}) {
  const scrollArea = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const viewport = scrollArea.current?.querySelector<HTMLElement>(
      '[data-radix-scroll-area-viewport]',
    );
    const scroll = getScroll();
    if (viewport) {
      viewport.scrollTop = scroll?.top ?? 0;
      viewport.scrollLeft = scroll?.left ?? 0;
    }
  }, [getScroll]);

  return (
    <ScrollArea
      ref={scrollArea}
      data-glossary-reader=""
      className={cn(
        'min-h-0 min-w-0 [&_[data-radix-scroll-area-viewport]]:overscroll-contain',
        className,
      )}
      onScrollCapture={(event) => {
        if (
          !(event.target instanceof HTMLElement) ||
          !event.target.matches('[data-radix-scroll-area-viewport]')
        )
          return;
        onScrollPositionChange({
          top: event.target.scrollTop,
          left: event.target.scrollLeft,
        });
      }}
    >
      {children}
    </ScrollArea>
  );
}

function GlossaryList({
  getPosition,
  filterKey,
  ...props
}: Omit<
  Parameters<typeof ObjectListView>[0],
  'focusedRowId' | 'scrollPosition' | 'onScrollPositionChange'
> & {
  getPosition: () => ListPosition | undefined;
  filterKey: string;
}) {
  const [initialFocus, setInitialFocus] = useState(() => ({
    rowId: getPosition()?.restoreRowId,
    filterKey,
  }));
  const focusedRowId =
    initialFocus.filterKey === filterKey ? initialFocus.rowId : undefined;
  useLayoutEffect(() => {
    if (initialFocus.filterKey === filterKey) return;
    const position = getPosition();
    if (position) position.restoreRowId = undefined;
    setInitialFocus({ rowId: undefined, filterKey });
  }, [filterKey, getPosition, initialFocus.filterKey]);
  const [scrollPosition] = useState(() => getPosition()?.scroll);
  function rememberRow(target: EventTarget) {
    if (!(target instanceof Element)) return;
    const row = target.closest<HTMLElement>('[data-glossary-row]');
    const position = getPosition();
    if (!row || !position) return;
    position.restoreRowId = row.dataset.glossaryRow;
    // Activation can close the list before a queued scroll event is delivered.
    const viewport = row.closest<HTMLElement>('[data-glossary-list-scroll]');
    if (viewport) {
      position.scroll = { top: viewport.scrollTop, left: viewport.scrollLeft };
    }
  }
  return (
    <div
      className="min-h-0 flex-1"
      onPointerDownCapture={(event) => rememberRow(event.target)}
      onKeyDownCapture={(event) => {
        if (event.key === 'Enter' || event.key === ' ')
          rememberRow(event.target);
      }}
      onFocusCapture={(event) => {
        const position = getPosition();
        if (
          position &&
          focusedRowId &&
          event.target.dataset.glossaryRow === focusedRowId
        ) {
          position.restoreRowId = undefined;
        }
      }}
    >
      <ObjectListView
        {...props}
        focusedRowId={focusedRowId}
        scrollPosition={scrollPosition}
        onScrollPositionChange={(scroll) => {
          const position = getPosition();
          if (position) position.scroll = scroll;
        }}
      />
    </div>
  );
}
