import { useId, useState, type KeyboardEvent } from 'react';
import { Sparkles } from 'lucide-react';
import { Button, cn } from '@evidence-poc/desktop-ui-kit';

export interface CanvasComposerControls {
  busy: boolean;
  blocked: boolean;
  error?: string | null;
  aiConfigured?: boolean;
  onConfigureAi?: () => void;
  onStop: () => void;
  onFocus?: () => void;
}

export function CanvasPromptForm({
  busy,
  blocked,
  error,
  aiConfigured = true,
  onConfigureAi,
  onFocus,
  onSubmit,
  onStop,
  multiline = false,
  placeholder,
}: Omit<CanvasComposerControls, 'onStop'> & {
  onSubmit: (text: string) => Promise<boolean>;
  onStop?: () => void;
  multiline?: boolean;
  placeholder: string;
}) {
  const [draft, setDraft] = useState('');
  const id = useId();
  const hintId = `${id}-hint`;
  const hint =
    error || (blocked && !busy ? '请先完成当前澄清或确认待审修改。' : null);
  const readOnly = !aiConfigured || blocked || busy;
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape' && draft) {
      event.preventDefault();
      event.currentTarget.blur();
      return;
    }
    if (event.key !== 'Enter') return;
    const modified =
      event.shiftKey || event.altKey || event.metaKey || event.ctrlKey;
    if (multiline && modified) return;
    event.preventDefault();
    if (!modified) event.currentTarget.form?.requestSubmit();
  };
  return (
    <form
      aria-label="画布意图"
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const text = draft.trim();
        if (readOnly || !text) return;
        if (await onSubmit(text))
          setDraft((current) => (current === draft ? '' : current));
      }}
    >
      <div
        className={cn(
          'flex min-w-0 items-center gap-2',
          multiline && 'col-span-full',
        )}
      >
        {!multiline && (
          <Sparkles
            aria-hidden="true"
            className="size-4 shrink-0 text-primary"
          />
        )}
        <label htmlFor={id} className="sr-only">
          业务场景
        </label>
        <textarea
          id={id}
          data-canvas-composer=""
          aria-keyshortcuts="/ Meta+Shift+K Control+Shift+K"
          aria-describedby={hint ? hintId : undefined}
          rows={multiline ? 3 : 1}
          value={draft}
          placeholder={placeholder}
          readOnly={readOnly}
          enterKeyHint="send"
          onFocus={onFocus}
          onKeyDown={onKeyDown}
          onChange={(event) => setDraft(event.target.value)}
          className={cn(
            'min-w-0 flex-1 resize-none rounded-md px-2 py-1.5 text-xs focus-visible:outline-primary',
            multiline
              ? 'min-h-19 border border-border bg-background'
              : 'bg-transparent',
          )}
        />
      </div>
      {multiline && (
        <p className="text-xs text-muted-foreground">
          {busy ? '正在铺设业务凭证…' : 'Enter 提交 · Shift+Enter 换行'}
        </p>
      )}
      <div className="flex items-center justify-end">
        {busy && onStop ? (
          <Button type="button" size="xs" variant="outline" onClick={onStop}>
            停止
          </Button>
        ) : !aiConfigured ? (
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onConfigureAi}
          >
            配置 AI 模型
          </Button>
        ) : (
          <Button
            type="submit"
            variant="default"
            size="xs"
            disabled={readOnly || !draft.trim()}
          >
            {multiline ? '生成业务草图' : '发送'}
          </Button>
        )}
      </div>
      {hint && (
        <p
          id={hintId}
          role={error ? 'alert' : 'status'}
          title={hint}
          className={
            error
              ? 'col-span-full truncate text-xs text-destructive'
              : 'col-span-full truncate text-xs text-muted-foreground'
          }
        >
          {hint}
        </p>
      )}
    </form>
  );
}
