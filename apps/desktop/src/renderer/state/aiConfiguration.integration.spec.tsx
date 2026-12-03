import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  aiConfigStatus,
  installDesktopApi,
  projectSummary,
} from '@evidence-poc/desktop-testing/desktopApi';
import {
  createDesktopStoryFixture,
  storySnapshot,
} from '@evidence-poc/desktop-testing/story';
import { resolveStoryTraces } from '@evidence-poc/evidence-model-core';
import type { AiConfigStatus } from '@evidence-poc/desktop-contracts/aiConfig';
import { AiConfigurationProvider } from './AiConfiguration';
import { startCanvasSimulation } from '../../../tests/editorScreenFixture';
import { EditorScreen } from '../screens/EditorScreen';

const setup = async () => {
  const document = createDesktopStoryFixture();
  document.stories[0]!.steps[0]!.narration = '双方签署采购协议。';
  const api = installDesktopApi({
    openResult: {
      success: true,
      project: projectSummary(),
      document,
      issues: [],
    },
  });
  const status = aiConfigStatus({
    isConfigured: false,
    builtinConfigured: false,
    activeProviderId: null,
    activeModelId: null,
    activeModelName: null,
    thinkingLevel: 'off',
    availableModels: [],
  });
  let publishStatus: (next: AiConfigStatus) => void = () => undefined;
  api.aiConfig.getStatus = async () => status;
  api.aiConfig.onChanged = (listener) => {
    publishStatus = listener;
    return () => undefined;
  };
  render(
    <AiConfigurationProvider>
      <EditorScreen rootPath="/models/procurement" />
    </AiConfigurationProvider>,
  );
  await screen.findByRole('button', { name: '配置大模型' });
  return { api, publishStatus };
};

describe('AI model onboarding integration', () => {
  it('enables canvas storming when a configured model becomes available', async () => {
    const { api, publishStatus } = await setup();
    fireEvent.keyDown(window, { key: 'k', metaKey: true, shiftKey: true });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('业务场景'), {
      target: { value: '澄清付款条件' },
    });
    fireEvent.submit(screen.getByRole('form', { name: '画布意图' }));
    expect(screen.getByLabelText('业务场景')).toHaveValue('澄清付款条件');
    fireEvent.click(screen.getByRole('button', { name: '配置内置 API Key' }));
    expect(await screen.findByText(/没有可用模型/)).toBeVisible();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    act(() =>
      publishStatus(
        aiConfigStatus({
          isConfigured: true,
          activeProviderId: 'magpie',
          activeModelId: 'routing/flash',
          activeModelName: 'Flash Gateway',
          thinkingLevel: 'off',
          availableModels: [],
        }),
      ),
    );
    await waitFor(() =>
      expect(screen.getByLabelText('业务场景')).not.toHaveAttribute('readonly'),
    );
    expect(
      screen.getByRole('button', { name: '配置大模型' }),
    ).toHaveTextContent('Flash Gateway');
    expect(screen.getByLabelText('业务场景')).toHaveValue('澄清付款条件');
    fireEvent.submit(screen.getByRole('form', { name: '画布意图' }));
    await waitFor(() => expect(api.calls.prompt).toHaveLength(1));
    expect(api.calls.open).toHaveLength(1);
    expect(api.calls.persistence).toEqual([]);
  });
  it('plays recorded narration and baseline prose with no AI configured', async () => {
    const { api } = await setup();
    api.story.load = vi.fn(async ({ document, preferredFlowId }) =>
      storySnapshot(resolveStoryTraces(document!), preferredFlowId),
    );
    await startCanvasSimulation();
    await screen.findByText('第 1 / 3 步');
    expect(screen.getByRole('article', { name: '本幕叙事' })).toHaveTextContent(
      '双方签署采购协议。',
    );
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(screen.getByRole('article', { name: '本幕叙事' })).toHaveTextContent(
      '交付请求',
    );
    expect(api.story.load).toHaveBeenCalledOnce();
    expect(api.calls.prompt).toEqual([]);
  });
  it('exposes model settings through the command palette', async () => {
    await setup();
    fireEvent.click(screen.getByRole('button', { name: '打开快速命令' }));
    fireEvent.change(screen.getByRole('combobox'), {
      target: { value: 'AI Settings' },
    });
    fireEvent.click(await screen.findByRole('option', { name: /配置大模型/ }));
    expect(screen.getByRole('dialog')).toHaveTextContent('当前生效：尚未配置');
  });
});
