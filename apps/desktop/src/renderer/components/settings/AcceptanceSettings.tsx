import { useEffect, useId, useRef } from 'react';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Input,
  Label,
} from '@evidence/desktop-ui-kit';
import type {
  WorkspaceSettingsConfig,
  WorkspaceSettingsSnapshot,
} from '@evidence/desktop-contracts/settings';
import {
  SettingsInput,
  SettingsSection,
  SettingsSelect,
  SettingsToggle,
} from './SettingsFields';

export type AcceptanceNumber = (typeof acceptanceNumbers)[number];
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
  saved,
  numbers,
  limits,
  invalid,
  onNumberChange,
  onChange,
}: {
  value: WorkspaceSettingsConfig['acceptance'];
  saved: WorkspaceSettingsConfig['acceptance'];
  numbers: AcceptanceNumbers;
  limits: WorkspaceSettingsSnapshot['acceptanceLimits'];
  invalid: AcceptanceNumber | null;
  onNumberChange: (field: AcceptanceNumber, value: string) => void;
  onChange: (value: WorkspaceSettingsConfig['acceptance']) => void;
}) {
  const id = useId();
  const { ownership, asyncPoll, clockHeader, verifyConditionalGet } = value;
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
      {(ownership.mode !== saved.ownership.mode ||
        ownership.rejectionStatus !== saved.ownership.rejectionStatus ||
        clockHeader !== saved.clockHeader ||
        verifyConditionalGet !== saved.verifyConditionalGet) && (
        <Alert variant="warning">
          <AlertTitle>验收契约变更（Breaking Change）</AlertTitle>
          <AlertDescription>
            目标服务必须支持相应的身份、缓存和时钟协议。开启严格归属需要在运行时提供同角色、不同主体的凭据。
          </AlertDescription>
        </Alert>
      )}
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">目标与 HTTP 断言</legend>
        <SettingsInput
          label="默认目标地址"
          name="target-host"
          value={value.targetHost}
          onChange={(targetHost) => onChange({ ...value, targetHost })}
        />
        <SettingsInput
          label="测试时钟请求头（留空禁用）"
          name="clock-header"
          value={clockHeader ?? ''}
          onChange={(text) => onChange({ ...value, clockHeader: text || null })}
        />
        <SettingsSelect
          label="实例归属校验"
          name="ownership-mode"
          value={ownership.mode}
          choices={[
            ['off', '关闭'],
            ['strict', '严格'],
          ]}
          onChange={(mode) =>
            onChange({ ...value, ownership: { ...ownership, mode } })
          }
        />
        {ownership.mode === 'strict' && (
          <SettingsSelect
            label="跨主体拒绝状态码"
            name="ownership-status"
            value={ownership.rejectionStatus}
            choices={[
              [403, '403 Forbidden'],
              [404, '404 Not Found'],
            ]}
            onChange={(rejectionStatus) =>
              onChange({
                ...value,
                ownership: { ...ownership, rejectionStatus },
              })
            }
          />
        )}
        <SettingsInput
          label="异步轮询最大尝试次数"
          name="poll-attempts"
          value={asyncPoll.maxAttempts || ''}
          range={limits.asyncPoll.maxAttempts}
          onChange={(text) =>
            onChange({
              ...value,
              asyncPoll: { ...asyncPoll, maxAttempts: Number(text) },
            })
          }
        />
        <SettingsInput
          label="异步轮询间隔（ms）"
          name="poll-interval"
          value={asyncPoll.intervalMs || ''}
          range={limits.asyncPoll.intervalMs}
          onChange={(text) =>
            onChange({
              ...value,
              asyncPoll: { ...asyncPoll, intervalMs: Number(text) },
            })
          }
        />
        <SettingsInput
          label="单例并发请求数（1 表示不测试）"
          name="singleton-concurrency"
          value={value.singletonRaceConcurrency || ''}
          range={limits.singletonRaceConcurrency}
          onChange={(text) =>
            onChange({ ...value, singletonRaceConcurrency: Number(text) })
          }
        />
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">门禁策略</legend>
        <div className="rounded-lg border border-border">
          <SettingsToggle
            name="verifyConditionalGet"
            label="验证条件 GET（304）"
            checked={verifyConditionalGet}
            onChange={(verifyConditionalGet) =>
              onChange({ ...value, verifyConditionalGet })
            }
            description="对支持 ETag 的 GET 用 If-None-Match 验证空响应体。"
          />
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
