import { useMemo } from 'react';
import { RotateCcw, X } from 'lucide-react';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@evidence/desktop-ui-kit';
import {
  modelOperatorLabel,
  type TurnCheckpoint,
} from '@evidence/model-session/view';
import { equalJsonData } from '@evidence/schema';
import { checkpointFlowId } from '../../state/useTurnCheckpoints';

export interface InlinePatchCardProps {
  checkpoint: TurnCheckpoint;
  history: readonly TurnCheckpoint[];
  busy?: boolean;
  compact?: boolean;
  canRevert: boolean;
  receipt?: {
    save: string;
    check: string;
    pending: number;
    review?: { label: string; open: () => void };
    locate?: () => void;
  };
  onOpenStory?: (flowId: string) => void;
  onRevert: () => void;
  onDismiss?: () => void;
  onRestore: (turnId: string) => void;
}

type NamedModelObject = { id: string } & (
  | { label: string }
  | { title: string }
  | { summary: string }
);

const objectLabel = (object: NamedModelObject) =>
  'label' in object
    ? object.label
    : 'title' in object
      ? object.title
      : object.summary;

function checkpointDiff({
  beforeDocument,
  afterDocument,
  changes,
}: TurnCheckpoint) {
  const affected = new Set(changes.affectedIds);
  const index = (document: TurnCheckpoint['beforeDocument']) => {
    const objects = new Map<string, NamedModelObject>();
    for (const items of [
      document.journeys,
      document.stories,
      document.readStories,
      document.domainStories ?? [],
      document.entities,
      document.relationships,
      document.rules,
      document.assumptions ?? [],
      document.disputes ?? [],
    ]) {
      for (const item of items) {
        if (affected.has(item.id)) objects.set(item.id, item);
      }
    }
    return objects;
  };
  const before = index(beforeDocument);
  const after = index(afterDocument);
  const rows: {
    key: string;
    label: string;
    previousLabel?: string;
    action: '新增' | '修改' | '移除';
  }[] = [];

  for (const [id, current] of after) {
    const previous = before.get(id);
    if (equalJsonData(previous, current)) continue;
    const label = objectLabel(current);
    const previousLabel = previous && objectLabel(previous);
    rows.push({
      key: `object:${id}`,
      label,
      action: previous ? '修改' : '新增',
      previousLabel: previousLabel !== label ? previousLabel : undefined,
    });
  }
  for (const [id, previous] of before) {
    if (!after.has(id)) {
      rows.push({
        key: `object:${id}`,
        label: objectLabel(previous),
        action: '移除',
      });
    }
  }
  if (!equalJsonData(beforeDocument.manifest, afterDocument.manifest)) {
    const previousLabel = beforeDocument.manifest.name;
    const label = afterDocument.manifest.name;
    rows.push({
      key: 'manifest',
      label,
      action: '修改',
      previousLabel: previousLabel !== label ? previousLabel : undefined,
    });
  }
  if (beforeDocument.readme !== afterDocument.readme) {
    rows.push({
      key: 'readme',
      label: '模型说明',
      action:
        beforeDocument.readme === undefined
          ? '新增'
          : afterDocument.readme === undefined
            ? '移除'
            : '修改',
    });
  }
  return rows;
}

export const InlinePatchCard = ({
  checkpoint,
  history,
  busy,
  compact = false,
  canRevert,
  receipt,
  onOpenStory,
  onRevert,
  onDismiss,
  onRestore,
}: InlinePatchCardProps) => {
  const { rows, title, flowId } = useMemo(() => {
    const rows = checkpointDiff(checkpoint);
    const names = rows
      .slice(0, 3)
      .map(({ label }) => label)
      .join('、');
    return {
      rows,
      title: names
        ? names + (rows.length > 3 ? ` 等 ${rows.length} 项` : '')
        : checkpoint.summary,
      flowId: checkpointFlowId(checkpoint),
    };
  }, [checkpoint]);
  const review = receipt && receipt.pending > 0 ? receipt.review : undefined;
  const showTransactions = !compact && checkpoint.transactions.length > 0;
  return (
    <section
      aria-label="本轮模型修改"
      className="w-full max-w-3xl space-y-1 text-xs"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <div className="me-auto flex min-w-0 grow basis-40 items-baseline gap-1 font-medium">
          {receipt && (
            <>
              <span role="status" className="shrink-0">
                {receipt.save}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}
          <p title={title} className="truncate">
            {title}
          </p>
        </div>
        {receipt?.locate && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            onClick={receipt.locate}
          >
            查看凭证
          </Button>
        )}
        {flowId && onOpenStory && (
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => onOpenStory(flowId)}
          >
            查看故事变化
          </Button>
        )}
        {canRevert && (
          <Button
            type="button"
            size="xs"
            variant="ghost"
            disabled={busy}
            onClick={onRevert}
          >
            <RotateCcw aria-hidden className="size-3" /> 撤回本轮
          </Button>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button type="button" size="xs" variant="outline" disabled={busy}>
              历史 Checkpoint
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="max-h-64 max-w-sm overflow-y-auto"
          >
            {[...history]
              .reverse()
              .map(({ turnId, summary, createdAt }, index) => (
                <DropdownMenuItem
                  key={turnId}
                  onSelect={() => onRestore(turnId)}
                >
                  {index === 0 ? '最近 · ' : ''}
                  {new Date(createdAt).toLocaleTimeString()} · {summary}
                </DropdownMenuItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
        {onDismiss && (
          <Button
            type="button"
            size="icon-xs"
            variant="ghost"
            aria-label="收起变更摘要"
            onClick={onDismiss}
          >
            <X aria-hidden="true" />
          </Button>
        )}
      </div>
      {receipt && (
        <div
          role="status"
          className="flex flex-wrap gap-x-3 gap-y-0.5 text-muted-foreground"
        >
          <span>静态检查 · {receipt.check}</span>
          <span>业务审核 · {receipt.pending} 项待核实</span>
        </div>
      )}
      {review && (
        <div className="flex min-w-0 items-center gap-1 rounded bg-muted px-1.5 text-muted-foreground">
          <p title={review.label} className="min-w-0 truncate">
            待核实 · {review.label}
          </p>
          <Button type="button" size="xs" variant="ghost" onClick={review.open}>
            去审阅
          </Button>
        </div>
      )}
      {(rows.length > 0 || showTransactions) && (
        <details key={checkpoint.turnId} className="text-muted-foreground">
          <summary className="w-fit cursor-pointer font-medium text-foreground focus-visible:outline-ring">
            查看变更
          </summary>
          {rows.length > 0 && (
            <ul
              aria-label="本轮变更的模型对象"
              className="mt-1 grid gap-0.5 break-words"
            >
              {rows.map(({ key, label, previousLabel, action }) => (
                <li key={key}>
                  {action} ·{' '}
                  {previousLabel ? `${previousLabel} → ${label}` : label}
                </li>
              ))}
            </ul>
          )}
          {showTransactions && (
            <ul aria-label="本轮建模操作" className="mt-1 list-disc pl-5">
              {checkpoint.transactions.map((transaction, index) => (
                <li key={index}>
                  {modelOperatorLabel(transaction.operator)} ·{' '}
                  {transaction.rationale}
                </li>
              ))}
            </ul>
          )}
        </details>
      )}
    </section>
  );
};
