import { useEffect, useId, useRef } from 'react';
import { Input, Label } from '@evidence-poc/desktop-ui-kit';
import type {
  WorkspaceSettingsConfig,
  WorkspaceSettingsSnapshot,
} from '@evidence-poc/desktop-contracts/settings';
import { SettingsSection, SettingsToggle } from './SettingsFields';

export type AcceptanceNumber =
  keyof WorkspaceSettingsSnapshot['acceptanceLimits'];
export type AcceptanceNumbers = Record<AcceptanceNumber, string>;
export const acceptanceFields = {
  timeoutMs: '单次 HTTP 请求超时（ms）',
  concurrency: '最大并发场景流数',
} satisfies Record<AcceptanceNumber, string>;
export const acceptanceNumbers = ['timeoutMs', 'concurrency'] as const;
export const isAcceptanceNumber = (
  value: string,
  { min, max }: { min: number; max: number },
) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= min && number <= max;
};

export function AcceptanceSettings({
  value,
  numbers,
  limits,
  invalid,
  onNumberChange,
  onChange,
}: {
  value: WorkspaceSettingsConfig['acceptance'];
  numbers: AcceptanceNumbers;
  limits: WorkspaceSettingsSnapshot['acceptanceLimits'];
  invalid: AcceptanceNumber | null;
  onNumberChange: (field: AcceptanceNumber, value: string) => void;
  onChange: (value: WorkspaceSettingsConfig['acceptance']) => void;
}) {
  const id = useId();
  const invalidInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (invalid) invalidInput.current?.focus();
  }, [invalid]);
  return (
    <>
      <SettingsSection
        title="验收与门禁默认策略"
        description={
          <>
            为 <code>evidence test</code> 与 GitHub Actions 设置工作区默认值。
          </>
        }
        file=".evidence/config.json"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {acceptanceNumbers.map((field) => (
          <div
            key={field}
            className="flex flex-col gap-1.5"
            data-invalid={invalid === field || undefined}
          >
            <Label htmlFor={`${id}-${field}`}>{acceptanceFields[field]}</Label>
            <Input
              ref={invalid === field ? invalidInput : undefined}
              id={`${id}-${field}`}
              name={field}
              type="number"
              step={1}
              required
              min={limits[field].min}
              max={limits[field].max}
              value={numbers[field]}
              aria-invalid={invalid === field || undefined}
              aria-describedby={`${id}-${field}-range`}
              onChange={(event) => onNumberChange(field, event.target.value)}
            />
            <p
              id={`${id}-${field}-range`}
              className="text-xs text-muted-foreground"
            >
              整数，{limits[field].min}–{limits[field].max}
            </p>
          </div>
        ))}
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">门禁策略</legend>
        <div className="rounded-lg border border-border">
          <SettingsToggle
            name="allowDrift"
            label="允许响应 Schema 漂移"
            checked={value.allowDrift}
            onChange={(allowDrift) => onChange({ ...value, allowDrift })}
            description="报告响应结构漂移警告，允许仅有漂移的验收结果通过。"
          />
          <SettingsToggle
            name="allowPending"
            label="允许 Pending DoD 结果"
            checked={value.allowPending}
            onChange={(allowPending) => onChange({ ...value, allowPending })}
            description="仅在 DoD 门禁生效。执行错误和严格模式下的 Schema 漂移仍会阻断。"
          />
        </div>
      </fieldset>
    </>
  );
}
