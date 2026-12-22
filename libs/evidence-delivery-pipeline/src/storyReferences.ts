import { posix } from 'node:path';
import {
  bindStoryFlowsToRoutes,
  operationRelsOf,
  openApiEntry,
  type DeliveryBundle,
} from '@evidence/api';
import { openApiOperationPointer } from '@evidence/api/delivery';
import type { BusinessStoryProjection } from '@evidence/model-core';
import { WORKSPACE_RELATIVE_PATHS } from '@evidence/model-io';
import {
  canonicalStepRef,
  compactCanonicalJson,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  renderStoryMarkdown,
  renderJourneyActs,
  type StoryReferences,
} from './storyReporter.js';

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
export function projectStoryReports(
  model: DomainModelDocument,
  delivery: DeliveryBundle,
  stories: readonly BusinessStoryProjection[],
) {
  const rels = operationRelsOf(delivery);
  const labels = new Map(model.entities.map((e) => [e.id, e.label]));
  const sources = new Map(model.stories.map((s) => [s.id, s]));
  const flows = bindStoryFlowsToRoutes(model, delivery.routes).map((flow) => ({
    storyId: flow.storyId,
    title: flow.title,
    journey: !!flow.journey,
    exception: !!flow.exception,
    steps: flow.steps.map(
      ({
        sequence,
        actorLabel,
        workObjectLabel,
        ref,
        storyId,
        stepId,
        slot,
        callStack,
        route,
      }) => {
        const story = sources.get(storyId)!;
        return {
          sequence,
          actorLabel,
          workObjectLabel,
          ref,
          storyId,
          stepId,
          title: story.title,
          context:
            labels.get(story.primaryContextRef) ?? story.primaryContextRef,
          slot: !!slot,
          caller: callStack?.at(-1),
          route: route && {
            operationId: route.operationId,
            pointer: openApiOperationPointer(route.path, route.method),
            relations: [...(rels.get(route.id) ?? [])],
          },
        };
      },
    ),
  }));
  return {
    kind: 'StoryReports' as const,
    source: { modelId: delivery.modelId, modelDigest: delivery.digests.model },
    stories,
    flows,
    journeys: model.journeys.map(
      ({
        id,
        description,
        rootStoryId,
        prerequisiteBindings,
        roleBindings,
      }) => ({
        id,
        description,
        rootStoryId,
        prerequisiteBindings,
        roleBindings,
      }),
    ),
  };
}

type StoryReports = ReturnType<typeof projectStoryReports>;
export function publishStoryReports(
  ...args: Parameters<typeof projectStoryReports>
) {
  const json = compactCanonicalJson(projectStoryReports(...args)) + '\n';
  return { 'stories.json': json, ...renderStoryReports(JSON.parse(json)) };
}

export function renderStoryReports(
  { stories, flows, journeys: publishedJourneys }: StoryReports,
  {
    compact,
    journeyId,
  }: {
    compact?: boolean;
    journeyId?: string;
  } = {},
) {
  const journeys = new Map(publishedJourneys.map((j) => [j.id, j]));
  const projections = new Map(stories.map((story) => [story.flowId, story]));
  const references = new Map<string, StoryReferences>();
  const providers = new Map<string, Set<string>>();
  const operation = ({
    route,
    slot,
    storyId,
    stepId,
  }: StoryReports['flows'][number]['steps'][number]): string => {
    if (slot) {
      const choices = providers.get(canonicalStepRef(storyId, stepId));
      return choices?.size
        ? `旅程提供方 ${[...choices].join(' 或 ')}`
        : '待绑定旅程提供方';
    }
    if (!route) return '未绑定已发布操作';
    const pointer = route.pointer.replaceAll('(', '%28').replaceAll(')', '%29');
    const rel = route.relations.map((name) => `\`${name}\``).join(' · ');
    return `[\`${route.operationId}\`](${release}/${openApiEntry}${pointer})${rel ? ' · ' + rel : ' · 直接调用'}`;
  };
  for (const flow of flows) {
    const journey = journeys.get(flow.storyId);
    if (!journey) continue;
    for (const binding of journey.roleBindings ?? []) {
      const slot = canonicalStepRef(journey.rootStoryId, binding.slotStepRef);
      const returns = flow.steps.filter((step) => {
        const frame = step.caller;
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
  const composed = flows.filter(
    (flow) => flow.journey && (!journeyId || journeyId === flow.storyId),
  );
  if (!composed.length)
    lines.push(
      '当前模型没有显式旅程。各步骤的操作与链接关系见[业务故事](story.md)。',
    );
  for (const exception of [false, true]) {
    const group = composed.filter(
      (flow) => Boolean(flow.exception) === exception,
    );
    if (!group.length) continue;
    lines.push(exception ? '## 异常与补救旅程' : '## 正常端到端旅程', '');
    for (const flow of group) {
      const journey = journeys.get(flow.storyId)!;
      const id = `journey-${flow.storyId}`;
      const link = (anchor: string) =>
        `[${text(flow.title)}](journeys.md#${anchor})`;
      lines.push(
        `<a id="${id}"></a>`,
        '',
        `### ${text(flow.title)}`,
        '',
        `起点故事 [\`${journey.rootStoryId}\`](story.md#story-${journey.rootStoryId})`,
        '',
      );
      if (journey.description) lines.push(text(journey.description), '');
      for (const {
        targetRef,
        providerStoryId,
        stepId,
        instanceOverrides,
      } of journey.prerequisiteBindings ?? []) {
        const details = [
          providerStoryId &&
            `[\`${providerStoryId}\`](story.md#story-${providerStoryId})`,
          stepId && `截至 \`${stepId}\``,
          instanceOverrides?.label && text(instanceOverrides.label),
          instanceOverrides?.timeShift &&
            `时钟偏移 \`${instanceOverrides.timeShift}\``,
          ...Object.keys(instanceOverrides?.steps ?? {}).map(
            (step) => `演练步骤 \`${step}\``,
          ),
        ].filter(Boolean);
        lines.push(
          `- 前置绑定 \`${targetRef}\`${details.length ? ' · ' + details.join(' · ') : ''}`,
        );
      }
      for (const binding of journey.roleBindings ?? []) {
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
        const anchor = `${id}-step-${step.sequence}`;
        if (!seen.has(step.storyId))
          references.get(step.storyId)?.journeys.add(link(anchor));
        seen.add(step.storyId);
        const display = `${step.actorLabel} · ${step.workObjectLabel}`;
        lines.push(
          `  s${step.sequence}["${step.sequence}. ${diagramLabel(display)}"]`,
        );
        if (step.sequence > 1)
          lines.push(`  s${step.sequence - 1} --> s${step.sequence}`);
        rows.push(
          `| <a id="${anchor}"></a>${step.sequence} | ${text(step.context)} · [${text(step.title)}](story.md#story-${step.storyId}) | \`${step.ref}\` | ${text(display)} | ${operation(step)} |`,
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
      const projection = projections.get(flow.storyId);
      if (projection?.acts?.length)
        renderJourneyActs(
          lines,
          projection.acts,
          projection.scenes,
          compact,
          references.get(flow.storyId),
        );
    }
  }
  return {
    'story.md':
      renderStoryMarkdown(stories, { compact, references }).trimEnd() + '\n',
    'journeys.md': lines.join('\n').trimEnd() + '\n',
  };
}
