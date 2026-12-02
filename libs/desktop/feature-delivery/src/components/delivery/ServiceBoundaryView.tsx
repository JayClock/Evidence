import type {
  DeliveryReviewRoute,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import type { DeliveryPreviewService } from '@evidence-poc/desktop-contracts/projects';
import { Badge } from '@evidence-poc/desktop-ui-kit';

const kinds: Record<DeliveryPreviewService['kind'], string> = {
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
  register: '建档',
  read: '查询',
  open: '征询',
  propose: '提案',
  sign: '签约',
  request: '履约',
  confirm: '确认',
  compensate: '补偿',
  escalate: '升级',
};

export function ServiceBoundaryView({
  analysis,
  onSelectRoute,
}: {
  analysis: LiveDeliveryPreview;
  onSelectRoute: (id: string) => void;
}) {
  const { preview } = analysis;
  const services = [
    ...preview.services.filter(({ kind }) => kind === 'domain'),
    ...preview.services.filter(({ kind }) => kind !== 'domain'),
  ];
  const byService = new Map<string, DeliveryReviewRoute[]>();
  for (const route of analysis.reviewRoutes) {
    const group = byService.get(route.serviceId) ?? [];
    group.push(route);
    byService.set(route.serviceId, group);
  }
  return (
    <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-4 text-xs [overflow-wrap:anywhere] xl:p-6">
      <div className="mx-auto flex max-w-screen-2xl flex-col gap-4">
        <section>
          <h2 className="mb-3 text-base font-semibold">
            服务边界与接口归属（{services.length}）
          </h2>
          {services.length ? (
            <ul className="grid items-start gap-4 lg:grid-cols-2">
              {services.map((service) => (
                <li
                  key={service.id}
                  className="flex min-w-0 flex-col gap-2.5 rounded-lg border border-border bg-surface p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{service.name}</h3>
                    <Badge
                      variant={
                        service.kind === 'domain' ? 'participant' : 'outline'
                      }
                    >
                      {kinds[service.kind]}
                    </Badge>
                  </div>
                  <p className="text-secondary-foreground">{service.notes}</p>
                  <p className="text-[11px] text-muted-foreground">
                    <code>{service.contextRef}</code>
                    {service.routePrefixes.length ? (
                      <>
                        {' '}
                        · <code>{service.routePrefixes.join(' · ')}</code>
                      </>
                    ) : null}
                  </p>
                  {service.routeCount ? (
                    <details>
                      <summary className="cursor-pointer font-medium">
                        {service.routeCount} 条接口
                      </summary>
                      <ul className="mt-2 divide-y divide-border rounded-md border border-border">
                        {(byService.get(service.id) ?? []).map((route) => (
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
                                {route.purpose === 'open' &&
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
            <p>尚无服务边界。</p>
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
                  {link.from} → {link.to} · {link.label} ·{' '}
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
