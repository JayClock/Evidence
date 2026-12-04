import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AgentTurnFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import { ExternalThreadProvider } from '@evidence-poc/desktop-ui-chat';
import {
  EvidenceAgentThread as AgentThread,
  type EvidenceAgentThreadProps,
} from './EvidenceAgentThread';

function EvidenceAgentThread(props: EvidenceAgentThreadProps) {
  return (
    <ExternalThreadProvider
      adapter={{
        messages: props.conversation.messages,
        convertMessage: (message) => message,
        onNew: vi.fn(),
      }}
    >
      <AgentThread {...props} />
    </ExternalThreadProvider>
  );
}

const idleConversation: EvidenceAgentThreadProps['conversation'] = {
  messages: [],
  stopError: null,
  focusByMessageId: new Map(),
};

describe('EvidenceAgentThread', () => {
  it('shows severity-ordered sensor findings and names the changed objects and relationships', async () => {
    const parts = [
      {
        toolName: 'run_sensors',
        result: JSON.stringify({
          issues: [
            { severity: 'warn', message: '需要确认交付日期' },
            { severity: 'block', message: '缺少约定的付款方' },
            { severity: 'info', message: '关键字段齐全' },
          ],
        }),
      },
      {
        toolName: 'apply_model_patch',
        result: {
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                changes: [
                  {
                    id: 'order',
                    kind: 'entity',
                    label: '采购单',
                    change: 'modified',
                  },
                  {
                    id: 'proof',
                    kind: 'relationship',
                    label: '确认收货',
                    change: 'removed',
                  },
                ],
              }),
            },
          ],
        },
      },
      {
        toolName: 'create_entities',
        result: { createdEntities: [{ id: 'invoice', key: 'invoice' }] },
      },
    ];
    render(
      <EvidenceAgentThread
        conversation={{
          ...idleConversation,
          messages: [
            {
              id: 'reply',
              role: 'assistant',
              content: parts.map((part) => ({
                ...part,
                args: {},
                type: 'tool-call',
                toolCallId: part.toolName,
              })),
            },
          ],
        }}
      />,
    );
    fireEvent.click(await screen.findByText('传感器体检 · 2 项问题'));
    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual(['缺少约定的付款方', '需要确认交付日期', '关键字段齐全']);
    fireEvent.click(screen.getByText('应用模型补丁 · 已完成'));
    expect(screen.getByText('修改对象 · 采购单')).toBeVisible();
    expect(screen.getByText('删除关系 · 确认收货')).toBeVisible();
    fireEvent.click(screen.getByText('创建业务对象 · 已完成'));
    expect(screen.getByText('新增对象 · invoice')).toBeVisible();
    expect(screen.queryByText(/"severity"/)).toBeNull();
  });

  it('places a patch after its own assistant message, defaulting to the latest assistant reply', () => {
    const conversation: EvidenceAgentThreadProps['conversation'] = {
      ...idleConversation,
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
          stopError: null,
        }}
        resolveFocusLabel={(focus) =>
          focus.kind === 'canvas' ? '全局画布' : '交付请求'
        }
        onSelectFocus={onSelectFocus}
      />,
    );
    expect(screen.getByText('已核对付款期限')).toBeVisible();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: '编辑' })).toBeNull();
    expect(screen.queryByRole('button', { name: '重新生成' })).toBeNull();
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
          ...idleConversation,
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

  it('offers AI configuration and surfaces a stop error without mounting a composer', () => {
    const onConfigureAi = vi.fn();
    render(
      <EvidenceAgentThread
        conversation={{
          messages: [],
          focusByMessageId: new Map(),
          stopError: '暂时无法停止请求',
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
