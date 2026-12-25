import { useId, type ReactNode } from 'react';
import { Info } from 'lucide-react';
import {
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@evidence/desktop-ui-kit';
import type {
  DocumentCardField,
  DocumentCardFieldOrigin,
  StoryReceiptSource,
} from '@evidence/model-core';

export const originLabel: Record<DocumentCardFieldOrigin, string> = {
  submitted: '本张单据填写',
  derived: '按业务约定核算',
  referenced: '沿用前置单据',
};

export function ReceiptSourceLabel({
  source,
}: {
  source: StoryReceiptSource & { readonly fieldLabel?: string };
}) {
  return (
    <span className="wrap-anywhere">
      {[
        source.title,
        source.instanceLabel,
        source.referenceCode,
        source.fieldLabel,
        source.date,
      ]
        .filter(Boolean)
        .join(' · ')}
    </span>
  );
}

export function ReceiptCalculation({
  field,
  summarizeInputs = false,
}: {
  field: DocumentCardField;
  summarizeInputs?: boolean;
}) {
  const { derivation, label, value, unit } = field;
  if (!derivation) return null;
  const {
    ruleLabel,
    ruleDescription,
    formula,
    numericFormula,
    operands,
    filter,
  } = derivation;
  const details = summarizeInputs
    ? operands.filter(({ included }) => included === undefined)
    : operands;
  return (
    <div className="grid gap-2 wrap-anywhere">
      <div>
        <p className="font-medium text-foreground">{ruleLabel}</p>
        {ruleDescription && ruleDescription !== ruleLabel && (
          <p className="text-muted-foreground">{ruleDescription}</p>
        )}
      </div>
      {formula && <p>{formula}</p>}
      {filter && !summarizeInputs && (
        <p className="text-muted-foreground">纳入条件 · {filter}</p>
      )}
      {numericFormula && (
        <p className="rounded-md bg-surface px-2 py-1.5 tabular-nums text-foreground">
          {numericFormula}
          {field.isMoney && unit === 'CNY'
            ? '（金额以分计算）'
            : unit && `（${unit}）`}
        </p>
      )}
      {details.length > 0 && (
        <dl className="grid gap-1.5 border-s border-border ps-2.5">
          {details.map(
            ({ label, value, inputValue, source, included }, index) => (
              <div key={index} className="grid grid-cols-[1fr_auto] gap-x-2">
                <dt className="min-w-0 text-muted-foreground">{label}</dt>
                <dd className="text-end font-medium tabular-nums">
                  {value}
                  {inputValue && `（${inputValue}）`}
                </dd>
                {source && (
                  <dd className="col-span-2 text-muted-foreground">
                    <ReceiptSourceLabel source={source} />
                    {included !== undefined && (
                      <span
                        className={
                          included ? 'font-medium text-primary' : undefined
                        }
                      >
                        {included ? ' · 纳入本期' : ' · 未纳入本期'}
                      </span>
                    )}
                  </dd>
                )}
              </div>
            ),
          )}
        </dl>
      )}
      <p className="font-medium tabular-nums text-primary">
        {label} · {value}
      </p>
    </div>
  );
}

export function ValueProvenancePopover({
  field,
  children,
  onOpen,
}: {
  field: DocumentCardField;
  children?: ReactNode;
  onOpen?: () => void;
}) {
  const heading = useId();
  const { label, value, origin, explanation, source, unit } = field;
  return (
    <Popover
      onOpenChange={(open) => {
        if (open) onOpen?.();
      }}
    >
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="xs"
          variant="ghost"
          aria-label={`查看${label}的数值来源`}
          className="size-6 p-0 text-muted-foreground hover:text-foreground"
        >
          {children ?? <Info aria-hidden="true" className="size-3.5" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        aria-labelledby={heading}
        className="max-h-[var(--radix-popover-content-available-height)] w-80 max-w-[calc(100vw-2rem)] space-y-2 overflow-y-auto text-xs"
        align="end"
      >
        <h5 id={heading} className="font-semibold text-foreground">
          {label} · {originLabel[origin]}
        </h5>
        {field.derivation ? (
          <ReceiptCalculation field={field} />
        ) : (
          <>
            <p className="wrap-anywhere font-medium tabular-nums text-foreground">
              {value || '（空字符串）'}
            </p>
            {explanation && (
              <p className="wrap-anywhere text-muted-foreground">
                {explanation}
              </p>
            )}
            {source && (
              <p className="text-muted-foreground">
                <ReceiptSourceLabel source={source} />
              </p>
            )}
            {unit && <p className="text-muted-foreground">计量单位 · {unit}</p>}
          </>
        )}
      </PopoverContent>
    </Popover>
  );
}
