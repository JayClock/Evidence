import {
  readDeliverySelection,
  readWorkspaceConfig,
  resolveWorkspaceConfig,
  type openWorkspace,
  type ResolvedWorkspaceConfig,
  type WorkspaceConfig,
  type WorkspaceDeliveryConfig,
} from '@evidence/model-io';

/** Pin the inputs shared by draft planning and release/acceptance planning. */
export function readWorkspaceDeliverableInputs(
  workspace: ReturnType<typeof openWorkspace>,
  options?: ResolveEffectiveConfigOptions,
) {
  const selection = readDeliverySelection(workspace.root);
  const config = readWorkspaceConfig(workspace.root);
  return {
    selection,
    config,
    effectiveConfig: resolveEffectiveWorkspaceConfig(config, options),
  };
}

export const isBrunoOutputPath = (relativePath: string): boolean =>
  relativePath === 'bruno.json' ||
  relativePath.endsWith('.bru') ||
  relativePath === 'index' ||
  relativePath.startsWith('index/');

export interface ResolveEffectiveConfigOptions {
  readonly overrides?: Partial<
    Pick<
      WorkspaceDeliveryConfig,
      'hypermediaFormat' | 'bruno' | 'agentsMd' | 'githubWorkflows'
    >
  >;
}

export function resolveEffectiveWorkspaceConfig(
  config: WorkspaceConfig,
  { overrides }: ResolveEffectiveConfigOptions = {},
): ResolvedWorkspaceConfig {
  return resolveWorkspaceConfig({
    ...config,
    delivery: {
      ...config.delivery,
      ...Object.fromEntries(
        Object.entries(overrides ?? {}).filter(
          ([, value]) => value !== undefined,
        ),
      ),
    },
  });
}
