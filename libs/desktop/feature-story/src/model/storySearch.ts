import {
  storyActKeyOf,
  type DomainGraph,
  type FlowScenarioTrace,
  type FlowPrefixProgress,
} from '@evidence/model-core';
import type { DeliveryStoryFlow } from '@evidence/desktop-contracts/delivery';
import type { StoryLocation } from './storyLocation';
import type { TriageItem } from './triageItems';
import type { SupportingService } from './supportingStorySources';

export type StorySearchFilter =
  | 'all'
  | 'journeys'
  | 'stories'
  | 'breach'
  | 'reads';

export interface StorySearchResult {
  id: string;
  group: string;
  groupId: string;
  label: string;
  detail?: string;
  type: StorySearchFilter;
  breach?: boolean;
  unready?: boolean;
  terms: readonly string[];
  fieldTerms?: readonly string[];
  step?: {
    key: string;
    sequence: number;
    label: string;
    entityLabel?: string;
    detail?: string;
  };
  destination:
    | { kind: 'flow'; location: Omit<StoryLocation, 'source'> }
    | { kind: 'read'; id: string; routeId?: string }
    | { kind: 'support'; serviceId: string; credentialId: string }
    | { kind: 'domain'; id: string; storyId?: string };
}

export function buildStorySearchIndex({
  flows,
  graph,
  progress,
  coverage,
  routes,
  diagnostics,
  inbox,
  contexts,
  supporting,
  supportingServices = [],
  reads,
}: {
  flows: readonly FlowScenarioTrace[];
  graph: DomainGraph;
  progress: ReadonlyMap<string, FlowPrefixProgress>;
  coverage?: readonly DeliveryStoryFlow[];
  routes?: readonly {
    id: string;
    method: string;
    path: string;
    operationId: string;
    summary?: string;
  }[];
  diagnostics: ReadonlyMap<
    string,
    ReadonlyMap<
      number,
      readonly {
        label: string;
        detail?: string;
        blocking: boolean;
        ruleId?: string;
      }[]
    >
  >;
  inbox: readonly TriageItem[];
  contexts: ReadonlyMap<string, string>;
  supporting?: readonly { id: string; contextRef: string; title: string }[];
  supportingServices?: readonly SupportingService[];
  reads?: readonly {
    id: string;
    title: string;
    terms: readonly string[];
    routes: readonly { id: string; label: string; terms: readonly string[] }[];
  }[];
}) {
  const rows: StorySearchResult[] = [];
  const bindings = new Map(coverage?.map((flow) => [flow.storyId, flow.steps]));
  const routeById = new Map(routes?.map((route) => [route.id, route]));
  const storyTitles = new Map(
    graph.document.stories.map(({ id, title }) => [id, title]),
  );
  for (const flow of flows) {
    const { flowId, flowTitle } = flow;
    const structure = flow.source === 'structural';
    const type = flow.journey ? 'journeys' : structure ? 'all' : 'stories';
    const breach = flow.kind === 'breach_branch' || !!flow.exception;
    const group = flowTitle;
    const context = flow.primaryContextRef ?? '';
    const terms = [
      flowTitle,
      flowId,
      context,
      contexts.get(context) ?? '',
      flow.forkedFrom?.reason ?? '',
      flow.forkedFrom?.triggerRuleRef ?? '',
    ];
    const prefix = progress.get(flowId) ?? flow.prefixProgress;
    rows.push({
      id: JSON.stringify([flowId]),
      type,
      breach,
      group,
      groupId: flowId,
      label: flowTitle,
      detail: structure ? '自动推导 · 仅预览' : undefined,
      terms,
      destination: { kind: 'flow', location: { flowId } },
    });
    const acts = new Map<string, number>();
    const steps = flow.steps.filter(
      ({ origin }) => flow.journey || origin === 'local',
    );
    const stepBindings = new Map(
      bindings.get(flowId)?.map((step) => [step.ref, step]),
    );
    for (const [index, step] of steps.entries()) {
      const act = storyActKeyOf(step);
      if (!acts.has(act)) acts.set(act, acts.size + 1);
      const actLabel = flow.journey ? `幕 ${acts.get(act)}` : '';
      const actor = [
        step.actorRef,
        step.targetActorRef,
        step.responsibleRoleRef,
      ].flatMap((ref) => (ref ? [ref, graph.getEntity(ref)?.label ?? ''] : []));
      const rules = graph
        .rulesAffecting(step.entityId)
        .flatMap(({ id, label, expression }) => [id, label, expression]);
      const findings = diagnostics.get(flowId)?.get(step.sequence) ?? [];
      const failedRule = findings.find(
        ({ blocking, ruleId }) => blocking && ruleId,
      );
      const binding = stepBindings.get(step.ref);
      const route = binding?.routeId
        ? routeById.get(binding.routeId)
        : undefined;
      const waiting =
        step.acceptanceStatus === 'waiting_upstream' ||
        (prefix?.frontierStepSequence !== undefined &&
          step.sequence > prefix.frontierStepSequence);
      const missing =
        binding?.routeId === null &&
        !binding.slot &&
        !(
          waiting &&
          binding.bindingError?.startsWith('requires preceding step ')
        );
      const frontier = prefix?.frontierStepSequence === step.sequence;
      const reason =
        failedRule?.label ??
        (frontier ? (step.gaps[0] ?? '验收前沿缺口') : undefined) ??
        (missing ? (binding.bindingError ?? '缺少验收路由') : undefined);
      const readiness =
        reason ??
        (waiting
          ? '等待上游'
          : step.acceptanceStatus === 'compiled' ||
              (prefix && index < prefix.compiledCount)
            ? '已编译'
            : '编译状态未知');
      const detail = [
        actLabel,
        step.instanceLabel,
        step.prerequisiteAlias,
        structure ? '仅预览' : readiness,
      ]
        .filter(Boolean)
        .join(' · ');
      const label = `${index + 1}. ${step.entityLabel} · ${step.activity}`;
      const stepInfo = {
        key: step.ref,
        sequence: step.sequence,
        label,
        entityLabel: step.entityLabel,
        detail,
      };
      const location = { flowId, stepKey: step.ref };
      const id = [flowId, step.ref];
      const stepResult: StorySearchResult = {
        id: JSON.stringify(id),
        type,
        breach,
        group,
        groupId: flowId,
        label,
        detail,
        step: stepInfo,
        unready: !structure && !!reason,
        terms: [
          label,
          storyTitles.get(step.storyId) ?? '',
          [actLabel, step.prerequisiteAlias].filter(Boolean).join(' '),
          step.stepId,
          step.entityId,
          actLabel,
          step.instanceLabel ?? '',
          step.prerequisiteAlias ?? '',
          step.narration ?? '',
          contexts.get(step.contextRef ?? '') ?? '',
          ...actor,
          ...rules,
          ...step.gaps,
          ...findings.flatMap(({ label, detail, ruleId }) => [
            label,
            detail ?? '',
            ruleId ?? '',
          ]),
        ],
        destination: { kind: 'flow', location },
      };
      rows.push(stepResult);
      if (route || binding?.routeId) {
        const label = route
          ? `${route.method.toUpperCase()} ${route.path}`
          : (binding?.routeId ?? '');
        rows.push({
          ...stepResult,
          id: JSON.stringify([...id, 'route']),
          label,
          detail: [stepInfo.label, detail].filter(Boolean).join(' · '),
          terms: [
            label,
            binding?.routeId ?? '',
            route?.operationId ?? '',
            route?.summary ?? '',
          ],
          destination: {
            kind: 'flow',
            location: { ...location, engineering: true },
          },
        });
      }
      // The document card projects these example keys. Do not read values or
      // request additional story projections to build the workspace index.
      const attributes = new Map(
        graph.attributesOf(step.entityId).map((field) => [field.name, field]),
      );
      for (const name of Object.keys(step.values)) {
        if (name === 'id' || name === 'ref') continue;
        const label = attributes.get(name)?.label ?? name;
        rows.push({
          ...stepResult,
          id: JSON.stringify([...id, 'field', name]),
          label,
          detail: [label === name ? undefined : name, stepInfo.label, detail]
            .filter(Boolean)
            .join(' · '),
          terms: [label, name],
          fieldTerms: [label, name],
          destination: {
            kind: 'flow',
            location: { ...location, fieldName: name },
          },
        });
      }
    }
  }
  const stepsByLocation = new Map(
    rows
      .filter(
        ({ step, destination }) =>
          step &&
          destination.kind === 'flow' &&
          !destination.location.fieldName &&
          !destination.location.engineering,
      )
      .map((row) => [row.id, row]),
  );
  for (const { flowId, stepKey, title, kind, id } of inbox) {
    const step = stepsByLocation.get(JSON.stringify([flowId, stepKey]));
    if (!step) continue;
    rows.push({
      ...step,
      id: JSON.stringify([kind, id]),
      label: title,
      terms: [title, id, kind === 'assumption' ? '口径' : '争议'],
      unready: false,
      destination: {
        kind: 'flow',
        location: { flowId, stepKey, item: { kind, id } },
      },
    });
  }
  for (const [id, label] of contexts) {
    const stories = supporting?.filter(({ contextRef }) => contextRef === id);
    if (!stories?.length) continue;
    rows.push({
      id: JSON.stringify(['domain', id]),
      type: 'all',
      group: '支撑域',
      groupId: 'domain',
      label,
      terms: [id, label],
      destination: { kind: 'domain', id },
    });
    for (const story of stories)
      rows.push({
        id: JSON.stringify(['domain', id, story.id]),
        type: 'all',
        group: label,
        groupId: id,
        label: story.title,
        terms: [story.id, story.title, label],
        destination: { kind: 'domain', id, storyId: story.id },
      });
  }
  for (const service of supportingServices) {
    for (const credential of service.credentials) {
      const viaLabel = service.label + ' · ' + credential.label;
      const terms = [
        '支撑域',
        '凭证来源',
        viaLabel,
        service.label,
        credential.label,
        ...service.terms,
        ...credential.terms,
      ];
      const id = ['support', service.id, credential.id];
      const group = {
        group: '支撑域 · ' + service.label,
        groupId: JSON.stringify(['support', service.id]),
      };
      rows.push({
        ...group,
        id: JSON.stringify(id),
        type: 'all',
        label: viaLabel,
        detail: '凭证来源 · 只读',
        terms,
        destination: {
          kind: 'support',
          serviceId: service.id,
          credentialId: credential.id,
        },
      });
      for (const target of credential.targets) {
        const { flowId, stepRef, fieldName, fieldLabel, label, candidate } =
          target;
        const step = stepsByLocation.get(JSON.stringify([flowId, stepRef]));
        if (!step) continue;
        rows.push({
          ...group,
          id: JSON.stringify([...id, flowId, stepRef, fieldName]),
          type: step.type,
          breach: step.breach,
          label,
          detail: viaLabel + (candidate ? ' · 候选字段' : ''),
          terms: [label, fieldLabel, fieldName, ...terms],
          fieldTerms: [fieldLabel, fieldName],
          destination: {
            kind: 'flow',
            location: { flowId, stepKey: stepRef, fieldName, viaLabel },
          },
        });
      }
    }
  }
  for (const { id, title, terms, routes: readRoutes } of reads ?? []) {
    const story: StorySearchResult = {
      id: JSON.stringify(['read', id]),
      type: 'reads',
      group: '查阅故事',
      groupId: 'read',
      label: title,
      detail: '只读',
      terms: [title, id, ...terms],
      destination: { kind: 'read', id },
    };
    rows.push(story);
    for (const route of readRoutes)
      rows.push({
        ...story,
        id: JSON.stringify(['read', id, route.id]),
        label: route.label,
        detail: title + ' · 只读',
        terms: [route.label, ...route.terms],
        destination: { kind: 'read', id, routeId: route.id },
      });
  }
  return rows;
}

export function searchStories(
  index: readonly StorySearchResult[],
  query: string,
  filter: StorySearchFilter = 'all',
  onlyUnready = false,
) {
  const text = query.trim().toLowerCase();
  if (!text && !onlyUnready) return [];
  return index
    .filter(
      (row) =>
        (filter === 'all' ||
          (filter === 'breach' ? row.breach : row.type === filter)) &&
        (!onlyUnready || row.unready) &&
        (text
          ? row.terms.some((term) => term.toLowerCase().includes(text))
          : row.destination.kind === 'flow' &&
            !row.destination.location.fieldName &&
            !row.destination.location.engineering),
    )
    .sort(
      (a, b) =>
        Number(
          b.fieldTerms?.some((term) => term.toLowerCase() === text) ?? false,
        ) -
        Number(
          a.fieldTerms?.some((term) => term.toLowerCase() === text) ?? false,
        ),
    );
}
