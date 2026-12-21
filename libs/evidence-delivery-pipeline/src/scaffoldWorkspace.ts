import type { DomainModelDocument } from '@evidence/schema';
import {
  checkManagedFiles,
  initializeWorkspace,
  writeManagedFiles,
} from '@evidence/model-io';
import { renderDefaultWorkflows } from './defaultDeliveryProducts.js';

/** Preflight workflow ownership before claiming a new workspace. */
export async function scaffoldWorkspace(
  rootPath: string,
  document: DomainModelDocument,
  { githubWorkflows = true }: { githubWorkflows?: boolean } = {},
) {
  const workflows = githubWorkflows ? renderDefaultWorkflows() : undefined;
  if (workflows) checkManagedFiles(rootPath, workflows, { forWrite: true });
  const workspace = await initializeWorkspace(rootPath, document, {
    ...(!githubWorkflows && { delivery: { githubWorkflows: false } }),
  });
  if (workflows) await writeManagedFiles(workspace.root, workflows);
  return workspace;
}
