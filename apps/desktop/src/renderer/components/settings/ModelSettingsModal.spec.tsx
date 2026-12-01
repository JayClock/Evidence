import { chooseOption } from '@evidence-poc/desktop-testing/select';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AiConfigStatus } from '@evidence-poc/desktop-contracts/aiConfig';
import { installDesktopApi } from '@evidence-poc/desktop-testing/desktopApi';
import { ModelSettingsModal } from './ModelSettingsModal';

const status: AiConfigStatus = {
  agentDir: '/test/pi',
  isConfigured: true,
  activeProviderId: 'local-gateway',
  activeModelId: 'route/flash',
  activeModelName: 'Gateway Flash',
  thinkingLevel: 'low',
  availableModels: [
    {
      provider: 'local-gateway',
      id: 'route/flash',
      name: 'Gateway Flash',
      thinkingLevels: ['off', 'low', 'high'],
    },
    {
      provider: 'another-gateway',
      id: 'route/flash',
      name: 'Another Flash',
      thinkingLevels: ['off', 'xhigh'],
    },
  ],
};

const setup = (initial: AiConfigStatus | null = status) => {
  const api = installDesktopApi().aiConfig;
  api.selectModel = vi.fn(async () => status);
  api.testConnection = vi.fn(async () => ({ success: true, latencyMs: 12 }));
  const onStatus = vi.fn();
  const onClose = vi.fn();
  const view = render(
    <ModelSettingsModal
      api={api}
      status={initial}
      onStatus={onStatus}
      onClose={onClose}
    />,
  );
  return { api, onStatus, onClose, view };
};

describe('Pi model settings', () => {
  it('groups models from Pi by provider and saves the exact provider/model pair', async () => {
    const { api, onStatus, onClose } = setup();
    const dialog = screen.getByRole('dialog', {
      name: '大模型配置 (AI Model Settings)',
    });
    expect(dialog).toHaveAccessibleDescription(
      '从本地 Pi 模型目录选择并测试连接（⌘,）',
    );
    expect(screen.queryByText(/Pi 配置目录/)).toBeNull();
    const active = screen.getByRole('option', { name: /Gateway Flash/ });
    expect(active).toHaveTextContent('✓');
    expect(active).toHaveTextContent('当前使用');
    expect(
      screen.getByLabelText('思考深度 (Thinking Level)'),
    ).toHaveTextContent('低 (low)');
    const group = screen.getByRole('group', { name: 'another-gateway' });
    const option = within(group).getByRole('option', { name: /Another Flash/ });
    fireEvent.click(option);
    expect(active).not.toHaveTextContent('✓');
    expect(active).toHaveTextContent('当前使用');
    expect(option).toHaveTextContent('✓');
    expect(option).not.toHaveTextContent('当前使用');
    expect(api.selectModel).not.toHaveBeenCalled();
    chooseOption(
      screen.getByLabelText('思考深度 (Thinking Level)'),
      '很高 (xhigh)',
    );
    fireEvent.click(screen.getByRole('button', { name: '保存并应用' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(api.selectModel).toHaveBeenCalledExactlyOnceWith({
      providerId: 'another-gateway',
      modelId: 'route/flash',
      thinkingLevel: 'xhigh',
    });
    expect(onStatus).toHaveBeenCalledWith(status);
  });

  it('filters by provider, model ID and name without saving on Enter', async () => {
    const { api } = setup();
    const search = screen.getByRole('combobox', { name: '搜索可用模型' });
    expect(search).toHaveFocus();
    fireEvent.change(search, { target: { value: 'route/flash' } });
    const models = within(screen.getByRole('listbox', { name: 'Pi 可用模型' }));
    expect(models.getAllByRole('option')).toHaveLength(2);
    fireEvent.change(search, { target: { value: 'another-gateway' } });
    expect(screen.queryByRole('option', { name: /Gateway Flash/ })).toBeNull();
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(
      screen.getByRole('option', { name: /Another Flash.*待应用/ }),
    ).toBeVisible();
    expect(api.selectModel).not.toHaveBeenCalled();
    fireEvent.change(search, { target: { value: 'unknown' } });
    expect(screen.getByText('没有匹配的模型')).toBeVisible();
    fireEvent.change(search, { target: { value: 'Gateway Flash' } });
    expect(
      await screen.findByRole('option', { name: /Gateway Flash/ }),
    ).toBeVisible();
  });

  it('tests the selected model without saving a new default', async () => {
    const { api } = setup();
    fireEvent.click(screen.getByRole('button', { name: '测试连接' }));
    expect(await screen.findByText('连接成功 · 12 ms')).toBeVisible();
    expect(api.testConnection).toHaveBeenCalledExactlyOnceWith({
      providerId: 'local-gateway',
      modelId: 'route/flash',
    });
    expect(api.selectModel).not.toHaveBeenCalled();
  });

  it('discards pending model and thinking choices on cancel', () => {
    const { api, onClose, onStatus } = setup();
    fireEvent.click(screen.getByRole('option', { name: /Another Flash/ }));
    chooseOption(
      screen.getByLabelText('思考深度 (Thinking Level)'),
      '很高 (xhigh)',
    );
    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(onStatus).not.toHaveBeenCalled();
    expect(api.selectModel).not.toHaveBeenCalled();
  });

  it('keeps the recovery path available when Pi reports an error alongside models', () => {
    setup({ ...status, error: '目录读取失败' });
    const recovery = within(
      screen.getByRole('region', { name: 'Pi 配置状态' }),
    );
    expect(recovery.getByRole('alert')).toHaveTextContent('目录读取失败');
    expect(recovery.getByText(/Pi 配置目录：/)).toHaveTextContent(
      status.agentDir,
    );
    expect(
      recovery.getByRole('button', { name: '打开 Pi 配置目录' }),
    ).toBeEnabled();
    expect(screen.getByRole('button', { name: '重新读取' })).toBeEnabled();
  });

  it('opens the Pi directory and refreshes available models without changing the default', async () => {
    const { api, onStatus } = setup({
      ...status,
      availableModels: [],
      isConfigured: false,
    });
    api.openConfigDirectory = vi.fn(async () => undefined);
    api.reload = vi.fn(async () => status);
    fireEvent.click(screen.getByRole('button', { name: '打开 Pi 配置目录' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '重新读取' })).toBeEnabled(),
    );
    expect(api.openConfigDirectory).toHaveBeenCalledExactlyOnceWith();
    fireEvent.click(screen.getByRole('button', { name: '重新读取' }));
    expect(await screen.findByText('已重新读取 Pi 配置。')).toBeVisible();
    expect(onStatus).toHaveBeenCalledExactlyOnceWith(status);
    expect(api.selectModel).not.toHaveBeenCalled();
  });

  it('shows a Pi setup hint rather than an editable API-key form when no models are available', () => {
    setup({
      ...status,
      isConfigured: false,
      activeProviderId: null,
      activeModelId: null,
      activeModelName: null,
      availableModels: [],
    });
    expect(screen.getByText(/没有可用模型/)).toBeVisible();
    expect(screen.getByRole('button', { name: '测试连接' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '保存并应用' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '取消' })).toBeEnabled();
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });
});
