import { readFileSync } from 'node:fs';
import {
  checkWorkspacePath,
  workspacePaths,
  writeWorkspaceFile,
} from './workspace.js';

export interface WorkspaceDeliveryConfig {
  hypermediaFormat: 'hal' | 'hal-forms';
  bruno: boolean;
  agentsMd: boolean;
  githubWorkflows: boolean;
  deploymentOverlay: boolean;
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
    deploymentOverlay: false,
  },
  acceptance: {
    timeoutMs: 5000,
    concurrency: 4,
    allowDrift: false,
    allowPending: false,
  },
} as const satisfies ResolvedWorkspaceConfig;

const invalid = (field: string, expected: string): never => {
  throw new Error(
    `WORKSPACE_CONFIG_INVALID: .evidence/config.json ${field} ${expected}`,
  );
};

function record(value: unknown, field: string, keys: readonly string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    return invalid(field, 'must be an object');
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) invalid(`${field}.${key}`, 'is not supported');
  }
  return value as Record<string, unknown>;
}

const boolean = (value: unknown, field: string) =>
  typeof value === 'boolean' ? value : invalid(field, 'must be a boolean');

function boundedInteger(
  value: unknown,
  field: keyof typeof WORKSPACE_ACCEPTANCE_LIMITS,
) {
  const { min, max } = WORKSPACE_ACCEPTANCE_LIMITS[field];
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= min &&
    value <= max
    ? value
    : invalid(
        `acceptance.${field}`,
        `must be an integer from ${min} to ${max}`,
      );
}

export function parseWorkspaceConfig(raw: unknown): WorkspaceConfig {
  const value = record(raw, 'config', ['version', 'delivery', 'acceptance']);
  if (value.version !== 1) invalid('version', 'must be 1');
  const config: WorkspaceConfig = { version: 1 };
  if (Object.hasOwn(value, 'delivery')) {
    const delivery = record(
      value.delivery,
      'delivery',
      Object.keys(DEFAULT_WORKSPACE_CONFIG.delivery),
    );
    const parsed: Partial<WorkspaceDeliveryConfig> = {};
    if (Object.hasOwn(delivery, 'hypermediaFormat')) {
      const format = delivery.hypermediaFormat;
      if (format !== 'hal' && format !== 'hal-forms')
        return invalid('delivery.hypermediaFormat', 'must be hal or hal-forms');
      parsed.hypermediaFormat = format;
    }
    for (const key of [
      'bruno',
      'agentsMd',
      'githubWorkflows',
      'deploymentOverlay',
    ] as const) {
      if (Object.hasOwn(delivery, key))
        parsed[key] = boolean(delivery[key], `delivery.${key}`);
    }
    config.delivery = parsed;
  }
  if (Object.hasOwn(value, 'acceptance')) {
    const acceptance = record(
      value.acceptance,
      'acceptance',
      Object.keys(DEFAULT_WORKSPACE_CONFIG.acceptance),
    );
    const parsed: Partial<WorkspaceAcceptanceConfig> = {};
    for (const key of ['timeoutMs', 'concurrency'] as const) {
      if (Object.hasOwn(acceptance, key))
        parsed[key] = boundedInteger(acceptance[key], key);
    }
    for (const key of ['allowDrift', 'allowPending'] as const) {
      if (Object.hasOwn(acceptance, key))
        parsed[key] = boolean(acceptance[key], `acceptance.${key}`);
    }
    config.acceptance = parsed;
  }
  return config;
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
  checkWorkspacePath(root, config, 'file');
  try {
    return parseWorkspaceConfig(JSON.parse(readFileSync(config, 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT')
      return { version: 1 };
    if (error instanceof SyntaxError)
      return invalid('config', `is invalid JSON (${error.message})`);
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
