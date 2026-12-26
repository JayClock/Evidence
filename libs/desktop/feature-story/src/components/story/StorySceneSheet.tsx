import { type RenameSemanticTerm } from './SemanticTermChip';
import { PictogramTerms } from './PictogramSentenceRow';
import { businessStoryRoleLabel } from '../../model/storyPresentation';
import {
  StoryAmountTrace,
  type ObserveStoryTraceHop,
} from './StoryAmountTrace';
import {
  originLabel,
  ReceiptCalculation,
  ReceiptSourceLabel,
  ValueProvenancePopover,
} from './ValueProvenancePopover';
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  CodeXml,
  FileText,
  Route,
  Waypoints,
} from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';
import {
  stableTopologicalOrder,
  storyRoleLabel,
  summarizeStoryReceiptFields,
  type DocumentCardField,
  type FlowGapSlot,
  type StoryBusinessChange,
  type StoryFieldHop,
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

type AmountTraceControls = {
  id: string;
  field?: string;
  toggle: (field: string, trigger: HTMLButtonElement) => void;
};

function ReceiptFields({
  fields,
  selectedField,
  onSelectField,
  isBreach,
  diff,
  featured = false,
  engineering = false,
  amountTrace,
}: {
  fields: readonly DocumentCardField[];
  selectedField?: string;
  onSelectField?: (fieldName: string) => void;
  isBreach: boolean;
  diff?: StoryStepDiff;
  featured?: boolean;
  engineering?: boolean;
  amountTrace?: AmountTraceControls;
}) {
  return (
    <dl
      className={cn(
        !featured &&
          'grid grid-cols-[repeat(auto-fit,minmax(min(124px,100%),1fr))] gap-2',
      )}
    >
      {fields.map((field) => {
        const { name, label, value, isReference, origin } = field;
        const change =
          diff && Object.hasOwn(diff.fieldDiffs, name)
            ? diff.fieldDiffs[name]
            : undefined;
        const caption = (
          <span
            className={cn(
              'whitespace-pre-wrap wrap-anywhere text-sm font-semibold tabular-nums text-foreground',
              selectedField === name && 'text-primary',
              featured && 'text-3xl tracking-tight text-primary',
              featured && isBreach && 'text-warning',
              isReference && 'text-primary',
              change && 'bg-warning-subtle text-warning',
            )}
          >
            {change?.before !== undefined && (engineering || !isReference) && (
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
            className="min-w-0 rounded-md px-2 py-1 aria-current:bg-accent"
          >
            <dt className="flex flex-wrap items-center gap-x-1 wrap-anywhere font-medium text-muted-foreground">
              {label}
              <ValueProvenancePopover
                field={field}
                onOpen={() => {
                  if (selectedField !== name) onSelectField?.(name);
                }}
              />
            </dt>
            <dd
              className={
                field.isMoney && amountTrace
                  ? 'flex flex-wrap items-center gap-x-2 gap-y-1'
                  : undefined
              }
            >
              {onSelectField ? (
                <Button
                  size="xs"
                  variant="ghost"
                  className="h-auto max-w-full justify-start px-0 text-start whitespace-normal"
                  aria-label={`${label} ${value === '' ? '（空字符串）' : value}`}
                  aria-pressed={selectedField === name}
                  onClick={() => onSelectField(name)}
                >
                  {caption}
                </Button>
              ) : (
                caption
              )}
              {field.isMoney && amountTrace && (
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  className="border-primary/40 bg-background font-semibold text-primary aria-expanded:bg-accent"
                  aria-label={`追溯依据 · ${label}`}
                  aria-expanded={amountTrace.field === name}
                  aria-controls={
                    amountTrace.field === name ? amountTrace.id : undefined
                  }
                  onClick={(event) =>
                    amountTrace.toggle(name, event.currentTarget)
                  }
                >
                  <Waypoints aria-hidden="true" data-icon="inline-start" />
                  追溯依据
                </Button>
              )}
            </dd>
            {featured && (
              <dd className="pt-1 text-xs text-muted-foreground">
                {originLabel[origin]}
              </dd>
            )}
          </div>
        );
      })}
    </dl>
  );
}

export function BusinessChangesTable({
  changes,
  engineering,
}: {
  changes: readonly StoryBusinessChange[];
  engineering: boolean;
}) {
  const captionId = useId();
  const instances = new Map<string, Map<string, number>>();
  if (!engineering) {
    for (const { entityRef, instanceId } of changes) {
      let ordinals = instances.get(entityRef);
      if (!ordinals) {
        ordinals = new Map();
        instances.set(entityRef, ordinals);
      }
      if (!ordinals.has(instanceId))
        ordinals.set(instanceId, ordinals.size + 1);
    }
  }
  return (
    <div
      role="region"
      aria-labelledby={captionId}
      tabIndex={0}
      className="shrink-0 overflow-x-auto border-t border-border px-1.5 focus-visible:outline-ring"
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
                  {engineering ? (
                    <span className="block font-normal text-muted-foreground">
                      {instanceId}
                    </span>
                  ) : (instances.get(entityRef)?.size ?? 0) > 1 ? (
                    <span className="block font-normal text-muted-foreground">
                      第 {instances.get(entityRef)?.get(instanceId)} 个实例
                    </span>
                  ) : null}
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
  engineering = false,
  added,
  diff,
  actions,
  onTrace,
  onSelectTraceField,
  onTraceHop,
  traceSourceAction,
  onTraceQuestion,
  onTraceReview,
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
  onSelectTraceField?: (field: string) => void;
  onTraceHop?: ObserveStoryTraceHop;
  traceSourceAction?: (hop: StoryFieldHop) => (() => boolean) | undefined;
  onTraceQuestion?: (field: string, hop?: StoryFieldHop) => void;
  onTraceReview?: () => void;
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
  const fields = [...submittedFields, ...systemFields].filter(
    ({ internalIdentifier }) => engineering || !internalIdentifier,
  );
  const activeField = fields.find(({ name }) => name === selectedField);
  const amountTraceId = useId();
  const [tracedField, setTracedField] = useState<string>();
  const traceTrigger = useRef<HTMLButtonElement>(null);
  const traceField =
    onSelectTraceField &&
    !engineering &&
    selectedField === tracedField &&
    activeField?.isMoney
      ? activeField
      : undefined;
  if (tracedField !== undefined && !traceField) setTracedField(undefined);
  const closeAmountTrace = () => {
    traceTrigger.current?.focus();
    setTracedField(undefined);
  };
  const amountTrace: AmountTraceControls | undefined =
    onSelectTraceField && !engineering
      ? {
          id: amountTraceId,
          field: traceField?.name,
          toggle: (name, trigger) => {
            if (tracedField === name) {
              closeAmountTrace();
              return;
            }
            traceTrigger.current = trigger;
            onSelectTraceField(name);
            setTracedField(name);
          },
        }
      : undefined;
  const { actor, recipient } = activity;
  const hasNamedActor = !engineering && !!actor.instanceName;
  const roleLabel = engineering ? storyRoleLabel : businessStoryRoleLabel;
  const actorLabel =
    !hasNamedActor && actor.roleLabel === actor.roleId
      ? '经办方待明确'
      : roleLabel(actor);
  const recipientLabel =
    recipient &&
    recipient.roleId !== actor.roleId &&
    (recipient.roleLabel !== recipient.roleId ||
      (!engineering && recipient.instanceName))
      ? roleLabel(recipient)
      : undefined;
  const { primary: rankedPrimary } = summarizeStoryReceiptFields(documentCard);
  const derived = fields.filter(
    (
      field,
    ): field is DocumentCardField &
      Required<Pick<DocumentCardField, 'derivation'>> =>
      field.derivation !== undefined,
  );
  const byName = new Map(derived.map((field) => [field.name, field]));
  const successors = new Map(
    derived.map((field) => [field, new Set<typeof field>()]),
  );
  for (const field of derived) {
    for (const name of field.derivation.dependsOn) {
      const dependency = byName.get(name);
      if (dependency) successors.get(dependency)?.add(field);
    }
  }
  const calculations = stableTopologicalOrder(
    successors,
    (a, b) => a.derivation.order - b.derivation.order,
  );
  const referenceCode = engineering
    ? documentCard.referenceCode
    : documentCard.businessReferenceCode;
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
  const highlighted = rankedPrimary === timingField ? undefined : rankedPrimary;
  const primary =
    engineering || highlighted?.isMoney
      ? highlighted
      : (fields.find((field) => field !== timingField && field.isMoney) ??
        highlighted);
  const summaryFields: DocumentCardField[] = primary
    ? calculations.filter(
        (field) => field !== primary && field !== timingField && field.isMoney,
      )
    : [];
  const primaryFields: DocumentCardField[] = [];
  const otherSystemFields: DocumentCardField[] = [];
  for (const field of fields) {
    if (
      field === primary ||
      field === timingField ||
      summaryFields.includes(field)
    )
      continue;
    if (!engineering && (field.emphasis === 'highlight' || field.isMoney))
      summaryFields.push(field);
    else if (field.origin === 'submitted') primaryFields.push(field);
    else otherSystemFields.push(field);
  }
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
    engineering && diff
      ? Object.entries(diff.fieldDiffs).filter(
          ([name, { after }]) =>
            after === '' && !fields.some((field) => field.name === name),
        )
      : undefined;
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
        (engineering && scene.prerequisiteAlias) ||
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
                engineering={engineering}
                showParties
              />
            </h3>
          )}
          {engineering && scene.prerequisiteAlias && (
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
      <article
        aria-label="本幕叙事"
        className={cn('flex flex-col gap-2', compact && 'pt-4 pb-1')}
      >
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
          <header className="grid gap-2 border-b border-dashed border-border px-3.5 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="flex min-w-0 items-start gap-2 wrap-anywhere text-sm font-semibold">
                <FileText
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-primary"
                />
                <span>
                  《{documentCard.title}》
                  {referenceCode && (
                    <span className="font-normal text-muted-foreground tabular-nums">
                      {' '}
                      · {referenceCode}
                    </span>
                  )}
                </span>
              </h4>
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
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <dl className="flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-muted-foreground">
                <div className="flex flex-wrap items-baseline gap-x-1 wrap-anywhere">
                  <dt>经办方</dt>
                  <dd className="font-medium text-foreground">{actorLabel}</dd>
                </div>
                {recipientLabel && (
                  <div className="flex flex-wrap items-baseline gap-x-1 wrap-anywhere">
                    <dt>接收方</dt>
                    <dd className="font-medium text-foreground">
                      {recipientLabel}
                    </dd>
                  </div>
                )}
                {activity.workObject.playedRoles.length > 0 && (
                  <div className="flex flex-wrap items-baseline gap-x-1 wrap-anywhere">
                    <dt>凭证用途</dt>
                    <dd className="font-medium text-foreground">
                      {activity.workObject.playedRoles
                        .map(({ roleLabel }) => roleLabel)
                        .join('、')}
                    </dd>
                  </div>
                )}
              </dl>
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
                  className="basis-full text-end text-muted-foreground tabular-nums"
                >
                  {onSelectField ? (
                    <Button
                      size="xs"
                      variant="ghost"
                      className="h-auto min-h-0 px-1 whitespace-normal"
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
            </div>
          </header>
          {(primary || summaryFields.length > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-2.5 py-2.5">
              {primary && (
                <ReceiptFields
                  fields={[primary]}
                  selectedField={selectedField}
                  onSelectField={onSelectField}
                  isBreach={isBreach}
                  featured
                  diff={diff}
                  engineering={engineering}
                  amountTrace={amountTrace}
                />
              )}
              {summaryFields.length > 0 && (
                <ReceiptFields
                  fields={summaryFields}
                  selectedField={selectedField}
                  onSelectField={onSelectField}
                  isBreach={isBreach}
                  diff={diff}
                  engineering={engineering}
                  amountTrace={amountTrace}
                />
              )}
            </div>
          )}
          {traceField && (
            <StoryAmountTrace
              key={traceField.name}
              id={amountTraceId}
              field={traceField}
              date={timing.rawIso ? timing.displayDate : undefined}
              onClose={closeAmountTrace}
              onTraceHop={onTraceHop}
              sourceAction={
                traceSourceAction &&
                ((hop) => {
                  const openSource = traceSourceAction(hop);
                  if (!openSource) return;
                  return () => {
                    if (openSource()) setTracedField(undefined);
                  };
                })
              }
              onQuestion={
                onTraceQuestion &&
                ((hop) => onTraceQuestion(traceField.name, hop))
              }
              onReviewAmount={onTraceReview}
            />
          )}
          {primaryFields.length > 0 && (
            <div className="grid content-center px-1.5 py-2.5">
              <h5 className="px-2 text-xs font-medium text-muted-foreground">
                本次提交内容
                {!hasNamedActor && submittedBy && `（${submittedBy}）`}
              </h5>
              <ReceiptFields
                fields={primaryFields}
                engineering={engineering}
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
                  engineering={engineering}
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
          {calculations.length > 0 && (
            <details
              className="group/calculation border-t border-dashed border-border px-3.5 py-2"
              onToggle={({ currentTarget }) => {
                if (
                  currentTarget.open &&
                  primary &&
                  primary.name !== selectedField
                )
                  onSelectField?.(primary.name);
              }}
            >
              <summary className="flex min-h-control-xs cursor-pointer list-none items-center justify-between gap-2 rounded-md text-xs font-medium text-primary focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                查看核算依据
                <ChevronDown
                  aria-hidden="true"
                  className="size-4 group-open/calculation:rotate-180"
                />
              </summary>
              <ol className="grid gap-3 py-2 text-xs">
                {calculations.map((field) => (
                  <li
                    key={field.name}
                    className="rounded-md border border-border px-3 py-2.5"
                  >
                    <ReceiptCalculation
                      field={field}
                      summarizeInputs={field.derivation.dependsOn.length > 0}
                    />
                  </li>
                ))}
              </ol>
            </details>
          )}
          {documentCard.sources?.length ? (
            <details className="group/sources border-t border-dashed border-border px-3.5 py-2 text-xs">
              <summary className="flex min-h-control-xs cursor-pointer list-none items-center justify-between gap-2 rounded-md font-medium text-primary focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                依据凭证（{documentCard.sources.length} 张）
                <ChevronDown
                  aria-hidden="true"
                  className="size-4 group-open/sources:rotate-180"
                />
              </summary>
              <ul className="grid gap-1.5 py-2 text-muted-foreground">
                {documentCard.sources.map((source, index) => (
                  <li
                    key={index}
                    className="flex flex-wrap justify-between gap-x-2 gap-y-0.5"
                  >
                    <ReceiptSourceLabel source={source} />
                    {source.highlight && (
                      <span className="font-medium tabular-nums text-foreground">
                        {source.highlight.label} · {source.highlight.value}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          {businessChanges?.length ? (
            <BusinessChangesTable
              changes={businessChanges}
              engineering={engineering}
            />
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
          {(activeField ||
            selectedField === 'asOf' ||
            (!calculations.length && documentCard.calculation)) && (
            <p
              aria-live="polite"
              className="border-t border-border bg-surface px-3.5 py-2.5 text-xs wrap-anywhere text-secondary-foreground"
            >
              {activeField
                ? `${activeField.label} · 来源：${activeField.explanation ?? originLabel[activeField.origin]}${activeField.unit ? ` · 单位：${activeField.unit}` : ''}`
                : selectedField === 'asOf'
                  ? '演练时点 · 来源：本步样例记录，按记录时区展示'
                  : documentCard.calculation}
            </p>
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
