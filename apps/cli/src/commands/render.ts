import path from 'node:path';
import { renderPublishedMarkdown } from '@evidence/runtime/delivery';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';

export async function renderCommand(
  options: CommandOptions,
  context: CommandContext,
) {
  const root = path.resolve(
    context.cwd,
    stringOption(options.workspace) ?? '.',
  );
  const files = await renderPublishedMarkdown(
    root,
    stringOption(options.report),
  );
  context.stdout(files.join('\n'));
  return 0;
}
