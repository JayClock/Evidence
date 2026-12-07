import {
  describeStoryExpectation,
  storyRoleLabel,
  type BusinessStoryProjection,
  type DocumentCardField,
  type StoryScene,
} from '@evidence-poc/evidence-agent';

const emptyMessage = '当前模型中尚无领域故事。';
const inline = (value: string): string =>
  value
    .replace(/\r\n?|\n/gu, ' / ')
    // Strip control characters before adding our own terminal styling.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f]/gu, '');
const markdown = (value: string): string =>
  inline(value)
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;')
    .replace(/\\/gu, '\\\\')
    .replace(/([`*_{}[\]()#+.!|~=-])/gu, '\\$1');

const handoff = ({
  activity: { actor, recipient },
  timing,
}: StoryScene): string =>
  `${timing.displayDate} · ${storyRoleLabel(actor)}${recipient ? ` → ${storyRoleLabel(recipient)}` : ''}`;
const documentTitle = ({ documentCard, activity }: StoryScene) => {
  const roles = activity.workObject.playedRoles.map((role) => role.roleLabel);
  return roles.length
    ? `${documentCard.title}（扮演：${roles.join('、')}）`
    : documentCard.title;
};
const receiptFields = ({
  submittedFields,
  systemFields,
}: StoryScene['documentCard']) => [...submittedFields, ...systemFields];
const detail = ({ label, value, explanation }: DocumentCardField) =>
  `${label}：${value}${explanation ? `（${explanation}）` : ''}`;
const paragraphs = (prose: string) => prose.trim().split(/\r?\n\s*\r?\n/u);
const nextHeading = (scene: StoryScene) =>
  scene.expectation?.isControlGap ? '协同闭环待补' : '协同待办';

function lineage(
  stories: readonly BusinessStoryProjection[],
  format: (text: string) => string,
): string[] {
  const children = new Map<string, BusinessStoryProjection[]>();
  const ids = new Set(stories.map((story) => story.flowId));
  const roots: BusinessStoryProjection[] = [];
  for (const story of stories) {
    const parent = story.forkedFrom?.storyId;
    if (!parent || !ids.has(parent)) roots.push(story);
    else {
      const siblings = children.get(parent) ?? [];
      siblings.push(story);
      children.set(parent, siblings);
    }
  }
  const pending = roots.reverse().map((story) => ({ story, depth: 0 }));
  const lines: string[] = [];
  while (pending.length) {
    const { story, depth } = pending.pop()!;
    const anchor = story.forkedFrom;
    const source = anchor ? ` ← ${anchor.storyId}#${anchor.stepId}` : '';
    lines.push(
      `${'  '.repeat(depth)}- ${format(`${story.storyTitle} (${story.flowId})${source}`)}`,
    );
    for (const child of (children.get(story.flowId) ?? []).reverse())
      pending.push({ story: child, depth: depth + 1 });
  }
  return lines;
}

export function renderStoryMarkdown(
  stories: readonly BusinessStoryProjection[],
  options: { readonly compact?: boolean } = {},
): string {
  if (stories.length === 0) return emptyMessage;
  const lines = ['# 业务故事', '', '> 业务示例 · 非真实凭证', ''];
  const groups = new Map<string, BusinessStoryProjection[]>();
  for (const story of stories) {
    const key = story.primaryContextRef ?? '';
    const group = groups.get(key) ?? [];
    group.push(story);
    groups.set(key, group);
  }
  lines.push('## 故事列表与分支', '');
  for (const group of groups.values()) {
    const label = group[0]?.primaryContextLabel ?? group[0]?.primaryContextRef;
    if (label)
      lines.push(
        `- **${markdown(label)}**`,
        ...lineage(group, markdown).map((line) => `  ${line}`),
      );
    else lines.push(...lineage(group, markdown));
  }
  lines.push('');
  for (const group of groups.values()) {
    const label = group[0]?.primaryContextLabel ?? group[0]?.primaryContextRef;
    if (label) lines.push(`## ${markdown(label)}`, '');
    for (const story of group) {
      const heading = label ? '###' : '##';
      lines.push(`${heading} ${markdown(story.storyTitle)}`, '');
      if (story.prerequisiteFacts?.length)
        lines.push(
          '<details>',
          '<summary>前置事实摘要</summary>',
          '',
          ...story.prerequisiteFacts.map(
            ({ title, alias, receipts }) =>
              `- ${markdown(title)}${alias ? `（${markdown(alias)}）` : ''} · ${receipts.map(markdown).join('、')}`,
          ),
          '',
          '</details>',
          '',
        );
      if (!options.compact)
        lines.push(`**业务目标**：${markdown(story.businessGoal)}`, '');
      for (const [index, scene] of story.scenes.entries()) {
        lines.push(
          `#### ${index + 1}. ${markdown(scene.narrative.headline)}`,
          '',
          markdown(handoff(scene)),
          '',
        );
        for (const {
          businessSummary,
          previousLocalIndex,
        } of scene.prerequisites)
          if (previousLocalIndex !== undefined)
            lines.push(
              `- **承接第 ${previousLocalIndex} 步**：${markdown(businessSummary)}`,
            );
        if (scene.prerequisites.length) lines.push('');
        if (!options.compact)
          for (const paragraph of paragraphs(scene.narrative.prose))
            lines.push(markdown(paragraph), '');
        lines.push(`##### ${markdown(documentTitle(scene))}`, '');
        const fields = receiptFields(scene.documentCard);
        if (fields.length)
          lines.push(
            ...fields.map((field) => `- ${markdown(detail(field))}`),
            '',
          );
        if (scene.expectation)
          lines.push(
            `> **${nextHeading(scene)}**：${markdown(describeStoryExpectation(scene.expectation))}`,
            '',
          );
      }
    }
  }
  return lines.join('\n').trimEnd();
}

/** Color is only enabled for interactive text, never Markdown/JSON or files. */
export function renderStoryText(
  stories: readonly BusinessStoryProjection[],
  options: { readonly compact?: boolean; readonly color: boolean },
): string {
  if (stories.length === 0) return emptyMessage;
  const paint = (code: number, value: string) =>
    options.color ? `\u001b[${code}m${value}\u001b[0m` : value;
  const lines = ['业务故事 · 业务示例', ''];
  lines.push('故事列表与分支', ...lineage(stories, inline), '');
  for (const story of stories) {
    lines.push(paint(36, inline(story.storyTitle)));
    if (!options.compact) lines.push(`业务目标：${inline(story.businessGoal)}`);
    for (const [index, scene] of story.scenes.entries()) {
      lines.push(
        '',
        paint(1, `${index + 1}. ${inline(scene.narrative.headline)}`),
        inline(handoff(scene)),
      );
      for (const { businessSummary, previousLocalIndex } of scene.prerequisites)
        if (previousLocalIndex !== undefined)
          lines.push(
            `承接第 ${previousLocalIndex} 步：${inline(businessSummary)}`,
          );
      if (!options.compact)
        lines.push('', ...paragraphs(scene.narrative.prose).map(inline), '');
      lines.push(`单据：${inline(documentTitle(scene))}`);
      for (const field of receiptFields(scene.documentCard))
        lines.push(`  · ${inline(detail(field))}`);
      if (scene.expectation)
        lines.push(
          `${nextHeading(scene)}：${inline(describeStoryExpectation(scene.expectation))}`,
        );
    }
    lines.push('');
  }
  return lines.join('\n').trimEnd();
}
