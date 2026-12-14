import type { StoryScene, VariationAlignmentRow } from '@evidence/model-core';
import type { StoryReviewRequest } from '@evidence/schema';
import {
  Badge,
  Button,
  Card,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
} from '@evidence/desktop-ui-kit';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Fragment, useState } from 'react';

type VariationKind = Extract<
  StoryReviewRequest,
  { kind: 'variation' }
>['variationKind'];
const choices = [
  {
    kind: 'pre_contract',
    title: '抽离签约前渠道',
    detail:
      '让各渠道独立处理定价、资格与协商，共用签约及后续履约。新增渠道时，将终局提案连到合同。',
  },
  {
    kind: 'roleify_and_invert_dependency',
    title: '按确认凭据替换履约方式',
    detail:
      '核心履约只依赖约定的确认凭据。不同服务方通过同一角色提供凭据，各自承担实现与维护。',
  },
] as const;

export function VariationComparisonView({
  baseTitle,
  examples,
  variantId,
  rows,
  busy,
  onBack,
  onSelect,
  onDecide,
}: {
  baseTitle: string;
  examples: readonly { id: string; title: string }[];
  variantId?: string;
  rows: readonly VariationAlignmentRow[];
  busy: boolean;
  onBack: () => void;
  onSelect: (id: string) => void;
  onDecide?: (kind: VariationKind) => Promise<boolean>;
}) {
  const [declined, setDeclined] = useState(false);
  const [saved, setSaved] = useState<VariationKind>();
  const lastFork = rows.findLastIndex(({ kind }) => kind === 'variation_fork');
  const firstSharedAfterFork = rows.findIndex(
    ({ kind }, index) =>
      index > 0 &&
      kind === 'shared_core' &&
      rows[index - 1].kind === 'variation_fork',
  );
  const decisionIndex =
    firstSharedAfterFork >= 0 ? firstSharedAfterFork : lastFork + 1;
  const decision = (
    <Card className="gap-2 border-primary/25 bg-accent/50 p-3">
      <h2 className="font-semibold">
        {variantId ? '如何复用这两条故事？' : '为这条故事补一个可对照的例子'}
      </h2>
      {declined ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>保留两条例子的独立流程。</span>
          <Button size="xs" variant="ghost" onClick={() => setDeclined(false)}>
            重新考虑
          </Button>
        </div>
      ) : (
        <>
          {saved && (
            <p role="status" className="text-xs text-success">
              {saved === 'pre_contract'
                ? '已更新签约渠道与共享履约的连接。'
                : '已更新凭据角色与履约方式的连接。'}
            </p>
          )}
          {choices.map(({ kind, title, detail }) => (
            <div
              key={kind}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2"
            >
              <p className="flex-1 basis-44 text-xs text-muted-foreground">
                {detail}
              </p>
              {onDecide && (
                <Button
                  size="xs"
                  variant="outline"
                  disabled={busy}
                  onClick={async () => {
                    if (await onDecide(kind)) setSaved(kind);
                  }}
                >
                  {variantId ? title : `补写例子 · ${title}`}
                </Button>
              )}
            </div>
          ))}
          {variantId && (
            <Button
              size="xs"
              variant="ghost"
              className="self-start"
              disabled={busy}
              onClick={() => {
                setDeclined(true);
                setSaved(undefined);
              }}
            >
              暂不抽象
            </Button>
          )}
        </>
      )}
    </Card>
  );
  return (
    <section
      aria-label="双例同屏对照"
      className="h-full overflow-auto bg-surface"
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 pt-4 pb-4 text-sm">
        <Button
          size="xs"
          variant="ghost"
          className="self-start"
          onClick={onBack}
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" /> 返回全景履约故事
        </Button>
        <h1 className="text-lg font-semibold">双例同屏对照</h1>
        <div className="grid grid-cols-2 items-center gap-2">
          <h2 className="text-sm font-semibold wrap-anywhere">{baseTitle}</h2>
          {examples.length > 0 ? (
            <Select value={variantId} onValueChange={onSelect}>
              <SelectTrigger
                aria-label="选择对照故事"
                className="w-full min-w-0"
              >
                <SelectValue placeholder="选择第二例" />
              </SelectTrigger>
              <SelectContent>
                {examples.map(({ id, title }) => (
                  <SelectItem key={id} value={id}>
                    {title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <p className="text-sm text-muted-foreground">暂无可对照的第二例</p>
          )}
        </div>
        {rows.map((row, index) => (
          <Fragment
            key={`${row.base?.stepIndex ?? ''}:${row.variant?.stepIndex ?? ''}`}
          >
            {index === decisionIndex && lastFork >= 0 && decision}
            <div
              className={cn(
                'grid grid-cols-2 gap-2 rounded-lg border p-2',
                row.kind === 'shared_core'
                  ? 'border-success-border bg-success-subtle'
                  : 'border-warning-border bg-warning-subtle',
              )}
            >
              {(index === 0 || rows[index - 1].kind !== row.kind) && (
                <div className="col-span-2">
                  <Badge
                    variant="outline"
                    className={
                      row.kind === 'shared_core'
                        ? 'text-success'
                        : 'text-warning'
                    }
                  >
                    {row.kind === 'shared_core' ? '共享不变核' : '变化点分叉区'}
                  </Badge>
                </div>
              )}
              <SceneCell scene={row.base} />
              <SceneCell scene={row.variant} />
            </div>
          </Fragment>
        ))}
        {(!rows.length || decisionIndex === rows.length || lastFork < 0) &&
          decision}
      </div>
    </section>
  );
}

function SceneCell({ scene }: { scene?: StoryScene }) {
  if (!scene)
    return (
      <span className="px-2 text-muted-foreground" aria-label="无对应步骤">
        —
      </span>
    );
  const { activity, stepIndex } = scene;
  return (
    <p className="flex min-w-0 flex-wrap items-center gap-1 rounded bg-surface p-2 text-xs wrap-anywhere">
      <span className="tabular-nums text-muted-foreground">{stepIndex}</span>
      <span>{activity.actor.roleLabel}</span>
      <span>{activity.verb}</span>
      <ArrowRight aria-hidden="true" className="size-3" />
      <strong>《{activity.workObject.entityLabel}》</strong>
    </p>
  );
}
