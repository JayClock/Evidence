import { useState } from 'react';
import { Button } from '@evidence-poc/desktop-ui-kit';

export function ExampleBody({
  label,
  body,
  stale,
}: {
  label: string;
  body: unknown;
  stale: boolean;
}) {
  const [notice, setNotice] = useState('');
  const text = JSON.stringify(body, null, 2);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('已复制');
    } catch {
      setNotice('复制失败，剪贴板不可用');
    }
  };
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-1">
        <h4 className="font-semibold">{label}</h4>
        <Button
          size="xs"
          disabled={stale}
          aria-label={`复制${label}`}
          onClick={() => void copy()}
        >
          复制
        </Button>
      </div>
      <pre
        aria-label={label}
        tabIndex={0}
        className="max-h-96 overflow-auto overscroll-contain rounded-md bg-code-surface p-3 text-[11px] leading-relaxed whitespace-pre-wrap text-code-foreground"
      >
        <code>{text}</code>
      </pre>
      {notice ? <p role="status">{notice}</p> : null}
    </div>
  );
}
