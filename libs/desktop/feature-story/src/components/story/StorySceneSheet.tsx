import type { StoryScene } from '@evidence-poc/evidence-agent/browser';
import { Card } from '@evidence-poc/desktop-ui-kit';

export const StorySceneSheet = ({ scene }: { scene: StoryScene }) => {
  const { activity, documentCard, timing, narrative } = scene;
  return (
    <Card className="flex flex-col gap-3 bg-background p-3">
      <header className="flex flex-col gap-1">
        <h3 className="break-words text-sm font-semibold leading-relaxed">
          {activity.actor.roleLabel}{' '}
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
              {activity.recipient.roleLabel}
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
      <article
        aria-label="业务单据"
        className="flex flex-col gap-2 border-t border-border pt-2"
      >
        <h4 className="break-words text-sm font-semibold">
          《{documentCard.title}》
        </h4>
        {documentCard.fields.length ? (
          <dl className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-3 gap-y-1">
            {documentCard.fields.map(({ name, label, value, note }) => (
              <div key={name} className="col-span-2 grid grid-cols-subgrid">
                <dt className="break-words text-muted-foreground">{label}</dt>
                <dd className="break-words whitespace-pre-wrap">
                  {value}
                  {note ? (
                    <span className="text-muted-foreground">（{note}）</span>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="text-muted-foreground">该示例没有列出单据明细。</p>
        )}
      </article>
    </Card>
  );
};
