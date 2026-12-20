import { Badge, Button } from '@evidence/desktop-ui-kit';
import {
  groupRouteNegativeCases,
  type RouteNegativeCase,
} from '@evidence/acceptance-compiler';
import { ExampleBody } from './ExampleBody';

function CaseLabel({ item }: { item: RouteNegativeCase }) {
  const code = item.responseBody?.code;
  return (
    <>
      <Badge
        variant={item.origin === 'rule_counterexample' ? 'warning' : 'info'}
      >
        {item.origin === 'rule_counterexample' ? '规则反例' : '自动派生'}
      </Badge>{' '}
      <span>{item.title}</span>{' '}
      {code ? <code className="text-muted-foreground">{code}</code> : null}
    </>
  );
}

export function NegativeCaseEvidence({
  item,
  stale,
  prerequisitesExpanded,
  onPrerequisitesExpanded,
}: {
  item: RouteNegativeCase;
  stale: boolean;
  prerequisitesExpanded?: boolean;
  onPrerequisitesExpanded?: (expanded: boolean) => void;
}) {
  const source =
    item.origin === 'rule_counterexample'
      ? item.counterexample
      : item.derivation;
  const rule =
    item.origin === 'rule_counterexample'
      ? item.counterexample?.ruleRef
      : item.derivation?.rule;
  return (
    <div className="flex min-w-0 flex-col gap-3 wrap-anywhere">
      <div className="flex flex-wrap items-center gap-1.5">
        <CaseLabel item={item} />
      </div>
      {source?.sourceStepRef && (
        <p className="text-muted-foreground">
          <code>{rule}</code> · <code>{source.sourceStepRef}</code>
        </p>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
        <dt>预期状态</dt>
        <dd>HTTP {item.status}</dd>
        <dt>模拟角色</dt>
        <dd>{item.actingRoleLabel}</dd>
        <dt>复用前置步骤</dt>
        <dd>{item.reusedSteps.length} 步</dd>
      </dl>
      {item.reusedSteps.length > 0 ? (
        <details
          open={prerequisitesExpanded}
          onToggle={(event) => {
            const { open } = event.currentTarget;
            if (open !== prerequisitesExpanded) onPrerequisitesExpanded?.(open);
          }}
          className="rounded-md border border-border px-2 py-1.5"
        >
          <summary className="cursor-pointer font-medium focus-visible:outline-2 focus-visible:outline-ring">
            查看前置步骤
          </summary>
          <ol className="mt-1.5 flex list-decimal flex-col gap-1 ps-5">
            {item.reusedSteps.map(({ ref, summary, method, path }) => (
              <li key={ref}>
                {summary}{' '}
                <code className="text-muted-foreground">
                  {method} {path}
                </code>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
      <ExampleBody label="请求体" body={item.requestBody} stale={stale} />
      <ExampleBody
        label="预期 ProblemDetails"
        body={item.responseBody}
        stale={stale}
      />
      {item.assertions &&
      Object.keys(item.assertions).some((path) => path !== '$.code') ? (
        <ExampleBody
          label="拒绝响应断言"
          body={item.assertions}
          stale={stale}
        />
      ) : null}
    </div>
  );
}

export function RouteNegativeChecks({
  cases,
  selectedId,
  onSelect,
}: {
  cases: readonly RouteNegativeCase[];
  selectedId?: string | undefined;
  onSelect: (id: string) => void;
}) {
  if (!cases.length)
    return <p className="text-muted-foreground">该接口暂无异常校验。</p>;
  return (
    <div className="flex flex-col gap-3">
      {groupRouteNegativeCases(cases).map(({ status, label, items }) => (
        <div key={status} className="flex flex-col gap-1.5">
          <h4 className="font-semibold text-secondary-foreground">{label}</h4>
          <ul className="flex flex-col gap-1.5">
            {items.map((item) => (
              <li key={item.id}>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  aria-pressed={selectedId === item.id}
                  className="h-auto min-h-6 w-full flex-wrap justify-start text-left whitespace-normal aria-pressed:border-primary aria-pressed:bg-accent"
                  onClick={() => onSelect(item.id)}
                >
                  <CaseLabel item={item} />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
