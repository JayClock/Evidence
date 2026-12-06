import { useEffect, useState } from 'react';
import { Button } from '@evidence-poc/desktop-ui-kit';

export function DeliveryCopyButton({
  label,
  success,
  getText,
  size,
}: {
  label: string;
  success: string;
  getText: (() => string) | undefined;
  size?: 'xs';
}) {
  const [notice, setNotice] = useState('');
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 2200);
    return () => clearTimeout(timer);
  }, [notice]);

  const copy = async () => {
    if (!getText) return;
    let message = success;
    try {
      if (!navigator.clipboard) throw new Error('剪贴板不可用');
      await navigator.clipboard.writeText(getText());
    } catch (error) {
      message = `复制失败：${error instanceof Error ? error.message : String(error)}`;
    }
    setNotice((previous) =>
      previous === message ? `${message}\u00a0` : message,
    );
  };

  return (
    <span className="relative inline-flex">
      <Button
        type="button"
        size={size}
        disabled={!getText}
        onClick={() => void copy()}
      >
        {label}
      </Button>
      <span
        role="status"
        className="pointer-events-none absolute end-0 top-full z-10 mt-1 w-max max-w-56 rounded-md border border-border bg-surface px-2 py-1 text-[11px] text-foreground shadow-overlay [overflow-wrap:anywhere] empty:opacity-0"
      >
        {getText ? notice : ''}
      </span>
    </span>
  );
}
