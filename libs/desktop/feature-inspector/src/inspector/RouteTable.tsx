import type { ReactNode } from 'react';
import type { DeliveryCandidateRoute } from '@evidence-poc/desktop-contracts/delivery';
import { Badge, cn } from '@evidence-poc/desktop-ui-kit';

export const routeCell = 'px-2 py-1.5 align-top wrap-anywhere';

type RouteColumn = { label: string; width: string };

export function RouteTable({
  columns,
  label,
  showHeaders = true,
  children,
}: {
  columns: readonly RouteColumn[];
  label?: string;
  showHeaders?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface">
      <table
        aria-label={label}
        className="w-full table-fixed border-collapse text-xs"
      >
        <colgroup>
          {columns.map(({ label, width }) => (
            <col key={label} className={width} />
          ))}
        </colgroup>
        {showHeaders && (
          <thead className="bg-background text-muted-foreground">
            <tr>
              {columns.map(({ label }) => (
                <th
                  key={label}
                  scope="col"
                  className={cn(routeCell, 'text-left font-medium')}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
        )}
        {children}
      </table>
    </div>
  );
}

const endpointColumns = [
  { label: '方式', width: 'w-[18%]' },
  { label: '路径', width: 'w-[56%]' },
  { label: '角色 / 导出', width: 'w-[26%]' },
];

function routeOrder(route: DeliveryCandidateRoute) {
  if (route.method === 'POST') return 2;
  return route.responseShape === 'collection' ? 0 : 1;
}

export function EndpointTable({
  routes,
}: {
  routes: readonly DeliveryCandidateRoute[];
}) {
  return (
    <RouteTable columns={endpointColumns}>
      <tbody>
        {routes
          .toSorted((left, right) => routeOrder(left) - routeOrder(right))
          .map((route) => (
            <tr
              key={route.id}
              className={cn(
                'border-t border-border',
                !route.selected && 'text-muted-foreground opacity-80',
              )}
            >
              <td className={routeCell}>
                <Badge variant={route.method === 'POST' ? 'info' : 'outline'}>
                  {route.method}
                </Badge>
              </td>
              <td className={routeCell}>
                <code>{route.path}</code>
              </td>
              <td className={routeCell}>
                <div className="flex flex-col items-start gap-0.5">
                  <span>
                    {route.method === 'POST'
                      ? '创建 · 写入'
                      : route.responseShape === 'collection'
                        ? '主查询 · 列表'
                        : '详情 · 单条'}
                  </span>
                  {route.allowedRoleLabels.length > 0 && (
                    <span className="text-muted-foreground">
                      {route.allowedRoleLabels.join('、')}
                    </span>
                  )}
                  {!route.selected && <Badge variant="outline">未导出</Badge>}
                </div>
              </td>
            </tr>
          ))}
      </tbody>
    </RouteTable>
  );
}
