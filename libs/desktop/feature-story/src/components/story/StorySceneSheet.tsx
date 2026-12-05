import { useState } from 'react';
import {
  storyRoleLabel,
  type DocumentCardField,
  type StoryScene,
} from '@evidence-poc/evidence-agent/browser';
import {
  Badge,
  Button,
  Card,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
} from '@evidence-poc/desktop-ui-kit';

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
  onInspectWorkObject,
}: {
  scene: StoryScene;
  onInspectWorkObject?: () => void;
}) => {
  const { activity, documentCard, timing, narrative } = scene;
  const { isBreach, submittedFields, systemFields, submittedBy } = documentCard;
  const hasSystemFields = systemFields.length > 0;
  const [expanded, setExpanded] = useState(true);
  return (
    <Card className="flex flex-col gap-3 bg-background p-3">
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
        <time
          dateTime={timing.rawIso}
          className="text-[11px] text-muted-foreground"
        >
          {timing.displayDate}
          {timing.relativeTime ? ` · ${timing.relativeTime}` : ''}
        </time>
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
            <div className="flex min-w-0 flex-[1_1_9rem] flex-wrap items-center gap-x-2">
              <h4 className="min-w-0 wrap-anywhere font-semibold">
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
              {onInspectWorkObject && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className="bg-muted text-[10px] text-secondary-foreground"
                  aria-label={`查看《${documentCard.title}》模型定义`}
                  onClick={onInspectWorkObject}
                >
                  模型定义 <span aria-hidden="true">↗</span>
                </Button>
              )}
            </div>
            <Badge
              variant={isBreach ? 'warning' : 'success'}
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
              open={expanded}
              onOpenChange={setExpanded}
              className="border-t border-dashed border-border bg-background px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h5 className="font-medium text-muted-foreground">
                  系统自动核定 / 带出（{systemFields.length} 项）
                </h5>
                <CollapsibleTrigger asChild>
                  <Button size="xs" variant="ghost">
                    {expanded ? '收起' : '展开核对'}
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
              本步仅确认签署，无额外填报明细。
            </p>
          )}
        </article>
      </Card>
    </Card>
  );
};
