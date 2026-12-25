import type { ThreadMessageLike } from '@evidence/desktop-ui-chat';
import { describe, expect, it } from 'vitest';
import { AgentTurnMessages } from './agentTurnMessages';
import { projectModelingProgress } from './modelingProgress';

type Content = Exclude<ThreadMessageLike['content'], string>;
const message = (
  content: Content,
  status: ThreadMessageLike['status'] = { type: 'complete', reason: 'stop' },
): ThreadMessageLike => ({ role: 'assistant', content, status });

const tool = (
  toolCallId: string,
  toolName: string,
  args: unknown,
  result?: unknown,
) => ({
  type: 'tool-call' as const,
  toolCallId,
  toolName,
  argsText: JSON.stringify(args),
  result,
});
const receipt = {
  success: true,
  revision: 7,
  saveStatus: 'saved',
  checkStatus: 'no-blockers',
  undoable: true,
};
const stories = {
  stories: [
    {
      kind: 'fulfillment',
      story: {
        id: 'receiving',
        title: '到货验收',
        steps: [
          { id: 'accept', activity: '签收', workObjectRef: 'acceptance' },
          {
            id: 'stock',
            activity: '登记',
            workObjectRef: 'warehouse',
            basedOn: ['receiving#accept'],
          },
        ],
      },
    },
    {
      kind: 'fulfillment',
      story: {
        id: 'receiving-rejected',
        title: '退货分支',
        steps: [
          { id: 'return', activity: '退回', workObjectRef: 'acceptance' },
        ],
      },
    },
  ],
  journeys: [
    { id: 'receiving-journey', title: '采购到货', rootStoryId: 'receiving' },
  ],
};

describe('projectModelingProgress', () => {
  it('ignores non-model tools, delivery, and private reasoning', () => {
    expect(
      projectModelingProgress(
        message([
          { type: 'reasoning', text: 'hidden analysis' },
          { type: 'text', text: '交付接口前请先审阅' },
          tool('a', 'other_service/read', {}, 'done'),
          {
            ...tool('foreign', 'upsert_stories', stories, receipt),
            artifact: { rawToolName: 'mcp__other__upsert_stories' },
          },
          tool('b', 'run_stage_gate', {}, { passed: true }),
        ]),
        7,
      ),
    ).toBeUndefined();
  });

  it('projects an MCP text-block batch by story and step without treating call count as progress', () => {
    const result = {
      ...receipt,
      rehearsals: [
        {
          storyId: 'receiving',
          documentRevision: 7,
          totalSteps: 2,
          kind: 'offline-replay',
        },
        {
          storyId: 'receiving-rejected',
          documentRevision: 6,
          totalSteps: 1,
          kind: 'offline-replay',
        },
        {
          storyId: 'receiving-journey',
          documentRevision: 7,
          totalSteps: 4,
          kind: 'compiled-example',
        },
      ],
    };
    const progress = projectModelingProgress(
      message([
        tool(
          'facts',
          'search_model_entities',
          {},
          {
            items: [
              { id: 'acceptance', label: '验收单' },
              { key: 'warehouse', label: '库存' },
            ],
          },
        ),
        tool('write', 'mcp__evidence-mcp__upsert_stories', stories, {
          content: [{ type: 'text', text: JSON.stringify(result) }],
        }),
      ]),
      7,
    );
    expect(progress?.entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: '签收「验收单」 · 到货验收',
          target: {
            flowId: 'receiving',
            stepKey: 'receiving#accept',
            revision: 7,
          },
        }),
        expect.objectContaining({
          title: '登记「库存」 · 到货验收',
          detail: '引用的上游步骤：签收「验收单」。',
          target: {
            flowId: 'receiving',
            stepKey: 'receiving#stock',
            revision: 7,
          },
        }),
        expect.objectContaining({
          title: '保存故事演练《退货分支》',
          detail: undefined,
          target: { flowId: 'receiving-rejected', revision: 7 },
        }),
        expect.objectContaining({
          title: '保存故事演练《采购到货》',
          detail: undefined,
          target: { flowId: 'receiving-journey', revision: 7 },
        }),
      ]),
    );
    expect(
      progress?.entries.filter(({ detail }) =>
        detail?.includes('已完成离线回放'),
      ),
    ).toEqual([
      expect.objectContaining({
        title: '保存故事演练《到货验收》',
        detail: '已完成离线回放。',
      }),
    ]);
    expect(progress).toMatchObject({
      saved: true,
      replayedStories: 1,
      staticCheck: 'no-blockers',
    });
    expect(progress?.pending).toBeUndefined();
  });

  it('uses the latest same-revision check by completion order, and deduplicates findings', () => {
    const turn = new AgentTurnMessages();
    const call = (toolCallId: string) => ({
      type: 'tool-call' as const,
      toolCallId,
      toolName: 'run_sensors',
      input: {},
    });
    turn.receive({
      type: 'assistant-message',
      done: true,
      parts: [call('clean'), call('blocked')],
    });
    const finding = {
      severity: 'block',
      code: 'ORDER_RULE',
      message: '收货数量超过待交数量。',
    };
    const complete = (toolCallId: string, output: unknown) =>
      turn.receive({
        type: 'tool-call-completed',
        toolCallId,
        toolName: 'run_sensors',
        output,
        isError: false,
      });
    complete('blocked', { documentRevision: 7, issues: [finding, finding] });
    expect(
      projectModelingProgress(message(turn.content()), 7)?.entries.filter(
        ({ title }) => title === finding.message,
      ),
    ).toHaveLength(1);
    complete('clean', {
      documentRevision: 7,
      issues: [],
      storyRehearsals: [
        { storyId: 'receiving', compiledPrefixLength: 2, totalSteps: 2 },
      ],
    });
    complete('blocked', { documentRevision: 7, issues: [finding, finding] });
    complete('old', { documentRevision: 6, issues: [finding] });
    const progress = projectModelingProgress(message(turn.content()), 7);
    expect(
      progress?.entries.some(({ title }) => title === finding.message),
    ).toBe(false);
    expect(progress?.current).toMatchObject({
      title: '一致性检查未发现阻塞',
      status: 'done',
    });
    expect(progress?.current.detail).toBeUndefined();
  });

  const recheckReceipt = {
    receiptId: 'write-receipt',
    saveStatus: 'saved',
    submittedRevision: 7,
    check: { stage: 'recheck', checkedRevision: 7 },
    checkStatus: 'no-blockers',
    sensorBlockers: { blockCount: 0, issues: [] },
  };
  const recheck = (result: unknown) =>
    tool('retry', 'run_sensors', { receiptId: 'write-receipt' }, result);
  const replay = {
    storyId: 'receiving',
    documentRevision: 7,
    totalSteps: 2,
    kind: 'offline-replay',
  };

  it('supersedes a neutral post-save check with a verified recheck and credits only the replayed story', () => {
    const write = tool('write', 'upsert_stories', stories, {
      receiptId: 'write-receipt',
      submittedRevision: 7,
      saveStatus: 'saved',
      check: {
        stage: 'post-save',
        checkedRevision: null,
        reasonCode: 'missing-report',
      },
      checkStatus: 'unavailable',
      sensorBlockers: { unavailable: true },
      pendingReview: { disputes: [{ id: 'review', summary: '交货日期' }] },
    });
    expect(projectModelingProgress(message([write]), 7)).toMatchObject({
      current: { status: 'done' },
      saved: true,
      staticCheck: 'unavailable',
    });
    const progress = projectModelingProgress(
      message([
        write,
        recheck({
          ...recheckReceipt,
          rehearsals: [
            replay,
            { ...replay, storyId: 'receiving-rejected', documentRevision: 6 },
          ],
        }),
      ]),
      7,
    );
    expect(
      progress?.entries.filter(({ status }) => status === 'attention'),
    ).toEqual([]);
    expect(progress?.review).toEqual([
      { kind: 'dispute', id: 'review', title: '交货日期' },
    ]);
    expect(
      progress?.entries.filter(({ detail }) => detail === '已完成离线回放。'),
    ).toEqual([
      expect.objectContaining({
        title: '保存故事演练《到货验收》',
        target: { flowId: 'receiving', revision: 7 },
      }),
    ]);
    expect(progress?.entries.filter(({ id }) => id === 'check')).toEqual([
      expect.objectContaining({
        title: '一致性检查未发现阻塞',
        status: 'done',
      }),
    ]);
  });

  it.each([
    ['missing submitted revision', { submittedRevision: undefined }],
    [
      'missing checked revision',
      { check: { stage: 'recheck', checkedRevision: null } },
    ],
    [
      'different checked revision',
      { check: { stage: 'recheck', checkedRevision: 6 } },
    ],
    [
      'superseded within the same revision',
      { check: { ...recheckReceipt.check, reasonCode: 'receipt-superseded' } },
    ],
    ['missing nested report', { sensorBlockers: undefined }],
    [
      'invalid nested issue',
      { sensorBlockers: { blockCount: 0, issues: [null] } },
    ],
    ['mismatched receipt ID', { receiptId: 'different-receipt' }],
  ])(
    'keeps a recheck with %s unverified, even with replay fields',
    (_case, change) => {
      const progress = projectModelingProgress(
        message([
          recheck({ ...recheckReceipt, ...change, rehearsals: [replay] }),
        ]),
        7,
      );
      expect(progress?.current).toMatchObject({
        title: '一致性检查不可用',
        status: 'attention',
      });
      expect(progress?.entries).toHaveLength(1);
    },
  );

  it('reports verified offline replay even when another static check is unavailable', () => {
    const progress = projectModelingProgress(
      message([
        tool('write', 'upsert_stories', stories, {
          ...recheckReceipt,
          check: {
            stage: 'post-save',
            checkedRevision: 7,
            reasonCode: 'sensors-unavailable',
          },
          checkStatus: 'unavailable',
          sensorBlockers: { blockCount: 0, issues: [], unavailable: true },
          rehearsals: [replay],
        }),
      ]),
      7,
    );
    expect(progress).toMatchObject({
      saved: true,
      replayedStories: 1,
      staticCheck: 'unavailable',
      current: { title: '保存故事演练《采购到货》', status: 'done' },
    });
    expect(progress?.entries).toContainEqual(
      expect.objectContaining({
        title: '保存后静态检查未完成',
        status: 'neutral',
      }),
    );
  });

  it('keeps verified old rechecks stale and waits for the canvas revision while streaming', () => {
    const content = [recheck({ ...recheckReceipt, rehearsals: [replay] })];
    const stale = projectModelingProgress(message(content), 8);
    expect(stale?.entries).toEqual([
      { id: 'check:stale', title: '模型已更新，需重新检查', status: 'stale' },
    ]);
    const pending = projectModelingProgress(
      message(content, { type: 'running' }),
      6,
    );
    expect(pending?.current.status).toBe('active');
    expect(pending?.summary).toBe('正在同步画布。');
    expect(pending?.entries).toHaveLength(1);
  });

  it('keeps a concrete blocker actionable until a later verified recheck supersedes it', () => {
    const blocker = '请确认付款方。';
    const blocked = recheck({
      ...recheckReceipt,
      checkStatus: 'blocked',
      sensorBlockers: { blockCount: 1, issues: [{ message: blocker }] },
    });
    const unverified = {
      ...recheck({ ...recheckReceipt, checkStatus: 'unavailable' }),
      toolCallId: 'missing-report',
    };
    const progress = projectModelingProgress(message([blocked, unverified]), 7);
    expect(progress?.current).toMatchObject({
      title: blocker,
      status: 'attention',
    });
    const verified = { ...recheck(recheckReceipt), toolCallId: 'verified' };
    expect(
      projectModelingProgress(message([blocked, unverified, verified]), 7)
        ?.current,
    ).toMatchObject({
      title: '一致性检查未发现阻塞',
      status: 'done',
    });
  });

  it('reports scenario completion without replay or delivery claims', () => {
    const progress = projectModelingProgress(
      message([
        tool(
          'scenario',
          'evaluate_rule_or_scenario',
          {},
          {
            mode: 'scenario',
            steps: [{ status: 200, gaps: [] }],
          },
        ),
      ]),
      7,
    );
    expect(progress?.summary).toBe('推演完成');
    expect(progress?.current.detail).toBeUndefined();
  });

  it('reports affected scenario steps and keeps transport failures out of progress', () => {
    const mismatch = '【应付金额】计算值与填写的预期值不一致。';
    const progress = projectModelingProgress(
      message([
        tool(
          'scenario',
          'evaluate_rule_or_scenario',
          {},
          {
            mode: 'scenario',
            steps: [
              { status: 200, gaps: [mismatch, mismatch] },
              {
                status: 422,
                gaps: ['HTTP 422。Missing path binding at /private/runtime.ts'],
              },
            ],
          },
        ),
      ]),
      7,
    );
    expect(progress?.current).toMatchObject({
      title: '2 个推演步骤待核对',
      detail: mismatch,
      status: 'attention',
    });
  });

  it('replaces an earlier sensor failure with a verified subsequent check', () => {
    const failed = {
      ...tool(
        'failed',
        'run_sensors',
        {},
        { error: 'HTTP 503 at /private/runtime.ts' },
      ),
      isError: true,
    };
    const progress = projectModelingProgress(
      message([failed, recheck(recheckReceipt)]),
      7,
    );
    expect(progress?.entries).toEqual([
      expect.objectContaining({
        title: '一致性检查未发现阻塞',
        status: 'done',
      }),
    ]);
    expect(
      projectModelingProgress(message([recheck(recheckReceipt), failed]), 7)
        ?.current,
    ).toMatchObject({
      title: '一致性检查不可用',
      detail: '请稍后重试。',
    });
  });

  it('only clears findings covered by a scoped check, and links only stable sensor references', () => {
    const blocked = tool(
      'global',
      'run_sensors',
      {},
      {
        documentRevision: 7,
        issues: [
          {
            severity: 'block',
            contextRef: 'orders',
            message: '待交数量不足。',
          },
          {
            severity: 'block',
            contextRef: 'inventory',
            message: 'receiving#not-a-target: 库存不能为空。',
          },
          {
            severity: 'block',
            contextRef: 'inventory',
            message: '缺少验收单。',
            issueId:
              'audit_story_complexity:STORY_ACCEPTANCE_FRONTIER:receiving#accept',
          },
        ],
      },
    );
    const progress = projectModelingProgress(
      message([
        blocked,
        tool(
          'scoped',
          'run_sensors',
          { scope: 'orders' },
          { documentRevision: 7, issues: [] },
        ),
      ]),
      7,
    );
    expect(
      progress?.entries.some(({ title }) => title === '待交数量不足。'),
    ).toBe(false);
    expect(
      progress?.entries.find(({ title }) => title.includes('库存不能为空。'))
        ?.target,
    ).toBeUndefined();
    expect(
      progress?.entries.find(({ title }) => title === '缺少验收单。')?.target,
    ).toEqual({ flowId: 'receiving', revision: 7 });
  });

  it('does not clear undisclosed blockers after rechecking one context', () => {
    const progress = projectModelingProgress(
      message([
        tool(
          'write',
          'grow_domain',
          {},
          {
            ...receipt,
            checkStatus: 'blocked',
            sensorBlockers: {
              blockCount: 13,
              issues: [{ message: '缺少库存', contextRef: 'stock' }],
            },
          },
        ),
        tool(
          'partial',
          'run_sensors',
          { scope: 'stock' },
          { documentRevision: 7, issues: [] },
        ),
      ]),
      7,
    );
    expect(progress?.current).toMatchObject({
      status: 'attention',
      detail: expect.stringContaining('12 项阻塞'),
    });
  });
  it('replaces the review snapshot instead of counting assumptions created by each tool', () => {
    const review = (topic: string) => ({
      assumptions: [
        { id: 'business-day', topic },
        { id: 'business-day', topic },
      ],
      disputes: [],
    });
    const content = [
      tool(
        'old',
        'upsert_stories',
        {},
        { ...receipt, revision: 6, pendingReview: review('旧时点') },
      ),
      tool(
        'a',
        'upsert_stories',
        {},
        { ...receipt, pendingReview: review('工作日截止') },
      ),
      tool(
        'b',
        'upsert_stories',
        {},
        {
          structuredContent: {
            ...receipt,
            pendingReview: {
              disputes: [{ id: 'payment', summary: '付款口径' }],
            },
          },
          content: [{ type: 'text', text: 'not authoritative' }],
        },
      ),
    ];
    const progress = projectModelingProgress(message(content), 7);
    expect(progress).toMatchObject({
      pending: 1,
      review: [{ kind: 'dispute', id: 'payment', title: '付款口径' }],
    });
    expect(
      projectModelingProgress(message(content), 8)?.review,
    ).toBeUndefined();
    expect(
      projectModelingProgress(
        message([
          ...content,
          tool(
            'c',
            'upsert_stories',
            {},
            { ...receipt, pendingReview: { assumptions: [], disputes: [] } },
          ),
        ]),
        7,
      ),
    ).toMatchObject({ pending: 0, review: [] });
  });

  it('recognizes a persisted ACP operation only for its tool and current revision', () => {
    const operation = {
      operator: 'upsert_entities',
      operationId: 'update-order',
      status: 'committed',
      sourceDigest: 'sha256:' + 'a'.repeat(64),
      revision: 7,
    };
    const progress = (fields: Record<string, unknown>) =>
      projectModelingProgress(
        message([
          tool(
            'write',
            'upsert_entities',
            { entities: [{ label: '订阅合同' }] },
            { structuredContent: { operation: { ...operation, ...fields } } },
          ),
        ]),
        7,
      );
    expect(progress({})).toMatchObject({
      saved: true,
      summary: '保存业务对象「订阅合同」 · 已保存',
      replayedStories: 0,
    });
    expect(progress({ revision: 6 })).toMatchObject({
      saved: false,
      current: { status: 'stale' },
    });
    for (const change of [
      { operator: 'grow_contract' },
      { status: 'unknown' },
      { sourceDigest: undefined },
    ]) {
      expect(progress(change)).toMatchObject({
        saved: false,
        current: { status: 'attention' },
      });
    }
  });

  it('keeps saved, unavailable, and no-change outcomes separate', () => {
    const progress = projectModelingProgress(
      message([
        tool(
          'prior',
          'upsert_entities',
          { entities: [{ label: '预约单' }] },
          {
            ...receipt,
            checkStatus: 'blocked',
            sensorBlockers: {
              issues: [
                { code: 'STORY_ACCEPTANCE_FRONTIER', message: '旧阻塞' },
              ],
            },
          },
        ),
        tool(
          'no-op',
          'upsert_entities',
          { entities: [{ label: '课包' }] },
          JSON.stringify({
            ...receipt,
            undoable: false,
            checkStatus: 'unavailable',
            sensorBlockers: { unavailable: true },
          }),
        ),
      ]),
      7,
    );
    expect(progress?.entries).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          title: '保存业务对象「预约单」',
          detail: undefined,
        }),
        expect.objectContaining({
          title: '保存业务对象「课包」 · 本次无新变更',
          detail: undefined,
        }),
        expect.objectContaining({
          title: '一致性检查发现阻塞',
          status: 'attention',
        }),
      ]),
    );
    expect(progress).toMatchObject({
      saved: true,
      staticCheck: 'blocked',
      summary: '已有变更保存 · 旧阻塞',
    });
    expect(progress?.entries.some(({ title }) => title === '旧阻塞')).toBe(
      true,
    );
    const noReceipt = projectModelingProgress(
      message([tool('write', 'upsert_stories', {}, '工具执行完毕')]),
      7,
    );
    expect(noReceipt?.current).toMatchObject({
      status: 'attention',
      title: '保存故事演练 · 保存待确认',
      detail: '请核对保存状态。',
    });
    const noChange = projectModelingProgress(
      message([
        tool(
          'write',
          'upsert_entities',
          { entities: [{ label: '课包' }] },
          { ...receipt, undoable: false },
        ),
      ]),
      7,
    );
    expect(noChange?.summary).toBe('保存业务对象「课包」 · 无模型变更');
  });

  it('uses the latest relevant business object and an explicit public rationale', () => {
    const progress = projectModelingProgress(
      message([
        { type: 'reasoning', text: 'never show this' },
        tool(
          'rule',
          'mutate_rules',
          {
            upsert: [{ rule: { label: '验收数量上限' } }],
            rationale: '业务约定按待交数量核验。',
          },
          receipt,
        ),
        tool(
          'old',
          'upsert_entities',
          { entities: [{ label: '旧对象' }] },
          { ...receipt, revision: 6 },
        ),
      ]),
      7,
    );
    expect(progress?.summary).toBe('更新业务规则「验收数量上限」 · 已保存');
    expect(progress?.current.detail).toBe('建模依据：业务约定按待交数量核验。');
    const unavailable = projectModelingProgress(
      message([
        tool(
          'check',
          'run_sensors',
          {},
          { documentRevision: 7, issues: [], unavailableSensors: ['check_fm'] },
        ),
      ]),
      7,
    );
    expect(unavailable?.current).toMatchObject({
      title: '一致性检查不可用',
      status: 'attention',
    });
  });
  it('keeps only stable step links after repeated edits and does not link removals', () => {
    const progress = projectModelingProgress(
      message([
        tool('create', 'upsert_stories', stories, receipt),
        tool(
          'modify',
          'upsert_stories',
          {
            stories: [
              {
                kind: 'fulfillment',
                storyId: 'receiving',
                steps: {
                  upsert: [
                    {
                      id: 'accept',
                      activity: '验货',
                      workObjectRef: 'acceptance',
                    },
                  ],
                  remove: ['stock'],
                },
              },
            ],
          },
          { ...receipt, revision: 8 },
        ),
      ]),
      8,
    );
    expect(
      progress?.entries.filter(({ id }) => id.endsWith('#accept')),
    ).toEqual([
      expect.objectContaining({
        title: expect.stringContaining('验货'),
        target: {
          flowId: 'receiving',
          stepKey: 'receiving#accept',
          revision: 8,
        },
      }),
    ]);
    expect(
      progress?.entries.find(({ id }) => id.endsWith('#stock'))?.target,
    ).toBeUndefined();
    expect(
      progress?.entries.find(({ title }) => title.includes('退货分支'))?.status,
    ).toBe('stale');
  });

  it.each(['cancelled', 'error'] as const)(
    'preserves interrupted %s facts through transcript reload without reviving staged receipts',
    (reason) => {
      const content = [
        tool('a', 'upsert_stories', stories, {
          ...receipt,
          pendingReview: {
            assumptions: [{ id: 'a', topic: '是否允许提前收货' }],
          },
          rehearsals: [
            {
              storyId: 'receiving',
              documentRevision: 7,
              totalSteps: 2,
              kind: 'offline-replay',
            },
          ],
        }),
        tool('b', 'run_sensors', {}, null),
      ];
      const running = projectModelingProgress(
        message(content, { type: 'running' }),
        6,
      );
      expect(running?.entries).toContainEqual(
        expect.objectContaining({
          status: 'active',
          detail: '正在同步画布。',
        }),
      );
      expect(running?.entries.some(({ target }) => target)).toBe(false);
      const stopped = JSON.parse(
        JSON.stringify(message(content, { type: 'incomplete', reason })),
      );
      const progress = projectModelingProgress(stopped, 7);
      expect(progress?.summary).toBe(
        reason === 'cancelled' ? '本轮已停止' : '本轮未完整结束',
      );
      expect(progress?.review).toBeUndefined();
      expect(
        progress?.entries.some(
          ({ target, detail }) => target || detail?.includes('已完成离线回放'),
        ),
      ).toBe(false);
      expect(progress?.entries).toContainEqual(
        expect.objectContaining({
          title: '业务一致性检查',
          status: 'interrupted',
        }),
      );
    },
  );
});
