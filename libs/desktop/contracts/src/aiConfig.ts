export const AI_THINKING_LEVELS = [
  'off',
  'minimal',
  'low',
  'medium',
  'high',
  'xhigh',
  'max',
] as const;
export const AI_ENDPOINT_APIS = [
  'openai-completions',
  'openai-responses',
  'anthropic-messages',
] as const;
export const BUILTIN_AGENT_ID = 'builtin' as const;
export const CUSTOM_AGENT_ID = 'custom' as const;
export type AiThinkingLevel = (typeof AI_THINKING_LEVELS)[number];

export interface AiModelDescriptor {
  provider: string;
  id: string;
  name: string;
  thinkingLevels: AiThinkingLevel[];
}

export interface ProviderCredentialStatus {
  providerId: string;
  hasStoredKey: boolean;
  maskedKey?: string;
  hasEnvKey: boolean;
  envVarName?: string;
}

export interface CustomProviderEndpoint {
  id: string;
  name: string;
  baseURL: string;
  api: (typeof AI_ENDPOINT_APIS)[number];
  modelIds: string[];
}

export interface SaveProviderKeyRequest {
  providerId: string;
  /** null clears the saved credential; blank preserves it. */
  apiKey: string | null;
}

export interface AcpAgentLaunchInput {
  name: string;
  command: string;
  args?: string[];
  env?: Record<string, string>;
  supportsMcpPassthrough: boolean;
}

export type AcpDistributionKind = 'binary' | 'npx' | 'uvx';

export interface AcpRegistryStatus {
  state: 'ready' | 'refreshing' | 'offline' | 'error';
  fetchedAt: string | null;
  agentCount: number;
  error?: string;
}

export interface AcpInstallProgress {
  agentId: string;
  phase: 'downloading' | 'verifying' | 'extracting' | 'done' | 'error';
  receivedBytes?: number;
  totalBytes?: number;
  error?: string;
}

export interface AcpAgentProfile {
  id: string;
  name: string;
  kind: 'builtin' | 'external';
  command?: string;
  args?: string[];
  /** Environment variable names, with their values omitted. */
  envNames?: string[];
  supportsMcpPassthrough: boolean;
  detected?: boolean;
}

export interface SelectAgentRequest {
  agentId: string;
  /** An optional draft for the custom ACP command. */
  profile?: AcpAgentLaunchInput;
}

export interface AiConfigStatus {
  isConfigured: boolean;
  builtinConfigured: boolean;
  activeAgentId: string;
  agents: AcpAgentProfile[];
  activeProviderId: string | null;
  activeModelId: string | null;
  activeModelName: string | null;
  thinkingLevel: AiThinkingLevel;
  availableModels: AiModelDescriptor[];
  providerCredentials: ProviderCredentialStatus[];
  customEndpoints: CustomProviderEndpoint[];
  credentialsPersisted: boolean;
  notice?: string;
  error?: string;
}

export interface ModelRef {
  providerId: string;
  modelId: string;
}

export interface SelectModelRequest extends ModelRef {
  thinkingLevel?: AiThinkingLevel;
}

export interface TestAiConnectionRequest extends ModelRef {
  apiKey?: string;
  endpoint?: CustomProviderEndpoint;
}

export interface TestAiConnectionResult {
  success: boolean;
  error?: string;
  latencyMs?: number;
}

export const AI_NOT_CONFIGURED = 'AI_NOT_CONFIGURED';
export const EVIDENCE_AI_CONFIG_IPC_CHANNELS = {
  getStatus: 'evidence:ai-config:get-status',
  reload: 'evidence:ai-config:reload',
  selectModel: 'evidence:ai-config:select-model',
  testConnection: 'evidence:ai-config:test-connection',
  saveProviderKey: 'evidence:ai-config:save-provider-key',
  saveCustomEndpoint: 'evidence:ai-config:save-custom-endpoint',
  deleteCustomEndpoint: 'evidence:ai-config:delete-custom-endpoint',
  selectAgent: 'evidence:ai-config:select-agent',
  testAgentHandshake: 'evidence:ai-config:test-agent-handshake',
  changed: 'evidence:ai-config:changed',
} as const;

export interface EvidenceAiConfigApi {
  getStatus(): Promise<AiConfigStatus>;
  reload(): Promise<AiConfigStatus>;
  selectModel(request: SelectModelRequest): Promise<AiConfigStatus>;
  testConnection(
    request: TestAiConnectionRequest,
  ): Promise<TestAiConnectionResult>;
  saveProviderKey(request: SaveProviderKeyRequest): Promise<AiConfigStatus>;
  saveCustomEndpoint(request: CustomProviderEndpoint): Promise<AiConfigStatus>;
  deleteCustomEndpoint(providerId: string): Promise<AiConfigStatus>;
  selectAgent(request: SelectAgentRequest): Promise<AiConfigStatus>;
  testAgentHandshake(
    request: SelectAgentRequest,
  ): Promise<TestAiConnectionResult>;
  onChanged(listener: (status: AiConfigStatus) => void): () => void;
}
