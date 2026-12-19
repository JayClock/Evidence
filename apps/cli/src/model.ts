import path from 'node:path';
import { findWorkspace, openWorkspace } from '@evidence/model-io';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from './context.js';

export function getWorkspace(context: CommandContext, options: CommandOptions) {
  const workspace = stringOption(options.workspace);
  return workspace === undefined
    ? findWorkspace(context.cwd)
    : openWorkspace(path.resolve(context.cwd, workspace));
}
