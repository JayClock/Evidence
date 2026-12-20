import { Map, Maximize, Minus, Plus, X } from 'lucide-react';
import { Button } from '@evidence/desktop-ui-kit';
import type { CanvasHudControls } from '@evidence/desktop-feature-canvas';

export function FloatingCanvasDock({
  controls,
  onClearWhatIf,
}: {
  controls: CanvasHudControls;
  onClearWhatIf?: () => void;
}) {
  const minimapLabel = controls.minimapOpen ? '隐藏缩略图' : '显示缩略图';
  return (
    <div
      role="group"
      aria-label="画布工具"
      className="pointer-events-auto flex items-center gap-0.5 rounded-[9px] border border-border bg-surface p-[3px] shadow-hud [&_svg]:size-3.5 [&>button]:h-[27px]"
    >
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        onClick={controls.zoomOut}
        aria-label="缩小"
        title="缩小"
      >
        <Minus aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="xs"
        variant="ghost"
        className="min-w-[40px] px-1 text-[12px] tabular-nums"
        onClick={controls.resetZoom}
        aria-label={`当前缩放 ${Math.round(controls.zoom * 100)}%，重置为 100%`}
      >
        {Math.round(controls.zoom * 100)}%
      </Button>
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        onClick={controls.zoomIn}
        aria-label="放大"
        title="放大"
      >
        <Plus aria-hidden="true" />
      </Button>
      <span aria-hidden="true" className="mx-1 h-[18px] w-px bg-border" />
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        onClick={controls.fitToContent}
        aria-label="适配当前范围"
        title="适配当前范围"
      >
        <Maximize aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="icon-xs"
        variant="ghost"
        onClick={controls.onToggleMinimap}
        aria-label={minimapLabel}
        title={minimapLabel}
        aria-pressed={controls.minimapOpen}
      >
        <Map aria-hidden="true" />
      </Button>
      {onClearWhatIf && (
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          onClick={onClearWhatIf}
          aria-label="清除异常高亮"
          title="清除异常高亮"
        >
          <X aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
