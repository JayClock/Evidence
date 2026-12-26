import {
  EntityRefSchema,
  ModelMutationError,
  resolveEntityInDraft,
} from '@evidence/model-session/contracts';
import {
  buildForkTreeGroups,
  createDomainGraph,
  executeRule,
  extractRuleAttributeAccesses,
  resolveStory,
  resolveJourney,
  storyStepObservations,
  type StoryStepObservation,
} from '@evidence/model-core';
import {
  derivationDiagnostics,
  detectStoryDrift,
  evaluateScenario,
  rehearseAggregate,
  readResponsePath,
} from '@evidence/fulfillment';
import {
  DomainIdSchema,
  equalJsonData,
  ownerContextOf,
  TimestampSchema,
  type DomainModelDocument,
  type RuleAST,
} from '@evidence/schema';
import { z } from 'zod';
import {
  flowRecordsByType,
  flowTypeSchema,
  type FlowRecord,
} from './flowLookup.js';

export const entitySearchParameters = z.strictObject({
  query: z.string().trim().min(1).optional(),
  category: z.enum(['context', 'participant', 'role', 'evidence']).optional(),
  kind: z.string().trim().min(1).optional(),
  contextRef: EntityRefSchema.optional(),
  limit: z.int().min(1).max(100).optional(),
});

export function searchModelEntities(
  document: DomainModelDocument,
  {
    query,
    category,
    kind,
    contextRef,
    limit = 20,
  }: z.infer<typeof entitySearchParameters>,
) {
  const term = query?.toLowerCase();
  const graph = createDomainGraph(document);
  const contextId = contextRef && resolveEntityInDraft(document, contextRef).id;
  const matches = document.entities.filter(
    (entity) =>
      (category === undefined || entity.category === category) &&
      (kind === undefined || entity.kind === kind) &&
      (contextId === undefined || ownerContextOf(entity) === contextId) &&
      (term === undefined ||
        [entity.key, entity.name, entity.label].some((value) =>
          value.toLowerCase().includes(term),
        )),
  );
  return {
    total: matches.length,
    items: matches.slice(0, limit).map((entity) => {
      const { id, key, name, label, category, kind } = entity;
      const observations: StoryStepObservation[] =
        category === 'evidence'
          ? storyStepObservations(entity, document.rules, graph).filter(
              ({ required }) => required,
            )
          : [];
      return {
        id,
        key,
        name,
        label,
        category,
        kind,
        ...('contextRef' in entity && { contextRef: entity.contextRef }),
        ...(observations.length && { requiredStepObservations: observations }),
      };
    }),
  };
}

export const storyInspectionParameters = z
  .strictObject({
    storyId: DomainIdSchema.optional(),
    type: flowTypeSchema.optional(),
    includeResolvedSteps: z.boolean().optional(),
    includeDrift: z.boolean().optional(),
    reviewFrom: TimestampSchema.optional().describe(
      '补录历史事件时传入已知的带时区时点。仅用于 type=story，列出该时点起及时间未定的本地步骤供核对，不裁剪故事。',
    ),
  })
  .refine(({ storyId, type }) => storyId !== undefined || type === undefined, {
    message:
      '指定 type 时必须同时传 storyId。仅按类型列目录请用 search_model_flows。',
  })
  .refine(({ type, reviewFrom }) => !reviewFrom || type === 'story', {
    message: 'reviewFrom 需要指定 type=story 和履约故事的 storyId。',
  });

function reviewStoryTime(
  story: DomainModelDocument['stories'][number],
  reviewFrom: string,
) {
  const boundary = Date.parse(reviewFrom);
  const atOrAfter: { stepId: string; asOf: string }[] = [];
  const undatedStepIds: string[] = [];
  for (const { id, asOf } of story.steps) {
    if (!asOf) undatedStepIds.push(id);
    else if (Date.parse(asOf) >= boundary) atOrAfter.push({ stepId: id, asOf });
  }
  return { reviewFrom, atOrAfter, undatedStepIds };
}

export function inspectStory(
  document: DomainModelDocument,
  {
    storyId,
    type,
    includeResolvedSteps = true,
    includeDrift = true,
    reviewFrom,
  }: z.infer<typeof storyInspectionParameters>,
) {
  const lookupHint =
    '使用 search_model_flows 按业务标题检索，或省略 query 和 id 查看目录；不要猜测其他 ID。';
  const notFound = () =>
    new ModelMutationError(
      'flow.notFound',
      `没有找到${type ? `类型 ${type} 的记录` : '故事或旅程'} ${storyId}。${lookupHint}`,
      [],
      { kind: 'flow', reference: storyId, path: ['storyId'] },
    );
  let story: DomainModelDocument['stories'][number] | undefined;
  let journey: DomainModelDocument['journeys'][number] | undefined;
  if (type !== undefined) {
    let record: FlowRecord | undefined;
    for (const flow of flowRecordsByType(document)[type]) {
      if (flow.id !== storyId) continue;
      if (record)
        throw new Error(`类型 ${type} 的 ID ${storyId} 不唯一。${lookupHint}`);
      record = flow;
    }
    if (!record) throw notFound();
    if (record.type === 'domain_story') return { domainStory: record };
    if (record.type === 'read_story') return { readStory: record };
    if (record.type === 'story') story = record;
    else journey = record;
  } else if (storyId !== undefined) {
    story = document.stories.find(({ id }) => id === storyId);
    journey = document.journeys.find(({ id }) => id === storyId);
    if (story && journey)
      throw new Error(
        `ID ${storyId} 对应多个类型，请传 type 区分。${lookupHint}`,
      );
  }
  if (journey) {
    if (!includeResolvedSteps) return { journey };
    try {
      return { journey, resolved: resolveJourney(document, journey.id) };
    } catch (error) {
      return {
        journey,
        resolutionError: error instanceof Error ? error.message : String(error),
      };
    }
  }
  if (storyId !== undefined && story === undefined) throw notFound();

  // With no historical snapshot at the document port, report present-day
  // story issues rather than claiming they were introduced by a recent edit.
  const drift = includeDrift
    ? detectStoryDrift({ ...document, stories: [] }, document)
    : [];
  const derivation = includeDrift ? derivationDiagnostics(document) : [];
  if (story) {
    let resolution: {
      resolved?: ReturnType<typeof resolveStory>;
      resolutionError?: string;
    } = {};
    if (includeResolvedSteps) {
      try {
        resolution = { resolved: resolveStory(document, story.id) };
      } catch (error) {
        resolution = {
          resolutionError:
            error instanceof Error ? error.message : String(error),
        };
      }
    }
    return {
      story,
      ...resolution,
      ...(reviewFrom && { timeReview: reviewStoryTime(story, reviewFrom) }),
      ...(includeDrift && {
        drift: drift.filter(({ storyId }) => storyId === story.id),
        derivationDiagnostics: derivation.flatMap(
          ({ story: owner, stepId, reason, summary }) =>
            owner.id === story.id
              ? [{ storyId: owner.id, stepId, reason, summary }]
              : [],
        ),
      }),
    };
  }

  const counts = new Map<string, number>();
  for (const id of [
    ...drift.map(({ storyId }) => storyId),
    ...derivation.map(({ story }) => story.id),
  ])
    counts.set(id, (counts.get(id) ?? 0) + 1);
  const stories = document.stories.map(
    ({ id, title, kind, primaryContextRef, steps, forkedFrom }) => ({
      id,
      title,
      kind,
      primaryContextRef,
      stepCount: steps.length,
      forkedFrom,
      ...(includeDrift && { driftCount: counts.get(id) ?? 0 }),
    }),
  );
  const forkTree = buildForkTreeGroups(stories).map(
    ({ root, descendants, lineageStatus }) => ({
      rootId: root.id,
      lineageStatus,
      descendants: descendants.map(({ story, depth }) => ({
        storyId: story.id,
        depth,
      })),
    }),
  );
  return {
    stories,
    forkTree,
    journeys: document.journeys.map(({ id, title, rootStoryId }) => ({
      id,
      title,
      rootStoryId,
    })),
  };
}

// All tool adapters expose one object schema. Refine it before touching the
// document port so the two modes can't silently accept each other's fields.
export const evaluationParameters = z
  .strictObject({
    mode: z.enum(['rule', 'scenario']),
    ruleId: DomainIdSchema.optional(),
    storyId: DomainIdSchema.optional(),
    inputs: z.record(z.string(), z.json()).optional(),
    asOf: TimestampSchema.optional().describe(
      '规则试算的业务时点。绑定 now 或 asOf 时必填。',
    ),
  })
  .refine(
    ({ mode, ruleId, storyId, inputs, asOf }) =>
      mode === 'rule'
        ? ruleId !== undefined &&
          storyId === undefined &&
          (asOf === undefined || inputs !== undefined)
        : storyId !== undefined &&
          ruleId === undefined &&
          inputs === undefined &&
          asOf === undefined,
    {
      message:
        'rule 模式需传 ruleId，可传 inputs 和业务时点 asOf；scenario 模式只接受 storyId。',
    },
  );

type RuleOrScenarioEvaluation =
  | {
      mode: 'scenario';
      storyId: string;
      steps: ReturnType<typeof evaluateScenario>;
    }
  | {
      mode: 'rule';
      rule: RuleAST;
      inputRefs: ReturnType<typeof extractRuleAttributeAccesses>['accesses'];
      traceabilityErrors: readonly string[];
      execution?: ReturnType<typeof executeRule>;
    };

export function evaluateRuleOrScenario(
  document: DomainModelDocument,
  { mode, storyId, ruleId, inputs, asOf }: z.infer<typeof evaluationParameters>,
): RuleOrScenarioEvaluation {
  if (mode === 'scenario') {
    const domain = document.domainStories?.find(({ id }) => id === storyId);
    if (domain)
      return {
        mode,
        storyId: domain.id,
        steps: rehearseAggregate(document, domain).map(({ step, result }) => ({
          ref: domain.id + '#' + step.id,
          status: result.status,
          values: result.values,
          rules: [],
          nextAffordances: [],
          gaps: Object.entries(step.expect ?? {}).flatMap(([path, expected]) =>
            equalJsonData(readResponsePath(result.values, path), expected)
              ? []
              : [path + ' 与填写的预期值不一致。'],
          ),
        })),
      };
    const story = [...document.stories, ...document.journeys].find(
      ({ id }) => id === storyId,
    );
    if (!story)
      throw new ModelMutationError(
        'flow.notFound',
        `没有找到故事 ${storyId}。`,
        [],
        { kind: 'flow', reference: storyId, path: ['storyId'] },
      );
    return {
      mode,
      storyId: story.id,
      steps: evaluateScenario(document, story.id),
    };
  }

  const rule = document.rules.find(({ id }) => id === ruleId);
  if (!rule)
    throw new ModelMutationError(
      'rule.notFound',
      `没有找到规则 ${ruleId}。`,
      [],
      { kind: 'rule', reference: ruleId, path: ['ruleId'] },
    );
  const { accesses, errors } = extractRuleAttributeAccesses(rule);
  return {
    mode,
    rule,
    inputRefs: accesses,
    traceabilityErrors: errors,
    ...(inputs !== undefined && {
      execution: executeRule(createDomainGraph(document), rule, () => {
        const clockBinding = Object.entries(rule.bindings).some(
          ([alias, binding]) =>
            (alias === 'asOf' || alias === 'now') &&
            'type' in binding &&
            binding.type === 'timestamp',
        );
        if (clockBinding && asOf === undefined)
          throw new ModelMutationError(
            'input.required',
            '请在试算中通过 asOf 指定业务时点。',
            [],
            { kind: 'argument', path: ['asOf'] },
          );
        // This placeholder is not exposed to rules without a clock binding.
        return { bindings: inputs, asOf: asOf ?? '1970-01-01T00:00:00Z' };
      }),
    }),
  };
}
