import { z } from 'zod';
import { workspaceConfigSchema } from '@evidence/delivery-contracts';
import type {
  WorkspaceSettingsConfig,
  WorkspaceSettingsSnapshot,
} from '@evidence/desktop-contracts/settings';

type Limits = WorkspaceSettingsSnapshot['acceptanceLimits'];

export const conditionalGetRequiresEtag =
  '请先在「交付与契约」启用 ETag，再开启条件 GET 验收。';
export const strictOwnershipRequiresAuth =
  '请先在「交付与契约」启用身份认证，再选择严格归属校验。';

export function workspaceFormDefaults(
  config: WorkspaceSettingsConfig,
): WorkspaceSettingsConfig {
  const { delivery } = config;
  const { hypermedia } = delivery;
  return {
    ...config,
    delivery: {
      ...delivery,
      development: {
        types: delivery.development?.types ?? [],
        mock: delivery.development?.mock ?? [],
      },
      hypermedia: {
        ...hypermedia,
        serviceDocUrl: hypermedia.serviceDocUrl ?? '',
        statusUrl: hypermedia.statusUrl ?? '',
        deprecation: hypermedia.deprecation ?? '',
        sunset: hypermedia.sunset ?? '',
      },
    },
  };
}

export function workspaceConfigFromForm(config: WorkspaceSettingsConfig) {
  const list = (parts: string[]) =>
    parts.map((part) => part.trim()).filter(Boolean);
  const { development, ...delivery } = config.delivery;
  const { types, mock } = development ?? {};
  return {
    ...config,
    delivery: {
      ...delivery,
      ...((types?.length || mock?.length) && {
        development: {
          ...(types?.length && { types }),
          ...(mock?.length && { mock }),
        },
      }),
      auth: {
        ...delivery.auth,
        publicReadContexts: list(delivery.auth.publicReadContexts),
      },
      cache: { ...delivery.cache, vary: list(delivery.cache.vary) },
      hypermedia: {
        ...delivery.hypermedia,
        serviceDocUrl: delivery.hypermedia.serviceDocUrl || undefined,
        statusUrl: delivery.hypermedia.statusUrl || undefined,
        deprecation: delivery.hypermedia.deprecation || undefined,
        sunset: delivery.hypermedia.sunset || undefined,
      },
    },
  };
}

export function workspaceFormSchema(limits: Limits) {
  const ranges: Partial<Record<string, { min: number; max: number }>> = {
    'delivery.pagination.defaultPageSize': limits.pagination,
    'delivery.pagination.maxPageSize': limits.pagination,
    'acceptance.timeoutMs': limits.timeoutMs,
    'acceptance.concurrency': limits.concurrency,
    'acceptance.asyncPoll.maxAttempts': limits.asyncPoll.maxAttempts,
    'acceptance.asyncPoll.intervalMs': limits.asyncPoll.intervalMs,
    'acceptance.singletonRaceConcurrency': limits.singletonRaceConcurrency,
  };
  return z.custom<WorkspaceSettingsConfig>().transform((values, context) => {
    const parsed = workspaceConfigSchema.safeParse(
      workspaceConfigFromForm(values),
    );
    if (parsed.success) return parsed.data;
    for (const issue of parsed.error.issues) {
      let path = issue.path.filter((segment) => typeof segment !== 'number');
      let message = issue.message;
      const field = path.join('.');
      const range = ranges[field];
      if (
        field === 'delivery.pagination.defaultPageSize' &&
        issue.code === 'custom'
      ) {
        message = '默认分页大小不能超过最大分页大小。';
      } else if (range) {
        message = `请输入 ${range.min}–${range.max} 的整数。`;
      } else if (field === 'delivery.hypermedia.curieHrefTemplate') {
        message = '请输入包含一个 {rel} 占位符的 HTTP 或 HTTPS 地址。';
      } else if (
        field === 'delivery.hypermedia.serviceDocUrl' ||
        field === 'delivery.hypermedia.statusUrl'
      ) {
        message = '请输入 HTTP 或 HTTPS 地址，或留空。';
      } else if (
        field === 'delivery.hypermedia.sunset' &&
        issue.code === 'custom'
      ) {
        message = '停止服务时间不能早于弃用时间。';
      } else if (
        field === 'delivery.hypermedia.deprecation' ||
        field === 'delivery.hypermedia.sunset'
      ) {
        message = '请输入带时区的 ISO 8601 时间，或留空。';
      } else if (field === 'acceptance.targetHost') {
        message =
          '请输入 HTTP 或 HTTPS 服务地址，不含凭据、路径、查询参数或片段。';
      } else if (field === 'acceptance.verifyConditionalGet') {
        message = conditionalGetRequiresEtag;
      } else if (field === 'acceptance.ownership') {
        path = [...path, 'mode'];
        message = strictOwnershipRequiresAuth;
      } else if (field === 'delivery' && issue.code === 'custom') {
        path = ['root', 'workspace'];
        message =
          '认证、幂等和测试时钟的请求头名称不能重复，也不能使用协议保留的头名称。';
      } else if (
        field === 'delivery.cache.domainPolicy' ||
        field === 'delivery.cache.evidencePolicy'
      ) {
        message =
          '请输入非空的 Cache-Control 指令，只能使用可打印 ASCII 字符。';
      } else if (issue.code === 'invalid_format') {
        message =
          '请输入有效的 HTTP 请求头名称，例如 Accept；名称中不能包含空格。';
      }
      context.addIssue({ code: 'custom', path, message });
    }
    return z.NEVER;
  });
}
