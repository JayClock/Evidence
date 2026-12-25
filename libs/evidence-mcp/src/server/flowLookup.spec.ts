import {
  createCatalogModel,
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import type { DomainModelDocument } from '@evidence/schema';
import { assert, describe, expect, it, vi } from 'vitest';
import type { FlowSearchInput, FlowSearchResult } from './flowLookup.js';
import { createModelTools, MODEL_TOOL_NAMES as names } from './modelTools.js';

function fixture() {
  const document = createProcurementModel();
  const domain = createCatalogModel();
  const original = { ...createPaymentStory(), title: '原请款' };
  const request = original.steps.find(({ id }) => id === 'request')!;
  const paymentRequest = document.entities.find(
    ({ id }) => id === request.workObjectRef,
  )!;
  const branch: DomainModelDocument['stories'][number] = {
    ...original,
    id: 'partial-payment',
    title: '部分回款',
    kind: 'breach_branch',
    forkedFrom: { storyId: original.id, stepId: request.id },
    steps: [
      { ...original.steps[2], basedOn: [`${original.id}#${request.id}`] },
    ],
  };
  const sameTitleStory = {
    ...original,
    id: 'accounting-story',
    title: '财务核算',
  };
  const sameTitleDomain = {
    ...domain.domainStories![0],
    id: 'accounting-domain',
    title: '财务核算',
  };
  const journey: DomainModelDocument['journeys'][number] = {
    type: 'journey',
    id: 'finance-flow',
    title: '财务核算全程',
    rootStoryId: branch.id,
    roleBindings: [],
    prerequisiteBindings: [],
    prerequisites: [sameTitleDomain.id],
  };
  const readStory: DomainModelDocument['readStories'][number] = {
    type: 'read_story',
    id: 'payment-receipts',
    title: '回款查阅',
    primaryContextRef: original.primaryContextRef,
    origin: 'authored',
    prerequisites: [{ storyId: original.id }],
    steps: [
      {
        id: 'receipt',
        sequence: 1,
        readKind: 'canonical_detail',
        actorRef: request.actorRef,
        targetEntityRef: request.workObjectRef,
      },
    ],
  };
  document.entities.push(...domain.entities);
  document.stories = [original, branch, sameTitleStory];
  document.journeys = [journey];
  document.domainStories = [sameTitleDomain];
  document.readStories = [readStory];
  const commitOperator = vi.fn(async () => {
    throw new Error('search must not commit');
  });
  const registry = createModelTools({
    loadDocument: async () => document,
    commitOperator,
  });
  const searchTool = registry.find(
    ({ name }) => name === names.searchModelFlows,
  )!;
  const inspect = registry.find(({ name }) => name === names.inspectStory)!;
  async function search(input: FlowSearchInput) {
    return (await searchTool.run(input)).value as FlowSearchResult;
  }
  return {
    document,
    search,
    inspect,
    commitOperator,
    original,
    branch,
    journey,
    sameTitleStory,
    sameTitleDomain,
    readStory,
    paymentRequest,
  };
}

describe('deterministic model flow search', () => {
  it('separates stable ID, exact Chinese title, same-name candidates, and a local typo', async () => {
    const {
      search,
      document,
      journey,
      sameTitleStory,
      sameTitleDomain,
      commitOperator,
    } = fixture();
    const baseline = structuredClone(document);
    const identity = { type: 'journey', id: journey.id, title: journey.title };
    for (const input of [
      { id: journey.id, type: 'journey' as const },
      { query: journey.id },
    ]) {
      expect(await search(input)).toMatchObject({
        status: 'exact',
        total: 1,
        candidates: [
          {
            ...identity,
            match: { kind: 'exact', field: 'id', reason: 'equals' },
          },
        ],
      });
    }
    expect(await search({ query: ' 财务核算全程 ' })).toMatchObject({
      status: 'exact',
      total: 1,
      candidates: [{ ...identity, match: { kind: 'exact', field: 'title' } }],
    });
    const sameName = await search({ query: '财务核算' });
    expect(sameName).toMatchObject({
      status: 'ambiguous',
      total: 2,
      truncated: false,
      candidates: [
        {
          type: 'story',
          id: sameTitleStory.id,
          context: { id: sameTitleStory.primaryContextRef },
          match: { kind: 'exact', field: 'title' },
        },
        {
          type: 'domainStory',
          id: sameTitleDomain.id,
          context: { id: sameTitleDomain.contextRef },
          match: { kind: 'exact', field: 'title' },
        },
      ],
    });
    expect(await search({ query: '财务核算' })).toEqual(sameName);
    const firstPage = await search({ query: '财务核算', limit: 1 });
    expect(firstPage).toMatchObject({
      status: 'ambiguous',
      total: 2,
      truncated: true,
      candidates: [{ type: 'story', id: sameTitleStory.id }],
      guidance: expect.stringContaining('缩小范围'),
      next: {
        tool: names.searchModelFlows,
        arguments: { query: '财务核算', limit: 1, offset: 1 },
      },
    });
    if (firstPage.next?.tool !== names.searchModelFlows)
      throw new Error('missing next page');
    expect(await search(firstPage.next.arguments)).toMatchObject({
      status: 'ambiguous',
      total: 2,
      truncated: false,
      candidates: [{ type: 'domainStory', id: sameTitleDomain.id }],
    });
    expect(
      await search({ query: '财务核算', limit: 1, offset: 2 }),
    ).toMatchObject({
      status: 'invalid_offset',
      candidates: [],
      next: {
        tool: names.searchModelFlows,
        arguments: { query: '财务核算', limit: 1, offset: 0 },
      },
    });
    expect(await search({ query: '财务核' })).toMatchObject({
      status: 'suggestions',
      candidates: [
        {
          type: 'story',
          id: sameTitleStory.id,
          match: { kind: 'keyword', field: 'title', reason: 'contains' },
        },
        { ...identity, match: { kind: 'keyword', field: 'title' } },
        {
          type: 'domainStory',
          id: sameTitleDomain.id,
          match: { kind: 'keyword', field: 'title' },
        },
      ],
    });
    expect(await search({ query: '财务核算全过程' })).toMatchObject({
      status: 'suggestions',
      total: 1,
      candidates: [
        {
          ...identity,
          match: {
            kind: 'approximate',
            field: 'title',
            reason: 'edit_distance',
            distance: 1,
          },
        },
      ],
      guidance: expect.stringContaining('不能替代目标确认'),
    });
    expect(document).toEqual(baseline);
    expect(commitOperator).not.toHaveBeenCalled();

    document.stories.reverse();
    expect(await search({ query: '财务核算' })).toEqual(sameName);
    journey.title = '收支管理总览';
    expect(
      await search({ query: '财务核算全程', type: 'journey' }),
    ).toMatchObject({ status: 'not_found', candidates: [] });
    expect(await search({ id: journey.id, type: 'journey' })).toMatchObject({
      status: 'exact',
      candidates: [{ id: journey.id, title: journey.title }],
    });
  });

  it('follows a request to its fork and journey and reads other story types without rehearsal', async () => {
    const {
      search,
      inspect,
      original,
      branch,
      journey,
      sameTitleDomain,
      readStory,
      paymentRequest,
    } = fixture();
    expect(
      await search({
        query: paymentRequest.key,
        type: 'story',
        relatedStoryId: original.id,
      }),
    ).toMatchObject({
      status: 'suggestions',
      total: 1,
      candidates: [
        {
          id: branch.id,
          type: 'story',
          forkedFrom: branch.forkedFrom,
          relatedBy: 'forkedFrom',
          match: {
            kind: 'keyword',
            field: 'workObject',
            workObjectRef: paymentRequest.id,
          },
          relatedJourneys: [{ id: journey.id, basis: 'rootStoryId' }],
        },
      ],
    });
    expect(await search({ relatedStoryId: original.id })).toMatchObject({
      status: 'directory',
      total: 3,
      candidates: [
        { type: 'story', id: branch.id, relatedBy: 'forkedFrom' },
        {
          type: 'journey',
          id: journey.id,
          rootStoryId: branch.id,
          relatedBy: 'storyDependency',
        },
        { type: 'readStory', id: readStory.id, relatedBy: 'prerequisites' },
      ],
    });
    for (const [type, record] of [
      ['domainStory', sameTitleDomain],
      ['readStory', readStory],
    ] as const) {
      const result = await search({ query: record.title, type });
      expect(result).toMatchObject({
        status: 'exact',
        total: 1,
        candidates: [{ type, id: record.id, title: record.title }],
      });
      const candidate = result.candidates[0]!;
      expect(candidate.read.tool).toBe(names.inspectStory);
      expect((await inspect.run(candidate.read.arguments)).value).toEqual({
        [type]: record,
      });
    }
  });

  it('flags local steps to revisit when an earlier event is supplied without changing history', async () => {
    const { inspect, original, commitOperator } = fixture();
    const [sign, request, confirmation] = original.steps;
    assert(sign && request && confirmation);
    sign.asOf = '2026-04-30T23:59:59+08:00';
    request.asOf = '2026-04-30T16:00:00Z';
    confirmation.asOf = '2026-05-03T10:00:00+08:00';
    const input = {
      type: 'story',
      storyId: original.id,
      includeResolvedSteps: false,
      includeDrift: false,
      reviewFrom: '2026-05-01T00:00:00+08:00',
    };
    const before = structuredClone(original);
    expect((await inspect.run(input)).value).toEqual({
      story: before,
      timeReview: {
        reviewFrom: input.reviewFrom,
        atOrAfter: [
          { stepId: request.id, asOf: request.asOf },
          { stepId: confirmation.id, asOf: confirmation.asOf },
        ],
        undatedStepIds: [],
      },
    });
    delete request.asOf;
    expect((await inspect.run(input)).value).toMatchObject({
      timeReview: {
        atOrAfter: [{ stepId: confirmation.id }],
        undatedStepIds: [request.id],
      },
    });
    await expect(inspect.run({ ...input, type: 'journey' })).rejects.toThrow(
      'reviewFrom',
    );
    await expect(
      inspect.run({ ...input, reviewFrom: '2026-05-01' }),
    ).rejects.toThrow('reviewFrom');
    expect(commitOperator).not.toHaveBeenCalled();
  });

  it('keeps colliding IDs distinct until the caller provides a type', async () => {
    const { search, inspect, sameTitleStory, journey } = fixture();
    sameTitleStory.id = journey.id;
    const result = await search({ id: journey.id });
    expect(result).toMatchObject({
      status: 'ambiguous',
      total: 2,
      candidates: [
        { id: journey.id, type: 'story' },
        { id: journey.id, type: 'journey' },
      ],
    });
    await expect(inspect.run({ storyId: journey.id })).rejects.toThrow('type');
    expect(await search({ id: journey.id, type: 'journey' })).toMatchObject({
      status: 'exact',
      total: 1,
      candidates: [{ id: journey.id, type: 'journey' }],
    });
    expect(
      (await inspect.run(result.candidates[1]!.read.arguments)).value,
    ).toEqual({ journey });
  });

  it('recovers without substituting a same-title record or broadening an invalid context', async () => {
    const {
      search,
      inspect,
      document,
      sameTitleDomain,
      journey,
      paymentRequest,
    } = fixture();
    const context = document.entities.find(
      ({ id }) => id === sameTitleDomain.contextRef,
    )!;
    expect(
      await search({ query: '财务核算', contextRef: context.key }),
    ).toMatchObject({
      status: 'exact',
      total: 1,
      candidates: [{ id: sameTitleDomain.id, context: { key: context.key } }],
    });
    expect(
      await search({ id: journey.id, contextRef: context.id }),
    ).toMatchObject({
      status: 'not_found',
      candidates: [],
      next: {
        tool: names.searchModelFlows,
        arguments: { contextRef: context.id },
      },
    });
    expect(
      await search({ id: 'finance-flows', type: 'journey' }),
    ).toMatchObject({
      status: 'not_found',
      candidates: [],
      next: { tool: names.searchModelFlows, arguments: { type: 'journey' } },
    });
    expect(
      await search({ query: journey.title, contextRef: paymentRequest.key }),
    ).toMatchObject({
      status: 'invalid_context',
      candidates: [],
      next: { tool: names.inspectContextMap, arguments: {} },
    });
    expect(await search({ relatedStoryId: 'missing' })).toMatchObject({
      status: 'not_found',
      candidates: [],
      guidance: expect.stringContaining('missing'),
      next: {
        tool: names.searchModelFlows,
        arguments: { type: 'story', limit: 20 },
      },
    });
    await expect(
      inspect.run({ storyId: sameTitleDomain.id, type: 'journey' }),
    ).rejects.toThrow('search_model_flows');
  });
});
