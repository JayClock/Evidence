import { ViewportPortal } from '@xyflow/react';
import type { Rect } from '@evidence/canvas-interaction';
import type { EntityAST } from '@evidence/schema';
import type { CardSummary } from '../../cardSummary';
import { CATEGORY_TOKENS, entityKindLabel } from '../../colors';

const RULE_LIMIT = 4;

export function NodeXRayPopover({
  entity,
  summary,
  box,
  selected,
}: {
  entity: EntityAST;
  summary: CardSummary;
  box: Rect;
  selected: boolean;
}) {
  return (
    <ViewportPortal>
      {/* World coordinates keep this overlay out of React Flow's measured nodes. */}
      <section
        data-node-xray={entity.id}
        data-evidence-capture-hide=""
        aria-label={`${entity.label}的 Schema 预览`}
        tabIndex={selected ? 0 : undefined}
        className={`nodrag nopan nowheel absolute z-30 w-64 max-h-72 overflow-auto overscroll-contain rounded-lg border border-border bg-surface p-3 text-[11px] leading-snug text-foreground shadow-lg ${selected ? 'pointer-events-auto select-text focus-visible:outline-2 focus-visible:outline-primary' : 'pointer-events-none'}`}
        style={{ left: box.x, top: box.y + box.height + 6 }}
      >
        <header className="space-y-1 border-b border-border pb-2">
          <p className="font-semibold">
            {CATEGORY_TOKENS[entity.category].label} · {entityKindLabel(entity)}
          </p>
          <p className="font-mono wrap-anywhere text-muted-foreground">
            {entity.id}
          </p>
        </header>
        <p className="mt-2 font-semibold">属性契约</p>
        {summary.totalAttributes === 0 ? (
          <p className="text-muted-foreground">无字段</p>
        ) : (
          <ul className="divide-y divide-border font-mono tabular-nums">
            {summary.attributes.map((attribute) => (
              <li
                key={attribute.name}
                className="flex items-baseline gap-1 py-1"
              >
                <span
                  className="min-w-0 flex-1 wrap-anywhere"
                  title={attribute.label}
                >
                  {attribute.name}
                </span>
                <span className="text-muted-foreground">
                  {attribute.valueType ?? '未声明'}
                </span>
                {attribute.key && (
                  <span role="img" aria-label="核心要素" title="核心要素">
                    ◆
                  </span>
                )}
                {attribute.derived && (
                  <span role="img" aria-label="派生字段" title="按公式计算">
                    🔒
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {summary.rules.length > 0 && (
          <>
            <p className="mt-2 font-semibold">关联业务规则</p>
            <ul className="list-inside list-disc wrap-anywhere text-muted-foreground">
              {summary.rules.slice(0, RULE_LIMIT).map((rule, i) => (
                <li key={i}>{rule}</li>
              ))}
            </ul>
            {summary.rules.length > RULE_LIMIT && (
              <p className="text-muted-foreground">
                另有 {summary.rules.length - RULE_LIMIT} 条规则
              </p>
            )}
          </>
        )}
      </section>
    </ViewportPortal>
  );
}
