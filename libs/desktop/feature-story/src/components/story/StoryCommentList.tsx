import { useCallback, useRef, useState } from 'react';
import { Button, Textarea, WorkbenchDialog } from '@evidence/desktop-ui-kit';
import type {
  QueuedComment,
  StageStoryComments,
  StoryCommentListPosition,
  ValidateComments,
  StoryReviewComments,
} from '../../state/useStoryReviewComments';

export function StoryCommentList({
  comments,
  flowLabels,
  flowId,
  queue,
  validate,
  onStageComments,
  onLocate,
  position,
  onClose,
}: {
  comments: StoryReviewComments;
  flowId: string;
  flowLabels?: ReadonlyMap<string, string>;
  queue: readonly QueuedComment[];
  validate: ValidateComments;
  onStageComments?: StageStoryComments;
  onLocate?: (
    item: QueuedComment,
    position: StoryCommentListPosition,
  ) => boolean;
  position?: StoryCommentListPosition;
  onClose: () => void;
}) {
  const [editing, setEditing] = useState<{
    item: QueuedComment;
    text: string;
  }>();
  // A successful send can remove the original while its replacement is still being typed.
  const settledEdit =
    editing && !queue.some(({ id }) => id === editing.item.id);
  const rows = settledEdit ? [...queue, editing.item] : queue;
  const [exit, setExit] = useState<
    | { kind: 'draft'; onListExited?: () => void }
    | { kind: 'locate'; position: StoryCommentListPosition }
  >();
  const [error, setError] = useState<string>();
  const [invalid, setInvalid] = useState<readonly QueuedComment[]>([]);
  const [failedPosition, setFailedPosition] =
    useState<StoryCommentListPosition>();
  const listRef = useRef<HTMLUListElement>(null);
  const restorePosition = failedPosition ?? position;
  const positionMissing =
    !!restorePosition &&
    !queue.some(({ id }) => id === restorePosition.commentId);
  const restoreList = useCallback(
    (list: HTMLUListElement | null) => {
      listRef.current = list;
      if (!list || !restorePosition) return;
      const frame = requestAnimationFrame(() => {
        const row = list.querySelector<HTMLElement>(
          `[data-story-comment-id="${restorePosition.commentId}"]`,
        );
        if (row)
          list.scrollTop +=
            row.getBoundingClientRect().top -
            list.getBoundingClientRect().top -
            restorePosition.offset;
      });
      return () => {
        cancelAnimationFrame(frame);
        listRef.current = null;
      };
    },
    [restorePosition],
  );

  const stage = () => {
    if (!onStageComments || editing || exit) return;
    const { batch, invalid } = comments.prepare(flowId, validate);
    setInvalid(invalid);
    if (!batch) {
      setError('请纠正或移除失效意见后再生成草稿。');
      return;
    }
    const result = onStageComments(batch);
    if (result.accepted)
      setExit({ kind: 'draft', onListExited: result.onListExited });
    else setError(result.reason);
  };
  return (
    <WorkbenchDialog
      size="lg"
      open={!exit}
      onExited={() => {
        if (!exit) return;
        if (exit.kind === 'draft') {
          onClose();
          exit.onListExited?.();
          return;
        }
        const current = queue.find(({ id }) => id === exit.position.commentId);
        if (current && onLocate?.(current, exit.position)) onClose();
        else {
          setFailedPosition(exit.position);
          setExit(undefined);
          setError('意见目标已变化，请核对流程和步骤。');
        }
      }}
      title="修改意见"
      description="核对原话、步骤和字段，生成当前故事的 AI 修订草稿。"
      busy={false}
      onClose={onClose}
    >
      <ul
        ref={restoreList}
        data-dialog-autofocus={positionMissing ? '' : undefined}
        tabIndex={-1}
        aria-label="当前故事的修改意见"
        className="min-h-0 space-y-2 overflow-y-auto text-xs"
      >
        {rows.map((item) => {
          const { id, flowId, comment } = item;
          const draft = editing?.item.id === id ? editing : undefined;
          return (
            <li
              key={id}
              data-story-comment-id={id}
              className="space-y-2 rounded-md border border-border p-2"
            >
              <p className="tabular-nums font-medium">
                {flowLabels?.get(flowId) ?? flowId} · 第 {comment.stepSequence}{' '}
                步{comment.fieldName && ` · ${comment.fieldName}`}
              </p>
              {invalid.some(
                ({ id, version }) => id === item.id && version === item.version,
              ) && <p className="text-destructive">目标或意见内容已失效</p>}
              {draft ? (
                <form
                  className="space-y-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const text = draft.text.trim();
                    if (!text) return;
                    if (settledEdit)
                      comments.add(
                        flowId,
                        { ...comment, comment: text },
                        item.stepKey,
                      );
                    else comments.update(id, text);
                    setEditing(undefined);
                  }}
                >
                  <Textarea
                    autoFocus
                    aria-label="修改意见原话"
                    value={draft.text}
                    maxLength={4000}
                    onChange={(event) =>
                      setEditing({ item, text: event.currentTarget.value })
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
                        data-dialog-autofocus={
                          restorePosition?.commentId === id ? '' : undefined
                        }
                        onClick={(event) => {
                          const row = event.currentTarget.closest('li');
                          const list = listRef.current;
                          setExit({
                            kind: 'locate',
                            position: {
                              commentId: id,
                              offset:
                                row && list
                                  ? row.getBoundingClientRect().top -
                                    list.getBoundingClientRect().top
                                  : 0,
                            },
                          });
                        }}
                      >
                        定位
                      </Button>
                    )}
                    <Button
                      size="xs"
                      variant="ghost"
                      disabled={!!editing}
                      onClick={() =>
                        setEditing({ item, text: comment.comment })
                      }
                    >
                      编辑
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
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
      {rows.length === 0 && (
        <p className="text-xs text-muted-foreground">暂无修改意见</p>
      )}
      {positionMissing && (
        <p role="status" className="text-xs text-muted-foreground">
          原修改意见已移除。
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <Button
          size="xs"
          disabled={!onStageComments || !queue.length || !!editing}
          onClick={stage}
        >
          生成 AI 修订草稿
        </Button>
      </div>
    </WorkbenchDialog>
  );
}
