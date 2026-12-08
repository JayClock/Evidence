import type { ApiNetworkNode } from '@evidence-poc/evidence-api/delivery';
import type { ReactNode, Ref } from 'react';
import type { DeliveryCandidateRoute } from '@evidence-poc/desktop-contracts/delivery';
import {
  Badge,
  Button,
  cn,
  httpMethodStyle,
} from '@evidence-poc/desktop-ui-kit';

export const routeCell = 'px-2 py-1.5 align-top wrap-anywhere';

type RouteColumn = { label: string; width: string };

export function specColumns([first, second, third]: readonly [
  string,
  string,
  string,
]): RouteColumn[] {
  return [
    { label: first, width: 'w-[22%]' },
    { label: second, width: 'w-[36%]' },
    { label: third, width: 'w-[42%]' },
  ];
}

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
          <thead className="bg-muted/50 text-[11px] text-muted-foreground">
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

export function JsonExample({ label, body }: { label: string; body: unknown }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <p className="font-medium text-secondary-foreground">{label}</p>
      {body === undefined ? (
        <p className="text-muted-foreground">暂无样例报文</p>
      ) : (
        <pre
          role="region"
          aria-label={label}
          tabIndex={0}
          className="max-h-48 overflow-auto overscroll-contain rounded-md bg-code-surface p-2 text-[11px] wrap-anywhere whitespace-pre-wrap text-code-foreground ring-1 ring-white/10 ring-inset"
        >
          <code>{JSON.stringify(body, null, 2)}</code>
        </pre>
      )}
    </div>
  );
}

export const routeButton =
  'h-auto min-h-6 max-w-full wrap-anywhere whitespace-normal';

export function StageHeader({
  title,
  route,
  action,
  highlighted,
}: {
  title?: string;
  route?: DeliveryCandidateRoute;
  action?: ReactNode;
  highlighted?: boolean;
}) {
  const content = (
    <>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
          {title && <h4 className="font-semibold">{title}</h4>}
          {action}
        </div>
      )}
      {route && (
        <p className="font-mono">
          <Badge
            className="font-mono font-semibold"
            style={httpMethodStyle(route.method)}
          >
            {route.method}
          </Badge>{' '}
          <code
            className={
              route.selected
                ? 'text-secondary-foreground'
                : 'text-muted-foreground'
            }
          >
            {route.path}
          </code>
          {!route.selected && (
            <Badge variant="outline" className="ms-1">
              未导出
            </Badge>
          )}
        </p>
      )}
    </>
  );
  const Cell = title ? 'th' : 'td';
  return (
    <tr
      className={cn(
        'border-t border-border',
        highlighted ? 'bg-dev-subtle/70' : 'bg-muted/50',
      )}
    >
      <Cell
        colSpan={3}
        scope={title ? 'rowgroup' : undefined}
        className={cn(routeCell, 'text-left font-normal')}
      >
        {content}
      </Cell>
    </tr>
  );
}

export function FullRow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <tr className="border-t border-border">
      <td colSpan={3} className={cn(routeCell, className)}>
        {children}
      </td>
    </tr>
  );
}

export function DisclosureRow({
  open,
  onToggle,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <FullRow className="bg-muted/30 px-1 py-0">
      <Button
        type="button"
        variant="ghost"
        size="xs"
        aria-expanded={open}
        className={cn(routeButton, 'w-full justify-start text-left')}
        onClick={onToggle}
      >
        {children} <span aria-hidden="true">{open ? '▴' : '▾'}</span>
      </Button>
    </FullRow>
  );
}

export function SpecRow({
  owner,
  variant = 'outline',
  field,
  sample,
  value,
  rule,
  attributeName,
  selectedRow,
  className,
}: {
  owner: string;
  variant?: 'outline' | 'info' | 'success' | 'warning' | 'secondary';
  field: ReactNode;
  sample?: unknown;
  value?: ReactNode;
  rule?: ReactNode;
  attributeName?: string;
  selectedRow?: Ref<HTMLTableRowElement>;
  className?: string;
}) {
  const example = JSON.stringify(sample);
  return (
    <tr
      ref={selectedRow}
      data-attribute-name={attributeName}
      aria-current={selectedRow ? true : undefined}
      className={cn(
        'border-t border-border',
        selectedRow && 'bg-accent',
        className,
      )}
    >
      <td className={routeCell}>
        <Badge variant={variant} className="max-w-full whitespace-normal">
          {owner}
        </Badge>
      </td>
      <td className={routeCell}>{field}</td>
      <td className={routeCell}>
        {value ?? (example !== undefined && <code>{example}</code>)}
        {rule && <div className="text-muted-foreground">{rule}</div>}
      </td>
    </tr>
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

export interface RouteConnectivity {
  node: ApiNetworkNode;
  broken: boolean;
  messages: readonly string[];
}

export function EndpointTable({
  label,
  routes,
  connectivity,
}: {
  label?: string;
  routes: readonly DeliveryCandidateRoute[];
  connectivity?: ReadonlyMap<string, RouteConnectivity>;
}) {
  return (
    <RouteTable columns={endpointColumns} label={label}>
      <tbody>
        {routes
          .toSorted((left, right) => routeOrder(left) - routeOrder(right))
          .map((route) => {
            const health = connectivity?.get(route.id);
            return (
              <tr
                key={route.id}
                className={cn(
                  'border-t border-border',
                  !route.selected && 'text-muted-foreground',
                )}
              >
                <td className={routeCell}>
                  <Badge
                    className="font-mono font-semibold"
                    style={httpMethodStyle(route.method)}
                  >
                    {route.method}
                  </Badge>
                </td>
                <td className={routeCell}>
                  <code>{route.path}</code>
                  {health?.messages.length ? (
                    <ul className="mt-1 space-y-1 text-muted-foreground">
                      {[...new Set(health.messages)].map((message) => (
                        <li key={message}>{message}</li>
                      ))}
                    </ul>
                  ) : null}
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
                    {health ? (
                      <>
                        {health.node.isEntrypoint && (
                          <Badge variant="info">入口</Badge>
                        )}
                        {health.broken && (
                          <Badge variant="destructive">断链</Badge>
                        )}
                        <Badge
                          variant={
                            health.node.pruned
                              ? 'outline'
                              : health.node.reachable
                                ? 'success'
                                : 'destructive'
                          }
                        >
                          {health.node.pruned
                            ? '已裁剪'
                            : health.node.reachable
                              ? '可达'
                              : '不可达'}
                        </Badge>
                      </>
                    ) : !route.selected ? (
                      <Badge variant="outline">未导出</Badge>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
      </tbody>
    </RouteTable>
  );
}
