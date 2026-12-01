import {
  Badge,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence-poc/desktop-ui-kit';
import { useState } from 'react';
import type { AttributeAST } from '@evidence-poc/evidence-schema';
import {
  translateBusinessFormula,
  type CelCandidate,
} from '@evidence-poc/evidence-cel';
import { CelCodeMirrorViewer } from './CelCodeMirrorViewer';

export interface CelFormulaBarProps {
  entityLabel: string;
  /** Selected field; null until the ledger has a row to point at. */
  attribute: AttributeAST | null;
  /** Current expression of the attribute's derivation rule, when it has one. */
  ruleExpression: string | null;
  candidates: readonly CelCandidate[];
}

/** The selected field’s business formula and highlighted CEL source. */
export const CelFormulaBar = ({
  entityLabel,
  attribute,
  ruleExpression,
  candidates,
}: CelFormulaBarProps) => {
  const [sourceMode, setSourceMode] = useState(false);
  const formula =
    ruleExpression === null
      ? null
      : translateBusinessFormula(ruleExpression, candidates);
  if (attribute === null) {
    return (
      <div className="flex h-9 items-center gap-2 border-b border-border bg-muted px-3 text-[11px] text-muted-foreground">
        <span className="font-mono font-semibold text-muted-foreground">
          fx
        </span>
        <span>没有可查看的属性。</span>
      </div>
    );
  }

  return (
    <div className="border-b border-border bg-surface">
      <div className="flex items-start gap-2 px-3 py-1.5">
        <div className="flex min-w-0 max-w-[45%] items-center gap-1.5 pt-1">
          <span className="font-mono text-[12px] font-semibold text-primary">
            fx
          </span>
          <Badge variant="secondary" className="wrap-anywhere font-mono">
            {entityLabel}.{attribute.label}
          </Badge>
          <span className="text-[11px] text-muted-foreground">=</span>
        </div>

        <div className="min-w-0 flex-1">
          {ruleExpression !== null ? (
            <>
              <ToggleGroup
                type="single"
                aria-label="公式视图"
                className="mb-1"
                value={
                  !sourceMode && formula?.supported ? 'business' : 'source'
                }
                onValueChange={(value) => {
                  if (value) setSourceMode(value === 'source');
                }}
              >
                <ToggleGroupItem
                  value="business"
                  disabled={!formula?.supported}
                >
                  业务公式
                </ToggleGroupItem>
                <ToggleGroupItem value="source">CEL 源码</ToggleGroupItem>
              </ToggleGroup>
              {formula?.supported === false ? (
                <p className="text-[11px] text-muted-foreground">
                  {formula.reason}
                </p>
              ) : null}
              {!sourceMode && formula?.supported === true ? (
                <p className="wrap-anywhere whitespace-pre-wrap rounded border border-border bg-background p-2 text-[11px]">
                  {formula.tokens.map((token) => token.label).join('')}
                </p>
              ) : (
                <CelCodeMirrorViewer
                  value={ruleExpression}
                  candidates={candidates}
                  ariaLabel={`${attribute.name} 公式栏`}
                />
              )}
            </>
          ) : (
            <p className="rounded border border-dashed border-border bg-muted px-2 py-1 text-[10px] text-muted-foreground">
              {attribute.derivedByRuleRef === undefined
                ? '未声明派生规则。'
                : `派生规则未解析 · ${attribute.derivedByRuleRef}`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
