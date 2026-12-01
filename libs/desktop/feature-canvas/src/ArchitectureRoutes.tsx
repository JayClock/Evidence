import { Badge, cn } from '@evidence-poc/desktop-ui-kit';
import type { ArchitectureRoute } from '@evidence-poc/evidence-canvas-interaction';

const routeCaption = ({ method, path, exposure }: ArchitectureRoute) =>
  `${exposure === 'internal' ? '内部' : '对外'} · ${method} ${path}`;

export const ArchitectureRoutes = ({
  routes,
  stale,
  compact,
  reservePartyBadge,
}: {
  routes: readonly ArchitectureRoute[];
  stale: boolean;
  compact: boolean;
  reservePartyBadge: boolean;
}) => {
  const primary = routes.find(({ method }) => method === 'POST') ?? routes[0];
  if (compact) {
    if (!primary && !stale) return null;
    return (
      <Badge
        variant="outline"
        data-architecture-routes="compact"
        className={cn(
          'absolute right-1 bottom-1 gap-0.5 font-mono text-[8px] leading-3',
          reservePartyBadge ? 'max-w-[48%]' : 'max-w-[calc(100%-8px)]',
        )}
        title={[
          ...(stale ? ['API 草稿待刷新'] : []),
          ...routes.map(routeCaption),
        ].join('\n')}
      >
        <span className="min-w-0 truncate">
          {primary ? routeCaption(primary) : 'API 待刷新'}
        </span>
        {routes.length > 1 ? <span>+{routes.length - 1}</span> : null}
      </Badge>
    );
  }

  return (
    <div
      data-architecture-routes="full"
      className="min-w-0 shrink-0 px-2 pb-1 text-[9px] leading-3 text-secondary-foreground"
    >
      {stale ? <p className="text-warning">API 待刷新</p> : null}
      {primary ? (
        <ul
          aria-label="关联接口"
          className="nowheel nopan max-h-9 overflow-auto rounded bg-surface/80 px-1 font-mono"
        >
          {routes.map((route) => (
            <li
              key={`${route.method} ${route.path}`}
              className="wrap-anywhere"
              title={routeCaption(route)}
            >
              {routeCaption(route)}
            </li>
          ))}
        </ul>
      ) : !stale ? (
        <p>暂未关联接口</p>
      ) : null}
    </div>
  );
};
