import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@evidence/desktop-ui-kit';
import { equalJsonData, WORKSPACE_ACCEPTANCE_LIMITS } from '@evidence/schema';
import type { WorkspaceSettingsConfig } from '@evidence/desktop-contracts/settings';
import {
  SettingsChoices,
  SettingsInput,
  SettingsSelect,
  SettingsSection,
  SettingsToggle,
} from './SettingsFields';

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
  onChange,
}: {
  value: Delivery;
  saved: Delivery;
  onChange: (next: Delivery) => void;
}) {
  const { auth, cache, idempotency, pagination } = value;
  const breaking =
    value.hypermediaFormat !== saved.hypermediaFormat ||
    !equalJsonData(
      [auth, cache, idempotency, pagination],
      [saved.auth, saved.cache, saved.idempotency, saved.pagination],
    );
  const command = `evidence export --verify --hypermedia ${value.hypermediaFormat}${value.bruno ? '' : ' --no-bruno'}${value.githubWorkflows ? '' : ' --no-github'}`;
  return (
    <>
      <SettingsSection
        title="交付产物与协议"
        description="为 OpenAPI 契约、验收断言和接口预览选择超媒体格式。"
        file=".evidence/config.json"
      />
      <SettingsChoices
        title="超媒体格式"
        value={value.hypermediaFormat}
        choices={formats}
        onChange={(hypermediaFormat) =>
          onChange({ ...value, hypermediaFormat })
        }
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
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">认证与请求语义</legend>
        <SettingsSelect
          label="认证方案"
          name="auth-scheme"
          value={auth.scheme}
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
          name="public-read-contexts"
          value={auth.publicReadContexts.join(',')}
          onChange={(text) =>
            onChange({
              ...value,
              auth: {
                ...auth,
                publicReadContexts: text ? text.split(',') : [],
              },
            })
          }
        />
        {auth.scheme === 'apiKey' && (
          <SettingsInput
            label="API Key 请求头"
            name="api-key-header"
            value={auth.apiKeyHeader}
            onChange={(apiKeyHeader) =>
              onChange({ ...value, auth: { ...auth, apiKeyHeader } })
            }
          />
        )}
        {auth.scheme === 'header' && (
          <>
            <SettingsInput
              label="角色请求头"
              name="role-header"
              value={auth.roleHeader}
              onChange={(roleHeader) =>
                onChange({ ...value, auth: { ...auth, roleHeader } })
              }
            />
            <SettingsInput
              label="主体请求头"
              name="actor-header"
              value={auth.actorHeader}
              onChange={(actorHeader) =>
                onChange({ ...value, auth: { ...auth, actorHeader } })
              }
            />
          </>
        )}
        <SettingsSelect
          label="集合写入幂等键"
          name="idempotency-mode"
          value={idempotency.collectionWriteMode}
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
        {idempotency.collectionWriteMode !== 'disabled' && (
          <>
            <SettingsInput
              label="幂等请求头"
              name="idempotency-header"
              value={idempotency.headerName}
              onChange={(headerName) =>
                onChange({
                  ...value,
                  idempotency: { ...idempotency, headerName },
                })
              }
            />
            <SettingsSelect
              label="同键异体状态码"
              name="idempotency-status"
              value={idempotency.payloadMismatchStatus}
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
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">读取缓存与分页</legend>
        <SettingsInput
          label="领域缓存策略"
          name="domain-cache"
          value={cache.domainPolicy}
          onChange={(domainPolicy) =>
            onChange({ ...value, cache: { ...cache, domainPolicy } })
          }
        />
        <SettingsInput
          label="凭证缓存策略"
          name="evidence-cache"
          value={cache.evidencePolicy}
          onChange={(evidencePolicy) =>
            onChange({ ...value, cache: { ...cache, evidencePolicy } })
          }
        />
        <SettingsSelect
          label="ETag 范围"
          name="etag"
          value={cache.etag}
          choices={[
            ['none', '禁用'],
            ['terminal-and-domain', '终态凭证与领域'],
            ['all-get', '所有 GET'],
          ]}
          onChange={(etag) => onChange({ ...value, cache: { ...cache, etag } })}
        />
        <SettingsInput
          label="Vary 请求头（逗号分隔）"
          name="cache-vary"
          value={cache.vary.join(',')}
          onChange={(text) =>
            onChange({
              ...value,
              cache: { ...cache, vary: text ? text.split(',') : [] },
            })
          }
        />
        <SettingsSelect
          label="集合分页"
          name="pagination-style"
          value={pagination.style}
          choices={[
            ['none', '不分页'],
            ['cursor', '游标'],
            ['offset', '偏移'],
          ]}
          onChange={(style) =>
            onChange({ ...value, pagination: { ...pagination, style } })
          }
        />
        {pagination.style !== 'none' && (
          <>
            <SettingsInput
              label="默认分页大小"
              name="page-size"
              value={pagination.defaultPageSize || ''}
              range={WORKSPACE_ACCEPTANCE_LIMITS.pagination}
              onChange={(text) =>
                onChange({
                  ...value,
                  pagination: { ...pagination, defaultPageSize: Number(text) },
                })
              }
            />
            <SettingsInput
              label="最大分页大小"
              name="max-page-size"
              value={pagination.maxPageSize || ''}
              range={WORKSPACE_ACCEPTANCE_LIMITS.pagination}
              onChange={(text) =>
                onChange({
                  ...value,
                  pagination: { ...pagination, maxPageSize: Number(text) },
                })
              }
            />
          </>
        )}
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">
          自动同步的交付产物
        </legend>
        <div className="rounded-lg border border-border">
          <SettingsToggle
            name="bruno"
            label="生成 Bruno 接口调试集合"
            checked={value.bruno}
            onChange={(bruno) => onChange({ ...value, bruno })}
            description={
              <>
                输出 <code>.evidence/acceptance/bruno.json</code> 与{' '}
                <code>*.bru</code>。关闭后保留现有文件，可手动移除。
              </>
            }
          />
          <SettingsToggle
            name="githubWorkflows"
            label="托管 GitHub Actions 工作流"
            checked={value.githubWorkflows}
            onChange={(githubWorkflows) =>
              onChange({ ...value, githubWorkflows })
            }
            description={
              <>
                输出 <code>.github/workflows/evidence-*.yml</code>
                。关闭后已提交的工作流仍会在 GitHub 运行，可手动移除。
              </>
            }
          />
        </div>
      </fieldset>
      <div className="flex flex-col gap-2">
        <h4 className="text-xs font-semibold">等效 CLI 校验命令</h4>
        <pre className="overflow-x-auto rounded-md border border-border bg-muted p-3 text-xs">
          <code>{command}</code>
        </pre>
      </div>
    </>
  );
}
