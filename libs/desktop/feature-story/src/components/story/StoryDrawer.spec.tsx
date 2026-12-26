import type { StoryReviewRequest } from '@evidence/model-session/story-review';
import type { StoryReviewFocus } from '@evidence/desktop-contracts/agentIpc';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, assert, describe, expect, it, vi } from 'vitest';
import { useMemo, useState } from 'react';
import { createEmptyDomainModel } from '@evidence/schema';
import { executeOperator } from '@evidence/model-session';
import {
  createDomainGraph,
  projectModelStories,
  projectStoryFacts,
  resolveStoryTraces,
  type FlowScenarioTrace,
  type StoryFlowAnalysis,
} from '@evidence/model-core';
import { installDesktopApi } from '@evidence/desktop-testing/desktopApi';
import {
  storyFlow,
  createDesktopStoryFixture,
  deliveryTimeoutRule,
} from '@evidence/desktop-testing/story';
import {
  useStoryPlayback,
  type StoryPlaybackController,
  type StoryPlaybackOptions,
} from '../../state/useStoryPlayback';
import { STORY_REFRESH_DELAY } from '../../state/storyQueries';
import { storyQueryTestProvider } from '../../../test-support/storyQueryProvider';
import { StoryDrawer } from './StoryDrawer';
import { STORY_REHEARSAL_INTERVAL } from '../../state/useStoryRehearsal';
import {
  useStoryReviewComments,
  type StageStoryComments,
  type ValidateComments,
} from '../../state/useStoryReviewComments';
import { StepEngineeringXRay } from './StepEngineeringXRay';

const setup = async ({
  empty = false,
  noRules = false,
  withDeadline = true,
  aiConfigured = true,
  engineering = false,
  onReview = undefined as
    | ((focus: StoryReviewFocus) => Promise<boolean>)
    | undefined,
  onStageComments = undefined as StageStoryComments | undefined,
  onViewConcept = undefined as React.ComponentProps<
    typeof StoryDrawer
  >['onViewConcept'],
  validateComments = ((focus) => ({ focus, invalid: [] })) as ValidateComments,
  onLocateComment = undefined as React.ComponentProps<
    typeof StoryDrawer
  >['onLocateComment'],
  commentListPosition = undefined as React.ComponentProps<
    typeof StoryDrawer
  >['commentListPosition'],
  onReviewRequest = undefined as
    | ((request: StoryReviewRequest) => void)
    | undefined,
  model = createDesktopStoryFixture(),
  initialFlow = storyFlow(),
  initialAnalysis = undefined as StoryPlaybackOptions['analysis'],
  drawerPlayback = (playback: StoryPlaybackController) => playback,
} = {}) => {
  vi.useFakeTimers();
  const flow = {
    ...initialFlow,
    steps: initialFlow.steps.map((step) => {
      const values = { ...step.values };
      if (step.entityKind === 'fulfillment_confirmation')
        values.confirmed_at = step.asOf;
      if (step.entityKind === 'fulfillment_request') {
        if (withDeadline) values.expired_at = '2026-11-11T18:00:00+08:00';
        else delete values.expired_at;
      }
      return { ...step, values };
    }),
  };
  const document = empty ? createEmptyDomainModel() : model;
  let source = document;
  let flows: readonly FlowScenarioTrace[] = [];
  const api = installDesktopApi({
    storySource: () => ({ document: source, flows }),
  });
  api.story.read = vi.fn(async ({ flowId }) => {
    const selected = flows.find((trace) => trace.flowId === flowId);
    if (!selected) throw Error('STORY_NOT_FOUND');
    const review = projectModelStories(source, {
      targetFlowId: flowId,
    }).selected?.projection;
    return {
      flow: selected,
      projection: {
        ...projectStoryFacts(selected, source),
        disputes: review?.disputes,
        variations: review?.variations,
      },
    };
  });
  if (!withDeadline)
    for (const entity of document.entities)
      if (entity.kind === 'fulfillment_request')
        entity.attributes = entity.attributes?.filter(
          (attr) => attr.timeRole !== 'deadline',
        );
  if (noRules) document.rules = [];
  const onOpenBranchEntity = vi.fn();
  const onDiscussWhatIf = vi.fn();
  const onConfigureAi = vi.fn();
  const onGapSlot = vi.fn();
  const onRehearsalPrefix = vi.fn();
  const Harness = ({
    analysis,
  }: {
    analysis?: StoryPlaybackOptions['analysis'];
  }) => {
    const [{ liveDocument, revision }, setLiveModel] = useState({
      liveDocument: document,
      revision: 0,
    });
    source = liveDocument;
    flows = useMemo(
      () =>
        empty
          ? []
          : [
              flow,
              ...resolveStoryTraces(liveDocument).filter(
                (trace) => trace.kind === 'breach_branch',
              ),
            ],
      [liveDocument],
    );
    const [lens, setLens] = useState(engineering);
    const reviewComments = useStoryReviewComments('drawer-test');
    const playback = useStoryPlayback({
      api: window.evidenceAPI.story,
      handle: 'drawer-test',
      rootPath: '/models/test',
      document: liveDocument,
      flows,
      analysis,
      revision,
      enabled: true,
    });
    return (
      <>
        <button onClick={() => setLens(!lens)}>切换视角</button>
        <StoryDrawer
          reviewComments={reviewComments}
          flowTitle={
            flows.find(({ flowId }) => flowId === playback.activeFlowId)
              ?.flowTitle
          }
          playback={drawerPlayback(playback)}
          aiConfigured={aiConfigured}
          onConfigureAi={onConfigureAi}
          onOpenBranchEntity={onOpenBranchEntity}
          onDiscussWhatIf={onDiscussWhatIf}
          onGapSlot={onGapSlot}
          onRehearsalPrefix={onRehearsalPrefix}
          engineering={lens}
          onOpenEngineering={() => setLens(true)}
          onOpenBusiness={() => setLens(false)}
          renderEngineering={(scene, navigation) => (
            <StepEngineeringXRay
              scene={scene}
              graph={createDomainGraph(liveDocument)}
              inLens
              {...navigation}
            />
          )}
          onReview={onReview}
          onStageComments={onStageComments}
          onViewConcept={onViewConcept}
          validateComments={validateComments}
          onLocateComment={onLocateComment}
          commentListPosition={commentListPosition}
          onReviewDispute={(id, status) =>
            setLiveModel((current) => ({
              liveDocument: executeOperator(current.liveDocument, {
                operator: 'review_dispute',
                input: { id, status },
              }).document,
              revision: current.revision + 1,
            }))
          }
          onReviewRequest={onReviewRequest}
        />
      </>
    );
  };
  const view = render(<Harness analysis={initialAnalysis} />, {
    wrapper: storyQueryTestProvider(),
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY);
  });
  return {
    flow,
    read: api.story.read,
    updateAnalysis: (analysis: StoryPlaybackOptions['analysis']) =>
      view.rerender(<Harness analysis={analysis} />),
    onDiscussWhatIf,
    onConfigureAi,
    onGapSlot,
    onRehearsalPrefix,
  };
};
afterEach(() => {
  vi.useRealTimers();
});

const whatIfName = '如果违约或超时';
const showWhatIf = () =>
  fireEvent.click(
    screen.getByRole('button', { name: whatIfName, expanded: false }),
  );
const currentStep = () =>
  screen
    .getByRole('region', { name: '业务故事' })
    .querySelector('[aria-current="step"]');

describe('StoryDrawer', () => {
  it('pauses rehearsal when the glossary opens and waits for an explicit restart', async () => {
    const onViewConcept = vi.fn();
    const { flow } = await setup({ onViewConcept });
    const first = flow.steps[0]!;
    fireEvent.click(screen.getByRole('button', { name: '开始演练' }));
    expect(screen.getByRole('button', { name: '暂停演练' })).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', {
        name: `查词典 · 凭证示例 · ${first.entityLabel}`,
      }),
    );
    expect(onViewConcept).toHaveBeenCalledExactlyOnceWith(
      first.entityId,
      undefined,
      { flowId: flow.flowId, stepKey: first.ref },
    );
    expect(screen.getByRole('button', { name: '开始演练' })).toBeVisible();
    await act(async () =>
      vi.advanceTimersByTimeAsync(STORY_REHEARSAL_INTERVAL * 2),
    );
    expect(currentStep()).toHaveAttribute('data-story-step-key', first.ref);
  });

  it('cancels autoplay from the pause button and can explicitly resume', async () => {
    const { flow } = await setup();
    const transport = within(screen.getByRole('group', { name: '故事演练' }));
    fireEvent.click(transport.getByRole('button', { name: '开始演练' }));
    fireEvent.click(transport.getByRole('button', { name: '暂停演练' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STORY_REHEARSAL_INTERVAL * 2);
    });
    expect(currentStep()).toHaveAttribute(
      'data-story-step-key',
      flow.steps[0]!.ref,
    );

    fireEvent.click(transport.getByRole('button', { name: '开始演练' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STORY_REHEARSAL_INTERVAL);
    });
    expect(currentStep()).toHaveAttribute(
      'data-story-step-key',
      flow.steps[1]!.ref,
    );
  });

  it('shows historical story steps without implying unmeasured readiness', async () => {
    await setup({ engineering: false });

    expect(screen.getByRole('heading', { name: '采购履约流' })).toBeVisible();
    const timeline = screen.getByLabelText('故事阅读区');
    expect(
      Array.from(
        timeline.querySelectorAll('[data-story-step-index]'),
        (marker) => marker.textContent,
      ),
    ).toEqual(['01', '02', '03']);
    expect(
      timeline.querySelectorAll('[data-story-step] [data-story-step-index]'),
    ).toHaveLength(0);
    expect(screen.getByText('示例就绪状态未知')).toBeVisible();
    expect(screen.queryByText('已编译', { exact: false })).toBeNull();
    expect(screen.queryByLabelText('业务检查器')).toBeNull();
    expect(
      screen.queryByText(/争议待举证核对|这条业务流尚无争议考题/),
    ).toBeNull();
  });

  it('reads and navigates while analysis is pending, then updates the same body and draft', async () => {
    const { flow, read, updateAnalysis } = await setup({
      initialAnalysis: { kind: 'pending' },
    });
    expect(screen.getByText('正在分析示例就绪状态…')).toBeVisible();
    expect(currentStep()).toHaveAttribute(
      'data-story-step-key',
      flow.steps[0]!.ref,
    );
    expect(screen.queryByRole('button', { name: /补全前/ })).toBeNull();
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: '下一步' })),
    );
    const step = currentStep();
    expect(step).toHaveAttribute('data-story-step-key', flow.steps[1]?.ref);
    fireEvent.click(screen.getByRole('button', { name: '添加修改意见' }));
    const draft = screen.getByRole('textbox');
    fireEvent.change(draft, { target: { value: '请核对交付期限' } });
    const reading = screen.getByLabelText('故事阅读区');
    reading.scrollTop = 42;
    fireEvent.scroll(reading);
    expect(draft).toHaveFocus();

    updateAnalysis({
      kind: 'ready',
      flows: [
        {
          flowId: flow.flowId,
          prefixProgress: {
            compiledCount: 1,
            totalCount: 3,
            modelingReadyPrefixLength: 3,
            rehearsalRange: { fromStep: 2, toStep: 3 },
          },
          gapSlots: [],
          steps: [],
        },
      ],
    });
    expect(
      screen.getByRole('button', { name: '补全前 3 步示例单据' }),
    ).toBeEnabled();
    expect(read).toHaveBeenCalledOnce();
    expect(currentStep()).toBe(step);
    expect(reading.scrollTop).toBe(42);
    expect(draft).toHaveFocus();
    expect(draft).toHaveValue('请核对交付期限');
  });

  it('keeps navigating when analysis fails and retries analysis without reading the body again', async () => {
    const retry = vi.fn();
    const { flow, read } = await setup({
      initialAnalysis: { kind: 'error', message: '交付分析暂不可用', retry },
    });
    expect(screen.getByText('示例就绪分析失败')).toBeVisible();
    expect(screen.queryByText('示例就绪状态未知')).toBeNull();
    expect(screen.queryByRole('button', { name: /补全前/ })).toBeNull();
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: '下一步' })),
    );
    expect(currentStep()).toHaveAttribute(
      'data-story-step-key',
      flow.steps[1]!.ref,
    );
    fireEvent.click(screen.getByRole('button', { name: '重试就绪分析' }));
    expect(retry).toHaveBeenCalledOnce();
    expect(read).toHaveBeenCalledOnce();
  });

  it('D4 discloses unresolved proof inline and keeps the accepted dispute readable', async () => {
    const model = createDesktopStoryFixture();
    const story = model.stories[0]!;
    const step = story.steps[1]!;
    model.disputes = [
      {
        type: 'dispute_playback',
        id: 'dispute.signing',
        title: '核对交付请求提交时点',
        challengerRole: '财务',
        claim: '提交时间与记录不一致。',
        evidenceChain: [
          {
            stepRef: { storyId: story.id, stepId: step.id },
            evidenceLabel: '交付请求提交时点',
            proofField: 'asOf',
            explanation: '以采购协议为准。',
          },
        ],
        verdict: '依据原始单据核对。',
        status: 'pending_review',
      },
    ];
    await setup({ engineering: false, model });

    expect(
      screen.queryByText('提交时间与记录不一致。', { exact: false }),
    ).toBeNull();
    const toggle = document.querySelector<HTMLElement>(
      '[data-story-step="2"] [data-story-step-toggle]',
    )!;
    fireEvent.click(toggle);
    await act(async () => vi.advanceTimersByTimeAsync(20));
    expect(currentStep()).toHaveAttribute('data-story-step', '2');
    expect(
      within(currentStep() as HTMLElement).getByRole('button', {
        name: '交付请求提交时点',
      }),
    ).toBeVisible();
    const proof = screen
      .getByRole('button', { name: '交付请求提交时点' })
      .closest('li');
    expect(proof).toHaveTextContent(/年\d+月\d+日 .+ UTC/u);
    fireEvent.click(screen.getByRole('button', { name: '确认举证' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(STORY_REFRESH_DELAY);
    });
    expect(screen.getByText('举证已确认')).toBeVisible();
    expect(screen.queryByText('这条业务流尚无争议考题。')).toBeNull();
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
    const gapSlots = [
      slot,
      {
        ...slot,
        slotId: 'clock',
        kind: 'missing_as_of',
        category: 'example',
        label: '设定演练时点',
      },
    ] as const;
    const analysis: StoryFlowAnalysis = {
      flowId: flow.flowId,
      prefixProgress: {
        compiledCount: 1,
        totalCount: 3,
        frontierStepSequence: 2,
        frontierCategory: 'modeling',
        modelingReadyPrefixLength: 1,
      },
      gapSlots,
      steps: flow.steps.map(({ ref, sequence }) => ({
        stepRef: ref,
        acceptanceStatus:
          sequence === 1
            ? 'compiled'
            : sequence === 2
              ? 'frontier'
              : 'waiting_upstream',
        gapSlots: sequence === 2 ? gapSlots : [],
      })),
    };
    const { onGapSlot } = await setup({
      initialAnalysis: { kind: 'ready', flows: [analysis] },
    });
    expect(screen.getByText('已编译', { exact: false })).toHaveTextContent(
      '已编译 1/3 步',
    );
    fireEvent.click(
      screen.getByRole('button', { name: '聚焦待补充（第 2 步）' }),
    );
    expect(
      within(currentStep() as HTMLElement).getByText('待补充', { exact: true }),
    ).toBeVisible();
    const receipt = within(screen.getByRole('article', { name: '业务单据' }));
    const clarify = screen.getByRole('button', {
      name: '补齐标准时间属性 · 澄清',
    });
    const rehearse = receipt.getByRole('button', {
      name: '设定演练时点 · 拟定示例',
    });
    expect(
      clarify.compareDocumentPosition(rehearse) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(rehearse).toBeDisabled();
    expect(receipt.getByText('该步骤尚不在可补全示例的范围内。')).toBeVisible();
    fireEvent.click(clarify);
    expect(onGapSlot).toHaveBeenCalledExactlyOnceWith(slot);
    await act(async () => vi.advanceTimersByTimeAsync(20));
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: '下一步' })),
    );
    expect(screen.getByText(/本步已就绪，等待前序第 2 步/)).toBeVisible();
  });
  it('proposes the whole ready rehearsal range without jumping to a step', async () => {
    const flow = storyFlow();
    const { onRehearsalPrefix } = await setup({
      initialAnalysis: {
        kind: 'ready',
        flows: [
          {
            flowId: flow.flowId,
            prefixProgress: {
              compiledCount: 1,
              totalCount: 3,
              frontierStepSequence: 2,
              frontierCategory: 'example',
              modelingReadyPrefixLength: 3,
              rehearsalRange: { fromStep: 2, toStep: 3 },
            },
            gapSlots: [],
            steps: [],
          },
        ],
      },
    });
    fireEvent.click(
      screen.getByRole('button', { name: '补全前 3 步示例单据' }),
    );
    expect(onRehearsalPrefix).toHaveBeenCalledExactlyOnceWith({
      flowId: flow.flowId,
      fromStep: 2,
      toStep: 3,
    });
    expect(currentStep()).toHaveAttribute('data-story-step', '1');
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
      screen.getByRole('heading', { name: '如果违约或超时' }),
    ).toBeVisible();
    expect(screen.queryByRole('form', { name: '固化违约分支' })).toBeNull();
    expect(screen.getByRole('article', { name: '本幕叙事' })).toHaveTextContent(
      '采购方向供应方签署《采购协议》。',
    );
    expect(
      within(currentStep() as HTMLElement).getByRole('button', {
        name: '2026年11月11日 08:00 UTC',
      }),
    ).toBeVisible();
    const next = screen.getByRole('button', { name: /下一步/ });
    await act(async () => fireEvent.click(next));
    expect(currentStep()).toHaveAttribute('data-story-step', '2');
    expect(currentStep()?.querySelector('time')).toHaveAttribute(
      'datetime',
      flow.steps[1]!.asOf,
    );
    expect(
      screen.getByRole('button', {
        name: /发起.*交付请求/,
      }),
    ).toBeVisible();
    expect(
      screen.queryByRole('region', { name: '前置检查与归属确认' }),
    ).toBeNull();
    expect(screen.getByRole('article', { name: '业务单据' })).toHaveTextContent(
      '交付请求',
    );
    await act(async () => fireEvent.click(next));
    expect(
      screen.getByRole('button', {
        name: /确认.*交付确认/,
      }),
    ).toBeVisible();
    expect(
      within(screen.getByRole('article', { name: '业务单据' })).getByText(
        '验收凭据',
        { exact: true },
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
    expect(screen.queryByRole('region', { name: '如果违约或超时' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    await act(async () => undefined);
    showWhatIf();
    fireEvent.click(screen.getByRole('button', { name: /^查看分支「/ }));
    expect(onPlayBranch).toHaveBeenCalledExactlyOnceWith(
      branch.flowId,
      branch.steps[2],
    );
  });

  it('dispatches the selected What-If trigger to the shared conversation', async () => {
    const { onDiscussWhatIf } = await setup({ noRules: true });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    await act(async () => undefined);
    showWhatIf();
    const sandbox = within(
      screen.getByRole('region', { name: '如果违约或超时' }),
    );
    const late = sandbox.getByRole('button', {
      name: /^超时后才/,
      pressed: false,
    });
    expect(late).toHaveAccessibleDescription(/之后才提交《交付确认》/);
    fireEvent.click(late);
    await act(async () => undefined);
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
      stepRef: 'procurement#step-2',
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
    expect(
      receipt()
        .getByRole('button', { name: /^签署时间/ })
        .closest('header'),
    ).toContainElement(receipt().getByRole('time'));
    expect(
      receipt()
        .getAllByRole('term')
        .map(({ textContent }) => textContent),
    ).toEqual(['经办方', '接收方']);
    expect(
      receipt().queryByRole('heading', { name: /本次提交内容|系统自动核定/ }),
    ).toBeNull();
    expect(screen.queryByRole('note', { name: '违约处置分支说明' })).toBeNull();
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: '下一步' })),
    );
    expect(receipt().getByText('尚无示例填报明细。')).toBeVisible();
  });

  it('puts the result first and discloses its evaluated rule, inputs and source receipt', async () => {
    const model = createDesktopStoryFixture();
    const [signed, request] = model.stories[0]!.steps;
    const contract = model.entities.find(
      ({ id }) => id === signed!.workObjectRef,
    )!;
    const receiptEntity = model.entities.find(
      ({ id }) => id === request!.workObjectRef,
    );
    assert(receiptEntity?.category === 'evidence');
    const measure = {
      meaning: '单位为人民币分',
      valueType: 'int',
      required: true,
    } as const;
    contract.attributes!.push({ ...measure, name: 'advance', label: '预付款' });
    receiptEntity.attributes!.push(
      { ...measure, name: 'gross', label: '毛分成' },
      {
        ...measure,
        name: 'net',
        label: '盈余实付分成金额',
        derivedByRuleRef: 'rule.net',
      },
    );
    signed!.values = {
      ...signed!.values,
      id: 'agreement-internal-fixture',
      advance: 1500,
    };
    request!.values = {
      ...request!.values,
      id: 'request-internal-fixture',
      gross: 2340,
    };
    model.rules.push({
      type: 'rule',
      id: 'rule.net',
      label: '扣除预付抵扣后核算分成',
      description: '毛分成减去预付款。',
      contextRef: receiptEntity.contextRef,
      kind: 'derivation',
      bindings: {
        request: { ref: receiptEntity.id },
        contract: { ref: contract.id },
      },
      expression: 'request.gross - contract.advance',
      resultType: 'int',
      target: { entityRef: receiptEntity.id, attribute: 'net' },
    });
    await setup({ model, initialFlow: resolveStoryTraces(model)[0] });
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: '下一步' })),
    );
    const receipt = within(screen.getByRole('article', { name: '业务单据' }));
    expect(
      receipt.getByRole('button', { name: '盈余实付分成金额 ¥8.40' }),
    ).toBeVisible();
    expect(receipt.getByText('接收方')).toBeVisible();
    expect(
      screen.getByRole('article', { name: '业务单据' }),
    ).not.toHaveTextContent('request-internal-fixture');
    fireEvent.click(
      receipt.getByRole('button', { name: '查看盈余实付分成金额的数值来源' }),
    );
    const provenance = within(
      screen.getByRole('dialog', { name: /盈余实付分成金额/ }),
    );
    expect(provenance.getByText('扣除预付抵扣后核算分成')).toBeVisible();
    expect(provenance.getByText(/2340 − 1500/)).toBeVisible();
    expect(provenance.getByText(/采购协议/)).toBeVisible();
    expect(provenance.getByText('¥15.00（1500 分）')).toBeVisible();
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
          required: true,
          source: {
            kind: 'reference',
            entityRef: contract.id,
            attribute: 'amount',
          },
        });
    }
    await setup({
      model,
      initialFlow: {
        ...flow,
        steps: flow.steps.map((step) => ({
          ...step,
          values: { ...step.values, amount: 500 },
        })),
      },
    });
    const next = screen.getByRole('button', { name: '下一步' });
    await act(async () => fireEvent.click(next));
    const card = within(screen.getByRole('article', { name: '业务单据' }));
    expect(
      card.getByRole('heading', { name: '本次提交内容（供应方填报）' }),
    ).toBeVisible();
    expect(
      card.getByRole('heading', { name: '系统自动核定 / 带出（1 项）' }),
    ).toBeVisible();
    fireEvent.click(
      card.getByRole('button', { name: '展开核对', expanded: false }),
    );
    fireEvent.click(
      card.getByRole('button', { name: '查看合同金额的数值来源' }),
    );
    const source = screen.getByRole('dialog', { name: /合同金额/ });
    expect(within(source).getByText('引自《采购协议》')).toBeVisible();
    expect(
      card.getByRole('button', { name: '合同金额 500', pressed: true }),
    ).toBeVisible();
    fireEvent.keyDown(source, { key: 'Escape' });
    fireEvent.click(card.getByRole('button', { name: '收起', expanded: true }));
    expect(card.queryByText('合同金额')).toBeNull();
    expect(card.getByText('截止时间')).toBeVisible();
    fireEvent.click(
      card.getByRole('button', { name: '展开核对', expanded: false }),
    );
    expect(card.getByText('合同金额')).toBeVisible();
    fireEvent.click(card.getByRole('button', { name: '收起' }));
    await act(async () => fireEvent.click(next));
    const nextReceipt = within(
      screen.getByRole('article', { name: '业务单据' }),
    );
    fireEvent.click(nextReceipt.getByRole('button', { name: '展开核对' }));
    expect(
      nextReceipt.getByRole('button', { name: '查看合同金额的数值来源' }),
    ).toBeVisible();
  });

  it('offers What-If on each authored step and returns from the receipt to its request', async () => {
    await setup({ engineering: false });
    const name = whatIfName;
    const next = screen.getByRole('button', { name: '下一步' });
    showWhatIf();
    expect(screen.getByRole('group', { name: '选择履约申请' })).toBeVisible();
    fireEvent.click(next);
    await act(async () => undefined);
    showWhatIf();
    const sandbox = within(screen.getByRole('region', { name }));
    expect(sandbox.getByRole('button', { name: /^到期仍未/ })).toBeVisible();
    fireEvent.click(next);
    await act(async () => undefined);
    showWhatIf();
    await act(async () => undefined);
    expect(currentStep()).toHaveAttribute('data-story-step', '2');
    expect(screen.getByRole('button', { name, expanded: true })).toHaveFocus();
  });

  it('opens an unselected request for discussion and toggles a chosen hypothesis back to normal', async () => {
    const { onDiscussWhatIf } = await setup();
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    await act(async () => undefined);
    showWhatIf();
    const panel = screen.getByRole('region', {
      name: '如果违约或超时',
    });
    fireEvent.click(
      within(panel).getByRole('button', { name: '和 AI 一起续写异常分支' }),
    );
    expect(onDiscussWhatIf).toHaveBeenCalledExactlyOnceWith({
      kind: 'what_if',
      flowId: 'procurement',
      storyId: 'procurement',
      stepId: 'step-2',
      stepRef: 'procurement#step-2',
      entityId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    });
    const card = within(panel).getByRole('button', { name: /^到期仍未/ });
    fireEvent.click(card);
    await act(async () => undefined);
    expect(card).toHaveAttribute('aria-pressed', 'true');
    expect(
      within(panel).getByRole('button', { name: '恢复正常流' }),
    ).toBeVisible();
    fireEvent.click(card);
    await act(async () => undefined);
    expect(card).toHaveAttribute('aria-pressed', 'false');
    expect(
      within(panel).queryByRole('heading', { name: '后续故事中断' }),
    ).toBeNull();
    expect(screen.getByRole('button', { name: '下一步' })).toBeEnabled();
    fireEvent.click(card);
    await act(async () => undefined);
    fireEvent.click(within(panel).getByRole('button', { name: '恢复正常流' }));
    expect(card).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: whatIfName })).toHaveFocus();
  });

  it('starts discussion without a deterministic trigger', async () => {
    // An empty request is a structural walkthrough, not an authored example.
    const model = createDesktopStoryFixture();
    const request = model.stories[0]!.steps[1]!;
    const entity = model.entities.find(
      ({ id }) => id === request.workObjectRef,
    )!;
    entity.attributes = [
      ...entity.attributes!.filter(({ timeRole }) => timeRole !== 'deadline'),
      {
        name: 'amount',
        label: '金额',
        meaning: '请求金额',
        valueType: 'int',
        required: true,
      },
    ];
    request.values = { amount: 500 };
    model.rules = [];
    const { onDiscussWhatIf } = await setup({
      model,
      initialFlow: resolveStoryTraces(model)[0],
      withDeadline: false,
    });
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    await act(async () => undefined);
    showWhatIf();
    expect(screen.getByText(/可以直接描述一种业务意外/)).toBeVisible();
    fireEvent.click(
      screen.getByRole('button', { name: '和 AI 一起续写异常分支' }),
    );
    expect(onDiscussWhatIf).toHaveBeenCalledExactlyOnceWith({
      kind: 'what_if',
      flowId: 'procurement',
      storyId: 'procurement',
      stepId: 'step-2',
      stepRef: 'procurement#step-2',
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
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    await act(async () => undefined);
    showWhatIf();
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
    await act(async () => undefined);
    showWhatIf();
    fireEvent.click(screen.getByRole('button', { name: /^超时后才/ }));
    await act(async () => undefined);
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
      operator: 'grow_fulfillment',
      input: {
        contractContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
        breachOutcomes: [
          {
            requestRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
            condition: '未按期交付',
            breachRule: deliveryTimeoutRule,
            forkSource: {
              storyId: 'procurement',
              stepId: 'step-2',
              asOf: '2026-11-12T18:00:00+08:00',
            },
            outcome: {
              kind: 'terminal',
              terminalRemedyKind: 'arbitration',
              handoff: { name: 'Arbitration Referral', label: '仲裁移交凭证' },
            },
          },
        ],
      },
    });
    await setup({
      model: structuredClone(document),
      aiConfigured: false,
    });
    fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    await act(async () => undefined);
    showWhatIf();
    expect(
      screen.getByRole('button', { name: /^到期仍未/, pressed: false }),
    ).toBeVisible();
    const agreement = within(
      screen.getByRole('region', { name: '已约定的异常处置' }),
    );
    expect(agreement.getByText(/未按期交付.*仲裁移交凭证/)).toBeVisible();
    fireEvent.click(
      agreement.getByRole('button', { name: '查看分支「仲裁移交凭证」' }),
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
    const summary = screen.getByText('此前已完成的步骤');
    expect(summary.closest('details')).toHaveClass('bg-surface');
    expect(summary.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(summary);
    expect(
      within(summary.closest('details')!).getByText(/采购履约流.*交付请求/),
    ).toBeVisible();
    expect(currentStep()).toHaveAttribute('data-story-step', '3');
    expect(
      screen.getByRole('button', { name: whatIfName, expanded: false }),
    ).toBeVisible();
    expect(screen.queryByRole('form', { name: '固化违约分支' })).toBeNull();
  });

  it('M04 stages the visible script steps and retains the comments when the list closes', async () => {
    const onReview = vi.fn(async () => true);
    const onStageComments = vi.fn<StageStoryComments>(() => ({
      accepted: true,
    }));
    const { flow } = await setup({
      engineering: false,
      onReview,
      onStageComments,
      validateComments: (focus) => ({ focus, invalid: [] }),
    });
    const summaries = screen
      .getAllByRole('button', { expanded: false })
      .filter((button) => button.hasAttribute('data-story-step-toggle'));
    expect(summaries).toHaveLength(flow.steps.length - 1);
    expect(screen.getAllByRole('article', { name: '业务单据' })).toHaveLength(
      1,
    );
    for (const [index, text] of ['核对签约时间', '延长交付期限'].entries()) {
      if (index > 0)
        await act(async () => fireEvent.click(summaries[index - 1]));
      expect(screen.getAllByRole('article', { name: '业务单据' })).toHaveLength(
        1,
      );
      fireEvent.click(screen.getByRole('button', { name: '添加修改意见' }));
      fireEvent.change(screen.getByRole('textbox'), {
        target: { value: text },
      });
      fireEvent.click(screen.getByRole('button', { name: '保存修改意见' }));
    }
    fireEvent.click(screen.getByRole('button', { name: '修改意见 2' }));
    fireEvent.click(screen.getByRole('button', { name: '生成 AI 修订草稿' }));
    expect(onStageComments).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        focus: {
          flowId: flow.flowId,
          comments: [
            expect.objectContaining({
              stepSequence: 1,
              comment: '核对签约时间',
            }),
            expect.objectContaining({
              stepSequence: 2,
              comment: '延长交付期限',
            }),
          ],
        },
      }),
    );
    expect(onReview).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: '修改意见' })).toBeNull();
    expect(screen.getByRole('button', { name: '修改意见 2' })).toBeVisible();
  });

  it('M04 keeps the list open for invalid targets or a refused draft', async () => {
    const onStageComments = vi.fn<StageStoryComments>(() => ({
      accepted: false,
      reason: '请等待本轮结束。',
    }));
    const { flow } = await setup({
      onStageComments,
      validateComments: (focus) => ({
        focus,
        invalid: focus.comments[0]?.comment === '过期目标' ? [0] : [],
      }),
    });
    for (const text of ['过期目标', '可用意见']) {
      fireEvent.click(screen.getByRole('button', { name: '添加修改意见' }));
      fireEvent.change(screen.getByRole('textbox'), {
        target: { value: text },
      });
      fireEvent.click(screen.getByRole('button', { name: '保存修改意见' }));
    }
    fireEvent.click(screen.getByRole('button', { name: '修改意见 2' }));
    const list = within(screen.getByRole('dialog', { name: '修改意见' }));
    const stage = list.getByRole('button', { name: '生成 AI 修订草稿' });
    fireEvent.click(stage);
    const stale = within(list.getByText('过期目标').closest('li')!);
    expect(stale.getByText('目标或意见内容已失效')).toBeVisible();
    expect(onStageComments).not.toHaveBeenCalled();
    fireEvent.click(stale.getByRole('button', { name: '移除' }));
    fireEvent.click(stage);
    expect(onStageComments).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        focus: {
          flowId: flow.flowId,
          comments: [expect.objectContaining({ comment: '可用意见' })],
        },
      }),
    );
    expect(list.getByRole('alert')).toHaveTextContent('请等待本轮结束。');
    expect(list.getByText('可用意见')).toBeVisible();
  });

  it('R02 restores the located comment row and keeps the list when the target is missing', async () => {
    const onLocateComment = vi.fn(() => false);
    const { flow } = await setup({
      onLocateComment,
      commentListPosition: { commentId: 1, offset: 24 },
    });
    for (const text of ['第一条意见', '返回定位的意见']) {
      fireEvent.click(screen.getByRole('button', { name: '添加修改意见' }));
      fireEvent.change(screen.getByRole('textbox'), {
        target: { value: text },
      });
      fireEvent.click(screen.getByRole('button', { name: '保存修改意见' }));
    }
    fireEvent.click(screen.getByRole('button', { name: '修改意见 2' }));
    const list = within(screen.getByRole('dialog', { name: '修改意见' }));
    const row = within(list.getByText('返回定位的意见').closest('li')!);
    const locate = row.getByRole('button', { name: '定位' });
    expect(locate).toHaveFocus();
    fireEvent.click(locate);
    await act(async () => vi.runOnlyPendingTimersAsync());
    expect(onLocateComment).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        id: 1,
        flowId: flow.flowId,
        stepKey: flow.steps[0]!.ref,
      }),
      { commentId: 1, offset: expect.any(Number) },
    );
    expect(screen.getByRole('alert')).toHaveTextContent('意见目标已变化');
    expect(screen.getByText('返回定位的意见')).toBeVisible();
  });

  it('N3 keeps one detail mounted, restores field focus and traces explicitly', async () => {
    await setup();
    const step = currentStep() as HTMLElement;
    const receipt = within(step).getByRole('article', { name: '业务单据' });
    const field = step.querySelector<HTMLElement>(
      '[data-story-lens="business"] [data-story-field="asOf"]',
    )!;
    const value = within(field).getByRole('button', { pressed: false });
    const reading = screen.getByLabelText('故事阅读区');
    reading.scrollTop = 64;
    fireEvent.scroll(reading);
    fireEvent.click(value);
    expect(value).toHaveAttribute('aria-pressed', 'true');
    const panel = step.querySelector<HTMLElement>(
      '[data-story-lens="engineering"]',
    )!;
    const business = receipt.closest('[data-story-lens]');
    expect(panel).toHaveAttribute('inert');
    expect(screen.queryByRole('region', { name: '工程契约 X 光' })).toBeNull();
    act(() => value.focus());
    fireEvent.click(screen.getByRole('button', { name: '追溯字段' }));
    expect(business).toHaveAttribute('inert');
    expect(panel).not.toHaveAttribute('inert');
    expect(panel).toContainElement(document.activeElement as HTMLElement);
    const inner = panel.querySelector('[data-story-engineering-scroll]')!;
    inner.scrollTop = 28;
    const switcher = screen.getByRole('button', { name: '切换视角' });
    act(() => switcher.focus());
    fireEvent.click(switcher);
    expect(switcher).toHaveFocus();
    expect(within(step).getByRole('article', { name: '业务单据' })).toBe(
      receipt,
    );
    expect(value).toHaveAttribute('aria-pressed', 'true');
    expect(reading.scrollTop).toBe(64);
    expect(inner.scrollTop).toBe(28);
    fireEvent.click(value);
    expect(value).toHaveAttribute('aria-pressed', 'false');
    const toggle = step.querySelector('[data-story-step-toggle]')!;
    fireEvent.click(toggle);
    fireEvent.click(switcher);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.querySelectorAll('[data-story-lens]')).toHaveLength(0);
  });

  it('returns a technical field to the same business receipt and retains each panel offset', async () => {
    const initialFlow = storyFlow();
    await setup({
      initialFlow: {
        ...initialFlow,
        steps: initialFlow.steps.map((step, index) =>
          index
            ? step
            : { ...step, values: { ...step.values, signed_at: step.asOf } },
        ),
      },
    });
    const step = currentStep() as HTMLElement;
    const reading = screen.getByLabelText('故事阅读区');
    reading.scrollTop = 36;
    fireEvent.click(screen.getByRole('button', { name: '查看契约' }));
    const contract = within(step).getByRole('region', {
      name: '工程契约 X 光',
    });
    const fields = within(contract).getByRole('tabpanel', { name: '字段来源' });
    const technical = within(fields).getAllByRole('button', {
      name: /^在业务凭证查看/,
    })[0]!;
    const field = technical.closest('tr')!.getAttribute('data-story-field');
    const rulesTab = within(contract).getByRole('tab', { name: '业务规则' });
    fields.scrollTop = 24;
    fireEvent.mouseDown(rulesTab, { button: 0 });
    const rules = within(contract).getByRole('tabpanel', { name: '业务规则' });
    rules.scrollTop = 48;
    fireEvent.mouseDown(
      within(contract).getByRole('tab', { name: '字段来源' }),
      { button: 0 },
    );
    expect(fields.scrollTop).toBe(24);
    expect(rules.scrollTop).toBe(48);
    act(() => technical.focus());
    fireEvent.click(technical);
    const receipt = within(step).getByRole('article', { name: '业务单据' });
    expect(
      receipt.querySelector(`[data-story-field="${field}"]`),
    ).toHaveAttribute('aria-current', 'true');
    expect(receipt).toContainElement(document.activeElement as HTMLElement);
    expect(reading.scrollTop).toBe(36);
  });

  it('only offers scene actions once a story has steps', async () => {
    await setup({ empty: true });
    expect(screen.getByRole('region', { name: '业务故事' })).toBeVisible();
    expect(screen.queryByRole('article', { name: '本幕叙事' })).toBeNull();
  });
});

it('keeps all journey acts visible while focusing a different step', async () => {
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
              instanceLabel: `订阅读者 ${index + 1}`,
              origin: 'prerequisite',
            }
          : step,
      ),
    },
  });
  const headings = screen
    .getAllByRole('heading', { level: 3 })
    .filter(({ textContent }) => textContent !== whatIfName);
  expect(headings.map(({ textContent }) => textContent)).toEqual([
    expect.stringContaining('订阅读者 1'),
    expect.stringContaining('订阅读者 2'),
    expect.not.stringContaining('订阅读者'),
  ]);
  expect(screen.getByRole('article', { name: '业务单据' })).toBeVisible();
  const secondStep = screen.getByRole('button', { name: /发起.*交付请求/ });
  await act(async () => fireEvent.click(secondStep));
  expect(secondStep).toHaveAttribute('aria-expanded', 'true');
  expect(currentStep()).toHaveAttribute('data-story-step', '2');
  expect(screen.queryByText(/\[sub[12]\]/)).toBeNull();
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
  expect(
    within(currentStep() as HTMLElement).getByText('可复用片段'),
  ).toBeVisible();
  expect(screen.queryByText('等待前序')).toBeNull();
});
