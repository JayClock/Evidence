import { posix } from 'node:path';
import {
  bindStoryFlowsToRoutes,
  operationRelsOf,
  splitOpenApiContract,
  type DeliveryBundle,
  type SplitOpenApiContract,
} from '@evidence/api';
import type { BoundStoryStep } from '@evidence/api/delivery';
import type { BusinessStoryProjection } from '@evidence/model-core';
import { WORKSPACE_RELATIVE_PATHS } from '@evidence/model-io';
import { canonicalStepRef, type DomainModelDocument } from '@evidence/schema';
import { renderStoryMarkdown, type StoryReferences } from './storyReporter.js';

const text = (value: string) =>
  value
    .replace(/[\r\n]+/g, ' ')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replace(/([\\`*_[\]|])/g, '\\$1');
const diagramLabel = (value: string) =>
  value
    .replace(/[\r\n]+/g, ' ')
    .replace(/["#&<>`]/g, (char) => `#${char.charCodeAt(0)};`);
const { storiesDir, releaseDir } = WORKSPACE_RELATIVE_PATHS;
const release = posix.relative(storiesDir, releaseDir);

/** Use the same expanded steps and selected routes as acceptance, including delegated calls and repeats. */
export function renderStoryReports(
  model: DomainModelDocument,
  delivery: DeliveryBundle,
  stories: readonly BusinessStoryProjection[],
  {
    compact,
    split = splitOpenApiContract(delivery.openapi),
  }: { compact?: boolean; split?: SplitOpenApiContract } = {},
) {
  const flows = bindStoryFlowsToRoutes(model, delivery.routes);
  const journeys = new Map(model.journeys.map((j) => [j.id, j]));
  const roots = new Set(model.journeys.map((j) => j.rootStoryId));
  const labels = new Map(model.entities.map((e) => [e.id, e.label]));
  const sources = new Map(model.stories.map((s) => [s.id, s]));
  const rels = operationRelsOf(delivery);
  const references = new Map<string, StoryReferences>();
  const providers = new Map<string, Set<string>>();
  const operation = ({
    route,
    slot,
    storyId,
    stepId,
  }: BoundStoryStep): string => {
    if (slot) {
      const choices = providers.get(canonicalStepRef(storyId, stepId));
      return choices?.size
        ? `旅程提供方 ${[...choices].join(' 或 ')}`
        : '待绑定旅程提供方';
    }
    if (!route) return '未绑定已发布操作';
    const file = split.pathFileByPath.get(route.path)!;
    const rel = [...(rels.get(route.id) ?? [])]
      .map((name) => `\`${name}\``)
      .join(' · ');
    return `[\`${route.operationId}\`](${release}/${file}#/${route.method.toLowerCase()})${rel ? ' · ' + rel : ' · 直接调用'}`;
  };
  for (const flow of flows) {
    const journey = journeys.get(flow.storyId);
    if (!journey) continue;
    for (const binding of journey.roleBindings ?? []) {
      const slot = canonicalStepRef(journey.rootStoryId, binding.slotStepRef);
      const returns = flow.steps.filter((step) => {
        const frame = step.callStack?.at(-1);
        return (
          frame &&
          canonicalStepRef(frame.parentStoryId, frame.slotStepId) === slot &&
          step.storyId === binding.providerStoryId &&
          step.stepId === binding.returnStepId
        );
      });
      const choices = providers.get(slot) ?? new Set<string>();
      for (const step of returns) choices.add(operation(step));
      providers.set(slot, choices);
    }
  }
  for (const flow of flows)
    references.set(flow.storyId, {
      steps: new Map(
        flow.steps.map((step) => [step.sequence, operation(step)]),
      ),
      journeys: new Set(),
    });
  const lines = [
    '# 端到端旅程',
    '',
    `[业务故事](story.md) · [交互地图](${release}/interaction-map.json) · [OpenAPI](${release}/openapi.json)`,
    '',
  ];
  // Existing story prerequisites are also useful when a workspace has no named journey.
  const composed = flows.filter(
    (flow) =>
      flow.journey ||
      (!roots.has(flow.storyId) && flow.prerequisiteRefs.length),
  );
  if (!composed.length)
    lines.push(
      '当前模型没有跨故事旅程。各步骤的操作与链接关系见[业务故事](story.md)。',
    );
  for (const flow of composed) {
    const journey = journeys.get(flow.storyId);
    const id = `journey-${flow.storyId}`;
    const link = (anchor: string) =>
      `[${text(flow.title)}](journeys.md#${anchor})`;
    references.get(flow.storyId)!.journeys.add(link(id));
    lines.push(
      `<a id="${id}"></a>`,
      '',
      `## ${text(flow.title)}`,
      '',
      `起点故事 [\`${journey?.rootStoryId ?? flow.storyId}\`](story.md#story-${journey?.rootStoryId ?? flow.storyId})`,
      '',
    );
    if (journey?.description) lines.push(text(journey.description), '');
    for (const [alias, story] of Object.entries(
      journey?.prerequisiteOverrides ?? {},
    ))
      lines.push(`- 前置替换 \`${alias}\` → \`${story}\``);
    for (const binding of journey?.roleBindings ?? []) {
      const inputs = Object.entries(binding.inputBindings ?? {}).map(
        ([name, ref]) => `\`${name}\` ← \`${ref}\``,
      );
      lines.push(
        `- 角色绑定 \`${binding.slotStepRef}\` → [\`${binding.providerStoryId}#${binding.returnStepId}\`](story.md#story-${binding.providerStoryId})${inputs.length ? ' · ' + inputs.join(' · ') : ''}`,
      );
    }
    if (lines.at(-1) !== '') lines.push('');
    lines.push('```mermaid', 'flowchart TD');
    const seen = new Set<string>();
    const rows = [];
    for (const step of flow.steps) {
      const story = sources.get(step.storyId)!;
      const context =
        labels.get(story.primaryContextRef) ?? story.primaryContextRef;
      const anchor = `${id}-step-${step.sequence}`;
      if (!seen.has(step.storyId) && step.storyId !== flow.storyId)
        references.get(step.storyId)?.journeys.add(link(anchor));
      seen.add(step.storyId);
      const display = `${step.actorLabel} · ${step.workObjectLabel}`;
      lines.push(
        `  s${step.sequence}["${step.sequence}. ${diagramLabel(display)}"]`,
      );
      if (step.sequence > 1)
        lines.push(`  s${step.sequence - 1} --> s${step.sequence}`);
      rows.push(
        `| <a id="${anchor}"></a>${step.sequence} | ${text(context)} · [${text(story.title)}](story.md#story-${story.id}) | \`${step.ref}\` | ${text(display)} | ${operation(step)} |`,
      );
    }
    lines.push(
      '```',
      '',
      '| 步骤 | 上下文与故事 | 步骤引用 | 执行方与凭证 | operationId 与 HAL rel |',
      '| --- | --- | --- | --- | --- |',
      ...rows,
      '',
    );
  }
  return {
    'story.md':
      renderStoryMarkdown(stories, { compact, references }).trimEnd() + '\n',
    'journeys.md': lines.join('\n').trimEnd() + '\n',
  };
}
