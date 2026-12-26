/** Host-only configuration, template metadata and draft path checks. */
import { realpathSync, lstatSync } from 'node:fs';
import path from 'node:path';
import type { AcpLaunchSpec } from '@evidence/agent';
export { createLocalConfig } from './localConfig.js';
export { createStarterModels } from './starterModels.js';
export { starterModelAssetNames } from '@evidence/model-core';
export interface AgentLaunchSelection {
  agentId: string;
  launch: AcpLaunchSpec;
  supportsMcpPassthrough: boolean;
}

export class AgentLaunchUnavailableError extends Error {
  constructor(
    readonly agentId: string,
    message: string,
  ) {
    super(message);
  }
}

export function isDraft(root: string, directory?: string) {
  if (
    !directory ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u.test(path.basename(root))
  )
    return false;
  try {
    return (
      lstatSync(root).isDirectory() &&
      path.dirname(realpathSync(root)) === realpathSync(directory)
    );
  } catch {
    return false;
  }
}
