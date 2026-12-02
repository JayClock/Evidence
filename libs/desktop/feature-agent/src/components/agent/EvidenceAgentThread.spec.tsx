import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type {
  AgentPermissionRequest,
  AgentTurnFocus,
} from '@evidence-poc/desktop-contracts/agentIpc';
import {
  EvidenceAgentThread,
  type EvidenceAgentThreadProps,
} from './EvidenceAgentThread';

const modelPermission: AgentPermissionRequest = {
  rootPath: '/fixture',
  requestId: 'req',
  sessionId: 's',
  toolCallId: 'c',
  title: '更新模型',
  kind: 'edit',
  input: { rationale: '核对合同后\n更新名称', label: '新名称' },
  options: [{ optionId: 'once', kind: 'allow_once', name: 'Allow' }],
};

const runningConversation = (
  permissions: readonly AgentPermissionRequest[],
  resolvePermission: EvidenceAgentThreadProps['conversation']['resolvePermission'],
): EvidenceAgentThreadProps['conversation'] => ({
  messages: [
    {
      id: 'answer',
      role: 'assistant',
      content: '处理中',
      status: { type: 'running' },
    },
  ],
  running: true,
  stop: vi.fn(),
  stopError: null,
  focusByMessageId: new Map(),
  resolvePermission,
  permissions,
});

describe('EvidenceAgentThread', () => {
  it('places a patch after its own assistant message, defaulting to the latest assistant reply', () => {
    const conversation: EvidenceAgentThreadProps['conversation'] = {
      ...runningConversation([], undefined),
      running: false,
      messages: [
        { id: 'first', role: 'assistant', content: '已更新名称' },
        { id: 'latest', role: 'assistant', content: '需要补充条件' },
        { id: 'question', role: 'user', content: '需要哪些条件？' },
      ],
    };
    const thread = (pendingPatchMessageId?: string) => (
      <EvidenceAgentThread
        conversation={conversation}
        pendingPatch={<span>待复核模型修改</span>}
        pendingPatchMessageId={pendingPatchMessageId}
      />
    );
    const { rerender } = render(thread('first'));
    const patch = () => screen.getByText('待复核模型修改');
    expect(patch().closest('[data-role="assistant"]')).toHaveTextContent(
      '已更新名称',
    );

    rerender(thread());
    expect(patch().closest('[data-role="assistant"]')).toHaveTextContent(
      '需要补充条件',
    );
  });

  it('renders each turn’s original focus above the message and locates selected objects', () => {
    const canvas: AgentTurnFocus = { kind: 'canvas' };
    const health: AgentTurnFocus = {
      kind: 'entities',
      nodeIds: ['9f790b4d-f91f-59f1-afa0-5408679f49dd'],
      readOnly: true,
    };
    const onSelectFocus = vi.fn();
    render(
      <EvidenceAgentThread
        conversation={{
          messages: [
            { id: 'global', role: 'user', content: '核对付款期限' },
            { id: 'reply', role: 'assistant', content: '已核对付款期限' },
            { id: 'health', role: 'user', content: '缺少哪些前置条件？' },
          ],
          focusByMessageId: new Map<string, AgentTurnFocus>([
            ['global', canvas],
            ['health', health],
          ]),
          running: false,
          stopError: null,
          stop: vi.fn(),
        }}
        resolveFocusLabel={(focus) =>
          focus.kind === 'canvas' ? '全局画布' : '交付请求'
        }
        onSelectFocus={onSelectFocus}
      />,
    );
    expect(screen.getByText('已核对付款期限')).toBeVisible();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Refresh' })).toBeNull();
    expect(screen.queryByRole('button', { name: '全局画布' })).toBeNull();
    expect(
      screen.getByText('全局画布').closest('[data-role="user"]'),
    ).toHaveTextContent('核对付款期限');
    const chip = screen.getByRole('button', { name: '只读体检 · 交付请求' });
    expect(chip.closest('[data-role="user"]')).toHaveTextContent(
      '缺少哪些前置条件？',
    );
    const header = chip.closest('[data-slot="aui_user-message-header"]');
    expect(header?.nextElementSibling).toHaveTextContent('缺少哪些前置条件？');
    fireEvent.click(chip);
    expect(onSelectFocus).toHaveBeenCalledExactlyOnceWith(health);
  });

  it('locates only assistant messages with surviving model changes', () => {
    const onLocateMessage = vi.fn();
    render(
      <EvidenceAgentThread
        conversation={{
          ...runningConversation([], undefined),
          running: false,
          messages: [
            { id: 'change', role: 'assistant', content: '已更新交付期限' },
            { id: 'answer', role: 'assistant', content: '这是交付期限' },
          ],
        }}
        canLocateMessage={(id) => id === 'change'}
        onLocateMessage={onLocateMessage}
      />,
    );
    const locate = screen.getByRole('button', { name: '定位变更' });
    expect(locate.closest('[data-role="assistant"]')).toHaveTextContent(
      '已更新交付期限',
    );
    fireEvent.click(locate);
    expect(onLocateMessage).toHaveBeenCalledExactlyOnceWith('change');
  });

  it('shows the business summary and lets the user inspect the full parameters before approving', async () => {
    const resolvePermission = vi.fn(async () => undefined);
    render(
      <EvidenceAgentThread
        conversation={runningConversation([modelPermission], resolvePermission)}
      />,
    );
    const card = await screen.findByRole('region', {
      name: '待审批模型修改 · 更新模型',
    });
    expect(card.closest('[data-role="assistant"]')).toBeInTheDocument();
    expect(within(card).getByText('核对合同后 更新名称')).toBeVisible();
    const disclosure = within(card).getByText('查看调用参数');
    expect(disclosure.closest('details')).not.toHaveAttribute('open');
    const parameters = within(card).getByText(/"label": "新名称"/);
    expect(parameters).not.toBeVisible();
    fireEvent.click(disclosure);
    expect(parameters).toBeVisible();
    const approve = within(card).getByRole('button', { name: '允许并应用' });
    expect(approve).toHaveAttribute(
      'aria-keyshortcuts',
      'Meta+Enter Control+Enter',
    );
    await act(async () => fireEvent.click(approve));
    expect(resolvePermission).toHaveBeenCalledExactlyOnceWith(
      'req',
      'allow_once',
    );
  });

  it('routes keyboard decisions to the first request and waits while its decision is pending', async () => {
    const nextPermission = {
      ...modelPermission,
      requestId: 'next',
      title: '补充分批收货条款',
      input: { summary: '累计收货数量不得超过订单总量' },
    };
    let finish = () => undefined as void;
    const resolvePermission = vi
      .fn(async (): Promise<void> => undefined)
      .mockImplementationOnce(
        () =>
          new Promise<void>((resolve) => {
            finish = resolve;
          }),
      );
    const thread = (permissions: readonly AgentPermissionRequest[]) => (
      <EvidenceAgentThread
        conversation={runningConversation(permissions, resolvePermission)}
      />
    );
    const { rerender } = render(thread([modelPermission, nextPermission]));
    const first = within(
      await screen.findByRole('region', { name: '待审批模型修改 · 更新模型' }),
    );
    const second = within(
      screen.getByRole('region', { name: '待审批模型修改 · 补充分批收货条款' }),
    );
    expect(
      second.getByRole('button', { name: '允许并应用' }),
    ).not.toHaveAttribute('aria-keyshortcuts');

    fireEvent.keyDown(window, { key: 'Enter', metaKey: true });
    expect(first.getByRole('button', { name: '允许并应用' })).toBeDisabled();
    fireEvent.keyDown(window, { key: 'Backspace', ctrlKey: true });
    expect(resolvePermission).toHaveBeenCalledExactlyOnceWith(
      'req',
      'allow_once',
    );

    await act(async () => finish());
    rerender(thread([nextPermission]));
    expect(second.getByRole('button', { name: '拒绝' })).toHaveAttribute(
      'aria-keyshortcuts',
      'Meta+Backspace Control+Backspace',
    );
    fireEvent.keyDown(window, {
      key: 'Backspace',
      ctrlKey: true,
      repeat: true,
    });
    expect(resolvePermission).toHaveBeenCalledOnce();
    await act(async () =>
      fireEvent.keyDown(window, { key: 'Backspace', ctrlKey: true }),
    );
    expect(resolvePermission.mock.calls).toEqual([
      ['req', 'allow_once'],
      ['next', 'reject_once'],
    ]);
  });

  it('keeps the permission first in the footer and gives it keyboard priority from the in-thread patch', async () => {
    const resolvePermission = vi.fn(async () => undefined);
    render(
      <EvidenceAgentThread
        conversation={runningConversation([modelPermission], resolvePermission)}
        pendingPatch={
          <section
            aria-label="AI 修改复核"
            data-patch-review="pending"
            data-patch-placement="thread"
            tabIndex={-1}
          />
        }
      />,
    );
    const patch = screen.getByRole('region', { name: 'AI 修改复核' });
    expect(patch.previousElementSibling).toBe(
      screen.getByRole('group', { name: '待审批请求' }),
    );
    await act(async () =>
      fireEvent.keyDown(patch, { key: 'Enter', metaKey: true }),
    );
    expect(resolvePermission).toHaveBeenCalledExactlyOnceWith(
      'req',
      'allow_once',
    );
  });

  it('leaves keyboard decisions alone during typing, composition, dialog and bottom-bar review interactions', async () => {
    const resolvePermission = vi.fn(async () => undefined);
    const layout = (dialogOpen: boolean) => (
      <>
        <input aria-label="草稿" />
        <dialog open={dialogOpen}>AI 配置</dialog>
        <button type="button" data-patch-review="pending">
          保留
        </button>
        <EvidenceAgentThread
          conversation={runningConversation(
            [modelPermission],
            resolvePermission,
          )}
        />
      </>
    );
    const { rerender } = render(layout(true));
    await screen.findByRole('button', { name: '允许并应用' });
    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });
    expect(resolvePermission).not.toHaveBeenCalled();

    rerender(layout(false));
    fireEvent.keyDown(screen.getByRole('textbox', { name: '草稿' }), {
      key: 'Backspace',
      metaKey: true,
    });
    fireEvent.keyDown(screen.getByRole('button', { name: '保留' }), {
      key: 'Enter',
      ctrlKey: true,
    });
    fireEvent.keyDown(window, {
      key: 'Enter',
      ctrlKey: true,
      isComposing: true,
    });
    fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true, keyCode: 229 });
    expect(resolvePermission).not.toHaveBeenCalled();

    await act(async () =>
      fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true }),
    );
    expect(resolvePermission).toHaveBeenCalledExactlyOnceWith(
      'req',
      'allow_once',
    );
  });

  it('identifies other assistant actions and never allows a reject-only request', async () => {
    const resolvePermission = vi.fn(async () => undefined);
    const permission = {
      ...modelPermission,
      modelChange: false,
      title: '运行检查',
      input: 'check',
      options: [{ optionId: 'reject', kind: 'reject_once', name: 'Deny' }],
    };
    render(
      <EvidenceAgentThread
        conversation={runningConversation([permission], resolvePermission)}
      />,
    );
    const card = await screen.findByRole('region', {
      name: '待审批助手操作 · 运行检查',
    });
    expect(within(card).queryByRole('button', { name: '允许运行' })).toBeNull();
    fireEvent.keyDown(window, { key: 'Enter', metaKey: true });
    expect(resolvePermission).not.toHaveBeenCalled();
    await act(async () =>
      fireEvent.click(within(card).getByRole('button', { name: '拒绝' })),
    );
    expect(resolvePermission).toHaveBeenCalledExactlyOnceWith(
      'req',
      'reject_once',
    );
  });

  it('offers AI configuration and surfaces a stop error without mounting a composer', () => {
    const onConfigureAi = vi.fn();
    render(
      <EvidenceAgentThread
        conversation={{
          messages: [],
          focusByMessageId: new Map(),
          running: false,
          stopError: '暂时无法停止请求',
          stop: vi.fn(),
        }}
        aiConfigured={false}
        onConfigureAi={onConfigureAi}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('暂时无法停止请求');
    fireEvent.click(screen.getByRole('button', { name: '配置内置 API Key' }));
    expect(onConfigureAi).toHaveBeenCalledOnce();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
