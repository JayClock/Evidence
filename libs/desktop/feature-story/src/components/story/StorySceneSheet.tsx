import { type RenameSemanticTerm } from './SemanticTermChip';
import { PictogramTerms } from './PictogramSentenceRow';
import { originLabel, ValueProvenancePopover } from './ValueProvenancePopover';
import { useRef, type ReactNode } from 'react';
import {
  type DocumentCardField,
  type FlowGapSlot,
  type StoryScene,
  type StoryStepDiff,
} from '@evidence/model-core';
import {
  ACCEPTANCE_STATUS_LABELS,
  Badge,
  Button,
  Card,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  cn,
} from '@evidence/desktop-ui-kit';

function ReceiptFields({
  fields,
  selectedField,
  onSelectField,
  isBreach,
  diff,
  onComment,
  onDispute,
  onQuestion,
}: {
  fields: readonly DocumentCardField[];
  selectedField?: string;
  onSelectField?: (fieldName: string) => void;
  isBreach: boolean;
  diff?: StoryStepDiff;
  onComment?: (fieldName: string, immediate?: boolean) => void;
  onDispute?: (fieldName: string) => void;
  onQuestion?: (fieldName: string) => void;
}) {
  const handoffFocus = useRef<() => void>(undefined);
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
        }) => {
          const change =
            diff && Object.hasOwn(diff.fieldDiffs, name)
              ? diff.fieldDiffs[name]
              : undefined;
          const caption = (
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
                change && 'bg-warning-subtle text-warning',
              )}
            >
              {change?.before && (
                <>
                  <del className="text-muted-foreground">{change.before}</del>{' '}
                  →{' '}
                </>
              )}
              {value === '' ? '（空字符串）' : value}
              {onSelectField && origin === 'derived' && (
                <span className="ms-1 text-xs text-muted-foreground">派生</span>
              )}
            </span>
          );
          return (
            <div
              key={name}
              data-story-field={name}
              tabIndex={-1}
              aria-current={selectedField === name ? 'true' : undefined}
              className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-x-2 rounded-sm aria-current:bg-accent"
            >
              <dt className="wrap-anywhere text-muted-foreground">{label}</dt>
              <dd className="flex min-w-0 flex-col items-end gap-0.5 text-right">
                {onSelectField && (
                  <Button
                    size="xs"
                    variant="ghost"
                    className="h-auto max-w-full whitespace-normal px-1"
                    aria-pressed={selectedField === name}
                    onClick={() => onSelectField(name)}
                  >
                    {caption}
                  </Button>
                )}
                <span className="flex items-center gap-1">
                  {onComment || onDispute || onQuestion ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          className="h-auto max-w-full whitespace-normal px-1"
                          aria-label={`审阅字段 ${label}`}
                        >
                          {onSelectField ? '审阅' : caption}
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent
                        onCloseAutoFocus={(event) => {
                          const action = handoffFocus.current;
                          handoffFocus.current = undefined;
                          if (action) {
                            event.preventDefault();
                            action();
                          }
                        }}
                      >
                        {onComment && (
                          <>
                            <DropdownMenuItem onSelect={() => onComment(name)}>
                              提修改意见
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => onComment(name, true)}
                            >
                              直接让 AI 修改此字段
                            </DropdownMenuItem>
                          </>
                        )}
                        {onQuestion && (
                          <DropdownMenuItem
                            onSelect={() => {
                              handoffFocus.current = () => onQuestion(name);
                            }}
                          >
                            询问此字段
                          </DropdownMenuItem>
                        )}
                        {onDispute && (
                          <DropdownMenuItem
                            onSelect={() => {
                              handoffFocus.current = () => onDispute(name);
                            }}
                          >
                            发起争议质询
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <ValueProvenancePopover
                      label={label}
                      origin={origin}
                      explanation={explanation}
                    >
                      {onSelectField ? undefined : caption}
                    </ValueProvenancePopover>
                  )}
                  {explanation && (onComment || onDispute || onQuestion) && (
                    <ValueProvenancePopover
                      label={label}
                      origin={origin}
                      explanation={explanation}
                    />
                  )}
                </span>
              </dd>
            </div>
          );
        },
      )}
    </dl>
  );
}

export const StorySceneSheet = ({
  scene,
  compact = false,
  selectedField,
  onSelectField,
  engineering = true,
  added,
  diff,
  onComment,
  actions,
  onTrace,
  sharedModelingGaps = false,
  systemFieldsExpanded,
  onSystemFieldsExpandedChange,
  onGapSlot,
  onDispute,
  onQuestion,
  onRename,
  editActivity,
}: {
  scene: StoryScene;
  compact?: boolean;
  selectedField?: string;
  onSelectField?: (fieldName: string) => void;
  engineering?: boolean;
  added?: boolean;
  diff?: StoryStepDiff;
  onComment?: (
    scene: StoryScene,
    fieldName?: string,
    immediate?: boolean,
  ) => void;
  actions?: ReactNode;
  onTrace?: () => void;
  sharedModelingGaps?: boolean;
  onDispute?: (fieldName: string) => void;
  onQuestion?: (fieldName: string) => void;
  onRename?: RenameSemanticTerm;
  editActivity?: boolean;
  systemFieldsExpanded?: boolean;
  onSystemFieldsExpandedChange?: (open: boolean) => void;
  onGapSlot?: (slot: FlowGapSlot) => void;
}) => {
  const { activity, documentCard, timing, narrative } = scene;
  const timingHandoff = useRef<() => void>(undefined);
  const { isBreach, submittedFields, systemFields, submittedBy } = documentCard;
  const fields = [...submittedFields, ...systemFields];
  const activeField = fields.find(({ name }) => name === selectedField);
  const keyRule = fields.find(
    ({ origin, explanation }) => origin === 'derived' && explanation,
  );
  const prose =
    onSelectField && narrative.status === 'baseline'
      ? narrative.prose.replace(`${timing.displayDate}，`, '')
      : narrative.prose;
  const showTiming =
    !onSelectField ||
    ![...submittedFields, ...(systemFieldsExpanded ? systemFields : [])].some(
      ({ value }) => value === timing.displayDate,
    );
  const timeText = [timing.displayDate, timing.relativeTime]
    .filter(Boolean)
    .join(' · ');
  const hasSystemFields = systemFields.length > 0;
  const slots = scene.gapSlots ?? [];
  const acceptance =
    engineering && scene.acceptanceStatus
      ? ACCEPTANCE_STATUS_LABELS[scene.acceptanceStatus]
      : undefined;
  const modelingSlots = engineering
    ? slots.filter(({ category }) => category === 'modeling')
    : [];
  const exampleSlots = slots.filter(({ category }) => category === 'example');
  const reviewField =
    onComment &&
    ((field: string, immediate?: boolean) =>
      onComment(scene, field, immediate));
  const deletedFields =
    diff &&
    Object.entries(diff.fieldDiffs).filter(
      ([name, { after }]) =>
        after === '' &&
        ![...submittedFields, ...systemFields].some(
          (field) => field.name === name,
        ),
    );
  return (
    <Card
      className={cn(
        'flex flex-col gap-3 p-3 shadow-story-card',
        compact && !added && !diff && 'border-0 p-0 shadow-none',
        added
          ? 'border-s-4 border-s-success'
          : diff && 'border-s-4 border-s-warning',
      )}
    >
      <header className="flex flex-col gap-1">
        {!compact && (
          <h3 className="text-sm font-semibold">
            <PictogramTerms
              scene={scene}
              onRename={onRename}
              editActivity={editActivity}
              showParties
            />
          </h3>
        )}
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
        {((showTiming && (timing.rawIso || !onSelectField)) ||
          onDispute ||
          onQuestion) && (
          <div
            className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground"
            data-story-field="asOf"
            tabIndex={-1}
          >
            {showTiming && onSelectField && timing.rawIso ? (
              <Button
                size="xs"
                variant="ghost"
                aria-pressed={selectedField === 'asOf'}
                onClick={() => onSelectField('asOf')}
              >
                <time dateTime={timing.rawIso}>{timeText}</time>
              </Button>
            ) : (
              showTiming &&
              !onDispute &&
              !onQuestion && <time dateTime={timing.rawIso}>{timeText}</time>
            )}
            {(onDispute || onQuestion) && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="xs"
                    variant="ghost"
                    aria-label="审阅字段 演练时点"
                  >
                    {onSelectField ? '审阅' : timeText}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  onCloseAutoFocus={(event) => {
                    const action = timingHandoff.current;
                    timingHandoff.current = undefined;
                    if (action) {
                      event.preventDefault();
                      action();
                    }
                  }}
                >
                  {onQuestion && (
                    <DropdownMenuItem
                      onSelect={() => {
                        timingHandoff.current = () => onQuestion('asOf');
                      }}
                    >
                      询问此字段
                    </DropdownMenuItem>
                  )}
                  {onDispute && (
                    <DropdownMenuItem
                      onSelect={() => {
                        timingHandoff.current = () => onDispute('asOf');
                      }}
                    >
                      发起争议质询
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )}
        {added && <Badge variant="outline">本轮新增</Badge>}
        {diff?.narrationChanged && <Badge variant="outline">旁白已修改</Badge>}
        {acceptance && (
          <Badge variant={acceptance.variant}>{acceptance.label}</Badge>
        )}
      </header>
      <article aria-label="本幕叙事" className="flex flex-col gap-2">
        {prose.split(/\r?\n\s*\r?\n/u).map((paragraph, i) => (
          <p key={i} className="whitespace-pre-wrap break-words leading-6">
            {paragraph}
          </p>
        ))}
      </article>
      <Card
        asChild
        className={cn(
          'overflow-hidden bg-background',
          isBreach && 'border-warning-border',
        )}
      >
        <article aria-label="业务单据">
          <header className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 border-b border-border bg-surface px-3 py-2">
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
              {!engineering &&
              slots.some(({ category }) => category === 'modeling')
                ? timing.rawIso
                  ? '模拟演练'
                  : '待补示例单据'
                : documentCard.statusLabel}
            </Badge>
          </header>
          {submittedFields.length > 0 && (
            <div className="grid gap-2 px-3 py-2">
              {hasSystemFields && (
                <h5 className="font-semibold">
                  本次提交内容{submittedBy && `（${submittedBy}）`}
                </h5>
              )}
              <ReceiptFields
                fields={submittedFields}
                selectedField={selectedField}
                onSelectField={onSelectField}
                isBreach={isBreach}
                diff={diff}
                onComment={reviewField}
                onDispute={onDispute}
                onQuestion={onQuestion}
              />
            </div>
          )}
          {hasSystemFields && (
            <Collapsible
              open={systemFieldsExpanded}
              defaultOpen={!compact || !!diff}
              onOpenChange={onSystemFieldsExpandedChange}
              className="border-t border-dashed border-border bg-surface px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <h5 className="font-medium text-muted-foreground">
                  系统自动核定 / 带出（{systemFields.length} 项）
                </h5>
                <CollapsibleTrigger asChild>
                  <Button size="xs" variant="ghost">
                    {systemFieldsExpanded === undefined
                      ? '核对'
                      : systemFieldsExpanded
                        ? '收起'
                        : '展开核对'}
                  </Button>
                </CollapsibleTrigger>
              </div>
              <CollapsibleContent className="pt-1.5">
                <ReceiptFields
                  fields={systemFields}
                  selectedField={selectedField}
                  onSelectField={onSelectField}
                  isBreach={isBreach}
                  diff={diff}
                  onComment={reviewField}
                  onDispute={onDispute}
                  onQuestion={onQuestion}
                />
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
          {!!deletedFields?.length && (
            <ul
              aria-label="已删除的字段"
              className="px-3 py-2 text-destructive"
            >
              {deletedFields.map(([name, change]) => (
                <li key={name}>
                  <del>
                    {name} · {change.before}
                  </del>
                </li>
              ))}
            </ul>
          )}
          {((!sharedModelingGaps && modelingSlots.length > 0) ||
            exampleSlots.length > 0) && (
            <div className="flex flex-col gap-2 p-3">
              {!sharedModelingGaps && modelingSlots.length > 0 && (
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
                  className="flex flex-col gap-2"
                >
                  {exampleSlots.map((slot) => (
                    <Button
                      key={slot.slotId}
                      type="button"
                      variant="ghost"
                      className="h-auto justify-start text-start whitespace-normal"
                      disabled={!onGapSlot}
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
      {onSelectField && (
        <footer className="grid gap-2">
          <p
            aria-live="polite"
            className="h-10 overflow-auto wrap-anywhere text-xs leading-5 text-muted-foreground"
          >
            {activeField
              ? `${activeField.label} · 来源：${activeField.explanation ?? originLabel[activeField.origin]}${activeField.unit ? ` · 单位：${activeField.unit}` : ''}`
              : selectedField === 'asOf'
                ? '演练时点 · 来源：本步样例记录，按记录时区展示'
                : (keyRule?.explanation ?? '凭证按本步样例与前置单据展示。')}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <p className="min-w-0 wrap-anywhere">
              {scene.expectation
                ? `下一步 · ${scene.expectation.assignedToRoleLabel}办理《${scene.expectation.expectedWorkObject}》`
                : '故事已结束'}
            </p>
            {onTrace && (
              <Button
                size="xs"
                variant="outline"
                className="min-w-20"
                onClick={onTrace}
              >
                {selectedField ? '追溯字段' : '查看契约'}
              </Button>
            )}
          </div>
        </footer>
      )}
      {actions}
    </Card>
  );
};
