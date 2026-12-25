import { fireEvent, render, screen, within } from '@testing-library/react';
import { assert, describe, expect, it, vi } from 'vitest';
import type { AgentTurnFocus } from '@evidence/desktop-contracts/agentIpc';
import {
  ExternalThreadProvider,
  type ThreadMessageLike,
} from '@evidence/desktop-ui-chat';
import { AgentTurnMessages } from '../../state/agentTurnMessages';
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

function toolConversation(
  content: ThreadMessageLike['content'],
): EvidenceAgentThreadProps['conversation'] {
  return {
    ...idleConversation,
    messages: [{ id: 'reply', role: 'assistant', content }],
  };
}

describe('EvidenceAgentThread', () => {
  it('shows severity-ordered sensor findings and names the changed objects and relationships', async () => {
    const parts = [
      {
        toolName: 'run_sensors',
        result: JSON.stringify({
          documentRevision: 7,
          issues: [
            { severity: 'warn', message: '需要确认交付日期' },
            { severity: 'block', message: '缺少约定的付款方' },
            { severity: 'info', message: '关键字段齐全' },
          ],
        }),
      },
      {
        toolName: 'upsert_entities',
        args: { label: '采购单' },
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
        toolName: 'upsert_entities',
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
                args: {},
                ...part,
                type: 'tool-call',
                toolCallId: part.toolName,
              })),
            },
          ],
        }}
      />,
    );
    const group = await screen.findByRole('button', {
      name: '完成 2 项建模调整，完成业务检查 · 1 项需关注',
      expanded: true,
    });
    const panelId = group.getAttribute('aria-controls');
    assert(panelId);
    const panel = document.getElementById(panelId);
    assert(panel);
    const tools = within(panel);
    fireEvent.click(
      tools.getByRole('button', { name: '业务一致性检查 · 1 项阻塞' }),
    );
    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent),
    ).toEqual([
      '阻塞缺少约定的付款方',
      '警告需要确认交付日期',
      '提示关键字段齐全',
    ]);
    fireEvent.click(
      tools.getByRole('button', {
        name: '保存业务对象「采购单」 · 修改 1 · 删除 1',
      }),
    );
    expect(screen.getByText('修改概念 · 采购单')).toBeVisible();
    expect(screen.getByText('删除关系 · 确认收货')).toBeVisible();
    fireEvent.click(
      tools.getByRole('button', { name: '保存业务对象 · 新增 1' }),
    );
    expect(screen.getByText('新增概念 · invoice')).toBeVisible();
    expect(panel).not.toHaveTextContent(/run_sensors|upsert_entities/);
    fireEvent.click(group);
    expect(group).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows preflight as a check, not a saved change', async () => {
    render(
      <EvidenceAgentThread
        conversation={toolConversation([
          {
            type: 'tool-call',
            toolCallId: 'preflight',
            toolName: 'preflight_model_operator',
            args: {},
            result: { status: 'valid', revision: 4, authorized: false },
          },
        ])}
      />,
    );
    expect(
      await screen.findByRole('button', {
        name: '预检批量模型变更 · 预检完成，未保存',
      }),
    ).toBeVisible();
  });
  it.each([
    { issues: [], label: '未发现阻塞', status: 'ok', expanded: false },
    {
      issues: [{ severity: 'info', message: '需确认' }],
      label: '1 项提醒',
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
                    result: { documentRevision: 7, issues },
                  },
                ],
              },
            ],
          }}
        />,
      );
      const group = await screen.findByRole('button', {
        name: `业务一致性检查 · ${label}`,
        expanded,
      });
      if (!expanded) fireEvent.click(group);
      expect(document.querySelector('[data-status]')).toHaveAttribute(
        'data-status',
        status,
      );
    },
  );

  it.each([
    [{ unavailable: true, blockCount: 0, issues: [] }, '结果不可用'],
    [{ unavailableSensors: ['check_fm'], issues: [] }, '结果不可用'],
    [{ passed: false, issues: [] }, '结果不可用'],
    [{ issues: [] }, '结果不可用'],
    [{ documentRevision: 7, issues: [{}] }, '结果不可用'],
    [
      { blockCount: 18, issues: [{ severity: 'block', message: '缺少凭证' }] },
      '18 项阻塞',
    ],
    [
      {
        documentRevision: 7,
        blockCount: 2,
        issues: [
          {
            severity: 'block',
            code: 'SENSOR_UNAVAILABLE',
            message: 'runner stack',
          },
          { severity: 'block', message: '缺少验收凭证' },
        ],
      },
      '1 项阻塞',
    ],
  ] as const)(
    'does not equate a partial sensor result with passing checks: %s',
    async (result, label) => {
      render(
        <EvidenceAgentThread
          conversation={toolConversation([
            {
              type: 'tool-call',
              toolCallId: 'check',
              toolName: 'run_sensors',
              args: {},
              result,
            },
          ])}
        />,
      );
      expect(
        await screen.findByRole('button', {
          name: '业务一致性检查 · ' + label,
          expanded: true,
        }),
      ).toBeVisible();
    },
  );
  it('reports receipt checks by verified revision and folds raw diagnostics into engineering details', async () => {
    const receipt = {
      receiptId: 'save',
      submittedRevision: 7,
      check: { stage: 'recheck', checkedRevision: 7 },
      checkStatus: 'blocked',
      sensorBlockers: {
        blockCount: 1,
        issues: [{ message: '缺少验收凭证。' }],
      },
      agentConclusion: 'raw runner trace at /private/diagnostic.log',
    };
    const conversation = toolConversation([
      {
        type: 'tool-call',
        toolCallId: 'check',
        toolName: 'run_sensors',
        args: { receiptId: 'save' },
        result: receipt,
      },
    ]);
    const { rerender } = render(
      <EvidenceAgentThread conversation={conversation} modelRevision={7} />,
    );
    fireEvent.click(
      await screen.findByRole('button', {
        name: '业务一致性检查 · 1 项阻塞',
        expanded: false,
      }),
    );
    expect(screen.getByText('缺少验收凭证。')).toBeVisible();
    expect(screen.queryByText(/diagnostic\.log/)).toBeNull();
    rerender(
      <EvidenceAgentThread
        conversation={conversation}
        modelRevision={7}
        engineeringLens
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: '调用明细' }));
    expect(screen.getByText(/diagnostic\.log/)).toBeVisible();
    rerender(
      <EvidenceAgentThread conversation={conversation} modelRevision={8} />,
    );
    const staleGroup = screen
      .getAllByRole('button', { name: '业务一致性检查 · 模型已更新' })
      .find((button) => button.dataset.slot === 'tool-group-trigger');
    expect(staleGroup).toBeVisible();
    expect(screen.queryByText('缺少验收凭证。')).toBeNull();
  });

  it.each([
    [7, '未发现阻塞', false],
    [6, '结果不可用', true],
    [null, '结果不可用', true],
  ] as const)(
    'describes a recheck with checked revision %s',
    async (checkedRevision, label, expanded) => {
      render(
        <EvidenceAgentThread
          conversation={toolConversation([
            {
              type: 'tool-call',
              toolCallId: 'check',
              toolName: 'run_sensors',
              args: { receiptId: 'save' },
              result: {
                receiptId: 'save',
                submittedRevision: 7,
                check: { stage: 'recheck', checkedRevision },
                checkStatus: 'no-blockers',
                sensorBlockers: { blockCount: 0, issues: [] },
              },
            },
          ])}
          modelRevision={7}
        />,
      );
      expect(
        await screen.findByRole('button', {
          name: `业务一致性检查 · ${label}`,
          expanded,
        }),
      ).toBeVisible();
    },
  );

  it('keeps a running tool visible and lets the user collapse its failure', async () => {
    const tool = {
      type: 'tool-call',
      toolName: 'upsert_entities',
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
      name: '正在保存业务对象…',
      expanded: true,
    });
    expect(document.querySelector('[data-status="running"]')).toHaveTextContent(
      '正在保存业务对象…',
    );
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
                {
                  ...tool,
                  result: {
                    success: false,
                    error: {
                      reason: 'not_found',
                      message: 'EntityRefError at /private/source.ts:42',
                    },
                  },
                },
              ],
            },
          ],
        }}
      />,
    );
    fireEvent.click(
      await screen.findByRole('button', {
        name: '保存业务对象 · 失败',
        expanded: false,
      }),
    );
    expect(
      screen.getByText('在当前模型中找不到目标，请重新选择。'),
    ).toBeVisible();
    expect(screen.queryByText(/EntityRefError/)).toBeNull();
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
                  result: { documentRevision: 7, issues: [] },
                },
                {
                  type: 'tool-call',
                  toolCallId: 'second',
                  toolName: 'upsert_entities',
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
        name: '完成业务检查 · 1 项需关注',
        expanded: true,
      }),
    ).toBeVisible();
    expect(
      screen.getByText('业务一致性检查 · 未发现阻塞').closest('[data-status]'),
    ).toHaveAttribute('data-status', 'ok');
    expect(
      screen.getByText('保存业务对象 · 已取消').closest('[data-status]'),
    ).toHaveAttribute('data-status', 'cancelled');
  });

  it('describes the current action without mistaking tool order for story steps', () => {
    render(
      <EvidenceAgentThread
        conversation={{
          ...idleConversation,
          messages: [
            {
              id: 'reply',
              role: 'assistant',
              status: { type: 'running' },
              content: [
                {
                  type: 'tool-call',
                  toolCallId: 'focus',
                  toolName: 'get_focus_context',
                  args: {},
                  result: {},
                },
                {
                  type: 'tool-call',
                  toolCallId: 'archetype',
                  toolName: 'match_business_archetype',
                  args: {},
                },
                {
                  type: 'tool-call',
                  toolCallId: 'story',
                  toolName: 'upsert_stories',
                  args: {},
                },
              ],
            },
          ],
        }}
      />,
    );
    expect(
      screen.getByRole('button', {
        name: '正在保存故事演练…',
        expanded: true,
      }),
    ).toBeVisible();
  });

  it('renders read, delivery, mutation and external tools in the same box with business summaries', () => {
    const calls = [
      {
        toolName: 'Tool: evidence-mcp/get_focus_context (selection)',
        input: {},
        output: { storyReviewFocus: { comments: [] } },
        title: '查阅建模焦点 · 故事审阅批注',
      },
      {
        toolName: 'match_business_archetype',
        input: {},
        output: { matches: [{ title: '采购' }] },
        title: '匹配业务范式与履约模式 · 命中 1 个范式',
      },
      {
        toolName: 'get_modeling_bootstrap_context',
        input: { businessBrief: '按月计费' },
        output: {
          matchVersion: 2,
          matches: [],
          patterns: [{ patternId: 'periodic-billing' }],
        },
        title: '读取建模起点 · 命中 1 个履约模式',
      },
      {
        toolName: 'get_modeling_bootstrap_context',
        input: { businessBrief: '今天天气很好' },
        output: { matchVersion: 2, matches: [], patterns: [], questions: [] },
        title: '读取建模起点 · 未匹配到业务范式或履约模式',
      },
      {
        toolName: 'get_modeling_bootstrap_context',
        input: {},
        output: { focus: {}, model: { entities: [], rules: [], stories: [] } },
        title: '读取建模起点 · 已读取',
      },
      {
        toolName: 'mcp__evidence_mcp__inspect_story',
        input: {},
        output: { story: { title: '采购分批收货' } },
        title: '查阅领域故事 · 《采购分批收货》',
      },
      {
        toolName: 'search_model_entities',
        input: { query: '采购', limit: 1 },
        output: { total: 3, items: [{ label: '采购单' }] },
        title: '检索业务概念 · 命中 1 项',
      },
      {
        toolName: 'search_model_flows',
        input: { query: '财务核算' },
        output: { status: 'ambiguous', total: 2 },
        title: '检索故事与旅程 · 存在同名候选，需确认',
      },
      {
        toolName: 'evidence-mcp: upsert_stories',
        input: {
          stories: [{ kind: 'fulfillment', story: { title: '采购分批收货' } }],
        },
        output: { saveStatus: 'saved' },
        title: '保存故事演练《采购分批收货》 · 已保存',
      },
      {
        toolName: 'mcp__evidence_mcp__trace_evidence',
        input: { anchorEvidenceRef: 'evidence.receipt' },
        output: {
          createdEntities: [{ id: 'bank-log', key: 'evidence.bank-log' }],
        },
        title: '凭证追溯 · 新增 1',
      },
      {
        toolName: 'get_api_network_next_hops',
        input: {},
        output: {},
        title: '查询角色业务入口 · 已查询',
      },
      {
        toolName: 'mcp__external__unknown_tool',
        input: {},
        output: {},
        title: '已处理',
      },
    ];
    const turn = new AgentTurnMessages();
    for (const [index, { toolName, input, output }] of calls.entries()) {
      const toolCallId = String(index);
      turn.receive({ type: 'tool-call-started', toolCallId, toolName, input });
      turn.receive({
        type: 'tool-call-completed',
        toolCallId,
        toolName,
        output,
        isError: false,
      });
    }
    const { container } = render(
      <EvidenceAgentThread conversation={toolConversation(turn.content())} />,
    );
    fireEvent.click(
      screen.getByRole('button', {
        name: '完成 2 项建模调整，查阅 8 项上下文，完成交付核验',
      }),
    );
    expect(container.querySelectorAll('[data-status="ok"]')).toHaveLength(
      calls.length,
    );
    for (const { title, toolName } of calls) {
      expect(screen.getByText(title).closest('[data-status]')).toHaveAttribute(
        'data-status',
        'ok',
      );
      expect(container).not.toHaveTextContent(toolName);
    }
    expect(container).not.toHaveTextContent('get_focus_context');
  });

  it('exposes health findings in business view and folds raw tool data into the engineering disclosure', () => {
    const toolName = 'Tool: evidence-mcp/scan_model_health (current model)';
    const turn = new AgentTurnMessages();
    turn.receive({
      type: 'tool-call-started',
      toolCallId: 'health',
      toolName,
      input: { limit: 20 },
    });
    turn.receive({
      type: 'tool-call-completed',
      toolCallId: 'health',
      toolName,
      output: {
        matchedIssueCount: 1,
        issues: [{ id: 'authority-gap', message: '需明确验收责任方' }],
      },
      isError: false,
    });
    const conversation = toolConversation(turn.content());
    const { rerender } = render(
      <EvidenceAgentThread conversation={conversation} />,
    );
    const title = '业务口径体检 · 发现 1 项待澄清';
    expect(
      screen.getByRole('button', { name: title, expanded: true }),
    ).toBeVisible();
    const card = screen.getByRole('button', { name: title, expanded: false });
    expect(card.closest('[data-status]')).toHaveAttribute(
      'data-status',
      'warn',
    );
    fireEvent.click(card);
    expect(screen.getByText('待澄清')).toBeVisible();
    expect(screen.getByText('需明确验收责任方')).toBeVisible();
    expect(screen.queryByText('调用明细')).toBeNull();

    rerender(
      <EvidenceAgentThread conversation={conversation} engineeringLens />,
    );
    const debug = screen.getByRole('button', {
      name: '调用明细',
      expanded: false,
    });
    expect(screen.queryByText(toolName)).toBeNull();
    fireEvent.click(debug);
    expect(screen.getByText(toolName)).toBeVisible();
    expect(screen.getByText(/"limit": 20/)).toBeVisible();
    expect(screen.getByText(/"matchedIssueCount": 1/)).toBeVisible();
    rerender(
      <EvidenceAgentThread
        conversation={conversation}
        engineeringLens={false}
      />,
    );
    expect(screen.queryByText('调用明细')).toBeNull();
    expect(screen.queryByText(toolName)).toBeNull();
    expect(screen.getByText('需明确验收责任方')).toBeVisible();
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
    expect(screen.getByText(/输入业务问题/)).toBeVisible();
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
