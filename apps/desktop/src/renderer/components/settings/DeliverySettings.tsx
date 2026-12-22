import { useFormContext, useFormState, useWatch } from 'react-hook-form';
import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@evidence/desktop-ui-kit';
import { equalJsonData } from '@evidence/schema';
import type {
  WorkspaceSettingsConfig,
  WorkspaceSettingsSnapshot,
} from '@evidence/desktop-contracts/settings';
import {
  FormSettingsInput,
  FormSettingsSelect,
  FormSettingsToggle,
  SettingsFieldPair,
  SettingsGroup,
  SettingsSection,
  SettingsToggle,
} from './SettingsFields';

type Delivery = WorkspaceSettingsConfig['delivery'];

type Props = {
  saved: Delivery;
  ranges: WorkspaceSettingsSnapshot['acceptanceLimits'];
};

const listValue = (value: string) => value.split(',');
const listText = (value: unknown) =>
  Array.isArray(value) ? value.join(',') : String(value ?? '');

export function DeliverySettings({ saved, ranges }: Props) {
  const value = useWatch<WorkspaceSettingsConfig, 'delivery'>({
    name: 'delivery',
  });
  const { setValue } = useFormContext<WorkspaceSettingsConfig>();
  const { errors } = useFormState<WorkspaceSettingsConfig>();
  if (!value) return null;

  const deliveryErrors = errors.delivery;
  const { types = [], mock = [] } = value.development ?? {};
  const { auth, cache, idempotency, pagination, hypermedia } = value;
  const breaking = !equalJsonData(
    [auth, cache, idempotency, pagination, hypermedia],
    [
      saved.auth,
      saved.cache,
      saved.idempotency,
      saved.pagination,
      saved.hypermedia,
    ],
  );
  const command = `evidence export --verify${value.agentsMd ? '' : ' --no-agents-md'}${value.githubWorkflows ? '' : ' --no-github'}`;
  return (
    <>
      <SettingsSection
        title="交付产物与协议"
        description="模型变更时自动同步 OpenAPI 契约、原生验收清单、Bruno 集合与契约索引和输出摘要。"
        file=".evidence/config.json"
      />
      {breaking && (
        <Alert variant="warning">
          <TriangleAlert aria-hidden="true" />
          <AlertTitle>破坏性契约变更（Breaking Change）</AlertTitle>
          <AlertDescription>
            认证、缓存、分页、幂等或资源链接变更可能影响已有客户端。保存后会重新同步发布契约与验收套件。
          </AlertDescription>
        </Alert>
      )}
      <SettingsGroup title="身份认证">
        <FormSettingsSelect
          label="认证方案"
          name="delivery.auth.scheme"
          description="决定 OpenAPI 的认证声明和 401 响应。无认证不生成这些声明；受信网关头仅供可信网关或本地夹具使用。Bearer 与 API Key 凭据在验收运行时单独提供。"
          choices={[
            ['none', '无认证'],
            ['header', '受信网关 / 测试头'],
            ['bearer', 'Bearer'],
            ['apiKey', 'API Key'],
          ]}
        />
        <FormSettingsInput
          label="公开读取上下文（逗号分隔）"
          name="delivery.auth.publicReadContexts"
          description={
            <>
              这些上下文的 GET 可匿名访问，写入不受影响。填写上下文的
              key、kind（如 <code>domain</code>）或 ID；留空表示无例外。
            </>
          }
          format={listText}
          parse={listValue}
        />
        {(auth.scheme === 'apiKey' || deliveryErrors?.auth?.apiKeyHeader) && (
          <FormSettingsInput
            label="API Key 请求头"
            name="delivery.auth.apiKeyHeader"
            description={
              <>
                填 OpenAPI 和验收使用的头名称，如 <code>X-API-Key</code>
                ，不填密钥本身。
              </>
            }
          />
        )}
        {(auth.scheme === 'header' ||
          deliveryErrors?.auth?.roleHeader ||
          deliveryErrors?.auth?.actorHeader) && (
          <>
            <FormSettingsInput
              label="角色请求头"
              name="delivery.auth.roleHeader"
              description="携带调用者的业务角色，用来判断该角色能否执行操作。此处只填写头名称。"
            />
            <FormSettingsInput
              label="主体请求头"
              name="delivery.auth.actorHeader"
              description="携带当前调用主体的标识，用于区分同一角色下的不同人或系统。此处只填写头名称。"
            />
          </>
        )}
      </SettingsGroup>
      <SettingsGroup title="集合写入幂等">
        <FormSettingsSelect
          label="集合写入幂等键"
          name="delivery.idempotency.collectionWriteMode"
          description="只影响非单例的集合 POST。可选或必填都会在契约中声明幂等头；必填还会生成重放和同键异体冲突验收。"
          choices={[
            ['disabled', '禁用'],
            ['optional', '可选'],
            ['required', '必填'],
          ]}
        />
        {(idempotency.collectionWriteMode !== 'disabled' ||
          deliveryErrors?.idempotency?.headerName) && (
          <>
            <FormSettingsInput
              label="幂等请求头"
              name="delivery.idempotency.headerName"
              description={
                <>
                  客户端重试同一请求时在该头复用原键。常用名称是{' '}
                  <code>Idempotency-Key</code>。
                </>
              }
            />
            <FormSettingsSelect
              label="同键异体状态码"
              name="delivery.idempotency.payloadMismatchStatus"
              description="同一个幂等键被用于不同请求体时，选择将其视为冲突（409）还是内容不可处理（422）。"
              choices={[
                [409, '409 Conflict'],
                [422, '422 Unprocessable Content'],
              ]}
            />
          </>
        )}
      </SettingsGroup>
      <SettingsGroup title="读取缓存">
        <FormSettingsInput
          label="领域缓存策略"
          name="delivery.cache.domainPolicy"
          description={
            <>
              领域读接口的 <code>Cache-Control</code>。例如{' '}
              <code>private, max-age=60</code> 表示仅私人缓存可直接复用 60 秒。
            </>
          }
        />
        <FormSettingsInput
          label="凭证缓存策略"
          name="delivery.cache.evidencePolicy"
          description={
            <>
              非领域读接口的 <code>Cache-Control</code>。敏感响应可用{' '}
              <code>no-store</code> 禁止缓存；<code>private, no-cache</code>{' '}
              允许私人缓存，但复用前须验证。
            </>
          }
        />
        <FormSettingsSelect
          label="ETag 范围"
          name="delivery.cache.etag"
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
        />
        <FormSettingsInput
          label="Vary 请求头（逗号分隔）"
          name="delivery.cache.vary"
          description={
            <>
              列出会改变 GET 响应的请求头，如 <code>Accept</code>。受保护的
              Bearer / API Key 读取会自动加入认证头。
            </>
          }
          format={listText}
          parse={listValue}
        />
      </SettingsGroup>
      <SettingsGroup title="集合分页">
        <FormSettingsSelect
          label="集合分页"
          name="delivery.pagination.style"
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
        />
        {(pagination.style !== 'none' ||
          deliveryErrors?.pagination?.defaultPageSize ||
          deliveryErrors?.pagination?.maxPageSize) && (
          <SettingsFieldPair>
            <FormSettingsInput
              label="默认分页大小"
              name="delivery.pagination.defaultPageSize"
              description={
                <>
                  集合 GET 未传 <code>limit</code>{' '}
                  时返回的默认条数，不得超过最大分页大小。
                </>
              }
              range={ranges.pagination}
            />
            <FormSettingsInput
              label="最大分页大小"
              name="delivery.pagination.maxPageSize"
              description={
                <>
                  客户端可请求的 <code>limit</code>{' '}
                  上限，用来限制单次读取的成本。
                </>
              }
              range={ranges.pagination}
            />
          </SettingsFieldPair>
        )}
      </SettingsGroup>
      <SettingsGroup title="HAL 资源导航">
        <FormSettingsToggle
          name="delivery.hypermedia.exposeApiRoot"
          label="发布 API 根入口"
          description="客户端可从 GET / 发现可访问的集合、操作和服务文档。"
        />
        <FormSettingsToggle
          name="delivery.hypermedia.exposeTopLevelCollections"
          label="自动生成顶层集合查阅故事"
          description="同步故事时，为顶层创建操作补充同路径的集合查询。关闭后仍可编写查阅故事。"
        />
        <FormSettingsInput
          name="delivery.hypermedia.curieHrefTemplate"
          label="关系文档地址模板"
          description="使用包含 {rel} 的 HTTP(S) 地址。客户端将占位符替换为 ev: 后的关系名称。"
        />
        <FormSettingsInput
          name="delivery.hypermedia.serviceDocUrl"
          label="服务文档地址"
          description="可选。填写后，根入口通过 service-doc 链接提供使用说明。"
        />
        <FormSettingsInput
          name="delivery.hypermedia.statusUrl"
          label="服务状态地址"
          description="可选。填写后，根入口通过 status 链接提供服务运行状态。"
        />
        <FormSettingsInput
          name="delivery.hypermedia.deprecation"
          label="弃用时间"
          description="可选。按 ISO 8601 填写，如 2027-01-01T00:00:00Z，服务将返回 Deprecation 响应头。"
        />
        <FormSettingsInput
          name="delivery.hypermedia.sunset"
          label="停止服务时间"
          description="可选。服务将通过 Sunset 响应头告知客户端何时停止服务。"
        />
      </SettingsGroup>
      <SettingsGroup title="开发产物">
        <SettingsToggle
          name="delivery.development.types"
          label="TypeScript 类型"
          description="从 OpenAPI 生成请求、响应和错误类型，供前后端共用。"
          checked={types.includes('typescript')}
          onChange={(enabled) =>
            setValue(
              'delivery.development.types',
              enabled ? ['typescript'] : [],
              { shouldDirty: true },
            )
          }
        />
        {(['http', 'msw'] as const).map((target) => (
          <SettingsToggle
            key={target}
            name={`delivery.development.mock.${target}`}
            label={target === 'http' ? '本地 HTTP Mock' : 'MSW 处理器'}
            description={
              target === 'http'
                ? '发布可回放的业务场景。保存后不会自动启动服务，请在交付中心查看启动命令。'
                : '生成场景和处理器，在前端项目中安装并启动 MSW。回放结果不计入服务验收。'
            }
            checked={mock.includes(target)}
            onChange={(enabled) =>
              setValue(
                'delivery.development.mock',
                enabled
                  ? [...mock, target]
                  : mock.filter((item) => item !== target),
                { shouldDirty: true },
              )
            }
          />
        ))}
      </SettingsGroup>
      <SettingsGroup title="交付辅助文件">
        <FormSettingsToggle
          name="delivery.agentsMd"
          label="同步 AI 助手的工作区指引"
          description={
            <>
              运行 CLI 导出时更新 <code>AGENTS.md</code> 和已有{' '}
              <code>CLAUDE.md</code> 的 Evidence
              托管段落。关闭后不再更新，不删除已有指引。
            </>
          }
        />
        <FormSettingsToggle
          name="delivery.githubWorkflows"
          label="托管 GitHub Actions 工作流"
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
