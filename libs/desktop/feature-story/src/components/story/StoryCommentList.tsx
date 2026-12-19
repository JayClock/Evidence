import { useRef, useState } from 'react';
import { Button, Textarea, WorkbenchDialog } from '@evidence/desktop-ui-kit';
import type { StoryReviewFocus } from '@evidence/desktop-contracts/agentIpc';
import type {
  QueuedComment,
  useStoryReviewComments,
} from '../../state/useStoryReviewComments';

export function StoryCommentList({
  comments,
  flowLabels,
  flowId,
  busy,
  send,
  validate,
  onLocate,
  onClose,
}: {
  comments: ReturnType<typeof useStoryReviewComments>;
  flowId?: string;
  flowLabels?: ReadonlyMap<string, string>;
  busy: boolean;
  send?: (focus: StoryReviewFocus) => Promise<boolean>;
  validate?: Parameters<ReturnType<typeof useStoryReviewComments>['submit']>[1];
  onLocate?: (item: QueuedComment) => boolean;
  onClose: () => void;
}) {
  const [editing, setEditing] = useState<{ id: number; text: string }>();
  const [location, setLocation] = useState<QueuedComment>();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string>();
  const inFlight = useRef(false);
  const [allFlows, setAllFlows] = useState(false);
  const queue =
    flowId && !allFlows
      ? comments.queue.filter((item) => item.flowId === flowId)
      : comments.queue;
  const sendAll = async () => {
    if (!send || !queue.length || inFlight.current || busy) return;
    inFlight.current = true;
    setSending(true);
    setError(undefined);
    try {
      await comments.submit(
        queue,
        validate ?? ((focus) => ({ focus, invalid: [] })),
        send,
      );
      onClose();
    } catch (error) {
      setError(error instanceof Error ? error.message : '未能提交修改意见。');
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };
  return (
    <WorkbenchDialog
      size="lg"
      open={!location}
      onExited={() => {
        if (!location) return;
        if (onLocate?.(location)) onClose();
        else {
          setLocation(undefined);
          setError('意见目标已变化，请核对流程和步骤。');
        }
      }}
      title="修改意见"
      description="核对原话、流程、步骤和字段。提交时逐流程发送给 AI。"
      busy={sending}
      onClose={onClose}
    >
      {flowId && comments.queue.some((item) => item.flowId !== flowId) && (
        <Button
          size="xs"
          variant="outline"
          className="self-start"
          aria-pressed={allFlows}
          disabled={sending || !!editing}
          onClick={() => setAllFlows(!allFlows)}
        >
          查看全部流程
        </Button>
      )}
      <ul className="min-h-0 space-y-2 overflow-y-auto text-xs">
        {queue.map((item) => {
          const { id, flowId, comment } = item;
          const draft = editing?.id === id ? editing : undefined;
          return (
            <li
              key={id}
              className="space-y-2 rounded-md border border-border p-2"
            >
              <p className="tabular-nums font-medium">
                {flowLabels?.get(flowId) ?? flowId} · 第 {comment.stepSequence}{' '}
                步{comment.fieldName && ` · ${comment.fieldName}`}
              </p>
              {draft ? (
                <form
                  className="space-y-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!draft.text.trim()) return;
                    comments.update(id, draft.text.trim());
                    setEditing(undefined);
                  }}
                >
                  <Textarea
                    autoFocus
                    aria-label="修改意见原话"
                    value={draft.text}
                    maxLength={4000}
                    onChange={(event) =>
                      setEditing({ id, text: event.currentTarget.value })
                    }
                  />
                  <div className="flex gap-1">
                    <Button
                      size="xs"
                      type="submit"
                      disabled={!draft.text.trim()}
                    >
                      保存修改意见
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      type="button"
                      onClick={() => setEditing(undefined)}
                    >
                      取消
                    </Button>
                  </div>
                </form>
              ) : (
                <>
                  <p className="whitespace-pre-wrap break-words">
                    {comment.comment}
                  </p>
                  <div className="flex gap-1">
                    {onLocate && (
                      <Button
                        size="xs"
                        variant="ghost"
                        disabled={sending}
                        onClick={() => setLocation(item)}
                      >
                        定位
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => setEditing({ id, text: comment.comment })}
                    >
                      编辑
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      disabled={sending}
                      onClick={() => comments.remove(id)}
                    >
                      移除
                    </Button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {queue.length === 0 && (
        <p className="text-xs text-muted-foreground">暂无修改意见</p>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button
          size="xs"
          className="tabular-nums"
          disabled={!send || !queue.length || busy || sending || !!editing}
          onClick={() => void sendAll()}
        >
          提交 {queue.length} 条修改意见
        </Button>
      </div>
    </WorkbenchDialog>
  );
}
