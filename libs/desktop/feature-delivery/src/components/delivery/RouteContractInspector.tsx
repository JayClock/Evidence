import type {
  DeliveryHypermediaEdge,
  DeliveryReviewRoute,
  DeliveryStoryStepBinding,
} from '@evidence-poc/desktop-contracts/delivery';
import {
  Badge,
  Button,
  FlowDot,
  FLOW_HIGHLIGHT_STYLES,
  FLOW_SEGMENT_LABELS,
} from '@evidence-poc/desktop-ui-kit';
import type { FlowSegmentRole } from '@evidence-poc/evidence-model-core';
import {
  RELATIONSHIP_FLOW_LABELS,
  TERMINAL_REMEDY_LABELS,
} from '@evidence-poc/evidence-schema';
import type {
  FlowReviewNode,
  FlowReviewTree,
} from '../../model/buildFlowReviewTree';

function FieldTable({
  title,
  fields,
}: {
  title: string;
  fields: DeliveryReviewRoute['fields'];
}) {
  return (
    <div className="min-w-0">
      <h4 className="mb-1.5 font-semibold text-workbench-label">
        {title}{' '}
        <span className="font-normal text-workbench-muted">
          {fields.length}
        </span>
      </h4>
      {fields.length ? (
        <table
          aria-label={title}
          className="w-full table-fixed border-collapse text-left text-[11px]"
        >
          <colgroup>
            <col className="w-[32%]" />
            <col className="w-[18%]" />
            <col />
          </colgroup>
          <thead className="border-y border-workbench-border bg-workbench-background text-workbench-muted">
            <tr>
              <th scope="col" className="p-1.5">
                字段
              </th>
              <th scope="col">类型</th>
              <th scope="col">约束与来源</th>
            </tr>
          </thead>
          <tbody>
            {fields.map((field) => (
              <tr
                key={field.name}
                className="border-b border-workbench-border align-top"
              >
                <td className="p-1.5">
                  <code className="font-semibold">{field.name}</code>
                  <span
                    className="block text-workbench-label"
                    title={field.meaning}
                  >
                    {field.label}
                  </span>
                </td>
                <td className="py-1.5 pe-1">{field.valueType}</td>
                <td className="py-1.5">
                  {field.required ? '必填' : '可选'}
                  {field.ruleRef ? (
                    <code className="block text-evidence-role">
                      {field.ruleRef}
                    </code>
                  ) : null}
                  {field.ruleExpression ? (
                    <code className="block whitespace-pre-wrap">
                      {field.ruleExpression}
                    </code>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="border-s-2 border-workbench-border ps-2 text-[11px] text-workbench-muted">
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
  edges: readonly DeliveryHypermediaEdge[];
  tree: FlowReviewTree;
  onSelect: (id: string) => void;
}) {
  if (!edges.length) return null;
  return (
    <div className="flex flex-col gap-1">
      <h4 className="text-[11px] font-medium text-workbench-muted">{label}</h4>
      <ul className="flex flex-wrap gap-1.5">
        {edges.map((edge) => {
          const target = tree.byRouteId.get(edge.toRouteId)?.route;
          return (
            <li key={`${edge.rel}:${edge.toRouteId}`}>
              <Button
                size="xs"
                className="h-auto min-h-6 whitespace-normal text-left"
                disabled={!target}
                title={`${edge.rel} · ${edge.method} ${edge.href}`}
                onClick={() => onSelect(edge.toRouteId)}
              >
                {edge.method} {target?.summary ?? edge.href}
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
  step,
  tree,
  stale,
  onFocusEntity,
  onSelect,
  onSelectStory,
}: {
  node: FlowReviewNode;
  step: DeliveryStoryStepBinding | undefined;
  tree: FlowReviewTree;
  stale: boolean;
  onFocusEntity?: ((ref: string) => void) | undefined;
  onSelect: (id: string) => void;
  onSelectStory: (storyId: string, role: FlowSegmentRole) => void;
}) {
  const { route, nextEdges } = node;
  const read = route.purpose === 'read';
  const branch = route.breachBranch;
  const role =
    step?.role ?? (node.flowLane === 'primary' ? 'primary' : 'breach');
  const directBranches = nextEdges.filter((edge) => edge.breachBranch);
  // Conditional entrances are advertised on the canonical GET. Keep their source explicit on POST.
  const self = nextEdges.find((edge) => edge.rel === 'self');
  const fromDetail =
    !read && self
      ? (tree.byRouteId
          .get(self.toRouteId)
          ?.nextEdges.filter((edge) => edge.breachBranch) ?? [])
      : [];
  const accepted = route.responses.some((response) => response.status === 202);
  return (
    <section
      aria-label="契约边界审核"
      className="flex min-w-0 flex-col gap-5 bg-white p-4 text-xs [overflow-wrap:anywhere] lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain xl:p-5"
    >
      <header className="flex flex-col items-start gap-2 border-b border-workbench-border pb-4">
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <Badge
            variant="outline"
            style={
              read
                ? undefined
                : {
                    color: FLOW_HIGHLIGHT_STYLES[role],
                    borderColor: FLOW_HIGHLIGHT_STYLES[role],
                  }
            }
          >
            {step
              ? `${FLOW_SEGMENT_LABELS[role]} · ${step.expectedStatus}`
              : read
                ? '查询与台账'
                : RELATIONSHIP_FLOW_LABELS[node.flowLane]}
          </Badge>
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
        <h2 className="text-base leading-snug font-semibold">
          {route.summary}
        </h2>
        <code className="rounded bg-workbench-subtle px-2 py-1 text-workbench-body">
          {route.method} {route.path}
        </code>
        <p className="text-workbench-muted">
          {route.entityLabel} · {route.operationId}
        </p>
        {node.storyRefs.length > 0 && (
          <div
            role="group"
            aria-label="所属业务流"
            className="flex flex-wrap items-center gap-1.5"
          >
            <span className="text-workbench-muted">所属业务流</span>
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
        {read ? (
          <FieldTable title="输出字段" fields={route.outputFields} />
        ) : (
          <>
            <FieldTable title="调用方提交" fields={route.fields} />
            <FieldTable title="服务端派生" fields={route.derived} />
            <FieldTable title="服务端打点" fields={route.stamped} />
          </>
        )}
        {route.rules.length ? (
          <details>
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
          edges={nextEdges.filter(
            (edge) => edge.method !== 'GET' && !edge.breachBranch,
          )}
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
          label={`读取详情后的异常入口 · GET ${self?.href ?? ''}`}
          edges={fromDetail}
          tree={tree}
          onSelect={onSelect}
        />
        <EdgeLinks
          label="查询与关联"
          edges={nextEdges.filter(
            (edge) =>
              edge.method === 'GET' &&
              edge.toRouteId !== route.id &&
              !edge.breachBranch,
          )}
          tree={tree}
          onSelect={onSelect}
        />
      </section>
      {node.attachedReads.length ? (
        <details>
          <summary className="cursor-pointer font-semibold">
            附属查询端点（{node.attachedReads.length} GET）
          </summary>
          <ul className="mt-2 flex flex-col gap-1.5">
            {node.attachedReads.map((read) => (
              <li key={read.id}>
                <button
                  type="button"
                  className="text-left text-evidence-accent hover:underline"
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
