import type {
  DocumentCardField,
  StoryScene,
} from '@evidence-poc/evidence-agent/browser';
import { Card } from '@evidence-poc/desktop-ui-kit';

const AttributeGroup = ({
  heading,
  fields,
}: {
  heading: string;
  fields: readonly DocumentCardField[];
}) =>
  fields.length ? (
    <div className="flex flex-col gap-1.5">
      <h4 className="font-medium">{heading}</h4>
      <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-3 gap-y-1">
        {fields.map(({ name, label, value }) => (
          <div key={name} className="col-span-2 grid grid-cols-subgrid">
            <dt className="break-words text-muted-foreground">{label}</dt>
            <dd className="break-words whitespace-pre-wrap">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  ) : null;

export const StorySceneSheet = ({
  scene,
  keyData,
}: {
  scene: StoryScene;
  keyData: readonly DocumentCardField[];
}) => {
  const { activity, documentCard, timing, narrative } = scene;
  const requests = activity.fulfillment?.requests;
  const firstObligor = requests?.[0]?.obligor;
  const obligor = requests?.every(
    ({ obligor }) => obligor?.roleId === firstObligor?.roleId,
  )
    ? firstObligor
    : undefined;
  const recipient = activity.recipient ?? obligor;
  const recipientLabel =
    activity.workObject.entityKind === 'contract'
      ? '签约方'
      : !activity.recipient && obligor
        ? '义务方'
        : '接收方';
  const { generalAttributes, clauseRef } = documentCard;
  const sources = [...keyData, ...generalAttributes].flatMap(
    ({ name, label, sourceOrigin }) =>
      sourceOrigin ? [{ name, label, value: sourceOrigin }] : [],
  );
  const hasArchive =
    generalAttributes.length > 0 || sources.length > 0 || Boolean(clauseRef);
  return (
    <Card className="flex flex-col gap-3 bg-background p-3">
      <h3 className="break-words text-sm font-semibold">
        当前步骤剧本 · {activity.actionPhrase}
      </h3>
      <article aria-label="本幕叙事" className="flex flex-col gap-2">
        <h4 className="break-words font-medium leading-relaxed">
          经办方：{activity.actor.roleLabel} <span aria-hidden="true">→</span>{' '}
          {activity.actionPhrase} <span aria-hidden="true">→</span>{' '}
          {recipientLabel}：{recipient?.roleLabel ?? '待明确'}
        </h4>
        <time
          dateTime={timing.rawIso}
          className="text-[11px] text-muted-foreground"
        >
          业务时点：{timing.displayDate}
          {timing.relativeTime ? ` · ${timing.relativeTime}` : ''}
        </time>
        {narrative.prose.split(/\r?\n\s*\r?\n/u).map((paragraph, i) => (
          <p key={i} className="whitespace-pre-wrap break-words leading-6">
            {paragraph}
          </p>
        ))}
      </article>

      <article
        aria-label="业务单据"
        className="flex flex-col gap-3 border-t border-border pt-2"
      >
        <h3 className="break-words text-sm font-semibold">
          《{documentCard.title}》
        </h3>
        <AttributeGroup heading="核心商业要素" fields={keyData} />
        {hasArchive ? (
          <details className="border-t border-border pt-1">
            <summary className="cursor-pointer py-1 text-muted-foreground">
              单据归档与字段依据
            </summary>
            <div className="flex flex-col gap-3 pt-2">
              <AttributeGroup
                heading="业务归档要素"
                fields={generalAttributes}
              />
              <AttributeGroup heading="字段依据" fields={sources} />
              {clauseRef ? <p>条款依据：{clauseRef}</p> : null}
            </div>
          </details>
        ) : null}
        {!keyData.length && !generalAttributes.length ? (
          <p className="text-muted-foreground">该示例没有列出单据明细。</p>
        ) : null}
      </article>
    </Card>
  );
};
