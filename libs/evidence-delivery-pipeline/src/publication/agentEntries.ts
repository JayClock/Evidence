import path from 'node:path';
import { readWorkspaceFile, type workspacePaths } from '@evidence/model-io';
import {
  mergeManagedSection,
  verifyManagedSection,
} from './managedSections.js';

export function agentEntriesOf(
  workspace: ReturnType<typeof workspacePaths>,
  block: string | undefined,
  forWrite: boolean,
) {
  if (block === undefined) return [];
  return ['AGENTS.md', 'CLAUDE.md'].map((name) => {
    const file = path.join(workspace.root, name);
    const bytes = readWorkspaceFile(workspace.root, file);
    if (!bytes && name === 'CLAUDE.md')
      return {
        name,
        file,
        status: 'synchronized' as const,
        previous: undefined,
        content: undefined,
      };
    const previous = bytes ?? Buffer.alloc(0);
    const status = verifyManagedSection(previous, block);
    try {
      return {
        name,
        file,
        status,
        previous: bytes,
        content: forWrite
          ? status === 'synchronized'
            ? previous
            : mergeManagedSection(previous, block)
          : undefined,
      };
    } catch (error) {
      throw new Error(
        `${name}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error },
      );
    }
  });
}
