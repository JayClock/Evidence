import type {
  AiThinkingLevel,
  CustomProviderEndpoint,
  TestAiConnectionResult,
} from '@evidence/desktop-contracts/aiConfig';

const providerLabels: Record<string, string> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
  google: 'Google',
  deepseek: 'DeepSeek',
  'github-copilot': 'GitHub Copilot',
  'kimi-coding': 'Kimi Code',
};

export const aiProviderLabel = (
  providerId: string,
  endpoints: readonly CustomProviderEndpoint[],
) =>
  endpoints.find(({ id }) => id === providerId)?.name ??
  (Object.hasOwn(providerLabels, providerId)
    ? providerLabels[providerId]
    : providerId);

export const thinkingLevelLabels: Record<AiThinkingLevel, string> = {
  off: '关闭',
  minimal: '极低',
  low: '低',
  medium: '中',
  high: '高',
  xhigh: '很高',
  max: '最高',
};

export interface AiSettingsFeedback {
  tone: 'success' | 'destructive' | 'info';
  title: string;
  description?: string;
}

export const connectionTestFeedback = (
  result: TestAiConnectionResult,
  successDescription?: string,
): AiSettingsFeedback =>
  result.success
    ? {
        tone: 'success',
        title:
          result.latencyMs === undefined
            ? '连接测试通过'
            : `连接测试通过 · 延迟 ${result.latencyMs} ms`,
        description: successDescription,
      }
    : {
        tone: 'destructive',
        title: '连接测试失败',
        description: result.error,
      };
