import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { AgentTurnFocus } from '@evidence-poc/desktop-contracts/agentIpc';
import { EvidenceAgentThread } from './EvidenceAgentThread';

describe('EvidenceAgentThread', () => {
  it('renders each turn’s original focus above the message and locates selected objects', () => {
    const canvas: AgentTurnFocus = { kind: 'canvas' };
    const health: AgentTurnFocus = {
      kind: 'entities',
      nodeIds: ['evidence.request'],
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

  it('renders ACP permission controls in the active assistant message', async () => {
    const resolvePermission = vi.fn(async () => undefined);
    render(
      <EvidenceAgentThread
        conversation={{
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
          permissions: [
            {
              rootPath: '/fixture',
              requestId: 'req',
              sessionId: 's',
              toolCallId: 'c',
              title: '更新模型',
              kind: 'edit',
              input: { label: '新名称' },
              options: [
                { optionId: 'once', kind: 'allow_once', name: 'Allow' },
              ],
            },
          ],
        }}
      />,
    );
    const heading = await screen.findByRole('heading', {
      name: '工具审批 · 更新模型',
    });
    expect(heading.closest('[data-role="assistant"]')).toHaveTextContent(
      '新名称',
    );
    fireEvent.click(screen.getByRole('button', { name: '允许本次' }));
    expect(resolvePermission).toHaveBeenCalledWith('req', 'allow_once');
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
