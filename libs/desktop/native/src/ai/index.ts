import { AcpInstallError } from './acp/localFiles.js';
export {
  createAiConfiguration,
  type AiConfiguration,
} from './aiConfiguration.js';
export type { CredentialCipher } from './credentialStore.js';
export function installationMessage(error: unknown, fallback: string) {
  return error instanceof AcpInstallError ? error.message : fallback;
}
