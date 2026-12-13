import type {
  DeliveryReviewRoute,
  LiveDeliveryPreview,
} from '@evidence/desktop-contracts/delivery';
import type { DeliveryPreview } from '@evidence/desktop-contracts/projects';
import { Badge } from '@evidence/desktop-ui-kit';

const kinds: Record<DeliveryPreview['contexts'][number]['kind'], string> = {
  channel: '渠道前置',
  fulfillment: '核心履约',
  domain: '领域资源',
  capability: '能力支撑',
};
const modes: Record<string, string> = {
  sync: '请求与响应',
  async: '异步结果',
  reference: '模型引用',
};
const purposes: Record<DeliveryReviewRoute['purpose'], string> = {
  read: '查询',
  create: '创建',
  update: '更新',
  replace: '替换',
  delete: '删除',
  open: '征询',
  propose: '提案',
  sign: '签约',
  request: '履约',
  confirm: '确认',
  compensate: '补偿',
  escalate: '升级',
};

export function ContextBoundaryView({
  analysis,
  onSelectRoute,
}: {
  analysis: LiveDeliveryPreview;
  onSelectRoute: (id: string) => void;
}) {
  const { preview } = analysis;
  const contexts = [
    ...preview.contexts.filter(({ kind }) => kind === 'domain'),
    ...preview.contexts.filter(({ kind }) => kind !== 'domain'),
  ];
  const names = new Map(contexts.map(({ id, name }) => [id, name]));
  const byContext = new Map<string, DeliveryReviewRoute[]>();
  for (const route of analysis.reviewRoutes) {
    const group = byContext.get(route.contextRef) ?? [];
    group.push(route);
    byContext.set(route.contextRef, group);
  }
  return (
    <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-4 text-xs [overflow-wrap:anywhere] @min-[60rem]/delivery-main:p-6">
      <div className="mx-auto flex max-w-screen-2xl flex-col gap-4">
        <section>
          <h2 className="mb-3 text-base font-semibold">
            上下文边界与接口归属（{contexts.length}）
          </h2>
          {contexts.length ? (
            <ul className="grid items-start gap-4 @min-[40rem]/delivery-main:grid-cols-2">
              {contexts.map((context) => (
                <li
                  key={context.id}
                  className="flex min-w-0 flex-col gap-2.5 rounded-lg border border-border bg-surface p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{context.name}</h3>
                    <Badge
                      variant={
                        context.kind === 'domain' ? 'participant' : 'outline'
                      }
                    >
                      {kinds[context.kind]}
                    </Badge>
                  </div>
                  <p className="text-secondary-foreground">{context.notes}</p>
                  <p className="text-[11px] text-muted-foreground">
                    <code>{context.id}</code>
                    {context.routePrefixes.length ? (
                      <>
                        {' '}
                        · <code>{context.routePrefixes.join(' · ')}</code>
                      </>
                    ) : null}
                  </p>
                  {context.routeCount ? (
                    <details>
                      <summary className="cursor-pointer font-medium">
                        {context.routeCount} 条接口
                      </summary>
                      <ul className="mt-2 divide-y divide-border rounded-md border border-border">
                        {(byContext.get(context.id) ?? []).map((route) => (
                          <li key={route.id}>
                            <button
                              type="button"
                              className="flex w-full min-w-0 items-start justify-between gap-2 px-3 py-2 text-start hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                              onClick={() => onSelectRoute(route.id)}
                            >
                              <span className="flex min-w-0 flex-col gap-1">
                                <code className="font-medium">
                                  {route.method} {route.path}
                                </code>
                                <span className="text-secondary-foreground">
                                  {route.summary}
                                </span>
                                {route.method === 'POST' &&
                                route.anchorEntityLabel ? (
                                  <span className="text-domain-participant">
                                    锚定 · {route.anchorEntityLabel}
                                  </span>
                                ) : null}
                              </span>
                              <span className="flex shrink-0 items-center gap-2">
                                <Badge variant="outline">
                                  {purposes[route.purpose]}
                                </Badge>
                                <span className="whitespace-nowrap text-primary">
                                  定位 <span aria-hidden="true">→</span>
                                </span>
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    </details>
                  ) : (
                    <p className="text-muted-foreground">0 条接口</p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p>尚无上下文边界。</p>
          )}
        </section>
        <section className="rounded-lg border border-border bg-surface p-4">
          <h2 className="mb-2 text-sm font-semibold">
            跨边界关系（{preview.links.length}）
          </h2>
          {preview.links.length ? (
            <ul className="divide-y divide-border">
              {preview.links.map((link) => (
                <li key={link.id} className="py-1.5">
                  {names.get(link.from) ?? link.from} →{' '}
                  {names.get(link.to) ?? link.to} · {link.label} ·{' '}
                  {modes[link.mode] ?? link.mode}
                </li>
              ))}
            </ul>
          ) : (
            <p>尚无已建模的跨边界关系。</p>
          )}
        </section>
        <section className="rounded-lg border border-border bg-surface p-4">
          <h2 className="mb-2 text-sm font-semibold">
            尚未闭环的能力（{preview.limitations.length}）
          </h2>
          {preview.limitations.length ? (
            <ul className="list-disc ps-4">
              {preview.limitations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p>没有未闭环项。</p>
          )}
        </section>
      </div>
    </div>
  );
}
