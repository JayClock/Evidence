import { useMemo, useState } from 'react';
import {
  Badge,
  Button,
  Checkbox,
  SelectField,
  SelectItem,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { buildFlowReviewTree } from '../../model/buildFlowReviewTree';
import { RouteContractInspector } from './RouteContractInspector';

const filters = {
  all: '全部',
  selected: '已勾选',
  available: '未勾选',
} as const;

type Props = {
  analysis: LiveDeliveryPreview;
  disabled: boolean;
  selectedId: string | null;
  onInspect: (id: string) => void;
  onSelectStory: (id: string) => void;
  onOpenReview: (routeId?: string, negativeId?: string) => void;
  onFocusEntity?: (ref: string) => void;
  onUpdate: (ids: readonly string[]) => void;
};

export function ApiCandidateChecklist({
  analysis,
  disabled,
  selectedId,
  onInspect,
  onUpdate,
  onSelectStory,
  onOpenReview,
  onFocusEntity,
}: Props) {
  const [filter, setFilter] = useState<keyof typeof filters>('all');
  const [contextId, setContextId] = useState('all');
  const routes = analysis.candidateRoutes;
  const contextNames = new Map(
    analysis.preview.contexts.map(({ id, name }) => [id, name]),
  );
  const tree = useMemo(
    () => buildFlowReviewTree({ ...analysis, reviewRoutes: routes }),
    [analysis, routes],
  );
  const storyRefs = useMemo(() => {
    const refs = new Map<string, Map<string, string>>();
    for (const flow of analysis.storyFlows)
      for (const { routeId, ref } of flow.steps) {
        if (!routeId) continue;
        const group = refs.get(routeId) ?? new Map<string, string>();
        if (!group.has(ref)) group.set(ref, flow.storyId);
        refs.set(routeId, group);
      }
    return refs;
  }, [analysis.storyFlows]);
  const visible = routes.filter(
    (route) =>
      (contextId === 'all' || route.contextRef === contextId) &&
      (filter === 'all' || route.selected === (filter === 'selected')),
  );
  const inspectedId =
    visible.find((route) => route.id === selectedId)?.id ?? visible[0]?.id;
  const inspected = inspectedId ? tree.byRouteId.get(inspectedId) : undefined;
  const optional = routes.filter((route) => !route.locked);
  const selectedOptional = optional
    .filter((route) => route.selected)
    .map((route) => route.id);
  const inspectLinked = (id: string) => {
    setFilter('all');
    setContextId('all');
    onInspect(id);
  };
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-4 py-2 text-xs">
        <ToggleGroup
          type="single"
          aria-label="筛选勾选状态"
          value={filter}
          onValueChange={(value) => {
            if (value) setFilter(value as keyof typeof filters);
          }}
        >
          {Object.entries(filters).map(([value, label]) => (
            <ToggleGroupItem key={value} value={value}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <SelectField
          aria-label="按上下文过滤"
          size="xs"
          className="max-w-56"
          value={contextId}
          onValueChange={setContextId}
        >
          <SelectItem value="all">全部上下文</SelectItem>
          {[...new Set(routes.map((route) => route.contextRef))]
            .sort()
            .map((id) => (
              <SelectItem key={id} value={id}>
                {contextNames.get(id) ?? id}
              </SelectItem>
            ))}
        </SelectField>
        <Button size="xs" onClick={() => onOpenReview(inspectedId)}>
          审核接口
        </Button>
        <Button
          size="xs"
          disabled={disabled || selectedOptional.length === optional.length}
          onClick={() => onUpdate(optional.map((route) => route.id))}
        >
          全选可选项
        </Button>
        <Button
          size="xs"
          disabled={disabled || !selectedOptional.length}
          onClick={() => onUpdate([])}
        >
          仅留最小必选
        </Button>
        <span role="status" className="ms-auto text-muted-foreground">
          已生成 {analysis.reviewRoutes.length} / {routes.length} 条
        </span>
      </div>
      <div className="grid min-h-0 flex-1 overflow-auto @min-[56rem]/delivery-main:grid-cols-[minmax(0,1fr)_minmax(18rem,30%)]">
        <section
          tabIndex={0}
          aria-label="候选接口列表"
          className="overflow-auto bg-background"
        >
          <table
            aria-label="API 候选清单"
            className="w-full border-collapse text-left text-xs"
          >
            <thead className="sticky top-0 z-10 bg-muted">
              <tr>
                {[
                  '勾选',
                  '角色（允许调用方）',
                  'HTTP 方法',
                  'URI 路径',
                  '业务能力 / 关联故事',
                ].map((label) => (
                  <th
                    key={label}
                    scope="col"
                    className="p-2 font-medium whitespace-nowrap"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((route) => (
                <tr
                  key={route.id}
                  onClick={() => onInspect(route.id)}
                  className={
                    inspected?.route.id === route.id
                      ? 'border-b border-border bg-accent'
                      : 'border-b border-border hover:bg-muted'
                  }
                >
                  <td className="p-2 whitespace-nowrap">
                    <Checkbox
                      aria-label={`${route.method} ${route.path}`}
                      checked={route.selected}
                      disabled={route.locked || disabled}
                      onCheckedChange={(checked) =>
                        onUpdate(
                          checked
                            ? [...selectedOptional, route.id]
                            : selectedOptional.filter((id) => id !== route.id),
                        )
                      }
                    />
                    {route.locked && (
                      <span role="img" aria-label="必选">
                        {' '}
                        🔒
                      </span>
                    )}
                  </td>
                  <td className="p-2">
                    {route.allowedRoleLabels.join(' / ') || (
                      <Badge variant="warning">内部接口</Badge>
                    )}
                  </td>
                  <td className="p-2">
                    <Badge
                      variant={route.method !== 'GET' ? 'info' : 'secondary'}
                    >
                      {route.method}
                    </Badge>
                  </td>
                  <td className="p-2">
                    <button
                      type="button"
                      onClick={() => onInspect(route.id)}
                      className="text-left font-mono text-primary hover:underline"
                    >
                      {route.path}
                    </button>
                    <code className="block text-muted-foreground">
                      {contextNames.get(route.contextRef) ?? route.contextRef}
                    </code>
                  </td>
                  <td className="p-2">
                    {route.summary}
                    {[...(storyRefs.get(route.id) ?? [])].map(
                      ([ref, storyId]) => (
                        <button
                          key={ref}
                          onClick={(event) => {
                            event.stopPropagation();
                            onSelectStory(storyId);
                          }}
                          className="block font-mono text-muted-foreground hover:underline"
                        >
                          {ref}
                        </button>
                      ),
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!visible.length && (
            <p className="p-4 text-xs text-muted-foreground">
              没有符合条件的候选接口。
            </p>
          )}
        </section>
        {inspected && (
          <RouteContractInspector
            key={inspected.route.id}
            node={inspected}
            tree={tree}
            stale={disabled}
            step={undefined}
            onSelect={inspectLinked}
            onSelectStory={onSelectStory}
            onSelectNegative={(id) => onOpenReview(inspected.route.id, id)}
            onFocusEntity={onFocusEntity}
          />
        )}
      </div>
    </div>
  );
}
