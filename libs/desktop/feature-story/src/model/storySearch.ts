import {
  formatBusinessQuantity,
  storyActKeyOf,
  storyLocationKey,
  type FlowPrefixProgress,
  type WorkspaceSearchRecords,
} from '@evidence/model-core';
import { indexDeliveryOccurrences } from '@evidence/acceptance-compiler';
import type { LiveDeliveryPreview } from '@evidence/desktop-contracts/delivery';
import { canonicalStepRef } from '@evidence/schema';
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
  records,
  progress,
  analysis,
  diagnostics,
  inbox,
  contexts,
  supporting,
  supportingServices = [],
}: {
  records: WorkspaceSearchRecords;
  progress: ReadonlyMap<string, FlowPrefixProgress>;
  analysis?: LiveDeliveryPreview | null;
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
}) {
  const rows: StorySearchResult[] = [];
  const stepsByLocation = new Map<string, StorySearchResult>();
  const delivery = analysis ? indexDeliveryOccurrences(analysis) : undefined;
  for (const flow of records.flows) {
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
    for (const { step, ordinal } of records.occurrencesOf(flow)) {
      const act = storyActKeyOf(step);
      if (!acts.has(act)) acts.set(act, acts.size + 1);
      const actLabel = flow.journey ? `幕 ${acts.get(act)}` : '';
      const actor = [
        step.actorRef,
        step.targetActorRef,
        step.responsibleRoleRef,
      ].flatMap((ref) => (ref ? [ref, records.entity(ref)?.label ?? ''] : []));
      const findings = diagnostics.get(flowId)?.get(step.sequence) ?? [];
      const failedRule = findings.find(
        ({ blocking, ruleId }) => blocking && ruleId,
      );
      const binding = delivery?.storyCall(flowId, step.ref)?.step;
      const route = binding?.routeId
        ? delivery?.routes.get(binding.routeId)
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
              (prefix && ordinal <= prefix.compiledCount)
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
      const label = `${ordinal}. ${step.entityLabel} · ${step.activity}`;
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
        id: storyLocationKey(flowId, step.ref),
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
          records.storyTitle(step.storyId) ?? '',
          [actLabel, step.prerequisiteAlias].filter(Boolean).join(' '),
          step.stepId,
          step.ref,
          step.entityId,
          actLabel,
          step.instanceLabel ?? '',
          step.prerequisiteAlias ?? '',
          step.narration ?? '',
          contexts.get(step.contextRef ?? '') ?? '',
          ...actor,
          ...records.ruleTermsOf(step.entityId),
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
      stepsByLocation.set(stepResult.id, stepResult);
      if (route) {
        const label = `${route.method.toUpperCase()} ${route.path}`;
        rows.push({
          ...stepResult,
          id: JSON.stringify([...id, 'route']),
          label,
          detail: [stepInfo.label, detail].filter(Boolean).join(' · '),
          terms: [label, route.id, route.operationId, route.summary],
          destination: {
            kind: 'flow',
            location: { ...location, engineering: true },
          },
        });
      }
      // Index modeled amounts only. Free text and technical identifiers can contain private data.
      for (const name of Object.keys(step.values)) {
        if (name === 'id' || name === 'ref') continue;
        const attribute = records.field(step.entityId, name);
        const label = attribute?.label ?? name;
        const amount =
          attribute?.valueType === 'money'
            ? formatBusinessQuantity(attribute, step.values[name], 'symbol')
            : undefined;
        rows.push({
          ...stepResult,
          id: JSON.stringify([...id, 'field', name]),
          label,
          detail: [
            amount,
            label === name ? undefined : name,
            stepInfo.label,
            detail,
          ]
            .filter(Boolean)
            .join(' · '),
          terms: amount
            ? [label, name, amount, amount.replaceAll(',', '')]
            : [label, name],
          fieldTerms: [label, name],
          destination: {
            kind: 'flow',
            location: { ...location, fieldName: name },
          },
        });
      }
    }
  }
  for (const { flowId, stepKey, title, kind, id } of inbox) {
    const step = stepsByLocation.get(storyLocationKey(flowId, stepKey));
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
        const step = stepsByLocation.get(storyLocationKey(flowId, stepRef));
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
  const readRoutes = new Map(
    delivery
      ?.readCalls()
      .map(({ route, location }) => [location.stepKey, route]),
  );
  for (const { id, title, steps } of records.readStories) {
    const story: StorySearchResult = {
      id: JSON.stringify(['read', id]),
      type: 'reads',
      group: '查阅故事',
      groupId: 'read',
      label: title,
      detail: '只读',
      terms: [
        title,
        id,
        ...steps.flatMap(
          ({ actorRef, targetEntityRef, halRel, sourceStepRef }) => [
            actorRef,
            records.entity(actorRef)?.label ?? '',
            targetEntityRef,
            records.entity(targetEntityRef)?.label ?? '',
            halRel ?? '',
            sourceStepRef ?? '',
          ],
        ),
      ],
      destination: { kind: 'read', id },
    };
    rows.push(story);
    if (readRoutes.size === 0) continue;
    const seen = new Set<string>();
    for (const step of steps) {
      const route = readRoutes.get(canonicalStepRef(id, step.id));
      if (!route || seen.has(route.id)) continue;
      seen.add(route.id);
      const label = 'GET ' + route.path;
      rows.push({
        ...story,
        id: JSON.stringify(['read', id, route.id]),
        label,
        detail: title + ' · 只读',
        terms: [label, route.id, route.path, route.operationId, route.summary],
        destination: { kind: 'read', id, routeId: route.id },
      });
    }
  }
  for (const row of rows) {
    row.terms = row.terms.map((term) => term.toLowerCase());
    row.fieldTerms = row.fieldTerms?.map((term) => term.toLowerCase());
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
  const fields: StorySearchResult[] = [];
  const other: StorySearchResult[] = [];
  for (const row of index) {
    if (
      filter !== 'all' &&
      (filter === 'breach' ? !row.breach : row.type !== filter)
    )
      continue;
    if (onlyUnready && !row.unready) continue;
    if (text) {
      if (!row.terms.some((term) => term.includes(text))) continue;
    } else if (
      row.destination.kind !== 'flow' ||
      row.destination.location.fieldName ||
      row.destination.location.engineering
    )
      continue;
    (row.fieldTerms?.includes(text) ? fields : other).push(row);
  }
  return fields.length ? fields.concat(other) : other;
}
