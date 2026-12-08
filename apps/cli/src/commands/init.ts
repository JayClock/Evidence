import path from 'node:path';
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
import { scaffoldWorkspace } from '@evidence-poc/evidence-delivery-pipeline';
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
  const paths = await scaffoldWorkspace(root, model, {
    githubWorkflows: options.github !== false,
  });
  context.stdout(`Initialized ${paths.manifest}`);
  return 0;
}
