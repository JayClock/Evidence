import { describe, expect, it, vi } from 'vitest';
import { CHORDS } from '../../state/commandRegistry';
import { buildStoryToolGroups, readStoryTools } from './storyToolGroups';

const review = vi.fn();
const actions = {
  reviewStep: review,
  reviewHistory: vi.fn(),
  comments: vi.fn(),
  fieldReview: vi.fn(),
  comparison: vi.fn(),
  lifecycle: vi.fn(),
  whatIf: vi.fn(),
  access: vi.fn(),
  diagnostics: vi.fn(),
  debug: vi.fn(),
  delivery: vi.fn(),
  glossary: vi.fn(),
  commands: vi.fn(),
};
const authored = {
  source: 'authored',
  hasStep: true,
  pendingReviewCount: 2,
  deliveryProgress: '6/7',
  commentCount: 1,
  hasReviewableFields: true,
  chainState: 'ready',
  actions,
} as const satisfies Parameters<typeof buildStoryToolGroups>[0];

function action(id: string, overrides: Partial<typeof authored> = {}) {
  return buildStoryToolGroups({ ...authored, ...overrides })
    .flatMap(({ actions }) => actions)
    .find((item) => item.id === id);
}

describe('buildStoryToolGroups', () => {
  it('orders the four groups and describes current-flow counts separately from labels', () => {
    const groups = buildStoryToolGroups(authored);

    expect(
      groups.map(({ label, actions }) => [label, actions.map(({ id }) => id)]),
    ).toEqual([
      ['核对', ['reviewStep', 'reviewHistory', 'comments', 'fieldReview']],
      ['理解故事', ['comparison', 'lifecycle', 'whatIf']],
      ['交付', ['diagnostics', 'debug', 'delivery']],
      ['查找', ['glossary', 'commands']],
    ]);
    expect(action('reviewHistory')).toMatchObject({
      label: '审阅记录',
      hint: '2 项待确认',
    });
    expect(action('comments')).toMatchObject({
      label: '修改意见',
      hint: '1 条',
    });
    expect(action('fieldReview')?.hint).toBe('选择字段');
    expect(action('diagnostics')?.hint).toBe('示例 6/7');
    expect(action('comparison')?.hint).toBe('按凭证对齐');
    expect(action('commands')?.shortcut).toBe(CHORDS.palette);
    expect(action('glossary')).toMatchObject({
      label: '概念词典',
      shortcut: CHORDS.glossary,
    });
    action('glossary')?.run();
    expect(actions.glossary).toHaveBeenCalledOnce();
    expect(action('delivery')?.shortcut).toBe(CHORDS.delivery);
    expect(review).not.toHaveBeenCalled();
    action('reviewStep')?.run();
    expect(review).toHaveBeenCalledOnce();
  });

  it('uses the access action for a read story and permits an empty comparison', () => {
    const read = readStoryTools(actions.access);
    expect(
      read.flatMap((group) => group.actions.map((item) => item.id)),
    ).toEqual(['access']);
    expect(action('comparison')?.unavailable).toBeUndefined();

    const derived = buildStoryToolGroups({
      ...authored,
      source: 'structural',
      actions: { ...actions, comparison: undefined },
    }).flatMap(({ actions }) => actions);
    expect(derived.find(({ id }) => id === 'reviewStep')).toBeUndefined();
    expect(derived.find(({ id }) => id === 'comparison')?.unavailable).toBe(
      '仅作者故事可对照。',
    );
  });

  it('uses the active field label and explains when the step has no fields', () => {
    const field = (
      input: Partial<Parameters<typeof buildStoryToolGroups>[0]>,
    ) =>
      buildStoryToolGroups({ ...authored, ...input })[0].actions.find(
        ({ id }) => id === 'fieldReview',
      );

    expect(field({ activeFieldLabel: '金额' })?.hint).toBe('金额');
    expect(field({ hasReviewableFields: false })).toMatchObject({
      unavailable: '当前步骤没有可审阅的字段。',
    });
  });

  it.each([
    ['conflict', '请先处理本地文件冲突。'],
    ['syncing', '交付契约正在同步。'],
    ['error', '交付契约读取失败，请重新检查。'],
    ['unbound', '当前步骤没有可联调的契约。'],
  ] as const)(
    'explains the %s debug state without running the action',
    (chainState, unavailable) => {
      const debug = buildStoryToolGroups({
        ...authored,
        chainState,
      })[2].actions.find(({ id }) => id === 'debug');

      expect(debug?.unavailable).toBe(unavailable);
      debug?.run();
      expect(actions.debug).not.toHaveBeenCalled();
    },
  );
});
