import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { ArrowDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Badge, Button, cn } from '@evidence/desktop-ui-kit';
import type { DocumentCardField, StoryFieldHop } from '@evidence/model-core';
import { ReceiptSourceLabel } from './ValueProvenancePopover';

export type ObserveStoryTraceHop = (hop?: StoryFieldHop) => void;

const hopLabel = {
  check: '核对',
  reference: '来源',
  operand: '核算输入',
} satisfies Record<StoryFieldHop['kind'], string>;

const terminationLabel = {
  fixture: '已追至原始资料。',
  submitted: '已追至原始单据填写。',
  missingValue: '此处缺少可核对的示例值。',
  missingLink: '更早的依据尚未关联。',
  branchEnd: '此分支没有单独列出更早的依据。',
};

function traceTermination(hop: StoryFieldHop, next?: StoryFieldHop) {
  if (hop.value === '') return 'missingValue';
  if (next && next.depth > hop.depth) return;
  if (hop.origin === 'fixture' || hop.origin === 'submitted') return hop.origin;
  return 'missingLink';
}

function TraceHop({
  hop,
  position,
  termination,
  hasBranches,
  openSource,
}: {
  hop: StoryFieldHop;
  position: number;
  termination?: keyof typeof terminationLabel;
  hasBranches: boolean;
  openSource?: () => void;
}) {
  const ending =
    hasBranches && termination === 'missingLink' ? 'branchEnd' : termination;
  return (
    <li
      className={cn(
        'min-w-0 rounded-md border border-border bg-background px-3 py-2.5',
        hop.kind === 'check'
          ? 'border-s-4 border-s-warning'
          : 'border-s-4 border-s-primary',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {String(position).padStart(2, '0')}
        </span>
        <Badge
          variant={
            hop.kind === 'check'
              ? 'warning'
              : hop.kind === 'reference'
                ? 'info'
                : 'outline'
          }
        >
          {hopLabel[hop.kind]}
        </Badge>
        <span className="min-w-0 wrap-anywhere font-semibold">{hop.title}</span>
        {hop.origin === 'fixture' && <Badge variant="outline">原始资料</Badge>}
        {hasBranches && (
          <span className="text-xs text-muted-foreground">
            上游第 {hop.depth} 层
          </span>
        )}
      </div>
      <dl className="mt-2 grid gap-1 text-xs">
        <div className="flex flex-wrap items-baseline gap-x-2 wrap-anywhere">
          <dt className="text-muted-foreground">{hop.fieldLabel}</dt>
          <dd className="text-base font-semibold tabular-nums">
            {hop.value || '待补'}
          </dd>
        </div>
        {(hop.date || hop.referenceCode || hop.instanceLabel) && (
          <div className="flex flex-wrap gap-x-2 wrap-anywhere">
            <dt className="sr-only">单据信息</dt>
            <dd className="text-muted-foreground tabular-nums">
              {[hop.date, hop.referenceCode, hop.instanceLabel]
                .filter(Boolean)
                .join(' · ')}
            </dd>
          </div>
        )}
        {hop.ruleLabel && (
          <div className="flex flex-wrap gap-x-2 wrap-anywhere">
            <dt className="text-muted-foreground">
              {hop.kind === 'check' ? '核对规则' : '业务规则'}
            </dt>
            <dd className="font-medium">{hop.ruleLabel}</dd>
          </div>
        )}
        {hop.facts?.map(
          ({ label, value }, at) =>
            (label !== hop.fieldLabel || value !== hop.value) && (
              <div key={at} className="flex flex-wrap gap-x-2 wrap-anywhere">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value || '待补'}</dd>
              </div>
            ),
        )}
      </dl>
      {(ending || openSource) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          {ending && (
            <p
              className={cn(
                'text-xs',
                ending === 'missingValue' || ending === 'missingLink'
                  ? 'text-warning'
                  : 'text-muted-foreground',
              )}
            >
              {terminationLabel[ending]}
            </p>
          )}
          {openSource && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="ms-auto text-primary"
              aria-label={`查看原单据 · ${hop.title}`}
              onClick={openSource}
            >
              查看原单据
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

export function StoryAmountTrace({
  id,
  field,
  date,
  onClose,
  onTraceHop,
  sourceAction,
  onQuestion,
  onReviewAmount,
}: {
  id: string;
  field: DocumentCardField;
  date?: string;
  onClose: () => void;
  onTraceHop?: ObserveStoryTraceHop;
  sourceAction?: (hop: StoryFieldHop) => (() => void) | undefined;
  onQuestion?: (hop?: StoryFieldHop) => void;
  onReviewAmount?: () => void;
}) {
  const [position, setPosition] = useState(0);
  const [full, setFull] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const { trail } = field;
  const length = trail?.length ?? 0;
  const index = Math.min(position, Math.max(0, length - 1));
  const activeHop = trail?.[index];
  const hasBranches = trail?.some(({ depth }, at) => depth !== at + 1) ?? false;
  const activeTermination =
    activeHop && traceTermination(activeHop, trail?.[index + 1]);
  const missingBasis =
    !length ||
    (!full &&
      (activeTermination === 'missingValue' ||
        (!hasBranches && activeTermination === 'missingLink')));
  const renderHop = (hop: StoryFieldHop, at: number) => (
    <TraceHop
      key={at}
      hop={hop}
      position={at + 1}
      termination={traceTermination(hop, trail?.[at + 1])}
      hasBranches={hasBranches}
      openSource={sourceAction?.(hop)}
    />
  );
  const notify = useEffectEvent((hop?: StoryFieldHop) => onTraceHop?.(hop));
  useLayoutEffect(() => {
    heading.current?.focus();
  }, []);
  useEffect(() => {
    notify(activeHop);
  }, [activeHop]);
  useEffect(() => () => notify(undefined), []);

  return (
    <section
      id={id}
      aria-label="金额追溯依据"
      className="grid gap-3 border-b border-border bg-accent/25 px-3.5 py-3"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
        <div className="min-w-0">
          <h5
            ref={heading}
            id={headingId}
            tabIndex={-1}
            className="wrap-anywhere text-sm font-semibold focus-visible:outline-ring"
          >
            {field.label} · 追溯依据
          </h5>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-2 wrap-anywhere text-xs text-muted-foreground">
            本张单据
            <strong className="text-sm tabular-nums text-foreground">
              {field.value || '待补'}
            </strong>
            {date && <span className="tabular-nums">{date}</span>}
          </p>
        </div>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          aria-label="关闭追溯"
          onClick={onClose}
        >
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>
      {trail?.length ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t border-border pt-2">
            <p
              aria-live="polite"
              className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
            >
              <ArrowDown aria-hidden="true" className="size-3.5" />
              {full
                ? `完整依据链 · ${length} 跳`
                : `逐步追溯 · 第 ${index + 1} / ${length} 跳`}
            </p>
            {length > 1 && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setFull(!full)}
              >
                {full ? '逐步查看' : '查看完整依据链'}
              </Button>
            )}
          </div>
          {!full && length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="xs"
                variant="outline"
                aria-disabled={index === 0}
                className="aria-disabled:opacity-50"
                onClick={() => {
                  if (index > 0) setPosition(index - 1);
                }}
              >
                <ChevronLeft aria-hidden="true" data-icon="inline-start" />
                上一跳
              </Button>
              <Button
                type="button"
                size="xs"
                variant="outline"
                aria-disabled={index === length - 1}
                className="aria-disabled:opacity-50"
                onClick={() => {
                  if (index < length - 1) setPosition(index + 1);
                }}
              >
                下一跳
                <ChevronRight aria-hidden="true" data-icon="inline-end" />
              </Button>
            </div>
          )}
          <ol
            role="list"
            aria-labelledby={headingId}
            start={full ? 1 : index + 1}
            className="grid gap-2"
          >
            {full
              ? trail.map(renderHop)
              : activeHop && renderHop(activeHop, index)}
          </ol>
        </>
      ) : (
        <div className="grid gap-1 rounded-md border border-warning-border bg-warning-subtle px-3 py-2 text-xs">
          <p className="font-medium text-warning">
            当前示例尚无可追溯的上游依据。
          </p>
          {field.source && (
            <p className="text-muted-foreground">
              已记录直接来源 · <ReceiptSourceLabel source={field.source} />
            </p>
          )}
        </div>
      )}
      {(onQuestion || onReviewAmount) && (
        <div className="flex flex-wrap gap-1 border-t border-border pt-2">
          {onQuestion && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="text-primary"
              onClick={() => onQuestion(full ? undefined : activeHop)}
            >
              {missingBasis ? '询问缺失依据' : '核对所示依据'}
            </Button>
          )}
          {onReviewAmount && (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              className="text-primary"
              onClick={onReviewAmount}
            >
              审阅金额与质询
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
