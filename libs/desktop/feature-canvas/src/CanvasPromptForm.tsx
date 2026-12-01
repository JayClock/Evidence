import {
  useId,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@evidence-poc/desktop-ui-kit';

export interface CanvasComposerControls {
  busy: boolean;
  blocked: boolean;
  error?: string | null;
  aiConfigured?: boolean;
  onConfigureAi?: () => void;
  onSubmit: (text: string) => Promise<boolean>;
  onStop: () => void;
}

export function CanvasPromptForm({
  busy,
  blocked,
  error,
  aiConfigured = true,
  onConfigureAi,
  onSubmit,
  onStop,
  multiline = false,
  placeholder,
  children,
}: CanvasComposerControls & {
  multiline?: boolean;
  placeholder: string;
  children?: ReactNode;
}) {
  const [draft, setDraft] = useState('');
  const id = useId();
  const hint =
    error || (blocked && !busy ? '请先完成当前澄清或确认待审修改。' : null);
  const readOnly = !aiConfigured || blocked || busy;
  const onKeyDown = (
    event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      // The single-line field otherwise implicitly submits the form on Enter.
      if (!multiline && event.key === 'Enter') event.preventDefault();
      return;
    }
    if (event.key === 'Escape' && draft) {
      event.preventDefault();
      event.currentTarget.blur();
    }
    if (event.key !== 'Enter') return;
    if (
      multiline &&
      (event.shiftKey || event.altKey || event.metaKey || event.ctrlKey)
    )
      return;
    event.preventDefault();
    if (!event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey)
      event.currentTarget.form?.requestSubmit();
  };
  const field = {
    'data-canvas-composer': '',
    'aria-label': '业务场景',
    'aria-keyshortcuts': '/ Meta+Shift+K Control+Shift+K',
    'aria-describedby': hint ? id : undefined,
    value: draft,
    placeholder,
    readOnly,
    enterKeyHint: 'send' as const,
    onKeyDown,
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft(event.target.value),
  };
  return (
    <form
      aria-label={multiline ? '业务场景头脑风暴' : '画布意图'}
      onSubmit={async (event) => {
        event.preventDefault();
        const text = draft.trim();
        if (readOnly || !text) return;
        if (await onSubmit(text))
          setDraft((current) => (current === draft ? '' : current));
      }}
    >
      {multiline && (
        <textarea
          {...field}
          rows={3}
          className="mb-2 w-full resize-y rounded-md border border-border bg-background px-2.5 py-1.5 text-xs focus-visible:ring-1 focus-visible:ring-primary"
        />
      )}
      <div className="flex items-center gap-2">
        {multiline ? (
          <p className="mr-auto text-xs text-muted-foreground">
            {busy ? '正在铺设业务凭证…' : 'Enter 提交 · Shift+Enter 换行'}
          </p>
        ) : (
          <>
            <Sparkles
              aria-hidden="true"
              className="size-4 shrink-0 text-primary"
            />
            <input
              {...field}
              className="min-w-0 flex-1 rounded bg-transparent px-1 py-1 text-xs focus-visible:outline-primary"
            />
          </>
        )}
        {children}
        {busy ? (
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
            disabled={blocked || !draft.trim()}
          >
            {multiline ? '生成业务草图' : '发送'}
          </Button>
        )}
      </div>
      {hint && (
        <p
          id={id}
          role={error ? 'alert' : 'status'}
          title={hint}
          className={
            error
              ? 'mt-1 truncate text-xs text-destructive'
              : 'mt-1 truncate text-xs text-muted-foreground'
          }
        >
          {hint}
        </p>
      )}
    </form>
  );
}
