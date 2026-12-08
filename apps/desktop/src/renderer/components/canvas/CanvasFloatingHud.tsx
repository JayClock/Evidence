import { Ellipsis, Maximize2, Minus, Plus } from 'lucide-react';

import type {
  CanvasGridStyle,
  CanvasHudControls,
} from '@evidence-poc/desktop-feature-canvas';
import {
  Button,
  KbdChord,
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
  cn,
} from '@evidence-poc/desktop-ui-kit';

import type { CanvasLens } from '../../screens/editor/useEditorSurfaces';
import { CHORDS } from '../../state/commandRegistry';

interface CanvasFloatingHudProps extends CanvasHudControls {
  canvasLens: CanvasLens;
  onToggleCanvasLens: () => void;
  hasSelection: boolean;
  onClearSelection: () => void;
}

const zoomButtonClass = 'size-6 rounded-full p-0 [&_svg]:size-3.5';

export const CanvasFloatingHud = ({
  canvasLens,
  onToggleCanvasLens,
  hasSelection,
  onClearSelection,
  zoom,
  zoomIn,
  zoomOut,
  resetZoom,
  fitToContent,
  grid,
  onGridChange,
  minimapOpen,
  onToggleMinimap,
}: CanvasFloatingHudProps) => {
  const engineering = canvasLens === 'engineering';
  return (
    <div
      role="group"
      aria-label="画布工具"
      data-workbench-chrome=""
      className={cn(
        'pointer-events-auto flex h-8 min-w-0 max-w-full items-center gap-1 rounded-full border border-border bg-surface px-2 shadow-hud @max-[400px]/canvas:gap-0 @max-[400px]/canvas:px-1',
        engineering && 'ring-1 ring-dev-border',
      )}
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
        <span className="@max-[760px]/canvas:sr-only">适应画布</span>
      </Button>
      <Separator orientation="vertical" className="mx-1 max-h-4" />
      <Button
        type="button"
        size="xs"
        variant={engineering ? 'default' : 'ghost'}
        aria-label="画布工程透视"
        aria-pressed={engineering}
        aria-keyshortcuts="Shift+D"
        onClick={onToggleCanvasLens}
        className={cn(
          'rounded-full',
          engineering &&
            'border-dev-accent bg-dev-accent text-white hover:bg-dev-accent/95',
        )}
      >
        <span>
          工程<span className="@max-[400px]/canvas:sr-only">透视</span>
        </span>
        <KbdChord
          chord={CHORDS.canvasLens}
          className="@max-[560px]/canvas:sr-only"
        />
      </Button>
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
            <DropdownMenuItem onSelect={onToggleMinimap}>
              {minimapOpen ? '收起画布雷达' : '展开画布雷达'}
            </DropdownMenuItem>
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
