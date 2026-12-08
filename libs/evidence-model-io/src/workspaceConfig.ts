import { z } from 'zod';
import {
  readWorkspaceFile,
  workspacePaths,
  writeWorkspaceFile,
} from './workspace.js';

export interface WorkspaceDeliveryConfig {
  hypermediaFormat: 'hal' | 'hal-forms';
  bruno: boolean;
  agentsMd: boolean;
  githubWorkflows: boolean;
}

export interface WorkspaceAcceptanceConfig {
  timeoutMs: number;
  concurrency: number;
  allowDrift: boolean;
  allowPending: boolean;
}

/** Keep absent values distinguishable from explicitly configured defaults. */
export interface WorkspaceConfig {
  version: 1;
  delivery?: Partial<WorkspaceDeliveryConfig>;
  acceptance?: Partial<WorkspaceAcceptanceConfig>;
}

export interface ResolvedWorkspaceConfig extends WorkspaceConfig {
  delivery: WorkspaceDeliveryConfig;
  acceptance: WorkspaceAcceptanceConfig;
}

export const WORKSPACE_ACCEPTANCE_LIMITS = {
  timeoutMs: { min: 500, max: 120000 },
  concurrency: { min: 1, max: 32 },
} as const;

export const DEFAULT_WORKSPACE_CONFIG = {
  version: 1,
  delivery: {
    hypermediaFormat: 'hal',
    bruno: true,
    agentsMd: true,
    githubWorkflows: true,
  },
  acceptance: {
    timeoutMs: 5000,
    concurrency: 4,
    allowDrift: false,
    allowPending: false,
  },
} as const satisfies ResolvedWorkspaceConfig;

const boundedInteger = (field: keyof typeof WORKSPACE_ACCEPTANCE_LIMITS) => {
  const { min, max } = WORKSPACE_ACCEPTANCE_LIMITS[field];
  return z.number().int().min(min).max(max);
};

const WorkspaceConfigSchema = z.strictObject({
  version: z.literal(1),
  delivery: z
    .strictObject({
      hypermediaFormat: z.enum(['hal', 'hal-forms']),
      bruno: z.boolean(),
      agentsMd: z.boolean(),
      githubWorkflows: z.boolean(),
    })
    .partial()
    .optional(),
  acceptance: z
    .strictObject({
      timeoutMs: boundedInteger('timeoutMs'),
      concurrency: boundedInteger('concurrency'),
      allowDrift: z.boolean(),
      allowPending: z.boolean(),
    })
    .partial()
    .optional(),
});

export function parseWorkspaceConfig(raw: unknown): WorkspaceConfig {
  const parsed = WorkspaceConfigSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const issues = parsed.error.issues.map((issue) =>
    [issue.path.join('.') || 'config', issue.message].join(' '),
  );
  throw new Error(
    `WORKSPACE_CONFIG_INVALID: .evidence/config.json ${issues.join('; ')}`,
    { cause: parsed.error },
  );
}

export function resolveWorkspaceConfig(
  config: WorkspaceConfig,
): ResolvedWorkspaceConfig {
  return {
    version: 1,
    delivery: { ...DEFAULT_WORKSPACE_CONFIG.delivery, ...config.delivery },
    acceptance: {
      ...DEFAULT_WORKSPACE_CONFIG.acceptance,
      ...config.acceptance,
    },
  };
}

export function readWorkspaceConfig(rootPath: string): WorkspaceConfig {
  const { root, config } = workspacePaths(rootPath);
  const bytes = readWorkspaceFile(root, config);
  if (!bytes) return { version: 1 };
  try {
    return parseWorkspaceConfig(JSON.parse(bytes.toString('utf8')));
  } catch (error) {
    if (error instanceof SyntaxError)
      throw new Error(
        `WORKSPACE_CONFIG_INVALID: .evidence/config.json is invalid JSON (${error.message})`,
        { cause: error },
      );
    throw error;
  }
}

export async function writeWorkspaceConfig(
  rootPath: string,
  config: WorkspaceConfig,
): Promise<void> {
  const paths = workspacePaths(rootPath);
  await writeWorkspaceFile(
    paths.root,
    paths.config,
    JSON.stringify(parseWorkspaceConfig(config), null, 2) + '\n',
  );
}
