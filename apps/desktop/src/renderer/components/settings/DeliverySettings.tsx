import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@evidence/desktop-ui-kit';
import { equalJsonData } from '@evidence/schema';
import type { WorkspaceSettingsConfig } from '@evidence/desktop-contracts/settings';
import {
  SettingsChoices,
  SettingsFieldPair,
  SettingsGroup,
  SettingsInput,
  SettingsSelect,
  SettingsSection,
  SettingsToggle,
} from './SettingsFields';
import type {
  NumberField,
  SettingsErrors,
  SettingsNumbers,
  settingsRanges,
} from './workspaceSettingsDraft';

type Delivery = WorkspaceSettingsConfig['delivery'];
const formats = [
  {
    value: 'hal',
    label: 'HAL（默认）',
    detail: 'application/hal+json',
    description: '通过 _links 描述资源跳转与下一步操作。',
  },
  {
    value: 'hal-forms',
    label: 'HAL-FORMS',
    detail: 'application/prs.hal-forms+json',
    description: '通过 _templates 描述命令表单与字段元数据。',
  },
] as const;

export function DeliverySettings({
  value,
  saved,
  numbers,
  ranges,
  errors,
  onChange,
  onNumberChange,
}: {
  value: Delivery;
  saved: Delivery;
  numbers: SettingsNumbers;
  ranges: ReturnType<typeof settingsRanges>;
  errors: SettingsErrors;
  onChange: (next: Delivery) => void;
  onNumberChange: (field: NumberField, value: string) => void;
}) {
  const { auth, cache, idempotency, pagination } = value;
  const defaultSize = 'delivery.pagination.defaultPageSize';
  const maxSize = 'delivery.pagination.maxPageSize';
  const breaking =
    value.hypermediaFormat !== saved.hypermediaFormat ||
    !equalJsonData(
      [
        auth,
        cache,
        idempotency,
        pagination,
        numbers[defaultSize],
        numbers[maxSize],
      ],
      [
        saved.auth,
        saved.cache,
        saved.idempotency,
        saved.pagination,
        String(saved.pagination.defaultPageSize),
        String(saved.pagination.maxPageSize),
      ],
    );
  const command = `evidence export --verify --hypermedia ${value.hypermediaFormat}${value.bruno ? '' : ' --no-bruno'}${value.agentsMd ? '' : ' --no-agents-md'}${value.githubWorkflows ? '' : ' --no-github'}`;
  return (
    <>
      <SettingsSection
        title="交付产物与协议"
        description="定义服务对外发布的 HTTP 契约，以及导出时同步哪些文件。"
        file=".evidence/config.json"
      />
      {breaking && (
        <Alert variant="warning">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>破坏性契约变更（Breaking Change）</AlertTitle>
          <AlertDescription>
            认证、缓存、分页、幂等或媒体类型变更可能影响已有客户端。保存后会重新同步发布契约与验收套件。
          </AlertDescription>
        </Alert>
      )}
      <SettingsChoices
        title="超媒体格式"
        value={value.hypermediaFormat}
        choices={formats}
        onChange={(hypermediaFormat) =>
          onChange({ ...value, hypermediaFormat })
        }
      />
      <SettingsGroup title="身份认证">
        <SettingsSelect
          label="认证方案"
          name="delivery.auth.scheme"
          value={auth.scheme}
          description="决定 OpenAPI 的认证声明和 401 响应。无认证不生成这些声明；受信网关头仅供可信网关或本地夹具使用。Bearer 与 API Key 凭据在验收运行时单独提供。"
          choices={[
            ['none', '无认证'],
            ['header', '受信网关 / 测试头'],
            ['bearer', 'Bearer'],
            ['apiKey', 'API Key'],
          ]}
          onChange={(scheme) =>
            onChange({ ...value, auth: { ...auth, scheme } })
          }
        />
        <SettingsInput
          label="公开读取上下文（逗号分隔）"
          name="delivery.auth.publicReadContexts"
          description={
            <>
              这些上下文的 GET 可匿名访问，写入不受影响。填写上下文的
              key、kind（如 <code>domain</code>）或 ID；留空表示无例外。
            </>
          }
          value={auth.publicReadContexts.join(',')}
          onChange={(text) =>
            onChange({
              ...value,
              auth: { ...auth, publicReadContexts: text.split(',') },
            })
          }
        />
        {(auth.scheme === 'apiKey' || errors['delivery.auth.apiKeyHeader']) && (
          <SettingsInput
            label="API Key 请求头"
            name="delivery.auth.apiKeyHeader"
            value={auth.apiKeyHeader}
            description={
              <>
                填 OpenAPI 和验收使用的头名称，如 <code>X-API-Key</code>
                ，不填密钥本身。
              </>
            }
            error={errors['delivery.auth.apiKeyHeader']}
            onChange={(apiKeyHeader) =>
              onChange({ ...value, auth: { ...auth, apiKeyHeader } })
            }
          />
        )}
        {(auth.scheme === 'header' ||
          errors['delivery.auth.roleHeader'] ||
          errors['delivery.auth.actorHeader']) && (
          <>
            <SettingsInput
              label="角色请求头"
              name="delivery.auth.roleHeader"
              value={auth.roleHeader}
              description="携带调用者的业务角色，用来判断该角色能否执行操作。此处只填写头名称。"
              error={errors['delivery.auth.roleHeader']}
              onChange={(roleHeader) =>
                onChange({ ...value, auth: { ...auth, roleHeader } })
              }
            />
            <SettingsInput
              label="主体请求头"
              name="delivery.auth.actorHeader"
              value={auth.actorHeader}
              description="携带当前调用主体的标识，用于区分同一角色下的不同人或系统。此处只填写头名称。"
              error={errors['delivery.auth.actorHeader']}
              onChange={(actorHeader) =>
                onChange({ ...value, auth: { ...auth, actorHeader } })
              }
            />
          </>
        )}
      </SettingsGroup>
      <SettingsGroup title="集合写入幂等">
        <SettingsSelect
          label="集合写入幂等键"
          name="delivery.idempotency.collectionWriteMode"
          value={idempotency.collectionWriteMode}
          description="只影响非单例的集合 POST。可选或必填都会在契约中声明幂等头；必填还会生成重放和同键异体冲突验收。"
          choices={[
            ['disabled', '禁用'],
            ['optional', '可选'],
            ['required', '必填'],
          ]}
          onChange={(collectionWriteMode) =>
            onChange({
              ...value,
              idempotency: { ...idempotency, collectionWriteMode },
            })
          }
        />
        {(idempotency.collectionWriteMode !== 'disabled' ||
          errors['delivery.idempotency.headerName']) && (
          <>
            <SettingsInput
              label="幂等请求头"
              name="delivery.idempotency.headerName"
              value={idempotency.headerName}
              description={
                <>
                  客户端重试同一请求时在该头复用原键；常用名称是{' '}
                  <code>Idempotency-Key</code>。
                </>
              }
              error={errors['delivery.idempotency.headerName']}
              onChange={(headerName) =>
                onChange({
                  ...value,
                  idempotency: { ...idempotency, headerName },
                })
              }
            />
            <SettingsSelect
              label="同键异体状态码"
              name="delivery.idempotency.payloadMismatchStatus"
              value={idempotency.payloadMismatchStatus}
              description="同一个幂等键被用于不同请求体时，选择将其视为冲突（409）还是内容不可处理（422）。"
              choices={[
                [409, '409 Conflict'],
                [422, '422 Unprocessable Content'],
              ]}
              onChange={(payloadMismatchStatus) =>
                onChange({
                  ...value,
                  idempotency: { ...idempotency, payloadMismatchStatus },
                })
              }
            />
          </>
        )}
      </SettingsGroup>
      <SettingsGroup title="读取缓存">
        <SettingsInput
          label="领域缓存策略"
          name="delivery.cache.domainPolicy"
          value={cache.domainPolicy}
          description={
            <>
              领域读接口的 <code>Cache-Control</code>。例如{' '}
              <code>private, max-age=60</code> 表示仅私人缓存可直接复用 60 秒。
            </>
          }
          error={errors['delivery.cache.domainPolicy']}
          onChange={(domainPolicy) =>
            onChange({ ...value, cache: { ...cache, domainPolicy } })
          }
        />
        <SettingsInput
          label="凭证缓存策略"
          name="delivery.cache.evidencePolicy"
          value={cache.evidencePolicy}
          description={
            <>
              非领域读接口的 <code>Cache-Control</code>。敏感响应可用{' '}
              <code>no-store</code> 禁止缓存；<code>private, no-cache</code>{' '}
              允许私人缓存，但复用前须验证。
            </>
          }
          error={errors['delivery.cache.evidencePolicy']}
          onChange={(evidencePolicy) =>
            onChange({ ...value, cache: { ...cache, evidencePolicy } })
          }
        />
        <SettingsSelect
          label="ETag 范围"
          name="delivery.cache.etag"
          value={cache.etag}
          description={
            <>
              决定哪些 GET 声明 <code>ETag</code>、<code>If-None-Match</code> 和
              304。不支持条件请求的服务应选「禁用」。
            </>
          }
          choices={[
            ['none', '禁用'],
            ['terminal-and-domain', '终态凭证与领域'],
            ['all-get', '所有 GET'],
          ]}
          onChange={(etag) => onChange({ ...value, cache: { ...cache, etag } })}
        />
        <SettingsInput
          label="Vary 请求头（逗号分隔）"
          name="delivery.cache.vary"
          value={cache.vary.join(',')}
          description={
            <>
              列出会改变 GET 响应的请求头，如 <code>Accept</code>。受保护的
              Bearer / API Key 读取会自动加入认证头。
            </>
          }
          error={errors['delivery.cache.vary']}
          onChange={(text) =>
            onChange({ ...value, cache: { ...cache, vary: text.split(',') } })
          }
        />
      </SettingsGroup>
      <SettingsGroup title="集合分页">
        <SettingsSelect
          label="集合分页"
          name="delivery.pagination.style"
          value={pagination.style}
          description={
            <>
              仅影响集合 GET。不分页返回 <code>total</code>；游标用{' '}
              <code>cursor</code> / <code>limit</code>，返回{' '}
              <code>nextCursor</code>；偏移用 <code>offset</code> /{' '}
              <code>limit</code>，返回 <code>total</code> / <code>limit</code> /{' '}
              <code>offset</code>。
            </>
          }
          choices={[
            ['none', '不分页'],
            ['cursor', '游标'],
            ['offset', '偏移'],
          ]}
          onChange={(style) =>
            onChange({ ...value, pagination: { ...pagination, style } })
          }
        />
        {(pagination.style !== 'none' ||
          errors[defaultSize] ||
          errors[maxSize]) && (
          <SettingsFieldPair>
            <SettingsInput
              label="默认分页大小"
              name={defaultSize}
              value={numbers[defaultSize]}
              description={
                <>
                  集合 GET 未传 <code>limit</code>{' '}
                  时返回的默认条数，不得超过最大分页大小。
                </>
              }
              range={ranges[defaultSize]}
              error={errors[defaultSize]}
              onChange={(text) => onNumberChange(defaultSize, text)}
            />
            <SettingsInput
              label="最大分页大小"
              name={maxSize}
              value={numbers[maxSize]}
              description={
                <>
                  客户端可请求的 <code>limit</code>{' '}
                  上限，用来限制单次读取的成本。
                </>
              }
              range={ranges[maxSize]}
              error={errors[maxSize]}
              onChange={(text) => onNumberChange(maxSize, text)}
            />
          </SettingsFieldPair>
        )}
      </SettingsGroup>
      <SettingsGroup title="自动同步的交付产物">
        <SettingsToggle
          name="delivery.bruno"
          label="生成 Bruno 接口调试集合"
          checked={value.bruno}
          onChange={(bruno) => onChange({ ...value, bruno })}
          description={
            <>
              导出 Bruno 调试请求。关闭后仍生成原生验收套件，并保留已有的 Bruno
              文件。
            </>
          }
        />
        <SettingsToggle
          name="delivery.agentsMd"
          label="同步 AI 助手的工作区指引"
          checked={value.agentsMd}
          onChange={(agentsMd) => onChange({ ...value, agentsMd })}
          description={
            <>
              导出时更新 <code>AGENTS.md</code> 和已有 <code>CLAUDE.md</code> 的
              Evidence 托管段落；关闭后不再更新，不删除已有指引。
            </>
          }
        />
        <SettingsToggle
          name="delivery.githubWorkflows"
          label="托管 GitHub Actions 工作流"
          checked={value.githubWorkflows}
          onChange={(githubWorkflows) =>
            onChange({ ...value, githubWorkflows })
          }
          description={
            <>
              生成契约与验收等托管工作流。关闭后不再更新，已提交的工作流仍可能在
              GitHub 运行。
            </>
          }
        />
      </SettingsGroup>
      <div className="flex flex-col gap-2">
        <h4 className="text-xs font-semibold">等效 CLI 校验命令</h4>
        <pre className="overflow-x-auto rounded-md border border-border bg-muted p-3 text-xs">
          <code>{command}</code>
        </pre>
      </div>
    </>
  );
}
