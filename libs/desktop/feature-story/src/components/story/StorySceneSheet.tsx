import { type RenameSemanticTerm } from './SemanticTermChip';
import { PictogramTerms } from './PictogramSentenceRow';
import { originLabel, ValueProvenancePopover } from './ValueProvenancePopover';
import { ArrowRight, BookOpen, CodeXml, FileText, Route } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import {
  type DocumentCardField,
  type FlowGapSlot,
  type StoryBusinessChange,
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  cn,
} from '@evidence/desktop-ui-kit';

function ReceiptFields({
  fields,
  selectedField,
  onSelectField,
  isBreach,
  diff,
}: {
  fields: readonly DocumentCardField[];
  selectedField?: string;
  onSelectField?: (fieldName: string) => void;
  isBreach: boolean;
  diff?: StoryStepDiff;
}) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(104px,100%),1fr))] gap-1">
      {fields.map(
        ({ name, label, value, explanation, isReference, origin }) => {
          const change =
            diff && Object.hasOwn(diff.fieldDiffs, name)
              ? diff.fieldDiffs[name]
              : undefined;
          const caption = (
            <span
              className={cn(
                'whitespace-pre-wrap wrap-anywhere text-[15px] font-semibold tabular-nums text-foreground',
                origin === 'derived' && 'text-[17px] text-primary',
                origin === 'derived' && isBreach && 'text-warning',
                isReference && 'text-primary',
                change && 'bg-warning-subtle text-warning',
              )}
            >
              {change?.before !== undefined && (
                <>
                  <del className="text-muted-foreground">{change.before}</del>{' '}
                  →{' '}
                </>
              )}
              {value === '' ? '（空字符串）' : value}
            </span>
          );
          return (
            <div
              key={name}
              data-story-field={name}
              tabIndex={-1}
              aria-current={selectedField === name ? 'true' : undefined}
              className="relative min-w-0 rounded-md px-2 py-1 aria-current:bg-accent"
            >
              <dt className="flex flex-wrap items-center gap-1 wrap-anywhere text-muted-foreground">
                {label}
                {origin === 'derived' && (
                  <span className="font-serif text-primary" title="规则派生">
                    ƒₓ
                  </span>
                )}
                {explanation && origin === 'referenced' && (
                  <ValueProvenancePopover
                    label={label}
                    origin={origin}
                    explanation={explanation}
                  />
                )}
              </dt>
              <dd>
                {onSelectField ? (
                  <Button
                    size="xs"
                    variant="ghost"
                    className="h-auto max-w-full justify-start px-0 text-start whitespace-normal before:absolute before:inset-0 before:rounded-md before:content-['']"
                    aria-label={`${label} ${value === '' ? '（空字符串）' : value}`}
                    aria-pressed={selectedField === name}
                    onClick={() => onSelectField(name)}
                  >
                    {caption}
                  </Button>
                ) : (
                  caption
                )}
              </dd>
            </div>
          );
        },
      )}
    </dl>
  );
}

function BusinessChangesTable({
  changes,
}: {
  changes: readonly StoryBusinessChange[];
}) {
  const captionId = useId();
  return (
    <div
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      className="overflow-x-auto border-t border-border px-1.5 focus-visible:outline-ring"
    >
      <Table className="min-w-64">
        <caption id={captionId} className="px-2 py-2 text-start font-medium">
          业务状态变化{' '}
          <span className="font-normal text-muted-foreground">· 离线演练</span>
        </caption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">业务对象</TableHead>
            <TableHead scope="col">字段</TableHead>
            <TableHead scope="col">变化前</TableHead>
            <TableHead scope="col">变化后</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {changes.map(
            ({
              entityRef,
              entityLabel,
              instanceId,
              field,
              fieldLabel,
              beforeLabel,
              afterLabel,
              source,
            }) => (
              <TableRow key={JSON.stringify([entityRef, instanceId, field])}>
                <TableHead scope="row" className="h-auto py-1 align-top">
                  {entityLabel}
                  <span className="block font-normal text-muted-foreground">
                    {instanceId}
                  </span>
                </TableHead>
                <TableCell>
                  {fieldLabel}
                  <span className="block text-muted-foreground">
                    {source.kind === 'capability-observation'
                      ? '能力观测样本'
                      : source.event === 'on_deadline'
                        ? '演练时钟触发规则'
                        : '凭证触发规则'}
                  </span>
                </TableCell>
                <TableCell className="tabular-nums">{beforeLabel}</TableCell>
                <TableCell className="tabular-nums">{afterLabel}</TableCell>
              </TableRow>
            ),
          )}
        </TableBody>
      </Table>
    </div>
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
  actions,
  onTrace,
  onViewConcept,
  sharedModelingGaps = false,
  systemFieldsExpanded,
  onSystemFieldsExpandedChange,
  onGapSlot,
  exampleGapRange,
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
  actions?: ReactNode;
  onTrace?: () => void;
  onViewConcept?: () => void;
  sharedModelingGaps?: boolean;
  onRename?: RenameSemanticTerm;
  editActivity?: boolean;
  systemFieldsExpanded?: boolean;
  onSystemFieldsExpandedChange?: (open: boolean) => void;
  onGapSlot?: (slot: FlowGapSlot) => void;
  exampleGapRange?: { fromStep: number; toStep: number };
}) => {
  const { activity, documentCard, timing, narrative } = scene;
  const {
    isBreach,
    submittedFields,
    systemFields,
    submittedBy,
    businessChanges,
  } = documentCard;
  const fields = [...submittedFields, ...systemFields];
  const activeField = fields.find(({ name }) => name === selectedField);
  const keyRule = fields.find(
    ({ origin, explanation }) => origin === 'derived' && explanation,
  );
  const prose =
    onSelectField && narrative.status === 'baseline'
      ? narrative.prose.replace(`${timing.displayDate}，`, '')
      : narrative.prose;
  const fieldsAtStoryTime = timing.rawIso
    ? fields.filter(({ rawValue }) => rawValue === timing.rawIso)
    : [];
  const [matchingTime] = fieldsAtStoryTime;
  const timingField =
    fieldsAtStoryTime.length === 1 &&
    matchingTime &&
    !(diff && Object.hasOwn(diff.fieldDiffs, matchingTime.name))
      ? matchingTime
      : undefined;
  const timeFieldName = timingField?.name ?? 'asOf';
  const timeSelected =
    selectedField === timeFieldName || selectedField === 'asOf';
  const timeText = [timing.displayDate, timing.relativeTime]
    .filter(Boolean)
    .join(' · ');
  const submitted = submittedFields.filter((field) => field !== timingField);
  const derived = compact
    ? systemFields.filter(
        (field) => field !== timingField && field.origin === 'derived',
      )
    : [];
  const otherSystemFields = systemFields.filter(
    (field) => field !== timingField && !derived.includes(field),
  );
  const primaryFields = [
    ...submitted.filter(({ rawValue }) => typeof rawValue === 'string'),
    ...submitted.filter(({ rawValue }) => typeof rawValue !== 'string'),
    ...derived,
  ];
  const slots = scene.gapSlots ?? [];
  const acceptance =
    !compact && engineering && scene.acceptanceStatus
      ? ACCEPTANCE_STATUS_LABELS[scene.acceptanceStatus]
      : undefined;
  const modelingSlots = engineering
    ? slots.filter(({ category }) => category === 'modeling')
    : [];
  const exampleSlots = slots.filter(({ category }) => category === 'example');
  const canProposeExample =
    exampleGapRange &&
    scene.stepIndex >= exampleGapRange.fromStep &&
    scene.stepIndex <= exampleGapRange.toStep;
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
        'flex flex-col gap-4 p-3 text-[13px] shadow-story-card',
        compact && !added && !diff && 'gap-3.5 border-0 p-0 shadow-none',
        added
          ? 'border-s-4 border-s-success'
          : diff && 'border-s-4 border-s-warning',
      )}
    >
      {(!compact ||
        scene.prerequisiteAlias ||
        added ||
        diff?.narrationChanged ||
        (acceptance && scene.acceptanceStatus !== 'compiled')) && (
        <header className="flex flex-wrap items-center gap-1">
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
          {added && <Badge variant="outline">本轮新增</Badge>}
          {diff?.narrationChanged && (
            <Badge variant="outline">旁白已修改</Badge>
          )}
          {acceptance && scene.acceptanceStatus !== 'compiled' && (
            <Badge variant={acceptance.variant}>{acceptance.label}</Badge>
          )}
        </header>
      )}
      <article aria-label="本幕叙事" className="flex flex-col gap-2">
        {prose.split(/\r?\n\s*\r?\n/u).map((paragraph, i) => (
          <p
            key={i}
            className="whitespace-pre-wrap wrap-anywhere text-pretty leading-[1.7] tracking-[-0.015em] text-secondary-foreground"
          >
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
          <header className="flex min-h-[43px] flex-wrap items-center gap-x-2 gap-y-1 border-b border-dashed border-border px-3.5 py-1.5 text-xs">
            <h4
              className="flex min-w-0 items-center gap-2 wrap-anywhere font-semibold"
              title={[documentCard.title, documentCard.referenceCode]
                .filter(Boolean)
                .join(' · ')}
            >
              <FileText
                aria-hidden="true"
                className="size-3.5 shrink-0 text-primary"
              />
              <span>
                {compact ? (
                  <>
                    <span aria-hidden="true">凭证示例</span>
                    <span className="sr-only">《{documentCard.title}》</span>
                  </>
                ) : (
                  `《${documentCard.title}》`
                )}
                {documentCard.referenceCode && (
                  <span
                    className={cn(
                      'font-normal text-muted-foreground tabular-nums',
                      compact && 'sr-only',
                    )}
                  >
                    {' '}
                    · {documentCard.referenceCode}
                  </span>
                )}
                {activity.workObject.playedRoles.length > 0 && (
                  <span className="wrap-anywhere text-muted-foreground">
                    （扮演
                    {activity.workObject.playedRoles
                      .map(({ roleLabel }) => `《${roleLabel}》`)
                      .join('、')}
                    ）
                  </span>
                )}
              </span>
            </h4>
            {!compact ||
            isBreach ||
            modelingSlots.length > 0 ||
            exampleSlots.length > 0 ? (
              <Badge
                variant={
                  isBreach || modelingSlots.length
                    ? 'warning'
                    : exampleSlots.length
                      ? 'outline'
                      : 'success'
                }
              >
                {!engineering &&
                slots.some(({ category }) => category === 'modeling')
                  ? timing.rawIso
                    ? '模拟演练'
                    : '待补示例单据'
                  : documentCard.statusLabel}
              </Badge>
            ) : (
              <span className="sr-only">{documentCard.statusLabel}</span>
            )}
            {onViewConcept && (
              <Button
                type="button"
                size="xs"
                variant="ghost"
                title="查词典"
                aria-label={`查词典 · 凭证示例 · ${documentCard.title}`}
                onClick={onViewConcept}
              >
                <BookOpen aria-hidden="true" data-icon="inline-start" />
                查词典
              </Button>
            )}
            {timing.rawIso && (
              <div
                data-story-field={timeFieldName}
                data-story-field-alias={timingField ? 'asOf' : undefined}
                tabIndex={-1}
                aria-current={timeSelected || undefined}
                className="ms-auto text-muted-foreground tabular-nums"
              >
                {onSelectField ? (
                  <Button
                    size="xs"
                    variant="ghost"
                    className="h-auto px-1 whitespace-normal"
                    title={timingField?.label}
                    aria-label={
                      timingField
                        ? `${timingField.label} ${timeText}`
                        : undefined
                    }
                    aria-pressed={timeSelected}
                    onClick={() => onSelectField(timeFieldName)}
                  >
                    <time dateTime={timing.rawIso}>{timeText}</time>
                  </Button>
                ) : (
                  <time dateTime={timing.rawIso}>{timeText}</time>
                )}
              </div>
            )}
          </header>
          {primaryFields.length > 0 && (
            <div className="grid min-h-[104px] content-center px-1.5 py-3">
              <h5 className="sr-only">
                本次提交内容{submittedBy && `（${submittedBy}）`}
              </h5>
              <ReceiptFields
                fields={primaryFields}
                selectedField={selectedField}
                onSelectField={onSelectField}
                isBreach={isBreach}
                diff={diff}
              />
            </div>
          )}
          {otherSystemFields.length > 0 && (
            <Collapsible
              open={systemFieldsExpanded}
              defaultOpen={!compact || !!diff}
              onOpenChange={onSystemFieldsExpandedChange}
              className="border-t border-dashed border-border px-3.5 py-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <h5 className="font-medium text-muted-foreground">
                  系统自动核定 / 带出（{otherSystemFields.length} 项）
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
                  fields={otherSystemFields}
                  selectedField={selectedField}
                  onSelectField={onSelectField}
                  isBreach={isBreach}
                  diff={diff}
                />
              </CollapsibleContent>
            </Collapsible>
          )}
          {!fields.length && (
            <p className="px-3.5 py-2 text-muted-foreground">
              {scene.acceptanceStatus === 'compiled' &&
              activity.workObject.entityKind === 'contract'
                ? '本步仅确认签署，无额外填报明细。'
                : '尚无示例填报明细。'}
            </p>
          )}
          {businessChanges?.length ? (
            <BusinessChangesTable changes={businessChanges} />
          ) : null}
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
                  {!canProposeExample && (
                    <p className="text-muted-foreground">
                      该步骤尚不在可补全示例的范围内。
                    </p>
                  )}
                  {exampleSlots.map((slot) => (
                    <Button
                      key={slot.slotId}
                      type="button"
                      variant="ghost"
                      className="h-auto justify-start text-start whitespace-normal"
                      disabled={!onGapSlot || !canProposeExample}
                      onClick={() => onGapSlot?.(slot)}
                    >
                      {slot.label} · 拟定示例
                    </Button>
                  ))}
                </div>
              )}
            </div>
          )}
          {onSelectField && (
            <div className="flex min-h-[39px] items-start gap-2 border-t border-border bg-surface px-3.5 py-2.5 text-xs text-secondary-foreground">
              {keyRule && (
                <span aria-hidden="true" className="font-serif text-primary">
                  ƒₓ
                </span>
              )}
              <p aria-live="polite" className="min-w-0 flex-1 wrap-anywhere">
                {activeField
                  ? `${activeField.label} · 来源：${activeField.explanation ?? originLabel[activeField.origin]}${activeField.unit ? ` · 单位：${activeField.unit}` : ''}`
                  : selectedField === 'asOf'
                    ? '演练时点 · 来源：本步样例记录，按记录时区展示'
                    : (documentCard.calculation ??
                      keyRule?.explanation ??
                      '凭证按本步样例与前置单据展示。')}
              </p>
              {activeField && (
                <ValueProvenancePopover
                  label={activeField.label}
                  origin={activeField.origin}
                  explanation={activeField.explanation}
                />
              )}
            </div>
          )}
        </article>
      </Card>
      {onSelectField && (
        <div className="flex min-h-control-xs flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <p className="flex min-w-0 items-center gap-2 wrap-anywhere">
            <Route aria-hidden="true" className="size-3.5 shrink-0" />
            {scene.expectation
              ? `下一步：${scene.expectation.assignedToRoleLabel}办理《${scene.expectation.expectedWorkObject}》`
              : '故事已结束'}
          </p>
          {onTrace && (
            <Button
              size="xs"
              variant="ghost"
              className="ms-auto px-0 text-primary"
              onClick={onTrace}
            >
              <CodeXml aria-hidden="true" className="size-3.5" />
              {selectedField ? '追溯字段' : '查看契约'}
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Button>
          )}
        </div>
      )}
      {actions}
    </Card>
  );
};
