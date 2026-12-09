import { useId, useRef, useState, type FormEvent } from 'react';
import { Button, Input } from '@evidence/desktop-ui-kit';
import { ChainTargetSchema } from '@evidence/desktop-contracts/chainDebug';
import { useLiveChain } from './LiveChainContext';

export function LivePlaybackDock() {
  const chain = useLiveChain();
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const [error, setError] = useState('');
  if (!chain.enabled) return null;
  const backend = chain.target.mode === 'backend' ? chain.target : undefined;
  const apply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const mapping = String(form.get('mapping')).trim();
      const baseUrl = String(form.get('baseUrl')).trim();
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
      className="pointer-events-auto mx-auto flex max-w-full flex-wrap items-center justify-center gap-1 rounded-lg border border-dev-border bg-surface p-1 shadow-hud"
      data-canvas-control=""
      data-evidence-capture-hide=""
    >
      <Button
        size="xs"
        onClick={chain.runAll}
        disabled={
          chain.busy ||
          !chain.snapshot?.steps.some((step) => !step.receipt?.passed)
        }
      >
        ▶ 运行全链路
      </Button>
      <Button
        size="xs"
        variant="outline"
        onClick={chain.reset}
        disabled={chain.busy || !chain.snapshot}
      >
        ↺ 重置
      </Button>
      <div role="group" aria-label="联调目标" className="flex gap-1">
        <Button
          size="xs"
          variant={!backend ? 'secondary' : 'ghost'}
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
          onClick={() => {
            setError('');
            dialog.current?.showModal();
          }}
        >
          真实后端
        </Button>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        className="m-auto w-[min(32rem,90vw)] rounded-xl border border-border bg-surface p-5 text-foreground shadow-lg overscroll-contain backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/30"
      >
        <form onSubmit={apply} className="flex flex-col gap-3">
          <h1 id={title} className="text-base font-semibold">
            真实后端联调
          </h1>
          <p className="text-xs text-warning">
            仅连接测试环境。运行及重跑会写入后端；负向用例会独立重放前置请求。重置不会回滚远端数据。
          </p>
          <label className="flex flex-col gap-1 text-xs">
            基础 URL
            <Input
              name="baseUrl"
              type="url"
              required
              placeholder="http://localhost:8080"
              defaultValue={backend?.baseUrl}
            />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            上下文映射（可选；null 使用内置 Stub）
            <textarea
              name="mapping"
              rows={3}
              className="resize-y rounded-md border border-input bg-background p-2 font-mono"
              defaultValue={
                backend?.stubMap && JSON.stringify(backend.stubMap, null, 2)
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
              切换到测试后端
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
