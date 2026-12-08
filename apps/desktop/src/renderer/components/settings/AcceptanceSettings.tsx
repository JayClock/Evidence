import { Alert, AlertDescription, AlertTitle } from '@evidence/desktop-ui-kit';
import type { WorkspaceSettingsConfig } from '@evidence/desktop-contracts/settings';
import {
  SettingsFieldPair,
  SettingsGroup,
  SettingsInput,
  SettingsSection,
  SettingsSelect,
  SettingsToggle,
} from './SettingsFields';
import {
  conditionalGetRequiresEtag,
  strictOwnershipRequiresAuth,
  type NumberField,
  type SettingsErrors,
  type SettingsNumbers,
  type settingsRanges,
} from './workspaceSettingsDraft';

export function AcceptanceSettings({
  value,
  saved,
  delivery,
  numbers,
  ranges,
  errors,
  onNumberChange,
  onChange,
}: {
  value: WorkspaceSettingsConfig['acceptance'];
  saved: WorkspaceSettingsConfig['acceptance'];
  delivery: WorkspaceSettingsConfig['delivery'];
  numbers: SettingsNumbers;
  ranges: ReturnType<typeof settingsRanges>;
  errors: SettingsErrors;
  onNumberChange: (field: NumberField, value: string) => void;
  onChange: (value: WorkspaceSettingsConfig['acceptance']) => void;
}) {
  const { ownership, clockHeader, verifyConditionalGet } = value;
  const hasEtag = delivery.cache.etag !== 'none';
  const hasAuth = delivery.auth.scheme !== 'none';
  const numeric = (name: NumberField) => ({
    name,
    value: numbers[name],
    range: ranges[name],
    error: errors[name],
    onChange: (text: string) => onNumberChange(name, text),
  });
  return (
    <>
      <SettingsSection
        title="验收与门禁默认策略"
        description={
          <>
            设置 <code>evidence test</code> 的执行默认值，以及哪些结果阻断验收。
          </>
        }
        file=".evidence/config.json"
      />
      {(ownership.mode !== saved.ownership.mode ||
        ownership.rejectionStatus !== saved.ownership.rejectionStatus ||
        clockHeader !== saved.clockHeader ||
        verifyConditionalGet !== saved.verifyConditionalGet) && (
        <Alert variant="warning">
          <AlertTitle>验收契约变更（Breaking Change）</AlertTitle>
          <AlertDescription>
            保存后会重新生成验收套件；目标服务须支持所选的身份、缓存与时钟协议。
          </AlertDescription>
        </Alert>
      )}
      <SettingsGroup title="执行目标与时钟">
        <SettingsInput
          label="默认目标地址"
          name="acceptance.targetHost"
          value={value.targetHost}
          description={
            <>
              用于 <code>evidence test</code> 和生成的 Bruno 环境。填 HTTP(S)
              服务地址，如 <code>http://localhost:8080</code>
              ，不含路径或凭据；命令行可用 <code>--target</code> 覆盖。
            </>
          }
          error={errors['acceptance.targetHost']}
          onChange={(targetHost) => onChange({ ...value, targetHost })}
        />
        <SettingsInput
          label="测试时钟请求头（留空禁用）"
          name="acceptance.clockHeader"
          value={clockHeader ?? ''}
          description="受信测试环境通过此头接收故事步骤的业务时间。留空则不发送测试时钟、由目标服务使用自身时钟，截止期过期用例会标为跳过。"
          error={errors['acceptance.clockHeader']}
          onChange={(text) => onChange({ ...value, clockHeader: text || null })}
        />
      </SettingsGroup>
      <SettingsGroup title="异步轮询与并发">
        <SettingsFieldPair>
          <SettingsInput
            {...numeric('acceptance.timeoutMs')}
            label="单次 HTTP 请求超时（ms）"
            description="每个请求最多等待多久，包括轮询发出的单次请求；不是整个场景的时间上限。"
          />
          <SettingsInput
            {...numeric('acceptance.concurrency')}
            label="最大并发场景流数"
            description="同一验收阶段内最多并行执行的场景流数。共享测试环境资源有限时可调低。"
          />
        </SettingsFieldPair>
        <SettingsFieldPair>
          <SettingsInput
            {...numeric('acceptance.asyncPoll.maxAttempts')}
            label="异步轮询最大尝试次数"
            description="收到 202 后最多查询多少次；达到上限仍未取得预期结果，相关验收即失败。"
          />
          <SettingsInput
            {...numeric('acceptance.asyncPoll.intervalMs')}
            label="异步轮询间隔（ms）"
            description="两次结果查询之间的等待时间；调大可减少轮询压力，但结果发现得更晚。"
          />
        </SettingsFieldPair>
        <SettingsInput
          {...numeric('acceptance.singletonRaceConcurrency')}
          compact
          label="单例并发请求数（1 表示不测试）"
          description="大于 1 时并发请求同一个单例槽位，检查只有一次写入成功，其余返回 409；设为 1 不生成该用例。"
        />
      </SettingsGroup>
      <SettingsGroup title="实例归属与条件 GET">
        <SettingsSelect
          label="实例归属校验"
          name="acceptance.ownership.mode"
          value={ownership.mode}
          description={
            <>
              严格模式检查同角色的其他主体不能访问该实例。运行时通过{' '}
              <code>--auth-profiles</code> 或{' '}
              <code>EVIDENCE_ACCEPTANCE_AUTH_PROFILES</code>{' '}
              提供两个不同主体；关闭只会取消该项验收。
              {!hasAuth && !errors['acceptance.ownership.mode'] && (
                <> {strictOwnershipRequiresAuth}</>
              )}
            </>
          }
          error={errors['acceptance.ownership.mode']}
          choices={[
            ['off', '关闭'],
            ['strict', '严格', !hasAuth && ownership.mode !== 'strict'],
          ]}
          onChange={(mode) =>
            onChange({ ...value, ownership: { ...ownership, mode } })
          }
        />
        {ownership.mode === 'strict' && (
          <SettingsSelect
            label="跨主体拒绝状态码"
            name="acceptance.ownership.rejectionStatus"
            value={ownership.rejectionStatus}
            description="选择验收期望：403 明确告诉调用方没有权限；404 不向调用方透露实例是否存在。"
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
        <SettingsToggle
          name="acceptance.verifyConditionalGet"
          label="验证条件 GET（304）"
          checked={verifyConditionalGet}
          disabled={!hasEtag && !verifyConditionalGet}
          onChange={(verifyConditionalGet) =>
            onChange({ ...value, verifyConditionalGet })
          }
          description={
            <>
              首次 GET 读取 ETag，再携带 <code>If-None-Match</code>{' '}
              请求，检查未修改时返回 304 且没有响应体。
              {!hasEtag && !errors['acceptance.verifyConditionalGet'] && (
                <> {conditionalGetRequiresEtag}</>
              )}
            </>
          }
          error={errors['acceptance.verifyConditionalGet']}
        />
      </SettingsGroup>
      <SettingsGroup title="门禁放行策略">
        <SettingsToggle
          name="acceptance.allowDrift"
          label="允许响应 Schema 漂移"
          checked={value.allowDrift}
          onChange={(allowDrift) => onChange({ ...value, allowDrift })}
          description="仅将响应与契约不一致降为警告，状态码、业务断言和执行错误仍按原规则判定。"
        />
        <SettingsToggle
          name="acceptance.allowPending"
          label="允许 Pending DoD 结果"
          checked={value.allowPending}
          onChange={(allowPending) => onChange({ ...value, allowPending })}
          description="仅在 DoD 门禁允许部分未通过的结果标为待完成；执行错误和严格模式下的 Schema 漂移仍会阻断。"
        />
      </SettingsGroup>
    </>
  );
}
