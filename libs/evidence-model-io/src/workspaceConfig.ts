import {
  workspaceConfigSchema,
  type ResolvedWorkspaceConfig,
  type WorkspaceConfig,
} from '@evidence/schema';
import {
  readWorkspaceFile,
  workspacePaths,
  writeWorkspaceFile,
} from './workspace.js';

export {
  DEFAULT_WORKSPACE_CONFIG,
  WORKSPACE_ACCEPTANCE_LIMITS,
  type ResolvedWorkspaceConfig,
  type WorkspaceConfig,
  type WorkspaceDeliveryConfig,
  type WorkspaceAcceptanceConfig,
} from '@evidence/schema';

export function resolveWorkspaceConfig(
  config: WorkspaceConfig,
): ResolvedWorkspaceConfig {
  const parsed = workspaceConfigSchema.safeParse(config);
  if (parsed.success) return parsed.data;
  const issues = parsed.error.issues.map((issue) =>
    [issue.path.join('.') || 'config', issue.message].join(' '),
  );
  throw new Error(
    `WORKSPACE_CONFIG_INVALID: .evidence/config.json requires version 2: ${issues.join('; ')}`,
    { cause: parsed.error },
  );
}

/** Validate the effective configuration while retaining explicitly supplied fields. */
export function parseWorkspaceConfig(raw: unknown): WorkspaceConfig {
  resolveWorkspaceConfig(raw as WorkspaceConfig);
  return raw as WorkspaceConfig;
}

export function readWorkspaceConfig(rootPath: string): WorkspaceConfig {
  const { root, config } = workspacePaths(rootPath);
  const bytes = readWorkspaceFile(root, config);
  if (!bytes) return { version: 2 };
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
