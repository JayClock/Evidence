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
  type AcpInstallProgress,
} from '@evidence/desktop-contracts/aiConfig';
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
  distributionKind: 'npx',
  installStatus: 'runnable',
  canInstall: false,
  canUninstall: false,
  supportsMcpPassthrough: true,
};
const managedAgent: AcpAgentProfile = {
  ...exampleAgent,
  id: 'managed-fixture',
  name: 'Managed Fixture',
  description: 'A native binary for model review',
  distributionKind: 'binary',
  installStatus: 'not-installed',
  canInstall: true,
  command: undefined,
  version: '2.0.0',
  iconUrl: 'https://example.test/fixture.svg',
  repository: 'https://example.test/repo',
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
  let publishProgress: (event: AcpInstallProgress) => void = () => undefined;
  const stopProgress = vi.fn();
  api.onInstallProgress = vi.fn((listener) => {
    publishProgress = listener;
    return stopProgress;
  });
  api.reload = vi.fn(async () => configuration);
  api.refreshRegistry = vi.fn(async () => configuration);
  api.installAgent = vi.fn(async () => configuration);
  api.uninstallAgent = vi.fn(async () => configuration);
  api.openAgentRepository = vi.fn(async () => undefined);
  api.selectModel = vi.fn(async () => configuration);
  api.saveProviderKey = vi.fn(async () => configuration);
  api.testConnection = vi.fn(async () => ({ success: true, latencyMs: 142 }));
  api.testAgentHandshake = vi.fn(async () => ({
    success: true,
    latencyMs: 28,
  }));
  api.selectAgent = vi.fn(async () => configuration);
  const view = render(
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
    progress: (event: AcpInstallProgress) => act(() => publishProgress(event)),
    unmount: view.unmount,
    stopProgress,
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

  it('shows runnable registry entries and tests or activates them directly', async () => {
    const { api } = setup({
      ...status,
      agents: [...status.agents, exampleAgent],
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
    expect(within(panel).getByText('npx 就绪')).toBeVisible();
    fireEvent.click(
      within(panel).getByRole('button', { name: '测试连接 · Example Agent' }),
    );
    expect(await screen.findByText('连接测试通过 · 延迟 28 ms')).toBeVisible();
    expect(api.testAgentHandshake).toHaveBeenCalledWith({
      agentId: exampleAgent.id,
    });
    expect(api.selectAgent).not.toHaveBeenCalled();
    fireEvent.click(
      within(panel).getByRole('button', { name: '启用 Example Agent' }),
    );
    expect(await screen.findByText('已启用本地 CLI 助手。')).toBeVisible();
    expect(api.selectAgent).toHaveBeenCalledExactlyOnceWith({
      agentId: exampleAgent.id,
    });
  });

  it('filters the catalog by state and description and refreshes from either control', async () => {
    const installed = {
      ...managedAgent,
      id: 'zulu',
      name: 'Zulu Agent',
      description: 'Another installed assistant',
      iconUrl: undefined,
      installStatus: 'installed' as const,
    };
    const unavailable = {
      ...exampleAgent,
      id: 'missing-uv',
      name: 'Missing Runtime',
      installStatus: 'not-installed' as const,
      distributionKind: 'uvx' as const,
      installHint: '缺少 uvx，请安装 uv。',
    };
    const { api } = setup(
      aiConfigStatus({
        agents: [managedAgent, exampleAgent, installed, unavailable],
        activeAgentId: installed.id,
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
    expect(rows[2]).toHaveTextContent('Managed Fixture');
    expect(
      panel.getByText('暂不可用 · 1 个助手').closest('details'),
    ).not.toHaveAttribute('open');
    expect(panel.getByText(/已同步 · 4 个助手/)).toBeVisible();
    const search = panel.getByRole('searchbox', { name: '搜索助手' });
    fireEvent.change(search, { target: { value: 'model review' } });
    expect(panel.getAllByRole('listitem')).toHaveLength(1);
    expect(panel.getByText('Managed Fixture')).toBeVisible();
    const icon = panel.getByAltText('');
    expect(icon).toHaveAttribute('referrerpolicy', 'no-referrer');
    fireEvent.error(icon);
    expect(panel.queryByAltText('')).toBeNull();
    fireEvent.change(search, { target: { value: 'missing-uv' } });
    expect(panel.getByText('缺少 uvx，请安装 uv。')).toBeVisible();
    expect(panel.queryByRole('button', { name: '安装' })).toBeNull();
    fireEvent.change(search, { target: { value: '' } });
    fireEvent.click(panel.getByRole('radio', { name: '可安装' }));
    expect(panel.getAllByRole('listitem')).toHaveLength(1);
    expect(panel.getByRole('button', { name: '安装' })).toBeEnabled();
    const refresh = panel.getByRole('button', { name: '刷新列表' });
    fireEvent.click(refresh);
    await waitFor(() => expect(refresh).toBeEnabled());
    expect(api.refreshRegistry).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: '刷新配置' }));
    await waitFor(() => expect(api.refreshRegistry).toHaveBeenCalledTimes(2));
    expect(api.reload).toHaveBeenCalledOnce();
  });

  it('reports streamed install progress, delegates updates, uninstall and HTTPS repository links', async () => {
    const installed = {
      ...managedAgent,
      id: 'installed-agent',
      name: 'Installed Agent',
      installStatus: 'installed' as const,
      installedVersion: '1.0.0',
      updateAvailable: true,
      canUninstall: true,
      repository: undefined,
    };
    const configuration = aiConfigStatus({
      agents: [...status.agents, managedAgent, installed],
    });
    const { api, progress, unmount, stopProgress } = setup(configuration);
    let finish: (next: typeof configuration) => void = () => undefined;
    vi.mocked(api.installAgent).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const panel = openExternal();
    fireEvent.click(panel.getByRole('button', { name: '安装' }));
    expect(api.installAgent).toHaveBeenCalledWith(managedAgent.id);
    progress({
      agentId: managedAgent.id,
      phase: 'downloading',
      receivedBytes: 25,
      totalBytes: 100,
    });
    expect(
      panel.getByRole('progressbar', { name: /Managed Fixture/ }),
    ).toHaveValue(25);
    expect(panel.getByText('安装中 · 25%')).toBeVisible();
    progress({ agentId: managedAgent.id, phase: 'verifying' });
    expect(
      panel.getByRole('progressbar', { name: /校验 SHA-256/ }),
    ).not.toHaveAttribute('value');
    progress({ agentId: managedAgent.id, phase: 'done' });
    await act(async () => finish(configuration));
    expect(panel.queryByRole('progressbar')).toBeNull();
    expect(screen.getByText('已安装本地 CLI 助手。')).toBeVisible();
    fireEvent.click(panel.getByRole('button', { name: '更新 v2.0.0' }));
    await waitFor(() =>
      expect(api.installAgent).toHaveBeenLastCalledWith(installed.id),
    );
    const uninstall = panel.getByRole('button', { name: '卸载' });
    await waitFor(() => expect(uninstall).toBeEnabled());
    fireEvent.click(uninstall);
    expect(api.uninstallAgent).toHaveBeenCalledWith(installed.id);
    const repository = panel.getByRole('button', {
      name: '查看仓库 · Managed Fixture',
    });
    await waitFor(() => expect(repository).toBeEnabled());
    fireEvent.click(repository);
    expect(api.openAgentRepository).toHaveBeenCalledWith(managedAgent.id);
    await waitFor(() => expect(repository).toBeEnabled());
    unmount();
    expect(stopProgress).toHaveBeenCalledOnce();
  });

  it('uses the same footer to validate and apply a custom CLI command', async () => {
    const { api } = setup({
      ...status,
      activeAgentId: exampleAgent.id,
      agents: [
        ...status.agents,
        exampleAgent,
        {
          id: CUSTOM_AGENT_ID,
          name: '自定义命令',
          source: 'custom',
          kind: 'external',
          installStatus: 'not-installed',
          canInstall: false,
          canUninstall: false,
          supportsMcpPassthrough: true,
        },
      ],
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
  expect(template).toHaveAccessibleDescription(/占位符/);
  expect(update).not.toHaveBeenCalled();
  fireEvent.change(template, {
    target: { value: 'https://docs.example/rels/{rel}' },
  });
  const sunset = screen.getByRole('textbox', { name: '停止服务时间' });
  fireEvent.change(screen.getByRole('textbox', { name: '弃用时间' }), {
    target: { value: '2027-01-01T00:00:00Z' },
  });
  fireEvent.change(sunset, { target: { value: '2026-01-01T00:00:00Z' } });
  fireEvent.click(save());
  expect(sunset).toHaveAccessibleDescription(/不能早于/);
  fireEvent.change(sunset, { target: { value: '2028-01-01T00:00:00Z' } });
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
            sunset: '2028-01-01T00:00:00Z',
          }),
        }),
      }),
    }),
  );
  expect(saved).toHaveBeenCalledOnce();
  expect(screen.queryByText(/Breaking Change/)).not.toBeInTheDocument();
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
  expect(host).toHaveFocus();
  expect(host).toHaveAccessibleDescription(/不含凭据、路径/);
  expect(interval).toHaveAttribute('aria-invalid', 'true');
  expect(update).not.toHaveBeenCalled();
  fireEvent.change(host, { target: { value: 'https://example.test' } });
  expect(host).not.toHaveAttribute('aria-invalid');
  fireEvent.click(save());
  expect(interval).toHaveFocus();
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
  const pageSize = screen.getByRole('spinbutton', { name: '默认分页大小' });
  expect(pageSize).toHaveFocus();
  expect(pageSize).toHaveAccessibleDescription(
    /默认分页大小不能超过最大分页大小/,
  );
  expect(update).not.toHaveBeenCalled();
  fireEvent.change(pageSize, { target: { value: '100' } });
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
            pagination: expect.objectContaining({ defaultPageSize: 100 }),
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
  const conditional = screen.getByRole('switch', {
    name: '验证条件 GET（304）',
  });
  const ownership = screen.getByRole('combobox', { name: '实例归属校验' });
  expect(conditional).toHaveFocus();
  expect(conditional).toBeChecked();
  expect(conditional).toHaveAccessibleDescription(
    /请先在「交付与契约」启用 ETag/,
  );
  expect(ownership).toHaveAccessibleDescription(
    /请先在「交付与契约」启用身份认证/,
  );
  expect(ownership).toHaveTextContent('严格');
  expect(update).not.toHaveBeenCalled();
  fireEvent.click(conditional);
  expect(conditional).toBeDisabled();
  fireEvent.click(save());
  expect(ownership).toHaveFocus();
  await selectSetting('实例归属校验', '关闭');
  fireEvent.keyDown(ownership, { key: 'ArrowDown' });
  const strict = await screen.findByRole('option', { name: '严格' });
  expect(strict).toHaveAttribute('aria-disabled', 'true');
  fireEvent.keyDown(strict, { key: 'Escape' });
  fireEvent.click(save());
  await waitFor(() => expect(update).toHaveBeenCalledOnce());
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
