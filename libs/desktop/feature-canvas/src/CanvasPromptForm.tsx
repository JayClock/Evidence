import {
  useId,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type ReactNode,
  type SetStateAction,
} from 'react';
import { ArrowUp } from 'lucide-react';
import { Button, cn } from '@evidence-poc/desktop-ui-kit';

export interface CanvasComposerControls {
  busy: boolean;
  blocked: boolean;
  error?: string | null;
  engineControl?: ReactNode;
  draft?: { value: string; set: Dispatch<SetStateAction<string>> };
  onStop: () => void;
  onFocus?: () => void;
}

export function CanvasPromptForm({
  busy,
  blocked,
  error,
  engineControl,
  draft: controlledDraft,
  onFocus,
  onSubmit,
  onStop,
  multiline = false,
  placeholder,
}: CanvasComposerControls & {
  onSubmit: (text: string) => Promise<boolean>;
  multiline?: boolean;
  placeholder: string;
}) {
  const [localDraft, setLocalDraft] = useState('');
  const draft = controlledDraft?.value ?? localDraft;
  const setDraft = controlledDraft?.set ?? setLocalDraft;
  const id = useId();
  const hintId = `${id}-hint`;
  const hint =
    error || (blocked && !busy ? '请先完成当前澄清或确认待审修改。' : null);
  const readOnly = blocked && !busy;
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229)
      return;
    if (event.key === 'Escape' && draft) {
      event.preventDefault();
      event.currentTarget.blur();
      return;
    }
    if (event.key !== 'Enter' || event.shiftKey) return;
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };
  return (
    <form
      aria-label="画布意图"
      className="flex flex-col gap-1.5"
      onSubmit={async (event) => {
        event.preventDefault();
        const text = draft.trim();
        if (blocked || busy || !text) return;
        if (await onSubmit(text))
          setDraft((current) => (current === draft ? '' : current));
      }}
    >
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
          'field-sizing-content max-h-28 w-full resize-none rounded-md px-2 py-1.5 text-xs focus-visible:outline-primary',
          multiline
            ? 'min-h-19 border border-border bg-background'
            : 'bg-transparent',
        )}
      />
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {engineControl}
          {multiline && (
            <p className="text-xs text-muted-foreground">
              {busy ? '正在铺设业务凭证…' : 'Enter 提交 · Shift+Enter 换行'}
            </p>
          )}
        </div>
        {busy ? (
          <Button
            type="button"
            size="xs"
            variant="outline"
            className="ms-auto"
            onClick={onStop}
          >
            停止
          </Button>
        ) : (
          <Button
            type="submit"
            variant="default"
            size={multiline ? 'xs' : 'icon-xs'}
            className={cn('ms-auto', !multiline && 'rounded-full')}
            aria-label={multiline ? undefined : '发送'}
            title={multiline ? undefined : '发送'}
            disabled={blocked || busy || !draft.trim()}
          >
            {multiline ? (
              '生成业务草图'
            ) : (
              <ArrowUp aria-hidden="true" className="size-3.5" />
            )}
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
              ? 'truncate text-xs text-destructive'
              : 'truncate text-xs text-muted-foreground'
          }
        >
          {hint}
        </p>
      )}
    </form>
  );
}
