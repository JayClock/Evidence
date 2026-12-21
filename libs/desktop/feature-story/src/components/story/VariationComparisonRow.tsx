import type {
  VariationComparisonField,
  VariationComparisonRow as Row,
  DocumentCardField,
} from '@evidence/model-core';
import {
  Button,
  Card,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  cn,
} from '@evidence/desktop-ui-kit';
import { BookOpen, ChevronDown } from 'lucide-react';
import type {
  VariationComparisonSelection,
  VariationComparisonSide,
} from '../../model/variationComparison';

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
  onViewConcept,
}: {
  pair: VariationComparisonField;
  independent: boolean;
  row: Row;
  titles: Record<VariationComparisonSide, string>;
  engineering: boolean;
  onVisit: (side: VariationComparisonSide, fieldName?: string) => void;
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
        const showOrigin = engineering || pair.differences.includes('origin');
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
                      {field.explanation && ` · ${field.explanation}`}
                    </span>
                  )}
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
  expanded,
  systemExpanded,
  visitError,
  onExpand,
  onExpandSystem,
  onVisit,
  onViewConcept,
}: {
  row: Row;
  titles: Record<VariationComparisonSide, string>;
  source: boolean;
  independent: boolean;
  engineering: boolean;
  expanded: boolean;
  systemExpanded: boolean;
  visitError?: VariationComparisonSelection;
  onExpand: (open: boolean) => void;
  onExpandSystem: (open: boolean) => void;
  onVisit: (side: VariationComparisonSide, fieldName?: string) => void;
  onViewConcept?: (side: VariationComparisonSide, fieldName?: string) => void;
}) {
  const { base, variant, fields } = row;
  const title =
    base?.scene.documentCard.title ?? variant?.scene.documentCard.title;
  const otherTitle = variant?.scene.documentCard.title;
  const submitted = fields.filter(({ group }) => group === 'submitted');
  const system = fields.filter(({ group }) => group === 'system');
  const renderField = (pair: VariationComparisonField) => (
    <ComparisonField
      key={pair.key}
      pair={pair}
      independent={independent}
      row={row}
      titles={titles}
      engineering={engineering}
      onVisit={onVisit}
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
                        <p>
                          第 {scene.localStepIndex ?? scene.stepIndex} 步
                          {scene.instanceLabel && ` · ${scene.instanceLabel}`} ·{' '}
                          {scene.activity.actor.roleLabel}
                          {scene.activity.actionPhrase}
                          {scene.activity.recipient &&
                            ` · ${scene.activity.recipient.roleLabel}`}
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
                              className="text-muted-foreground"
                            >
                              {[
                                rightHolder?.roleLabel,
                                obligor?.roleLabel,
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
                        {item.calculation && (
                          <p className="font-semibold tabular-nums">
                            {item.calculation}
                          </p>
                        )}
                        {engineering && (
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
                            {visitError.fieldName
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
            {system.length > 0 && (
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
