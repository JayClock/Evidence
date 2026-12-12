import { workspaceConfigSchema } from '@evidence/schema';
import type {
  WorkspaceSettingsConfig,
  WorkspaceSettingsSnapshot,
} from '@evidence/desktop-contracts/settings';

type Limits = WorkspaceSettingsSnapshot['acceptanceLimits'];
export const settingsRanges = (limits: Limits) => ({
  'delivery.pagination.defaultPageSize': limits.pagination,
  'delivery.pagination.maxPageSize': limits.pagination,
  'acceptance.timeoutMs': limits.timeoutMs,
  'acceptance.concurrency': limits.concurrency,
  'acceptance.asyncPoll.maxAttempts': limits.asyncPoll.maxAttempts,
  'acceptance.asyncPoll.intervalMs': limits.asyncPoll.intervalMs,
  'acceptance.singletonRaceConcurrency': limits.singletonRaceConcurrency,
});

export type NumberField = keyof ReturnType<typeof settingsRanges>;
export type SettingsNumbers = Record<NumberField, string>;

export function settingsNumbersOf({
  delivery,
  acceptance,
}: WorkspaceSettingsConfig): SettingsNumbers {
  return {
    'delivery.pagination.defaultPageSize': String(
      delivery.pagination.defaultPageSize,
    ),
    'delivery.pagination.maxPageSize': String(delivery.pagination.maxPageSize),
    'acceptance.timeoutMs': String(acceptance.timeoutMs),
    'acceptance.concurrency': String(acceptance.concurrency),
    'acceptance.asyncPoll.maxAttempts': String(
      acceptance.asyncPoll.maxAttempts,
    ),
    'acceptance.asyncPoll.intervalMs': String(acceptance.asyncPoll.intervalMs),
    'acceptance.singletonRaceConcurrency': String(
      acceptance.singletonRaceConcurrency,
    ),
  };
}

export function configFromDraft(
  config: WorkspaceSettingsConfig,
  numbers: SettingsNumbers,
): WorkspaceSettingsConfig {
  const read = (field: NumberField) =>
    numbers[field] === '' ? NaN : Number(numbers[field]);
  const list = (parts: string[]) =>
    parts.map((part) => part.trim()).filter(Boolean);
  const { delivery, acceptance } = config;
  return {
    ...config,
    delivery: {
      ...delivery,
      auth: {
        ...delivery.auth,
        publicReadContexts: list(delivery.auth.publicReadContexts),
      },
      cache: { ...delivery.cache, vary: list(delivery.cache.vary) },
      pagination: {
        ...delivery.pagination,
        defaultPageSize: read('delivery.pagination.defaultPageSize'),
        maxPageSize: read('delivery.pagination.maxPageSize'),
      },
    },
    acceptance: {
      ...acceptance,
      timeoutMs: read('acceptance.timeoutMs'),
      concurrency: read('acceptance.concurrency'),
      asyncPoll: {
        maxAttempts: read('acceptance.asyncPoll.maxAttempts'),
        intervalMs: read('acceptance.asyncPoll.intervalMs'),
      },
      singletonRaceConcurrency: read('acceptance.singletonRaceConcurrency'),
    },
  };
}

export const conditionalGetRequiresEtag =
  '请先在「交付与契约」启用 ETag，再开启条件 GET 验收。';
export const strictOwnershipRequiresAuth =
  '请先在「交付与契约」启用身份认证，再选择严格归属校验。';
export type SettingsErrors = Readonly<Partial<Record<string, string>>>;

export function validateWorkspaceDraft(
  config: WorkspaceSettingsConfig,
  limits: Limits,
) {
  const parsed = workspaceConfigSchema.safeParse(config);
  if (parsed.success) return parsed;
  const ranges = settingsRanges(limits);
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const path = issue.path
      .filter((segment) => typeof segment !== 'number')
      .join('.');
    const range = Object.hasOwn(ranges, path)
      ? ranges[path as NumberField]
      : undefined;
    let field = path;
    let message = issue.message;
    if (
      path === 'delivery.pagination.defaultPageSize' &&
      issue.code === 'custom'
    ) {
      message = '默认分页大小不能超过最大分页大小。';
    } else if (range) {
      message = `请输入 ${range.min}–${range.max} 的整数。`;
    } else if (path === 'delivery.hypermedia.curieHrefTemplate') {
      message = '请输入包含一个 {rel} 占位符的 HTTP 或 HTTPS 地址。';
    } else if (
      path === 'delivery.hypermedia.serviceDocUrl' ||
      path === 'delivery.hypermedia.statusUrl'
    ) {
      message = '请输入 HTTP 或 HTTPS 地址，或留空。';
    } else if (
      path === 'delivery.hypermedia.sunset' &&
      issue.code === 'custom'
    ) {
      message = '停止服务时间不能早于弃用时间。';
    } else if (
      path === 'delivery.hypermedia.deprecation' ||
      path === 'delivery.hypermedia.sunset'
    ) {
      message = '请输入带时区的 ISO 8601 时间，或留空。';
    } else if (path === 'acceptance.targetHost') {
      message =
        '请输入 HTTP 或 HTTPS 服务地址，不含凭据、路径、查询参数或片段。';
    } else if (path === 'acceptance.verifyConditionalGet') {
      message = conditionalGetRequiresEtag;
    } else if (path === 'acceptance.ownership') {
      field = 'acceptance.ownership.mode';
      message = strictOwnershipRequiresAuth;
    } else if (path === 'delivery' && issue.code === 'custom') {
      message =
        '认证、幂等和测试时钟的请求头名称不能重复，也不能使用协议保留的头名称。';
    } else if (
      path === 'delivery.cache.domainPolicy' ||
      path === 'delivery.cache.evidencePolicy'
    ) {
      message = '请输入非空的 Cache-Control 指令，只能使用可打印 ASCII 字符。';
    } else if (issue.code === 'invalid_format') {
      message =
        '请输入有效的 HTTP 请求头名称，例如 Accept；名称中不能包含空格。';
    }
    errors[field || 'config'] ??= message;
  }
  return { success: false as const, errors };
}
