import type { StoryScene, VariationAlignmentRow } from '@evidence/model-core';
import type { StoryReviewRequest } from '@evidence/schema';
import {
  Badge,
  Button,
  Card,
  Empty,
  EmptyTitle,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
} from '@evidence/desktop-ui-kit';
import { ArrowLeft } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';

type Side = 'base' | 'variant';
const sceneRef = (scene: StoryScene) =>
  scene.stepRef ?? `${scene.storyId}#${scene.stepId}`;

export function VariationComparisonView({
  baseTitle,
  variantTitle,
  examples,
  variantId,
  rows,
  loading,
  error,
  busy,
  engineering,
  originStepRef,
  routeLabel,
  onBack,
  onSelect,
  onRetry,
  onVisit,
  onDraft,
}: {
  baseTitle: string;
  variantTitle?: string;
  examples: readonly { id: string; title: string }[];
  variantId?: string;
  rows: readonly VariationAlignmentRow[];
  loading: boolean;
  error?: string;
  busy: boolean;
  engineering: boolean;
  originStepRef?: string;
  routeLabel: (side: Side, stepRef: string) => string | undefined;
  onBack: () => void;
  onSelect: (id: string) => void;
  onRetry: () => void;
  onVisit: (side: Side, stepRef: string) => boolean;
  onDraft: (
    task: string,
    kind?: Extract<StoryReviewRequest, { kind: 'variation' }>['variationKind'],
  ) => void;
}) {
  const back = useRef<HTMLButtonElement>(null);
  const [visitError, setVisitError] = useState(false);
  useLayoutEffect(() => back.current?.focus({ preventScroll: true }), []);
  return (
    <section
      aria-label="双例同屏对照"
      className="@container h-full overflow-auto bg-surface"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 p-4 text-sm">
        <Button
          ref={back}
          size="xs"
          variant="ghost"
          className="self-start"
          onClick={onBack}
        >
          <ArrowLeft aria-hidden="true" data-icon="inline-start" />{' '}
          返回全景履约故事
        </Button>
        <h1 className="text-lg font-semibold">双例同屏对照</h1>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold wrap-anywhere">{baseTitle}</h2>
          {examples.length > 0 && (
            <Select
              value={variantId}
              onValueChange={(id) => {
                setVisitError(false);
                onSelect(id);
              }}
            >
              <SelectTrigger aria-label="选择对照故事" className="min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {examples.map(({ id, title }) => (
                    <SelectItem key={id} value={id}>
                      {title}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          )}
        </div>
        {!variantId && (
          <Empty>
            <EmptyTitle>暂无可对照的第二例</EmptyTitle>
          </Empty>
        )}
        {loading && <p role="status">正在加载对照故事…</p>}
        {error && (
          <div className="flex items-center gap-2">
            <p role="alert" className="text-destructive">
              无法加载对照：{error}
            </p>
            <Button size="xs" variant="outline" onClick={onRetry}>
              重试
            </Button>
          </div>
        )}
        {visitError && <p role="status">目标步骤已变化，请重新选择。</p>}
        {rows.map(({ kind, base, variant }) => (
          <Card
            key={JSON.stringify([base?.stepIndex, variant?.stepIndex])}
            className="gap-2 p-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">
                {kind === 'shared_core' ? '共享履约' : '变化点'}
              </Badge>
              {base && sceneRef(base) === originStepRef && (
                <span className="text-xs text-muted-foreground">来源步骤</span>
              )}
            </div>
            <div className="grid gap-2 @min-[480px]:grid-cols-2">
              {(
                [
                  { side: 'base', title: baseTitle, scene: base },
                  { side: 'variant', title: variantTitle, scene: variant },
                ] as const
              ).map(({ side, title, scene }) => (
                <div
                  key={side}
                  className="flex min-w-0 flex-col items-start gap-1 rounded border border-border p-2 text-xs wrap-anywhere"
                >
                  <h3 className="font-semibold">{title}</h3>
                  {scene ? (
                    <>
                      <p
                        className={cn(
                          'tabular-nums',
                          side === 'base' &&
                            sceneRef(scene) === originStepRef &&
                            'font-semibold',
                        )}
                      >
                        第 {scene.localStepIndex ?? scene.stepIndex} 步 ·{' '}
                        {scene.activity.actor.roleLabel}
                        {scene.activity.verb}《
                        {scene.activity.workObject.entityLabel}》
                      </p>
                      {scene.documentCard.submittedFields.map(
                        ({ name, label, value, unit }) => (
                          <p key={name} className="tabular-nums">
                            {label} · {value}
                            {unit && ` ${unit}`}
                          </p>
                        ),
                      )}
                      {scene.expectation && (
                        <p>
                          约定 · {scene.expectation.assignedToRoleLabel}提供《
                          {scene.expectation.expectedWorkObject}》
                          {scene.expectation.deadlineNotice &&
                            ` · ${scene.expectation.deadlineNotice}`}
                        </p>
                      )}
                      {engineering && (
                        <>
                          <code>
                            {routeLabel(side, sceneRef(scene)) ??
                              '暂无已绑定路由'}
                          </code>
                          {scene.engineeringXRay?.derived.length ? (
                            <p>
                              推导字段 ·{' '}
                              {scene.engineeringXRay.derived.join('、')}
                            </p>
                          ) : null}
                          {scene.engineeringXRay?.rules.map(
                            ({ id, label, expression }) => (
                              <p key={id}>
                                {label} · <code>{expression}</code>
                              </p>
                            ),
                          )}
                        </>
                      )}
                      <Button
                        size="xs"
                        variant="ghost"
                        onClick={() =>
                          setVisitError(!onVisit(side, sceneRef(scene)))
                        }
                      >
                        查看这一步
                      </Button>
                    </>
                  ) : (
                    <p className="text-muted-foreground">无对应步骤</p>
                  )}
                </div>
              ))}
            </div>
          </Card>
        ))}
        {(!variantId || (!loading && !error)) && (
          <div className="flex flex-wrap gap-2">
            {variantId ? (
              <>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    onDraft(
                      '请起草抽离签约前渠道的方案，说明共用签约和履约步骤。',
                      'pre_contract',
                    )
                  }
                >
                  抽离签约前渠道
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    onDraft(
                      '请起草复用履约的方案，核对可复用步骤、确认凭据、角色和依赖方向。',
                      'roleify_and_invert_dependency',
                    )
                  }
                >
                  复用履约
                </Button>
                <Button size="xs" variant="ghost" onClick={onBack}>
                  暂不抽象
                </Button>
              </>
            ) : (
              <Button
                size="xs"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  onDraft(
                    '请起草可对照的第二例，明确改变的输入及其与主例共用的履约事实。',
                  )
                }
              >
                补写第二例
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
