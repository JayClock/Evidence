import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  checkManagedFiles,
  initializeWorkspace,
  writeManagedFiles,
} from '@evidence-poc/evidence-model-io';
import { renderGithubWorkflows } from '../renderers/githubWorkflows.js';

/** Preflight workflow ownership before claiming a new workspace. */
export async function scaffoldWorkspace(
  rootPath: string,
  document: DomainModelDocument,
  { githubWorkflows = true }: { githubWorkflows?: boolean } = {},
) {
  const workflows = githubWorkflows ? renderGithubWorkflows() : undefined;
  if (workflows) checkManagedFiles(rootPath, workflows, { forWrite: true });
  const workspace = await initializeWorkspace(rootPath, document, {
    version: 1,
    ...(!githubWorkflows && { delivery: { githubWorkflows: false } }),
  });
  if (workflows) await writeManagedFiles(workspace.root, workflows);
  return workspace;
}
