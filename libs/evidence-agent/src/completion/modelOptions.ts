import path from 'node:path';

import { InMemoryCredentialStore } from '@earendil-works/pi-ai';
import { ModelRuntime } from '@earendil-works/pi-coding-agent';

export const PI_AGENT_DIR_ENV = 'EVIDENCE_PI_AGENT_DIR';
export const AI_HARNESS_CONFIG_ENV = 'EVIDENCE_PI_HARNESS_CONFIG';

/** The Pi runtime can resolve provider environment credentials using its own catalog. */
export async function createIsolatedPiModelRuntime(
  agentDir?: string,
  keys: Readonly<Record<string, string>> = {},
) {
  const credentials = new InMemoryCredentialStore();
  const googleAlias = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const configuredKeys = {
    ...(!process.env.GEMINI_API_KEY && googleAlias
      ? { google: googleAlias }
      : {}),
    ...keys,
  };
  await Promise.all(
    Object.entries(configuredKeys).map(([provider, key]) =>
      credentials.modify(provider, async () => ({ type: 'api_key', key })),
    ),
  );
  return ModelRuntime.create({
    credentials,
    modelsPath: agentDir ? path.join(agentDir, 'models.json') : null,
    allowModelNetwork: false,
  });
}
