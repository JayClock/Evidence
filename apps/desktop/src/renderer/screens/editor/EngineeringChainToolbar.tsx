import { useId, useRef, useState } from 'react';
import {
  Button,
  SelectField,
  SelectItem,
  ToggleGroup,
  ToggleGroupItem,
} from '@evidence/desktop-ui-kit';
import { useLiveChain } from '@evidence/desktop-feature-canvas';
import type {
  ChainExportInput,
  ChainExportResult,
  ChainSnapshot,
} from '@evidence/desktop-contracts/chainDebug';

export function EngineeringChainToolbar({
  format,
  changing,
  onFormat,
}: {
  format?: ChainSnapshot['format'];
  changing: boolean;
  onFormat: (value: ChainSnapshot['format']) => void;
}) {
  const chain = useLiveChain();
  const dialog = useRef<HTMLDialogElement>(null);
  const requestId = useRef(0);
  const title = useId();
  const [kind, setKind] = useState<ChainExportInput['format']>('bruno');
  const [result, setResult] = useState<ChainExportResult>();
  const [file, setFile] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const exportSuite = async (
    format: ChainExportInput['format'],
    save = false,
  ) => {
    const id = ++requestId.current;
    setError('');
    setPending(true);
    try {
      const exported = await chain.exportSuite({ format, save });
      if (id !== requestId.current) return;
      setResult(exported);
      if (!save)
        setFile(
          Object.keys(exported.files).find(
            (path) =>
              path.includes('.arazzo.') || /^\d+.*\/\d+[-\w]+\.bru$/.test(path),
          ) ??
            Object.keys(exported.files)[0] ??
            '',
        );
    } catch (cause) {
      if (id === requestId.current)
        setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      if (id === requestId.current) setPending(false);
    }
  };
  const preview = (kind: ChainExportInput['format']) => {
    setKind(kind);
    setResult(undefined);
    setFile('');
    dialog.current?.showModal();
    void exportSuite(kind);
  };
  return (
    <div
      className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-dev-border bg-canvas-dev-bg px-3 py-1"
      aria-label="工程联调工具栏"
    >
      <div className="flex items-center gap-3 text-xs">
        <span className="font-semibold text-dev-accent">HATEOAS 联调</span>
        <span className="text-muted-foreground">
          {chain.target.mode === 'stub' ? '内置 Stub' : '真实后端'}
        </span>
        <ToggleGroup
          type="single"
          value={format ?? ''}
          disabled={!format || changing || chain.busy}
          aria-label="超媒体协议"
          onValueChange={(value) => {
            if (value === 'hal' || value === 'hal-forms') onFormat(value);
          }}
        >
          <ToggleGroupItem value="hal">HAL</ToggleGroupItem>
          <ToggleGroupItem value="hal-forms">HAL-FORMS</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="flex gap-1">
        <Button
          size="xs"
          variant="outline"
          disabled={!chain.snapshot || chain.busy}
          onClick={() => preview('bruno')}
        >
          导出 .bru
        </Button>
        <Button
          size="xs"
          variant="outline"
          disabled={!chain.snapshot || chain.busy}
          onClick={() => preview('arazzo')}
        >
          导出 Arazzo 1.1
        </Button>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby={title}
        onClose={() => {
          requestId.current++;
        }}
        className="m-auto w-[min(48rem,90vw)] rounded-xl border border-border bg-surface p-4 text-foreground shadow-lg overscroll-contain backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-black/30"
      >
        <div className="flex flex-col gap-3">
          <h1 id={title} className="text-sm font-semibold">
            {kind === 'bruno' ? 'Bruno 集合预览' : 'Arazzo 1.1 工作流预览'}
          </h1>
          <p className="text-xs text-muted-foreground">
            {kind === 'arazzo'
              ? '导出包含 OpenAPI 3.1；动态导航、轮询等 Evidence 行为保留在扩展字段中。'
              : '导出当前业务流及其负向用例。身份凭证不写入集合。'}
          </p>
          {result && (
            <>
              <SelectField
                aria-label="预览文件"
                size="xs"
                value={file}
                onValueChange={setFile}
              >
                {Object.keys(result.files).map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectField>
              <pre
                className="max-h-[52vh] overflow-auto rounded-md bg-muted p-3 font-mono text-xs"
                tabIndex={0}
                aria-label="导出内容"
              >
                {result.files[file]}
              </pre>
              {result.directory && (
                <p role="status" className="wrap-anywhere text-xs text-success">
                  已保存：{result.directory}
                </p>
              )}
            </>
          )}
          {pending && (
            <p role="status" className="text-xs text-muted-foreground">
              正在准备导出…
            </p>
          )}
          {error && (
            <p role="alert" className="text-xs text-destructive">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <form method="dialog">
              <Button size="sm" variant="outline">
                关闭
              </Button>
            </form>
            <Button
              size="sm"
              disabled={pending || !result || !chain.snapshot}
              onClick={() => void exportSuite(kind, true)}
            >
              保存文件
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
