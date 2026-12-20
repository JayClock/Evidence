import { useId, useRef, useState, type FormEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button, Input, cn } from '@evidence/desktop-ui-kit';
import { ChainTargetSchema } from '@evidence/desktop-contracts/chainDebug';
import type { ChainSession } from '../state/useChainSession';

function validateUrl(value: string) {
  const url = new URL(value);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error('Invalid target URL');
}

export function ChainTargetSwitch({
  chain,
}: {
  chain: Pick<ChainSession, 'target' | 'setTarget'>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const title = useId();
  const [error, setError] = useState('');
  const [mode, setMode] = useState(chain.target.mode);
  const backend = chain.target.mode === 'backend' ? chain.target : undefined;
  const label = backend?.baseUrl ?? '内置 Stub';
  const open = () => {
    form.current?.reset();
    setMode(chain.target.mode);
    setError('');
    dialog.current?.showModal();
  };
  const apply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mode === 'stub') {
      if (backend) chain.setTarget({ mode: 'stub' });
      dialog.current?.close();
      return;
    }
    const data = new FormData(event.currentTarget);
    try {
      const mapping = String(data.get('mapping')).trim();
      const baseUrl = String(data.get('baseUrl')).trim();
      const target = ChainTargetSchema.parse({
        mode: 'backend',
        baseUrl,
        ...(mapping && { stubMap: JSON.parse(mapping) }),
      });
      validateUrl(baseUrl);
      if (target.mode === 'backend') {
        for (const mapped of Object.values(target.stubMap ?? {})) {
          if (mapped !== null) validateUrl(mapped);
        }
      }
      chain.setTarget(target);
      dialog.current?.close();
    } catch {
      setError(
        '请输入不带凭证、查询或片段的 HTTP(S) 地址。上下文映射必须是 UUID 到 URL 或 null 的 JSON 对象。',
      );
    }
  };
  return (
    <>
      <Button
        ref={trigger}
        type="button"
        size="xs"
        variant="outline"
        aria-haspopup="dialog"
        aria-label={`配置联调环境：${label}`}
        className="min-w-0 max-w-36"
        title={label}
        onClick={open}
      >
        <span
          aria-hidden="true"
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            backend ? 'bg-warning' : 'bg-success',
          )}
        />
        <span className="truncate">{label}</span>
        <ChevronDown aria-hidden="true" className="size-3" />
      </Button>
      <dialog
        ref={dialog}
        onClose={() => trigger.current?.focus({ preventScroll: true })}
        aria-labelledby={title}
        className="m-auto max-h-[90vh] w-[min(32rem,90vw)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-surface p-5 text-foreground shadow-lg backdrop:bg-black/30"
      >
        <form
          ref={form}
          onSubmit={apply}
          className="flex min-w-0 flex-col gap-3"
        >
          <h2 id={title} className="text-base font-semibold">
            联调环境配置
          </h2>
          <fieldset className="flex flex-wrap gap-3">
            <legend className="mb-1 font-medium">目标模式</legend>
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                name="mode"
                checked={mode === 'stub'}
                onChange={() => {
                  setMode('stub');
                  setError('');
                }}
              />
              内置 Stub
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="radio"
                name="mode"
                checked={mode === 'backend'}
                onChange={() => setMode('backend')}
              />
              真实后端
            </label>
          </fieldset>
          <fieldset
            hidden={mode === 'stub'}
            disabled={mode === 'stub'}
            className={cn(
              'min-w-0 flex-col gap-3',
              mode === 'stub' ? 'hidden' : 'flex',
            )}
          >
            <legend className="sr-only">后端设置</legend>
            <p className="text-warning">
              仅连接测试环境。运行及重跑会写入后端；负向用例会独立重放前置请求。切换目标或重置会话不会回滚远端数据。
            </p>
            <label className="flex flex-col gap-1">
              基础 URL
              <Input
                name="baseUrl"
                type="url"
                required
                placeholder="http://localhost:8080"
                defaultValue={backend?.baseUrl ?? ''}
              />
            </label>
            <label className="flex flex-col gap-1">
              上下文映射（可选；null 使用内置 Stub）
              <textarea
                name="mapping"
                rows={3}
                className="resize-y rounded-md border border-input bg-background p-2 font-mono"
                defaultValue={
                  backend?.stubMap
                    ? JSON.stringify(backend.stubMap, null, 2)
                    : ''
                }
                placeholder="{}"
              />
            </label>
          </fieldset>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              type="button"
              variant="outline"
              onClick={() => dialog.current?.close()}
            >
              取消
            </Button>
            <Button size="sm" type="submit">
              保存环境配置
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
