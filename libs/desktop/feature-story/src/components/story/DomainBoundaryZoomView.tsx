import type { ChainStepOpenIntent } from '@evidence/desktop-contracts/chainDebug';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { StepEngineeringXRay } from './StepEngineeringXRay';
import { StorySourceList, type DomainStorySource } from './StorySourceList';
import type { BoundaryIndependence, DomainGraph } from '@evidence/model-core';
import type { AggregateStory, DomainStoryStep } from '@evidence/schema';
import { canonicalStepRef } from '@evidence/schema';
import {
  Badge,
  Button,
  Card,
  cn,
  CATEGORY_TOKENS,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@evidence/desktop-ui-kit';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';

const operationLabels = {
  create: '创建',
  read: '读取',
  update: '更新',
  replace: '替换',
  delete: '删除',
};

export function DomainBoundaryZoomView({
  title,
  contextRef,
  parentTitle,
  boundary,
  stories,
  activeStoryId,
  activeRef,
  label,
  onBack,
  onSelectStory,
  onSelectStep,
  engineering,
  graph,
  routes,
  resolveChainDebug,
  onOpenChainDebug,
  revision,
  exportedRoutes,
  onOpenRelated,
  onGoBack,
  onGoForward,
  sources,
  onOpenSource,
}: {
  title: string;
  contextRef: string;
  parentTitle?: string;
  boundary: BoundaryIndependence;
  stories: readonly AggregateStory[];
  activeStoryId?: string;
  activeRef?: string;
  label: (ref: string) => string;
  onBack: () => void;
  onSelectStory: (story: AggregateStory) => void;
  onSelectStep: (story: AggregateStory, step: DomainStoryStep) => void;
  engineering: boolean;
  graph: DomainGraph;
  routes?: LiveDeliveryPreview['candidateRoutes'];
  resolveChainDebug?: (
    flowId: string,
    intent: ChainStepOpenIntent,
  ) => { intent: ChainStepOpenIntent } | undefined;
  onOpenChainDebug?: (flowId: string, intent: ChainStepOpenIntent) => void;
  revision?: number;
  exportedRoutes?: LiveDeliveryPreview['reviewRoutes'];
  onOpenRelated: (contextRef: string) => void;
  onGoBack?: () => void;
  onGoForward?: () => void;
  sources: readonly DomainStorySource[];
  onOpenSource: (source: DomainStorySource) => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [contextRef]);
  const story = stories.find(({ id }) => id === activeStoryId) ?? stories[0];
  const renderEngineering = (
    story: AggregateStory,
    step: DomainStoryStep,
    sequence: number,
  ) => {
    const method = {
      create: 'POST',
      read: 'GET',
      update: 'PATCH',
      replace: 'PUT',
      delete: 'DELETE',
    }[step.operation];
    const matchingRoutes =
      routes?.filter(
        (route) =>
          route.entityRef === step.entityRef &&
          route.method === method &&
          (step.operation !== 'read' || route.responseShape === 'item') &&
          route.activatedByStories.includes(story.id),
      ) ?? [];
    const stepRef = canonicalStepRef(story.id, step.id);
    const exactRoutes = matchingRoutes.filter(({ examples }) =>
      examples.some(
        ({ flowId, occurrenceId }) =>
          flowId === story.id && occurrenceId === stepRef,
      ),
    );
    const route =
      matchingRoutes.length === 1
        ? matchingRoutes[0]
        : exactRoutes.length === 1
          ? exactRoutes[0]
          : undefined;
    return (
      <StepEngineeringXRay
        scene={{
          storyId: story.id,
          stepId: step.id,
          stepIndex: sequence,
          activity: { workObject: { entityId: step.entityRef } },
        }}
        graph={graph}
        revision={revision}
        readOnly
        binding={
          route && {
            route,
            selectedForExport: !!exportedRoutes?.some(
              ({ id }) => id === route.id,
            ),
          }
        }
        resolveDebug={
          resolveChainDebug &&
          ((intent) => resolveChainDebug(story.id, intent)?.intent)
        }
        onOpenDebug={
          onOpenChainDebug && ((intent) => onOpenChainDebug(story.id, intent))
        }
      />
    );
  };
  return (
    <section
      aria-label="领域生命周期"
      className="h-full overflow-auto bg-surface"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 pt-4 pb-4 text-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="xs" variant="ghost" onClick={onBack}>
            <ArrowLeft aria-hidden="true" className="size-3.5" />{' '}
            返回全景履约故事{parentTitle && ` · ${parentTitle}`}
          </Button>
          <span className="text-xs text-muted-foreground">/ {title}</span>
          <div className="ml-auto flex gap-1">
            <Button
              size="xs"
              variant="ghost"
              disabled={!onGoBack}
              onClick={onGoBack}
            >
              上一个边界
            </Button>
            <Button
              size="xs"
              variant="ghost"
              disabled={!onGoForward}
              onClick={onGoForward}
            >
              下一个边界
            </Button>
          </div>
        </div>
        <h1 ref={heading} tabIndex={-1} className="text-lg font-semibold">
          {title} · 聚合生命周期
        </h1>
        <Card className="space-y-2 border-primary/25 bg-accent/40 p-3">
          <h2 className="flex items-center gap-1.5 font-semibold">
            <ShieldCheck aria-hidden="true" className="size-4 text-primary" />{' '}
            弹性边界独立性契约
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="rounded border border-border bg-surface p-2">
              <h3 className="mb-1 text-xs font-semibold">上下文依赖方向</h3>
              {boundary.dependencies.length ? (
                <ul className="space-y-2">
                  {boundary.dependencies.map((edge) => (
                    <li key={edge.id} className="text-xs">
                      <p>
                        {[edge.consumerRef, edge.providerRef].map(
                          (ref, index) => (
                            <span key={ref}>
                              {index > 0 && ' → '}
                              {ref === contextRef ? (
                                label(ref)
                              ) : (
                                <Button
                                  type="button"
                                  size="xs"
                                  variant="ghost"
                                  onClick={() => onOpenRelated(ref)}
                                >
                                  {label(ref)}
                                </Button>
                              )}
                            </span>
                          ),
                        )}{' '}
                        <span className="text-muted-foreground">
                          · {edge.kind}
                        </span>
                      </p>
                      <p className="text-muted-foreground wrap-anywhere">
                        {[...new Set([...edge.sockets, ...edge.evidence])].join(
                          '、',
                        )}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-muted-foreground">
                  暂无已建模的跨域依赖。
                </p>
              )}
            </div>
            <div className="rounded border border-border bg-surface p-2">
              <h3 className="mb-1 text-xs font-semibold">边界隔离约束</h3>
              <p
                className={cn(
                  'text-xs text-muted-foreground',
                  boundary.writesBack && 'text-warning',
                )}
              >
                {boundary.isolation}
              </p>
              {boundary.constraints.length > 0 && (
                <h3 className="mt-2 text-xs font-semibold">本域不变量</h3>
              )}
              {boundary.constraints.map(
                ({ id, label, description, expression }) => (
                  <p key={id} className="mt-1 text-xs wrap-anywhere">
                    {label}
                    {description && ` · ${description}`}
                    {engineering && <code className="block">{expression}</code>}
                  </p>
                ),
              )}
            </div>
          </div>
        </Card>
        {sources.length > 0 && (
          <section
            aria-label="可追溯步骤"
            className="flex flex-col items-start gap-1"
          >
            <h2 className="font-semibold">可追溯步骤</h2>
            <StorySourceList sources={sources} onOpenSource={onOpenSource} />
          </section>
        )}
        {!story && <p className="text-muted-foreground">尚未编写领域故事。</p>}
        {story && (
          <section className="space-y-2">
            {stories.length > 1 ? (
              <Select
                value={story.id}
                onValueChange={(id) => {
                  const next = stories.find((item) => item.id === id);
                  if (next && next.id !== story.id) onSelectStory(next);
                }}
              >
                <SelectTrigger aria-label="领域故事" className="max-w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {stories.map(({ id, title }) => (
                    <SelectItem key={id} value={id}>
                      {title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <h2 className="font-semibold">{story.title}</h2>
            )}
            {story.description && (
              <p className="text-muted-foreground">{story.description}</p>
            )}
            {story.steps.map((step, index) => (
              <Card
                key={canonicalStepRef(story.id, step.id)}
                data-domain-step={`${story.id}#${step.id}`}
                className={cn(
                  'gap-1 p-2',
                  activeRef === `${story.id}#${step.id}` && 'border-primary',
                )}
              >
                <button
                  type="button"
                  aria-pressed={activeRef === `${story.id}#${step.id}`}
                  onClick={() => onSelectStep(story, step)}
                  className="flex w-full flex-wrap items-center gap-1.5 rounded p-1 text-start text-xs hover:bg-accent focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <span className="tabular-nums text-muted-foreground">
                    {index + 1}
                  </span>
                  <Badge
                    variant="outline"
                    style={{
                      background: CATEGORY_TOKENS.role.businessFill,
                      color: CATEGORY_TOKENS.role.text,
                    }}
                  >
                    {label(step.actingRoleRef)}
                  </Badge>
                  <span>{operationLabels[step.operation]}</span>
                  <ArrowRight aria-hidden="true" className="size-3" />
                  <Badge
                    variant="outline"
                    style={{
                      background: CATEGORY_TOKENS.participant.businessFill,
                      color: CATEGORY_TOKENS.participant.text,
                    }}
                  >
                    {label(step.entityRef)}
                  </Badge>
                  {step.asOf && (
                    <time
                      dateTime={step.asOf}
                      className="ml-auto text-muted-foreground"
                    >
                      {step.asOf.slice(0, 10)}
                    </time>
                  )}
                </button>
                {!!Object.keys(step.values).length && (
                  <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-2 gap-y-0.5 px-1.5 text-xs">
                    {Object.entries(step.values).map(([name, value]) => (
                      <div key={name} className="contents">
                        <dt className="wrap-anywhere text-muted-foreground">
                          {name}
                        </dt>
                        <dd className="wrap-anywhere">
                          {typeof value === 'string'
                            ? value
                            : JSON.stringify(value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
                {engineering &&
                  activeRef === story.id + '#' + step.id &&
                  renderEngineering(story, step, index + 1)}
              </Card>
            ))}
          </section>
        )}
      </div>
    </section>
  );
}
