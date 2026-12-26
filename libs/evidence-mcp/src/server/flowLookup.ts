import { findEntityByRef } from '@evidence/model-session/contracts';
import { buildStoryDependencyGraph } from '@evidence/model-core';
import {
  DomainIdSchema,
  type DomainModelDocument,
  type DomainStoryAST,
  type StoryForkAnchor,
} from '@evidence/schema';
import { z } from 'zod';

export const flowTypeSchema = z.enum([
  'story',
  'journey',
  'domainStory',
  'readStory',
]);
export type FlowType = z.infer<typeof flowTypeSchema>;

const defaultLimit = 20;
const maxLimit = 100;
export const flowSearchParameters = z
  .strictObject({
    id: DomainIdSchema.optional().describe('已知的稳定 ID，只允许精确匹配。'),
    query: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe('业务标题或关键词，也可传已知 ID。不与 id 同时传入。'),
    type: flowTypeSchema.optional(),
    contextRef: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe('所属上下文的业务 key 或 UUID；旅程按根故事归属。'),
    relatedStoryId: DomainIdSchema.optional().describe(
      '已知履约故事 ID，查找依赖该故事的分叉、下游故事或关联旅程。',
    ),
    limit: z
      .int()
      .min(1)
      .max(maxLimit)
      .optional()
      .describe(`最多返回的候选数，默认 ${defaultLimit}，上限 ${maxLimit}。`),
    offset: z
      .int()
      .nonnegative()
      .optional()
      .describe('下一页偏移量，从 next 获取；修改模型或查询后从首页重新查找。'),
  })
  .refine(({ id, query }) => id === undefined || query === undefined, {
    message: 'id 和 query 只能传一个。',
  });

export const flowSearchTool = {
  name: 'search_model_flows',
  label: '检索故事、分支和旅程',
  description:
    '只读检索履约故事与分叉（story）、旅程（journey）、领域故事（domainStory）和查阅故事（readStory）。传稳定 id 只做精确查找；只有业务名称时用 query，可按 type、contextRef 或 relatedStoryId 筛选。省略 id 和 query 返回有界目录。优先返回精确命中；歧义、建议和截断均有标记，按 next 查看下一页或纠正查询。按候选的 read 参数精确读取，不把候选当作写入授权。',
  parameters: flowSearchParameters,
  readOnly: true,
} as const;

export type FlowSearchInput = z.infer<typeof flowSearchParameters>;
export type FlowRecord = NonNullable<
  DomainModelDocument['stories' | 'journeys' | 'domainStories' | 'readStories']
>[number];

export function flowRecordsByType(document: DomainModelDocument) {
  return {
    story: document.stories,
    journey: document.journeys,
    domainStory: document.domainStories ?? [],
    readStory: document.readStories,
  } satisfies Record<FlowType, readonly FlowRecord[]>;
}

const typeOf = (flow: FlowRecord): FlowType =>
  flow.type === 'domain_story'
    ? 'domainStory'
    : flow.type === 'read_story'
      ? 'readStory'
      : flow.type;

const normalized = (text: string) => text.trim().toLowerCase();
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const keywordOrder = ['title', 'id', 'tags', 'description', 'workObject'];

type FlowMatch =
  | { kind: 'directory' }
  | { kind: 'exact'; field: 'id' | 'title'; reason: 'equals' }
  | {
      kind: 'keyword';
      field: 'title' | 'id' | 'tags' | 'description' | 'workObject';
      reason: 'contains';
      workObjectRef?: string;
    }
  | {
      kind: 'approximate';
      field: 'title';
      reason: 'edit_distance';
      distance: number;
    };

type JourneyBasis =
  | 'rootStoryId'
  | 'roleBindings'
  | 'prerequisiteBindings'
  | 'prerequisites'
  | 'storyDependency';
type StoryRelation = JourneyBasis | 'forkedFrom';

export interface FlowCandidate {
  type: FlowType;
  id: string;
  title: string;
  context: { id: string; key?: string; title?: string } | null;
  match: FlowMatch;
  forkedFrom?: StoryForkAnchor;
  rootStoryId?: string;
  relatedBy?: StoryRelation;
  relatedJourneys?: readonly {
    id: string;
    title: string;
    basis: JourneyBasis;
  }[];
  relatedJourneyTotal?: number;
  read: {
    tool: 'inspect_story';
    arguments: {
      storyId: string;
      type: FlowType;
      includeResolvedSteps: false;
      includeDrift: false;
    };
  };
}

export interface FlowSearchResult {
  status:
    | 'exact'
    | 'ambiguous'
    | 'suggestions'
    | 'directory'
    | 'not_found'
    | 'invalid_context'
    | 'invalid_offset';
  total: number;
  truncated: boolean;
  candidates: readonly FlowCandidate[];
  guidance?: string;
  next?:
    | { tool: 'search_model_flows'; arguments: FlowSearchInput }
    | { tool: 'inspect_context_map'; arguments: Record<string, never> };
}

/** Bounded title comparison; no length matrix or locale-dependent collation. */
function titleDistance(
  query: readonly string[],
  title: string,
): number | undefined {
  const bound = Math.min(2, Math.floor(query.length / 3));
  if (
    !bound ||
    title.length < query.length - bound ||
    title.length > 2 * (query.length + bound)
  )
    return;
  const chars = Array.from(title);
  if (Math.abs(query.length - chars.length) > bound) return;
  const row = query.map((_, index) => index + 1);
  for (const [i, char] of chars.entries()) {
    let prev = i;
    let left = i + 1;
    let min = left;
    for (const [j, letter] of query.entries()) {
      const above = row[j]!;
      left = Math.min(left + 1, above + 1, prev + Number(char !== letter));
      row[j] = left;
      min = Math.min(min, left);
      prev = above;
    }
    if (min > bound) return;
  }
  const distance = row.at(-1)!;
  return distance <= bound ? distance : undefined;
}

function matchOrder(match: FlowMatch): number {
  switch (match.kind) {
    case 'directory':
      return 0;
    case 'exact':
      return match.field === 'id' ? 0 : 1;
    case 'keyword':
      return keywordOrder.indexOf(match.field);
    case 'approximate':
      return keywordOrder.length + match.distance;
  }
}

/** Discover authored records from the current document, without resolving or rehearsing a flow. */
export function searchModelFlows(
  document: DomainModelDocument,
  {
    id,
    query,
    type,
    contextRef,
    relatedStoryId,
    limit = defaultLimit,
    offset = 0,
  }: FlowSearchInput,
): FlowSearchResult {
  const context =
    contextRef === undefined
      ? undefined
      : findEntityByRef(document, contextRef);
  if (contextRef !== undefined && context?.category !== 'context') {
    return {
      status: 'invalid_context',
      total: 0,
      truncated: false,
      candidates: [],
      guidance: `找不到上下文 ${contextRef}。从上下文地图获取业务 key 或 UUID，再按正确范围检索。`,
      next: { tool: 'inspect_context_map', arguments: {} },
    };
  }

  let storiesById: ReadonlyMap<string, DomainStoryAST> | undefined;
  const storyById = (storyId: string) =>
    (storiesById ??= new Map(
      document.stories.map((story) => [story.id, story]),
    )).get(storyId);
  let entitiesById:
    | ReadonlyMap<string, DomainModelDocument['entities'][number]>
    | undefined;
  const entityById = (entityId: string) =>
    (entitiesById ??= new Map(
      document.entities.map((entity) => [entity.id, entity]),
    )).get(entityId);
  let dependentsOf: ((storyId: string) => ReadonlySet<string>) | undefined;
  function storyDependencyLookup() {
    const index = buildStoryDependencyGraph(document.stories);
    return (storyId: string) => {
      const dependents = new Set([storyId]);
      for (const id of dependents) {
        if (!index.hasNode(id)) continue;
        for (const dependent of index.outNeighbors(id))
          dependents.add(dependent);
      }
      dependents.delete(storyId);
      return dependents;
    };
  }

  const groups = flowRecordsByType(document);
  const scopeOf = (flow: FlowRecord) =>
    flow.type === 'journey'
      ? storyById(flow.rootStoryId)?.primaryContextRef
      : flow.type === 'domain_story'
        ? flow.contextRef
        : flow.primaryContextRef;

  // These are authored references, not proof that a journey can be replayed.
  function journeyBasis(
    journey: DomainModelDocument['journeys'][number],
    source: 'story' | 'domain_story',
    sourceId: string,
    dependents: ReadonlySet<string>,
  ): JourneyBasis | undefined {
    if (source === 'domain_story')
      return journey.prerequisites?.includes(sourceId)
        ? 'prerequisites'
        : undefined;
    if (journey.rootStoryId === sourceId) return 'rootStoryId';
    if (
      journey.roleBindings.some(
        ({ providerStoryId }) => providerStoryId === sourceId,
      )
    )
      return 'roleBindings';
    if (
      journey.prerequisiteBindings.some(
        ({ providerStoryId }) => providerStoryId === sourceId,
      )
    )
      return 'prerequisiteBindings';
    if (
      dependents.has(journey.rootStoryId) ||
      journey.roleBindings.some(({ providerStoryId }) =>
        dependents.has(providerStoryId),
      ) ||
      journey.prerequisiteBindings.some(
        ({ providerStoryId }) =>
          providerStoryId !== undefined && dependents.has(providerStoryId),
      )
    )
      return 'storyDependency';
    return undefined;
  }

  const related = relatedStoryId !== undefined && storyById(relatedStoryId);
  const dependents = related
    ? (dependentsOf ??= storyDependencyLookup())(related.id)
    : new Set<string>();
  function relationTo(flow: FlowRecord): StoryRelation | undefined {
    if (!related) return;
    if (flow.type === 'journey')
      return journeyBasis(flow, 'story', related.id, dependents);
    if (flow.type === 'story') {
      if (flow.forkedFrom?.storyId === related.id) return 'forkedFrom';
      if (dependents.has(flow.id)) return 'storyDependency';
    }
    if (
      flow.type === 'read_story' &&
      flow.prerequisites?.some(({ storyId }) => storyId === related.id)
    )
      return 'prerequisites';
    return undefined;
  }

  function* workObjects(flow: FlowRecord): Iterable<string> {
    switch (flow.type) {
      case 'story': {
        if (flow.forkedFrom) {
          const anchor = flow.forkedFrom;
          const step = storyById(anchor.storyId)?.steps.find(
            ({ id }) => id === anchor.stepId,
          );
          if (step) yield step.workObjectRef;
        }
        for (const { workObjectRef } of flow.steps) yield workObjectRef;
        break;
      }
      case 'journey': {
        const root = storyById(flow.rootStoryId);
        if (root) yield* workObjects(root);
        break;
      }
      case 'domain_story':
        yield flow.rootEntityRef;
        for (const { entityRef } of flow.steps) yield entityRef;
        break;
      case 'read_story':
        for (const { targetEntityRef } of flow.steps) yield targetEntityRef;
    }
  }

  const term = query === undefined ? undefined : normalized(query);
  let letters: readonly string[] | undefined;
  function suggestedMatch(
    flow: FlowRecord,
    term: string,
  ): FlowMatch | undefined {
    const title = normalized(flow.title);
    if (title.includes(term))
      return { kind: 'keyword', field: 'title', reason: 'contains' };
    if (flow.id.includes(term))
      return { kind: 'keyword', field: 'id', reason: 'contains' };
    if (
      'tags' in flow &&
      flow.tags?.some((tag) => normalized(tag).includes(term))
    )
      return { kind: 'keyword', field: 'tags', reason: 'contains' };
    if (flow.description && normalized(flow.description).includes(term))
      return { kind: 'keyword', field: 'description', reason: 'contains' };
    for (const ref of workObjects(flow)) {
      const entity = entityById(ref);
      if (
        entity &&
        [entity.key, entity.name, entity.label].some((text) =>
          normalized(text).includes(term),
        )
      )
        return {
          kind: 'keyword',
          field: 'workObject',
          reason: 'contains',
          workObjectRef: ref,
        };
    }
    if (term.length > 120) return;
    const distance = titleDistance((letters ??= Array.from(term)), title);
    if (distance !== undefined)
      return {
        kind: 'approximate',
        field: 'title',
        reason: 'edit_distance',
        distance,
      };
    return undefined;
  }

  type Scoped = { flow: FlowRecord; relatedBy?: StoryRelation };
  type Match = Scoped & { match: FlowMatch };
  function* inScope(): Iterable<Scoped> {
    if (relatedStoryId !== undefined && !related) return;
    for (const kind of type === undefined ? flowTypeSchema.options : [type]) {
      for (const flow of groups[kind]) {
        if (id !== undefined && id !== flow.id) continue;
        if (context && context.id !== scopeOf(flow)) continue;
        const relatedBy = related ? relationTo(flow) : undefined;
        if (!related || relatedBy) yield { flow, relatedBy };
      }
    }
  }

  const matches: Match[] = [];
  if (id !== undefined || term !== undefined) {
    for (const row of inScope()) {
      if (id !== undefined || term === row.flow.id) {
        matches.push({
          ...row,
          match: { kind: 'exact', field: 'id', reason: 'equals' },
        });
      } else if (term === normalized(row.flow.title)) {
        matches.push({
          ...row,
          match: { kind: 'exact', field: 'title', reason: 'equals' },
        });
      }
    }
  }
  const exactCount = matches.length;
  if (!exactCount && id === undefined) {
    for (const row of inScope()) {
      const match =
        term === undefined
          ? ({ kind: 'directory' } as const)
          : suggestedMatch(row.flow, term);
      if (match) matches.push({ ...row, match });
    }
  }
  const total = matches.length;
  function nextPage(offset: number) {
    return {
      tool: flowSearchTool.name,
      arguments: {
        ...(id && { id }),
        ...(query && { query }),
        ...(type && { type }),
        ...(contextRef && { contextRef }),
        ...(relatedStoryId && { relatedStoryId }),
        limit,
        offset,
      },
    };
  }
  if (offset > 0 && offset >= total) {
    return {
      status: 'invalid_offset',
      total,
      truncated: false,
      candidates: [],
      guidance: '没有这一页；重新从首页检索。',
      next: nextPage(0),
    };
  }
  if (!total) {
    const invalidSource = relatedStoryId !== undefined && !related;
    const hasTerm = id !== undefined || query !== undefined;
    return {
      status: 'not_found',
      total: 0,
      truncated: false,
      candidates: [],
      guidance: invalidSource
        ? `找不到作为关联依据的履约故事 ${relatedStoryId}。先从目录或按标题找到源故事。`
        : id !== undefined
          ? `当前条件下没有 ID 为 ${id} 的记录。不会改用同名或近似对象。查看目录或另用业务标题检索，并核对类型和上下文。`
          : hasTerm
            ? '当前条件没有命中。查看目录或用更短关键词检索；如果范围有误，先确认类型和上下文。'
            : '该范围内没有记录。核对当前项目、类型和上下文后再检索。',
      ...((invalidSource || hasTerm) && {
        next: {
          tool: flowSearchTool.name,
          arguments: invalidSource
            ? { type: 'story', limit }
            : {
                ...(type && { type }),
                ...(contextRef && { contextRef }),
                ...(relatedStoryId && { relatedStoryId }),
                limit,
              },
        },
      }),
    };
  }

  const status =
    exactCount > 1
      ? 'ambiguous'
      : exactCount
        ? 'exact'
        : term === undefined
          ? 'directory'
          : 'suggestions';
  const pageEnd = offset + limit;
  const truncated = total > pageEnd;
  const candidates = matches
    .sort(
      (a, b) =>
        matchOrder(a.match) - matchOrder(b.match) ||
        flowTypeSchema.options.indexOf(typeOf(a.flow)) -
          flowTypeSchema.options.indexOf(typeOf(b.flow)) ||
        compare(a.flow.id, b.flow.id) ||
        compare(a.flow.title, b.flow.title),
    )
    .slice(offset, pageEnd)
    .map(({ flow, match, relatedBy }): FlowCandidate => {
      const type = typeOf(flow);
      const contextId = scopeOf(flow);
      const entity =
        contextId === undefined ? undefined : entityById(contextId);
      const scope =
        contextId === undefined
          ? null
          : entity?.category === 'context'
            ? { id: contextId, key: entity.key, title: entity.label }
            : { id: contextId };
      let relatedJourneys:
        | { id: string; title: string; basis: JourneyBasis }[]
        | undefined;
      if (
        document.journeys.length &&
        (flow.type === 'story' || flow.type === 'domain_story')
      ) {
        const downstream =
          flow.type === 'story'
            ? (dependentsOf ??= storyDependencyLookup())(flow.id)
            : dependents;
        for (const journey of document.journeys) {
          const basis = journeyBasis(journey, flow.type, flow.id, downstream);
          if (basis)
            (relatedJourneys ??= []).push({
              id: journey.id,
              title: journey.title,
              basis,
            });
        }
      }
      return {
        type,
        id: flow.id,
        title: flow.title,
        context: scope,
        match,
        ...(flow.type === 'story' &&
          flow.forkedFrom && { forkedFrom: flow.forkedFrom }),
        ...(flow.type === 'journey' && { rootStoryId: flow.rootStoryId }),
        ...(relatedBy && { relatedBy }),
        ...(relatedJourneys && {
          relatedJourneyTotal: relatedJourneys.length,
          relatedJourneys: relatedJourneys
            .sort((a, b) => compare(a.id, b.id))
            .slice(0, limit),
        }),
        read: {
          tool: 'inspect_story',
          arguments: {
            storyId: flow.id,
            type,
            includeResolvedSteps: false,
            includeDrift: false,
          },
        },
      };
    });
  const guidance = [
    status === 'ambiguous'
      ? '精确命中不唯一；请按类型、所属范围及稳定 ID 区分，不默认选第一条。'
      : status === 'suggestions'
        ? '没有精确命中；候选仅供核对，不能替代目标确认。'
        : '',
    truncated
      ? '还有未显示的候选；按 type、contextRef 或 relatedStoryId 缩小范围，或用 next 查询下一页。'
      : '',
  ]
    .filter(Boolean)
    .join(' ');
  return {
    status,
    total,
    truncated,
    candidates,
    ...(guidance && { guidance }),
    ...(truncated && { next: nextPage(pageEnd) }),
  };
}
