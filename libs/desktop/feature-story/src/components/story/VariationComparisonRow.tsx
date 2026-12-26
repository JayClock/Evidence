import { storyRoleLabel, type DocumentCardField } from '@evidence/model-core';
import {
  ACCEPTANCE_STATUS_LABELS,
  Button,
  Card,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
} from '@evidence/desktop-ui-kit';
import { BookOpen, ChevronDown } from 'lucide-react';
import { businessStoryRoleLabel } from '../../model/storyPresentation';
import type {
  BusinessComparisonField,
  BusinessComparisonRow as Row,
  ComparisonSource,
  VariationComparisonSelection,
  VariationComparisonSide,
} from '../../model/variationComparison';
import { ReceiptSourceLabel } from './ValueProvenancePopover';

export const classificationLabels = {
  changed: '变化点',
  shared: '共享履约',
  single: '单侧步骤',
  unverified: '待核对',
} as const;

const reasonLabels = {
  responsibility: '业务责任变化',
  agreement: '履约约定变化',
  fields: '字段定义或来源变化',
  rules: '规则变化',
  operation: '操作绑定变化',
} as const;

const differenceLabels = {
  presence: '字段存在性不同',
  example: '示例缺失',
  value: '值不同',
  display: '显示不同',
  origin: '来源不同',
  reference: '引用不同',
  unit: '单位不同',
  definition: '定义不同',
} as const;

const originLabels = {
  submitted: '请求提交',
  derived: '规则计算',
  referenced: '引用带入',
};
const sides = ['base', 'variant'] as const;
const pairLayout = 'grid grid-cols-1 @min-[480px]:grid-cols-2';
const highlighted = 'bg-info-subtle text-foreground';

function SourceButton({
  source,
  side,
  title,
  fieldName,
  fieldLabel,
  onClick,
}: {
  source: ComparisonSource;
  side: VariationComparisonSide;
  title: string;
  fieldName?: string;
  fieldLabel?: string;
  onClick: () => void;
}) {
  const sourceLabel = [source.label, source.fieldLabel]
    .filter(Boolean)
    .join(' · ');
  const accessibleLabel = [
    title,
    sourceLabel,
    fieldLabel && `${fieldLabel}的来源`,
    '定位来源',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Button
      type="button"
      size="xs"
      variant="ghost"
      className="h-auto max-w-full justify-start px-0 text-left whitespace-normal text-primary hover:text-primary hover:underline"
      aria-label={accessibleLabel}
      data-variation-side={side}
      data-variation-field={fieldName}
      data-variation-source={source.stepRef}
      data-variation-source-field={source.fieldName}
      onClick={onClick}
    >
      {sourceLabel}
    </Button>
  );
}

function FieldValue({ field }: { field: DocumentCardField }) {
  return field.rawValue === null
    ? '空值（null）'
    : field.rawValue === '' || field.value === ''
      ? '空字符串'
      : field.value;
}

function ComparisonField({
  pair,
  independent,
  row,
  titles,
  engineering,
  onVisit,
  onLocateSource,
  onViewConcept,
}: {
  pair: BusinessComparisonField;
  independent: boolean;
  row: Row;
  titles: Record<VariationComparisonSide, string>;
  engineering: boolean;
  onVisit: (side: VariationComparisonSide, fieldName?: string) => void;
  onLocateSource: (
    side: VariationComparisonSide,
    source: ComparisonSource,
    fieldName?: string,
  ) => void;
  onViewConcept?: (side: VariationComparisonSide, fieldName?: string) => void;
}) {
  return (
    <div
      role="group"
      aria-label={pair.label}
      className={cn(
        !independent && pairLayout,
        'border-t border-border text-xs',
        pair.differences.length > 0 && 'bg-info-subtle',
      )}
    >
      {sides.map((side) => {
        if (independent && !row[side]) return null;
        const record = pair[side];
        const field = record?.field;
        const showOrigin =
          engineering || independent || pair.differences.length > 0;
        const otherField = pair[side === 'base' ? 'variant' : 'base']?.field;
        const showActual =
          field?.rawValue !== undefined &&
          (pair.differences.includes('reference') ||
            (pair.differences.includes('value') &&
              field.value === otherField?.value));
        return (
          <div
            key={side}
            className="flex min-h-9 min-w-0 flex-col items-start gap-x-2 gap-y-0.5 px-2.5 py-1.5 wrap-anywhere @min-[480px]:flex-row @min-[480px]:items-baseline @min-[480px]:justify-between @min-[480px]:px-4"
          >
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-muted-foreground">
              <span aria-hidden="true">{pair.label}</span>
              {(independent || side === 'base') && (
                <>
                  {engineering && <code>{pair.name}</code>}
                  {pair.differences.map((kind) => (
                    <span key={kind} className="text-info">
                      {differenceLabels[kind]}
                    </span>
                  ))}
                </>
              )}
            </div>
            <div className="flex min-w-0 flex-col items-start @min-[480px]:items-end @min-[480px]:text-right">
              <span className="text-muted-foreground @min-[480px]:sr-only">
                {titles[side]}
              </span>
              {!record ? (
                <span className="text-muted-foreground">—</span>
              ) : record.status !== 'recorded' || !field ? (
                <span className="text-muted-foreground">
                  {record.status === 'unprovided' ? '示例未给出' : '无对应字段'}
                </span>
              ) : (
                <>
                  {record.canVisit && row[side]?.target ? (
                    <Button
                      size="xs"
                      variant="ghost"
                      className="h-auto max-w-full px-0 text-left text-sm font-semibold whitespace-normal text-primary underline-offset-2 tabular-nums hover:text-primary hover:underline @min-[480px]:text-right"
                      aria-label={`${titles[side]} · ${pair.label} · 查看字段`}
                      data-variation-side={side}
                      data-variation-field={field.name}
                      onClick={() => onVisit(side, field.name)}
                    >
                      <FieldValue field={field} />
                    </Button>
                  ) : (
                    <>
                      <span className="text-sm font-medium tabular-nums">
                        <FieldValue field={field} />
                      </span>
                      {row[side]?.target && (
                        <span className="text-muted-foreground">
                          字段无法直达，可查看这一步。
                        </span>
                      )}
                    </>
                  )}
                  {showActual && (
                    <span className="font-mono text-muted-foreground">
                      {typeof field.rawValue === 'string'
                        ? field.rawValue
                        : JSON.stringify(field.rawValue)}
                    </span>
                  )}
                  {field.unit &&
                    (engineering || pair.differences.includes('unit')) && (
                      <span className="text-muted-foreground">
                        {engineering &&
                          typeof field.rawValue === 'number' &&
                          `${field.rawValue} `}
                        {field.unit}
                      </span>
                    )}
                  {showOrigin && (
                    <span className="text-muted-foreground">
                      {originLabels[field.origin]}
                      {field.isReference && ' · 单据引用'}
                      {field.explanation &&
                        !record.rule &&
                        !field.derivation &&
                        ` · ${field.explanation}`}
                    </span>
                  )}
                  {(record.rule || field.derivation) && (
                    <span className="text-muted-foreground">
                      规则 · {field.derivation?.ruleLabel ?? record.rule?.label}
                      {field.derivation?.formula && (
                        <span className="block">
                          {field.derivation.formula}
                        </span>
                      )}
                      {engineering && record.rule && (
                        <code className="block">{record.rule.expression}</code>
                      )}
                    </span>
                  )}
                  {field.source && !record.sources.length && (
                    <span className="text-muted-foreground">
                      <ReceiptSourceLabel source={field.source} />
                    </span>
                  )}
                  {record.sources.map((source) => (
                    <SourceButton
                      key={JSON.stringify([source.stepRef, source.fieldName])}
                      source={source}
                      side={side}
                      title={titles[side]}
                      fieldName={pair.name}
                      fieldLabel={pair.label}
                      onClick={() => onLocateSource(side, source, pair.name)}
                    />
                  ))}
                </>
              )}
              {onViewConcept && record?.canViewConcept && (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`${titles[side]} · 查词典 · ${pair.label}`}
                  title="查词典"
                  data-variation-side={side}
                  data-variation-field={pair.name}
                  data-variation-action="glossary"
                  onClick={() => onViewConcept(side, pair.name)}
                >
                  <BookOpen aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function VariationComparisonRow({
  row,
  titles,
  source,
  independent,
  engineering,
  differenceOnly,
  expanded,
  systemExpanded,
  visitError,
  onExpand,
  onExpandSystem,
  onVisit,
  onLocateSource,
  onViewConcept,
}: {
  row: Row;
  titles: Record<VariationComparisonSide, string>;
  source: boolean;
  independent: boolean;
  engineering: boolean;
  differenceOnly: boolean;
  expanded: boolean;
  systemExpanded: boolean;
  visitError?: VariationComparisonSelection;
  onExpand: (open: boolean) => void;
  onExpandSystem: (open: boolean) => void;
  onVisit: (side: VariationComparisonSide, fieldName?: string) => void;
  onLocateSource: (
    side: VariationComparisonSide,
    source: ComparisonSource,
    fieldName?: string,
  ) => void;
  onViewConcept?: (side: VariationComparisonSide, fieldName?: string) => void;
}) {
  const { base, variant, fields } = row;
  const roleLabel = engineering ? storyRoleLabel : businessStoryRoleLabel;
  const title =
    base?.scene.documentCard.title ?? variant?.scene.documentCard.title;
  const otherTitle = variant?.scene.documentCard.title;
  const fieldDifferences = fields.filter(
    ({ differences }) => differences.length > 0,
  );
  const displayedFields =
    differenceOnly && base && variant ? fieldDifferences : fields;
  const submitted = displayedFields.filter(
    ({ group }) => group === 'submitted',
  );
  const system = displayedFields.filter(({ group }) => group === 'system');
  const rowChanges = [
    ...(row.roleChanged ? ['角色变化'] : []),
    ...(row.credentialChanged ? ['凭证变化'] : []),
    ...(fieldDifferences.length
      ? [`${fieldDifferences.length} 项字段差异`]
      : []),
    ...(row.sourceChanged ? ['来源变化'] : []),
    ...(row.resultChanged ? ['结果变化'] : []),
  ];
  const renderField = (pair: BusinessComparisonField) => (
    <ComparisonField
      key={pair.key}
      pair={pair}
      independent={independent}
      row={row}
      titles={titles}
      engineering={engineering}
      onVisit={onVisit}
      onLocateSource={onLocateSource}
      onViewConcept={onViewConcept}
    />
  );

  return (
    <article data-variation-row={row.key}>
      <Card className="overflow-hidden rounded-md">
        <Collapsible open={expanded} onOpenChange={onExpand}>
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="xs"
              data-variation-row-toggle=""
              className="group h-auto min-h-10 w-full justify-start gap-2 px-2.5 py-1.5 text-left whitespace-normal focus-visible:ring-inset @min-[480px]:px-3.5"
            >
              <ChevronDown
                aria-hidden="true"
                className="size-3 shrink-0 -rotate-90 text-primary group-data-[state=open]:rotate-0"
              />
              <span className="shrink-0 font-medium text-primary">
                {classificationLabels[row.classification]}
              </span>
              <span className="font-semibold text-foreground wrap-anywhere">
                {title}
                {base &&
                  otherTitle &&
                  otherTitle !== title &&
                  ` / ${otherTitle}`}
              </span>
              {row.classification === 'single' && (
                <span className="text-muted-foreground wrap-anywhere">
                  {titles[base ? 'base' : 'variant']}
                </span>
              )}
              {rowChanges.length > 0 && (
                <span className="text-info">{rowChanges.join(' · ')}</span>
              )}
              {source && (
                <span className="text-muted-foreground">来源步骤</span>
              )}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="border-t border-border">
            {(row.reasons.length > 0 || row.incomplete) && (
              <p className="px-2.5 pt-2 text-xs text-muted-foreground @min-[480px]:px-4">
                {[
                  ...row.reasons.map((reason) => reasonLabels[reason]),
                  ...(row.incomplete ? ['部分履约依据待核对'] : []),
                ].join(' · ')}
              </p>
            )}
            <div className={independent ? undefined : pairLayout}>
              {sides.map((side) => {
                const item = row[side];
                if (independent && !item) return null;
                const scene = item?.scene;
                return (
                  <div
                    key={side}
                    className="flex min-w-0 flex-col gap-1 px-2.5 py-2.5 text-xs wrap-anywhere @min-[480px]:px-4 @min-[480px]:py-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                      <h3 className="font-semibold">{titles[side]}</h3>
                      {independent && (
                        <span className="text-muted-foreground">
                          无对应步骤
                        </span>
                      )}
                      {item?.target && (
                        <div className="flex flex-wrap items-center gap-x-2">
                          {onViewConcept && item.conceptEntityId && (
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              aria-label={`${titles[side]} · 查词典`}
                              data-variation-side={side}
                              data-variation-action="glossary"
                              onClick={() => onViewConcept(side)}
                            >
                              <BookOpen
                                aria-hidden="true"
                                data-icon="inline-start"
                              />
                              查词典
                            </Button>
                          )}
                          <Button
                            size="xs"
                            variant="ghost"
                            className="h-auto px-0 text-primary hover:text-primary hover:underline"
                            aria-label={`${titles[side]} · 查看这一步`}
                            data-variation-side={side}
                            onClick={() => onVisit(side)}
                          >
                            查看这一步
                          </Button>
                        </div>
                      )}
                    </div>
                    {!scene ? (
                      <p className="text-muted-foreground">无对应步骤</p>
                    ) : (
                      <>
                        <p className="text-muted-foreground">
                          第 {scene.localStepIndex ?? scene.stepIndex} 步
                          {scene.instanceLabel && ` · ${scene.instanceLabel}`} ·{' '}
                          {scene.activity.actionPhrase}
                        </p>
                        <p
                          className={cn(
                            'rounded-sm',
                            row.roleChanged && highlighted,
                          )}
                        >
                          角色 · {roleLabel(scene.activity.actor)}
                          {scene.activity.recipient &&
                            ` → ${roleLabel(scene.activity.recipient)}`}
                          {scene.activity.workObject.playedRoles.length > 0 && (
                            <span>
                              {' · 凭证承担 '}
                              {scene.activity.workObject.playedRoles
                                .map(({ roleLabel }) => roleLabel)
                                .join('、')}
                            </span>
                          )}
                        </p>
                        <p
                          className={cn(
                            'rounded-sm',
                            row.credentialChanged && highlighted,
                          )}
                        >
                          凭证 · {scene.activity.workObject.entityLabel}
                          {engineering &&
                            scene.documentCard.referenceCode &&
                            ` · ${scene.documentCard.referenceCode}`}
                        </p>
                        {scene.activity.fulfillment?.requests.map(
                          ({
                            viaRole,
                            rightHolder,
                            obligor,
                            action,
                            stepIndex,
                          }) => (
                            <p
                              key={JSON.stringify([viaRole?.roleId, stepIndex])}
                              className={cn(
                                'text-muted-foreground',
                                row.roleChanged && highlighted,
                              )}
                            >
                              {[
                                rightHolder && roleLabel(rightHolder),
                                obligor && roleLabel(obligor),
                                action,
                                viaRole?.roleLabel,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          ),
                        )}
                        {scene.expectation && (
                          <p>
                            约定 · {scene.expectation.assignedToRoleLabel}提供《
                            {scene.expectation.expectedWorkObject}》
                            {scene.expectation.deadlineNotice &&
                              ` · ${scene.expectation.deadlineNotice}`}
                          </p>
                        )}
                        <div
                          className={cn(
                            'rounded-sm',
                            row.resultChanged && highlighted,
                          )}
                        >
                          <p>
                            结果 · {scene.documentCard.statusLabel}
                            {scene.acceptanceStatus &&
                              (engineering || row.resultChanged) &&
                              ` · ${ACCEPTANCE_STATUS_LABELS[scene.acceptanceStatus]}`}
                          </p>
                          {item.result && !item.calculation && (
                            <p className="font-semibold tabular-nums">
                              {item.result.label} ·{' '}
                              <FieldValue field={item.result} />
                            </p>
                          )}
                          {item.calculation && (
                            <p className="font-semibold tabular-nums">
                              {item.calculation}
                            </p>
                          )}
                          {scene.documentCard.businessChanges?.map((change) => (
                            <p
                              key={JSON.stringify([
                                change.entityRef,
                                change.instanceId,
                                change.field,
                              ])}
                              className="tabular-nums"
                            >
                              {change.entityLabel} · {change.fieldLabel} ·{' '}
                              {change.beforeLabel} → {change.afterLabel}
                              {change.unit && ` ${change.unit}`}
                            </p>
                          ))}
                        </div>
                        {(row.sourceChanged || item.sources.length > 0) && (
                          <div
                            className={cn(
                              'flex flex-wrap items-baseline gap-x-2 rounded-sm',
                              row.sourceChanged && highlighted,
                            )}
                          >
                            <span>凭证来源</span>
                            {item.sources.length === 0 && (
                              <span>无前序凭证</span>
                            )}
                            {item.sources.map((source) => (
                              <SourceButton
                                key={source.stepRef}
                                source={source}
                                side={side}
                                title={titles[side]}
                                onClick={() => onLocateSource(side, source)}
                              />
                            ))}
                          </div>
                        )}
                        {(engineering || row.reasons.includes('operation')) && (
                          <p className="font-mono text-muted-foreground">
                            {item?.route
                              ? `${item.route.method} ${item.route.path} · ${item.route.operationId}`
                              : '路由绑定待核对'}
                            {item?.technicalName && ` · ${item.technicalName}`}
                          </p>
                        )}
                        {(engineering || row.reasons.includes('rules')) &&
                          scene.engineeringXRay?.rules.map(
                            ({ id, label, description, expression }) => (
                              <div key={id}>
                                <p>
                                  {label}
                                  {description &&
                                    label !== description &&
                                    ' · ' + description}
                                </p>
                                {engineering && <code>{expression}</code>}
                              </div>
                            ),
                          )}
                        {!item?.target && (
                          <p className="text-muted-foreground">
                            步骤已无法定位
                          </p>
                        )}
                        {visitError?.side === side && (
                          <p role="status" className="text-warning">
                            {visitError.sourceStepRef
                              ? '原来源已无法定位，可查看这一步。'
                              : visitError.fieldName
                                ? '目标字段已变化，可查看这一步。'
                                : '目标步骤已变化，请重新选择。'}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            {submitted.map(renderField)}
            {differenceOnly && system.map(renderField)}
            {!differenceOnly && system.length > 0 && (
              <Collapsible
                className="border-t border-border"
                open={systemExpanded}
                onOpenChange={onExpandSystem}
              >
                <CollapsibleTrigger asChild>
                  <Button
                    size="xs"
                    variant="ghost"
                    className="group h-auto min-h-9 w-full justify-start px-2.5 focus-visible:ring-inset @min-[480px]:px-4"
                  >
                    <ChevronDown
                      aria-hidden="true"
                      className="-rotate-90 group-data-[state=open]:rotate-0"
                    />
                    系统字段 · {system.length} 项，
                    {
                      system.filter(({ differences }) => differences.length > 0)
                        .length
                    }{' '}
                    项差异
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  {system.map(renderField)}
                </CollapsibleContent>
              </Collapsible>
            )}
          </CollapsibleContent>
        </Collapsible>
      </Card>
    </article>
  );
}
