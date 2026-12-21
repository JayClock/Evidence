import type { ReactNode } from 'react';
import type { ApiNetworkEdge } from '@evidence/api/delivery';
import type {
  DeliveryReviewRoute,
  DeliveryStoryStepBinding,
} from '@evidence/desktop-contracts/delivery';
import {
  Badge,
  Button,
  FlowDot,
  FLOW_HIGHLIGHT_STYLES,
  FLOW_SEGMENT_LABELS,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@evidence/desktop-ui-kit';
import type { FlowSegmentRole } from '@evidence/model-core';
import {
  RELATIONSHIP_FLOW_LABELS,
  TERMINAL_REMEDY_LABELS,
} from '@evidence/schema';
import type {
  FlowReviewNode,
  FlowReviewTree,
} from '../../model/buildFlowReviewTree';
import {
  conceptFocusKey,
  contractFieldGroups,
  isModeledContractField,
} from '../../model/conceptNavigation';
import { RouteNegativeChecks } from './RouteNegativeChecks';

function purposeOf(node: FlowReviewNode, domain: boolean) {
  const { route, flowLane } = node;
  if (domain)
    return route.domainWrite ? '领域生命周期写操作' : '领域资源只读契约';
  if (flowLane !== 'primary') return RELATIONSHIP_FLOW_LABELS[flowLane];
  switch (route.purpose) {
    case 'open':
    case 'propose':
      return '签约前征询与提案';
    case 'sign':
      return '契约签署';
    case 'read':
      if (route.evidenceKind === 'rfp' || route.evidenceKind === 'proposal')
        return '签约前征询与提案';
      if (route.evidenceKind === 'contract') return '契约签署';
      return route.evidenceKind === 'other_evidence' &&
        route.contractRef === null
        ? '独立凭证查询'
        : '查询';
    default:
      return '正常履约';
  }
}

function FieldTable({
  title,
  fields,
  route,
  selectedField,
  onViewConcept,
  hasAttribute,
}: {
  title: string;
  fields: DeliveryReviewRoute['fields'];
  route: DeliveryReviewRoute;
  selectedField?: string;
  onViewConcept?: (focusKey: string, attribute: string) => void;
  hasAttribute?: (name: string) => boolean;
}) {
  return (
    <div className="min-w-0">
      <h4 className="mb-1.5 font-semibold text-secondary-foreground">
        {title}{' '}
        <span className="font-normal text-muted-foreground">
          {fields.length}
        </span>
      </h4>
      {fields.length ? (
        <Table
          aria-label={title}
          className="w-full table-fixed text-left text-[11px]"
        >
          <colgroup>
            <col className="w-[32%]" />
            <col className="w-[18%]" />
            <col />
          </colgroup>
          <TableHeader className="border-y border-border bg-background text-muted-foreground">
            <TableRow>
              <TableHead scope="col" className="p-1.5">
                字段
              </TableHead>
              <TableHead scope="col">类型</TableHead>
              <TableHead scope="col">约束与来源</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {fields.map((field) => {
              const focusKey = conceptFocusKey(
                title,
                route.entityRef,
                field.name,
              );
              const selected = field.name === selectedField;
              return (
                <TableRow
                  key={field.name}
                  className="border-b border-border align-top data-[state=selected]:bg-accent"
                  data-state={selected ? 'selected' : undefined}
                >
                  <TableCell
                    className="p-1.5 whitespace-normal"
                    data-concept-target={selected ? '' : undefined}
                    tabIndex={selected ? -1 : undefined}
                  >
                    <code className="font-semibold">{field.name}</code>
                    <span
                      className="block text-secondary-foreground"
                      title={field.meaning}
                    >
                      {field.label}
                    </span>
                    {onViewConcept &&
                      hasAttribute?.(field.name) &&
                      isModeledContractField(route, field.name) && (
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          aria-label={`词典：${field.name}`}
                          data-concept-focus={focusKey}
                          onClick={() => onViewConcept(focusKey, field.name)}
                        >
                          词典
                        </Button>
                      )}
                  </TableCell>
                  <TableCell className="py-1.5 pe-1 whitespace-normal">
                    {field.valueType}
                  </TableCell>
                  <TableCell className="py-1.5 whitespace-normal">
                    {field.required ? '必填' : '可选'}
                    {field.ruleRef ? (
                      <code className="block text-domain-role">
                        {field.ruleRef}
                      </code>
                    ) : null}
                    {field.ruleExpression ? (
                      <code className="block whitespace-pre-wrap">
                        {field.ruleExpression}
                      </code>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : (
        <p className="border-s-2 border-border ps-2 text-[11px] text-muted-foreground">
          无
        </p>
      )}
    </div>
  );
}

function EdgeLinks({
  label,
  edges,
  tree,
  onSelect,
}: {
  label: string;
  edges: readonly ApiNetworkEdge[];
  tree: FlowReviewTree;
  onSelect: (id: string) => void;
}) {
  if (!edges.length) return null;
  return (
    <div className="flex flex-col gap-1">
      <h4 className="text-[11px] font-medium text-muted-foreground">{label}</h4>
      <ul className="flex flex-wrap gap-1.5">
        {edges.map((edge) => {
          const target = tree.byRouteId.get(edge.targetId)?.route;
          const method = target?.method ?? (edge.affordance ? 'POST' : 'GET');
          const href = target?.path ?? edge.affordance?.target ?? edge.targetId;
          return (
            <li key={edge.id}>
              <Button
                size="xs"
                className="h-auto min-h-6 whitespace-normal text-left"
                disabled={!target}
                title={`${edge.rel} · ${method} ${href}`}
                onClick={() => onSelect(edge.targetId)}
              >
                {method} {target?.summary ?? href}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function RouteContractInspector({
  node,
  implementationContext,
  compact = false,
  step,
  tree,
  stale,
  onFocusEntity,
  onViewConcept,
  hasAttribute,
  selectedConcept,
  onDebug,
  debugLabel,
  onSelect,
  onSelectStory,
  selectedNegativeId,
  onSelectNegative,
}: {
  node: FlowReviewNode;
  implementationContext?: ReactNode;
  compact?: boolean;
  step: DeliveryStoryStepBinding | undefined;
  tree: FlowReviewTree;
  stale: boolean;
  onFocusEntity?: ((ref: string) => void) | undefined;
  onViewConcept?: (focusKey: string, attribute?: string) => void;
  hasAttribute?: (name: string) => boolean;
  selectedConcept?: { attribute?: string };
  onDebug?: (() => void) | undefined;
  debugLabel?: string;
  onSelect: (id: string) => void;
  onSelectStory: (storyId: string, role: FlowSegmentRole) => void;
  selectedNegativeId?: string | undefined;
  onSelectNegative: (id: string) => void;
}) {
  const { route, nextEdges } = node;
  const resource = tree.domainNodeByRouteId.get(route.id);
  const anchor =
    route.anchorEntityRef === undefined
      ? undefined
      : tree.domainNodeByEntityRef.get(route.anchorEntityRef);
  const anchorRoute =
    anchor?.primaryRoute.route.method === 'GET'
      ? anchor.primaryRoute
      : (anchor?.attachedReads.find(
          ({ route: target }) => target.responseShape === 'item',
        ) ?? anchor?.attachedReads[0]);
  const read = route.purpose === 'read';
  const branch = route.breachBranch;
  const role =
    step?.role ?? (node.flowLane === 'primary' ? 'primary' : 'breach');
  const directBranches = nextEdges.filter(
    (edge) => edge.affordance?.breachBranch,
  );
  // Conditional entrances are advertised on the canonical GET. Keep their source explicit on POST.
  const self = nextEdges.find((edge) => edge.rel === 'self');
  const fromDetail =
    !read && self
      ? (tree.byRouteId
          .get(self.targetId)
          ?.nextEdges.filter((edge) => edge.affordance?.breachBranch) ?? [])
      : [];
  const accepted = route.responses.some((response) => response.status === 202);
  const objectFocusKey = conceptFocusKey('contract', route.entityRef);
  const objectSelected =
    selectedConcept !== undefined && selectedConcept.attribute === undefined;
  return (
    <section
      aria-label="契约边界审核"
      className={
        compact
          ? 'flex min-w-0 flex-col gap-3 px-3.5 py-3 text-xs wrap-anywhere'
          : 'flex min-w-0 flex-col gap-5 bg-surface p-4 text-xs [overflow-wrap:anywhere] @min-[60rem]/delivery-main:p-5'
      }
    >
      <header
        className={
          compact
            ? 'flex flex-col items-start gap-1.5 border-b border-border pb-2.5'
            : 'flex flex-col items-start gap-2 border-b border-border pb-4'
        }
      >
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={resource ? 'participant' : 'outline'}>
              {purposeOf(node, resource !== undefined)}
            </Badge>
            {step ? (
              <Badge
                variant="outline"
                style={{
                  color: FLOW_HIGHLIGHT_STYLES[role],
                  borderColor: FLOW_HIGHLIGHT_STYLES[role],
                }}
              >
                {FLOW_SEGMENT_LABELS[role]} · {step.expectedStatus}
              </Badge>
            ) : null}
          </div>
          {onDebug && (
            <Button
              size="xs"
              variant="outline"
              disabled={stale}
              onClick={onDebug}
            >
              {debugLabel ?? '在工程视角原位联调'} →
            </Button>
          )}
          {onFocusEntity ? (
            <Button
              size="xs"
              disabled={stale}
              onClick={() => onFocusEntity(route.entityRef)}
            >
              定位到画布实体
            </Button>
          ) : null}
        </div>
        {!compact && (
          <>
            <h2 className="text-base leading-snug font-semibold">
              {route.summary}
            </h2>
            <code className="rounded bg-muted px-2 py-1 text-secondary-foreground">
              {route.method} {route.path}
            </code>
          </>
        )}
        <div className="flex flex-wrap items-center gap-1.5">
          <p
            className="text-muted-foreground"
            data-concept-target={objectSelected ? '' : undefined}
            tabIndex={objectSelected ? -1 : undefined}
          >
            {route.entityLabel} · {route.operationId}
          </p>
          {onViewConcept && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              aria-label={`词典：${route.entityLabel}`}
              data-concept-focus={objectFocusKey}
              onClick={() => onViewConcept(objectFocusKey)}
            >
              词典
            </Button>
          )}
        </div>
        {implementationContext}
        {resource ? (
          <nav aria-label="聚合路径" className="text-domain-participant">
            <ol className="flex flex-wrap">
              {resource.breadcrumb.map((label, index) => (
                <li key={index}>
                  {index > 0 ? <span aria-hidden="true">{' / '}</span> : null}
                  {label}
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        {route.anchorEntityLabel ? (
          <div className="flex w-full flex-wrap items-center justify-between gap-2 rounded-md border border-domain-participant-border bg-domain-participant-subtle px-3 py-2">
            <div className="flex flex-col gap-1 text-domain-participant">
              <p>锚定对象：{route.anchorEntityLabel}</p>
              {anchor ? <p>聚合路径：{anchor.breadcrumb.join(' / ')}</p> : null}
            </div>
            {anchorRoute ? (
              <Button
                size="xs"
                type="button"
                onClick={() => onSelect(anchorRoute.route.id)}
              >
                查看领域对象详情
                <span aria-hidden="true">→</span>
              </Button>
            ) : null}
          </div>
        ) : null}
        {node.storyRefs.length > 0 && (
          <div
            role="group"
            aria-label="所属业务流"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="text-muted-foreground">所属业务流</span>
            {node.storyRefs.map(({ storyId, role }) => (
              <Button
                key={`${storyId}:${role}`}
                size="xs"
                className="max-w-full rounded-full"
                onClick={() => onSelectStory(storyId, role)}
              >
                <FlowDot role={role} />
                <span className="truncate">
                  {tree.byStoryId.get(storyId)!.title} ·{' '}
                  {FLOW_SEGMENT_LABELS[role]}
                </span>
              </Button>
            ))}
          </div>
        )}
        {branch ? (
          <dl
            className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 border-s-2 ps-2.5"
            style={{ borderColor: FLOW_HIGHLIGHT_STYLES.breach }}
          >
            <dt>违约请求</dt>
            <dd>{branch.breachedRequestRef}</dd>
            <dt>触发条件</dt>
            <dd>{branch.condition ?? '未声明'}</dd>
            {branch.kind === 'escalation' ? (
              <>
                <dt>救济方式</dt>
                <dd>{TERMINAL_REMEDY_LABELS[branch.remedyKind]}</dd>
              </>
            ) : null}
          </dl>
        ) : null}
      </header>
      <section>
        <h3 className="mb-2 text-sm font-semibold">权限与暴露面</h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
          <dt>暴露级别</dt>
          <dd>{route.exposure === 'external' ? '外部接口' : '内部接口'}</dd>
          <dt>调用角色</dt>
          <dd>{route.allowedPartyRoleRefs.join('、') || '未声明'}</dd>
          <dt>回调委托角色</dt>
          <dd>{route.allowedCallbackRoleRefs?.join('、') || '无'}</dd>
        </dl>
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold">
          {read ? '查询契约' : '字段归属'}
        </h3>
        {contractFieldGroups(route).map(({ title, fields }) => (
          <FieldTable
            key={title}
            title={title}
            fields={fields}
            route={route}
            selectedField={selectedConcept?.attribute}
            hasAttribute={hasAttribute}
            onViewConcept={onViewConcept}
          />
        ))}
        {route.rules.length ? (
          <details data-concept-details={`rules:${route.id}`}>
            <summary className="cursor-pointer font-semibold">
              关联规则（{route.rules.length}）
            </summary>
            <ul className="mt-1 flex flex-col gap-1">
              {route.rules.map((rule) => (
                <li key={rule.id}>
                  <code>{rule.id}</code> · {rule.kind}
                  <pre className="whitespace-pre-wrap">{rule.expression}</pre>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-semibold">状态响应与下一步跃迁</h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
          {route.responses.map((response) => (
            <div key={response.status} className="contents">
              <dt>
                <code>{response.status}</code>
              </dt>
              <dd>{response.description}</dd>
            </div>
          ))}
        </dl>
        {accepted ? (
          <p>
            受理后查询 <code>GET {route.itemPath}</code>
          </p>
        ) : null}
        <EdgeLinks
          label="正常推进"
          edges={nextEdges.filter((edge) => edge.layer === 'transition')}
          tree={tree}
          onSelect={onSelect}
        />
        <EdgeLinks
          label="违约与升级入口"
          edges={directBranches}
          tree={tree}
          onSelect={onSelect}
        />
        <EdgeLinks
          label={`读取详情后的异常入口 · GET ${self ? (tree.byRouteId.get(self.targetId)?.route.path ?? '') : ''}`}
          edges={fromDetail}
          tree={tree}
          onSelect={onSelect}
        />
        <EdgeLinks
          label="查询与关联"
          edges={nextEdges.filter(
            (edge) =>
              !edge.affordance &&
              edge.layer !== 'capability' &&
              edge.targetId !== route.id,
          )}
          tree={tree}
          onSelect={onSelect}
        />
      </section>
      {route.method !== 'GET' || node.negativeCases.length ? (
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">接口异常校验</h3>
          <RouteNegativeChecks
            cases={node.negativeCases}
            selectedId={selectedNegativeId}
            onSelect={onSelectNegative}
          />
        </section>
      ) : null}
      {node.attachedReads.length ? (
        <details data-concept-details={`reads:${route.id}`}>
          <summary className="cursor-pointer font-semibold">
            附属查询端点（{node.attachedReads.length} GET）
          </summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {node.attachedReads.map((read) => (
              <li key={read.id}>
                <button
                  type="button"
                  className="text-left text-primary hover:underline"
                  onClick={() => onSelect(read.id)}
                >
                  {read.summary} · <code>GET {read.path}</code>
                </button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
