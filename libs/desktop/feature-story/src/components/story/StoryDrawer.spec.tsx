import type { StoryReviewFocus } from '@evidence/desktop-contracts/agentIpc';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import {
  createEmptyDomainModel,
  type StoryReviewRequest,
} from '@evidence/schema';
import { executeOperator } from '@evidence/model-session';
import {
  projectModelStories,
  projectStoryFacts,
  resolveStoryTraces,
} from '@evidence/model-core';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import { storyFlow } from '@evidence/desktop-testing/story';
import {
  STORY_REFRESH_DELAY,
  useStoryPlayback,
  type StoryPlaybackController,
} from '../../state/useStoryPlayback';
import { createDesktopStoryFixture } from '@evidence/desktop-testing/story';
import { StoryDrawer } from './StoryDrawer';

const setup = async ({
  empty = false,
  breach = false,
  noRules = false,
  withDeadline = true,
  aiConfigured = true,
  script = false,
  onReview = undefined as
    | ((focus: StoryReviewFocus) => Promise<boolean>)
    | undefined,
  onReviewRequest = undefined as
    | ((request: StoryReviewRequest) => void)
    | undefined,
  onOpenVariation = undefined as ((id: string) => void) | undefined,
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
  api.story.load = vi.fn(async ({ document, preferredFlowId }) => {
    const branches = document
      ? resolveStoryTraces(document).filter((s) => s.kind === 'breach_branch')
      : [];
    const flows = empty ? [] : [flow, ...branches];
    const selected =
      flows.find((s) => s.flowId === preferredFlowId) ?? flows[0];
    const review =
      script && document
        ? projectModelStories(document, { targetFlowId: selected?.flowId })
            .selected?.projection
        : undefined;
    return {
      snapshotId: crypto.randomUUID(),
      flows,
      ...(selected && {
        selected: {
          flow: selected,
          projection: {
            ...projectStoryFacts(selected, document),
            disputes: review?.disputes,
            variations: review?.variations,
          },
        },
      }),
    };
  });
  const document = empty ? createEmptyDomainModel() : model;
  if (!withDeadline)
    for (const entity of document.entities)
      if (entity.kind === 'fulfillment_request')
        entity.attributes = entity.attributes?.filter(
          (attr) => attr.timeRole !== 'deadline',
        );
  if (noRules) document.rules = [];
  if (breach) {
    document.rules.push({
      ...document.rules[0]!,
      id: 'rule.late',
      label: '逾期未交付',
      kind: 'breach',
      trigger: {
        event: 'on_deadline',
        subjectRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      },
      bindings: {
        request: { ref: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
        now: { type: 'timestamp' },
      },
      expression: 'now > request.expired_at',
    });
  }
  const onOpenBranchEntity = vi.fn();
  const onDiscussWhatIf = vi.fn();
  const onConfigureAi = vi.fn();
  const onGapSlot = vi.fn();
  const onRehearsalPrefix = vi.fn();
  const Harness = () => {
    const [liveDocument, setLiveDocument] = useState(document);
    const playback = useStoryPlayback({
      api: window.evidenceAPI.story,
      rootPath: '/models/test',
      document: liveDocument,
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
          playback={drawerPlayback(playback)}
          aiConfigured={aiConfigured}
          onConfigureAi={onConfigureAi}
          onOpenBranchEntity={onOpenBranchEntity}
          onDiscussWhatIf={onDiscussWhatIf}
          onGapSlot={onGapSlot}
          onRehearsalPrefix={onRehearsalPrefix}
          mode={script ? 'script' : 'playback'}
          engineering={!script}
          onReview={onReview}
          onReviewDispute={(id, status) =>
            setLiveDocument(
              (current) =>
                executeOperator(current, {
                  operator: 'review_dispute',
                  input: { id, status },
                }).document,
            )
          }
          onReviewRequest={onReviewRequest}
          onOpenVariation={onOpenVariation}
        />
      </>
    );
  };
  render(<Harness />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY);
  });
  return {
    flow,
    onDiscussWhatIf,
    onConfigureAi,
    onGapSlot,
    onRehearsalPrefix,
  };
};
afterEach(() => {
  vi.useRealTimers();
});

describe('StoryDrawer', () => {
  it('shows the flow title and progress without tabs or dispute chrome for a historical story', async () => {
    await setup({ script: true });

    expect(screen.getByRole('heading', { name: '采购履约流' })).toBeVisible();
    expect(screen.getByText(/\d\/3 步已齐备/)).toBeVisible();
    expect(screen.queryByLabelText('业务检查器')).toBeNull();
    expect(
      screen.queryByText(/争议待举证核对|这条业务流尚无争议考题/),
    ).toBeNull();
  });

  it('discloses unresolved proof inline and removes the banner after accepting the last dispute', async () => {
    const model = createDesktopStoryFixture();
    const story = model.stories[0]!;
    const step = story.steps[0]!;
    model.disputes = [
      {
        type: 'dispute_playback',
        id: 'dispute.signing',
        title: '核对采购协议签署时点',
        challengerRole: '财务',
        claim: '签署时间与协议不一致。',
        evidenceChain: [
          {
            stepRef: { storyId: story.id, stepId: step.id },
            evidenceLabel: '采购协议签署时点',
            proofField: 'asOf',
            explanation: '以采购协议为准。',
          },
        ],
        verdict: '依据原始单据核对。',
        status: 'pending_review',
      },
    ];
    await setup({ script: true, model });

    const summary = screen.getByText('1 项争议待举证核对').closest('summary')!;
    expect(summary.parentElement).not.toHaveAttribute('open');
    expect(
      screen.getByText('签署时间与协议不一致。', { exact: false }),
    ).not.toBeVisible();
    fireEvent.click(summary);
    expect(summary.parentElement).toHaveAttribute('open');
    expect(
      screen.getByRole('button', { name: '采购协议签署时点' }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '确认举证' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY);
    });
    expect(summary).not.toBeInTheDocument();
    expect(screen.queryByText('这条业务流尚无争议考题。')).toBeNull();
  });

  it('discloses variation actions after the script and opens existing examples', async () => {
    const onReviewRequest = vi.fn();
    const onOpenVariation = vi.fn();
    const model = createDesktopStoryFixture();
    const story = model.stories[0]!;
    model.stories.push({
      ...story,
      id: 'alternate-example',
      title: '先询价后签约',
      tags: [`variation:${story.id}`],
    });
    await setup({ script: true, model, onReviewRequest, onOpenVariation });

    const summary = screen.getByText('+ 探索第二例子 / 变化点');
    expect(within(summary).getByText('1')).toBeVisible();
    expect(summary.parentElement).not.toHaveAttribute('open');
    expect(screen.getByText('加入签约前的协商')).not.toBeVisible();
    fireEvent.click(summary);
    fireEvent.click(screen.getByRole('button', { name: '先询价后签约' }));
    expect(onOpenVariation).toHaveBeenCalledWith('alternate-example');
    fireEvent.click(screen.getByRole('button', { name: '加入签约前的协商' }));
    fireEvent.click(screen.getByRole('button', { name: '换一种履约方式' }));
    expect(onReviewRequest.mock.calls).toEqual([
      [{ kind: 'variation', storyId: story.id, variationKind: 'pre_contract' }],
      [
        {
          kind: 'variation',
          storyId: story.id,
          variationKind: 'roleify_and_invert_dependency',
        },
      ],
    ]);
  });

  it('focuses the blocking step and sends its specific gap as a spatial pointer', async () => {
    const flow = storyFlow();
    const slot = {
      slotId: 'step-2-spec',
      stepSequence: 2,
      entityId: flow.steps[1]!.entityId,
      kind: 'missing_time_attribute' as const,
      category: 'modeling' as const,
      label: '补齐标准时间属性',
      suggestedPrompt: '请澄清业务时间属性定义',
    };
    const { onGapSlot } = await setup({
      initialFlow: {
        ...flow,
        steps: flow.steps.map((step) => ({
          ...step,
          acceptanceStatus:
            step.sequence === 1
              ? 'compiled'
              : step.sequence === 2
                ? 'frontier'
                : 'waiting_upstream',
        })),
        prefixProgress: {
          compiledCount: 1,
          totalCount: 3,
          frontierStepSequence: 2,
          frontierCategory: 'modeling',
          modelingReadyPrefixLength: 1,
        },
        gapSlots: [
          slot,
          {
            ...slot,
            slotId: 'clock',
            kind: 'missing_as_of',
            category: 'example',
            label: '设定演练时点',
          },
        ],
      },
    });
    expect(screen.getByText('已验收 1/3 步')).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: '聚焦澄清前沿（第 2 步）' }),
    );
    expect(screen.getByText('澄清前沿', { exact: true })).toBeVisible();
    const receipt = within(screen.getByRole('article', { name: '业务单据' }));
    const clarify = receipt.getByRole('button', {
      name: '补齐标准时间属性 · 澄清',
    });
    const rehearse = receipt.getByRole('button', {
      name: '设定演练时点 · 拟定示例',
    });
    expect(
      clarify.compareDocumentPosition(rehearse) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(rehearse).toBeEnabled();
    fireEvent.click(rehearse);
    expect(onGapSlot).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'example' }),
    );
    onGapSlot.mockClear();
    fireEvent.click(clarify);
    expect(onGapSlot).toHaveBeenCalledExactlyOnceWith(slot);
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(screen.getByText(/自身已齐备，待前序第 2 步/)).toBeVisible();
  });
  it('proposes the whole ready rehearsal range without jumping to a step', async () => {
    const flow = storyFlow();
    const { onRehearsalPrefix } = await setup({
      initialFlow: {
        ...flow,
        prefixProgress: {
          compiledCount: 1,
          totalCount: 3,
          frontierStepSequence: 2,
          frontierCategory: 'example',
          modelingReadyPrefixLength: 3,
          rehearsalRange: { fromStep: 2, toStep: 3 },
        },
      },
    });
    fireEvent.click(
      screen.getByRole('button', { name: '拟定演练数据（至第 3 步）' }),
    );
    expect(onRehearsalPrefix).toHaveBeenCalledExactlyOnceWith({
      flowId: flow.flowId,
      fromStep: 2,
      toStep: 3,
    });
    expect(screen.getByText('第 1 / 3 步')).toBeVisible();
  });

  it('keeps the current narrative, document and canvas target in sync', async () => {
    const model = createDesktopStoryFixture();
    const confirmation = storyFlow().steps[2]!;
    model.entities.push({
      type: 'entity',
      id: 'receipt-role',
      key: 'role.receipt',
      contextRef: model.manifest.entryContextRefs[0]!,
      category: 'role',
      kind: 'evidence',
      name: 'Receipt',
      label: '验收凭据',
    });
    model.relationships.push({
      type: 'relationship',
      id: 'receipt-role-binding',
      kind: 'plays_role',
      label: '作为验收凭据',
      sourceRef: confirmation.entityId,
      targetRef: 'receipt-role',
    });
    const { flow } = await setup({ model });
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(
      screen.queryByRole('button', { name: '技术验证与规则求值' }),
    ).toBeNull();
    expect(
      screen.queryByRole('heading', { name: '如果这一步没按约定发生？' }),
    ).toBeNull();
    expect(screen.queryByRole('form', { name: '固化违约分支' })).toBeNull();
    expect(screen.getByRole('article', { name: '本幕叙事' })).toHaveTextContent(
      '2026年11月11日 08:00 UTC，采购方向供应方签署《采购协议》。',
    );
    const next = screen.getByRole('button', { name: /下一步/ });
    fireEvent.click(next);
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    expect(screen.getByText('2026年11月11日 08:00 UTC')).toHaveAttribute(
      'datetime',
      flow.steps[1]!.asOf,
    );
    expect(
      screen.getByRole('heading', {
        name: /^供应方（供应方企业） 发起 《交付请求》 接收方：\s*采购方（采购方企业）$/,
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole('region', { name: '前置检查与归属确认' }),
    ).toBeNull();
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付请求',
    );
    fireEvent.click(next);
    expect(
      screen.getByRole('heading', {
        name: /^采购方（采购方企业） 确认 《交付确认》 接收方：\s*供应方（供应方企业）$/,
      }),
    ).toBeVisible();
    expect(
      within(screen.getByRole('article', { name: '业务单据' })).getByRole(
        'heading',
        { name: /扮演《验收凭据》/ },
      ),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: /模型定义/ })).toBeNull();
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
      screen.queryByRole('region', { name: '如果这一步没按约定发生？' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    fireEvent.click(screen.getByRole('button', { name: /^放映「/ }));
    expect(onPlayBranch).toHaveBeenCalledExactlyOnceWith(
      branch.flowId,
      branch.steps[2],
    );
  });

  it('dispatches the selected What-If trigger to the shared conversation', async () => {
    const { onDiscussWhatIf } = await setup({ noRules: true });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    const sandbox = within(
      screen.getByRole('region', { name: '如果这一步没按约定发生？' }),
    );
    const late = sandbox.getByRole('button', {
      name: /^超时后才/,
      pressed: false,
    });
    expect(late).toHaveAccessibleDescription(/之后才提交《交付确认》/);
    fireEvent.click(late);
    expect(late).toHaveAttribute('aria-pressed', 'true');
    const discuss = screen.getByRole('button', {
      name: '和 AI 一起续写异常分支',
    });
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

  it('keeps a submitted-only receipt compact and distinguishes an empty draft receipt', async () => {
    const flow = storyFlow();
    await setup({
      withDeadline: false,
      initialFlow: {
        ...flow,
        steps: flow.steps.map((s, i) => ({
          ...s,
          values: i === 0 ? { ref: 'CT-088', signed_at: s.asOf } : {},
        })),
      },
    });
    const receipt = () =>
      within(screen.getByRole('article', { name: '业务单据' }));
    expect(
      receipt().getByRole('heading', { name: /《采购协议》\s*· CT-088/u }),
    ).toBeVisible();
    expect(receipt().getByText('已签署')).toBeVisible();
    expect(receipt().getByRole('term')).toHaveTextContent('签署时间');
    expect(
      receipt().queryByRole('heading', { name: /本次提交内容|系统自动核定/ }),
    ).toBeNull();
    expect(screen.queryByRole('note', { name: '违约处置分支说明' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    expect(receipt().getByText('尚无示例填报明细。')).toBeVisible();
  });

  it('collapses only the system values of the current receipt', async () => {
    const model = createDesktopStoryFixture();
    const flow = storyFlow();
    const contract = model.entities.find(
      (e) => e.id === flow.steps[0]!.entityId,
    )!;
    for (const step of flow.steps.slice(1)) {
      model.entities
        .find((e) => e.id === step.entityId)!
        .attributes!.push({
          name: 'amount',
          label: '合同金额',
          meaning: '本合同约定的金额',
          valueType: 'int',
          source: {
            kind: 'reference',
            entityRef: contract.id,
            attribute: 'amount',
          },
        });
    }
    await setup({ model });
    const next = screen.getByRole('button', { name: '下一步' });
    fireEvent.click(next);
    const card = within(screen.getByRole('article', { name: '业务单据' }));
    expect(
      card.getByRole('heading', { name: '本次提交内容（供应方填报）' }),
    ).toBeVisible();
    expect(
      card.getByRole('heading', { name: '系统自动核定 / 带出（1 项）' }),
    ).toBeVisible();
    fireEvent.click(
      card.getByRole('button', { name: '查看合同金额的数值来源' }),
    );
    expect(screen.getByText('引自《采购协议》')).toBeVisible();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    fireEvent.click(card.getByRole('button', { name: '收起', expanded: true }));
    expect(card.queryByText('合同金额')).toBeNull();
    expect(card.getByText('截止时间')).toBeVisible();
    fireEvent.click(
      card.getByRole('button', { name: '展开核对', expanded: false }),
    );
    expect(card.getByText('合同金额')).toBeVisible();
    fireEvent.click(card.getByRole('button', { name: '收起' }));
    fireEvent.click(next);
    expect(
      within(screen.getByRole('article', { name: '业务单据' })).getByRole(
        'button',
        { name: '查看合同金额的数值来源' },
      ),
    ).toBeVisible();
  });

  it('does not offer a question on the contract and jumps to a fulfillment step', async () => {
    const { onDiscussWhatIf } = await setup();
    expect(screen.getByText(/想推演对应履约的异常？/)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '和 AI 一起续写异常分支' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '前往《交付请求》' }));
    expect(
      screen.getByRole('heading', { name: '如果这一步没按约定发生？' }),
    ).toHaveFocus();
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    expect(onDiscussWhatIf).not.toHaveBeenCalled();
  });

  it('shows What-If on the request and returns focus there from the confirmation', async () => {
    const { onDiscussWhatIf } = await setup();
    const next = screen.getByRole('button', { name: /下一步/ });
    fireEvent.click(next);
    const sandbox = within(
      screen.getByRole('region', { name: '如果这一步没按约定发生？' }),
    );
    expect(sandbox.getByRole('button', { name: /^到期仍未/ })).toBeVisible();
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    fireEvent.click(next);
    expect(screen.getByText(/想推演对应履约的异常？/)).toBeVisible();
    expect(
      screen.queryByRole('button', { name: '和 AI 一起续写异常分支' }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '前往《交付请求》' }));
    expect(
      screen.getByRole('heading', { name: '如果这一步没按约定发生？' }),
    ).toHaveFocus();
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    expect(screen.getByRole('button', { name: /^到期仍未/ })).toBeVisible();
    expect(onDiscussWhatIf).not.toHaveBeenCalled();
  });

  it('opens an unselected request for discussion and toggles a chosen hypothesis back to normal', async () => {
    const { onDiscussWhatIf } = await setup();
    fireEvent.click(screen.getByRole('button', { name: '前往《交付请求》' }));
    const panel = screen.getByRole('region', {
      name: '如果这一步没按约定发生？',
    });
    expect(panel).toHaveClass('bg-surface');
    fireEvent.click(
      within(panel).getByRole('button', { name: '和 AI 一起续写异常分支' }),
    );
    expect(onDiscussWhatIf).toHaveBeenCalledExactlyOnceWith({
      kind: 'what_if',
      flowId: 'procurement',
      storyId: 'procurement',
      stepId: 'step-2',
      entityId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    });
    const card = within(panel).getByRole('button', { name: /^到期仍未/ });
    fireEvent.click(card);
    expect(panel).toHaveClass('bg-warning-subtle');
    expect(
      within(panel).getByRole('button', { name: '恢复正常流' }),
    ).toBeVisible();
    fireEvent.click(card);
    expect(card).toHaveAttribute('aria-pressed', 'false');
    expect(panel).toHaveClass('bg-surface');
    expect(
      within(panel).queryByRole('heading', { name: '后续故事中断' }),
    ).toBeNull();
    expect(screen.getByRole('button', { name: '下一步' })).toBeEnabled();
    fireEvent.click(card);
    fireEvent.click(within(panel).getByRole('button', { name: '恢复正常流' }));
    expect(card).toHaveAttribute('aria-pressed', 'false');
    expect(
      within(panel).getByRole('heading', { name: '如果这一步没按约定发生？' }),
    ).toHaveFocus();
  });

  it('starts discussion without a deterministic trigger and pauses playback', async () => {
    const { onDiscussWhatIf } = await setup({
      withDeadline: false,
    });
    fireEvent.click(screen.getByRole('button', { name: '前往《交付请求》' }));
    expect(screen.getByText(/可以直接描述一种业务意外/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: '自动播放' }));
    expect(screen.getByRole('button', { name: '暂停播放' })).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: '和 AI 一起续写异常分支' }),
    );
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
    fireEvent.click(screen.getByRole('button', { name: '前往《交付请求》' }));
    expect(
      drawer.getByText(/配置大模型后，即可和 AI 一起续写异常分支/),
    ).toBeVisible();
    expect(
      drawer.queryByRole('button', { name: '和 AI 一起续写异常分支' }),
    ).toBeNull();
    expect(drawer.queryByRole('button', { name: /手动登记/ })).toBeNull();
    fireEvent.click(drawer.getByRole('button', { name: '配置大模型' }));
    expect(onConfigureAi).toHaveBeenCalledOnce();
  });

  it('shows the interrupted story even when the current facts cannot decide every rule', async () => {
    const model = createDesktopStoryFixture();
    const rule = model.rules[0]!;
    rule.bindings.contract = { ref: '35f8cb1d-50ea-5a11-a3d0-20b967bfd12a' };
    rule.expression = 'contract.signed_at <= request.expired_at';
    await setup({ model, aiConfigured: false });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    fireEvent.click(screen.getByRole('button', { name: /^超时后才/ }));
    expect(
      screen.getByRole('region', { name: '后续故事中断' }),
    ).toHaveTextContent('第 3 步 · 交付确认');
    expect(screen.queryByText(rule.label)).toBeNull();
    expect(screen.getByRole('button', { name: /下一步/ })).toBeDisabled();
  });

  it('reopens the agreed handoff from an offline trigger and keeps its inherited anchor read-only', async () => {
    const model = createDesktopStoryFixture();
    model.stories[0]!.steps[1]!.values.expired_at = '2026-11-11T18:00:00+08:00';
    const { document } = executeOperator(model, {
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
    });
    await setup({
      model: structuredClone(document),
      breach: true,
      aiConfigured: false,
    });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    expect(
      screen.getByRole('button', { name: /^到期仍未/, pressed: false }),
    ).toBeVisible();
    const agreement = within(
      screen.getByRole('region', { name: '已约定的异常处置' }),
    );
    expect(agreement.getByText(/未按期交付.*仲裁移交凭证/)).toBeVisible();
    fireEvent.click(
      agreement.getByRole('button', { name: '放映「仲裁移交凭证」' }),
    );
    await act(async () => vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY));
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(
      screen.getByRole('note', { name: '违约处置分支说明' }),
    ).toHaveTextContent('由第 2 步《交付请求》触发');
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '· 违约处置',
    );
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '仲裁移交凭证',
    );
    const drawer = screen.getByRole('region', { name: '业务故事' });
    expect(drawer).toHaveClass('bg-background');
    const summary = screen.getByText('前置已达成事实');
    expect(summary.closest('details')).toHaveClass('bg-surface');
    expect(summary.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(summary);
    expect(
      within(summary.closest('details')!).getByText(/采购履约流.*交付请求/),
    ).toBeVisible();
    expect(screen.getByText('第 1 / 1 步')).toBeVisible();
    expect(screen.getByText(/想推演对应履约的异常？/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /前往《交付请求/ }));
    await act(async () => vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY));
    expect(screen.getByText('第 2 / 3 步')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /^到期仍未/ }));
    expect(screen.getByRole('heading', { name: '后续故事中断' })).toBeVisible();
    expect(screen.queryByRole('form', { name: '固化违约分支' })).toBeNull();
  });

  it('submits the visible script steps as one comment batch and clears it on success', async () => {
    const onReview = vi.fn(async () => true);
    const { flow } = await setup({ script: true, onReview });
    const summaries = screen
      .getAllByRole('button', { expanded: false })
      .filter((button) => button.parentElement?.matches('[data-story-step]'));
    expect(summaries).toHaveLength(flow.steps.length - 1);
    expect(screen.getAllByRole('article', { name: '业务单据' })).toHaveLength(
      1,
    );
    for (const [index, text] of ['核对签约时间', '延长交付期限'].entries()) {
      if (index > 0) fireEvent.click(summaries[index - 1]);
      expect(screen.getAllByRole('article', { name: '业务单据' })).toHaveLength(
        1,
      );
      fireEvent.click(screen.getByRole('button', { name: '添加修改意见' }));
      fireEvent.change(screen.getByRole('textbox'), {
        target: { value: text },
      });
      fireEvent.click(screen.getByRole('button', { name: '保存批注' }));
    }
    await act(async () =>
      fireEvent.click(
        screen.getByRole('button', { name: '一次性提交给 AI 修订' }),
      ),
    );
    expect(onReview).toHaveBeenCalledExactlyOnceWith({
      flowId: flow.flowId,
      comments: [
        expect.objectContaining({ stepSequence: 1, comment: '核对签约时间' }),
        expect.objectContaining({ stepSequence: 2, comment: '延长交付期限' }),
      ],
    });
    expect(screen.queryByText('已收集 2 条修改意见')).toBeNull();
  });

  it('only offers scene actions once a story has steps', async () => {
    await setup({ empty: true });
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(screen.queryByRole('article', { name: '本幕叙事' })).toBeNull();
  });
});

it('keeps the receipt visible with the acts closed and jumps to another instance when opened', async () => {
  const flow = storyFlow();
  await setup({
    initialFlow: {
      ...flow,
      journey: true,
      steps: flow.steps.map((step, index) =>
        index < 2
          ? {
              ...step,
              ref: `sub${index + 1}#${step.stepId}`,
              prerequisiteAlias: `sub${index + 1}`,
              origin: 'prerequisite',
            }
          : step,
      ),
    },
  });
  const summary = screen.getByText(/第 1\/3 幕 .*\[sub1\]/u);
  expect(summary.closest('details')).not.toHaveAttribute('open');
  expect(screen.getByRole('article', { name: '业务单据' })).toBeVisible();
  fireEvent.click(summary);
  expect(summary.closest('details')).toHaveAttribute('open');
  const actButton = screen.getByRole('button', { name: /sub2.*1 步/u });
  fireEvent.click(actButton);
  expect(actButton).toHaveAttribute('aria-current', 'step');
  expect(summary).toHaveTextContent(/第 2\/3 幕 .*\[sub2\]/u);
  expect(
    screen.getAllByText('sub2').filter((element) => element.closest('header')),
  ).toHaveLength(1);
});

it('labels a reusable fragment on its receipt', async () => {
  const flow = storyFlow();
  await setup({
    initialFlow: {
      ...flow,
      steps: flow.steps.map((step) => ({
        ...step,
        acceptanceStatus: 'fragment',
      })),
    },
  });
  expect(screen.getByText('可复用片段')).toBeVisible();
  expect(screen.queryByText('等待前序')).toBeNull();
});
