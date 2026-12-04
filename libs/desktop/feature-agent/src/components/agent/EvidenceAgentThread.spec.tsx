import { fireEvent, render, screen, within } from '@testing-library/react';
import { assert, describe, expect, it, vi } from 'vitest';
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
    const group = await screen.findByRole('button', {
      name: '3 次工具调用',
      expanded: true,
    });
    const panelId = group.getAttribute('aria-controls');
    assert(panelId);
    const panel = document.getElementById(panelId);
    assert(panel);
    const tools = within(panel);
    fireEvent.click(
      tools.getByRole('button', { name: /传感器体检 · 1 项阻塞/ }),
    );
    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual([
      '阻塞缺少约定的付款方',
      '警告需要确认交付日期',
      '提示关键字段齐全',
    ]);
    fireEvent.click(
      tools.getByRole('button', { name: /应用模型补丁 · 修改 1 · 删除 1/ }),
    );
    expect(screen.getByText('修改对象 · 采购单')).toBeVisible();
    expect(screen.getByText('删除关系 · 确认收货')).toBeVisible();
    fireEvent.click(
      tools.getByRole('button', { name: /创建业务对象 · 新增 1/ }),
    );
    expect(screen.getByText('新增对象 · invoice')).toBeVisible();
    fireEvent.click(group);
    expect(group).toHaveAttribute('aria-expanded', 'false');
  });

  it.each([
    { issues: [], label: '通过', status: 'ok', expanded: false },
    {
      issues: [{ severity: 'info', message: '需确认' }],
      label: '0 错误 · 1 提醒',
      status: 'warn',
      expanded: true,
    },
  ])(
    'opens sensor reports based on their findings ($status)',
    async ({ issues, label, status, expanded }) => {
      render(
        <EvidenceAgentThread
          conversation={{
            ...idleConversation,
            messages: [
              {
                id: 'reply',
                role: 'assistant',
                content: [
                  {
                    type: 'tool-call',
                    toolCallId: 'check',
                    toolName: 'run_sensors',
                    args: {},
                    result: { issues },
                  },
                ],
              },
            ],
          }}
        />,
      );
      const group = await screen.findByRole('button', {
        name: '1 次工具调用',
        expanded,
      });
      if (!expanded) fireEvent.click(group);
      expect(
        screen.getByText(`传感器体检 · ${label}`).closest('[data-status]'),
      ).toHaveAttribute('data-status', status);
    },
  );

  it('keeps a running tool visible and lets the user collapse its failure', async () => {
    const tool = {
      type: 'tool-call',
      toolName: 'apply_model_patch',
      toolCallId: 'patch',
      args: { rationale: '补全收货' },
    } as const;
    const { rerender } = render(
      <EvidenceAgentThread
        conversation={{
          ...idleConversation,
          messages: [
            {
              id: 'reply',
              role: 'assistant',
              status: { type: 'running' },
              content: [tool],
            },
          ],
        }}
      />,
    );
    const group = await screen.findByRole('button', {
      name: '1 次工具调用',
      expanded: true,
    });
    expect(screen.getByText('应用模型补丁 · 运行中…')).toBeVisible();
    fireEvent.click(group);
    rerender(
      <EvidenceAgentThread
        conversation={{
          ...idleConversation,
          messages: [
            {
              id: 'reply',
              role: 'assistant',
              content: [
                { ...tool, result: { success: false, error: '无效的引用' } },
              ],
            },
          ],
        }}
      />,
    );
    fireEvent.click(
      await screen.findByRole('button', { name: /应用模型补丁 · 失败/ }),
    );
    expect(screen.getByText('无效的引用')).toBeVisible();
    expect(screen.getByText('补全收货')).toBeVisible();
    fireEvent.click(group);
    expect(group).toHaveAttribute('aria-expanded', 'false');
  });

  it('preserves completed results and marks unfinished calls as cancelled after a stopped turn', async () => {
    render(
      <EvidenceAgentThread
        conversation={{
          ...idleConversation,
          messages: [
            {
              id: 'reply',
              role: 'assistant',
              status: { type: 'incomplete', reason: 'cancelled' },
              content: [
                {
                  type: 'tool-call',
                  toolCallId: 'first',
                  toolName: 'run_sensors',
                  args: {},
                  result: { issues: [] },
                },
                {
                  type: 'tool-call',
                  toolCallId: 'second',
                  toolName: 'apply_model_patch',
                  args: {},
                },
              ],
            },
          ],
        }}
      />,
    );
    expect(
      await screen.findByRole('button', {
        name: '2 次工具调用',
        expanded: true,
      }),
    ).toBeVisible();
    expect(
      screen.getByText('传感器体检 · 通过').closest('[data-status]'),
    ).toHaveAttribute('data-status', 'ok');
    expect(
      screen.getByText('应用模型补丁 · 已取消').closest('[data-status]'),
    ).toHaveAttribute('data-status', 'cancelled');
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

  it('welcomes an empty configured conversation', () => {
    render(<EvidenceAgentThread conversation={idleConversation} />);
    expect(
      screen.getByRole('heading', { name: '画布 AI 对话已就绪' }),
    ).toBeVisible();
    expect(screen.getByText(/点击下方推荐意图/)).toBeVisible();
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
    expect(screen.queryByText('画布 AI 对话已就绪')).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent('暂时无法停止请求');
    fireEvent.click(screen.getByRole('button', { name: '配置内置 API Key' }));
    expect(onConfigureAi).toHaveBeenCalledOnce();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
