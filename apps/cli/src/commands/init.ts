import path from 'node:path';
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
import {
  checkManagedFiles,
  initializeWorkspace,
  writeManagedFiles,
} from '@evidence-poc/evidence-model-io';
import { renderGithubWorkflows } from '@evidence-poc/evidence-acceptance';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';

export async function initCommand(
  options: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const root = path.resolve(
    context.cwd,
    stringOption(options.workspace) ?? '.',
  );
  const name =
    stringOption(options.name) ?? (path.basename(root) || 'Evidence workspace');
  const model = createEmptyDomainModel({ name });
  const workflows =
    options.github === false ? undefined : renderGithubWorkflows();
  if (workflows) checkManagedFiles(root, workflows, { forWrite: true });
  const paths = await initializeWorkspace(root, model, {
    version: 1,
    ...(options.github === false && { delivery: { githubWorkflows: false } }),
  });
  if (workflows) await writeManagedFiles(paths.root, workflows);
  context.stdout(`Initialized ${paths.manifest}`);
  return 0;
}
