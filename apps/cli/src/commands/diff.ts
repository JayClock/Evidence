import { statSync } from 'node:fs';
import path from 'node:path';
import {
  checkWorkspacePath,
  openWorkspace,
} from '@evidence-poc/evidence-model-io';
import { runDiff } from '@evidence-poc/evidence-acceptance/commands';
import {
  stringOption,
  type CommandOptions,
  type CommandContext,
} from '../context.js';

export async function diffCommand(
  base: string,
  target: string,
  options: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const format = stringOption(options.format) ?? 'markdown';
  if (format !== 'json' && format !== 'markdown')
    throw new Error('--format must be json or markdown');
  const input = (operand: string) => {
    const absolute = path.resolve(context.cwd, operand);
    if (
      absolute.endsWith('.json') &&
      statSync(absolute, { throwIfNoEntry: false })?.isFile()
    )
      return absolute;
    const workspace = openWorkspace(absolute);
    const contract = path.join(workspace.release, 'openapi.json');
    checkWorkspacePath(workspace.root, contract, 'file');
    return statSync(contract, { throwIfNoEntry: false })
      ? contract
      : workspace.model;
  };
  const result = await runDiff({
    base: input(base),
    target: input(target),
    format,
  });
  if (result.error) throw new Error(result.error);
  context.stdout(
    typeof result.output === 'string'
      ? result.output
      : JSON.stringify(result.output, null, 2),
  );
  return result.exitCode === 0 ? 0 : 1;
}
