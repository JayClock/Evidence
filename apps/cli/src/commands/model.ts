import {
  deriveWorkspace,
  inspectModel,
  readCommandModel,
} from '@evidence/runtime';
import type { CommandOptions, CommandContext } from '../context.js';
import { getWorkspace } from '../model.js';

export async function modelCommand(
  command: 'compile' | 'inspect' | 'lineage',
  options: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const workspace = getWorkspace(context, options);
  if (command === 'inspect') {
    const summary = inspectModel(
      workspace.root,
      await readCommandModel(workspace.root),
    );
    context.stdout(
      options.json
        ? JSON.stringify(summary, null, 2)
        : `${summary.modelName} (${summary.modelId}) — ${summary.entities} entities, ${summary.relationships} relationships, ${summary.rules} rules`,
    );
    return 0;
  }
  context.stdout(
    await deriveWorkspace(workspace.root, command, options.compact === true),
  );
  return 0;
}
