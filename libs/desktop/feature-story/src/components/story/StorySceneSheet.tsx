import {
  describeStoryExpectation,
  type DocumentCardField,
  type StoryScene,
} from '@evidence-poc/evidence-agent/browser';
import { Button, Card, cn } from '@evidence-poc/desktop-ui-kit';
import type { SceneChecklist } from '../../state/sceneChecklist';

export type ClarifyStoryGap = (
  nodeId: string,
  gap: 'contract' | 'completion' | 'request',
) => void;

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
  checklist,
  ready,
  onClarifyGap,
  onExploreStep,
}: {
  scene: StoryScene;
  checklist: SceneChecklist;
  ready: boolean;
  onClarifyGap?: ClarifyStoryGap;
  onExploreStep?: () => void;
}) => {
  const { activity, documentCard, timing, expectation, narrative } = scene;
  const exploreRequest =
    activity.workObject.entityKind === 'fulfillment_request'
      ? onExploreStep
      : undefined;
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
  const { keyData, ownerContext, workObjectCategory } = checklist;
  const isRegistration = workObjectCategory === 'participant';
  const missingContract = !isRegistration && !ownerContext;
  const missingRequest = !!activity.fulfillment && !checklist.requests.length;
  const hasGaps =
    missingContract ||
    missingRequest ||
    checklist.requests.some((request) => request.isGap);
  const { generalAttributes, clauseRef } = documentCard;
  const sources = [...keyData, ...generalAttributes].flatMap(
    ({ name, label, sourceOrigin }) =>
      sourceOrigin ? [{ name, label, value: sourceOrigin }] : [],
  );
  const hasArchive =
    generalAttributes.length > 0 || sources.length > 0 || Boolean(clauseRef);
  return (
    <>
      <Card className="flex flex-col gap-3 bg-background p-3">
        <h3 className="break-words text-sm font-semibold">
          当前步骤剧本 · {activity.actionPhrase}
        </h3>
        <article
          aria-label="本幕叙事"
          aria-busy={narrative.status === 'enriching'}
          className="flex flex-col gap-2"
        >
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
      <section
        aria-label="前置检查与归属确认"
        className={cn(
          'flex flex-col gap-2 rounded-lg border p-3',
          hasGaps
            ? 'border-warning-border bg-warning-subtle'
            : 'border-success-border bg-success-subtle',
        )}
      >
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">前置检查与归属确认</h3>
          {exploreRequest ? (
            <Button
              type="button"
              size="xs"
              variant="outline"
              disabled={!ready}
              onClick={exploreRequest}
            >
              推演此步
            </Button>
          ) : null}
        </header>
        <p>
          {ownerContext
            ? `✓ ${isRegistration ? '领域' : '合同'}归属已确认 (${ownerContext})`
            : isRegistration
              ? '待确认领域归属'
              : '待补齐合同归属'}{' '}
          {missingContract && onClarifyGap ? (
            <Button
              size="xs"
              variant="ghost"
              disabled={!ready}
              onClick={() =>
                onClarifyGap(activity.workObject.entityId, 'contract')
              }
            >
              补齐合同归属
            </Button>
          ) : null}
        </p>
        {checklist.requests.map((request) => (
          <div
            key={request.stepIndex}
            className="flex flex-col gap-1 border-s-2 border-border ps-3"
          >
            <h4 className="font-medium">
              ✓{' '}
              {activity.fulfillment?.phase === 'request'
                ? '本步履约请求'
                : '前置履约请求已关联'}{' '}
              ({request.label})
              {request.isGap ? (
                <small className="ms-2 text-muted-foreground">待补齐</small>
              ) : null}
            </h4>
            <p className="flex flex-wrap gap-x-3">
              <span>权利方：{request.rightHolder ?? '待明确'}</span>
              <span>义务方：{request.obligor ?? '待明确'}</span>
            </p>
            <p>约定交付：{request.action ?? '待明确'}</p>
            <p>标的物：{request.subjectMatters.join('、') || '待明确'}</p>
            <p>
              完成规则：{request.completionRules.join('、') || '待明确'}{' '}
              {!request.completionRules.length && onClarifyGap ? (
                <Button
                  size="xs"
                  variant="ghost"
                  disabled={!ready}
                  onClick={() => onClarifyGap(request.id, 'completion')}
                >
                  补齐完成规则
                </Button>
              ) : null}
            </p>
          </div>
        ))}
        {missingRequest ? (
          <p>
            本步骤未能定位对应的履约请求。{' '}
            {onClarifyGap ? (
              <Button
                size="xs"
                variant="ghost"
                disabled={!ready}
                onClick={() =>
                  onClarifyGap(activity.workObject.entityId, 'request')
                }
              >
                澄清关联请求
              </Button>
            ) : null}
          </p>
        ) : null}
        {expectation ? <p>{describeStoryExpectation(expectation)}</p> : null}
      </section>
    </>
  );
};
