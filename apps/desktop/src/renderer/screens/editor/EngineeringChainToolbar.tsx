import { useLiveChain } from '@evidence/desktop-feature-canvas';

export function EngineeringChainToolbar() {
  const { target } = useLiveChain();
  return (
    <div
      className="flex shrink-0 items-center gap-3 border-b border-dev-border bg-canvas-dev-bg px-3 py-1 text-xs"
      role="group"
      aria-label="工程联调模式"
    >
      <span className="font-semibold text-dev-accent">HATEOAS 联调</span>
      <span className="text-muted-foreground">
        {target.mode === 'stub' ? '内置 Stub' : '真实后端'}
      </span>
    </div>
  );
}
