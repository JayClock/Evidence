import { useLayoutEffect, useRef } from 'react';
import {
  Badge,
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Empty,
  EmptyTitle,
  httpMethodStyle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@evidence/desktop-ui-kit';
import {
  type DiagnosticIndex,
  indexGlossaryDiagnostics,
  semanticTermKey as termKey,
  type GlossaryField,
  type GlossaryObject,
  type GlossaryOccurrence,
  type GlossaryProjection,
  type GlossaryRoute,
  type GlossaryRule,
  type SemanticTerm as TermRef,
} from '@evidence/model-core';
import {
  entityKindLabel,
  KEY_DATA_SOURCE_LABELS,
  type RuleTrigger,
} from '@evidence/schema';
import { GlossaryComparison } from './GlossaryComparison';
import { GlossaryDependencies } from './GlossaryDependencies';
import {
  GlossaryStories,
  sameStoryStep,
  storyOccurrenceCount,
  type GlossaryStoryActions,
} from './GlossaryStories';
import { LEDGER_GATE_LABELS, type LedgerGate } from './entityLedgerProjection';
import {
  GlossaryCategory,
  objectRef,
  questionForTerms,
  termMeaning,
  ReaderSection,
  RelationshipList,
  ruleKindLabels,
  TermButton,
  TermLink,
  TermLinks,
  type OpenTerm,
} from './glossaryReaderContent';
import type { GlossaryQuestion } from './glossaryTypes';

export interface GlossaryReaderProps extends GlossaryStoryActions {
  projection: GlossaryProjection;
  term: TermRef;
  occurrences: ReadonlyMap<string, readonly GlossaryOccurrence[]>;
  occurrenceCounts?: ReadonlyMap<string, number>;
  occurrence?: GlossaryOccurrence;
  routes?: ReadonlyMap<string, readonly GlossaryRoute[]>;
  diagnostics: DiagnosticIndex | null;
  diagnosticsComplete?: boolean;
  engineering: boolean;
  compareTerm?: TermRef;
  compareOpen?: boolean;
  expandedIndirect?: boolean;
  onExpandedIndirectChange?: (expanded: boolean) => void;
  onCompareTermChange: (term: TermRef | undefined) => void;
  onCompareOpenChange?: (open: boolean) => void;
  onOpenTerm: (term: TermRef, occurrence?: GlossaryOccurrence) => void;
  onLocate: (entityId: string) => void;
  onViewRoute?: (routeId: string, entityId: string, attribute?: string) => void;
  onAskAI?: (question: GlossaryQuestion) => void;
}

const emptyOccurrences: readonly GlossaryOccurrence[] = [];
const sourceLabels = {
  fact: '事实',
  reference: '引用',
  derived: '派生',
  capability_output: '能力输出',
  unresolved: '待决',
  undeclared: '未声明来源',
} satisfies Record<GlossaryField['fieldSource'], string>;

const gateVariants = {
  block: 'destructive',
  warn: 'warning',
  info: 'info',
  clear: 'success',
  unchecked: 'outline',
} as const satisfies Record<LedgerGate, string>;

const triggerLabels = {
  before_write: '领域写入前',
  on_write: '领域写入后',
  before_emit: '凭证发出前',
  on_emit: '凭证发出时',
  on_deadline: '履约超时触发',
} satisfies Record<RuleTrigger['event'], string>;

interface ReadingProps {
  projection: GlossaryProjection;
  engineering: boolean;
  onOpenTerm: OpenTerm;
}

function ObjectReading({
  object,
  projection,
  engineering,
  onOpenTerm,
}: ReadingProps & { object: GlossaryObject }) {
  const { entity, roles, contained, fields, rules, relationships } = object;
  const responsible =
    entity.category === 'evidence' ? entity.responsibleRoleRef : undefined;
  const otherRoles = roles.filter(({ id }) => id !== responsible);
  const delegates =
    entity.category === 'evidence' ? entity.callbackRoleRefs : undefined;
  return (
    <>
      {responsible ? (
        <ReaderSection title="责任角色">
          <TermLinks
            projection={projection}
            terms={[objectRef(responsible)]}
            onOpenTerm={onOpenTerm}
          />
        </ReaderSection>
      ) : null}
      {otherRoles.length ? (
        <ReaderSection title="涉及角色">
          <TermLinks
            projection={projection}
            terms={otherRoles.map(({ id }) => objectRef(id))}
            onOpenTerm={onOpenTerm}
          />
        </ReaderSection>
      ) : null}
      {delegates?.length ? (
        <ReaderSection title="回调角色">
          <TermLinks
            projection={projection}
            terms={delegates.map(objectRef)}
            onOpenTerm={onOpenTerm}
          />
        </ReaderSection>
      ) : null}
      {fields.length ? (
        <ReaderSection title="字段与指标">
          <div className="@container/fields min-w-0 rounded-md border border-border">
            <Table
              role="table"
              className="block table-fixed @min-[29rem]/fields:table"
            >
              <caption className="sr-only">{object.label}的字段</caption>
              <TableHeader
                role="rowgroup"
                className="sr-only bg-muted @min-[29rem]/fields:not-sr-only"
              >
                <TableRow role="row">
                  <TableHead role="columnheader" scope="col" className="w-1/3">
                    业务字段
                  </TableHead>
                  <TableHead role="columnheader" scope="col">
                    含义
                  </TableHead>
                  <TableHead role="columnheader" scope="col" className="w-1/5">
                    形成方式
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody
                role="rowgroup"
                className="block @min-[29rem]/fields:table-row-group"
              >
                {fields.map((field) => (
                  <TableRow
                    key={termKey(field.ref)}
                    role="row"
                    className="grid py-1 @min-[29rem]/fields:table-row @min-[29rem]/fields:py-0"
                  >
                    <TableHead
                      role="rowheader"
                      scope="row"
                      className="h-auto align-top @min-[29rem]/fields:py-1"
                    >
                      <TermButton term={field} onOpenTerm={onOpenTerm} />
                      {engineering ? (
                        <code className="block wrap-anywhere px-1.5 text-control-xs text-muted-foreground">
                          {field.attribute.name} · {field.attribute.valueType}
                        </code>
                      ) : null}
                    </TableHead>
                    <TableCell role="cell">
                      {field.meaning ?? '暂无定义'}
                    </TableCell>
                    <TableCell role="cell">
                      {sourceLabels[field.fieldSource]}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </ReaderSection>
      ) : null}
      {rules.length ? (
        <ReaderSection title="业务规则">
          <ul role="list" className="flex min-w-0 flex-col gap-1.5">
            {rules.map((rule) => (
              <li
                key={termKey(rule.ref)}
                className="flex min-w-0 flex-wrap items-baseline gap-1.5"
              >
                <TermButton term={rule} onOpenTerm={onOpenTerm} />
                <span className="text-control-xs text-muted-foreground">
                  {ruleKindLabels[rule.rule.kind]}
                </span>
                {engineering ? (
                  <code className="basis-full whitespace-pre-wrap wrap-anywhere text-control-xs text-muted-foreground">
                    {rule.rule.expression}
                  </code>
                ) : null}
              </li>
            ))}
          </ul>
        </ReaderSection>
      ) : null}
      {relationships.length ? (
        <ReaderSection title="正式关系">
          <RelationshipList
            relationships={relationships}
            projection={projection}
            onOpenTerm={onOpenTerm}
            engineering={engineering}
          />
        </ReaderSection>
      ) : null}
      {contained.length ? (
        <ReaderSection title="边界内的对象">
          <TermLinks
            projection={projection}
            terms={contained.map(({ id }) => objectRef(id))}
            onOpenTerm={onOpenTerm}
          />
        </ReaderSection>
      ) : null}
    </>
  );
}

function FieldReading({
  field,
  projection,
  engineering,
  onOpenTerm,
  expandedIndirect,
  onExpandedIndirectChange,
}: ReadingProps &
  Pick<GlossaryReaderProps, 'expandedIndirect' | 'onExpandedIndirectChange'> & {
    field: GlossaryField;
  }) {
  const { attribute, fieldSource, keyData, capability } = field;
  const { source, derivedByRuleRef } = attribute;
  const derivation =
    engineering && fieldSource === 'derived' && derivedByRuleRef
      ? projection.byKey.get(
          termKey({ kind: 'rule', ruleId: derivedByRuleRef }),
        )
      : undefined;
  return (
    <>
      <ReaderSection title="字段来源">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <Badge>{sourceLabels[fieldSource]}</Badge>
          {keyData && fieldSource !== 'undeclared' ? (
            <span className="text-control-xs text-muted-foreground">
              关键数据 · {KEY_DATA_SOURCE_LABELS[keyData.source].split('（')[0]}
            </span>
          ) : null}
        </div>
        {derivedByRuleRef ? (
          <TermLinks
            projection={projection}
            terms={[{ kind: 'rule', ruleId: derivedByRuleRef }]}
            onOpenTerm={onOpenTerm}
          />
        ) : null}
        {source?.kind === 'reference' ? (
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground">来源对象</span>
            <TermLink
              projection={projection}
              term={objectRef(source.entityRef)}
              onOpenTerm={onOpenTerm}
            />
            <span className="text-muted-foreground">来源字段</span>
            <TermLink
              projection={projection}
              term={{
                kind: 'field',
                entityId: source.entityRef,
                attribute: source.attribute,
              }}
              onOpenTerm={onOpenTerm}
            />
          </div>
        ) : null}
        {source?.kind === 'capability-output' ? (
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <span className="text-muted-foreground">能力角色</span>
            <TermLink
              projection={projection}
              term={objectRef(source.roleRef)}
              onOpenTerm={onOpenTerm}
            />
            {capability ? (
              <span className="wrap-anywhere">
                {capability.operation.label} → {capability.output.label}
              </span>
            ) : (
              <span>操作或输出待核实</span>
            )}
            {engineering ? (
              <code className="wrap-anywhere text-control-xs">
                {source.operation} · {source.output}
              </code>
            ) : null}
          </div>
        ) : null}
        {field.sourceIssue ? (
          <p className="text-warning">{field.sourceIssue}</p>
        ) : null}
        {keyData?.decisionOwed ? (
          <p className="text-warning">关键数据提供方待确认</p>
        ) : null}
      </ReaderSection>
      {derivation?.kind === 'rule' ? (
        <RuleExpression expression={derivation.rule.expression} />
      ) : null}
      <GlossaryDependencies
        key={termKey(field.ref)}
        field={field}
        projection={projection}
        onOpenTerm={onOpenTerm}
        expanded={expandedIndirect}
        onExpandedChange={onExpandedIndirectChange}
      />
    </>
  );
}

function RuleReading({
  term,
  projection,
  engineering,
  onOpenTerm,
}: ReadingProps & { term: GlossaryRule }) {
  const { rule, reads, unknownReads, writes, readCoverage } = term;
  const trigger = rule.trigger;
  return (
    <>
      {trigger ? (
        <ReaderSection title="触发条件">
          <div className="flex flex-wrap items-center gap-1.5">
            <span>{triggerLabels[trigger.event]}</span>
            <TermLink
              projection={projection}
              term={objectRef(trigger.subjectRef)}
              onOpenTerm={onOpenTerm}
            />
          </div>
          {trigger.requestRef ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-muted-foreground">适用请求</span>
              <TermLink
                projection={projection}
                term={objectRef(trigger.requestRef)}
                onOpenTerm={onOpenTerm}
              />
            </div>
          ) : null}
        </ReaderSection>
      ) : null}
      <ReaderSection title="读取依据">
        {reads.length ? (
          <TermLinks
            projection={projection}
            terms={reads}
            onOpenTerm={onOpenTerm}
            qualify
          />
        ) : null}
        {unknownReads.length ? (
          <ul role="list" className="flex min-w-0 flex-col gap-1.5">
            {unknownReads.map(({ alias, entityId }) => {
              const object =
                entityId && projection.byKey.get(termKey(objectRef(entityId)));
              return (
                <li
                  key={alias}
                  className="flex min-w-0 flex-wrap items-center gap-1.5"
                >
                  <span className="text-muted-foreground">
                    {object ? '关联对象，字段待核实' : '绑定来源待核实'}
                  </span>
                  {object ? (
                    <TermButton term={object} onOpenTerm={onOpenTerm} />
                  ) : null}
                  {engineering ? (
                    <code className="wrap-anywhere text-control-xs">
                      {alias}
                    </code>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : null}
        {readCoverage === 'not-analyzed' ? (
          <p className="text-muted-foreground">尚未分析字段读取</p>
        ) : reads.length === 0 && unknownReads.length === 0 ? (
          <p className="text-muted-foreground">暂无可核实的对象或字段读取</p>
        ) : null}
      </ReaderSection>
      {rule.kind === 'derivation' ? (
        <ReaderSection title="写入目标">
          {writes.length ? (
            <TermLinks
              projection={projection}
              terms={writes}
              onOpenTerm={onOpenTerm}
              qualify
            />
          ) : (
            <p className="text-muted-foreground">写入字段待核实</p>
          )}
        </ReaderSection>
      ) : null}
      {engineering ? <RuleExpression expression={rule.expression} /> : null}
    </>
  );
}

function RuleExpression({ expression }: { expression: string }) {
  return (
    <ReaderSection title="规则表达式">
      <pre className="rounded-md bg-code-surface p-2 font-mono text-control-xs whitespace-pre-wrap wrap-anywhere text-code-foreground">
        <code>{expression}</code>
      </pre>
    </ReaderSection>
  );
}

function EngineeringRoutes({
  routes,
  entityId,
  attribute,
  onViewRoute,
}: {
  routes: GlossaryReaderProps['routes'];
  entityId: string;
  attribute?: string;
  onViewRoute?: GlossaryReaderProps['onViewRoute'];
}) {
  const bindings = routes?.get(entityId);
  return (
    <ReaderSection title={attribute ? '所属对象接口' : '关联接口'}>
      {bindings?.length ? (
        <ul role="list" className="flex min-w-0 flex-col gap-1.5">
          {bindings.map(({ id, method, path }) => (
            <li
              key={JSON.stringify([id, method, path])}
              className="flex min-w-0 flex-wrap items-center gap-2"
            >
              <Badge style={httpMethodStyle(method)}>
                {method.toUpperCase()}
              </Badge>
              <code className="min-w-0 wrap-anywhere text-control-xs">
                {path}
              </code>
              {id && onViewRoute ? (
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  aria-label={`查看契约 · ${method} ${path}`}
                  data-glossary-focus={`route:${JSON.stringify([id, entityId, attribute])}`}
                  onClick={() => onViewRoute(id, entityId, attribute)}
                >
                  查看契约
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          {routes ? '未绑定接口' : '接口绑定待确认'}
        </p>
      )}
    </ReaderSection>
  );
}

function ReaderCheck({
  diagnostics,
  diagnosticsComplete,
  entityId,
  host,
}: {
  diagnostics: DiagnosticIndex | null;
  diagnosticsComplete: boolean;
  entityId: string;
  host: boolean;
}) {
  const gate = indexGlossaryDiagnostics(
    diagnostics,
    entityId,
    diagnosticsComplete,
  );
  const issues = diagnostics?.get(entityId)?.issues;
  return (
    <Collapsible className="flex min-w-0 flex-col gap-1.5 text-control-xs text-muted-foreground">
      <div className="flex flex-wrap items-center gap-1.5">
        <span>{host ? '所属对象检查' : '对象检查'}</span>
        <Badge variant={gateVariants[gate]}>{LEDGER_GATE_LABELS[gate]}</Badge>
        {issues?.length ? (
          <CollapsibleTrigger asChild>
            <Button type="button" variant="ghost" size="xs">
              检查详情
            </Button>
          </CollapsibleTrigger>
        ) : null}
      </div>
      {issues?.length ? (
        <CollapsibleContent>
          <ul role="list" className="flex min-w-0 flex-col gap-1.5 py-1">
            {issues.map(({ issueId, severity, title, message }) => (
              <li key={issueId} className="flex items-baseline gap-1.5">
                <Badge variant={gateVariants[severity]}>
                  {LEDGER_GATE_LABELS[severity]}
                </Badge>
                <span className="min-w-0 wrap-anywhere">
                  {title ?? message}
                  {title ? ` · ${message}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      ) : null}
    </Collapsible>
  );
}

export function GlossaryReader({
  projection,
  term,
  occurrences,
  occurrenceCounts,
  occurrence,
  engineering,
  diagnostics,
  diagnosticsComplete = true,
  routes,
  compareTerm,
  compareOpen,
  expandedIndirect,
  onExpandedIndirectChange,
  onCompareTermChange,
  onCompareOpenChange,
  onOpenTerm,
  onLocate,
  onViewRoute,
  onAskAI,
  ...storyActions
}: GlossaryReaderProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const storiesHeading = useRef<HTMLHeadingElement>(null);
  const focusModeChange = useRef(false);
  const key = termKey(term);
  const entry = projection.byKey.get(key);
  const comparing = entry?.kind === 'object' && Boolean(compareOpen);
  useLayoutEffect(() => {
    if (!focusModeChange.current) return;
    focusModeChange.current = false;
    headingRef.current?.focus();
  }, [comparing]);

  if (!entry)
    return (
      <Empty>
        <EmptyTitle>当前词条已失效</EmptyTitle>
      </Empty>
    );

  const changeCompareMode = (open: boolean) => {
    focusModeChange.current = true;
    onCompareOpenChange?.(open);
  };
  const openTerm: OpenTerm = (ref) => {
    const targetOccurrence =
      occurrence &&
      occurrences
        .get(termKey(ref))
        ?.find(
          (candidate) =>
            sameStoryStep(occurrence, candidate) &&
            (ref.kind !== 'field' || candidate.attribute === ref.attribute),
        );
    onOpenTerm(ref, targetOccurrence);
  };
  if (entry.kind === 'object' && comparing) {
    return (
      <GlossaryComparison
        projection={projection}
        left={entry}
        rightRef={compareTerm}
        occurrences={occurrences}
        occurrenceCounts={occurrenceCounts}
        engineering={engineering}
        headingRef={headingRef}
        onCompareTermChange={onCompareTermChange}
        onClose={() => changeCompareMode(false)}
        onOpenTerm={(target) => {
          if (termKey(target) === key) changeCompareMode(false);
          else openTerm(target);
        }}
        onAskAI={onAskAI}
      />
    );
  }

  const examples = occurrences.get(key) ?? emptyOccurrences;
  const storyCount =
    occurrenceCounts?.get(key) ?? storyOccurrenceCount(examples);
  const entity = entry.kind === 'rule' ? undefined : entry.entity;
  const meaning = termMeaning(entry);
  const question = onAskAI ? questionForTerms([entry]) : undefined;
  const readingProps = { projection, engineering, onOpenTerm: openTerm };
  return (
    <article className="flex min-w-0 flex-col gap-4 p-4 text-control leading-relaxed text-secondary-foreground sm:p-5">
      <header className="flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <GlossaryCategory term={entry} />
          {entry.kind === 'object' ? (
            <span className="text-control-xs text-muted-foreground">
              {entityKindLabel(entry.entity)}
            </span>
          ) : null}
          {entry.kind === 'field' ? (
            <span className="text-control-xs text-muted-foreground">
              {entry.attribute.required ? '必填' : '可选'}
            </span>
          ) : null}
          {entry.context ? (
            <TermLink {...readingProps} term={objectRef(entry.context.id)} />
          ) : null}
          {entry.kind === 'field' ? (
            <TermLink {...readingProps} term={objectRef(entry.entity.id)} />
          ) : null}
        </div>
        <h2
          ref={headingRef}
          tabIndex={-1}
          data-glossary-heading
          className="wrap-anywhere text-lg font-semibold text-foreground focus-visible:outline-ring"
        >
          {entry.label}
        </h2>
        <div className="flex flex-col gap-1">
          <p className="whitespace-pre-wrap wrap-anywhere text-control-md text-foreground">
            {meaning.text ?? '暂无定义'}
          </p>
          {meaning.source ? (
            <p className="text-control-xs text-muted-foreground">
              {meaning.source === 'model' ? '模型定义' : '根据模型整理'}
            </p>
          ) : null}
        </div>
        {engineering ? (
          <dl className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-0.5 rounded-md bg-muted px-2 py-1.5 text-control-xs">
            {entry.kind === 'object' ? (
              <>
                <dt>英文名</dt>
                <dd className="wrap-anywhere">{entry.entity.name}</dd>
                <dt>业务键</dt>
                <dd>
                  <code className="wrap-anywhere">{entry.entity.key}</code>
                </dd>
                <dt>对象 ID</dt>
                <dd>
                  <code className="wrap-anywhere">{entry.entity.id}</code>
                </dd>
              </>
            ) : entry.kind === 'field' ? (
              <>
                <dt>技术字段</dt>
                <dd>
                  <code className="wrap-anywhere">{entry.attribute.name}</code>
                </dd>
                <dt>类型</dt>
                <dd>
                  <code className="wrap-anywhere">
                    {entry.attribute.valueType}
                  </code>
                </dd>
                <dt>宿主 ID</dt>
                <dd>
                  <code className="wrap-anywhere">{entry.entity.id}</code>
                </dd>
              </>
            ) : (
              <>
                <dt>规则 ID</dt>
                <dd>
                  <code className="wrap-anywhere">{entry.rule.id}</code>
                </dd>
                <dt>结果类型</dt>
                <dd>
                  <code className="wrap-anywhere">{entry.rule.resultType}</code>
                </dd>
              </>
            )}
          </dl>
        ) : null}
        {entity ? (
          <ReaderCheck
            key={entity.id}
            diagnostics={diagnostics}
            diagnosticsComplete={diagnosticsComplete}
            entityId={entity.id}
            host={entry.kind === 'field'}
          />
        ) : null}
        <div className="flex min-w-0 flex-wrap gap-1.5">
          {entity ? (
            <Button
              type="button"
              size="xs"
              data-glossary-focus="locate"
              onClick={() => onLocate(entity.id)}
            >
              在画布定位
            </Button>
          ) : null}
          {examples.length ? (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="tabular-nums"
              onClick={() => storiesHeading.current?.focus()}
            >
              故事实例 · {storyCount}
            </Button>
          ) : null}
          {entry.kind === 'object' &&
          projection.objects.length > 1 &&
          onCompareOpenChange ? (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              onClick={() => changeCompareMode(true)}
            >
              辨析概念
            </Button>
          ) : null}
          {question && onAskAI ? (
            <Button
              type="button"
              size="xs"
              variant="default"
              data-glossary-focus="ask"
              onClick={() => onAskAI(question)}
            >
              问 AI
            </Button>
          ) : null}
        </div>
      </header>
      {entry.kind === 'object' ? (
        <ObjectReading object={entry} {...readingProps} />
      ) : null}
      {entry.kind === 'field' ? (
        <FieldReading
          field={entry}
          {...readingProps}
          expandedIndirect={expandedIndirect}
          onExpandedIndirectChange={onExpandedIndirectChange}
        />
      ) : null}
      {entry.kind === 'rule' ? (
        <RuleReading term={entry} {...readingProps} />
      ) : null}
      <GlossaryStories
        occurrences={examples}
        count={storyCount}
        active={occurrence}
        headingRef={storiesHeading}
        {...storyActions}
      />
      {engineering && entity ? (
        <EngineeringRoutes
          routes={routes}
          entityId={entity.id}
          attribute={entry.kind === 'field' ? entry.attribute.name : undefined}
          onViewRoute={onViewRoute}
        />
      ) : null}
    </article>
  );
}
