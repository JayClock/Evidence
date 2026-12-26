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
import type { WorkspaceSettingsSnapshot } from '@evidence/desktop-contracts/settings';
import type {
  AiConfigStatus,
  ProviderCredentialStatus,
  SubscriptionLoginProgress,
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
const setup = (configuration = status) => {
  const api = installDesktopApi().aiConfig;
  const onClose = vi.fn();
  const onStatus = vi.fn();
  api.reload = vi.fn(async () => configuration);
  api.selectModel = vi.fn(async () => configuration);
  api.saveProviderKey = vi.fn(async () => configuration);
  api.saveCustomEndpoint = vi.fn(async () => configuration);
  api.testConnection = vi.fn(async () => ({ success: true, latencyMs: 142 }));
  const modal = (configuration: AiConfigStatus) => (
    <SettingsModal
      settings={window.evidenceAPI.settings}
      shortcut="Ctrl+,"
      api={api}
      status={configuration}
      onStatus={onStatus}
      onClose={onClose}
    />
  );
  const view = render(modal(configuration));
  return {
    api,
    onStatus,
    onClose,
    updateStatus: (next: AiConfigStatus) => view.rerender(modal(next)),
    unmount: view.unmount,
  };
};

const subscriptionStatus = (
  state: NonNullable<ProviderCredentialStatus['subscription']>['state'],
  selected: boolean,
): AiConfigStatus => ({
  ...status,
  providerCredentials: [
    {
      ...status.providerCredentials[0],
      hasStoredKey: !selected,
      maskedKey: selected ? undefined : status.providerCredentials[0].maskedKey,
      hasEnvKey: true,
      envVarName: 'OPENAI_API_KEY',
      subscription: { state, selected, label: 'ChatGPT' },
    },
  ],
});

const selectAuthentication = (name: string) =>
  fireEvent.click(
    within(screen.getByRole('group', { name: '认证方式' })).getByRole('radio', {
      name,
    }),
  );
const testConnection = () => screen.getByRole('button', { name: '测试连接' });

const setupSubscription = (configuration: AiConfigStatus) => {
  const fixture = setup(configuration);
  fixture.onStatus.mockImplementation(fixture.updateStatus);
  const progress = new Set<(event: SubscriptionLoginProgress) => void>();
  fixture.api.onSubscriptionLogin = (listener) => {
    progress.add(listener);
    return () => progress.delete(listener);
  };
  return { ...fixture, progress };
};

function emitProgress(
  listeners: Set<(event: SubscriptionLoginProgress) => void>,
  event: Omit<SubscriptionLoginProgress, 'providerId'>,
) {
  act(() => {
    for (const listener of listeners)
      listener({ providerId: 'openai', ...event });
  });
}

describe('subscription authentication', () => {
  it('completes manual authorization, refreshes the catalog and applies a model without sending a draft key', async () => {
    const { api, progress } = setupSubscription(
      subscriptionStatus('signed-out', false),
    );
    const login = Promise.withResolvers<AiConfigStatus>();
    const connected = {
      ...subscriptionStatus('connected', true),
      activeModelId: null,
      availableModels: [
        {
          provider: 'openai',
          id: 'subscription-fixture',
          name: 'Subscription Model',
          thinkingLevels: ['off' as const],
        },
      ],
    };
    api.loginSubscription = vi.fn(() => login.promise);
    api.submitSubscriptionCode = vi.fn(async () => undefined);
    const application = Promise.withResolvers<AiConfigStatus>();
    vi.mocked(api.selectModel).mockReturnValue(application.promise);

    await act(async () => {
      fireEvent.change(screen.getByLabelText(/^API Key ·/), {
        target: { value: 'unsaved-fixture-key' },
      });
    });
    await act(async () => selectAuthentication('订阅登录'));
    expect(
      screen.queryByLabelText(/^API Key/, { selector: 'input[type=password]' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText('搜索模型')).not.toBeInTheDocument();
    expect(testConnection()).toBeDisabled();
    expect(save()).toBeDisabled();
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: '使用 ChatGPT 登录' }),
      );
    });
    expect(api.loginSubscription).toHaveBeenCalledExactlyOnceWith('openai');
    expect(screen.getByRole('button', { name: '取消登录' })).toBeEnabled();
    await act(async () => emitProgress(progress, { type: 'manual_code' }));
    const input = screen.getByLabelText('粘贴完整回调地址');
    const callback =
      'http://localhost:1455/auth/callback?code=fixture&state=fixture';
    expect(input).toHaveAttribute('type', 'password');
    await act(async () => {
      fireEvent.change(input, { target: { value: callback } });
      fireEvent.click(screen.getByRole('button', { name: '提交' }));
    });
    expect(api.submitSubscriptionCode).toHaveBeenCalledExactlyOnceWith(
      callback,
    );
    expect(input).toHaveValue('');
    expect(api.selectModel).not.toHaveBeenCalled();

    await act(async () => login.resolve(connected));
    expect(progress.size).toBe(0);
    expect(input).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '订阅登录' })).toBeChecked();
    await act(async () => {
      fireEvent.click(
        screen.getByRole('option', { name: 'Subscription Model' }),
      );
    });
    await act(async () => {
      fireEvent.click(testConnection());
    });
    expect(api.testConnection).toHaveBeenCalledExactlyOnceWith({
      providerId: 'openai',
      modelId: 'subscription-fixture',
      apiKey: undefined,
      endpoint: undefined,
    });
    fireEvent.click(save());
    await waitFor(() => {
      expect(api.selectModel).toHaveBeenCalledExactlyOnceWith({
        providerId: 'openai',
        modelId: 'subscription-fixture',
        thinkingLevel: undefined,
      });
    });
    await act(async () => {
      application.resolve({
        ...connected,
        activeModelId: 'subscription-fixture',
      });
    });
    expect(
      screen.getByRole('option', { name: /Subscription Model/ }),
    ).toHaveAttribute('aria-current', 'true');
    expect(api.saveProviderKey).not.toHaveBeenCalled();
  });

  it('clears device authorization on cancellation, ignores late events, and stays closable during authorization', async () => {
    const { api, progress, onClose, onStatus, unmount } = setupSubscription(
      subscriptionStatus('signed-out', true),
    );
    const first = Promise.withResolvers<AiConfigStatus>();
    const second = Promise.withResolvers<AiConfigStatus>();
    api.loginSubscription = vi
      .fn()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    const closeFirst = Promise.withResolvers<void>();
    api.cancelSubscriptionLogin = vi
      .fn()
      .mockReturnValueOnce(closeFirst.promise)
      .mockResolvedValue(undefined);
    fireEvent.click(screen.getByRole('button', { name: '使用 ChatGPT 登录' }));
    const [previousListener] = progress;
    const verificationUri = 'https://auth.openai.com/device';
    emitProgress(progress, {
      type: 'device_code',
      verificationUri,
      userCode: 'ABCD-EFGH',
    });
    expect(screen.getByText(verificationUri)).toBeVisible();
    expect(screen.getByText('ABCD-EFGH')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '取消登录' }));
    expect(screen.queryByText('ABCD-EFGH')).not.toBeInTheDocument();
    expect(progress.size).toBe(0);
    expect(
      screen.getByRole('button', { name: '使用 ChatGPT 登录' }),
    ).toBeDisabled();
    await act(async () => {
      first.reject(new Error('已取消订阅登录。'));
      closeFirst.resolve();
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '使用 ChatGPT 登录' }));
    act(() =>
      previousListener?.({ type: 'manual_code', providerId: 'openai' }),
    );
    expect(screen.queryByLabelText('粘贴完整回调地址')).not.toBeInTheDocument();
    emitProgress(progress, { type: 'manual_code' });
    fireEvent.change(screen.getByLabelText('粘贴完整回调地址'), {
      target: { value: 'unsubmitted-code' },
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '取消' }));
    });
    expect(onClose).toHaveBeenCalledOnce();
    expect(
      screen.queryByDisplayValue('unsubmitted-code'),
    ).not.toBeInTheDocument();
    expect(progress.size).toBe(0);
    unmount();
    await act(() => second.resolve(subscriptionStatus('connected', true)));
    expect(api.cancelSubscriptionLogin).toHaveBeenCalledTimes(2);
    expect(onStatus).not.toHaveBeenCalled();
  });

  it('does not fall back to the environment after logout until the user confirms the switch', async () => {
    const { api } = setupSubscription(subscriptionStatus('connected', true));
    api.logoutSubscription = vi.fn(async () =>
      subscriptionStatus('signed-out', true),
    );
    vi.mocked(api.saveProviderKey).mockResolvedValue(
      subscriptionStatus('signed-out', false),
    );
    fireEvent.click(screen.getByRole('button', { name: '退出登录' }));
    await screen.findByRole('button', { name: '使用 ChatGPT 登录' });
    expect(api.logoutSubscription).toHaveBeenCalledExactlyOnceWith('openai');
    expect(testConnection()).toBeDisabled();
    expect(save()).toBeDisabled();
    selectAuthentication('API Key');
    expect(testConnection()).toBeDisabled();
    expect(save()).toBeDisabled();
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    const switchToEnv = screen.getByRole('button', { name: '使用环境变量' });
    fireEvent.click(switchToEnv);
    const dialogName = '使用环境变量并切换计费？';
    fireEvent.click(
      within(screen.getByRole('dialog', { name: dialogName })).getByRole(
        'button',
        { name: '取消' },
      ),
    );
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    fireEvent.click(switchToEnv);
    fireEvent.click(
      within(screen.getByRole('dialog', { name: dialogName })).getByRole(
        'button',
        { name: '确认切换' },
      ),
    );
    await waitFor(() => expect(testConnection()).toBeEnabled());
    expect(api.saveProviderKey).toHaveBeenCalledExactlyOnceWith({
      providerId: 'openai',
      apiKey: null,
    });
  });

  it('blocks model actions when a probe expires authorization and requires an explicit switch to a key', async () => {
    const { api, updateStatus } = setupSubscription(
      subscriptionStatus('connected', true),
    );
    const privateError = 'oauth provider error: secret-fixture';
    vi.mocked(api.testConnection).mockImplementationOnce(async () => {
      updateStatus(subscriptionStatus('expired', true));
      return { success: false, error: privateError };
    });
    api.loginSubscription = vi.fn(async () => {
      throw new Error(privateError);
    });
    fireEvent.click(testConnection());
    expect(await screen.findByRole('alert')).not.toHaveTextContent(
      privateError,
    );
    expect(screen.queryByLabelText('搜索模型')).not.toBeInTheDocument();
    expect(save()).toBeDisabled();
    expect(testConnection()).toBeDisabled();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '重新登录' }));
    });
    expect(api.loginSubscription).toHaveBeenCalledExactlyOnceWith('openai');
    expect(screen.getByRole('alert')).not.toHaveTextContent(privateError);
    expect(screen.getByRole('button', { name: '重新登录' })).toBeEnabled();
    selectAuthentication('API Key');
    fireEvent.change(
      screen.getByLabelText('API Key', { selector: 'input[type=password]' }),
      { target: { value: 'explicit-fixture-api-key' } },
    );
    expect(save()).toBeDisabled();
    expect(testConnection()).toBeDisabled();
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '切换并保存 API Key' }));
    await waitFor(() =>
      expect(api.saveProviderKey).toHaveBeenCalledExactlyOnceWith({
        providerId: 'openai',
        apiKey: 'explicit-fixture-api-key',
      }),
    );
  });
});

describe('managed AI settings', () => {
  it('shows effective settings and a single footer, and cancels without applying', () => {
    const { api, onClose } = setup();
    const dialog = screen.getByRole('dialog', { name: '设置' });
    expect(dialog).toHaveAccessibleDescription(/为内置 Pi 配置 API 密钥/);
    expect(dialog).toHaveTextContent('当前生效：OpenAI · OpenAI Fixture');
    expect(within(dialog).getByText('Pi · 已就绪')).toBeVisible();
    expect(
      within(dialog).getByRole('form', { name: 'AI 模型服务' }),
    ).toBeVisible();
    const tabs = within(dialog).getByRole('tablist');
    expect(tabs).toHaveAttribute('aria-orientation', 'vertical');
    expect(
      within(tabs).getByRole('tab', { name: 'AI 模型服务' }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      within(tabs).getByRole('tab', { name: '工作台与通用' }),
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
    selectTab('工作台与通用');
    await screen.findByRole('radio', { name: '工程视角' });
    selectTab('AI 模型服务');
    expect(key).toHaveValue(draftKey);
    expect(api.saveProviderKey).not.toHaveBeenCalled();
    fireEvent.click(save());
    expect(await screen.findByText('模型暂时不可用。')).toBeVisible();
    expect(key).toHaveAttribute('type', 'password');
    expect(key).toHaveValue(draftKey);
    expect(screen.getByRole('radio', { name: '低' })).toBeChecked();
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
    selectTab('工作台与通用');
    await screen.findByRole('radio', { name: '工程视角' });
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

it('opens the two local tabs without a workspace and saves machine preferences independently', async () => {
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
  expect(screen.getAllByRole('tab')).toHaveLength(2);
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
  expect(screen.getAllByRole('tab')).toHaveLength(4);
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
