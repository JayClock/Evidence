import { Button, cn } from '@evidence/desktop-ui-kit';
import {
  ArrowUpRight,
  CircleCheck,
  CircleDot,
  CircleHelp,
  History,
  OctagonAlert,
  Pause,
} from 'lucide-react';
import type {
  ModelingEntry,
  ModelingProgress,
} from '../../state/modelingProgress';

export interface ModelingContext {
  revision: number;
  resolveLabel?: (kind: 'story' | 'object', ref: string) => string | undefined;
  onLocate: (target: NonNullable<ModelingEntry['target']>) => void;
  onReview: (item: NonNullable<ModelingProgress['review']>[number]) => void;
}

const states = {
  active: [CircleDot, '进行中', 'text-primary'],
  done: [CircleCheck, '已处理', 'text-success'],
  attention: [OctagonAlert, '需关注', 'text-warning'],
  neutral: [CircleHelp, '信息', 'text-muted-foreground'],
  stale: [History, '非当前版本', 'text-muted-foreground'],
  interrupted: [Pause, '已中断', 'text-muted-foreground'],
} as const;

function Activity({
  entry,
  onLocate,
  headline,
}: {
  entry: ModelingEntry;
  onLocate: ModelingContext['onLocate'];
  headline?: string;
}) {
  const { status, target, title, detail } = entry;
  const [Icon, label, color] = states[status];
  return (
    <div className="flex items-start gap-2">
      <Icon aria-hidden className={cn('mt-0.5 size-3.5 shrink-0', color)} />
      <div className="min-w-0 flex-1 wrap-anywhere">
        <div className="flex flex-wrap items-center justify-between gap-x-2">
          <span className="font-medium">
            <span className="sr-only">{label}：</span>
            {headline ?? title}
          </span>
          {target && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              className="text-primary"
              onClick={() => onLocate(target)}
            >
              {target.stepKey ? '定位步骤' : '查看故事'}
              <ArrowUpRight aria-hidden />
            </Button>
          )}
        </div>
        {detail && detail !== headline && (
          <p className="mt-0.5 text-muted-foreground">{detail}</p>
        )}
      </div>
    </div>
  );
}

const checkLabels = {
  blocked: '静态检查 · 发现阻塞',
  'no-blockers': '静态检查 · 未发现阻塞',
  unavailable: '静态检查 · 未完成',
  stale: '静态检查 · 非当前版本',
} as const;

export function ModelingProgressView({
  progress,
  context,
}: {
  progress: ModelingProgress;
  context: ModelingContext;
}) {
  const {
    entries,
    summary,
    review,
    current,
    saved,
    replayedStories,
    staticCheck,
  } = progress;
  const previous = entries.filter((entry) => entry.id !== current.id);
  const reviewRow = (item: NonNullable<ModelingProgress['review']>[number]) => (
    <div
      key={item.kind + ':' + item.id}
      className="flex items-center justify-between gap-2"
    >
      <span className="min-w-0 wrap-anywhere">{item.title}</span>
      <Button
        type="button"
        variant="ghost"
        size="xs"
        onClick={() => context.onReview(item)}
      >
        去审阅
        <ArrowUpRight aria-hidden />
      </Button>
    </div>
  );
  return (
    <section
      aria-label="建模进展"
      className="my-1 space-y-1.5 rounded-lg border border-border bg-background p-2 text-xs leading-relaxed"
    >
      <Activity
        entry={current}
        headline={summary}
        onLocate={context.onLocate}
      />
      {(saved || replayedStories > 0 || staticCheck) && (
        <ul
          aria-label="本轮执行结果"
          className="flex flex-wrap gap-x-2 gap-y-1 text-muted-foreground"
        >
          {saved && <li>模型已保存</li>}
          {replayedStories > 0 && (
            <li>{replayedStories} 个故事已完成离线回放</li>
          )}
          {staticCheck && (
            <li
              className={staticCheck === 'blocked' ? 'text-warning' : undefined}
            >
              {checkLabels[staticCheck]}
            </li>
          )}
        </ul>
      )}
      {review && review.length > 0 && (
        <div className="space-y-1 rounded-md border border-warning-border bg-warning-subtle px-2 py-1 text-warning">
          <div className="flex items-center gap-1.5 font-medium">
            <CircleHelp aria-hidden className="size-3.5" />
            当前模型 · {review.length} 项待确认
          </div>
          {reviewRow(review[0]!)}
          {review.length > 1 && (
            <details>
              <summary className="cursor-pointer focus-visible:outline-ring">
                其余 {review.length - 1} 项待确认
              </summary>
              {review.slice(1).map(reviewRow)}
            </details>
          )}
        </div>
      )}
      {previous.length > 0 && (
        <details>
          <summary className="cursor-pointer text-muted-foreground hover:text-foreground focus-visible:outline-ring">
            建模过程 · 另有 {previous.length} 项
          </summary>
          <ol className="mt-1 space-y-2 border-s border-border ps-2">
            {previous.map((entry) => (
              <li key={entry.id}>
                <Activity entry={entry} onLocate={context.onLocate} />
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
