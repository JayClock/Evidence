import {
  act,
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
} from '@evidence/desktop-testing/desktopApi';
import {
  CUSTOM_AGENT_ID,
  type AcpAgentProfile,
} from '@evidence/desktop-contracts/aiConfig';
import type { WorkspaceSettingsSnapshot } from '@evidence/desktop-contracts/settings';
import { SettingsModal } from './SettingsModal';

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
const exampleAgent: AcpAgentProfile = {
  id: 'example-acp',
  name: 'Example Agent',
  source: 'registry',
  kind: 'external',
  command: 'npx',
  args: ['-y', 'example-acp'],
  registryRuntime: 'npx',
  runnable: true,
  supportsMcpPassthrough: true,
};
const binaryAgent: AcpAgentProfile = {
  id: 'binary-fixture',
  name: 'Binary Fixture',
  kind: 'external',
  source: 'registry',
  description: 'A native binary for model review',
  runnable: false,
  launchHint: '请参阅官方安装说明，再配置自定义 CLI 命令。',
  supportsMcpPassthrough: true,
  version: '2.0.0',
  iconUrl: 'https://example.test/fixture.svg',
  repository: 'https://example.test/repo',
};
const customAgent: AcpAgentProfile = {
  id: CUSTOM_AGENT_ID,
  name: '自定义命令',
  kind: 'external',
  source: 'custom',
  runnable: false,
  supportsMcpPassthrough: true,
};
const openExternal = () => {
  fireEvent.mouseDown(screen.getByRole('tab', { name: '本地 CLI 助手' }), {
    button: 0,
  });
  return within(screen.getByRole('tabpanel', { name: '本地 CLI 助手' }));
};
const setup = (configuration = status) => {
  const api = installDesktopApi().aiConfig;
  const onClose = vi.fn();
  const onStatus = vi.fn();
  api.reload = vi.fn(async () => configuration);
  api.refreshRegistry = vi.fn(async () => configuration);
  api.openAgentRepository = vi.fn(async () => undefined);
  api.selectModel = vi.fn(async () => configuration);
  api.saveProviderKey = vi.fn(async () => configuration);
  api.saveCustomEndpoint = vi.fn(async () => configuration);
  api.testConnection = vi.fn(async () => ({ success: true, latencyMs: 142 }));
  api.testAgentHandshake = vi.fn(async () => ({
    success: true,
    latencyMs: 28,
  }));
  api.selectAgent = vi.fn(async () => configuration);
  render(
    <SettingsModal
      settings={window.evidenceAPI.settings}
      shortcut="Ctrl+,"
      api={api}
      status={configuration}
      onStatus={onStatus}
      onClose={onClose}
    />,
  );
  return {
    api,
    onStatus,
    onClose,
  };
};

describe('managed AI settings', () => {
  it('shows effective settings and a single footer, and cancels without applying', () => {
    const { api, onClose } = setup();
    const dialog = screen.getByRole('dialog', { name: '设置' });
    expect(dialog).toHaveAccessibleDescription(/配置 API 密钥与默认模型/);
    expect(dialog).toHaveTextContent('当前生效：OpenAI · OpenAI Fixture');
    expect(within(dialog).getByText('API 直连 · 已就绪')).toBeVisible();
    const tabs = within(dialog).getByRole('tablist');
    expect(tabs).toHaveAttribute('aria-orientation', 'vertical');
    expect(
      within(tabs).getByRole('tab', { name: 'AI 模型服务' }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      within(tabs).getByRole('tab', { name: '本地 CLI 助手' }),
    ).toBeVisible();
    const save = within(dialog).getByRole('button', { name: '保存并应用' });
    const footer = save.closest('[data-slot="dialog-footer"]');
    expect(footer).toContainElement(
      within(dialog).getByRole('button', { name: '刷新配置' }),
    );
    expect(save).toBeEnabled();
    fireEvent.click(within(dialog).getByRole('button', { name: '取消' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(api.selectModel).not.toHaveBeenCalled();
  });

  it('reveals a draft key, tests it without saving, and applies the chosen thinking level from the footer', async () => {
    const { api } = setup();
    const draftKey = `test-value-${Date.now()}`;
    const key = screen.getByLabelText(/^API Key/);
    expect(key).toHaveAttribute('type', 'password');
    expect(key).toHaveValue('');
    fireEvent.change(key, { target: { value: draftKey } });
    fireEvent.click(screen.getByRole('button', { name: '显示 API Key' }));
    expect(key).toHaveAttribute('type', 'text');
    expect(key).toHaveValue(draftKey);
    fireEvent.click(screen.getByRole('button', { name: '隐藏 API Key' }));
    expect(key).toHaveAttribute('type', 'password');
    const thinking = within(
      screen.getByRole('radiogroup', { name: '思考深度' }),
    );
    expect(thinking.getByRole('radio', { name: '关闭' })).toBeChecked();
    const low = thinking.getByRole('radio', { name: '低' });
    fireEvent.click(low);
    fireEvent.click(low);
    expect(low).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }));
    const result = await screen.findByRole('status');
    expect(result).toHaveClass('text-success');
    expect(result).toHaveTextContent('连接测试通过 · 延迟 142 ms');
    expect(result).toHaveTextContent(
      '已验证 gpt-fixture 流式响应与工具调用链路可用。',
    );
    expect(api.testConnection).toHaveBeenCalledWith(
      expect.objectContaining({
        providerId: 'openai',
        modelId: 'gpt-fixture',
        apiKey: draftKey,
      }),
    );
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    expect(api.selectModel).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '保存并应用' }));
    expect(await screen.findByText('已应用默认模型。')).toBeVisible();
    expect(api.selectModel).toHaveBeenCalledExactlyOnceWith({
      providerId: 'openai',
      modelId: 'gpt-fixture',
      thinkingLevel: 'low',
    });
    expect(api.saveProviderKey).toHaveBeenCalledWith({
      providerId: 'openai',
      apiKey: draftKey,
    });
    expect(key).toHaveValue('');
  });

  it('uses a valid default thinking level when switching to another model', async () => {
    const configuration = aiConfigStatus({
      activeProviderId: 'openai',
      activeModelId: 'model-a',
      activeModelName: 'Model A',
      thinkingLevel: 'high',
      availableModels: [
        {
          provider: 'openai',
          id: 'model-a',
          name: 'Model A',
          thinkingLevels: ['off', 'high'],
        },
        {
          provider: 'openai',
          id: 'model-b',
          name: 'Model B',
          thinkingLevels: ['off', 'high'],
        },
      ],
      providerCredentials: [
        {
          providerId: 'openai',
          hasStoredKey: false,
          hasEnvKey: false,
        },
      ],
    });
    const { api } = setup(configuration);
    expect(screen.getByRole('radio', { name: '高' })).toBeChecked();
    fireEvent.click(screen.getByRole('option', { name: 'Model B' }));
    fireEvent.click(screen.getByRole('button', { name: '保存并应用' }));
    expect(await screen.findByText('已应用默认模型。')).toBeVisible();
    expect(api.selectModel).toHaveBeenCalledExactlyOnceWith({
      providerId: 'openai',
      modelId: 'model-b',
      thinkingLevel: 'off',
    });
  });
  it('keeps the selected model settings and masked key after a failed apply', async () => {
    const { api, onClose } = setup();
    vi.mocked(api.selectModel).mockRejectedValueOnce(
      new Error('模型暂时不可用。'),
    );
    const draftKey = ['model', 'fixture', 'value'].join('-');
    const key = screen.getByLabelText(/^API Key/);
    fireEvent.change(key, { target: { value: draftKey } });
    fireEvent.click(screen.getByRole('radio', { name: '低' }));
    openExternal();
    selectTab('AI 模型服务');
    expect(key).toHaveValue(draftKey);
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    fireEvent.click(save());
    expect(await screen.findByText('模型暂时不可用。')).toBeVisible();
    expect(key).toHaveAttribute('type', 'password');
    expect(key).toHaveValue(draftKey);
    expect(screen.getByRole('radio', { name: '低' })).toBeChecked();
    expect(api.selectAgent).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(key).toHaveValue('');
    expect(api.saveProviderKey).toHaveBeenCalledOnce();
    expect(api.selectModel).toHaveBeenCalledOnce();
  });

  it('validates and tests an unsaved endpoint, keeps it after a failed save, and discards it on cancel', async () => {
    const { api } = setup();
    fireEvent.click(screen.getByRole('button', { name: '添加自定义端点' }));
    const editor = within(screen.getByRole('group', { name: '自定义端点' }));
    const field = (name: string) => editor.getByLabelText(name);
    const url = field('API 端点 URL');
    const key = field('端点 API Key（可选）');
    const draftKey = ['endpoint', 'fixture', 'value'].join('-');
    fireEvent.change(field('提供商 ID'), {
      target: { value: 'local-fixture' },
    });
    fireEvent.change(field('显示名称'), { target: { value: 'Local fixture' } });
    fireEvent.change(url, {
      target: { value: 'http://name@127.0.0.1:11434/v1' },
    });
    fireEvent.change(field('模型 ID（逗号分隔）'), {
      target: { value: 'one， two, one' },
    });
    fireEvent.change(key, { target: { value: draftKey } });
    const test = editor.getByRole('button', { name: '测试第一个模型' });
    fireEvent.click(test);
    await waitFor(() => expect(url).toHaveAccessibleDescription(/不含凭据/));
    expect(api.testConnection).not.toHaveBeenCalled();
    expect(api.saveCustomEndpoint).not.toHaveBeenCalled();
    fireEvent.change(url, { target: { value: 'http://127.0.0.1:11434/v1' } });
    fireEvent.click(test);
    expect(await screen.findByText('连接测试通过 · 延迟 142 ms')).toBeVisible();
    expect(api.testConnection).toHaveBeenCalledExactlyOnceWith({
      providerId: 'local-fixture',
      modelId: 'one',
      apiKey: draftKey,
      endpoint: {
        id: 'local-fixture',
        name: 'Local fixture',
        baseURL: 'http://127.0.0.1:11434/v1',
        api: 'openai-completions',
        modelIds: ['one', 'two'],
      },
    });
    expect(api.saveCustomEndpoint).not.toHaveBeenCalled();
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    vi.mocked(api.saveCustomEndpoint).mockRejectedValueOnce(
      new Error('端点写入失败。'),
    );
    fireEvent.click(editor.getByRole('button', { name: '保存端点' }));
    expect(await screen.findByText('端点写入失败。')).toBeVisible();
    expect(key).toHaveValue(draftKey);
    openExternal();
    selectTab('AI 模型服务');
    expect(url).toHaveValue('http://127.0.0.1:11434/v1');
    fireEvent.click(editor.getByRole('button', { name: '取消编辑' }));
    fireEvent.click(screen.getByRole('button', { name: '添加自定义端点' }));
    expect(screen.getByLabelText('端点 API Key（可选）')).toHaveValue('');
    expect(screen.getByLabelText('提供商 ID')).toHaveValue('');
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    expect(api.selectModel).not.toHaveBeenCalled();
  });

  it('does not write an endpoint or credential on implicit submit', async () => {
    const { api } = setup();
    fireEvent.click(screen.getByRole('button', { name: '添加自定义端点' }));
    const editor = within(screen.getByRole('group', { name: '自定义端点' }));
    const model = editor.getByLabelText('模型 ID（逗号分隔）');
    const credential = ['endpoint', 'test', 'value'].join('-');
    for (const [label, value] of [
      ['提供商 ID', 'local-fixture'],
      ['显示名称', 'Local'],
      ['API 端点 URL', 'http://127.0.0.1:11434/v1'],
      ['端点 API Key（可选）', credential],
    ]) {
      fireEvent.change(editor.getByLabelText(label), { target: { value } });
    }
    fireEvent.change(model, { target: { value: 'one' } });
    const form = model.closest('form');
    if (!form) throw Error('Expected the custom endpoint form');
    await act(async () => {
      // JSDOM does not implement the native Enter submission default action.
      fireEvent.submit(form);
    });
    expect(api.saveCustomEndpoint).not.toHaveBeenCalled();
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    expect(api.selectModel).not.toHaveBeenCalled();
    expect(model).toHaveValue('one');
    fireEvent.click(editor.getByRole('button', { name: '保存端点' }));
    expect(await screen.findByText('已保存自定义端点。')).toBeVisible();
    expect(api.saveCustomEndpoint).toHaveBeenCalledExactlyOnceWith({
      id: 'local-fixture',
      name: 'Local',
      baseURL: 'http://127.0.0.1:11434/v1',
      api: 'openai-completions',
      modelIds: ['one'],
    });
    expect(api.saveProviderKey).toHaveBeenCalledExactlyOnceWith({
      providerId: 'local-fixture',
      apiKey: credential,
    });
  });

  it('offers separate clear and recovery actions', async () => {
    const { api } = setup({ ...status, error: '无法读取配置' });
    expect(screen.getByRole('alert')).toHaveTextContent('无法读取配置');
    const clear = screen.getByRole('button', { name: '清除' });
    fireEvent.click(clear);
    const confirmation = screen.getByRole('dialog', {
      name: '清除已保存的 API Key？',
    });
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    fireEvent.click(within(confirmation).getByRole('button', { name: '取消' }));
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    fireEvent.click(clear);
    fireEvent.click(screen.getByRole('button', { name: '确认清除' }));
    expect(await screen.findByText('已清除保存的 API Key。')).toBeVisible();
    expect(api.saveProviderKey).toHaveBeenCalledExactlyOnceWith({
      providerId: 'openai',
      apiKey: null,
    });
    fireEvent.click(screen.getByRole('button', { name: '刷新配置' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '刷新配置' })).toBeEnabled(),
    );
    expect(api.reload).toHaveBeenCalledOnce();
  });

  it('uses an error alert when the model does not pass the connection test', async () => {
    const { api } = setup();
    vi.mocked(api.testConnection).mockResolvedValueOnce({
      success: false,
      error: '端点不支持工具调用。',
    });
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveClass('text-destructive');
    expect(alert).toHaveTextContent('连接测试失败');
    expect(alert).toHaveTextContent('端点不支持工具调用。');
  });

  it('requires confirmation of the displayed runtime for a legacy selection with the same ID', async () => {
    const { api } = setup({
      ...status,
      activeAgentId: exampleAgent.id,
      agents: [...status.agents, exampleAgent],
      notice: '请在 ACP 目录重新确认启动方式，或配置自定义 CLI 命令。',
      isConfigured: false,
    });
    expect(screen.getByText('尚未配置')).toBeVisible();
    expect(screen.getByText('待配置')).toBeVisible();
    expect(
      screen.queryByRole('tabpanel', { name: '本地 CLI 助手' }),
    ).toBeNull();
    const tab = screen.getByRole('tab', { name: '本地 CLI 助手' });
    fireEvent.mouseDown(tab, { button: 0 });
    const panel = screen.getByRole('tabpanel', { name: '本地 CLI 助手' });
    expect(screen.getByRole('button', { name: '保存并应用' })).toBeDisabled();
    expect(within(panel).getByText('npx 就绪')).toBeVisible();
    expect(within(panel).getByText('npx -y example-acp')).toBeVisible();
    expect(
      within(screen.getByRole('dialog', { name: '设置' })).getAllByText(
        /重新确认启动方式/,
      ).length,
    ).toBeGreaterThan(0);
    expect(api.testAgentHandshake).not.toHaveBeenCalled();
    fireEvent.click(
      within(panel).getByRole('button', { name: '测试连接 · Example Agent' }),
    );
    expect(await screen.findByText('连接测试通过 · 延迟 28 ms')).toBeVisible();
    expect(api.testAgentHandshake).toHaveBeenCalledWith({
      agentId: exampleAgent.id,
      registryRuntime: 'npx',
    });
    expect(api.selectAgent).not.toHaveBeenCalled();
    fireEvent.click(
      within(panel).getByRole('button', { name: '启用 Example Agent' }),
    );
    expect(await screen.findByText('已启用本地 CLI 助手。')).toBeVisible();
    expect(api.selectAgent).toHaveBeenCalledExactlyOnceWith({
      agentId: exampleAgent.id,
      registryRuntime: 'npx',
    });
  });

  it('filters the catalog by state and description and refreshes from either control', async () => {
    const selected = {
      ...exampleAgent,
      id: 'zulu',
      name: 'Zulu Agent',
      registryRuntime: 'uvx' as const,
    };
    const unavailable = {
      ...binaryAgent,
      id: 'missing-uv',
      name: 'Missing Runtime',
      description: undefined,
      repository: undefined,
      launchHint: '缺少 uvx，请安装 uv。',
    };
    const { api } = setup(
      aiConfigStatus({
        agents: [binaryAgent, exampleAgent, selected, unavailable, customAgent],
        activeAgentId: selected.id,
        registry: {
          agentCount: 4,
          state: 'ready',
          fetchedAt: '2026-12-01T12:30:00.000Z',
        },
      }),
    );
    const panel = openExternal();
    const rows = panel.getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Zulu Agent');
    expect(rows[1]).toHaveTextContent('Example Agent');
    expect(
      panel.getByText('需要配置 · 2 个助手').closest('details'),
    ).not.toHaveAttribute('open');
    expect(panel.getByText(/已同步 · 4 个助手/)).toBeVisible();
    const search = panel.getByRole('searchbox', { name: '搜索助手' });
    fireEvent.change(search, { target: { value: 'model review' } });
    expect(panel.getAllByRole('listitem')).toHaveLength(1);
    expect(panel.getByText('Binary Fixture')).toBeVisible();
    const icon = panel.getByAltText('');
    expect(icon).toHaveAttribute('referrerpolicy', 'no-referrer');
    fireEvent.error(icon);
    expect(panel.queryByAltText('')).toBeNull();
    fireEvent.change(search, { target: { value: 'missing-uv' } });
    expect(panel.getByText('缺少 uvx，请安装 uv。')).toBeVisible();
    expect(
      panel.queryByRole('button', { name: '启用 Missing Runtime' }),
    ).toBeNull();
    fireEvent.change(search, { target: { value: '' } });
    fireEvent.click(panel.getByRole('radio', { name: '已就绪' }));
    expect(panel.getAllByRole('listitem')).toHaveLength(2);
    const refresh = panel.getByRole('button', { name: '刷新列表' });
    fireEvent.click(refresh);
    await waitFor(() => expect(refresh).toBeEnabled());
    expect(api.refreshRegistry).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: '刷新配置' }));
    await waitFor(() => expect(api.refreshRegistry).toHaveBeenCalledTimes(2));
    expect(api.reload).toHaveBeenCalledOnce();
  });

  it('offers binary-only instructions and opens the local command field without invoking any installer', async () => {
    const { api } = setup(
      aiConfigStatus({
        registry: {
          state: 'offline',
          fetchedAt: '2026-12-01T12:30:00.000Z',
          agentCount: 2,
        },
        agents: [
          binaryAgent,
          {
            ...binaryAgent,
            id: 'no-link',
            name: 'Local Only',
            repository: undefined,
            launchHint: '已有兼容的本地程序时，请配置自定义 CLI 命令。',
          },
          customAgent,
        ],
      }),
    );
    const panel = openExternal();
    expect(panel.getByText(/离线模式 · 2 个助手/)).toBeVisible();
    fireEvent.click(panel.getByText('需要配置 · 2 个助手'));
    expect(
      panel.queryByRole('button', { name: /^(安装|卸载|更新|启用)/ }),
    ).toBeNull();
    expect(panel.queryByRole('progressbar')).toBeNull();
    expect(
      panel.queryByRole('button', { name: '查看仓库 · Local Only' }),
    ).toBeNull();
    const repository = panel.getByRole('button', {
      name: '查看仓库 · Binary Fixture',
    });
    fireEvent.click(repository);
    await waitFor(() =>
      expect(api.openAgentRepository).toHaveBeenCalledExactlyOnceWith(
        binaryAgent.id,
      ),
    );
    await waitFor(() => expect(repository).toBeEnabled());
    const configure = panel.getByRole('button', {
      name: '配置本地命令 · Binary Fixture',
    });
    expect(configure).toHaveAccessibleDescription(binaryAgent.launchHint);
    fireEvent.click(configure);
    expect(panel.getByLabelText('可执行命令或绝对路径')).toHaveFocus();
    expect(api.selectAgent).not.toHaveBeenCalled();
    expect(api.testAgentHandshake).not.toHaveBeenCalled();
  });

  it('uses the same footer to validate and apply a custom CLI command', async () => {
    const { api } = setup({
      ...status,
      activeAgentId: exampleAgent.id,
      agents: [...status.agents, exampleAgent, customAgent],
    });
    expect(
      within(screen.getByRole('tabpanel', { name: 'AI 模型服务' })).getByText(
        'Example Agent',
        { selector: 'strong' },
      ),
    ).toBeVisible();
    expect(screen.getByText('本地 CLI · 已就绪')).toBeVisible();
    fireEvent.mouseDown(screen.getByRole('tab', { name: '本地 CLI 助手' }), {
      button: 0,
    });
    const save = screen.getByRole('button', { name: '保存并应用' });
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByText('自定义 CLI 命令'));
    fireEvent.change(screen.getByLabelText('可执行命令或绝对路径'), {
      target: { value: '/usr/bin/fixture' },
    });
    const env = screen.getByLabelText('环境变量（每行 NAME=value）');
    fireEvent.change(env, { target: { value: 'invalid' } });
    await waitFor(() => expect(save).toBeEnabled());
    fireEvent.click(save);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '每行使用 NAME=value 格式。',
    );
    expect(api.selectAgent).not.toHaveBeenCalled();
    fireEvent.change(env, { target: { value: 'NODE_OPTIONS=reserved' } });
    fireEvent.click(
      screen.getByRole('button', { name: '测试连接 · 自定义命令' }),
    );
    expect(await screen.findByText('请输入有效的环境变量。')).toBeVisible();
    expect(api.testAgentHandshake).not.toHaveBeenCalled();
    expect(api.selectAgent).not.toHaveBeenCalled();
    fireEvent.change(env, { target: { value: 'OPTION=enabled' } });
    vi.mocked(api.selectAgent).mockRejectedValueOnce(
      new Error('命令暂时不可用。'),
    );
    fireEvent.click(save);
    expect(await screen.findByText('命令暂时不可用。')).toBeVisible();
    selectTab('AI 模型服务');
    openExternal();
    expect(env).toHaveValue('OPTION=enabled');
    expect(screen.getByLabelText('可执行命令或绝对路径')).toHaveValue(
      '/usr/bin/fixture',
    );
    fireEvent.click(
      screen.getByRole('button', { name: '测试连接 · 自定义命令' }),
    );
    expect(await screen.findByText('连接测试通过 · 延迟 28 ms')).toBeVisible();
    expect(api.selectAgent).toHaveBeenCalledOnce();
    fireEvent.click(save);
    expect(await screen.findByText('已启用本地 CLI 助手。')).toBeVisible();
    expect(api.selectAgent).toHaveBeenCalledTimes(2);
    expect(api.selectAgent).toHaveBeenLastCalledWith({
      agentId: CUSTOM_AGENT_ID,
      profile: {
        name: '自定义命令',
        command: '/usr/bin/fixture',
        args: [],
        env: { OPTION: 'enabled' },
        supportsMcpPassthrough: true,
      },
    });
    expect(env).toHaveValue('');
  });
});

const workspace = { rootPath: '/models/workspace', name: '示例工作区' };
const setupWorkspace = () => {
  const api = installDesktopApi();
  const saved = vi.fn();
  const update = vi.spyOn(api.settings, 'updateWorkspace');
  render(
    <SettingsModal
      settings={api.settings}
      api={api.aiConfig}
      status={status}
      initialTab="delivery"
      shortcut="Ctrl+,"
      workspace={workspace}
      onStatus={vi.fn()}
      onWorkspaceSaved={saved}
      onClose={vi.fn()}
    />,
  );
  return { api, update, saved };
};
const selectTab = (name: string) =>
  fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 });
const save = () => screen.getByRole('button', { name: '保存并应用' });
const selectSetting = async (label: string, option: string) => {
  fireEvent.keyDown(await screen.findByRole('combobox', { name: label }), {
    key: 'ArrowDown',
  });
  fireEvent.click(await screen.findByRole('option', { name: option }));
};

it('opens the three local tabs without a workspace and saves machine preferences independently', async () => {
  const api = installDesktopApi();
  const read = vi.spyOn(api.settings, 'getWorkspace');
  const update = vi.spyOn(api.settings, 'updateAppPreferences');
  render(
    <SettingsModal
      settings={api.settings}
      api={api.aiConfig}
      status={status}
      initialTab="delivery"
      shortcut="Ctrl+,"
      onStatus={vi.fn()}
      onClose={vi.fn()}
    />,
  );
  expect(screen.getAllByRole('tab')).toHaveLength(3);
  expect(screen.getByRole('tab', { name: 'AI 模型服务' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  expect(read).not.toHaveBeenCalled();
  selectTab('工作台与通用');
  fireEvent.click(await screen.findByRole('radio', { name: '工程视角' }));
  expect(screen.getByText('有未保存的更改')).toBeVisible();
  fireEvent.click(save());
  expect(await screen.findByText('本机偏好已保存。')).toBeVisible();
  expect(update).toHaveBeenCalledExactlyOnceWith({ canvasLens: 'engineering' });
});

it('previews delivery policy, warns before saving and notifies the workspace after IPC succeeds', async () => {
  const { update, saved } = setupWorkspace();
  expect(screen.getAllByRole('tab')).toHaveLength(5);
  expect(
    await screen.findByRole('combobox', { name: '认证方案' }),
  ).toHaveTextContent('Bearer');
  expect(screen.getByRole('combobox', { name: '集合分页' })).toHaveTextContent(
    '偏移',
  );
  fireEvent.click(screen.getByRole('switch', { name: '发布 API 根入口' }));
  const template = screen.getByRole('textbox', { name: '关系文档地址模板' });
  fireEvent.change(template, {
    target: { value: 'https://docs.example/rels/' },
  });
  fireEvent.click(save());
  await waitFor(() => expect(template).toHaveAccessibleDescription(/占位符/));
  expect(update).not.toHaveBeenCalled();
  fireEvent.change(template, {
    target: { value: 'https://docs.example/rels/{rel}' },
  });
  await waitFor(() => expect(template).not.toHaveAttribute('aria-invalid'));
  const sunset = screen.getByRole('textbox', { name: '停止服务时间' });
  fireEvent.change(screen.getByRole('textbox', { name: '弃用时间' }), {
    target: { value: '2027-01-01T00:00:00Z' },
  });
  fireEvent.change(sunset, { target: { value: '2026-01-01T00:00:00Z' } });
  fireEvent.click(save());
  await waitFor(() => expect(sunset).toHaveAccessibleDescription(/不能早于/));
  fireEvent.change(screen.getByRole('textbox', { name: '弃用时间' }), {
    target: { value: '2026-01-01T00:00:00Z' },
  });
  await waitFor(() => expect(sunset).not.toHaveAttribute('aria-invalid'));
  expect(screen.queryByText('请修正工作区配置后再保存')).toBeNull();
  expect(screen.getByText(/Breaking Change/)).toBeVisible();
  expect(screen.getByText('evidence export --verify')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '预览 config.json' }));
  const preview = screen.getByRole('region', { name: '工作区配置预览' });
  expect(preview).toHaveTextContent('"scheme": "bearer"');
  fireEvent.click(save());
  expect(await screen.findByText(/工作区设置已保存/)).toBeVisible();
  expect(update).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      rootPath: workspace.rootPath,
      config: expect.objectContaining({
        delivery: expect.objectContaining({
          auth: expect.objectContaining({ scheme: 'bearer' }),
          hypermedia: expect.objectContaining({
            exposeApiRoot: false,
            curieHrefTemplate: 'https://docs.example/rels/{rel}',
            sunset: '2026-01-01T00:00:00Z',
          }),
        }),
      }),
    }),
  );
  expect(saved).toHaveBeenCalledOnce();
  expect(screen.queryByText(/Breaking Change/)).not.toBeInTheDocument();
});

it('independently saves and disables development products without a contract warning', async () => {
  const { update } = setupWorkspace();
  const types = await screen.findByRole('switch', { name: 'TypeScript 类型' });
  const http = screen.getByRole('switch', { name: '本地 HTTP Mock' });
  const msw = screen.getByRole('switch', { name: 'MSW 处理器' });
  for (const input of [types, http, msw]) {
    expect(input).not.toBeChecked();
    fireEvent.click(input);
  }
  fireEvent.click(http);
  expect(screen.queryByText(/Breaking Change/)).toBeNull();
  fireEvent.click(save());
  await waitFor(() => expect(update).toHaveBeenCalledOnce());
  expect(update.mock.calls[0]![0].config.delivery.development).toEqual({
    types: ['typescript'],
    mock: ['msw'],
  });
  await screen.findByText(/工作区设置已保存/);
  expect(msw).toBeChecked();
  expect(http).not.toBeChecked();
  fireEvent.click(types);
  fireEvent.click(msw);
  fireEvent.click(save());
  await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
  expect(update.mock.calls[1]![0].config.delivery).not.toHaveProperty(
    'development',
  );
});

it('saves delivery policy and polling changes together with a contract warning', async () => {
  const { update } = setupWorkspace();
  await selectSetting('认证方案', 'Bearer');
  await selectSetting('集合分页', '游标');
  expect(screen.getByText(/Breaking Change/)).toBeVisible();
  selectTab('验收与门禁');
  fireEvent.change(
    screen.getByRole('spinbutton', { name: '异步轮询最大尝试次数' }),
    { target: { value: '36' } },
  );
  await selectSetting('实例归属校验', '严格');
  fireEvent.click(save());
  await waitFor(() =>
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        config: expect.objectContaining({
          delivery: expect.objectContaining({
            auth: expect.objectContaining({ scheme: 'bearer' }),
            pagination: expect.objectContaining({ style: 'cursor' }),
          }),
          acceptance: expect.objectContaining({
            asyncPoll: expect.objectContaining({ maxAttempts: 36 }),
            ownership: { mode: 'strict', rejectionStatus: 404 },
          }),
        }),
      }),
    ),
  );
});

it('makes explanations accessible for all visible workspace fields, including mode-specific fields', async () => {
  setupWorkspace();
  const described = (form: string) => {
    const settings = within(screen.getByRole('form', { name: form }));
    const controls = [
      'radio',
      'combobox',
      'textbox',
      'spinbutton',
      'switch',
    ].flatMap((role) => settings.queryAllByRole(role));
    expect(controls.length).toBeGreaterThan(10);
    for (const control of controls)
      expect(control).toHaveAccessibleDescription(/\S/);
  };
  await screen.findByRole('combobox', { name: '认证方案' });
  described('交付与契约');
  await selectSetting('认证方案', 'API Key');
  await selectSetting('集合写入幂等键', '必填');
  await selectSetting('集合分页', '游标');
  described('交付与契约');
  expect(
    screen.getByRole('textbox', { name: 'API Key 请求头' }),
  ).toHaveAccessibleDescription(/不填密钥本身/);
  expect(
    screen.getByRole('spinbutton', { name: '最大分页大小' }),
  ).toHaveAccessibleDescription(/1–10000/);
  selectTab('验收与门禁');
  await selectSetting('实例归属校验', '严格');
  described('验收与门禁');
  expect(
    screen.getByRole('combobox', { name: '跨主体拒绝状态码' }),
  ).toHaveAccessibleDescription(/不向调用方透露实例是否存在/);
});

it('rejects an invalid URL and an empty polling interval before calling IPC', async () => {
  const { update } = setupWorkspace();
  await screen.findByRole('combobox', { name: '认证方案' });
  selectTab('验收与门禁');
  const host = screen.getByRole('textbox', { name: '默认目标地址' });
  const interval = screen.getByRole('spinbutton', {
    name: '异步轮询间隔（ms）',
  });
  fireEvent.change(host, { target: { value: 'http://localhost:8080/api' } });
  fireEvent.change(interval, { target: { value: '' } });
  expect(interval).toHaveValue(null);
  expect(host).not.toHaveAttribute('aria-invalid');
  fireEvent.click(save());
  await waitFor(() => expect(host).toHaveFocus());
  expect(host).toHaveAccessibleDescription(/不含凭据、路径/);
  expect(interval).toHaveAttribute('aria-invalid', 'true');
  expect(update).not.toHaveBeenCalled();
  fireEvent.change(host, { target: { value: 'https://example.test' } });
  await waitFor(() => expect(host).not.toHaveAttribute('aria-invalid'));
  fireEvent.click(save());
  await waitFor(() => expect(interval).toHaveFocus());
  fireEvent.change(interval, { target: { value: '1000' } });
  fireEvent.click(save());
  await waitFor(() =>
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        config: expect.objectContaining({
          acceptance: expect.objectContaining({
            targetHost: 'https://example.test',
            asyncPoll: expect.objectContaining({ intervalMs: 1000 }),
          }),
        }),
      }),
    ),
  );
});

it('returns to the default page size when it exceeds the maximum and saves normalized lists', async () => {
  const { update } = setupWorkspace();
  await selectSetting('集合分页', '游标');
  fireEvent.change(screen.getByRole('spinbutton', { name: '默认分页大小' }), {
    target: { value: '101' },
  });
  fireEvent.change(
    screen.getByRole('textbox', { name: '公开读取上下文（逗号分隔）' }),
    { target: { value: 'domain,  pre_contract, ' } },
  );
  fireEvent.click(
    screen.getByRole('switch', { name: '同步 AI 助手的工作区指引' }),
  );
  selectTab('验收与门禁');
  fireEvent.click(save());
  const pageSize = await screen.findByRole('spinbutton', {
    name: '默认分页大小',
  });
  await waitFor(() => expect(pageSize).toHaveFocus());
  expect(pageSize).toHaveAccessibleDescription(
    /默认分页大小不能超过最大分页大小/,
  );
  expect(update).not.toHaveBeenCalled();
  const maxPageSize = screen.getByRole('spinbutton', {
    name: '最大分页大小',
  });
  fireEvent.change(maxPageSize, { target: { value: '200' } });
  await waitFor(() =>
    expect(pageSize).not.toHaveAccessibleDescription(
      /默认分页大小不能超过最大分页大小/,
    ),
  );
  expect(screen.queryByText('请修正工作区配置后再保存')).toBeNull();
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(save());
  await waitFor(() =>
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        config: expect.objectContaining({
          delivery: expect.objectContaining({
            agentsMd: false,
            auth: expect.objectContaining({
              publicReadContexts: ['domain', 'pre_contract'],
            }),
            pagination: expect.objectContaining({
              defaultPageSize: 101,
              maxPageSize: 200,
            }),
          }),
        }),
      }),
    ),
  );
});

it('explains cross-tab requirements and focuses existing conflicts without discarding settings', async () => {
  const { update } = setupWorkspace();
  await screen.findByRole('combobox', { name: '认证方案' });
  selectTab('验收与门禁');
  await selectSetting('实例归属校验', '严格');
  fireEvent.click(screen.getByRole('switch', { name: '验证条件 GET（304）' }));
  selectTab('交付与契约');
  await selectSetting('ETag 范围', '禁用');
  await selectSetting('认证方案', '无认证');
  fireEvent.click(save());
  const conditional = await screen.findByRole('switch', {
    name: '验证条件 GET（304）',
  });
  const ownership = screen.getByRole('combobox', { name: '实例归属校验' });
  await waitFor(() => expect(conditional).toHaveFocus());
  expect(conditional).toBeChecked();
  expect(conditional).toHaveAccessibleDescription(
    /请先在「交付与契约」启用 ETag/,
  );
  expect(ownership).toHaveAccessibleDescription(
    /请先在「交付与契约」启用身份认证/,
  );
  expect(ownership).toHaveTextContent('严格');
  expect(update).not.toHaveBeenCalled();
  selectTab('交付与契约');
  await selectSetting('ETag 范围', '所有 GET');
  expect(screen.getByRole('combobox', { name: 'ETag 范围' })).toHaveTextContent(
    '所有 GET',
  );
  await selectSetting('认证方案', 'Bearer');
  await waitFor(() =>
    expect(screen.queryByText('请修正工作区配置后再保存')).toBeNull(),
  );
  expect(update).not.toHaveBeenCalled();
  selectTab('验收与门禁');
  await waitFor(() => {
    const currentConditional = screen.getByRole('switch', {
      name: '验证条件 GET（304）',
    });
    const currentOwnership = screen.getByRole('combobox', {
      name: '实例归属校验',
    });
    expect(currentConditional).toBeEnabled();
    expect(currentConditional).not.toHaveAttribute('aria-invalid');
    expect(currentOwnership).not.toHaveAttribute('aria-invalid');
  });
  fireEvent.click(save());
  await waitFor(() => expect(update).toHaveBeenCalledOnce());
});

it('revalidates a form-level header conflict across pages', async () => {
  const { update } = setupWorkspace();
  await selectSetting('认证方案', 'API Key');
  fireEvent.change(screen.getByRole('textbox', { name: 'API Key 请求头' }), {
    target: { value: 'X-Fixture' },
  });
  selectTab('验收与门禁');
  const clock = screen.getByRole('textbox', { name: /测试时钟请求头/ });
  fireEvent.change(clock, { target: { value: 'x-fixture' } });
  expect(screen.queryByText('请修正工作区配置后再保存')).toBeNull();
  fireEvent.click(save());
  expect(await screen.findByText(/请求头名称不能重复/)).toBeVisible();
  expect(update).not.toHaveBeenCalled();
  await waitFor(() => expect(save()).toBeEnabled());
  selectTab('验收与门禁');
  fireEvent.change(screen.getByRole('textbox', { name: /测试时钟请求头/ }), {
    target: { value: 'X-Clock' },
  });
  await waitFor(() =>
    expect(screen.queryByText('请修正工作区配置后再保存')).toBeNull(),
  );
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(save());
  expect(await screen.findByText(/工作区设置已保存/)).toBeVisible();
  expect(update).toHaveBeenCalledOnce();
});

it('disables ACP catalog actions while saving a custom command', async () => {
  const configuration = aiConfigStatus({
    ...status,
    activeAgentId: exampleAgent.id,
    agents: [...status.agents, exampleAgent, customAgent],
    isConfigured: false,
  });
  const { api } = setup(configuration);
  openExternal();
  fireEvent.click(screen.getByText('自定义 CLI 命令'));
  fireEvent.change(screen.getByLabelText('可执行命令或绝对路径'), {
    target: { value: '/usr/bin/fixture' },
  });
  let finish: (() => void) | undefined;
  const promise = new Promise<typeof configuration>((resolve) => {
    finish = () => resolve(configuration);
  });
  vi.mocked(api.selectAgent).mockImplementationOnce(() => promise);
  await waitFor(() => expect(save()).toBeEnabled());
  fireEvent.click(save());
  await waitFor(() => expect(api.selectAgent).toHaveBeenCalledOnce());
  expect(
    screen.getByRole('button', { name: '启用 Example Agent' }),
  ).toBeDisabled();
  expect(
    screen.getByRole('button', { name: '测试连接 · Example Agent' }),
  ).toBeDisabled();
  expect(screen.getByRole('button', { name: '刷新列表' })).toBeDisabled();
  expect(api.selectAgent).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ agentId: CUSTOM_AGENT_ID }),
  );
  expect(api.testAgentHandshake).not.toHaveBeenCalled();
  expect(api.refreshRegistry).not.toHaveBeenCalled();
  await act(async () => {
    finish?.();
    await promise;
  });
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: '测试连接 · Example Agent' }),
    ).toBeEnabled(),
  );
});

it('retains workspace edits across tabs and focuses an out-of-range field without writing', async () => {
  const { update } = setupWorkspace();
  await screen.findByRole('combobox', { name: '认证方案' });
  selectTab('验收与门禁');
  const concurrency = screen.getByRole('spinbutton', {
    name: '最大并发场景流数',
  });
  fireEvent.change(concurrency, { target: { value: '33' } });
  selectTab('交付与契约');
  fireEvent.click(save());
  expect(await screen.findByRole('alert')).toHaveTextContent('1–32');
  const invalid = screen.getByRole('spinbutton', { name: '最大并发场景流数' });
  await waitFor(() => expect(invalid).toHaveFocus());
  expect(invalid).toHaveAttribute('aria-invalid', 'true');
  expect(update).not.toHaveBeenCalled();
  fireEvent.change(invalid, { target: { value: '8' } });
  fireEvent.click(save());
  expect(await screen.findByText(/工作区设置已保存/)).toBeVisible();
  expect(update).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      config: expect.objectContaining({
        acceptance: expect.objectContaining({ concurrency: 8 }),
      }),
    }),
  );
});

it('preserves both project pages on save failure and uses the returned settings and revision as the next baseline', async () => {
  const { api, update, saved } = setupWorkspace();
  const initial = await api.settings.getWorkspace(workspace.rootPath);
  if (!initial.success) throw Error(initial.error);
  update.mockResolvedValueOnce({ success: false, error: '设置文件无法写入。' });
  await selectSetting('集合分页', '游标');
  selectTab('验收与门禁');
  fireEvent.change(
    screen.getByRole('spinbutton', { name: '最大并发场景流数' }),
    { target: { value: '8' } },
  );
  fireEvent.click(save());
  expect(await screen.findByText('设置文件无法写入。')).toBeVisible();
  expect(saved).not.toHaveBeenCalled();
  expect(screen.getByText('有未保存的更改')).toBeVisible();
  selectTab('交付与契约');
  expect(screen.getByRole('combobox', { name: '集合分页' })).toHaveTextContent(
    '游标',
  );
  update.mockImplementationOnce(async ({ config }) => ({
    success: true,
    data: {
      ...initial.data,
      revision: 'persisted-revision',
      config: {
        ...config,
        acceptance: { ...config.acceptance, concurrency: 6 },
      },
    },
  }));
  fireEvent.click(save());
  expect(await screen.findByText(/工作区设置已保存/)).toBeVisible();
  expect(screen.queryByText('有未保存的更改')).toBeNull();
  expect(screen.queryByText(/Breaking Change/)).toBeNull();
  selectTab('验收与门禁');
  const concurrency = screen.getByRole('spinbutton', {
    name: '最大并发场景流数',
  });
  expect(concurrency).toHaveValue(6);
  fireEvent.change(concurrency, { target: { value: '7' } });
  fireEvent.click(save());
  await waitFor(() => expect(saved).toHaveBeenCalledTimes(2));
  expect(update).toHaveBeenLastCalledWith(
    expect.objectContaining({ expectedRevision: 'persisted-revision' }),
  );
});

it('isolates a late save receipt from a new project and discards canceled edits without writing', async () => {
  const api = installDesktopApi();
  const initial = await api.settings.getWorkspace(workspace.rootPath);
  if (!initial.success) throw Error(initial.error);
  const first = initial.data;
  const second = {
    ...first,
    revision: 'second-project',
    config: {
      ...first.config,
      acceptance: { ...first.config.acceptance, concurrency: 12 },
    },
  };
  const other = { rootPath: '/models/other', name: '第二个工作区' };
  const read = vi
    .spyOn(api.settings, 'getWorkspace')
    .mockImplementation(async (path) => ({
      success: true,
      data: path === workspace.rootPath ? first : second,
    }));
  let finishSave:
    | ((result: { success: true; data: WorkspaceSettingsSnapshot }) => void)
    | undefined;
  const update = vi
    .spyOn(api.settings, 'updateWorkspace')
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishSave = resolve;
        }),
    );
  const onWorkspaceSaved = vi.fn();
  const onClose = vi.fn();
  const modal = (project: typeof workspace) => (
    <SettingsModal
      api={api.aiConfig}
      settings={api.settings}
      status={status}
      workspace={project}
      initialTab="acceptance"
      shortcut="Ctrl+,"
      onStatus={vi.fn()}
      onWorkspaceSaved={onWorkspaceSaved}
      onClose={onClose}
    />
  );
  const { rerender } = render(modal(workspace));
  const concurrency = () =>
    screen.findByRole('spinbutton', { name: '最大并发场景流数' });
  fireEvent.change(await concurrency(), { target: { value: '8' } });
  fireEvent.click(save());
  await waitFor(() =>
    expect(update).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        rootPath: workspace.rootPath,
        expectedRevision: first.revision,
      }),
    ),
  );
  rerender(modal(other));
  expect(await concurrency()).toHaveValue(12);
  await act(async () => {
    if (!finishSave) throw Error('Expected a request for the first project');
    finishSave({ success: true, data: first });
  });
  expect(await concurrency()).toHaveValue(12);
  expect(onWorkspaceSaved).not.toHaveBeenCalled();
  expect(read).toHaveBeenLastCalledWith(other.rootPath);
  fireEvent.change(await concurrency(), { target: { value: '13' } });
  fireEvent.click(screen.getByRole('button', { name: '取消' }));
  expect(onClose).toHaveBeenCalledOnce();
  expect(await concurrency()).toHaveValue(12);
  expect(update).toHaveBeenCalledOnce();
});
