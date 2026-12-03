import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { createEmptyDomainModel } from '@evidence-poc/evidence-schema';
import {
  executeOperator,
  resolveStoryTraces,
} from '@evidence-poc/evidence-model-core';
import { installDesktopApi } from '@evidence-poc/desktop-testing/desktopApi';
import { storyFlow, storySnapshot } from '@evidence-poc/desktop-testing/story';
import {
  STORY_REFRESH_DELAY,
  useStoryPlayback,
  type StoryPlaybackController,
} from '../../state/useStoryPlayback';
import { createDesktopStoryFixture } from '@evidence-poc/desktop-testing/story';
import { StoryDrawer } from './StoryDrawer';
import type { StoryView } from './StoryDrawer';

const setup = async ({
  empty = false,
  breach = false,
  noRules = false,
  withDeadline = true,
  unassignedConfirmation = false,
  aiConfigured = true,
  reviewPending = false,
  canRevealEntity = true,
  model = createDesktopStoryFixture(),
  initialFlow = storyFlow(),
  drawerPlayback = (playback: StoryPlaybackController) => playback,
} = {}) => {
  vi.useFakeTimers();
  const api = installDesktopApi();
  const flow = {
    ...initialFlow,
    steps: initialFlow.steps.map((step) =>
      step.entityKind === 'fulfillment_confirmation'
        ? {
            ...step,
            values: { ...step.values, confirmed_at: '2026-11-11T08:00:00Z' },
          }
        : step.entityKind === 'fulfillment_request' && withDeadline
          ? {
              ...step,
              values: {
                ...step.values,
                expired_at: '2026-11-11T18:00:00+08:00',
              },
            }
          : step,
    ),
  };
  api.story.load = vi.fn(async ({ document, preferredFlowId }) =>
    storySnapshot(
      empty
        ? []
        : [
            flow,
            ...(document
              ? resolveStoryTraces(document).filter((s) => s.forkedFrom)
              : []),
          ],
      preferredFlowId,
    ),
  );
  const document = empty ? createEmptyDomainModel() : model;
  if (unassignedConfirmation) {
    const confirmation = document.entities.find(
      ({ id }) => id === '6f95bdde-3c9e-530c-a110-0eb3b699638a',
    );
    if (confirmation?.category === 'evidence') delete confirmation.contextRef;
  }
  if (noRules) document.rules = [];
  if (breach) {
    document.rules.push({
      ...document.rules[0]!,
      id: 'rule.late',
      label: '逾期未交付',
      kind: 'breach',
      bindings: {
        request: { ref: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
        now: { type: 'timestamp' },
      },
      expression: 'now > request.expired_at',
    });
  }
  const onClarifyGap = vi.fn();
  const onReturnToCanvas = vi.fn();
  const onOpenBranchEntity = vi.fn();
  const onDiscussWhatIf = vi.fn();
  const onConfigureAi = vi.fn();
  const Harness = () => {
    const [tab, setTab] = useState<StoryView>('evolution');
    const playback = useStoryPlayback({
      api: window.evidenceAPI.story,
      rootPath: '/models/test',
      document,
      enabled: true,
    });
    return (
      <>
        <button disabled={!playback.canNext} onClick={playback.next}>
          下一步
        </button>
        <button onClick={playback.togglePlaying}>
          {playback.isPlaying ? '暂停播放' : '自动播放'}
        </button>
        <StoryDrawer
          view={tab}
          onViewChange={setTab}
          inspectorContent={<p>采购协议属性</p>}
          playback={drawerPlayback(playback)}
          aiConfigured={aiConfigured}
          onConfigureAi={onConfigureAi}
          onReturnToCanvas={onReturnToCanvas}
          onOpenBranchEntity={canRevealEntity ? onOpenBranchEntity : undefined}
          onClarifyGap={onClarifyGap}
          onDiscussWhatIf={onDiscussWhatIf}
          reviewPending={reviewPending}
          pendingPersistence
          externalConflict
        />
      </>
    );
  };
  const { unmount } = render(<Harness />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY);
  });
  return {
    api,
    unmount,
    flow,
    onClarifyGap,
    onReturnToCanvas,
    onDiscussWhatIf,
    onConfigureAi,
  };
};
const selectTab = (name: '剧情演进' | '节点详情') =>
  fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 });
afterEach(() => {
  vi.useRealTimers();
});

describe('StoryDrawer', () => {
  it('keeps the current narrative, document and canvas target in sync', async () => {
    const { flow } = await setup();
    expect(screen.getByRole('tabpanel', { name: '剧情演进' })).toBeVisible();
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    expect(
      screen.getByRole('button', { name: '技术验证与规则求值' }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.getByRole('heading', { name: '分支推演 (What-If)' }),
    ).toBeVisible();
    expect(screen.queryByRole('form', { name: '固化违约分支' })).toBeNull();
    expect(screen.getByRole('article', { name: '本幕叙事' })).toHaveTextContent(
      '采购方签署《采购协议》。',
    );
    expect(screen.getByText(/尚未保存的画布修改/)).toBeInTheDocument();
    expect(screen.getByText(/可从状态栏重新加载/)).toBeInTheDocument();
    const next = screen.getByRole('button', { name: /下一步/ });
    fireEvent.click(next);
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    expect(screen.getByText(/^业务时点：/)).toHaveAttribute(
      'datetime',
      flow.steps[1]!.asOf,
    );
    expect(
      screen.getByRole('heading', {
        name: /经办方：供货方.*要求采购方验收交付成果.*《交付请求》.*接收方：采购方/,
      }),
    ).toBeVisible();
    const checks = screen.getByRole('region', { name: '前置检查与归属确认' });
    expect(checks).toHaveTextContent('待采购方落实交付确认');
    expect(checks).toHaveTextContent('本步履约请求 (交付请求)');
    expect(checks).toHaveTextContent('标的物：待明确');
    expect(checks).toHaveClass('bg-warning-subtle');
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付请求',
    );
    fireEvent.click(next);
    expect(
      screen.getByRole('heading', { name: /《交付确认》.*义务方：采购方/ }),
    ).toBeVisible();
    expect(
      screen.getByRole('region', { name: '前置检查与归属确认' }),
    ).toHaveTextContent('前置履约请求已关联 (交付请求)');
    fireEvent.mouseDown(screen.getByRole('tab', { name: '节点详情' }), {
      button: 0,
    });
    expect(
      screen.getByRole('tabpanel', { name: '节点详情' }),
    ).toHaveTextContent('采购协议属性');
  });

  it('hides What-If on a step with no target and opens an existing fork directly at its first authored step', async () => {
    const branch = storyFlow('breach');
    const onPlayBranch = vi.fn();
    await setup({
      drawerPlayback: (playback) => ({
        ...playback,
        whatIfCapability: { status: 'not_applicable' },
        forksByStep: new Map([[2, [{ flow: branch, step: branch.steps[2]! }]]]),
        selectFlow: onPlayBranch,
      }),
    });
    expect(
      screen.queryByRole('region', { name: '分支推演 (What-If)' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    fireEvent.click(screen.getByRole('button', { name: /切换至违约处置分支/ }));
    expect(onPlayBranch).toHaveBeenCalledExactlyOnceWith(
      branch.flowId,
      branch.steps[2],
    );
  });

  it('remembers the step verification disclosure across steps and remounts', async () => {
    const { unmount } = await setup();
    fireEvent.click(screen.getByRole('button', { name: '技术验证与规则求值' }));
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    const rules = screen.getByRole('tabpanel', { name: '剧情演进' });
    expect(rules).toHaveTextContent('前置步骤（basedOn）');
    expect(rules).toHaveTextContent('预期 HTTP 状态');
    expect(rules).toHaveTextContent('验收接口');
    expect(rules).toHaveTextContent(
      'confirmation.confirmed_at <= request.expired_at',
    );
    unmount();
    await setup();
    expect(
      screen.getByRole('button', { name: '技术验证与规则求值' }),
    ).toHaveAttribute('aria-expanded', 'true');
  });

  it('switches views with the arrow keys and keeps focus on the selected tab', async () => {
    await setup();
    const script = screen.getByRole('tab', { name: '剧情演进' });
    act(() => script.focus());
    fireEvent.keyDown(script, { key: 'ArrowRight' });
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(
      screen.getByRole('tab', { name: '节点详情', selected: true }),
    ).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: '节点详情' })).toBeVisible();
  });

  it('keeps the selected What-If trigger while inspecting a node and dispatches it to the shared conversation', async () => {
    const { onDiscussWhatIf } = await setup({ noRules: true });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    fireEvent.click(screen.getByRole('button', { name: '推演此步' }));
    const sandbox = within(
      screen.getByRole('region', { name: '分支推演 (What-If)' }),
    );
    expect(sandbox.getByText('2 个可触发情境')).toBeVisible();
    const late = sandbox.getByRole('button', { name: /^超期确认/ });
    expect(within(late).getByText('切换')).toBeVisible();
    fireEvent.click(late);
    expect(within(late).queryByText('切换')).toBeNull();
    expect(
      within(sandbox.getByRole('button', { name: /^逾期未交/ })).getByText(
        '切换',
      ),
    ).toBeVisible();
    selectTab('节点详情');
    expect(screen.getByRole('tabpanel', { name: '节点详情' })).toBeVisible();
    selectTab('剧情演进');
    expect(screen.getByRole('button', { name: /^超期确认/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const discuss = screen.getByRole('button', { name: '与 AI 探讨异常处置' });
    expect(onDiscussWhatIf).not.toHaveBeenCalled();
    fireEvent.click(discuss);
    expect(onDiscussWhatIf).toHaveBeenCalledExactlyOnceWith({
      kind: 'what_if',
      flowId: 'procurement',
      storyId: 'procurement',
      stepId: 'step-2',
      entityId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      triggerKind: 'late_confirmation',
      triggerSummary: expect.any(String),
    });
    expect(screen.queryByRole('textbox', { name: /异常故事/ })).toBeNull();
    expect(
      sandbox.queryByRole('button', { name: /手动登记|配置大模型/ }),
    ).toBeNull();
  });

  it('keeps core values visible and discloses the archive and source of each field on demand', async () => {
    await setup();
    const card = within(screen.getByRole('article', { name: '业务单据' }));
    expect(card.getByText('500')).toBeVisible();
    expect(card.getByText('业务归档要素')).not.toBeVisible();
    expect(card.getByText(/合同参数/)).not.toBeVisible();
    fireEvent.click(card.getByText('单据归档与字段依据'));
    expect(card.getByText('C-001')).toBeVisible();
    expect(card.getByText(/合同参数/)).toBeVisible();
  });

  it('checks the causal request on a confirmation and directs each gap to its own evidence', async () => {
    const { onClarifyGap } = await setup({
      noRules: true,
      unassignedConfirmation: true,
    });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    const checklist = within(
      screen.getByRole('region', { name: '前置检查与归属确认' }),
    );
    expect(checklist.getByText('权利方：供货方')).toBeVisible();
    expect(checklist.getByText('义务方：采购方')).toBeVisible();
    expect(checklist.getByText('约定交付：验收交付成果')).toBeVisible();
    fireEvent.click(checklist.getByRole('button', { name: '补齐合同归属' }));
    fireEvent.click(checklist.getByRole('button', { name: '补齐完成规则' }));
    expect(onClarifyGap.mock.calls).toEqual([
      ['6f95bdde-3c9e-530c-a110-0eb3b699638a', 'contract'],
      ['9f790b4d-f91f-59f1-afa0-5408679f49dd', 'completion'],
    ]);
  });

  it('shows pre-contract ownership for an inquiry anchored to a fixture', async () => {
    const model = createDesktopStoryFixture({ withFixture: true });
    const story = model.stories[0]!;
    const step = story.steps[0]!;
    const evidence = model.entities.find(({ id }) => id === step.workObjectRef);
    if (evidence?.category !== 'evidence') throw new Error('missing evidence');
    const contextRef = '01000009-0000-5000-8000-000000000000';
    model.entities.push({
      type: 'entity',
      id: contextRef,
      key: 'context.inquiry',
      category: 'context',
      kind: 'pre_contract',
      name: 'Inquiry',
      label: '询价上下文',
    });
    evidence.kind = 'rfp';
    evidence.contextRef = contextRef;
    evidence.anchorRef = story.fixtures![0]!.workObjectRef;
    step.activity = '发出询价';
    const [initialFlow] = resolveStoryTraces(model);
    await setup({ model, initialFlow });
    const checklist = screen.getByRole('region', {
      name: '前置检查与归属确认',
    });
    expect(checklist).toHaveTextContent('✓ 前期磋商归属已确认 (询价上下文)');
    expect(checklist).toHaveClass('bg-success-subtle');
    expect(
      within(checklist).queryByRole('button', { name: '补齐合同归属' }),
    ).toBeNull();
  });

  it('does not offer a question on the contract and jumps to a fulfillment step', async () => {
    const { onDiscussWhatIf } = await setup();
    expect(screen.getByText(/合同步骤记录双方的约定/)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '与 AI 探讨异常处置' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
    expect(
      screen.getByRole('heading', { name: '分支推演 (What-If)' }),
    ).toHaveFocus();
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    expect(onDiscussWhatIf).not.toHaveBeenCalled();
  });

  it('opens the sandbox from the current request and returns there from the confirmation', async () => {
    const { onDiscussWhatIf } = await setup();
    expect(screen.queryByRole('button', { name: '推演此步' })).toBeNull();
    const next = screen.getByRole('button', { name: /下一步/ });
    fireEvent.click(next);
    fireEvent.click(screen.getByRole('button', { name: '自动播放' }));
    const notes = within(
      screen.getByRole('region', { name: '前置检查与归属确认' }),
    );
    fireEvent.click(notes.getByRole('button', { name: '推演此步' }));
    expect(
      screen.getByRole('heading', { name: '分支推演 (What-If)' }),
    ).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: '剧情演进' })).toBeVisible();
    expect(screen.getByRole('button', { name: '自动播放' })).toBeVisible();
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    fireEvent.click(next);
    expect(screen.queryByRole('button', { name: '推演此步' })).toBeNull();
    expect(screen.getByText(/履约确认记录已达成的履约结果/)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '与 AI 探讨异常处置' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
    expect(
      screen.getByRole('heading', { name: '分支推演 (What-If)' }),
    ).toHaveFocus();
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    expect(screen.getByRole('button', { name: /^逾期未交/ })).toBeVisible();
    expect(onDiscussWhatIf).not.toHaveBeenCalled();
  });

  it('hides the sandbox shortcut when the displayed request is blocked', async () => {
    const request = storySnapshot().selected!.projection.scenes[1]!;
    await setup({
      drawerPlayback: (playback) => ({
        ...playback,
        blockedScenes: new Map([[request.stepIndex, request]]),
      }),
    });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付请求',
    );
    expect(screen.queryByRole('button', { name: '推演此步' })).toBeNull();
  });

  it('falls back to returning to the canvas from the sandbox when no entity action is supplied', async () => {
    const { onReturnToCanvas } = await setup({
      canRevealEntity: false,
      noRules: true,
      withDeadline: false,
    });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    expect(screen.queryByRole('button', { name: '定位结构画布' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '推演此步' }));
    fireEvent.click(screen.getByRole('button', { name: '在画布查看履约请求' }));
    expect(onReturnToCanvas).toHaveBeenCalledOnce();
  });

  it('starts discussion without a deterministic trigger and pauses playback', async () => {
    const { onDiscussWhatIf } = await setup({
      withDeadline: false,
    });
    fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
    expect(screen.getByText(/暂无可计算的触发情境/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '自动播放' }));
    expect(screen.getByRole('button', { name: '暂停播放' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '与 AI 探讨异常处置' }));
    expect(screen.getByRole('button', { name: '自动播放' })).toBeVisible();
    expect(onDiscussWhatIf).toHaveBeenCalledExactlyOnceWith({
      kind: 'what_if',
      flowId: 'procurement',
      storyId: 'procurement',
      stepId: 'step-2',
      entityId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    });
  });

  it('guides the modeler to AI settings when there is no configured model', async () => {
    const { onConfigureAi } = await setup({
      noRules: true,
      withDeadline: false,
      aiConfigured: false,
    });
    const drawer = within(screen.getByRole('region', { name: '业务故事' }));
    expect(drawer.queryByText(/配置.*模型/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
    expect(
      drawer.getByText(/配置大模型后，即可在画布中与 AI 探讨异常处置/),
    ).toBeVisible();
    expect(
      drawer.queryByRole('button', { name: '与 AI 探讨异常处置' }),
    ).toBeNull();
    expect(drawer.queryByRole('button', { name: /手动登记/ })).toBeNull();
    fireEvent.click(drawer.getByRole('button', { name: '配置大模型' }));
    expect(onConfigureAi).toHaveBeenCalledOnce();
  });

  it('shows the structural breach and identifies a rule the current facts cannot decide', async () => {
    const model = createDesktopStoryFixture();
    const rule = model.rules[0]!;
    rule.bindings.contract = { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' };
    rule.expression = 'contract.signed_at <= request.expired_at';
    await setup({ model, aiConfigured: false });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    fireEvent.click(screen.getByRole('button', { name: /^超期确认/ }));
    const verdict = screen.getByRole('list', { name: '履约推演结论' });
    expect(verdict).toHaveTextContent('履约确认超时');
    expect(verdict).toHaveTextContent(`${rule.label} · 当前示例无法判定`);
    expect(screen.getByRole('button', { name: /下一步/ })).toBeDisabled();
  });

  it('reopens the agreed handoff from an offline trigger and keeps its inherited anchor read-only', async () => {
    const model = createDesktopStoryFixture();
    model.stories[0]!.steps[1]!.values.expired_at = '2026-11-11T18:00:00+08:00';
    const { document } = executeOperator(
      model,
      {
        operator: 'record_breach_outcome',
        input: {
          requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
          condition: '未按期交付',
          outcome: {
            kind: 'terminal_escalation',
            remedyKind: 'arbitration',
            handoff: { name: 'Arbitration Referral', label: '仲裁移交凭证' },
          },
          forkSource: {
            storyId: 'procurement',
            stepId: 'step-2',
            asOf: '2026-11-12T18:00:00+08:00',
          },
        },
      },
      { source: 'agent' },
    );
    await setup({
      model: structuredClone(document),
      breach: true,
      aiConfigured: false,
    });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    fireEvent.click(screen.getByRole('button', { name: /^逾期未交/ }));
    const agreement = within(
      screen.getByRole('region', { name: '合同已有处置约定' }),
    );
    expect(agreement.getByText(/未按期交付.*仲裁移交凭证/)).toBeVisible();
    fireEvent.click(
      agreement.getByRole('button', { name: '放映约定分支「仲裁移交凭证」' }),
    );
    await act(async () => vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY));
    expect(
      screen.getByRole('tab', { name: '剧情演进', selected: true }),
    ).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: '剧情演进' })).toBeVisible();
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '仲裁移交凭证',
    );
    expect(screen.queryByRole('button', { name: '推演此步' })).toBeNull();
    expect(screen.getByText(/过程凭证用于佐证履约事实/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /前往「交付请求/ }));
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /^逾期未交/ }));
    expect(screen.getByText('逾期未交付 · 触发违约')).toBeVisible();
    expect(screen.queryByRole('form', { name: '固化违约分支' })).toBeNull();
  });

  it('blocks a new discussion while a pending patch needs review', async () => {
    const { onDiscussWhatIf } = await setup({
      noRules: true,
      withDeadline: false,
      reviewPending: true,
    });
    fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
    const discuss = screen.getByRole('button', { name: '与 AI 探讨异常处置' });
    expect(discuss).toBeDisabled();
    fireEvent.click(discuss);
    expect(onDiscussWhatIf).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('button', { name: '手动登记违约处置约定' }),
    ).toBeNull();
  });

  it('only offers scene actions once a story has steps', async () => {
    await setup({ empty: true });
    expect(screen.getByRole('tab', { name: '节点详情' })).toBeVisible();
    expect(screen.queryByRole('article', { name: '本幕叙事' })).toBeNull();
    expect(screen.queryByRole('button', { name: '推演此步' })).toBeNull();
  });
});
