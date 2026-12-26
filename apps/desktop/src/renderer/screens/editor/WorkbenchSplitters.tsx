import { Separator } from '@evidence/desktop-ui-kit';
import { useRef } from 'react';
import {
  MAX_COMPANION_PERCENT,
  MIN_COMPANION_WIDTH,
  MIN_NAVIGATOR_WIDTH,
  MIN_STORY_WIDTH,
} from '../../state/workspacePaneWidths';

type Side = 'navigator' | 'companion';

export function WorkbenchSplitter({
  side,
  width,
  onResize,
  onReset,
}: {
  side: Side;
  width: number;
  onResize: (width: number) => void;
  onReset: () => void;
}) {
  const resizeWithoutMotion = (element: HTMLElement, action: () => void) => {
    const grid = element.parentElement;
    if (!grid) return action();
    grid.dataset.resizing = '';
    action();
    // Let React commit the new track size and Chromium paint it before restoring motion.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (!drag.current) delete grid.dataset.resizing;
      }),
    );
  };
  const drag = useRef<{ x: number; width: number }>(null);
  const left = side === 'navigator';
  const min = left ? MIN_NAVIGATOR_WIDTH : MIN_COMPANION_WIDTH;
  const resize = (element: HTMLElement, next: number) => {
    const grid = element.parentElement;
    const other = grid?.querySelector(
      left ? '#workbench-canvas' : '#flow-navigator',
    );
    const total = grid?.clientWidth || window.innerWidth;
    const available = total - (other?.clientWidth ?? 0) - MIN_STORY_WIDTH;
    const max = Math.max(
      min,
      Math.min(
        left ? 400 : Math.floor((total * MAX_COMPANION_PERCENT) / 100),
        available,
      ),
    );
    onResize(Math.max(min, Math.min(next, max)));
  };
  return (
    <Separator
      orientation="vertical"
      decorative={false}
      tabIndex={0}
      aria-label={left ? '调整流程导航宽度' : '调整伴随图宽度'}
      aria-controls={left ? 'flow-navigator' : 'workbench-canvas'}
      aria-valuemin={min}
      aria-valuenow={width}
      className={`z-10 row-start-1 cursor-col-resize touch-none justify-self-end bg-transparent hover:bg-primary focus-visible:bg-primary data-[orientation=vertical]:w-[5px] ${left ? 'col-start-1 translate-x-1/2' : 'col-start-2 translate-x-1/2'}`}
      onDoubleClick={(event) =>
        resizeWithoutMotion(event.currentTarget, onReset)
      }
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        const target = event.currentTarget;
        const pane = target.parentElement?.querySelector(
          left ? '#flow-navigator' : '#workbench-canvas',
        );
        drag.current = { x: event.clientX, width: pane?.clientWidth || width };
        if (target.parentElement) target.parentElement.dataset.resizing = '';
        target.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (drag.current) {
          const delta = event.clientX - drag.current.x;
          resize(
            event.currentTarget,
            drag.current.width + (left ? delta : -delta),
          );
        }
      }}
      onLostPointerCapture={(event) => {
        drag.current = null;
        if (event.currentTarget.parentElement)
          delete event.currentTarget.parentElement.dataset.resizing;
      }}
      onKeyDown={(event) => {
        if (event.key === 'Home') {
          event.preventDefault();
          resizeWithoutMotion(event.currentTarget, onReset);
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          const direction = event.key === 'ArrowRight' ? 1 : -1;
          const pane = event.currentTarget.parentElement?.querySelector(
            left ? '#flow-navigator' : '#workbench-canvas',
          );
          const target = event.currentTarget;
          resizeWithoutMotion(target, () =>
            resize(
              target,
              (pane?.clientWidth || width) + direction * (left ? 12 : -12),
            ),
          );
        }
      }}
    />
  );
}
