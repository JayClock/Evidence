import { Badge, httpMethodStyle } from '@evidence-poc/desktop-ui-kit';
import type {
  ArchitectureRoute,
  ProjectionHealth,
} from '@evidence-poc/evidence-canvas-interaction';

const exposureLabel = (exposure: ArchitectureRoute['exposure']) =>
  exposure === 'internal' ? '内部' : '对外';

const routeCaption = ({ method, path, exposure }: ArchitectureRoute) =>
  `${exposureLabel(exposure)} · ${method} ${path}`;

const healthStyle = {
  reachable: { label: '路由可达', color: 'bg-success' },
  partial_pruned: { label: '含裁剪路由', color: 'bg-warning' },
  unreachable: { label: '存在不可达路由', color: 'bg-destructive' },
  broken: { label: 'Overlay 断链', color: 'bg-destructive' },
} satisfies Record<ProjectionHealth, { label: string; color: string }>;

export const ArchitectureRoutes = ({
  routes,
  stale,
  health,
  entrypoint,
}: {
  routes: readonly ArchitectureRoute[];
  stale: boolean;
  health?: ProjectionHealth;
  entrypoint?: boolean;
}) => {
  const primary = routes[0];
  const status = health && healthStyle[health];
  if (!primary && !stale && !status) return null;
  return (
    <Badge
      variant="outline"
      data-architecture-routes="compact"
      className="mx-1 min-w-0 max-w-full shrink-0 self-start font-mono text-[8px]"
      title={[status?.label, ...routes.map(routeCaption)]
        .filter(Boolean)
        .join('\n')}
    >
      {stale && <span>API 待刷新</span>}
      {status && (
        <span
          role="img"
          aria-label={status.label}
          className={`size-1.5 shrink-0 rounded-full ${status.color}`}
        />
      )}
      {entrypoint && <span>入口</span>}
      {!primary && status && <span>{status.label}</span>}
      {primary && (
        <>
          <span className="shrink-0">{exposureLabel(primary.exposure)} ·</span>
          <Badge
            className="rounded-sm px-1 py-0 font-mono text-[8px] leading-tight font-semibold"
            style={httpMethodStyle(primary.method)}
          >
            {primary.method}
          </Badge>
          <span className="min-w-0 truncate text-secondary-foreground">
            {primary.path}
          </span>
        </>
      )}
      {routes.length > 1 && <span>+{routes.length - 1}</span>}
    </Badge>
  );
};
