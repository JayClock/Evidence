import { describe, expect, it, vi } from 'vitest';
import { buildCommands } from '../../state/commandRegistry';
import { buildStoryToolGroups, readStoryTools } from './storyToolGroups';

const actions = {
  'story.review-step': vi.fn(),
  'story.review-history': vi.fn(),
  'story.comments': vi.fn(),
  'story.review-fields': vi.fn(),
  'view.compare': vi.fn(),
  'view.lifecycle': vi.fn(),
  'story.what-if': vi.fn(),
  'story.access': vi.fn(),
  'story.diagnostics': vi.fn(),
  'chain.debug': vi.fn(),
  'delivery.contract': vi.fn(),
  'view.concept-glossary': vi.fn(),
  'view.palette': vi.fn(),
};
const authored = {
  source: 'authored' as const,
  hasStep: true,
  pendingReviewCount: 2,
  deliveryProgress: '6/7',
  commentCount: 1,
  hasReviewableFields: true,
  chainState: 'ready' as const,
};
const commands = buildCommands(actions);
const action = (id: string, overrides = {}) =>
  buildStoryToolGroups({ ...authored, commands, ...overrides })
    .flatMap(({ actions: groupActions }) => groupActions)
    .find((item) => item.id === id);

describe('buildStoryToolGroups', () => {
  it('uses the shared command IDs, labels, shortcuts, and trigger functions', () => {
    const groups = buildStoryToolGroups({ ...authored, commands });
    expect(groups.map(({ label }) => label)).toEqual([
      '核对',
      '理解故事',
      '交付',
      '查找',
    ]);
    expect(action('story.review-history')).toMatchObject({
      hint: '2 项待确认',
    });
    expect(action('story.comments')).toMatchObject({
      label: '修改意见',
      hint: '1 条',
    });
    expect(action('view.concept-glossary')?.shortcut).toContain('1');
    action('view.concept-glossary')?.run();
    expect(actions['view.concept-glossary']).toHaveBeenCalledOnce();
  });

  it('keeps read-only access separate from story commands', () => {
    const access = vi.fn();
    expect(
      readStoryTools(access).flatMap(({ actions: groupActions }) =>
        groupActions.map(({ id }) => id),
      ),
    ).toEqual(['story.access']);
    expect(access).not.toHaveBeenCalled();
  });

  it('explains unavailable story and debug commands', () => {
    expect(action('view.compare', { source: 'structural' })).toMatchObject({
      unavailable: '仅作者故事可对照。',
    });
    expect(action('chain.debug', { chainState: 'conflict' })).toMatchObject({
      unavailable: '请先处理本地文件冲突。',
    });
  });
});
