import { RotateCcw, X } from 'lucide-react';
import {
  Badge,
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
import { checkpointFlowId } from '../../state/useTurnCheckpoints';

export interface InlinePatchCardProps {
  checkpoint: TurnCheckpoint;
  history: readonly TurnCheckpoint[];
  busy?: boolean;
  compact?: boolean;
  canRevert: boolean;
  onOpenStory?: (flowId: string) => void;
  onRevert: () => void;
  onDismiss?: () => void;
  onRestore: (turnId: string) => void;
}

export const InlinePatchCard = ({
  checkpoint,
  history,
  busy,
  compact = false,
  canRevert,
  onOpenStory,
  onRevert,
  onDismiss,
  onRestore,
}: InlinePatchCardProps) => {
  const {
    addedStoryIds,
    modifiedStoryIds,
    addedJourneyIds,
    modifiedJourneyIds,
    affectedIds,
    assumptionDelta,
  } = checkpoint.changes;
  const flowId = checkpointFlowId(checkpoint);
  const changedIds = new Set([
    ...addedStoryIds,
    ...modifiedStoryIds,
    ...addedJourneyIds,
    ...modifiedJourneyIds,
  ]);
  const titles = [
    ...checkpoint.afterDocument.journeys,
    ...checkpoint.afterDocument.stories,
  ]
    .filter(({ id }) => changedIds.has(id))
    .map(({ title }) => `《${title}》`);
  const objects = (document: TurnCheckpoint['beforeDocument']) => [
    ...document.entities,
    ...document.relationships,
    ...document.rules,
  ];
  const before = new Map(
    objects(checkpoint.beforeDocument).map(({ id, label }) => [id, label]),
  );
  const after = new Map(
    objects(checkpoint.afterDocument).map(({ id, label }) => [id, label]),
  );
  return (
    <section
      aria-label="本轮模型修改"
      className="w-full max-w-3xl space-y-1 text-xs"
    >
      <div className="flex flex-wrap items-center gap-2">
        <p className="me-auto min-w-0 font-medium">
          {titles.length ? `已更新 ${titles.join('、')}` : checkpoint.summary}
        </p>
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
      {!compact && assumptionDelta.length > 0 && (
        <ul
          aria-label="本轮业务假设"
          className="grid gap-1 text-muted-foreground"
        >
          {assumptionDelta.map(({ id, after, choice }) => (
            <li key={id}>
              {after === 'ai_assumed' ? '待拍板' : '口径更新'} · {choice}
            </li>
          ))}
        </ul>
      )}
      {!compact && checkpoint.transactions.length > 0 && (
        <details className="text-muted-foreground">
          <summary className="cursor-pointer">技术变更明细</summary>
          <ul className="mt-1 list-disc pl-5">
            {checkpoint.transactions.map((transaction, index) => (
              <li key={index}>
                {modelOperatorLabel(transaction.operator)} ·{' '}
                {transaction.rationale}
              </li>
            ))}
          </ul>
          <ul
            aria-label="受影响的模型对象"
            className="mt-2 flex flex-wrap gap-1"
          >
            {affectedIds.flatMap((id) => {
              const label = after.get(id) ?? before.get(id);
              if (!label) return [];
              return [
                <li key={id}>
                  <Badge
                    variant="outline"
                    title={id}
                    className={!after.has(id) ? 'line-through' : undefined}
                  >
                    {!before.has(id) ? '+ ' : !after.has(id) ? '− ' : ''}
                    {label}
                  </Badge>
                </li>,
              ];
            })}
          </ul>
        </details>
      )}
    </section>
  );
};
