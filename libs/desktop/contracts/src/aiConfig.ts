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
export { AI_NOT_CONFIGURED } from '@evidence/protocol/agent';
export type AiThinkingLevel = (typeof AI_THINKING_LEVELS)[number];

export interface AiModelDescriptor {
  provider: string;
  id: string;
  name: string;
  thinkingLevels: AiThinkingLevel[];
}

export interface SubscriptionLoginProgress {
  providerId: string;
  type: 'browser' | 'manual_code' | 'device_code';
  userCode?: string;
  verificationUri?: string;
}

export interface ProviderCredentialStatus {
  providerId: string;
  hasStoredKey: boolean;
  maskedKey?: string;
  hasEnvKey: boolean;
  envVarName?: string;
  subscription?: {
    label: string;
    state: 'signed-out' | 'connected' | 'expired';
    selected: boolean;
  };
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

export interface AiConfigStatus {
  isConfigured: boolean;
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

export const EVIDENCE_AI_CONFIG_IPC_CHANNELS = {
  getStatus: 'evidence:ai-config:get-status',
  reload: 'evidence:ai-config:reload',
  selectModel: 'evidence:ai-config:select-model',
  testConnection: 'evidence:ai-config:test-connection',
  saveProviderKey: 'evidence:ai-config:save-provider-key',
  loginSubscription: 'evidence:ai-config:subscription-login',
  cancelSubscriptionLogin: 'evidence:ai-config:subscription-cancel',
  submitSubscriptionCode: 'evidence:ai-config:subscription-code',
  logoutSubscription: 'evidence:ai-config:subscription-logout',
  subscriptionProgress: 'evidence:ai-config:subscription-progress',
  saveCustomEndpoint: 'evidence:ai-config:save-custom-endpoint',
  deleteCustomEndpoint: 'evidence:ai-config:delete-custom-endpoint',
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
  loginSubscription(providerId: string): Promise<AiConfigStatus>;
  cancelSubscriptionLogin(): Promise<void>;
  submitSubscriptionCode(code: string): Promise<void>;
  logoutSubscription(providerId: string): Promise<AiConfigStatus>;
  onSubscriptionLogin(
    listener: (progress: SubscriptionLoginProgress) => void,
  ): () => void;
  saveCustomEndpoint(request: CustomProviderEndpoint): Promise<AiConfigStatus>;
  deleteCustomEndpoint(providerId: string): Promise<AiConfigStatus>;
  onChanged(listener: (status: AiConfigStatus) => void): () => void;
}
