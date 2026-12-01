import { Badge } from '@evidence-poc/desktop-ui-kit';
import type { ArchitectureRoute } from '@evidence-poc/evidence-canvas-interaction';

const routeCaption = ({ method, path, exposure }: ArchitectureRoute) =>
  `${exposure === 'internal' ? '内部' : '对外'} · ${method} ${path}`;

export const ArchitectureRoutes = ({
  routes,
  stale,
}: {
  routes: readonly ArchitectureRoute[];
  stale: boolean;
}) => {
  const primary = routes[0];
  if (!primary && !stale) return null;
  return (
    <Badge
      variant="outline"
      data-architecture-routes="compact"
      className="mx-1 min-w-0 max-w-full shrink-0 self-start font-mono text-[8px]"
      title={routes.map(routeCaption).join('\n')}
    >
      {stale && <span>API 待刷新</span>}
      {primary && (
        <span className="min-w-0 truncate">{routeCaption(primary)}</span>
      )}
      {routes.length > 1 && <span>+{routes.length - 1}</span>}
    </Badge>
  );
};
