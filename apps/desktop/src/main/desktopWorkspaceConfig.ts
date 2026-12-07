import { lstatSync } from 'node:fs';
import path from 'node:path';
import {
  renderGithubWorkflows,
  suiteManifest,
} from '@evidence-poc/evidence-acceptance';
import { readPublishedHypermediaFormat } from '@evidence-poc/evidence-api';
import {
  checkManagedFiles,
  checkWorkspacePath,
  resolveWorkspaceConfig,
  type WorkspaceConfig,
} from '@evidence-poc/evidence-model-io';
import type { openWorkspace } from '@evidence-poc/evidence-model-io';

export function resolveDesktopWorkspaceConfig(
  workspace: ReturnType<typeof openWorkspace>,
  config: WorkspaceConfig,
  hasOverlay: boolean,
) {
  const { root, acceptance } = workspace;
  const resolved = resolveWorkspaceConfig(config);
  const delivery = config.delivery;
  const acceptanceFileExists = (name: string) => {
    const file = path.join(acceptance, name);
    checkWorkspacePath(root, file, 'file');
    return Boolean(lstatSync(file, { throwIfNoEntry: false }));
  };
  const hasWorkflows = () => {
    const generated = renderGithubWorkflows({ contexts: [] });
    const { missing } = checkManagedFiles(root, generated);
    return missing.length < Object.keys(generated).length;
  };
  return {
    ...resolved,
    delivery: {
      ...resolved.delivery,
      hypermediaFormat:
        delivery?.hypermediaFormat ?? readPublishedHypermediaFormat(root),
      bruno:
        delivery?.bruno ??
        (!acceptanceFileExists(suiteManifest) ||
          acceptanceFileExists('bruno.json')),
      githubWorkflows: delivery?.githubWorkflows ?? hasWorkflows(),
      deploymentOverlay: delivery?.deploymentOverlay ?? hasOverlay,
    },
  };
}
