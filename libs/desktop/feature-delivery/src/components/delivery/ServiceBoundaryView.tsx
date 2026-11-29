import type {
  DeliveryReviewRoute,
  LiveDeliveryPreview,
} from '@evidence-poc/desktop-contracts/delivery';
import type { DeliveryPreviewService } from '@evidence-poc/desktop-contracts/projects';

const kinds: Record<DeliveryPreviewService['kind'], string> = {
  channel: '渠道前置',
  fulfillment: '核心履约',
  domain: '领域计算',
  capability: '能力支撑',
};
const modes: Record<string, string> = {
  sync: '请求与响应',
  async: '异步结果',
  reference: '模型引用',
};

export function ServiceBoundaryView({
  analysis,
  onSelectRoute,
}: {
  analysis: LiveDeliveryPreview;
  onSelectRoute: (id: string) => void;
}) {
  const { preview } = analysis;
  const byService = new Map<string, DeliveryReviewRoute[]>();
  for (const route of analysis.reviewRoutes) {
    const group = byService.get(route.serviceId) ?? [];
    group.push(route);
    byService.set(route.serviceId, group);
  }
  return (
    <div className="min-h-0 flex-1 overflow-auto overscroll-contain p-4 text-xs [overflow-wrap:anywhere] xl:p-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-4">
        <section className="rounded-lg border border-workbench-border bg-white p-4">
          <h2 className="mb-3 text-sm font-semibold">
            服务边界（{preview.services.length}）
          </h2>
          {preview.services.length ? (
            <table className="w-full text-left">
              <thead className="text-workbench-muted">
                <tr>
                  {['服务', '类型', '上下文', '接口', '说明'].map((label) => (
                    <th key={label} scope="col" className="pb-2 pe-3">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.services.map((service) => (
                  <tr
                    key={service.id}
                    className="border-t border-workbench-border align-top [&>td]:py-2 [&>td]:pe-3"
                  >
                    <th scope="row" className="py-2 pe-3">
                      {service.name}
                    </th>
                    <td>{kinds[service.kind]}</td>
                    <td>
                      <code>{service.contextRef}</code>
                    </td>
                    <td>
                      <details>
                        <summary className="cursor-pointer">
                          {service.routeCount} 条接口
                        </summary>
                        <ul className="mt-2 flex flex-col gap-2">
                          {(byService.get(service.id) ?? []).map((route) => (
                            <li key={route.id}>
                              <button
                                type="button"
                                className="text-left text-evidence-accent hover:underline"
                                onClick={() => onSelectRoute(route.id)}
                              >
                                <code>
                                  {route.method} {route.path}
                                </code>
                                <span className="block">{route.summary}</span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </details>
                      <code className="text-[11px] text-workbench-muted">
                        {service.routePrefixes.join(' · ')}
                      </code>
                    </td>
                    <td>{service.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>尚无服务边界。</p>
          )}
        </section>
        <section className="rounded-lg border border-workbench-border bg-white p-4">
          <h2 className="mb-2 text-sm font-semibold">
            跨边界关系（{preview.links.length}）
          </h2>
          {preview.links.length ? (
            <ul className="divide-y divide-workbench-border">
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
        <section className="rounded-lg border border-workbench-border bg-white p-4">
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
