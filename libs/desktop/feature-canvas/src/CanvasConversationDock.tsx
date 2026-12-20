import { Badge, Button, KbdChord, cn } from '@evidence/desktop-ui-kit';
import { Bot, ChevronDown, Maximize2, Minimize2, Trash2 } from 'lucide-react';
import { useRef, useState, type ReactNode, type RefObject } from 'react';
export interface CanvasAiControls {
  hasMessages: boolean;
  hasDrafts?: boolean;
  onClose: () => void;
  onClear?: () => void;
  content: ReactNode;
}

const minHeight = 220;
const maxHeight = `max(${minHeight}px, calc(100dvh - ${minHeight}px))`;
const standardHeight = `clamp(${minHeight}px, min(22rem, 42vh), ${maxHeight})`;

export function CanvasConversationDock({
  id,
  inline = false,
  ref,
  session,
  focusLabel,
  headerActions,
  context,
  whatIf,
  busy,
  onStop,
}: {
  id: string;
  inline?: boolean;
  ref: RefObject<HTMLElement | null>;
  session: CanvasAiControls;
  focusLabel?: string;
  headerActions?: ReactNode;
  context?: ReactNode;
  whatIf: boolean;
  busy: boolean;
  onStop?: () => void;
}) {
  const [height, setHeight] = useState<number>();
  const [expanded, setExpanded] = useState(false);
  const drag = useRef<{ id: number; top: number; height: number } | null>(null);
  const resize = (next: number) => {
    setExpanded(false);
    setHeight(
      Math.max(minHeight, Math.min(window.innerHeight - minHeight, next)),
    );
  };
  return (
    <section
      id={id}
      ref={ref}
      aria-label="画布 AI 对话"
      tabIndex={-1}
      data-canvas-ai="dock"
      data-canvas-control=""
      data-evidence-capture-hide=""
      style={
        inline
          ? undefined
          : {
              height: expanded ? maxHeight : (height ?? standardHeight),
              maxHeight,
            }
      }
      className={cn(
        '@container/dock pointer-events-auto flex min-h-0 flex-col overflow-hidden bg-surface',
        inline
          ? 'h-64 shrink border-b border-border'
          : 'rounded-xl border border-border shadow-hud',
      )}
    >
      {!inline && (
        <button
          type="button"
          aria-label="调整对话高度，使用上下方向键"
          aria-controls={id}
          className="group flex h-3 w-full shrink-0 cursor-ns-resize touch-none items-center justify-center bg-background select-none focus-visible:outline-ring"
          onPointerDown={(event) => {
            if (event.button !== 0 || drag.current || !ref.current) return;
            drag.current = {
              id: event.pointerId,
              top: event.clientY,
              height: ref.current.getBoundingClientRect().height,
            };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const start = drag.current;
            if (start && start.id === event.pointerId)
              resize(start.height + start.top - event.clientY);
          }}
          onLostPointerCapture={() => {
            drag.current = null;
          }}
          onKeyDown={(event) => {
            if (
              !ref.current ||
              (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')
            )
              return;
            event.preventDefault();
            resize(
              ref.current.getBoundingClientRect().height +
                (event.key === 'ArrowUp' ? 24 : -24),
            );
          }}
        >
          <span
            aria-hidden
            className="h-1 w-10 rounded-full bg-border-strong group-hover:bg-primary"
          />
        </button>
      )}
      <div className="flex shrink-0 items-center gap-2 border-b border-border bg-background px-3 py-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <h2 className="flex shrink-0 items-center gap-1.5 text-xs font-semibold whitespace-nowrap">
            <Bot aria-hidden className="size-4 text-primary" />
            画布 AI 对话
          </h2>
          {focusLabel ? (
            <Badge
              variant={whatIf ? 'warning' : 'info'}
              className="min-w-0 shrink"
              title={focusLabel}
            >
              <span className="truncate">当前焦点 · {focusLabel}</span>
            </Badge>
          ) : (
            <Badge className="min-w-0 shrink">
              <span className="truncate">单线程 · 绑定画布</span>
            </Badge>
          )}
          {busy && (
            <span
              role="status"
              className="shrink-0 text-xs whitespace-nowrap text-muted-foreground @max-sm/dock:sr-only"
            >
              思考中…
            </span>
          )}
        </div>
        <div className="ms-auto flex shrink-0 items-center gap-1 [&_svg]:size-3.5">
          {headerActions}
          {busy && onStop && (
            <Button
              type="button"
              variant="destructive"
              size="xs"
              onClick={onStop}
            >
              停止
            </Button>
          )}
          {!inline && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              title={expanded ? '标准高度' : '展开阅读'}
              aria-pressed={expanded}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? <Minimize2 aria-hidden /> : <Maximize2 aria-hidden />}
              <span className="@max-lg/dock:sr-only">
                {expanded ? '标准高度' : '展开阅读'}
              </span>
            </Button>
          )}
          {session.onClear && (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              title="清空会话"
              disabled={busy || !(session.hasMessages || session.hasDrafts)}
              onClick={() => {
                ref.current?.focus();
                session.onClear?.();
              }}
            >
              <Trash2 aria-hidden />
              <span className="@max-lg/dock:sr-only">清空会话</span>
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="bg-muted"
            onClick={session.onClose}
          >
            <ChevronDown aria-hidden />
            收起
            <span aria-hidden className="@max-lg/dock:hidden">
              <KbdChord chord="Esc" />
            </span>
          </Button>
        </div>
      </div>
      {context}
      {session.content}
    </section>
  );
}
