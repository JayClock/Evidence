import { useId } from 'react';
import {
  storyRoleLabel,
  type DocumentCardField,
  type FlowGapSlot,
  type StoryScene,
} from '@evidence/model-core';
import {
  Badge,
  Button,
  Card,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
} from '@evidence/desktop-ui-kit';

function ReceiptFields({
  fields,
  isBreach,
}: {
  fields: readonly DocumentCardField[];
  isBreach: boolean;
}) {
  return (
    <dl className="grid gap-1.5">
      {fields.map(
        ({
          name,
          label,
          value,
          emphasis,
          explanation,
          isReference,
          origin,
        }) => (
          <div
            key={name}
            className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-x-2"
          >
            <dt className="wrap-anywhere text-muted-foreground">{label}</dt>
            <dd className="flex min-w-0 flex-col items-end gap-0.5 text-right">
              <span
                className={cn(
                  'max-w-full whitespace-pre-wrap wrap-anywhere',
                  emphasis === 'number' && 'font-semibold tabular-nums',
                  emphasis === 'highlight' &&
                    'text-[13px] font-semibold tabular-nums',
                  emphasis === 'highlight' &&
                    origin === 'derived' &&
                    isBreach &&
                    'text-warning',
                  isReference &&
                    'rounded-md bg-accent px-1.5 py-0.5 text-primary',
                )}
              >
                {value}
              </span>
              {explanation && (
                <small className="wrap-anywhere text-[10.5px] text-muted-foreground">
                  {explanation}
                </small>
              )}
            </dd>
          </div>
        ),
      )}
    </dl>
  );
}

export const StorySceneSheet = ({
  scene,
  canRehearse,
  systemFieldsExpanded,
  onSystemFieldsExpandedChange,
  onGapSlot,
}: {
  scene: StoryScene;
  canRehearse: boolean;
  systemFieldsExpanded: boolean;
  onSystemFieldsExpandedChange: (open: boolean) => void;
  onGapSlot?: (slot: FlowGapSlot) => void;
}) => {
  const { activity, documentCard, timing, narrative } = scene;
  const { isBreach, submittedFields, systemFields, submittedBy } = documentCard;
  const hasSystemFields = systemFields.length > 0;
  const rehearsalHintId = useId();
  const slots = scene.gapSlots ?? [];
  const modelingSlots = slots.filter(({ category }) => category === 'modeling');
  const exampleSlots = slots.filter(({ category }) => category === 'example');
  return (
    <Card className="flex flex-col gap-3 p-3 shadow-inspector-card">
      <header className="flex flex-col gap-1">
        <h3 className="break-words text-sm font-semibold leading-relaxed">
          {storyRoleLabel(activity.actor)}{' '}
          <span className="font-normal text-muted-foreground">
            {activity.verb}
          </span>{' '}
          《{activity.workObject.entityLabel}》
          {activity.recipient ? (
            <>
              {' '}
              <span aria-hidden="true" className="text-muted-foreground">
                →
              </span>{' '}
              <span className="sr-only">接收方：</span>
              {storyRoleLabel(activity.recipient)}
            </>
          ) : null}
        </h3>
        {scene.prerequisiteAlias && (
          <div className="flex flex-wrap items-baseline gap-1.5">
            <Badge variant="outline">{scene.prerequisiteAlias}</Badge>
            {scene.instanceLabel && (
              <span className="text-muted-foreground">
                {scene.instanceLabel}
              </span>
            )}
          </div>
        )}
        {timing.rawIso ? (
          <time
            dateTime={timing.rawIso}
            className="text-[11px] text-muted-foreground"
          >
            {timing.displayDate}
            {timing.relativeTime ? ` · ${timing.relativeTime}` : ''}
          </time>
        ) : (
          <span className="text-muted-foreground">{timing.displayDate}</span>
        )}
        {scene.acceptanceStatus && (
          <Badge
            variant={
              scene.acceptanceStatus === 'compiled'
                ? 'success'
                : scene.acceptanceStatus === 'frontier'
                  ? 'warning'
                  : 'outline'
            }
          >
            {scene.acceptanceStatus === 'compiled'
              ? '已生成验收产物'
              : scene.acceptanceStatus === 'frontier'
                ? '推进前沿'
                : '等待前序'}
          </Badge>
        )}
      </header>
      <article aria-label="本幕叙事" className="flex flex-col gap-2">
        {narrative.prose.split(/\r?\n\s*\r?\n/u).map((paragraph, i) => (
          <p key={i} className="whitespace-pre-wrap break-words leading-6">
            {paragraph}
          </p>
        ))}
      </article>
      <Card
        asChild
        className={cn('overflow-hidden', isBreach && 'border-warning-border')}
      >
        <article aria-label="业务单据">
          <header className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 border-b border-border px-3 py-2">
            <h4 className="min-w-0 flex-[1_1_9rem] wrap-anywhere font-semibold">
              《{documentCard.title}》
              {activity.workObject.playedRoles.length > 0 && (
                <span className="font-normal text-muted-foreground">
                  （扮演
                  {activity.workObject.playedRoles
                    .map((role) => `《${role.roleLabel}》`)
                    .join('、')}
                  ）
                </span>
              )}
              {documentCard.referenceCode && (
                <span className="font-normal text-muted-foreground tabular-nums">
                  {' '}
                  · {documentCard.referenceCode}
                </span>
              )}
            </h4>
            <Badge
              variant={
                isBreach || modelingSlots.length
                  ? 'warning'
                  : exampleSlots.length
                    ? 'outline'
                    : 'success'
              }
              className="ml-auto max-w-full whitespace-normal wrap-anywhere"
            >
              {documentCard.statusLabel}
            </Badge>
          </header>
          {submittedFields.length > 0 && (
            <div className="grid gap-2 px-3 py-2">
              {hasSystemFields && (
                <h5 className="font-semibold">
                  本次提交内容{submittedBy && `（${submittedBy}）`}
                </h5>
              )}
              <ReceiptFields fields={submittedFields} isBreach={isBreach} />
            </div>
          )}
          {hasSystemFields && (
            <Collapsible
              open={systemFieldsExpanded}
              onOpenChange={onSystemFieldsExpandedChange}
              className="border-t border-dashed border-border bg-surface px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h5 className="font-medium text-muted-foreground">
                  系统自动核定 / 带出（{systemFields.length} 项）
                </h5>
                <CollapsibleTrigger asChild>
                  <Button size="xs" variant="ghost">
                    {systemFieldsExpanded ? '收起' : '展开核对'}
                  </Button>
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent className="pt-1.5">
                <ReceiptFields fields={systemFields} isBreach={isBreach} />
              </CollapsibleContent>
            </Collapsible>
          )}
          {!submittedFields.length && !hasSystemFields && (
            <p className="px-3 py-2 text-muted-foreground">
              {scene.acceptanceStatus === 'compiled' &&
              activity.workObject.entityKind === 'contract'
                ? '本步仅确认签署，无额外填报明细。'
                : '尚无示例填报明细。'}
            </p>
          )}
          {slots.length > 0 && (
            <div className="flex flex-col gap-2 p-3">
              {modelingSlots.length > 0 && (
                <div
                  role="group"
                  aria-label="模型规范缺口"
                  className="flex flex-col gap-2"
                >
                  {modelingSlots.map((slot) => (
                    <Button
                      key={slot.slotId}
                      type="button"
                      variant="outline"
                      className="h-auto justify-start border-dashed text-start whitespace-normal"
                      disabled={!onGapSlot}
                      onClick={() => onGapSlot?.(slot)}
                    >
                      {slot.label} · 澄清
                    </Button>
                  ))}
                </div>
              )}
              {exampleSlots.length > 0 && (
                <div
                  role="group"
                  aria-label="演练数据缺口"
                  aria-describedby={canRehearse ? undefined : rehearsalHintId}
                  className="flex flex-col gap-2"
                >
                  {!canRehearse && (
                    <p id={rehearsalHintId} className="text-muted-foreground">
                      模型规范闭环后可一键生成模拟样本。
                    </p>
                  )}
                  {exampleSlots.map((slot) => (
                    <Button
                      key={slot.slotId}
                      type="button"
                      variant="ghost"
                      className="h-auto justify-start text-start whitespace-normal"
                      disabled={!onGapSlot || !canRehearse}
                      onClick={() => onGapSlot?.(slot)}
                    >
                      {slot.label} · 拟定示例
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )}
        </article>
      </Card>
    </Card>
  );
};
