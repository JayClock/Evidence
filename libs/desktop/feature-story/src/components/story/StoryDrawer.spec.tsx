import { chooseOption } from '@evidence-poc/desktop-testing/select';
import { TERMINAL_REMEDY_LABELS } from '@evidence-poc/evidence-schema';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import {
  createEmptyDomainModel,
  isFulfillmentRequest,
  type DomainModelDocument,
  type RecordBreachOutcomeInput,
} from '@evidence-poc/evidence-schema';
import {
  createModelSession,
  type OperatorDispatchResult,
  createDomainGraph,
} from '@evidence-poc/evidence-model-core';
import { installDesktopApi } from '@evidence-poc/desktop-testing/desktopApi';
import { storyFlow, storySnapshot } from '@evidence-poc/desktop-testing/story';
import {
  STORY_REFRESH_DELAY,
  useStoryPlayback,
  type StoryPlaybackController,
} from '../../state/useStoryPlayback';
import { createDesktopStoryFixture } from '@evidence-poc/desktop-testing/story';
import { resolveStoryTraces } from '@evidence-poc/evidence-model-core';
import { StoryDrawer } from './StoryDrawer';
import type { StoryView } from './StoryDrawer';

const setup = async ({
  empty = false,
  breach = false,
  devMode = false,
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
  api.story.enrichStep = vi.fn(() => new Promise<null>(() => undefined));
  const document = empty ? createEmptyDomainModel() : model;
  if (unassignedConfirmation) {
    const confirmation = document.entities.find(
      ({ id }) => id === 'evidence.confirmation',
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
        request: { ref: 'evidence.request' },
        now: { type: 'timestamp' },
      },
      expression: 'now > request.expired_at',
    });
  }
  const onClarifyGap = vi.fn();
  const onReturnToCanvas = vi.fn();
  const onOpenBranchEntity = vi.fn();
  const onDiscussWhatIf = vi.fn();
  const recordOutcome = vi.fn(
    (input: RecordBreachOutcomeInput, base: DomainModelDocument) => {
      return createModelSession({ document: base }).dispatch({
        operator: 'record_breach_outcome',
        input,
      });
    },
  );
  const Harness = () => {
    const [tab, setTab] = useState<StoryView>('evolution');
    const [current, setCurrent] = useState(document);
    const playback = useStoryPlayback({
      api: window.evidenceAPI.story,
      rootPath: '/models/test',
      document: current,
      onRecordBreachOutcome: (input, base) => {
        const committed = recordOutcome(input, base);
        setCurrent(committed.document);
        return committed;
      },
      enabled: true,
      aiConfigured,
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
          devMode={devMode}
          onViewChange={setTab}
          inspectorContent={<p>采购协议属性</p>}
          playback={drawerPlayback(playback)}
          aiConfigured={aiConfigured}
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
  const view = render(<Harness />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY);
  });
  return {
    api,
    flow,
    view,
    onClarifyGap,
    onReturnToCanvas,
    onOpenBranchEntity,
    onDiscussWhatIf,
    recordOutcome,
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
    expect(screen.getByText('业务视图')).toBeVisible();
    expect(screen.queryByRole('region', { name: '规则沙盒' })).toBeNull();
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

  it('shows engineering rules in evolution only in Dev Mode', async () => {
    await setup({ devMode: true });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    expect(screen.getByText('Dev Mode')).toBeVisible();
    const rules = screen.getByRole('region', { name: '规则沙盒' });
    expect(rules).toHaveTextContent('前置步骤（basedOn）');
    expect(rules).toHaveTextContent('预期 HTTP 状态');
    expect(rules).toHaveTextContent('验收接口');
    expect(rules).toHaveTextContent(
      'confirmation.confirmed_at <= request.expired_at',
    );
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
    const { onDiscussWhatIf, recordOutcome } = await setup({ noRules: true });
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
      entityId: 'evidence.request',
      triggerKind: 'late_confirmation',
      triggerSummary: expect.any(String),
    });
    expect(screen.queryByRole('textbox', { name: /异常故事/ })).toBeNull();
    const disclosure = screen.getByRole('button', {
      name: '手动登记违约处置约定',
    });
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    expect(disclosure).toHaveAccessibleDescription('无 AI 兜底');
    expect(within(disclosure).getByText('无 AI 兜底')).toBeVisible();
    expect(recordOutcome).not.toHaveBeenCalled();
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
      ['evidence.confirmation', 'contract'],
      ['evidence.request', 'completion'],
    ]);
  });

  it.each([
    ['party', '主体建档用于登记参与方资料'],
    ['thing', '业务对象建档用于登记基础标的资料'],
  ] as const)(
    'shows Domain ownership and What-If guidance for a %s registration',
    async (kind, guidance) => {
      const model = createDesktopStoryFixture();
      const workObjectRef = `${kind}.catalog-entry`;
      model.entities.push({
        type: 'entity',
        id: workObjectRef,
        name: 'Catalog Entry',
        label: '目录条目',
        category: 'participant',
        kind,
        lifecycle: 'creatable',
        contextRef: 'context.catalog',
      });
      const [story] = model.stories;
      story.steps[0] = {
        ...story.steps[0],
        activity: '登记',
        workObjectRef,
        targetActorRef: undefined,
      };
      const [initialFlow] = resolveStoryTraces(model);
      await setup({ model, initialFlow });

      const checklist = screen.getByRole('region', {
        name: '前置检查与归属确认',
      });
      expect(checklist).toHaveTextContent('✓ 领域归属已确认 (商品目录)');
      expect(checklist).toHaveClass('bg-success-subtle');
      expect(checklist).not.toHaveTextContent('待补齐合同归属');
      expect(
        within(checklist).queryByRole('button', { name: '补齐合同归属' }),
      ).toBeNull();
      expect(screen.getByText(new RegExp(guidance))).toBeVisible();
    },
  );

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
    const { onDiscussWhatIf, recordOutcome } = await setup({
      withDeadline: false,
    });
    fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
    expect(screen.getByText(/可直接描述异常后的处置故事/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '自动播放' }));
    expect(screen.getByRole('button', { name: '暂停播放' })).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '与 AI 探讨异常处置' }));
    expect(screen.getByRole('button', { name: '自动播放' })).toBeVisible();
    expect(onDiscussWhatIf).toHaveBeenCalledExactlyOnceWith({
      kind: 'what_if',
      flowId: 'procurement',
      storyId: 'procurement',
      stepId: 'step-2',
      entityId: 'evidence.request',
    });
    expect(recordOutcome).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    'offers an independent manual compensation form when configured for AI (with rules: %s)',
    async (withDecisionRules) => {
      const { onDiscussWhatIf, recordOutcome } = await setup({
        breach: withDecisionRules,
        noRules: !withDecisionRules,
      });
      fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
      const card = screen.getByRole('button', { name: /^逾期未交/ });
      expect(within(card).getByText('《交付确认》')).toBeVisible();
      fireEvent.click(card);
      expect(
        screen.getByRole('list', { name: '履约推演结论' }),
      ).toHaveTextContent('缺少确认凭证（已逾期）');
      expect(
        screen.getByRole('region', { name: '受影响的后续步骤' }),
      ).toHaveTextContent('第 3 幕');
      fireEvent.click(
        screen.getByRole('button', { name: '与 AI 探讨异常处置' }),
      );
      expect(onDiscussWhatIf).toHaveBeenCalledWith(
        expect.objectContaining({
          triggerKind: 'missing_confirmation',
          ...(withDecisionRules && { targetedRuleId: 'rule.late' }),
        }),
      );
      expect(screen.queryByRole('form', { name: '固化违约分支' })).toBeNull();
      fireEvent.click(
        screen.getByRole('button', { name: '手动登记违约处置约定' }),
      );
      const form = within(screen.getByRole('form', { name: '固化违约分支' }));
      expect(form.getByLabelText('补救确认名称')).toHaveValue('');
      expect(form.getByLabelText('已确认的触发条件')).toHaveValue('');
      fireEvent.change(form.getByLabelText('已确认的触发条件'), {
        target: { value: '到期未验收' },
      });
      fireEvent.change(form.getByLabelText('补救请求名称'), {
        target: { value: '补验申请' },
      });
      fireEvent.change(form.getByLabelText('补救确认名称'), {
        target: { value: '补验回执' },
      });
      fireEvent.change(form.getByLabelText('约定履约动作'), {
        target: { value: '补做验收' },
      });
      fireEvent.change(form.getByLabelText('截止期限含义'), {
        target: { value: '补验在三天内完成' },
      });
      chooseOption(form.getByLabelText('补救请求方'), '供应方');
      chooseOption(form.getByLabelText('出具确认方'), '采购方');
      expect(recordOutcome).not.toHaveBeenCalled();
      await act(async () =>
        fireEvent.click(form.getByRole('button', { name: '保存补救分支' })),
      );
      expect(recordOutcome.mock.calls[0]![0]).toMatchObject({
        forkSource: { storyId: 'procurement', stepId: 'step-2' },
        condition: '到期未验收',
        outcome: {
          request: {
            label: '补验申请',
            fulfillmentAction: '补做验收',
            deadlineMeaning: '补验在三天内完成',
            responsibleRoleRef: 'role.supplier',
          },
          confirmation: { label: '补验回执', responsibleRoleRef: 'role.buyer' },
        },
      });
    },
  );

  it.each(['compensation_pair', 'terminal_escalation'] as const)(
    'freezes the dependent confirmation and saves %s from an overdue request without a breach rule',
    async (kind) => {
      const model = createDesktopStoryFixture();
      model.entities.find(isFulfillmentRequest)!.fulfillmentAction =
        '验收交付成果';
      const rule = model.rules[0]!;
      rule.bindings = {
        receipt: { ref: 'evidence.confirmation' },
        now: { type: 'timestamp' },
      };
      rule.expression = 'receipt.confirmed_at <= now';
      const { onDiscussWhatIf, recordOutcome } = await setup({
        model,
        aiConfigured: false,
      });
      fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
      expect(
        screen.getByRole('region', { name: '前置检查与归属确认' }),
      ).toHaveTextContent(`完成规则：${rule.label}`);
      fireEvent.click(screen.getByRole('button', { name: '推演此步' }));
      const card = screen.getByRole('button', {
        name: /^逾期未交/,
      });
      expect(card.textContent).not.toMatch(/[？?]/);
      fireEvent.click(card);
      expect(onDiscussWhatIf).not.toHaveBeenCalled();
      expect(
        screen.getByRole('list', { name: '履约推演结论' }),
      ).toHaveTextContent('完成落空，已逾期');
      expect(
        screen.getByRole('region', { name: '受影响的后续步骤' }),
      ).toHaveTextContent('第 3 幕 · 交付确认');
      expect(screen.getByRole('button', { name: /下一步/ })).toBeDisabled();
      const form = within(screen.getByRole('form', { name: '固化违约分支' }));
      expect(form.getByText('原履约请求：交付请求')).toBeVisible();
      expect(form.getByRole('radio', { name: '约定履约补救' })).toBeChecked();
      expect(form.getByRole('radio', { name: '启动终极救济' })).toBeEnabled();
      fireEvent.change(form.getByLabelText('已确认的触发条件'), {
        target: { value: '交付期限届满仍缺验收凭证' },
      });
      if (kind === 'compensation_pair') {
        fireEvent.change(form.getByLabelText('补救请求名称'), {
          target: { value: '补办验收请求' },
        });
        fireEvent.change(form.getByLabelText('补救确认名称'), {
          target: { value: '补办验收确认' },
        });
      } else {
        fireEvent.click(form.getByRole('radio', { name: '启动终极救济' }));
        chooseOption(form.getByLabelText('救济方式'), '解除合同');
      }
      await act(async () =>
        fireEvent.click(form.getByRole('button', { name: /保存.*分支/ })),
      );
      expect(recordOutcome).toHaveBeenCalledOnce();
      const committed = recordOutcome.mock.results[0]
        ?.value as OperatorDispatchResult<'record_breach_outcome'>;
      const updated = committed.document;
      expect(
        createDomainGraph(updated).breachOutcomesOf('evidence.request'),
      ).toMatchObject([
        {
          kind,
          edge: {
            notes: '交付期限届满仍缺验收凭证',
          },
          ...(kind === 'compensation_pair'
            ? {
                compensation: {
                  request: {
                    name: 'Compensation Request for Delivery Request',
                    label: '补办验收请求',
                  },
                  confirmations: [
                    {
                      name: 'Compensation Confirmation for Delivery Request',
                      label: '补办验收确认',
                    },
                  ],
                },
              }
            : {
                remedyKind: 'contract_termination',
                handoff: {
                  name: 'Contract Termination Notice',
                  label: '解除合同移交凭证',
                },
              }),
        },
      ]);
      await act(async () => vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY));
      const branchTitle =
        kind === 'compensation_pair' ? '补办验收请求' : '解除合同移交凭证';
      expect(
        screen.getByRole('button', { name: `放映分支「${branchTitle}」` }),
      ).toBeEnabled();
    },
  );

  it('opens the manual branch form without rules or a configured model', async () => {
    const { onDiscussWhatIf } = await setup({
      noRules: true,
      withDeadline: false,
      aiConfigured: false,
    });
    const drawer = within(screen.getByRole('region', { name: '业务故事' }));
    expect(drawer.queryByText(/配置.*模型/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
    expect(screen.getByText(/可直接描述异常后的处置故事/)).toBeVisible();
    expect(screen.getByRole('form', { name: '固化违约分支' })).toBeVisible();
    expect(screen.queryByText(/个可触发情境/)).toBeNull();
    expect(
      screen.getByRole('button', { name: '手动登记违约处置约定' }),
    ).toHaveAttribute('aria-expanded', 'true');
    expect(onDiscussWhatIf).not.toHaveBeenCalled();
  });

  it('shows the structural breach and identifies a rule the current facts cannot decide', async () => {
    const model = createDesktopStoryFixture();
    const rule = model.rules[0]!;
    rule.bindings.contract = { ref: 'evidence.contract' };
    rule.expression = 'contract.signed_at <= request.expired_at';
    await setup({ model, aiConfigured: false });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    fireEvent.click(screen.getByRole('button', { name: /^超期确认/ }));
    const verdict = screen.getByRole('list', { name: '履约推演结论' });
    expect(verdict).toHaveTextContent('履约确认超时');
    expect(verdict).toHaveTextContent(`${rule.label} · 当前示例无法判定`);
    expect(screen.getByRole('button', { name: /下一步/ })).toBeDisabled();
  });

  it.each(['lawsuit', 'arbitration', 'contract_termination'] as const)(
    'records the agreed %s handoff after a breach and links to its evidence',
    async (remedy) => {
      const { recordOutcome, onOpenBranchEntity, view } = await setup({
        breach: true,
      });
      fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
      fireEvent.click(screen.getByRole('button', { name: /^逾期未交/ }));
      fireEvent.click(
        screen.getByRole('button', { name: '手动登记违约处置约定' }),
      );
      expect(screen.getByText('逾期未交付 · 触发违约')).toBeVisible();
      expect(
        screen.getByRole('region', { name: '分支推演 (What-If)' }),
      ).not.toHaveTextContent('rule.late');
      const form = within(screen.getByRole('form', { name: '固化违约分支' }));
      fireEvent.click(form.getByRole('radio', { name: '启动终极救济' }));
      chooseOption(
        form.getByRole('combobox', { name: '救济方式' }),
        TERMINAL_REMEDY_LABELS[remedy],
      );
      fireEvent.change(form.getByLabelText('移交凭证名称'), {
        target: { value: '争议移交单' },
      });
      chooseOption(form.getByLabelText('移交责任方'), '供应方');
      const submit = form.getByRole('button', { name: '保存救济分支' });
      expect(recordOutcome).not.toHaveBeenCalled();
      fireEvent.change(
        form.getByRole('textbox', { name: '已确认的触发条件' }),
        { target: { value: ' 到期未交付 ' } },
      );
      // A rejected edit must keep the user's agreement available for retry.
      recordOutcome.mockImplementationOnce(() => {
        throw new Error('Invalid terminal_escalation payload');
      });
      await act(async () => fireEvent.click(submit));
      expect(form.getByRole('alert')).toHaveTextContent('请复核触发条件');
      expect(form.getByRole('alert')).not.toHaveTextContent(
        'terminal_escalation',
      );
      await act(async () => fireEvent.click(submit));
      const committed = recordOutcome.mock.results.at(-1)
        ?.value as OperatorDispatchResult<'record_breach_outcome'>;
      const updated = committed.document;
      const anchor = { storyId: 'procurement', stepId: 'step-2' };
      expect(recordOutcome.mock.lastCall![0].forkSource).toEqual(anchor);
      expect(
        updated.stories.find((story) => story.forkedFrom)?.forkedFrom,
      ).toMatchObject(anchor);
      expect(updated.relationships).toContainEqual(
        expect.objectContaining({
          flowKind: 'escalation',
          terminalRemedyKind: remedy,
          targetRef: 'evidence.request',
          notes: '到期未交付',
        }),
      );
      expect(updated.rules.map(({ id }) => id)).toEqual([
        'rule.delivery-completion',
        'rule.late',
      ]);
      await act(async () => vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY));
      expect(screen.getByText('第 2 / 3 步')).toBeVisible();
      expect(screen.queryByRole('form', { name: '固化违约分支' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /在画布查看/ }));
      expect(onOpenBranchEntity).toHaveBeenCalledWith(
        updated.relationships.at(-1)?.sourceRef,
      );
      view.unmount();
      await setup({ model: structuredClone(updated) });
      fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
      fireEvent.click(screen.getByRole('button', { name: '推演此步' }));
      fireEvent.click(screen.getByRole('button', { name: /^逾期未交/ }));
      const agreement = screen.getByRole('region', {
        name: '合同已有处置约定',
      });
      expect(agreement).toHaveTextContent('到期未交付');
      expect(
        within(agreement).getByRole('button', {
          name: '放映约定分支「争议移交单」',
        }),
      ).toBeEnabled();
    },
  );

  it('reopens the agreed handoff from an offline trigger and keeps its inherited anchor read-only', async () => {
    const model = createDesktopStoryFixture();
    model.stories[0]!.steps[1]!.values.expired_at = '2026-11-11T18:00:00+08:00';
    const { recordOutcome } = await setup({
      model,
      breach: true,
      aiConfigured: false,
    });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    fireEvent.click(screen.getByRole('button', { name: /^逾期未交/ }));
    const form = within(screen.getByRole('form', { name: '固化违约分支' }));
    fireEvent.change(form.getByLabelText('已确认的触发条件'), {
      target: { value: '未按期交付' },
    });
    fireEvent.click(form.getByRole('radio', { name: '启动终极救济' }));
    chooseOption(form.getByLabelText('救济方式'), '仲裁');
    await act(async () =>
      fireEvent.click(form.getByRole('button', { name: '保存救济分支' })),
    );
    await act(async () => vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY));
    expect(
      screen.getByRole('button', { name: '放映分支「仲裁移交凭证」' }),
    ).toBeVisible();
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
    expect(recordOutcome).toHaveBeenCalledOnce();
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
