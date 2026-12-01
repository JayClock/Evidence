import { useEffect, useId, useRef, useState } from 'react';
import { CornerDownLeft, Sparkles } from 'lucide-react';
import { Button, KbdChord, cn } from '@evidence-poc/desktop-ui-kit';

export interface CanvasStormingControls {
  focusToken?: number;
  busy: boolean;
  blocked: boolean;
  error?: string | null;
  aiConfigured?: boolean;
  onConfigureAi?: () => void;
  onClose: () => void;
  onSubmit: (text: string) => Promise<boolean>;
  onStop: () => void;
}

/** The empty-canvas guide and the single-line global command use one composer. */
export const CanvasStormingBar = ({
  empty,
  focusToken,
  busy,
  blocked,
  error,
  aiConfigured = true,
  onConfigureAi,
  onClose,
  onSubmit,
  onStop,
}: CanvasStormingControls & { empty: boolean }) => {
  const [draft, setDraft] = useState('');
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const configure = useRef<HTMLButtonElement>(null);
  const open = focusToken !== undefined;

  useEffect(() => {
    if (focusToken === undefined) return;
    const field = empty ? textarea.current : input.current;
    (aiConfigured ? field : configure.current)?.focus({ preventScroll: true });
  }, [focusToken, aiConfigured, empty]);

  if (!empty && !open) return null;

  const fieldProps = {
    id,
    name: 'prompt',
    value: draft,
    enterKeyHint: 'send' as const,
    readOnly: busy || blocked || !aiConfigured,
    'aria-describedby': error
      ? `${id}-error`
      : empty
        ? `${id}-hint`
        : undefined,
    className:
      'min-w-0 flex-1 rounded-md border border-border bg-background px-2.5 py-1.5 text-xs text-foreground focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary',
  };
  return (
    <div
      data-canvas-control=""
      data-canvas-ai="global"
      data-evidence-capture-hide=""
      className={cn(
        'pointer-events-none absolute inset-x-3 z-40 flex justify-center',
        empty ? 'top-1/2 -translate-y-1/2' : 'top-2',
      )}
    >
      <form
        aria-label={empty ? '业务场景头脑风暴' : '画布 AI 命令'}
        className={cn(
          'pointer-events-auto flex w-full max-w-xl flex-col gap-2 rounded-lg border border-border bg-surface shadow-hud',
          empty ? 'p-4' : 'p-1.5',
        )}
        onSubmit={async (event) => {
          event.preventDefault();
          const text = draft.trim();
          if (!aiConfigured || busy || blocked || text === '') return;
          if (await onSubmit(text)) setDraft('');
        }}
        onKeyDown={(event) => {
          if (event.nativeEvent.isComposing || event.keyCode === 229) return;
          if (event.key !== 'Escape') return;
          event.preventDefault();
          onClose();
        }}
      >
        {empty ? (
          <>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Sparkles className="size-4 text-primary" aria-hidden="true" />
              业务场景头脑风暴
              <span aria-hidden="true" className="ml-auto font-normal">
                <KbdChord chord="⌘+Shift+K" />
              </span>
            </h2>
            <p id={`${id}-hint`} className="text-xs text-secondary-foreground">
              输入业务场景或粘贴合同文本，将有依据的凭证放入对应上下文。
            </p>
          </>
        ) : null}
        <label className="sr-only" htmlFor={id}>
          业务场景
        </label>
        {empty ? (
          <textarea
            {...fieldProps}
            ref={textarea}
            rows={3}
            placeholder="例如：买家询价，摊主报价 20 元，双方达成口头协议……"
            className={cn(fieldProps.className, 'w-full resize-y')}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key !== 'Enter' ||
                event.shiftKey ||
                event.altKey ||
                event.metaKey ||
                event.ctrlKey
              )
                return;
              event.preventDefault();
              if (event.nativeEvent.isComposing || event.keyCode === 229)
                return;
              event.currentTarget.form?.requestSubmit();
            }}
          />
        ) : null}
        <div className="flex items-center gap-1.5">
          {empty ? (
            <p className="mr-auto text-xs text-muted-foreground">
              {busy
                ? '正在铺设业务凭证…'
                : aiConfigured
                  ? 'Enter 提交 · Shift+Enter 换行'
                  : '请先配置 AI 模型。'}
            </p>
          ) : (
            <input
              {...fieldProps}
              ref={input}
              placeholder={
                busy ? '正在铺设业务凭证…' : '描述场景，或输入要修改的内容…'
              }
              onChange={(event) => setDraft(event.target.value)}
            />
          )}
          {aiConfigured ? null : (
            <Button
              ref={configure}
              type="button"
              size="xs"
              variant="outline"
              onClick={onConfigureAi}
            >
              配置 AI 模型
            </Button>
          )}
          {busy ? (
            <Button type="button" size="xs" variant="outline" onClick={onStop}>
              停止
            </Button>
          ) : aiConfigured ? (
            <Button
              type="submit"
              size="xs"
              aria-label={empty ? undefined : '提交画布指令'}
              disabled={blocked || draft.trim() === ''}
            >
              {empty ? '生成业务草图' : 'Enter'}{' '}
              <CornerDownLeft aria-hidden="true" />
            </Button>
          ) : null}
          {empty ? null : (
            <Button
              type="button"
              size="xs"
              variant="ghost"
              aria-label="关闭画布命令"
              onClick={onClose}
            >
              Esc
            </Button>
          )}
        </div>
        {error ? (
          <p
            id={`${id}-error`}
            role="alert"
            className="px-1 text-xs text-destructive"
          >
            {error}
          </p>
        ) : null}
        {blocked && !busy && !error ? (
          <p role="status" className="px-1 text-xs text-muted-foreground">
            请先完成当前澄清或确认待审修改。
          </p>
        ) : null}
      </form>
    </div>
  );
};
