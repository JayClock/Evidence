import path from 'node:path';

import {
  InMemoryCredentialStore,
  type CredentialStore,
} from '@earendil-works/pi-ai';
import { registerLazyOAuthFlows } from '@earendil-works/pi-ai/lazy-oauth';
import { ModelRuntime } from '@earendil-works/pi-coding-agent';

// Register literal imports so the desktop bundle includes Pi's Node OAuth flows.
registerLazyOAuthFlows();

export const PI_AGENT_DIR_ENV = 'EVIDENCE_PI_AGENT_DIR';
export const AI_HARNESS_CONFIG_ENV = 'EVIDENCE_PI_HARNESS_CONFIG';

/** The Pi runtime can resolve provider environment credentials using its own catalog. */
export async function createIsolatedPiModelRuntime(
  agentDir?: string,
  keys: Readonly<Record<string, string>> = {},
  credentials: CredentialStore = new InMemoryCredentialStore(),
) {
  const googleAlias = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const configuredKeys = {
    ...(!process.env.GEMINI_API_KEY && googleAlias
      ? { google: googleAlias }
      : {}),
    ...keys,
  };
  const runtime = await ModelRuntime.create({
    credentials,
    modelsPath: agentDir ? path.join(agentDir, 'models.json') : null,
    allowModelNetwork: false,
  });
  await Promise.all(
    Object.entries(configuredKeys).map(async ([provider, key]) => {
      if (!Object.hasOwn(keys, provider) && (await credentials.read(provider)))
        return;
      await runtime.setRuntimeApiKey(provider, key);
    }),
  );
  return runtime;
}
