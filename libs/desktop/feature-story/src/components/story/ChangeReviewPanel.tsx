import { useId, useMemo, useState, type ReactNode } from 'react';
import { skipToken, useQuery } from '@tanstack/react-query';
import { GitCompareArrows } from 'lucide-react';
import {
  Alert,
  AlertDescription,
  Badge,
  Button,
  SelectField,
  SelectItem,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@evidence/desktop-ui-kit';
import type {
  EvidenceStoryApi,
  StoryChangeReviewResult,
} from '@evidence/desktop-contracts/story';
import type { TurnCheckpoint } from '@evidence/model-session/view';
import type { DomainModelDocument } from '@evidence/schema';
import {
  readStory,
  storyQueryPolicy,
  storyQueryScope,
  storyReadError,
} from '../../state/storyQueries';
import {
  changeReviewBaselines,
  reviewModelChanges,
  type ChangeImpact,
  type ChangeReviewBaselineOption,
} from '../../model/ChangeReviewModel';
import {
  reviewRehearsals,
  type RehearsalFailure,
  type RehearsalFlowChange,
} from '../../model/ChangeReviewRehearsal';

export interface ChangeReviewSources {
  openingDocument?: DomainModelDocument;
  checkpoints?: readonly TurnCheckpoint[];
  review: EvidenceStoryApi['reviewChanges'];
  counterexamples?: ReactNode;
}

interface ChangeReviewProps extends ChangeReviewSources {
  rootPath: string;
  handle?: string;
  revision: number;
  document: DomainModelDocument;
  onOpen: () => void;
}

const impactGroups = [
  ['object', '对象'],
  ['rule', '规则'],
  ['story', '故事'],
  ['journey', '旅程'],
] as const;
const changeLabels = {
  added: '新增',
  removed: '删除',
  modified: '修改',
  affected: '受影响',
} as const;
const failureLabels = {
  new: '新增失败',
  persistent: '仍然失败',
  cleared: '历史失败已恢复',
  'baseline-only': '历史失败 · 当前未证实',
  'current-only': '当前失败 · 基线未证实',
} as const;
const emptyImpact: readonly ChangeImpact[] = [];
const emptyCheckpoints: readonly TurnCheckpoint[] = [];

function ReviewGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="grid gap-2 border-b border-border pb-4 last:border-b-0">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {children}
    </section>
  );
}

function ImpactList({ impact }: { impact: readonly ChangeImpact[] }) {
  if (!impact.length)
    return (
      <p className="text-muted-foreground">
        两版的对象、规则、故事和旅程没有变化。
      </p>
    );
  return (
    <div className="grid gap-1.5">
      {impactGroups.map(([kind, label]) => {
        const items = impact.filter((entry) => entry.kind === kind);
        if (!items.length) return null;
        return (
          <details
            key={kind}
            className="rounded-md border border-border px-2.5 py-1.5"
          >
            <summary className="cursor-pointer text-foreground">
              {label} {items.length}
            </summary>
            <ul className="mt-1.5 grid gap-2">
              {items.map((item) => (
                <li
                  key={item.key}
                  className="grid gap-0.5 border-t border-border pt-2"
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium wrap-anywhere">
                      {item.label}
                    </span>
                    <Badge
                      variant={item.change === 'affected' ? 'outline' : 'info'}
                    >
                      {changeLabels[item.change]}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground wrap-anywhere">
                    {item.reason?.map(({ label }) => label).join(' → ') ??
                      item.id}
                  </p>
                  {!!item.details.length && (
                    <p className="text-muted-foreground wrap-anywhere">
                      {item.details.join('、')}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}

function displayValue(value: unknown) {
  if (value === undefined) return '—';
  return JSON.stringify(value);
}

function ReadinessSummary({ report }: { report: RehearsalFlowChange }) {
  return (
    <div className="grid gap-1 text-muted-foreground">
      {(
        [
          ['基线', report.before],
          ['当前', report.after],
        ] as const
      ).map(([label, revision]) => {
        const frontier = revision?.steps.find(
          ({ status }) => status === 'frontier',
        );
        const reason = frontier?.ownGaps.find(
          ({ kind }) =>
            kind !== 'rule_failure' && kind !== 'unresolvable_derivation',
        );
        return (
          <div key={label} className="wrap-anywhere">
            {label}{' '}
            {revision
              ? revision.template
                ? '模板'
                : `${revision.compiledPrefixLength}/${revision.totalSteps} 步通过`
              : '无可用演练记录'}
            {reason && ` · 第 ${reason.stepSequence} 步 ${reason.message}`}
          </div>
        );
      })}
    </div>
  );
}

function FailureRow({ failure }: { failure: RehearsalFailure }) {
  const { gap, previous, status } = failure;
  return (
    <li className="grid gap-1 rounded-md border border-border p-2">
      <div className="flex flex-wrap items-center gap-2">
        <Badge
          variant={
            status === 'new'
              ? 'destructive'
              : status === 'cleared'
                ? 'success'
                : 'warning'
          }
        >
          {failureLabels[status]}
        </Badge>
        <span>第 {gap.stepSequence} 步</span>
        {gap.ruleFailure && (
          <code className="wrap-anywhere">{gap.ruleFailure.ruleId}</code>
        )}
      </div>
      <p className="wrap-anywhere">{gap.message}</p>
      {previous && previous.message !== gap.message && (
        <p className="text-muted-foreground wrap-anywhere">
          基线记录 · {previous.message}
        </p>
      )}
      {gap.ruleFailure?.values && (
        <p className="text-muted-foreground wrap-anywhere">
          实际 {displayValue(gap.ruleFailure.values.actual)} · 期望{' '}
          {displayValue(gap.ruleFailure.values.expected)}
        </p>
      )}
    </li>
  );
}

function RehearsalReports({
  reports,
}: {
  reports: readonly RehearsalFlowChange[];
}) {
  if (!reports.length)
    return (
      <p className="text-muted-foreground">没有样本字段变更或演练失败。</p>
    );
  return (
    <div className="grid gap-1.5">
      {reports.map((report) => (
        <details
          key={report.id}
          open={
            report.failures.some(({ status }) => status === 'new') || undefined
          }
          className="rounded-md border border-border px-2.5 py-1.5"
        >
          <summary className="cursor-pointer text-foreground wrap-anywhere">
            {report.title}
            {!!report.fields.length && (
              <span className="ml-2 text-muted-foreground">
                {report.fields.reduce(
                  (count, step) => count + step.fields.length,
                  0,
                )}{' '}
                处字段差异
              </span>
            )}
            {!!report.failures.length && (
              <span className="ml-2 text-warning">
                {report.failures.length} 条失败记录
              </span>
            )}
          </summary>
          <div className="mt-2 grid gap-2">
            <ReadinessSummary report={report} />
            {report.fieldError && (
              <p className="text-warning wrap-anywhere">
                部分字段无法比较 · {report.fieldError}
              </p>
            )}
            {!!report.failures.length && (
              <ul
                className="grid gap-1.5"
                aria-label={`${report.title}失败记录`}
              >
                {report.failures.map((failure) => (
                  <FailureRow key={failure.key} failure={failure} />
                ))}
              </ul>
            )}
            {report.fields.map(({ ref, label, fields }) => (
              <table
                key={ref}
                className="w-full table-fixed border-collapse text-left"
              >
                <caption className="pb-1 text-left font-medium">
                  {label}
                </caption>
                <thead className="text-muted-foreground">
                  <tr>
                    <th scope="col">字段</th>
                    <th scope="col">基线值</th>
                    <th scope="col">当前值</th>
                  </tr>
                </thead>
                <tbody>
                  {fields.map(({ field, label: fieldLabel, before, after }) => (
                    <tr
                      key={field}
                      className="border-t border-border align-top wrap-anywhere"
                    >
                      <th scope="row" className="py-1 pr-2 font-normal">
                        {fieldLabel}
                      </th>
                      <td className="py-1 pr-2 font-mono">
                        {displayValue(before)}
                      </td>
                      <td className="py-1 font-mono">{displayValue(after)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}

function ContractReport({
  contract,
}: {
  contract: StoryChangeReviewResult['contract'];
}) {
  if (contract.kind === 'unavailable')
    return (
      <Alert variant="warning">
        <AlertDescription className="wrap-anywhere">
          无法评估契约风险 · {contract.message}
        </AlertDescription>
      </Alert>
    );
  const { diff } = contract;
  const hasDetail = Object.keys(diff.details).length > 0;
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={diff.hasBreakingChanges ? 'destructive' : 'success'}>
          {diff.hasBreakingChanges ? '存在破坏性变更' : '未检测到破坏性变更'}
        </Badge>
        {diff.changes.length > 0 && (
          <span>{diff.changes.length} 条契约变更</span>
        )}
      </div>
      {diff.changes.length > 0 ? (
        <ul className="grid gap-1.5">
          {diff.changes.map((change, index) => (
            <li
              key={`${change.id}:${change.operationId ?? change.path ?? ''}:${index}`}
              className="grid gap-1 border-t border-border pt-1.5"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant={
                    change.level === 3
                      ? 'destructive'
                      : change.level === 2
                        ? 'warning'
                        : 'outline'
                  }
                >
                  {change.level === 3
                    ? '破坏性'
                    : change.level === 2
                      ? '警告'
                      : '变更'}
                </Badge>
                {(change.operation || change.path) && (
                  <code className="wrap-anywhere">
                    {[change.operation, change.path].filter(Boolean).join(' ')}
                  </code>
                )}
              </div>
              <p className="wrap-anywhere">{change.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          {hasDetail ? '检测到文档或扩展内容变化。' : 'OpenAPI 契约没有变化。'}
        </p>
      )}
      {hasDetail && (
        <details className="rounded-md border border-border px-2.5 py-1.5">
          <summary className="cursor-pointer">查看完整 OpenAPI 差异</summary>
          <pre className="mt-2 font-mono whitespace-pre-wrap wrap-anywhere">
            {JSON.stringify(diff.details, null, 2)}
          </pre>
        </details>
      )}
    </div>
  );
}

function ChangeReviewBody({
  options,
  document,
  rootPath,
  revision,
  handle,
  review,
  counterexamples,
}: Omit<ChangeReviewProps, 'openingDocument' | 'checkpoints' | 'onOpen'> & {
  options: readonly ChangeReviewBaselineOption[];
}) {
  const [selected, setSelected] = useState(options[0]!.key);
  const baseline = options.find(({ key }) => key === selected) ?? options[0]!;
  const selectId = useId();
  const query = useQuery({
    ...storyQueryPolicy,
    queryKey: [
      ...storyQueryScope(handle, rootPath, revision),
      'change-review',
      baseline.baseline,
    ],
    queryFn: handle
      ? ({ signal }) =>
          readStory(signal, () =>
            review({ rootPath, revision, baseline: baseline.baseline }),
          )
      : skipToken,
    staleTime: 0,
    refetchOnMount: true,
  });
  const baselineDocument = baseline.document;
  const impact = useMemo(
    () =>
      baselineDocument
        ? reviewModelChanges(baselineDocument, document)
        : emptyImpact,
    [baselineDocument, document],
  );
  const readiness = query.data?.readiness;
  const reports = useMemo(
    () =>
      baselineDocument
        ? reviewRehearsals(baselineDocument, document, impact, query.data)
        : [],
    [baselineDocument, document, impact, query.data],
  );
  let addedFailures = 0;
  let baselineFailures = 0;
  let currentFailures = 0;
  for (const report of reports) {
    for (const { status } of report.failures) {
      if (status === 'new') addedFailures++;
      if (
        status === 'persistent' ||
        status === 'cleared' ||
        status === 'baseline-only'
      )
        baselineFailures++;
      if (status === 'current-only') currentFailures++;
    }
  }
  return (
    <SheetBody className="flex flex-col gap-4 text-xs">
      <div className="grid gap-1.5">
        <label htmlFor={selectId} className="font-medium text-foreground">
          选择基线
        </label>
        <SelectField
          id={selectId}
          name="baseline"
          className="w-full min-w-0"
          value={baseline.key}
          onValueChange={setSelected}
        >
          {options.map(({ key, label }) => (
            <SelectItem key={key} value={key}>
              {label}
            </SelectItem>
          ))}
        </SelectField>
        <p className="text-muted-foreground">比较至当前工作区版本 {revision}</p>
      </div>
      {baselineDocument ? (
        <>
          <ReviewGroup title="受影响的对象、规则与旅程">
            <ImpactList impact={impact} />
          </ReviewGroup>
          <ReviewGroup title="演练回归">
            {query.isFetching && (
              <p role="status" className="text-muted-foreground">
                正在重放两版演练…
              </p>
            )}
            {readiness?.before.kind === 'unavailable' && (
              <p role="status" className="text-warning wrap-anywhere">
                基线演练不可用 · {readiness.before.message}
              </p>
            )}
            {readiness?.after.kind === 'unavailable' && (
              <p role="status" className="text-warning wrap-anywhere">
                当前演练不可用 · {readiness.after.message}
              </p>
            )}
            {readiness && (
              <div className="flex flex-wrap items-center gap-1.5">
                {readiness.before.kind === 'ready' &&
                  readiness.after.kind === 'ready' && (
                    <Badge variant={addedFailures ? 'destructive' : 'outline'}>
                      新增失败 {addedFailures}
                    </Badge>
                  )}
                {readiness.before.kind === 'ready' && (
                  <Badge variant={baselineFailures ? 'warning' : 'outline'}>
                    历史失败 {baselineFailures}
                  </Badge>
                )}
                {currentFailures > 0 && (
                  <Badge variant="warning">
                    当前失败待核对 {currentFailures}
                  </Badge>
                )}
              </div>
            )}
            {(reports.length > 0 || readiness) && (
              <RehearsalReports reports={reports} />
            )}
          </ReviewGroup>
        </>
      ) : (
        <p className="text-muted-foreground">
          已发布基线提供 OpenAPI
          契约。查看模型影响与历史演练时，请选择工作区版本。
        </p>
      )}
      <ReviewGroup title="契约变化与破坏风险">
        {!handle && (
          <p className="text-muted-foreground">
            工作区连接后可评估契约和演练结果。
          </p>
        )}
        {query.isFetching && (
          <p role="status" className="text-muted-foreground">
            正在比较 OpenAPI 契约…
          </p>
        )}
        {query.isError && (
          <div className="flex flex-wrap items-start gap-2">
            <p role="alert" className="text-warning wrap-anywhere">
              审阅加载失败 · {storyReadError(query.error)}
            </p>
            <Button
              size="xs"
              variant="outline"
              onClick={() => void query.refetch()}
            >
              重试
            </Button>
          </div>
        )}
        {query.data && <ContractReport contract={query.data.contract} />}
      </ReviewGroup>
      {counterexamples && (
        <ReviewGroup title="业务反例">{counterexamples}</ReviewGroup>
      )}
    </SheetBody>
  );
}

export function ChangeReviewPanel({
  onOpen,
  openingDocument,
  checkpoints = emptyCheckpoints,
  ...source
}: ChangeReviewProps) {
  const [open, setOpen] = useState(false);
  const options = useMemo(
    () => (open ? changeReviewBaselines(openingDocument, checkpoints) : []),
    [open, openingDocument, checkpoints],
  );
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (next) onOpen();
        setOpen(next);
      }}
    >
      <SheetTrigger asChild>
        <Button size="xs" variant="outline">
          <GitCompareArrows data-icon="inline-start" />
          变更与回归
        </Button>
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>变更与回归</SheetTitle>
          <SheetDescription>
            比较历史版本的业务影响、演练结果与交付契约。
          </SheetDescription>
        </SheetHeader>
        {open && <ChangeReviewBody {...source} options={options} />}
      </SheetContent>
    </Sheet>
  );
}
