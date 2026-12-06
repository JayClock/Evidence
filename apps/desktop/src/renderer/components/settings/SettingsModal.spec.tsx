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
import {
  CUSTOM_AGENT_ID,
  type AcpAgentProfile,
} from '@evidence-poc/desktop-contracts/aiConfig';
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
  api.reload = vi.fn(async () => configuration);
  api.selectModel = vi.fn(async () => configuration);
  api.saveProviderKey = vi.fn(async () => configuration);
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
  return { api, onStatus, onClose };
};

describe('managed AI settings', () => {
  it('shows effective settings and a single footer, and cancels without applying', () => {
    const { api, onClose } = setup();
    const dialog = screen.getByRole('dialog', { name: '设置' });
    expect(dialog).toHaveAccessibleDescription(/配置 API 密钥与默认模型/);
    expect(dialog).toHaveTextContent('当前生效：OpenAI · OpenAI Fixture');
    expect(within(dialog).getByText('API 直连 · 已就绪')).toBeVisible();
    const tabs = within(dialog).getByRole('tablist');
    expect(tabs).toHaveAttribute('data-variant', 'segmented');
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

  it('offers separate clear and recovery actions', async () => {
    const { api } = setup({ ...status, error: '无法读取配置' });
    expect(screen.getByRole('alert')).toHaveTextContent('无法读取配置');
    fireEvent.click(screen.getByRole('button', { name: '清除' }));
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

  it('shows detected CLI presets and tests or activates them directly', async () => {
    const { api } = setup({
      ...status,
      agents: [...status.agents, claude],
      builtinConfigured: false,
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
    expect(within(panel).getByText('已检测到')).toBeVisible();
    fireEvent.click(
      within(panel).getByRole('button', { name: '测试连接 · Claude Code' }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      '连接测试通过 · 延迟 28 ms',
    );
    expect(api.testAgentHandshake).toHaveBeenCalledWith({ agentId: 'claude' });
    expect(api.selectAgent).not.toHaveBeenCalled();
    fireEvent.click(
      within(panel).getByRole('button', { name: '启用 Claude Code' }),
    );
    expect(await screen.findByText('已启用本地 CLI 助手。')).toBeVisible();
    expect(api.selectAgent).toHaveBeenCalledExactlyOnceWith({
      agentId: 'claude',
    });
  });

  it('uses the same footer to validate and apply a custom CLI command', async () => {
    const { api } = setup({
      ...status,
      activeAgentId: claude.id,
      agents: [
        ...status.agents,
        claude,
        {
          id: CUSTOM_AGENT_ID,
          name: '自定义命令',
          kind: 'external',
          supportsMcpPassthrough: true,
        },
      ],
    });
    expect(
      screen.getByText('Claude Code', { selector: 'strong' }),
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
    expect(screen.getByRole('alert')).toHaveTextContent(
      '每行使用 NAME=value 格式。',
    );
    expect(api.selectAgent).not.toHaveBeenCalled();
    fireEvent.change(env, { target: { value: 'OPTION=enabled' } });
    fireEvent.click(save);
    expect(await screen.findByText('已启用本地 CLI 助手。')).toBeVisible();
    expect(api.selectAgent).toHaveBeenCalledExactlyOnceWith({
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

it('previews HAL-FORMS, warns before saving and notifies the workspace after IPC succeeds', async () => {
  const { update, saved } = setupWorkspace();
  expect(screen.getAllByRole('tab')).toHaveLength(6);
  fireEvent.click(await screen.findByRole('radio', { name: 'HAL-FORMS' }));
  expect(screen.getByText(/Breaking Change/)).toBeVisible();
  expect(
    screen.getByText('evidence export --verify --hypermedia hal-forms'),
  ).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: '预览 config.json' }));
  const preview = screen.getByRole('region', { name: '工作区配置预览' });
  expect(preview).toHaveTextContent('"hypermediaFormat": "hal-forms"');
  fireEvent.click(save());
  expect(await screen.findByText(/工作区设置已保存/)).toBeVisible();
  expect(update).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      rootPath: workspace.rootPath,
      config: expect.objectContaining({
        delivery: expect.objectContaining({ hypermediaFormat: 'hal-forms' }),
      }),
    }),
  );
  expect(saved).toHaveBeenCalledOnce();
  expect(screen.queryByText(/Breaking Change/)).not.toBeInTheDocument();
});

it('retains workspace edits across tabs and focuses an out-of-range field without writing', async () => {
  const { update } = setupWorkspace();
  expect(
    await screen.findByRole('radio', { name: 'HAL（默认）' }),
  ).toBeChecked();
  selectTab('验收与门禁');
  const concurrency = screen.getByRole('spinbutton', {
    name: '最大并发场景流数',
  });
  fireEvent.change(concurrency, { target: { value: '33' } });
  selectTab('交付与契约');
  fireEvent.click(save());
  expect(screen.getByRole('alert')).toHaveTextContent('1–32');
  const invalid = screen.getByRole('spinbutton', { name: '最大并发场景流数' });
  expect(invalid).toHaveFocus();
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

it('sends a structured deployment map with the workspace save', async () => {
  const { update } = setupWorkspace();
  expect(
    await screen.findByRole('radio', { name: 'HAL（默认）' }),
  ).toBeChecked();
  selectTab('部署单元切分');
  fireEvent.click(screen.getByRole('switch', { name: '启用部署单元切分' }));
  fireEvent.click(screen.getByRole('button', { name: '新增部署单元' }));
  fireEvent.change(screen.getByLabelText('单元 ID'), {
    target: { value: 'orders' },
  });
  fireEvent.change(screen.getByLabelText('包含的上下文'), {
    target: { value: 'context.orders\ncontext.billing' },
  });
  fireEvent.keyDown(screen.getByRole('combobox', { name: '默认归属单元' }), {
    key: 'Enter',
  });
  fireEvent.click(await screen.findByRole('option', { name: 'orders' }));
  fireEvent.click(save());
  expect(await screen.findByText(/工作区设置已保存/)).toBeVisible();
  expect(update).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      deploymentOverlay: {
        schemaVersion: '1.0',
        defaultUnit: 'orders',
        units: [
          {
            id: 'orders',
            includeContexts: ['context.orders', 'context.billing'],
          },
        ],
      },
    }),
  );
});
