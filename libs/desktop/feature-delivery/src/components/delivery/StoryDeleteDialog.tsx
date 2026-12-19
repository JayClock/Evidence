import { useMemo, useEffect, useState } from 'react';
import type { EditorClient } from '@evidence/model-session/view';
import type { DomainModelDocument } from '@evidence/schema';
import { Button, Checkbox, WorkbenchDialog } from '@evidence/desktop-ui-kit';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';

export function StoryDeleteDialog({
  session,
  document,
  storyId,
  analysis,
  disabled,
  onClose,
}: {
  session: EditorClient;
  document: DomainModelDocument;
  storyId: string;
  analysis: LiveDeliveryPreview;
  disabled: boolean;
  onClose: () => void;
}) {
  const [recycleDomainRefs, setDomains] = useState<string[]>([]);
  const [deleteJourneys, setJourneys] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState('');
  const input = useMemo(
    () => ({ document, storyId, recycleDomainRefs, deleteJourneys }),
    [document, storyId, recycleDomainRefs, deleteJourneys],
  );
  const [result, setResult] = useState<{
    input: typeof input;
    impact?: Awaited<ReturnType<EditorClient['deleteImpact']>>;
    error?: string;
  }>();
  useEffect(() => {
    let active = true;
    void session
      .deleteImpact(input.storyId, {
        recycleDomainRefs: input.recycleDomainRefs,
        deleteJourneys: input.deleteJourneys,
      })
      .then(
        (impact) => {
          if (active) setResult({ input, impact });
        },
        () => {
          if (active)
            setResult({ input, error: '无法核对删除影响，请刷新工作区。' });
        },
      );
    return () => {
      active = false;
    };
  }, [session, input]);
  const impact = result?.input === input ? result.impact : undefined;
  if (!impact)
    return (
      <WorkbenchDialog
        size="lg"
        title="删除故事影响分析"
        description="正在核对依赖"
        busy={false}
        onClose={onClose}
      >
        <div role="status">
          {(result?.input === input && result.error) || '正在核对删除影响…'}
        </div>
      </WorkbenchDialog>
    );
  const names = new Map(
    [
      ...document.entities,
      ...document.rules,
      ...document.stories,
      ...document.readStories,
      ...document.journeys,
      ...(document.domainStories ?? []),
    ].map((s) => [s.id, 'label' in s ? s.label : s.title]),
  );
  const removed = new Set(impact.removedIds);
  const lost = analysis.reviewRoutes.filter(
    (r) =>
      r.activatedByStories?.length &&
      r.activatedByStories.every((id) => removed.has(id)),
  );
  const label = (id: string) => names.get(id) ?? id;
  const apply = async () => {
    if (session.getDocument() !== document || disabled) return;
    try {
      await session.requestEdit({
        operator: 'delete_stories',
        input: {
          storyIds: [storyId],
          cascade: confirmed,
          recycleDomainRefs,
          deleteJourneys,
        },
      });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };
  return (
    <WorkbenchDialog
      size="lg"
      title={`删除故事影响分析 · ${label(storyId)}`}
      description="确认后将一起更新模型与草稿。已发布的接口仍需单独审查下线。"
      busy={false}
      onClose={onClose}
    >
      <div className="min-h-0 space-y-4 overflow-y-auto text-sm [overflow-wrap:anywhere]">
        {(
          [
            ['删除故事和旅程', impact.removedIds],
            ['回收实体、关系及规则', impact.autoRecycle],
            ['解除绑定，等待重绑', impact.rebind],
            ['下线接口', lost.map((r) => `${r.method} ${r.path}`)],
            ['强依赖', impact.hardBlockers],
          ] as const
        ).map(([name, ids]) =>
          ids.length > 0 ? (
            <div key={name}>
              <h4 className="mb-1 font-semibold">
                {name} · {ids.length}
              </h4>
              <p className="text-muted-foreground">
                {ids.map(label).join('、')}
              </p>
            </div>
          ) : null,
        )}
        {(impact.rebind.length > 0 || deleteJourneys) && (
          <label className="flex items-center gap-2">
            <Checkbox
              checked={deleteJourneys}
              onCheckedChange={(v) => {
                setJourneys(v === true);
                setConfirmed(false);
              }}
            />
            同时删除待重绑旅程
          </label>
        )}
        {impact.optionalRecycle.map((id) => (
          <label key={id} className="flex items-center gap-2">
            <Checkbox
              checked={recycleDomainRefs.includes(id)}
              onCheckedChange={(v) => {
                setDomains(
                  v
                    ? [...recycleDomainRefs, id]
                    : recycleDomainRefs.filter((ref) => ref !== id),
                );
                setConfirmed(false);
              }}
            />
            一并回收独立支撑域「{label(id)}」及其生命周期故事
          </label>
        ))}
        {!!impact.hardBlockers.length && !impact.validationError && (
          <label className="flex items-center gap-2">
            <Checkbox
              checked={confirmed}
              onCheckedChange={(v) => setConfirmed(v === true)}
            />
            我已核对强依赖，同意连带删除并清理引用
          </label>
        )}
        {(error || impact.validationError) && (
          <p role="alert" className="text-destructive">
            {error || impact.validationError}
          </p>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose}>
          取消
        </Button>
        <Button
          variant="destructive"
          disabled={
            disabled ||
            session.getDocument() !== document ||
            !!impact.validationError ||
            (!!impact.hardBlockers.length && !confirmed)
          }
          onClick={apply}
        >
          确认删除
        </Button>
      </div>
    </WorkbenchDialog>
  );
}
