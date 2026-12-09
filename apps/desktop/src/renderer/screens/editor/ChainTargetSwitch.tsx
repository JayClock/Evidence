import { useId, useRef, useState, type FormEvent } from 'react';
import { Button, Input } from '@evidence/desktop-ui-kit';
import { ChainTargetSchema } from '@evidence/desktop-contracts/chainDebug';
import { useLiveChain } from '@evidence/desktop-feature-canvas';

export function ChainTargetSwitch() {
  const chain = useLiveChain();
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const title = useId();
  const [error, setError] = useState('');
  const backend = chain.target.mode === 'backend' ? chain.target : undefined;
  const open = () => {
    form.current?.reset();
    setError('');
    dialog.current?.showModal();
  };
  const apply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const mapping = String(data.get('mapping')).trim();
      const baseUrl = String(data.get('baseUrl')).trim();
      const url = new URL(baseUrl);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        url.username ||
        url.password ||
        url.search ||
        url.hash
      )
        throw new Error();
      chain.setTarget(
        ChainTargetSchema.parse({
          mode: 'backend',
          baseUrl,
          ...(mapping && { stubMap: JSON.parse(mapping) }),
        }),
      );
      dialog.current?.close();
    } catch {
      setError(
        '请输入不带凭证、查询或片段的 HTTP(S) 地址。上下文映射必须是 UUID 到 URL 或 null 的 JSON 对象。',
      );
    }
  };
  return (
    <div
      role="group"
      aria-label="联调目标"
      className="flex min-w-0 flex-wrap items-center gap-1"
    >
      <Button
        size="xs"
        variant={backend ? 'ghost' : 'secondary'}
        aria-pressed={!backend}
        onClick={() => {
          if (backend) chain.setTarget({ mode: 'stub' });
        }}
      >
        内置 Stub
      </Button>
      <Button
        size="xs"
        variant={backend ? 'secondary' : 'ghost'}
        aria-pressed={!!backend}
        aria-haspopup="dialog"
        onClick={open}
      >
        真实后端
      </Button>
      {backend && (
        <Button
          size="xs"
          variant="ghost"
          aria-haspopup="dialog"
          className="min-w-0 max-w-full font-mono"
          title={backend.baseUrl}
          onClick={open}
        >
          <span className="sr-only">修改后端地址：</span>
          <span className="truncate">{backend.baseUrl}</span>
        </Button>
      )}
      <dialog
        ref={dialog}
        aria-labelledby={title}
        className="m-auto w-[min(32rem,90vw)] overscroll-contain rounded-xl border border-border bg-surface p-5 text-foreground shadow-lg backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/30"
      >
        <form ref={form} onSubmit={apply} className="flex flex-col gap-3">
          <h1 id={title} className="text-base font-semibold">
            真实后端联调
          </h1>
          <p className="text-xs text-warning">
            仅连接测试环境。运行及重跑会写入后端；负向用例会独立重放前置请求。切换目标不会回滚远端数据。
          </p>
          <label className="flex flex-col gap-1 text-xs">
            基础 URL
            <Input
              name="baseUrl"
              type="url"
              required
              placeholder="http://localhost:8080"
              defaultValue={backend?.baseUrl ?? ''}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            上下文映射（可选；null 使用内置 Stub）
            <textarea
              name="mapping"
              rows={3}
              className="resize-y rounded-md border border-input bg-background p-2 font-mono"
              defaultValue={
                backend?.stubMap ? JSON.stringify(backend.stubMap, null, 2) : ''
              }
              placeholder="{}"
            />
          </label>
          {error && (
            <p role="alert" className="text-xs text-destructive">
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
              {backend ? '保存后端配置' : '切换到测试后端'}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
