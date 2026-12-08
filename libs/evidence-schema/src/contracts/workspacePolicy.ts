import { z } from 'zod';

export const WORKSPACE_ACCEPTANCE_LIMITS = {
  timeoutMs: { min: 500, max: 120000 },
  concurrency: { min: 1, max: 32 },
  singletonRaceConcurrency: { min: 1, max: 16 },
  asyncPoll: {
    maxAttempts: { min: 1, max: 300 },
    intervalMs: { min: 1, max: 60000 },
  },
  pagination: { min: 1, max: 10000 },
} as const;

const bounded = ({ min, max }: { min: number; max: number }) =>
  z.number().int().min(min).max(max);
const limits = WORKSPACE_ACCEPTANCE_LIMITS;
const header = z
  .string()
  .regex(/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/, 'Expected an HTTP header name');
const cacheControl = z
  .string()
  .min(1)
  .regex(/^[\x20-\x7e]+$/);

export const deliveryAuthSchema = z.strictObject({
  scheme: z.enum(['none', 'bearer', 'apiKey', 'header']).default('header'),
  publicReadContexts: z.array(z.string().min(1)).default([]),
  roleHeader: header.default('x-evidence-role'),
  actorHeader: header.default('x-evidence-actor'),
  apiKeyHeader: header.default('X-API-Key'),
});

export const deliveryIdempotencySchema = z.strictObject({
  collectionWriteMode: z
    .enum(['disabled', 'optional', 'required'])
    .default('disabled'),
  headerName: header.default('Idempotency-Key'),
  payloadMismatchStatus: z.literal([409, 422]).default(409),
});

export const deliveryCacheSchema = z.strictObject({
  domainPolicy: cacheControl.default('private, no-cache'),
  evidencePolicy: cacheControl.default('private, no-cache'),
  etag: z
    .enum(['none', 'terminal-and-domain', 'all-get'])
    .default('terminal-and-domain'),
  vary: z.array(header).default(['Accept']),
});

export const deliveryPaginationSchema = z
  .strictObject({
    style: z.enum(['none', 'cursor', 'offset']).default('none'),
    defaultPageSize: bounded(limits.pagination).default(20),
    maxPageSize: bounded(limits.pagination).default(100),
  })
  .refine((value) => value.defaultPageSize <= value.maxPageSize, {
    path: ['defaultPageSize'],
    message: 'must be at most maxPageSize',
  });

export const targetHostSchema = z
  .url({ protocol: /^https?$/ })
  .refine((value) => {
    const url = new URL(value);
    return (
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname === '/'
    );
  }, 'Expected an HTTP(S) origin without credentials, path, query or fragment');

export const workspaceConfigSchema = z
  .strictObject({
    version: z.literal(2),
    delivery: z
      .strictObject({
        hypermediaFormat: z.enum(['hal', 'hal-forms']).default('hal'),
        bruno: z.boolean().default(true),
        agentsMd: z.boolean().default(true),
        githubWorkflows: z.boolean().default(true),
        auth: deliveryAuthSchema.prefault({}),
        idempotency: deliveryIdempotencySchema.prefault({}),
        cache: deliveryCacheSchema.prefault({}),
        pagination: deliveryPaginationSchema.prefault({}),
      })
      .prefault({}),
    acceptance: z
      .strictObject({
        targetHost: targetHostSchema.default('http://localhost:8080'),
        timeoutMs: bounded(limits.timeoutMs).default(5000),
        concurrency: bounded(limits.concurrency).default(4),
        allowDrift: z.boolean().default(false),
        allowPending: z.boolean().default(false),
        clockHeader: header.nullable().default('x-evidence-asof'),
        asyncPoll: z
          .strictObject({
            maxAttempts: bounded(limits.asyncPoll.maxAttempts).default(20),
            intervalMs: bounded(limits.asyncPoll.intervalMs).default(250),
          })
          .prefault({}),
        ownership: z
          .strictObject({
            mode: z.enum(['off', 'strict']).default('off'),
            rejectionStatus: z.literal([403, 404]).default(404),
          })
          .prefault({}),
        verifyConditionalGet: z.boolean().default(false),
        singletonRaceConcurrency: bounded(
          limits.singletonRaceConcurrency,
        ).default(1),
      })
      .prefault({}),
  })
  .superRefine(({ delivery, acceptance }, ctx) => {
    const issue = (path: string[], message: string) =>
      ctx.addIssue({ code: 'custom', path, message });
    if (delivery.cache.etag === 'none' && acceptance.verifyConditionalGet)
      issue(
        ['acceptance', 'verifyConditionalGet'],
        'requires delivery.cache.etag',
      );
    if (
      delivery.auth.scheme === 'none' &&
      acceptance.ownership.mode === 'strict'
    )
      issue(['acceptance', 'ownership'], 'strict mode requires authentication');
    const auth = authHeadersOf(delivery.auth);
    const headers = [
      'Accept',
      'Content-Type',
      'If-None-Match',
      'Cookie',
      'Host',
      ...auth,
    ];
    if (acceptance.clockHeader) headers.push(acceptance.clockHeader);
    if (delivery.idempotency.collectionWriteMode !== 'disabled')
      headers.push(delivery.idempotency.headerName);
    if (
      new Set(headers.map((name) => name.toLowerCase())).size !== headers.length
    )
      issue(
        ['delivery'],
        'authentication, clock, and idempotency headers must not collide with each other or protocol headers',
      );
  });

export type WorkspaceConfig = z.input<typeof workspaceConfigSchema>;
export type ResolvedWorkspaceConfig = z.output<typeof workspaceConfigSchema>;
export type WorkspaceDeliveryConfig = ResolvedWorkspaceConfig['delivery'];
export type WorkspaceAcceptanceConfig = ResolvedWorkspaceConfig['acceptance'];
export type DeliveryProjectionPolicy = Pick<
  WorkspaceDeliveryConfig,
  'auth' | 'cache' | 'pagination' | 'idempotency'
>;

export const DEFAULT_WORKSPACE_CONFIG = workspaceConfigSchema.parse({
  version: 2,
});

export function authHeadersOf(
  auth: DeliveryProjectionPolicy['auth'],
): string[] {
  switch (auth.scheme) {
    case 'bearer':
      return ['Authorization'];
    case 'apiKey':
      return [auth.apiKeyHeader];
    case 'header':
      return [auth.roleHeader, auth.actorHeader];
    case 'none':
      return [];
  }
}
