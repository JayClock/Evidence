import {
  buildForkTreeGroups,
  describeStoryExpectation,
  storyRoleLabel,
  type BusinessStoryProjection,
  type DocumentCardField,
  type StoryActSummary,
  type StoryScene,
} from '@evidence/model-core';
import { canonicalStepRef } from '@evidence/schema';

export interface StoryReferences {
  steps: Map<number, string>;
  journeys: Set<string>;
}

const emptyMessage = '当前模型中尚无领域故事。';
const inline = (value: string): string =>
  value
    .replace(/\r\n?|\n/gu, ' / ')
    // Strip control characters before adding our own terminal styling.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f-\u009f]/gu, '');
const html = (value: string): string =>
  inline(value)
    .replace(/&/gu, '&amp;')
    .replace(/</gu, '&lt;')
    .replace(/>/gu, '&gt;');
const markdown = (value: string): string =>
  html(value)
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

function renderForkList(
  stories: readonly BusinessStoryProjection[],
  format: (text: string) => string,
): string[] {
  const groups = buildForkTreeGroups(
    stories.map((projection) => ({
      id: projection.flowId,
      forkedFrom: projection.forkedFrom,
      projection,
    })),
  );
  const render = (
    { flowId, forkedFrom, storyTitle }: BusinessStoryProjection,
    depth: number,
  ) => {
    const source = forkedFrom
      ? ` ← ${canonicalStepRef(forkedFrom.storyId, forkedFrom.stepId)}`
      : '';
    return `${'  '.repeat(depth)}- ${format(`${storyTitle} (${flowId})${source}`)}`;
  };
  return groups.flatMap(({ root, descendants }) => [
    render(root.projection, 0),
    ...descendants.map(({ story, depth }) => render(story.projection, depth)),
  ]);
}

function renderScene(
  lines: string[],
  scene: StoryScene,
  ordinal: number,
  compact?: boolean,
  actSteps?: ReadonlyMap<number, string>,
  references?: StoryReferences,
) {
  lines.push(
    `#### ${ordinal}. ${markdown(scene.narrative.headline)}`,
    '',
    markdown(handoff(scene)),
    '',
  );
  const operation = references?.steps.get(scene.stepIndex);
  if (operation) lines.push(operation, '');
  for (const {
    businessSummary,
    previousLocalIndex,
    previousStepIndex,
  } of scene.prerequisites) {
    const reference =
      actSteps?.get(previousStepIndex) ??
      (previousLocalIndex === undefined
        ? undefined
        : `第 ${previousLocalIndex} 步`);
    if (reference)
      lines.push(`- **承接${reference}**：${markdown(businessSummary)}`);
  }
  if (scene.prerequisites.length) lines.push('');
  if (!compact)
    for (const paragraph of paragraphs(scene.narrative.prose))
      lines.push(markdown(paragraph), '');
  lines.push(`##### ${markdown(documentTitle(scene))}`, '');
  const fields = receiptFields(scene.documentCard);
  if (fields.length)
    lines.push(...fields.map((field) => `- ${markdown(detail(field))}`), '');
  if (scene.expectation)
    lines.push(
      `> **${nextHeading(scene)}**：${markdown(describeStoryExpectation(scene.expectation))}`,
      '',
    );
}

const actTitle = ({ storyTitle, alias, instanceLabel }: StoryActSummary) => {
  const qualifiers = [alias, instanceLabel].filter(Boolean);
  return qualifiers.length
    ? `${storyTitle}（${qualifiers.join(' · ')}）`
    : storyTitle;
};

function renderJourneyActs(
  lines: string[],
  acts: readonly StoryActSummary[],
  scenes: readonly StoryScene[],
  compact?: boolean,
  references?: StoryReferences,
) {
  const scenesByIndex = new Map(
    scenes.map((scene) => [scene.stepIndex, scene]),
  );
  const actNumbers = new Map(
    acts.map(({ actKey }, index) => [actKey, index + 1]),
  );
  const actSteps = new Map(
    acts.flatMap(({ stepIndexes }, index) =>
      stepIndexes.map(
        (step, ordinal) =>
          [step, `第 ${index + 1} 幕第 ${ordinal + 1} 步`] as const,
      ),
    ),
  );
  lines.push(
    '#### 端到端分幕总览',
    '',
    '| 幕 | 短故事 | 上下文 | 步数 | 关键产出凭证 | 移交目标 |',
    '| --- | --- | --- | --- | --- | --- |',
  );
  for (const [index, act] of acts.entries()) {
    const receipts = act.keyReceipts.map(({ label, highlights }) =>
      markdown(
        highlights.length ? `${label}（${highlights.join('、')}）` : label,
      ),
    );
    const targets = act.handoffTargets.map(
      (key) => `第 ${actNumbers.get(key)} 幕`,
    );
    lines.push(
      `| ${index + 1} | ${markdown(actTitle(act))} | ${markdown(act.contextLabel ?? act.contextRef ?? '—')} | ${act.stepIndexes.length} | ${receipts.join('、')} | ${targets.join('、') || '—'} |`,
    );
  }
  lines.push('');
  for (const [index, act] of acts.entries()) {
    lines.push(
      act.root ? '<details open>' : '<details>',
      `<summary>第 ${index + 1} 幕 · ${html(actTitle(act))}</summary>`,
      '',
    );
    for (const [ordinal, step] of act.stepIndexes.entries())
      renderScene(
        lines,
        scenesByIndex.get(step)!,
        ordinal + 1,
        compact,
        actSteps,
        references,
      );
    lines.push('</details>', '');
  }
}

export function renderStoryMarkdown(
  stories: readonly BusinessStoryProjection[],
  options: {
    readonly compact?: boolean;
    readonly references?: ReadonlyMap<string, StoryReferences>;
  } = {},
): string {
  if (stories.length === 0) return emptyMessage;
  const lines = ['# 业务故事', '', '> 业务示例 · 非真实凭证', ''];
  const groups = new Map<string, BusinessStoryProjection[]>();
  for (const story of stories) {
    if (story.journey) continue;
    const key = story.primaryContextRef ?? '';
    const group = groups.get(key) ?? [];
    group.push(story);
    groups.set(key, group);
  }
  const sections = [...groups.values()].map((group) => ({
    label: group[0]?.primaryContextLabel ?? group[0]?.primaryContextRef,
    group,
  }));
  const journeys = stories.filter(({ journey }) => journey);
  if (journeys.length)
    sections.push({ label: '端到端旅程（Journeys）', group: journeys });
  lines.push('## 故事列表与分支', '');
  for (const { group, label } of sections) {
    const forks = renderForkList(group, markdown);
    if (label)
      lines.push(
        `- **${markdown(label)}**`,
        ...forks.map((line) => `  ${line}`),
      );
    else lines.push(...forks);
  }
  lines.push('');
  for (const { group, label } of sections) {
    if (label) lines.push(`## ${markdown(label)}`, '');
    for (const story of group) {
      const heading = label ? '###' : '##';
      const references = options.references?.get(story.flowId);
      if (references) lines.push(`<a id="story-${story.flowId}"></a>`, '');
      lines.push(`${heading} ${markdown(story.storyTitle)}`, '');
      if (references?.journeys.size)
        lines.push(
          `**端到端旅程** ${[...references.journeys].join(' · ')}`,
          '',
        );
      if (!options.compact)
        lines.push(`**业务目标**：${markdown(story.businessGoal)}`, '');
      if (story.acts?.length) {
        renderJourneyActs(
          lines,
          story.acts,
          story.scenes,
          options.compact,
          references,
        );
      } else {
        for (const [index, scene] of story.scenes.entries())
          renderScene(
            lines,
            scene,
            index + 1,
            options.compact,
            undefined,
            references,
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
  lines.push('故事列表与分支', ...renderForkList(stories, inline), '');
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
