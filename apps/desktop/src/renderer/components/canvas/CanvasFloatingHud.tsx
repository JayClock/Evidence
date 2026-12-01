import { Ellipsis, Maximize2, Minus, Plus } from 'lucide-react';
import { useId } from 'react';

import type {
  CanvasArchitectureOverlayMode,
  CanvasGridStyle,
  CanvasHudControls,
  CanvasViewMode,
} from '@evidence-poc/desktop-feature-canvas';
import {
  Button,
  SelectField,
  SelectItem,
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  Separator,
} from '@evidence-poc/desktop-ui-kit';

interface CanvasFloatingHudProps extends CanvasHudControls {
  density: CanvasViewMode;
  onDensityChange: (mode: CanvasViewMode) => void;
  architectureOverlay: CanvasArchitectureOverlayMode;
  onArchitectureOverlayChange: (mode: CanvasArchitectureOverlayMode) => void;
  hasSelection: boolean;
  onClearSelection: () => void;
}

const zoomButtonClass = 'size-6 rounded-full p-0 [&_svg]:size-3.5';

export const CanvasFloatingHud = ({
  density,
  onDensityChange,
  architectureOverlay,
  onArchitectureOverlayChange,
  hasSelection,
  onClearSelection,
  zoom,
  zoomIn,
  zoomOut,
  resetZoom,
  fitToContent,
  grid,
  onGridChange,
}: CanvasFloatingHudProps) => {
  const layerId = useId();
  return (
    <div
      role="group"
      aria-label="画布工具"
      data-workbench-chrome=""
      className="pointer-events-auto flex h-8 min-w-0 max-w-full items-center gap-1 rounded-full border border-border bg-surface px-2 shadow-hud"
    >
      <Button
        type="button"
        variant="ghost"
        className={zoomButtonClass}
        aria-label="缩小"
        onClick={zoomOut}
      >
        <Minus aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="h-6 rounded-full px-1 tabular-nums"
        aria-label={`当前缩放 ${Math.round(zoom * 100)}%，重置为 100%`}
        onClick={resetZoom}
      >
        {Math.round(zoom * 100)}%
      </Button>
      <Button
        type="button"
        variant="ghost"
        className={zoomButtonClass}
        aria-label="放大"
        onClick={zoomIn}
      >
        <Plus aria-hidden="true" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="h-6 gap-1 rounded-full px-1.5 [&_svg]:size-3.5"
        onClick={fitToContent}
      >
        <Maximize2 aria-hidden="true" />
        适应画布
      </Button>
      <Separator orientation="vertical" className="mx-1 max-h-4" />
      <span className="text-[11px] text-secondary-foreground">密度</span>
      <SelectField
        aria-label="密度"
        size="xs"
        value={density}
        onValueChange={(value) => onDensityChange(value as CanvasViewMode)}
      >
        <SelectItem value="simplified">简化图</SelectItem>
        <SelectItem value="standard">标准图</SelectItem>
        <SelectItem value="expanded">展开图</SelectItem>
      </SelectField>
      <label
        htmlFor={layerId}
        className="ml-1 shrink-0 text-[11px] text-secondary-foreground"
      >
        图层
      </label>
      <SelectField
        id={layerId}
        size="xs"
        value={architectureOverlay}
        onValueChange={(value) =>
          onArchitectureOverlayChange(value as CanvasArchitectureOverlayMode)
        }
      >
        <SelectItem value="none">业务模型</SelectItem>
        <SelectItem value="elasticity">弹性与服务</SelectItem>
        <SelectItem value="evolution">变化与演化</SelectItem>
      </SelectField>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            className={zoomButtonClass}
            aria-label="更多画布工具"
          >
            <Ellipsis aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          data-evidence-capture-hide=""
          aria-label="更多画布工具"
          align="end"
          sideOffset={4}
        >
          <DropdownMenuLabel>画布底纹</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={grid}
            onValueChange={(value) => onGridChange(value as CanvasGridStyle)}
          >
            <DropdownMenuRadioItem value="dots">点阵</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="lines">网格</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="none">无底纹</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem
              disabled={!hasSelection}
              onSelect={onClearSelection}
            >
              清除选择
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};
