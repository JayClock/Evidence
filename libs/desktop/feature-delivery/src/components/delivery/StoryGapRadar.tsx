import {
  deliveryCaseSource as caseSource,
  deliveryOccurrenceExample as contractExample,
  indexDeliveryOccurrences,
  type DeliveryStoryCall as ContractCall,
} from '@evidence/acceptance-compiler';
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { rootEntries } from '@evidence/api/delivery';
import {
  auditUnpairedRequests,
  uniqueMatch,
  formatBusinessQuantity,
  receiptCalculation,
  receiptFieldValue,
} from '@evidence/model-core';
import { type EditorClient } from '@evidence/model-session/view';
import {
  canonicalStepRef,
  findAttribute,
  groupDefinedBy,
  type DomainModelDocument,
} from '@evidence/schema';
import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type {
  DeliveryReviewRoute,
  DocumentationOperation,
  LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';
import {
  Badge,
  Button,
  SelectField,
  SelectItem,
} from '@evidence/desktop-ui-kit';
import { buildFlowReviewTree } from '../../model/buildFlowReviewTree';
import {
  contractRows,
  matchesContractTarget,
  resolveContractTarget,
  visibleContractRows,
  type ContractBrowseMode,
  type ContractBrowseView,
  type ContractRow,
  type DeliveryOpenTarget,
} from '../../model/contractBrowser';
import {
  conceptFocusKey,
  contractFieldGroups,
  isModeledContractField,
  type DeliveryConceptLookup,
} from '../../model/conceptNavigation';
import { resolveAcceptanceTarget } from '../../model/acceptanceCases';
import type { AcceptanceReceipts } from '../../model/acceptanceReceipts';
import { StoryDeleteDialog } from './StoryDeleteDialog';
import { ReadStoryRoles } from './ReadStoryRoles';
import { RouteContractInspector } from './RouteContractInspector';
import { ImplementationContextPanel } from './ImplementationContextPanel';
import type { DeliveryHubController } from '../../state/useDeliveryHub';
import { RouteEvidencePane } from './RouteEvidencePane';
import {
  NegativeCaseEvidence,
  RouteNegativeChecks,
} from './RouteNegativeChecks';

const modeLabels = {
  stories: '按故事',
  routes: '按接口',
  negative: '异常校验',
} satisfies Record<ContractBrowseMode, string>;

type Props = {
  analysis: LiveDeliveryPreview;
  session?: EditorClient;
  implementationContext?: DeliveryHubController['implementationContext'];
  mode: ContractBrowseMode;
  onMode: (mode: ContractBrowseMode) => void;
  view: ContractBrowseView;
  onView: (view: ContractBrowseView) => void;
  onNavigate: (mode: ContractBrowseMode, target: DeliveryOpenTarget) => void;
  listPositions: Partial<Record<ContractBrowseMode, number>>;
  stale: boolean;
  disabled: boolean;
  onOpenAcceptance: (storyId: string, target?: DeliveryOpenTarget) => void;
  onDebugStep?: (flowId: string, intent: ChainStepOpenIntent) => void;
  acceptanceReceipts?: AcceptanceReceipts | null;
  onLocateStory?: (
    flowId: string,
    stepRef?: string,
    fieldName?: string,
  ) => void;
  onFocusEntity?: (ref: string) => void;
  onViewConcept?: (
    focusKey: string,
    ...args: Parameters<DeliveryConceptLookup>
  ) => void;
  onGenerate?: (ref: string, capability: string) => void;
  openDocumentation?: (target: DocumentationOperation) => Promise<void>;
  actions?: ReactNode;
};

function storyGroups(document?: DomainModelDocument) {
  return [
    {
      name: '主业务故事',
      items: document?.stories.filter((s) => s.kind === 'primary') ?? [],
    },
    {
      name: '违约分支',
      items: document?.stories.filter((s) => s.kind === 'breach_branch') ?? [],
    },
    { name: '领域生命周期', items: document?.domainStories ?? [] },
    { name: '查阅故事', items: document?.readStories ?? [] },
  ];
}

function OpenDocumentationButton({ open }: { open: () => Promise<void> }) {
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState<string>();
  return (
    <div>
      <Button
        variant="outline"
        size="xs"
        disabled={opening}
        onClick={async () => {
          setOpening(true);
          setError(undefined);
          try {
            await open();
          } catch (error) {
            setError(error instanceof Error ? error.message : String(error));
          } finally {
            setOpening(false);
          }
        }}
      >
        打开已发布 API 文档
      </Button>
      {error && (
        <p role="alert" className="mt-1 text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

function ContractListItem({
  row,
  compact,
  showStory,
  pressed,
  onSelect,
}: {
  row: ContractRow;
  compact: boolean;
  showStory: boolean;
  pressed: boolean;
  onSelect: () => void;
}) {
  const { call, root, route } = row;
  const method = root ? 'GET' : route?.method;
  const path = root ? '/' : route?.path;
  const title = root ? '发现服务与可用操作' : route?.summary;
  return (
    <button
      type="button"
      aria-label={call ? undefined : `${method} ${path}`}
      aria-pressed={pressed}
      title={call ? undefined : `${method} ${path}`}
      className="block w-full rounded px-2 py-1.5 text-left wrap-anywhere hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none aria-pressed:bg-accent"
      onClick={onSelect}
    >
      {compact && <span className="block font-medium">{title}</span>}
      {call ? (
        <span className="grid gap-1.5 px-1 py-1">
          <span className="text-[13px] font-semibold">
            <span className={showStory ? undefined : 'sr-only'}>
              {call.flow.title} ·{' '}
            </span>
            {method} · 第 {call.step.sequence} 步 · {call.step.workObjectLabel}
          </span>
          <span className="text-[11px] text-muted-foreground">
            {path ?? '未绑定接口'}
          </span>
          <code className="sr-only">{call.step.ref}</code>
        </span>
      ) : !compact && method ? (
        <span className="flex items-baseline gap-2">
          <Badge variant={method === 'GET' ? 'secondary' : 'info'}>
            {method}
          </Badge>
          <code className="min-w-0 [overflow-wrap:anywhere]">{path}</code>
        </span>
      ) : !method ? (
        <span className="text-muted-foreground">未绑定接口</span>
      ) : null}
      {!call && !compact && title && (
        <span className="mt-1 block text-muted-foreground">{title}</span>
      )}
    </button>
  );
}

function CallFields({
  call,
  route,
  document,
  compact,
  onViewConcept,
  hasAttribute,
}: {
  call: ContractCall;
  route: DeliveryReviewRoute;
  document: DomainModelDocument | undefined;
  compact: boolean;
  onViewConcept?: (focusKey: string, attribute: string) => void;
  hasAttribute?: (name: string) => boolean;
}) {
  const { step } = call;
  const example = contractExample(route, call.flow.storyId, step.ref);
  if (!example || example.expectedStatus >= 400) return null;

  const values = { ...example.value, ...example.requestBody };
  const fields =
    route.method === 'GET'
      ? (route.responseFields ?? route.outputFields)
      : compact
        ? [...route.derived, ...route.fields, ...route.serviceValues]
        : [...route.fields, ...route.serviceValues, ...route.derived];
  const facts = fields
    .flatMap((field) => {
      const value = values[field.name];
      if (value === undefined) return [];
      const { valueType } = field;
      const formatted =
        valueType === 'int' || valueType === 'uint' || valueType === 'money'
          ? formatBusinessQuantity({ ...field, valueType }, value, 'symbol')
          : undefined;
      const rule = field.ruleRef
        ? document?.rules.find(({ id }) => id === field.ruleRef)
        : undefined;
      return [
        {
          name: field.name,
          label: field.label,
          reason: field.reason,
          rawValue: value,
          ...receiptFieldValue(
            field,
            value,
            formatted ??
              (typeof value === 'string' ? value : JSON.stringify(value)),
          ),
          rule,
        },
      ];
    })
    .slice(0, compact ? 3 : undefined);
  if (!facts.length) return null;

  if (!compact) {
    const result = facts.find(({ reason }) => reason === 'derived');
    const calculation =
      result &&
      receiptCalculation(
        result.rule,
        route.entityRef,
        result,
        facts.filter(({ reason }) => reason === 'caller'),
      );
    return (
      <>
        {calculation && (
          <p className="py-2 text-[13px] font-semibold tabular-nums">
            {calculation}
          </p>
        )}
        <dl aria-label="调用字段" className="divide-y divide-border">
          {facts.map((field) => (
            <div
              key={field.name}
              className="grid grid-cols-2 items-center gap-2 py-3 @min-[44rem]/delivery-main:grid-cols-[2fr_3fr]"
            >
              <dt className="font-medium">
                {field.label}
                <code className="block text-[11px] text-muted-foreground">
                  {field.name}
                </code>
                {onViewConcept &&
                  hasAttribute?.(field.name) &&
                  isModeledContractField(route, field.name) && (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      aria-label={`调用字段词典：${field.name}`}
                      data-concept-focus={conceptFocusKey(
                        'call',
                        route.entityRef,
                        field.name,
                      )}
                      onClick={() =>
                        onViewConcept(
                          conceptFocusKey('call', route.entityRef, field.name),
                          field.name,
                        )
                      }
                    >
                      词典
                    </Button>
                  )}
              </dt>
              <dd className="grid items-center gap-2 text-right tabular-nums @min-[44rem]/delivery-main:grid-cols-2">
                <span className="text-muted-foreground @min-[44rem]/delivery-main:text-left">
                  {field.reason === 'derived'
                    ? '规则计算'
                    : route.method === 'GET'
                      ? '响应字段'
                      : field.reason === 'caller'
                        ? '请求传入'
                        : '服务返回'}
                </span>
                <span className="font-medium">{field.value}</span>
              </dd>
            </div>
          ))}
        </dl>
      </>
    );
  }
  return (
    <dl
      aria-label="调用字段"
      className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1.5"
    >
      {facts.map(({ name, label, value, rule }) => (
        <div key={name} className="contents">
          <dt className="font-medium">{label}</dt>
          <dd className="flex flex-wrap justify-between gap-x-2 wrap-anywhere">
            <span className="tabular-nums">{value}</span>
            {rule && (
              <span className="ms-2 text-muted-foreground">{rule.label}</span>
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function RouteLinks({
  analysis,
  row,
}: {
  analysis: LiveDeliveryPreview;
  row: ContractRow;
}) {
  const route = row.route;
  if (!route) return null;
  const links = analysis.preview.network.edges
    .filter((edge) => edge.targetId === route.id && edge.rel.startsWith('ev:'))
    .map(
      (edge) =>
        [
          edge.rel,
          { href: route.path, title: edge.affordance?.title ?? route.summary },
        ] as const,
    );
  const root =
    analysis.openapi.paths['/']?.get &&
    rootEntries(analysis.reviewRoutes).find(
      (entry) => entry.route.id === route.id,
    );
  if (root) links.push([root.rel, { href: route.path, title: route.summary }]);
  if (!links.length) return null;
  return (
    <details>
      <summary className="cursor-pointer py-1">HAL · 发现链接</summary>
      <pre className="whitespace-pre-wrap wrap-anywhere rounded bg-muted p-2">
        {JSON.stringify({ _links: Object.fromEntries(links) }, null, 2)}
      </pre>
    </details>
  );
}

export function StoryGapRadar({
  analysis,
  session,
  implementationContext,
  mode,
  onMode,
  view,
  onView,
  onNavigate,
  listPositions,
  stale,
  disabled,
  onOpenAcceptance,
  onDebugStep,
  acceptanceReceipts,
  onLocateStory,
  onFocusEntity,
  onViewConcept,
  onGenerate,
  openDocumentation,
  actions,
}: Props) {
  const document = session?.getDocument();
  const [deleting, setDeleting] = useState<{
    id: string;
    document: DomainModelDocument;
  }>();
  const tree = useMemo(() => buildFlowReviewTree(analysis), [analysis]);
  const occurrences = indexDeliveryOccurrences(analysis);
  const rows = useMemo(
    () => contractRows(analysis, mode, occurrences),
    [analysis, mode, occurrences],
  );
  const groups = storyGroups(document);
  const names = new Map(
    analysis.storyFlows.map(({ storyId, title }) => [storyId, title]),
  );
  for (const { items } of groups)
    for (const item of items) names.set(item.id, item.title);
  for (const route of analysis.reviewRoutes)
    for (const id of route.activatedByStories ?? [])
      if (!names.has(id)) names.set(id, id);
  const visible = visibleContractRows(rows, view, occurrences, names);

  const selected = view.selection;
  const concept = view.requested ? selected?.concept : undefined;
  const hasSpecificSelection =
    selected &&
    (selected.routeId !== undefined ||
      selected.stepRef !== undefined ||
      selected.sequence !== undefined ||
      selected.caseId !== undefined);
  const listTarget = hasSpecificSelection
    ? mode === 'routes' && selected.routeId !== undefined
      ? { routeId: selected.routeId }
      : selected
    : undefined;
  const requested = listTarget && resolveContractTarget(rows, listTarget);
  const requestedRow =
    requested?.status === 'found' ? requested.row : undefined;
  const ambiguous = requested?.status === 'ambiguous';
  const readStory = document?.readStories.find(({ id }) => id === view.storyId);
  const requestedRead = mode === 'routes' && readStory && selected?.stepRef;
  const invalid = Boolean(
    ambiguous ||
      (concept && !hasSpecificSelection) ||
      (concept?.revision !== undefined &&
        !stale &&
        concept.revision !== analysis.revision) ||
      (requestedRead &&
        analysis.readBindings?.filter(
          ({ ref, storyId, stepId, routeId }) =>
            storyId === readStory.id &&
            ref === requestedRead &&
            ref === canonicalStepRef(storyId, stepId) &&
            routeId === selected.routeId,
        ).length !== 1) ||
      (selected &&
        (hasSpecificSelection
          ? !requestedRow || (view.requested && !visible.includes(requestedRow))
          : view.requested &&
            !!selected.storyId &&
            !names.has(selected.storyId))),
  );
  const current = invalid
    ? undefined
    : requestedRow && visible.includes(requestedRow)
      ? requestedRow
      : visible[0];
  const route = current?.route;
  const routeMode = mode === 'routes';
  const node = route && tree.byRouteId.get(route.id);
  const routeCalls = route
    ? (occurrences.callsByRoute.get(route.id) ?? [])
    : [];
  const chosenCalls =
    routeMode && selected?.routeId === route?.id
      ? routeCalls.filter(
          ({ flow, step }) =>
            flow.storyId === selected?.storyId &&
            step.ref === selected?.stepRef,
        )
      : [];
  const chosenCall =
    chosenCalls.length === 1 &&
    (selected?.sequence === undefined ||
      selected.sequence === chosenCalls[0]?.step.sequence)
      ? chosenCalls[0]
      : undefined;
  const domainCall =
    routeMode &&
    selected?.storyId &&
    selected.stepRef &&
    route &&
    document?.domainStories
      ?.find(({ id }) => id === selected.storyId)
      ?.steps.some(
        (step, index) =>
          canonicalStepRef(selected.storyId!, step.id) === selected.stepRef &&
          `route.${step.operation}.${step.entityRef}` === route.id &&
          (selected.sequence === undefined || index + 1 === selected.sequence),
      );
  const selectedCallMissing =
    routeMode &&
    requestedRow === current &&
    !!selected?.stepRef &&
    !requestedRead &&
    !domainCall &&
    !chosenCall;
  const call = current?.call ?? chosenCall;
  const selectedExample = route?.examples.find(
    ({ label }) => label === view.exampleLabel,
  );
  const exampleCalls =
    selectedExample &&
    routeCalls.filter(
      ({ flow, step }) =>
        flow.storyId === selectedExample.flowId &&
        step.ref === selectedExample.occurrenceId,
    );
  const sourceLocation = call
    ? call.location
    : current?.target.storyId && current.target.stepRef
      ? { flowId: current.target.storyId, stepKey: current.target.stepRef }
      : (domainCall || requestedRead) && selected?.storyId && selected.stepRef
        ? { flowId: selected.storyId, stepKey: selected.stepRef }
        : undefined;
  const lookupLocation =
    sourceLocation ??
    (exampleCalls && exampleCalls.length === 1
      ? exampleCalls[0]!.location
      : undefined);
  const routeEntity =
    route && document?.entities.find(({ id }) => id === route.entityRef);
  const hasAttribute = (name: string) =>
    Boolean(findAttribute(routeEntity, name));
  const conceptUnavailable =
    !!concept &&
    !stale &&
    (!node ||
      !routeEntity ||
      route?.entityRef !== concept.entityId ||
      selectedCallMissing ||
      (concept.attribute !== undefined &&
        (!hasAttribute(concept.attribute) ||
          !isModeledContractField(node.route, concept.attribute) ||
          !contractFieldGroups(node.route).some(({ fields }) =>
            fields.some(({ name }) => name === concept.attribute),
          ))));
  const viewRouteConcept =
    route && routeEntity && onViewConcept && !selectedCallMissing
      ? (focusKey: string, attribute?: string) =>
          onViewConcept(focusKey, route.entityRef, attribute, lookupLocation)
      : undefined;
  const negative = current?.negative;
  const negativeKey =
    negative && JSON.stringify([current?.target.routeId, negative.id]);
  const prerequisitesExpanded =
    !!negativeKey && view.prerequisitesCase === negativeKey;
  const onPrerequisitesExpanded = (open: boolean) =>
    onView({ ...view, prerequisitesCase: open ? negativeKey : undefined });
  const source = negative && caseSource(negative);
  const activeStory =
    call?.flow.storyId ?? source?.sourceFlowId ?? view.storyId;
  const compiled = activeStory
    ? uniqueMatch(occurrences.compiled.get(activeStory))
    : undefined;
  const canViewAcceptance =
    !!activeStory && (negative ? !!call : !!compiled || !!call) && !invalid;
  const readiness =
    call &&
    uniqueMatch(
      occurrences.readiness
        .get(call.flow.storyId)
        ?.get(call.location.stepKey)
        ?.filter(
          ({ stepId, stepSequence }) =>
            stepId === call.step.stepId && stepSequence === call.step.sequence,
        ),
    );
  const routeAvailability =
    current &&
    route &&
    (call || negative) &&
    resolveAcceptanceTarget(
      analysis,
      {
        routeId: route.id,
        ...(call && { storyId: call.flow.storyId, stepRef: call.step.ref }),
        ...(negative && { caseId: negative.id }),
      },
      acceptanceReceipts,
    );
  const debug = routeAvailability ? routeAvailability.target : undefined;
  const readOnlyReason = routeAvailability
    ? routeAvailability.unavailableReason
    : undefined;

  const list = useRef<HTMLDivElement>(null);
  const detail = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    if (list.current) list.current.scrollTop = listPositions[mode] ?? 0;
  }, [mode, listPositions]);
  useLayoutEffect(() => {
    if (!view.focus || !selected) return;
    if (concept && stale) return;
    if (!concept && !current) return;
    const destination = concept
      ? invalid || conceptUnavailable
        ? searchRef.current
        : detail.current?.querySelector<HTMLElement>('[data-concept-target]')
      : list.current?.querySelector<HTMLButtonElement>(
          'button[aria-pressed=true]',
        );
    destination?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    destination?.focus({ preventScroll: true });
    onView({ ...view, focus: false });
  }, [
    concept,
    conceptUnavailable,
    current,
    invalid,
    selected,
    onView,
    stale,
    view,
  ]);

  const gaps = analysis.uncoveredCapabilities.filter(
    (gap) => !view.context || gap.contextRef === view.context,
  );
  const missing = useMemo(
    () =>
      document
        ? auditUnpairedRequests(document).filter(({ entityId }) =>
            analysis.reviewRoutes.some(
              (item) =>
                item.entityRef === entityId &&
                (!view.context || view.context === item.contextRef),
            ),
          )
        : [],
    [analysis.reviewRoutes, document, view.context],
  );
  const generate = (entity: string, capability: string) => (
    <Button
      variant="outline"
      size="xs"
      disabled={disabled || !onGenerate}
      onClick={() => onGenerate?.(entity, capability)}
    >
      AI 生成故事
    </Button>
  );
  const filter = (patch: Partial<ContractBrowseView>) => {
    const next = { ...view, ...patch, requested: false, focus: false };
    let matching = visibleContractRows(rows, next, occurrences, names);
    if (patch.storyId && patch.storyId !== view.storyId && !matching.length) {
      const inStory = visibleContractRows(
        rows,
        { storyId: patch.storyId },
        occurrences,
        names,
      );
      if (inStory.length) {
        const inContext =
          next.context &&
          visibleContractRows(
            inStory,
            { context: next.context },
            occurrences,
            names,
          );
        const byQuery =
          next.query &&
          visibleContractRows(
            inStory,
            { query: next.query },
            occurrences,
            names,
          );
        if (inContext && inContext.length) {
          next.query = undefined;
          matching = inContext;
        } else if (byQuery && byQuery.length) {
          next.context = undefined;
          matching = byQuery;
        } else {
          next.context = undefined;
          next.query = undefined;
          matching = inStory;
        }
      }
    }
    const retained =
      listTarget &&
      matching.some((row) => matchesContractTarget(row, listTarget));
    onView({ ...next, selection: retained ? selected : undefined });
  };
  const select = (target: DeliveryOpenTarget) =>
    onView({
      ...view,
      selection: target,
      requested: false,
      focus: false,
      exampleLabel: undefined,
    });
  const operation =
    route &&
    analysis.openapi.paths[route.path]?.[
      route.method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete'
    ];
  const documentationTarget = current?.root
    ? {
        method: 'GET',
        path: '/',
        operationId: analysis.openapi.paths['/']?.get?.operationId,
      }
    : route && !selectedCallMissing
      ? {
          method: route.method,
          path: route.path,
          operationId: operation?.operationId,
        }
      : undefined;
  const detailOperationId = documentationTarget?.operationId;
  const allowedRoles =
    route &&
    (occurrences.candidates.get(route.id)?.allowedRoleLabels.join(' / ') ||
      (route.method === 'GET' && route.requiresAuth === false
        ? '公开查阅'
        : '内部接口'));
  const negativeRoutes = groupDefinedBy(
    mode === 'negative' ? visible : [],
    (row) => row.target.routeId ?? undefined,
  );
  const routesBySummary = groupDefinedBy(
    routeMode ? visible : [],
    ({ route }) => route?.summary,
  );
  const byStory = mode === 'stories';
  const search = (
    <input
      ref={searchRef}
      data-concept-fallback=""
      type="search"
      aria-label="搜索契约"
      placeholder="搜索凭证、角色、路径或字段"
      value={view.query ?? ''}
      onChange={(event) => filter({ query: event.currentTarget.value })}
      className="h-control w-full min-w-32 flex-[1_1_11rem] rounded-control border border-input bg-surface px-2 text-control outline-none focus-visible:ring-2 focus-visible:ring-ring"
    />
  );
  return (
    <section
      aria-label="故事与接口"
      className="space-y-2 border-t border-border px-3 pb-3 text-xs @min-[44rem]/delivery-main:px-5"
    >
      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 py-2">
        <fieldset
          className="flex min-w-0 flex-wrap items-center gap-0.5"
          aria-label="契约浏览方式"
        >
          {Object.entries(modeLabels).map(([key, label]) => (
            <label
              key={key}
              className="inline-flex h-control cursor-pointer items-center rounded-control px-2 text-control text-muted-foreground hover:bg-muted has-checked:bg-accent has-checked:font-medium has-checked:text-accent-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              <input
                type="radio"
                className="sr-only"
                name="delivery-contract-mode"
                value={key}
                checked={key === mode}
                onChange={() => onMode(key as ContractBrowseMode)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        {analysis.preview.contexts.length > 0 && (
          <SelectField
            aria-label="上下文边界"
            size="sm"
            className="w-36 max-w-full"
            value={view.context ? `context:${view.context}` : 'all'}
            onValueChange={(key) =>
              filter({
                context:
                  key === 'all' ? undefined : key.slice('context:'.length),
              })
            }
          >
            <SelectItem value="all">全部上下文</SelectItem>
            {analysis.preview.contexts.map(({ id, name }) => (
              <SelectItem key={id} value={`context:${id}`}>
                {name}
              </SelectItem>
            ))}
          </SelectField>
        )}
        {names.size > 0 && (
          <SelectField
            aria-label="筛选故事"
            size="sm"
            className="w-36 max-w-full"
            value={
              view.storyId && names.has(view.storyId)
                ? `story:${view.storyId}`
                : 'all'
            }
            onValueChange={(key) =>
              filter({
                storyId: key === 'all' ? undefined : key.slice('story:'.length),
              })
            }
          >
            <SelectItem value="all">全部故事</SelectItem>
            {[...names].map(([id, title]) => (
              <SelectItem key={id} value={`story:${id}`}>
                {title}
              </SelectItem>
            ))}
          </SelectField>
        )}
        {!byStory && search}
        {actions && (
          <div className="ms-auto flex flex-wrap items-center gap-1.5">
            {actions}
          </div>
        )}
      </div>
      <div
        className={
          byStory
            ? 'grid min-w-0 items-start gap-3.5 @min-[44rem]/delivery-main:grid-cols-[minmax(14rem,30%)_minmax(0,1fr)]'
            : 'grid min-w-0 items-start gap-2.5 @min-[44rem]/delivery-main:grid-cols-[minmax(12rem,23%)_minmax(0,1fr)]'
        }
      >
        <aside className="min-w-0 space-y-2.5">
          {byStory && <div className="max-w-56">{search}</div>}
          <div
            ref={list}
            onScroll={(event) => {
              listPositions[mode] = event.currentTarget.scrollTop;
            }}
            aria-label="契约列表"
            data-concept-scroll="contract-list"
            className={
              byStory
                ? 'max-h-[22rem] space-y-1 overflow-auto overscroll-contain @min-[44rem]/delivery-main:max-h-[min(60vh,38rem)]'
                : 'max-h-[22rem] space-y-0.5 overflow-auto overscroll-contain rounded-lg border border-border bg-surface p-2.5 @min-[44rem]/delivery-main:max-h-[min(60vh,38rem)]'
            }
          >
            <h3
              className={
                byStory ? 'sr-only' : 'px-2 pt-1 pb-1.5 text-sm font-semibold'
              }
            >
              {routeMode
                ? `${visible.length} 个接口`
                : `${modeLabels[mode]} · ${visible.length}`}
            </h3>
            {mode === 'negative'
              ? [...negativeRoutes.entries()].map(([routeId, entries]) => (
                  <div
                    key={routeId}
                    className="space-y-2 border-t border-border p-2"
                  >
                    <h4 className="min-w-0 font-medium [overflow-wrap:anywhere]">
                      {entries[0]?.route
                        ? `${entries[0].route.method} ${entries[0].route.path}`
                        : routeId}
                    </h4>
                    <RouteNegativeChecks
                      cases={entries.flatMap((row) =>
                        row.negative ? [row.negative] : [],
                      )}
                      selectedId={
                        current?.target.routeId === routeId
                          ? negative?.id
                          : undefined
                      }
                      onSelect={(id) => {
                        const row = entries.find(
                          ({ target }) => target.caseId === id,
                        );
                        if (row) select(row.target);
                      }}
                    />
                  </div>
                ))
              : visible.map((row) => (
                  <ContractListItem
                    key={JSON.stringify(row.target)}
                    row={row}
                    showStory={!view.storyId}
                    compact={
                      routeMode &&
                      (row.root ||
                        (routesBySummary.get(row.route?.summary ?? '')
                          ?.length ?? 0) === 1)
                    }
                    pressed={current === row}
                    onSelect={() => select(row.target)}
                  />
                ))}
          </div>
          <details
            open
            className="rounded-lg border border-border bg-surface px-3 py-2"
          >
            <summary className="cursor-pointer font-semibold">
              <span>缺口雷达</span> · {gaps.length + missing.length}
            </summary>
            {missing.map((item) => (
              <div key={item.entityId} className="space-y-2 py-2">
                <p>{item.message}</p>
                {generate(item.entityId, item.message)}
              </div>
            ))}
            {gaps.map((gap) => (
              <div
                key={gap.id}
                className="space-y-2 border-b border-border py-2"
              >
                <p>{gap.summary}</p>
                <code className="block text-muted-foreground [overflow-wrap:anywhere]">
                  {gap.method} {gap.path}
                </code>
                {generate(
                  gap.entityRef,
                  `${gap.method} ${gap.path} ${gap.summary}`,
                )}
              </div>
            ))}
            {!gaps.length && !missing.length && (
              <p className="mt-2 text-muted-foreground">
                当前活跃节点没有未覆盖能力。
              </p>
            )}
          </details>
          <details
            open
            className="rounded-lg border border-border bg-surface px-3 py-2"
          >
            <summary className="cursor-pointer font-semibold">故事管理</summary>
            {groups.map(({ name, items }) => (
              <div key={name} className="mt-2">
                <h4 className="font-medium text-muted-foreground">{name}</h4>
                {items.map((story) => (
                  <div key={story.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-pressed={story.id === view.storyId}
                      className="min-w-0 flex-1 py-1.5 text-left [overflow-wrap:anywhere] hover:underline"
                      onClick={() =>
                        onNavigate(
                          analysis.storyFlows.some(
                            ({ storyId }) => storyId === story.id,
                          )
                            ? 'stories'
                            : 'routes',
                          { storyId: story.id },
                        )
                      }
                    >
                      {story.title}
                    </button>
                    <Button
                      size="xs"
                      variant="ghost"
                      disabled={disabled}
                      aria-label={`删除故事 ${story.title}`}
                      onClick={() =>
                        document && setDeleting({ id: story.id, document })
                      }
                    >
                      删除
                    </Button>
                  </div>
                ))}
              </div>
            ))}
          </details>
        </aside>
        <div
          ref={detail}
          className={
            byStory
              ? 'min-w-0 divide-y divide-border overflow-hidden border-border bg-surface @min-[44rem]/delivery-main:border-s'
              : 'min-w-0 divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface'
          }
        >
          {(!current || selectedCallMissing) && (
            <div className="space-y-2 p-4 text-muted-foreground">
              <p role={invalid || selectedCallMissing ? 'status' : undefined}>
                {ambiguous
                  ? '指定的契约目标有多个匹配项，请重新选择。'
                  : invalid && selected?.caseId !== undefined
                    ? '所选验收用例已失效，请重新选择。'
                    : invalid || selectedCallMissing
                      ? '指定的契约目标已失效。'
                      : '没有符合条件的契约条目。'}
              </p>
              <Button variant="outline" size="xs" onClick={() => onView({})}>
                清除筛选
              </Button>
            </div>
          )}
          {conceptUnavailable && current && !selectedCallMissing && (
            <p role="status" className="p-4 text-muted-foreground">
              指定的契约字段或对象已失效。
            </p>
          )}
          {current?.root && (
            <section className="space-y-2 p-4">
              <h2 className="font-semibold">发现服务与可用操作</h2>
              <p>GET / · 只读根节点</p>
              <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                {JSON.stringify(analysis.openapi.paths['/']?.get, null, 2)}
              </pre>
            </section>
          )}
          {routeMode && route && (
            <header className="space-y-2 px-3.5 pt-3.5 pb-2.5">
              <p className="text-sm font-semibold wrap-anywhere">
                <code>
                  {route.method} {route.path}
                </code>
              </p>
              <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-muted-foreground">
                {call && <span>{call.step.actorLabel} ·</span>}
                <h2 className="font-medium text-foreground">{route.summary}</h2>
                <span>· {routeCalls.length} 个调用实例</span>
              </div>
              {routeCalls.length > 0 && (
                <section aria-label="调用实例">
                  <ul className="flex flex-wrap gap-1">
                    {routeCalls.map((item) => {
                      const label = `${item.flow.title} · 第 ${item.step.sequence} 步`;
                      return (
                        <li
                          key={`${item.flow.storyId}:${item.step.ref}:${item.step.sequence}`}
                          className="min-w-0 max-w-full"
                        >
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-auto min-h-control max-w-full justify-start text-left whitespace-normal wrap-anywhere aria-pressed:bg-accent aria-pressed:font-medium aria-pressed:text-accent-foreground"
                            aria-label={`${label} · ${item.step.ref}`}
                            aria-pressed={item === call}
                            title={item.step.ref}
                            onClick={() =>
                              select({
                                routeId: item.step.routeId,
                                storyId: item.flow.storyId,
                                stepRef: item.step.ref,
                                sequence: item.step.sequence,
                              })
                            }
                          >
                            {label}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              )}
            </header>
          )}
          {current && (route || call || negative) && (
            <section
              aria-label="契约来源"
              className="space-y-2 px-3.5 py-2.5 wrap-anywhere"
            >
              {call && route && !negative ? (
                <>
                  {!routeMode && (
                    <div className="space-y-3">
                      {onLocateStory && (
                        <Button
                          variant="ghost"
                          size="xs"
                          className="float-end text-primary"
                          onClick={() =>
                            onLocateStory(call.flow.storyId, call.step.ref)
                          }
                        >
                          定位故事步骤
                        </Button>
                      )}
                      <h2 className="text-base font-semibold">
                        {call.step.workObjectLabel}
                      </h2>
                      <code className="block text-sm">
                        {route.method} {route.path}
                      </code>
                      <p className="text-muted-foreground">
                        {call.flow.title} · 第 {call.step.sequence} 步 ·{' '}
                        {call.step.actorLabel} · {call.step.activity}
                      </p>
                    </div>
                  )}
                  <CallFields
                    call={call}
                    route={route}
                    document={document}
                    compact={routeMode}
                    onViewConcept={viewRouteConcept}
                    hasAttribute={hasAttribute}
                  />
                </>
              ) : (
                call && (
                  <p>
                    第 {call.step.sequence} 步 · {call.step.activity}《
                    {call.step.workObjectLabel}》 · {call.step.actorLabel}
                    {' · '}
                    <code>{call.step.ref}</code>
                  </p>
                )
              )}
              {source && (
                <p className="text-muted-foreground">
                  反例来源 ·{' '}
                  {names.get(source.sourceFlowId) ?? source.sourceFlowId} ·{' '}
                  <code>{source.sourceStepRef}</code>
                </p>
              )}
              {call &&
                (!route ||
                  !compiled?.steps.some(
                    ({ ref }) => ref === call.step.ref,
                  )) && (
                  <p className="text-muted-foreground">
                    {call.step.bindingError ??
                      readOnlyReason ??
                      '此步骤未编译为可执行用例。'}
                  </p>
                )}
              {negative && !debug && (
                <p className="text-muted-foreground">
                  {readOnlyReason ?? '此反例缺少可执行绑定。'}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {negative && route && viewRouteConcept && (
                  <Button
                    type="button"
                    size="xs"
                    variant="ghost"
                    aria-label={`词典：${route.entityLabel}`}
                    data-concept-focus={conceptFocusKey(
                      'contract',
                      route.entityRef,
                    )}
                    onClick={() =>
                      viewRouteConcept(
                        conceptFocusKey('contract', route.entityRef),
                      )
                    }
                  >
                    词典
                  </Button>
                )}
                {canViewAcceptance && (
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={stale}
                    onClick={() =>
                      onOpenAcceptance(
                        activeStory,
                        call || negative
                          ? {
                              ...current.target,
                              ...(call && {
                                storyId: call.flow.storyId,
                                stepRef: call.step.ref,
                              }),
                            }
                          : undefined,
                      )
                    }
                  >
                    查看 Bruno 验收步骤
                  </Button>
                )}
                {call && onLocateStory && (routeMode || !route || negative) && (
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() =>
                      onLocateStory(call.flow.storyId, call.step.ref)
                    }
                  >
                    定位故事步骤
                  </Button>
                )}
                {debug && onDebugStep && (
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={disabled}
                    onClick={() => onDebugStep(debug.storyId, debug.intent)}
                  >
                    打开联调
                  </Button>
                )}
              </div>
              {route && (
                <>
                  <p className="text-muted-foreground">
                    允许角色 · {allowedRoles}
                  </p>
                  {session && readStory && route.method === 'GET' && (
                    <ReadStoryRoles
                      key={`${readStory.id}:${route.id}`}
                      session={session}
                      story={readStory}
                      routeId={route.id}
                      bindings={analysis.readBindings ?? []}
                      disabled={disabled}
                    />
                  )}
                  <RouteLinks analysis={analysis} row={current} />
                  {operation && (
                    <details data-concept-details={`operation:${route.id}`}>
                      <summary className="cursor-pointer py-1">
                        OpenAPI 3.1 · {route.method}
                        {route.domainWrite?.requiresIfMatch
                          ? ' · If-Match 必填'
                          : ''}
                      </summary>
                      <pre className="whitespace-pre-wrap wrap-anywhere rounded bg-muted p-2">
                        {JSON.stringify(operation, null, 2)}
                      </pre>
                    </details>
                  )}
                </>
              )}
            </section>
          )}
          {openDocumentation && documentationTarget && detailOperationId && (
            <div className="px-4 py-2">
              <OpenDocumentationButton
                key={`${analysis.revision}:${detailOperationId}`}
                open={() =>
                  openDocumentation({
                    ...documentationTarget,
                    operationId: detailOperationId,
                  })
                }
              />
            </div>
          )}
          {node && !selectedCallMissing && (
            <RouteEvidencePane
              node={node}
              stale={stale}
              comparable={!!analysis.diff}
              activeStoryId={sourceLocation?.flowId ?? null}
              activeStepId={sourceLocation?.stepKey ?? null}
              journeyStep={call?.step}
              acceptanceStatus={readiness?.status}
              negativeCase={negative}
              exactInstance={!!sourceLocation}
              exampleLabel={view.exampleLabel}
              onExampleChange={(exampleLabel) =>
                onView({ ...view, exampleLabel })
              }
              tab={view.evidenceTab ?? 'examples'}
              onTabChange={(evidenceTab) => onView({ ...view, evidenceTab })}
              prerequisitesExpanded={prerequisitesExpanded}
              onPrerequisitesExpanded={onPrerequisitesExpanded}
            />
          )}
          {node && mode !== 'negative' && !selectedCallMissing && (
            <RouteContractInspector
              implementationContext={
                implementationContext && !stale ? (
                  <ImplementationContextPanel
                    reader={implementationContext}
                    target={
                      sourceLocation
                        ? {
                            flowId: sourceLocation.flowId,
                            occurrenceId: sourceLocation.stepKey,
                          }
                        : { operationId: node.route.operationId }
                    }
                  />
                ) : undefined
              }
              node={node}
              compact={routeMode}
              step={call?.step}
              tree={tree}
              stale={stale}
              onFocusEntity={onFocusEntity}
              onViewConcept={viewRouteConcept}
              hasAttribute={hasAttribute}
              selectedConcept={
                conceptUnavailable || stale ? undefined : concept
              }
              onSelect={(id) => onNavigate('routes', { routeId: id })}
              onSelectStory={(storyId) => onNavigate('stories', { storyId })}
              onSelectNegative={(caseId) =>
                onNavigate('negative', { routeId: node.route.id, caseId })
              }
            />
          )}
          {!node && negative && (
            <div className="p-4">
              <NegativeCaseEvidence
                item={negative}
                stale={stale}
                prerequisitesExpanded={prerequisitesExpanded}
                onPrerequisitesExpanded={onPrerequisitesExpanded}
              />
            </div>
          )}
        </div>
      </div>
      {deleting && session && (
        <StoryDeleteDialog
          storyId={deleting.id}
          document={deleting.document}
          session={session}
          analysis={analysis}
          disabled={disabled}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </section>
  );
}
