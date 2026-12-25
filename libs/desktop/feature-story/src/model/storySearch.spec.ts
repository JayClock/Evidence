import {
  createDomainGraph,
  createWorkspaceSearchRecords,
} from '@evidence/model-core';
import { createDesktopFixture } from '@evidence/desktop-testing';
import {
  flowReviewPreview,
  reviewRoute,
} from '@evidence/desktop-testing/liveDelivery';
import { storyFlow } from '@evidence/desktop-testing/story';
import { canonicalStepRef } from '@evidence/schema';
import { expect, it } from 'vitest';
import { buildStorySearchIndex, searchStories } from './storySearch';

const searchOptions = {
  progress: new Map(),
  diagnostics: new Map(),
  inbox: [],
  contexts: new Map(),
};

it('ranks exact field names ahead of instance matches and keeps repeated journey destinations distinct on edit', () => {
  const doc = createDesktopFixture();
  const contract = doc.entities.find(({ key }) => key === 'evidence.contract')!;
  const flow = storyFlow();
  const step = flow.steps[0]!;
  const journey = {
    ...flow,
    journey: true as const,
    steps: [
      {
        ...step,
        ref: 'act-one#sign',
        entityId: contract.id,
        instanceLabel: '签署时间 · 首签',
        values: { signed_at: 'first' },
      },
      {
        ...step,
        ref: 'act-two#sign',
        entityId: contract.id,
        instanceLabel: '第二次签署',
        sequence: 2,
        values: { signed_at: 'second' },
      },
    ],
  };
  const records = createWorkspaceSearchRecords(createDomainGraph(doc), [
    journey,
  ]);
  const index = buildStorySearchIndex({ ...searchOptions, records });
  const destination = (stepKey: string, fieldName?: string) => ({
    kind: 'flow',
    location: {
      flowId: journey.flowId,
      stepKey,
      ...(fieldName && { fieldName }),
    },
  });
  expect(
    searchStories(index, '签署时间', 'journeys').map(
      ({ destination }) => destination,
    ),
  ).toEqual([
    destination('act-one#sign', 'signed_at'),
    destination('act-two#sign', 'signed_at'),
    destination('act-one#sign'),
  ]);
  expect(
    searchStories(index, '第二次签署').map(({ destination }) => destination),
  ).toEqual([destination('act-two#sign')]);
  expect(
    searchStories(index, 'ACT-TWO#SIGN').map(({ destination }) => destination),
  ).toEqual([destination('act-two#sign')]);
  expect(searchStories(index, '签署时间', 'reads')).toEqual([]);
  const edited = {
    ...doc,
    entities: doc.entities.map((entity) =>
      entity === contract
        ? {
            ...entity,
            attributes: entity.attributes?.map((field) =>
              field.name === 'signed_at'
                ? { ...field, label: '审签日期' }
                : field,
            ),
          }
        : entity,
    ),
  };
  const revised = buildStorySearchIndex({
    ...searchOptions,
    records: createWorkspaceSearchRecords(createDomainGraph(edited), [journey]),
  });
  expect(
    searchStories(revised, '签署时间').map(({ destination }) => destination),
  ).toEqual([destination('act-one#sign')]);
  expect(
    searchStories(revised, '审签日期').map(({ destination }) => destination),
  ).toEqual([
    destination('act-one#sign', 'signed_at'),
    destination('act-two#sign', 'signed_at'),
  ]);
});

it('locates the matching receipt by major currency units without indexing arbitrary example strings', () => {
  const doc = createDesktopFixture();
  const contract = doc.entities.find(({ key }) => key === 'evidence.contract')!;
  const field = contract.attributes!.find(({ name }) => name === 'signed_at')!;
  contract.attributes = [
    ...contract.attributes!,
    { ...field, name: 'due', label: '应付', valueType: 'money' },
  ];
  const flow = storyFlow();
  const step = {
    ...flow.steps[0]!,
    entityId: contract.id,
    values: {
      due: { currency: 'CNY', minorUnits: 123456 },
      signed_at: 'unlisted-content',
    },
  };
  const records = createWorkspaceSearchRecords(createDomainGraph(doc), [
    { ...flow, steps: [step] },
  ]);
  const index = buildStorySearchIndex({ ...searchOptions, records });
  expect(searchStories(index, '1234.56').map((row) => row.destination)).toEqual(
    [
      {
        kind: 'flow',
        location: { flowId: flow.flowId, stepKey: step.ref, fieldName: 'due' },
      },
    ],
  );
  expect(searchStories(index, 'unlisted-content')).toEqual([]);
});

it('allows draft read story search and exposes only uniquely bound GET destinations', () => {
  const doc = createDesktopFixture();
  const {
    flowId,
    steps: [step],
  } = storyFlow();
  const id = 'read-signing';
  const stepId = 'lookup';
  const route = reviewRoute('signature-route', 'read', { path: '/Signatures' });
  const ref = canonicalStepRef(id, stepId);
  doc.readStories = [
    {
      type: 'read_story',
      id,
      title: '查阅签署',
      origin: 'authored',
      primaryContextRef:
        doc.stories.find(({ id }) => id === flowId)?.primaryContextRef ?? '',
      steps: [
        {
          id: stepId,
          sequence: 1,
          actorRef: step!.actorRef,
          readKind: 'canonical_detail',
          targetEntityRef: step!.entityId,
        },
      ],
    },
  ];
  const records = createWorkspaceSearchRecords(createDomainGraph(doc), []);
  const binding = {
    ref,
    storyId: id,
    stepId,
    routeId: route.id,
    contextRef: '',
    allowedPartyRoleRefs: [],
  };
  const analysis = {
    ...flowReviewPreview(),
    reviewRoutes: [route],
    readBindings: [binding],
  };
  const draft = buildStorySearchIndex({ ...searchOptions, records });
  expect(
    searchStories(draft, '查阅签署', 'reads').map(
      ({ destination }) => destination,
    ),
  ).toEqual([{ kind: 'read', id }]);
  expect(searchStories(draft, '/signatures', 'reads')).toEqual([]);
  expect(
    searchStories(
      buildStorySearchIndex({ ...searchOptions, records, analysis }),
      ' get /signatures ',
      'reads',
    ).map(({ destination }) => destination),
  ).toEqual([{ kind: 'read', id, routeId: route.id }]);
  const ambiguous = buildStorySearchIndex({
    ...searchOptions,
    records,
    analysis: {
      ...analysis,
      readBindings: [binding, { ...binding, routeId: 'other' }],
    },
  });
  expect(searchStories(ambiguous, '/signatures', 'reads')).toEqual([]);
  expect(
    searchStories(ambiguous, '查阅签署', 'reads').map(
      ({ destination }) => destination,
    ),
  ).toEqual([{ kind: 'read', id }]);
});
