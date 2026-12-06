import { Badge, Button } from '@evidence-poc/desktop-ui-kit';
import {
  groupRouteNegativeCases,
  negativeErrorCode,
  type RouteNegativeCase,
} from '../../model/routeNegativeCases';
import { ExampleBody } from './ExampleBody';

function CaseLabel({ item }: { item: RouteNegativeCase }) {
  const code = negativeErrorCode(item);
  return (
    <>
      <Badge variant={item.origin === 'authored' ? 'warning' : 'info'}>
        {item.origin === 'authored' ? '业务反例' : '自动派生'}
      </Badge>{' '}
      <span>{item.title}</span>{' '}
      {code ? <code className="text-muted-foreground">{code}</code> : null}
    </>
  );
}

export function NegativeCaseEvidence({
  item,
  stale,
}: {
  item: RouteNegativeCase;
  stale: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 wrap-anywhere">
      <div className="flex flex-wrap items-center gap-1.5">
        <CaseLabel item={item} />
      </div>
      {item.origin === 'authored' ? (
        <>
          {item.forkAnchor ? (
            <p className="text-muted-foreground">{item.forkAnchor}</p>
          ) : null}
          {item.narration ? (
            <p className="whitespace-pre-wrap">{item.narration}</p>
          ) : null}
        </>
      ) : null}
      <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1">
        <dt>预期状态</dt>
        <dd>HTTP {item.status}</dd>
        {item.actingRoleLabel ? (
          <>
            <dt>模拟角色</dt>
            <dd>{item.actingRoleLabel}</dd>
          </>
        ) : null}
        {item.origin === 'derived' ? (
          <>
            <dt>复用前置步骤</dt>
            <dd>{item.reusedSteps.length} 步</dd>
          </>
        ) : null}
      </dl>
      {item.origin === 'derived' && item.reusedSteps.length > 0 ? (
        <details className="rounded-md border border-border px-2 py-1.5">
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
      {item.requestBody !== undefined ? (
        <ExampleBody label="请求体" body={item.requestBody} stale={stale} />
      ) : null}
      {item.responseBody !== undefined ? (
        <ExampleBody
          label="预期 ErrorResponse"
          body={item.responseBody}
          stale={stale}
        />
      ) : item.origin === 'authored' &&
        item.assertions &&
        Object.keys(item.assertions).length ? (
        <ExampleBody
          label="拒绝响应断言"
          body={item.assertions}
          stale={stale}
        />
      ) : (
        <p className="text-muted-foreground">该场景未声明响应体。</p>
      )}
    </div>
  );
}

export function RouteNegativeChecks({
  cases,
  selectedId,
  onSelect,
  stale,
}: {
  cases: readonly RouteNegativeCase[];
  selectedId?: string | undefined;
  onSelect?: ((id: string) => void) | undefined;
  stale: boolean;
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
                {onSelect ? (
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
                ) : (
                  <details className="rounded-md border border-border px-2 py-1.5">
                    <summary className="cursor-pointer focus-visible:outline-2 focus-visible:outline-ring">
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <CaseLabel item={item} />
                      </span>
                    </summary>
                    <div className="mt-2">
                      <NegativeCaseEvidence item={item} stale={stale} />
                    </div>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
