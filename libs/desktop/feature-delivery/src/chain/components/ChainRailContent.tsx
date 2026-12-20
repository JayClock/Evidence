import type { ReactNode } from 'react';
import { Copy } from 'lucide-react';
import { Button, toast } from '@evidence/desktop-ui-kit';
import type { ChainSnapshot } from '@evidence/desktop-contracts/chainDebug';

export type ChainStep = ChainSnapshot['steps'][number];
export type EntityLabel = (id: string) => string;

const json = (value: unknown) => JSON.stringify(value, null, 2) ?? '—';
export const displayValue = (value: unknown) =>
  typeof value === 'string' ? value : json(value);

export function ChainJson({ value }: { value: unknown }) {
  return (
    <pre className="min-w-0 rounded-md bg-muted p-2 font-mono text-[11px] whitespace-pre-wrap wrap-anywhere">
      {json(value)}
    </pre>
  );
}

export function ChainCopy({
  label,
  value,
  raw = false,
}: {
  label: string;
  value: unknown;
  raw?: boolean;
}) {
  return (
    <Button
      type="button"
      size="xs"
      variant="ghost"
      className="shrink-0"
      aria-label={label}
      title={label}
      disabled={value === undefined || value === ''}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(
            raw ? String(value) : json(value),
          );
          toast.success('已复制到剪贴板');
        } catch {
          toast.error('未能写入剪贴板，可选中文本手动复制。');
        }
      }}
    >
      <Copy aria-hidden="true" className="size-3" />
    </Button>
  );
}

export function ChainVariables({
  label,
  rows,
  source = false,
}: {
  label: string;
  rows: readonly { name: string; value: unknown; source?: ReactNode }[];
  source?: boolean;
}) {
  return (
    <table
      aria-label={label}
      className="w-full table-fixed text-left text-[11px] wrap-anywhere"
    >
      <thead className="border-b border-border text-muted-foreground">
        <tr>
          <th scope="col" className="w-[28%] p-1 font-medium">
            变量
          </th>
          <th scope="col" className="p-1 font-medium">
            值
          </th>
          {source && (
            <th scope="col" className="w-[47%] p-1 font-medium">
              来源
            </th>
          )}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.name} className="border-b border-border align-top">
            <th scope="row" className="p-1 text-left font-mono font-medium">
              {row.name}
            </th>
            <td className="p-1 font-mono whitespace-pre-wrap">
              {displayValue(row.value)}
            </td>
            {source && <td className="p-1">{row.source}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
