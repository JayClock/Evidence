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
  applyModelPatches,
  createModelPatch,
  createDomainGraph,
  recordBreachOutcomeMutator,
} from '@evidence-poc/evidence-model-core';
import { installDesktopApi } from '@evidence-poc/desktop-testing/desktopApi';
import { storyFlow, storySnapshot } from '@evidence-poc/desktop-testing/story';
import type { ExceptionStoryExtractionResult } from '@evidence-poc/evidence-agent/browser';
import {
  STORY_REFRESH_DELAY,
  useStoryPlayback,
  type StoryPlaybackController,
} from '../../state/useStoryPlayback';
import { createDesktopStoryFixture } from '@evidence-poc/desktop-testing/story';
import { resolveStoryTraces } from '@evidence-poc/evidence-model-core';
import { StoryDrawer } from './StoryDrawer';
import { StoryPlayerBar } from './StoryPlayerBar';

const setup = async ({
  empty = false,
  failure = false,
  breach = false,
  noRules = false,
  withDeadline = true,
  unassignedConfirmation = false,
  aiConfigured = true,
  canRevealEntity = true,
  model = createDesktopStoryFixture(),
  drawerPlayback = (playback: StoryPlaybackController) => playback,
} = {}) => {
  vi.useFakeTimers();
  const api = installDesktopApi();
  const base = storyFlow();
  const flow = {
    ...base,
    steps: base.steps.map((step) =>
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
  if (failure)
    api.story.enrichStep = async () => {
      throw new Error('AI 未配置');
    };
  api.story.extractExceptionStory = vi.fn();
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
  const recordOutcome = vi.fn(
    (input: RecordBreachOutcomeInput, base: DomainModelDocument) => {
      const { patches } = createModelPatch(base, (draft) =>
        recordBreachOutcomeMutator(draft, input),
      );
      return applyModelPatches(base, patches);
    },
  );
  const Harness = () => {
    const [current, setCurrent] = useState(document);
    const playback = useStoryPlayback({
      api: window.evidenceAPI.story,
      rootPath: '/models/test',
      document: current,
      onRecordBreachOutcome: (input, base) => {
        const after = recordOutcome(input, base);
        setCurrent(after);
        return after;
      },
      enabled: true,
      aiConfigured,
    });
    return (
      <>
        <StoryPlayerBar
          playback={playback}
          aiConfigured={aiConfigured}
          onConfigureAi={vi.fn()}
        />
        <StoryDrawer
          playback={drawerPlayback(playback)}
          aiConfigured={aiConfigured}
          onReturnToCanvas={onReturnToCanvas}
          onOpenBranchEntity={canRevealEntity ? onOpenBranchEntity : undefined}
          onClarifyGap={onClarifyGap}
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
    recordOutcome,
  };
};
const selectTab = (name: '故事剧本' | '推演与分支') =>
  fireEvent.mouseDown(screen.getByRole('tab', { name }), { button: 0 });
afterEach(() => {
  vi.useRealTimers();
});

describe('StoryDrawer', () => {
  it('keeps the current narrative, document and canvas target in sync', async () => {
    const { flow, onOpenBranchEntity } = await setup();
    const flowPicker = within(
      screen.getByRole('combobox', { name: '选择业务流' }),
    );
    expect(
      flowPicker.getAllByRole('option').map((option) => option.textContent),
    ).toEqual([flow.flowTitle]);
    expect(screen.getByRole('tabpanel', { name: '故事剧本' })).toBeVisible();
    expect(
      screen.queryByRole('heading', { name: 'What-If 业务沙盘' }),
    ).toBeNull();
    expect(screen.queryByRole('form', { name: '固化违约分支' })).toBeNull();
    expect(screen.getByRole('article', { name: '本幕叙事' })).toHaveTextContent(
      '采购方签署《采购协议》。',
    );
    expect(screen.getByText(/尚未同步到磁盘的画布版本/)).toBeInTheDocument();
    expect(screen.getByText(/可从状态栏重新加载/)).toBeInTheDocument();
    const next = screen.getByRole('button', { name: /下一步/ });
    const locate = screen.getByRole('button', { name: '定位结构画布' });
    fireEvent.click(next);
    expect(screen.getByText('第 2/3 步')).toBeVisible();
    expect(screen.getByText(/^业务时点：/)).toHaveAttribute(
      'datetime',
      flow.steps[1]!.asOf,
    );
    expect(
      screen.getByRole('heading', {
        name: /经办方：供货方.*要求采购方验收交付成果.*《交付请求》.*接收方：采购方/,
      }),
    ).toBeVisible();
    expect(screen.getByRole('region', { name: '本步注解' })).toHaveTextContent(
      '待采购方落实交付确认',
    );
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付请求',
    );
    fireEvent.click(locate);
    fireEvent.click(next);
    expect(
      screen.getByRole('heading', { name: /《交付确认》.*义务方：采购方/ }),
    ).toBeVisible();
    fireEvent.click(locate);
    expect(onOpenBranchEntity.mock.calls).toEqual([
      ['evidence.request'],
      ['evidence.confirmation'],
    ]);
  });

  it('switches views with the arrow keys and keeps focus on the selected tab', async () => {
    await setup();
    const script = screen.getByRole('tab', { name: '故事剧本' });
    act(() => script.focus());
    fireEvent.keyDown(script, { key: 'ArrowRight' });
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(
      screen.getByRole('tab', { name: '推演与分支', selected: true }),
    ).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: '推演与分支' })).toBeVisible();
  });

  it('keeps the script selected when a sandbox reply arrives in the background', async () => {
    const { api } = await setup({ noRules: true });
    let finish!: (result: ExceptionStoryExtractionResult) => void;
    vi.mocked(api.story.extractExceptionStory).mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    fireEvent.click(screen.getByRole('button', { name: '推演此步' }));
    fireEvent.click(screen.getByRole('button', { name: /^超期确认/ }));
    fireEvent.change(
      screen.getByRole('textbox', { name: '讲出接下来的异常故事' }),
      {
        target: { value: '如果延迟交付，会影响验收吗？' },
      },
    );
    fireEvent.click(screen.getByRole('button', { name: '提取履约结构' }));
    selectTab('故事剧本');
    await act(async () =>
      finish({
        kind: 'needs_clarification',
        missingPoints: ['确认人'],
        followUpPrompt: '谁签收？',
      }),
    );
    expect(screen.getByRole('tabpanel', { name: '故事剧本' })).toBeVisible();
    selectTab('推演与分支');
    expect(
      screen.getByRole('textbox', { name: '讲出接下来的异常故事' }),
    ).toHaveValue('如果延迟交付，会影响验收吗？');
    expect(screen.getByText('谁签收？')).toBeVisible();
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
    const checklist = within(screen.getByRole('region', { name: '本步注解' }));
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

  it('does not offer a question on the contract and jumps to a fulfillment step', async () => {
    const { api } = await setup();
    selectTab('推演与分支');
    expect(screen.getByText(/合同步骤记录双方的约定/)).toBeVisible();
    expect(
      screen.queryByRole('textbox', { name: '讲出接下来的异常故事' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
    expect(
      screen.getByRole('heading', { name: 'What-If 业务沙盘' }),
    ).toHaveFocus();
    expect(screen.getByText('第 2/3 步')).toBeVisible();
    expect(api.story.extractExceptionStory).not.toHaveBeenCalled();
  });

  it('opens the sandbox from the current request and returns there from the confirmation', async () => {
    const { api } = await setup();
    expect(screen.queryByRole('button', { name: '推演此步' })).toBeNull();
    const next = screen.getByRole('button', { name: /下一步/ });
    fireEvent.click(next);
    fireEvent.click(screen.getByRole('button', { name: '自动播放' }));
    const notes = within(screen.getByRole('region', { name: '本步注解' }));
    fireEvent.click(notes.getByRole('button', { name: '推演此步' }));
    expect(
      screen.getByRole('tab', { name: '推演与分支', selected: true }),
    ).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: '推演与分支' })).toBeVisible();
    expect(screen.getByRole('button', { name: '自动播放' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(screen.getByText('第 2/3 步')).toBeVisible();
    selectTab('故事剧本');
    fireEvent.click(next);
    expect(screen.queryByRole('button', { name: '推演此步' })).toBeNull();
    selectTab('推演与分支');
    expect(screen.getByText(/履约确认记录已达成的履约结果/)).toBeVisible();
    expect(
      screen.queryByRole('textbox', { name: '讲出接下来的异常故事' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
    expect(
      screen.getByRole('heading', { name: 'What-If 业务沙盘' }),
    ).toHaveFocus();
    expect(screen.getByText('第 2/3 步')).toBeVisible();
    expect(screen.getByRole('button', { name: /^逾期未交/ })).toBeVisible();
    expect(api.story.extractExceptionStory).not.toHaveBeenCalled();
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

  it('asks for missing facts, keeps the story for a retry, and sends corrections to the request on the canvas', async () => {
    const { api, onOpenBranchEntity, recordOutcome } = await setup({
      withDeadline: false,
    });
    const extract = vi.mocked(api.story.extractExceptionStory);
    extract.mockResolvedValueOnce({
      kind: 'needs_clarification',
      missingPoints: ['放行凭据'],
      followUpPrompt: '双方如何确认展期？',
    });
    extract.mockResolvedValueOnce({
      kind: 'rule_challenge',
      targetRuleId: 'rule.delivery-completion',
      storySummary: '双方可以批准展期。',
      rationale: '双方签署了补充约定',
      suggestedCondition: '按展期单的时限验收',
      missingEvidenceHint: '补充展期单',
    });
    selectTab('推演与分支');
    fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
    expect(screen.getByText(/可直接描述异常后的处置故事/)).toBeVisible();
    const editor = screen.getByRole('textbox', {
      name: '讲出接下来的异常故事',
    });
    fireEvent.change(editor, { target: { value: '双方可以展期' } });
    const submit = screen.getByRole('button', { name: '提取履约结构' });
    await act(async () => fireEvent.click(submit));
    expect(screen.getByText('双方如何确认展期？')).toBeVisible();
    expect(editor).toHaveValue('双方可以展期');
    expect(extract.mock.calls[0]![0]).not.toHaveProperty('triggerSummary');
    expect(
      screen.queryByRole('button', { name: '手工填写处置约定' }),
    ).toBeNull();
    fireEvent.change(editor, {
      target: { value: '双方可以展期，凭补充展期单确认。' },
    });
    await act(async () => fireEvent.click(submit));
    expect(
      screen.getByRole('region', { name: '原规则修正建议' }),
    ).toHaveTextContent('按展期单的时限验收');
    expect(screen.getByText('补充展期单')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '前往画布核对规则' }));
    expect(onOpenBranchEntity).toHaveBeenCalledWith('evidence.request');
    expect(screen.queryByRole('form', { name: '固化违约分支' })).toBeNull();
    expect(recordOutcome).not.toHaveBeenCalled();
  });

  it.each([true, false])(
    'reviews and edits a compensation draft before committing its fields (with rules: %s)',
    async (withDecisionRules) => {
      const { api, recordOutcome } = await setup({
        breach: withDecisionRules,
        noRules: !withDecisionRules,
      });
      const extract = vi.mocked(api.story.extractExceptionStory);
      extract.mockResolvedValueOnce({
        kind: 'compensation_pair',
        condition: '到期未验收',
        storySummary: '供货方申请补验，采购方出具补验回执。',
        request: {
          label: '补验请求',
          fulfillmentAction: '补做验收',
          deadlineMeaning: '补验在三天内完成',
          responsibleRoleRef: 'role.supplier',
        },
        confirmation: { label: '补验回执', responsibleRoleRef: 'role.buyer' },
      });
      selectTab('推演与分支');
      fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
      const card = screen.getByRole('button', { name: /^逾期未交/ });
      expect(
        within(card).getByText('《交付确认（Delivery Confirmation）》'),
      ).toBeVisible();
      fireEvent.click(card);
      expect(
        screen.getByRole('list', { name: '履约推演结论' }),
      ).toHaveTextContent('缺少确认凭证（已逾期）');
      expect(
        screen.getByRole('region', { name: '下游协同阻断' }),
      ).toHaveTextContent('第 3 幕');
      expect(extract).not.toHaveBeenCalled();
      fireEvent.change(
        screen.getByLabelText('讲出接下来的异常故事', { selector: 'textarea' }),
        {
          target: {
            value: '供货方要求补验。采购方三天内补做验收，出具补验回执。',
          },
        },
      );
      await act(async () =>
        fireEvent.click(screen.getByRole('button', { name: '提取履约结构' })),
      );
      expect(extract.mock.calls[0]![0]).toMatchObject({
        triggerKind: 'missing_confirmation',
        expectedItems: [
          {
            id: 'evidence.confirmation',
            label: '交付确认（Delivery Confirmation）',
            kind: 'confirmation',
          },
        ],
        targetedRuleId: withDecisionRules ? 'rule.late' : undefined,
        triggerSummary: expect.any(String),
      });
      const form = within(screen.getByRole('form', { name: '固化违约分支' }));
      expect(
        form.getByText('供货方申请补验，采购方出具补验回执。'),
      ).toBeVisible();
      expect(form.getByLabelText('补救请求方')).toHaveValue('role.supplier');
      expect(form.getByLabelText('出具确认方')).toHaveValue('role.buyer');
      expect(form.getByLabelText('补救确认名称')).toHaveValue('补验回执');
      expect(form.getByLabelText('截止期限含义')).toHaveValue(
        '补验在三天内完成',
      );
      expect(recordOutcome).not.toHaveBeenCalled();
      fireEvent.change(form.getByLabelText('补救请求名称'), {
        target: { value: '补验申请' },
      });
      await act(async () =>
        fireEvent.click(form.getByRole('button', { name: '确认并固化分支' })),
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
      const updated = recordOutcome.mock.results[0]!
        .value as DomainModelDocument;
      expect(updated.stories.at(-1)?.forkedFrom?.stepId).toBe('step-2');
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
      const { api, recordOutcome } = await setup({
        model,
        aiConfigured: false,
      });
      const spine = within(
        screen.getByRole('navigation', { name: '故事步骤' }),
      );
      fireEvent.click(spine.getByRole('button', { name: /展开全部 3 幕/ }));
      fireEvent.click(spine.getByRole('button', { name: /^2/ }));
      expect(
        screen.getByRole('region', { name: '本步注解' }),
      ).toHaveTextContent(`完成规则：${rule.label}`);
      fireEvent.click(screen.getByRole('button', { name: '推演此步' }));
      const card = screen.getByRole('button', {
        name: /^逾期未交/,
      });
      expect(card.textContent).not.toMatch(/[？?]/);
      fireEvent.click(card);
      expect(api.story.extractExceptionStory).not.toHaveBeenCalled();
      expect(
        screen.getByRole('list', { name: '履约推演结论' }),
      ).toHaveTextContent('完成落空，已逾期');
      expect(spine.getByRole('button', { name: /^3/ })).toHaveTextContent(
        '已冻结',
      );
      expect(
        screen.getByRole('region', { name: '下游协同阻断' }),
      ).toHaveTextContent('第 3 幕 · 交付确认');
      expect(screen.getByRole('button', { name: /下一步/ })).toBeDisabled();
      const form = within(screen.getByRole('form', { name: '固化违约分支' }));
      expect(
        form.getByText('原履约请求：交付请求（Delivery Request）'),
      ).toBeVisible();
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
        fireEvent.change(form.getByLabelText('救济方式'), {
          target: { value: 'contract_termination' },
        });
      }
      await act(async () =>
        fireEvent.click(form.getByRole('button', { name: /保存.*分支/ })),
      );
      expect(recordOutcome).toHaveBeenCalledOnce();
      const updated = recordOutcome.mock.results[0]!
        .value as DomainModelDocument;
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
                  request: { label: '补办验收请求' },
                  confirmations: [{ label: '补办验收确认' }],
                },
              }
            : {
                remedyKind: 'contract_termination',
                handoff: { label: '解除合同移交凭证' },
              }),
        },
      ]);
      await act(async () => vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY));
      expect(
        spine.getByRole('list', { name: '第 2 幕的违约分支' }),
      ).toHaveTextContent(
        kind === 'compensation_pair' ? '补办验收请求' : '解除合同',
      );
    },
  );

  it('opens the manual branch form without rules or a configured model', async () => {
    const { api } = await setup({
      noRules: true,
      withDeadline: false,
      aiConfigured: false,
    });
    const drawer = within(screen.getByRole('region', { name: '业务故事' }));
    expect(drawer.queryByText(/配置.*模型/)).toBeNull();
    expect(screen.getByRole('button', { name: '配置旁白模型' })).toBeVisible();
    selectTab('推演与分支');
    fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
    expect(screen.getByText(/可直接描述异常后的处置故事/)).toBeVisible();
    expect(screen.getByRole('form', { name: '固化违约分支' })).toBeVisible();
    expect(api.story.extractExceptionStory).not.toHaveBeenCalled();
  });

  it('shows the structural breach and identifies a rule the current facts cannot decide', async () => {
    const model = createDesktopStoryFixture();
    const rule = model.rules[0]!;
    rule.bindings.contract = { ref: 'evidence.contract' };
    rule.expression = 'contract.signed_at <= request.expired_at';
    await setup({ model, aiConfigured: false });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    selectTab('推演与分支');
    fireEvent.click(screen.getByRole('button', { name: /^超期确认/ }));
    const verdict = screen.getByRole('list', { name: '履约推演结论' });
    expect(verdict).toHaveTextContent('履约确认超时');
    expect(verdict).toHaveTextContent(`${rule.label} · 当前示例无法判定`);
    expect(screen.getByRole('button', { name: /下一步/ })).toBeDisabled();
  });

  it.each(['lawsuit', 'arbitration', 'contract_termination'] as const)(
    'records the agreed %s handoff after a breach and links to its evidence',
    async (remedy) => {
      const { api, recordOutcome, onOpenBranchEntity, view } = await setup({
        breach: true,
      });
      fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
      selectTab('推演与分支');
      fireEvent.click(screen.getByRole('button', { name: /^逾期未交/ }));
      const extract = vi.mocked(api.story.extractExceptionStory);
      expect(extract).not.toHaveBeenCalled();
      extract.mockResolvedValueOnce({
        kind: 'terminal_escalation',
        storySummary: '供货方移交争议。',
        condition: '逾期催付未果',
        remedyKind: remedy,
        handoffLabel: '争议移交单',
        responsibleRoleRef: 'role.supplier',
      });
      fireEvent.change(
        screen.getByRole('textbox', { name: '讲出接下来的异常故事' }),
        { target: { value: '逾期催付未果，供货方凭争议移交单移交。' } },
      );
      await act(async () =>
        fireEvent.click(screen.getByRole('button', { name: '提取履约结构' })),
      );
      expect(screen.getByText('逾期未交付 · 触发违约')).toBeVisible();
      expect(
        screen.getByRole('region', { name: 'What-If 业务沙盘' }),
      ).not.toHaveTextContent('rule.late');
      const form = within(screen.getByRole('form', { name: '固化违约分支' }));
      expect(form.getByRole('radio', { name: '启动终极救济' })).toBeChecked();
      expect(form.getByLabelText('救济方式')).toHaveValue(remedy);
      expect(form.getByLabelText('移交凭证名称')).toHaveValue('争议移交单');
      expect(form.getByLabelText('移交责任方')).toHaveValue('role.supplier');
      const submit = form.getByRole('button', { name: '确认并固化分支' });
      expect(recordOutcome).not.toHaveBeenCalled();
      fireEvent.change(
        form.getByRole('textbox', { name: '已确认的触发条件' }),
        { target: { value: ' 到期未交付 ' } },
      );
      fireEvent.change(form.getByRole('combobox', { name: '救济方式' }), {
        target: { value: remedy },
      });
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
      const updated = recordOutcome.mock.results.at(-1)!
        .value as DomainModelDocument;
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
      expect(screen.getByText('步骤 2/3：交付请求')).toBeVisible();
      expect(screen.queryByRole('form', { name: '固化违约分支' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: /在画布查看/ }));
      expect(onOpenBranchEntity).toHaveBeenCalledWith(
        updated.relationships.at(-1)?.sourceRef,
      );
      view.unmount();
      await setup({ model: structuredClone(updated) });
      fireEvent.click(screen.getByRole('button', { name: /展开全部 3 幕/ }));
      const forks = within(
        screen.getByRole('list', { name: '第 2 幕的违约分支' }),
      );
      expect(forks.getByText('到期未交付')).toBeVisible();
      expect(
        screen.queryByRole('list', { name: '第 3 幕的违约分支' }),
      ).toBeNull();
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
    selectTab('推演与分支');
    fireEvent.click(screen.getByRole('button', { name: /^逾期未交/ }));
    const form = within(screen.getByRole('form', { name: '固化违约分支' }));
    fireEvent.change(form.getByLabelText('已确认的触发条件'), {
      target: { value: '未按期交付' },
    });
    fireEvent.click(form.getByRole('radio', { name: '启动终极救济' }));
    fireEvent.change(form.getByLabelText('救济方式'), {
      target: { value: 'arbitration' },
    });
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
    expect(screen.getByText(/继承自《采购履约流》/)).toHaveTextContent(
      '第 1 至 2 步',
    );
    expect(screen.getByRole('tabpanel', { name: '故事剧本' })).toBeVisible();
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '仲裁移交凭证',
    );
    const spine = within(screen.getByRole('navigation', { name: '故事步骤' }));
    fireEvent.click(spine.getByRole('button', { name: /展开分支/ }));
    expect(spine.queryByRole('button', { name: /^推演第/ })).toBeNull();
    selectTab('推演与分支');
    expect(screen.getByText(/过程凭证用于佐证履约事实/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /前往「交付请求/ }));
    expect(screen.getByText('第 2/3 步')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /^逾期未交/ }));
    expect(screen.getByText('逾期未交付 · 触发违约')).toBeVisible();
    expect(screen.queryByRole('form', { name: '固化违约分支' })).toBeNull();
    expect(recordOutcome).toHaveBeenCalledOnce();
  });

  it('shows a recoverable business message rather than a raw IPC rejection', async () => {
    const { api } = await setup({ noRules: true, withDeadline: false });
    vi.mocked(api.story.extractExceptionStory).mockRejectedValueOnce(
      new Error('remote method failed'),
    );
    selectTab('推演与分支');
    fireEvent.click(screen.getByRole('button', { name: '前往「交付请求」' }));
    fireEvent.change(
      screen.getByRole('textbox', { name: '讲出接下来的异常故事' }),
      { target: { value: '双方安排补验' } },
    );
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: '提取履约结构' })),
    );
    expect(screen.getByText(/未能提取履约结构/)).toBeVisible();
    expect(
      screen.getByRole('textbox', { name: '讲出接下来的异常故事' }),
    ).toHaveValue('双方安排补验');
    expect(screen.queryByText(/remote method/)).toBeNull();
  });

  it('explains missing examples and AI failures with a retry path', async () => {
    const empty = await setup({ empty: true });
    expect(screen.getByText(/请在场景工作台创建领域故事/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: '选择业务流' })).toBeDisabled();
    expect(screen.queryByRole('tablist', { name: '故事视图' })).toBeNull();
    empty.view.unmount();
    await setup({ failure: true });
    expect(screen.getByText(/当前故事未能润色/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '重试润色' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: '仅模型事实' }),
    ).toBeInTheDocument();
  });
});
