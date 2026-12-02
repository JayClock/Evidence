import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  aiConfigStatus,
  installDesktopApi,
} from '@evidence-poc/desktop-testing/desktopApi';
import type { AcpAgentProfile } from '@evidence-poc/desktop-contracts/aiConfig';
import { ModelSettingsModal } from './ModelSettingsModal';

const status = aiConfigStatus({
  activeProviderId: 'openai',
  activeModelId: 'gpt-fixture',
  activeModelName: 'OpenAI Fixture',
  availableModels: [
    {
      provider: 'openai',
      id: 'gpt-fixture',
      name: 'OpenAI Fixture',
      thinkingLevels: ['off', 'low'],
    },
  ],
  providerCredentials: [
    {
      providerId: 'openai',
      hasStoredKey: true,
      maskedKey: '••••1234',
      hasEnvKey: false,
    },
  ],
});
const claude: AcpAgentProfile = {
  id: 'claude',
  name: 'Claude Code',
  kind: 'external',
  command: 'claude-agent-acp',
  detected: true,
  supportsMcpPassthrough: true,
};
const setup = (configuration = status) => {
  const api = installDesktopApi().aiConfig;
  const onClose = vi.fn();
  const onStatus = vi.fn();
  api.selectModel = vi.fn(async () => configuration);
  api.saveProviderKey = vi.fn(async () => configuration);
  api.testConnection = vi.fn(async () => ({ success: true }));
  api.testAgentHandshake = vi.fn(async () => ({ success: true }));
  api.selectAgent = vi.fn(async () => configuration);
  render(
    <ModelSettingsModal
      api={api}
      status={configuration}
      onStatus={onStatus}
      onClose={onClose}
    />,
  );
  return { api, onStatus, onClose };
};

describe('managed AI settings', () => {
  it('tests the password draft without saving and applies the selected model on demand', async () => {
    const { api } = setup();
    const draftKey = `test-value-${Date.now()}`;
    const key = screen.getByLabelText(/API Key/);
    expect(key).toHaveAttribute('type', 'password');
    expect(key).toHaveValue('');
    fireEvent.change(key, { target: { value: draftKey } });
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }));
    expect(await screen.findByText(/连接成功/)).toBeVisible();
    expect(api.testConnection).toHaveBeenCalledWith(
      expect.objectContaining({
        providerId: 'openai',
        modelId: 'gpt-fixture',
        apiKey: draftKey,
      }),
    );
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '保存并应用' }));
    await waitFor(() =>
      expect(api.selectModel).toHaveBeenCalledWith(
        expect.objectContaining({
          providerId: 'openai',
          modelId: 'gpt-fixture',
        }),
      ),
    );
    expect(api.saveProviderKey).toHaveBeenCalledWith({
      providerId: 'openai',
      apiKey: draftKey,
    });
    expect(key).toHaveValue('');
  });

  it('offers separate clear and recovery actions', async () => {
    const { api } = setup({ ...status, error: '无法读取配置' });
    expect(screen.getByRole('alert')).toHaveTextContent('无法读取配置');
    fireEvent.click(screen.getByRole('button', { name: '清除密钥' }));
    await waitFor(() =>
      expect(api.saveProviderKey).toHaveBeenCalledWith({
        providerId: 'openai',
        apiKey: null,
      }),
    );
    expect(screen.getByRole('button', { name: '刷新配置' })).toBeVisible();
  });

  it('shows detected external presets and tests ACP independently of model credentials', async () => {
    const { api } = setup({
      ...status,
      agents: [...status.agents, claude],
      builtinConfigured: false,
      isConfigured: false,
    });
    expect(
      screen.queryByRole('tabpanel', { name: /外部 Agent/ }),
    ).not.toBeInTheDocument();
    const tab = screen.getByRole('tab', { name: '外部 Agent · ACP' });
    fireEvent.mouseDown(tab, { button: 0 });
    const panel = screen.getByRole('tabpanel', { name: /外部 Agent/ });
    expect(within(panel).getByText('已检测到')).toBeVisible();
    fireEvent.click(
      within(panel).getByRole('button', { name: /测试 ACP 握手/ }),
    );
    expect(await screen.findByText(/ACP v1 握手成功/)).toBeVisible();
    expect(api.testAgentHandshake).toHaveBeenCalledWith({ agentId: 'claude' });
    expect(api.selectAgent).not.toHaveBeenCalled();
    fireEvent.click(
      within(panel).getByRole('button', { name: '启用 Claude Code' }),
    );
    await waitFor(() =>
      expect(api.selectAgent).toHaveBeenCalledWith({ agentId: 'claude' }),
    );
  });
});
