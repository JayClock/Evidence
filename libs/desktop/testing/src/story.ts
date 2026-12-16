import type { FlowScenarioTrace } from '@evidence/model-core';
import type {
  StoryProjectResult,
  StorySnapshot,
} from '@evidence/desktop-contracts/story';
import { createDesktopFixture } from './modelFixture.js';

export const storyFlow = (flowId = 'procurement'): FlowScenarioTrace => ({
  flowId,
  flowTitle: flowId === 'procurement' ? '采购履约流' : flowId,
  kind: 'primary',
  primaryContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
  traceDigest: 'trace-1',
  involvedContextRefs: ['e0d0675e-06b3-5915-af89-0107287723fe'],
  involvedRoleRefs: ['60db6e9d-fb72-5844-a565-ecfdfeabe61b'],
  fixtures: [],
  steps: (
    [
      ['35f8cb1d-50ea-5a11-a3d0-20b967bfd12a', '采购协议', 'contract'],
      [
        '9f790b4d-f91f-59f1-afa0-5408679f49dd',
        '交付请求',
        'fulfillment_request',
      ],
      [
        '6f95bdde-3c9e-530c-a110-0eb3b699638a',
        '交付确认',
        'fulfillment_confirmation',
      ],
    ] as const
  ).map(([entityId, entityLabel, entityKind], index) => ({
    entityId,
    entityLabel,
    entityKind,
    sequence: index + 1,
    stepHash: `step-${index}`,
    storyId: flowId,
    stepId: `step-${index + 1}`,
    origin: 'local',
    ref: `${flowId}#step-${index + 1}`,
    activity: ['签署', '发起', '确认'][index]!,
    actorRef:
      index === 1
        ? 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05'
        : '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
    targetActorRef:
      index === 1
        ? '60db6e9d-fb72-5844-a565-ecfdfeabe61b'
        : 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
    asOf: '2026-11-11T08:00:00Z',
    values:
      entityKind === 'fulfillment_request'
        ? { expired_at: '2026-11-11T09:00:00Z' }
        : {},
    gaps: index === 1 ? ['待补确认责任'] : [],
    basedOn: index === 0 ? [] : [`${flowId}#step-${index}`],
  })),
});

export const deliveryTimeoutRule = {
  id: 'rule.delivery-timeout',
  trigger: {
    event: 'on_deadline',
    subjectRef: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
  },
  label: '未按期交付',
  description: '未在期限内取得交付确认。',
  bindings: {
    request: { ref: '9f790b4d-f91f-59f1-afa0-5408679f49dd' },
    confirmations: {
      ref: '6f95bdde-3c9e-530c-a110-0eb3b699638a',
      cardinality: 'many',
    },
    now: { type: 'timestamp' },
  },
  expression:
    'now > request.expired_at && !confirmations.exists(c, c.confirmed_at <= request.expired_at)',
} as const;

export const createDesktopStoryFixture = ({ withFixture = false } = {}) => {
  const document = createDesktopFixture();
  const flow = storyFlow();
  const inventory = document.entities.find(
    (entity) => entity.key === 'thing.inventory',
  );
  if (withFixture && inventory?.category === 'participant') {
    inventory.attributes = [
      {
        name: 'name',
        label: '库存名称',
        meaning: '库存的名称',
        valueType: 'string',
        required: true,
      },
    ];
  }
  document.stories.push({
    type: 'story',
    id: flow.flowId,
    kind: 'primary',
    primaryContextRef: flow.primaryContextRef!,
    title: flow.flowTitle,
    ...(withFixture &&
      inventory && {
        fixtures: [
          {
            id: 'inventory',
            workObjectRef: inventory.id,
            values: { name: '设备库存' },
          },
        ],
      }),
    steps: flow.steps.map((step) => ({
      id: step.stepId,
      sequence: step.sequence,
      activity: step.activity,
      actorRef: step.actorRef,
      targetActorRef: step.targetActorRef,
      workObjectRef: step.entityId,
      asOf: step.asOf,
      values: { ...step.values },
      basedOn: [...step.basedOn],
    })),
  });
  return document;
};

export const storySnapshot = (
  flows: readonly FlowScenarioTrace[] = [storyFlow()],
  preferredFlowId?: string,
): StorySnapshot => {
  const selected =
    flows.find(({ flowId }) => flowId === preferredFlowId) ?? flows[0];
  return {
    snapshotId: globalThis.crypto.randomUUID(),
    flows,
    ...(selected ? { selected: storyResult(selected) } : {}),
  };
};

const storyResult = (flow = storyFlow()): StoryProjectResult => ({
  flow,
  projection: {
    source: flow.source ?? 'authored',
    prefixProgress: flow.prefixProgress ?? {
      compiledCount: flow.steps.length,
      totalCount: flow.steps.length,
    },
    gapSlots: flow.gapSlots ?? [],
    flowId: flow.flowId,
    kind: flow.kind,
    storyTitle: flow.flowTitle,
    storySummary: '从采购协议到交付确认',
    businessGoal: '核对单据流转',
    scenes: flow.steps.map((step, index) => {
      const phase =
        step.entityKind === 'fulfillment_request'
          ? 'request'
          : step.entityKind === 'fulfillment_confirmation'
            ? 'confirmation'
            : undefined;
      const request = flow.steps.find(
        ({ entityKind }) => entityKind === 'fulfillment_request',
      );
      const holder = {
        roleId: 'd3b950a6-2c37-5e79-ab67-bf0d3bcf8f05',
        roleLabel: '供货方',
        parties: [],
      };
      const obligor = {
        roleId: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        roleLabel: '采购方',
        parties: [],
      };
      const actor = phase === 'request' ? holder : obligor;
      const fulfillment =
        phase && request
          ? ({
              phase,
              requests: [
                {
                  stepIndex: request.sequence,
                  action: '验收交付成果',
                  rightHolder: holder,
                  obligor,
                },
              ],
            } as const)
          : undefined;
      const actionPhrase = `${step.activity}《${step.entityLabel}》`;
      const headline = actor.roleLabel + actionPhrase;
      const previous = flow.steps[index - 1];
      return {
        stepIndex: step.sequence,
        stepId: step.stepId,
        storyId: step.storyId,
        origin: step.origin,
        stepHash: step.stepHash,
        timing: { rawIso: step.asOf, displayDate: '2026年11月11日 08:00 UTC' },
        activity: {
          actor,
          verb: step.activity,
          actionPhrase,
          ...(fulfillment ? { fulfillment } : {}),
          workObject: {
            entityId: step.entityId,
            entityLabel: step.entityLabel,
            entityKind: step.entityKind,
            playedRoles: [],
          },
          ...(step.targetActorRef && {
            recipient: step.targetActorRef === holder.roleId ? holder : obligor,
          }),
        },
        prerequisites:
          previous && step.basedOn.length
            ? [
                {
                  previousStepIndex: previous.sequence,
                  fromActorLabel: '前序经办方',
                  workObjectLabel: previous.entityLabel,
                  businessSummary: '依据《' + previous.entityLabel + '》',
                },
              ]
            : [],
        narrative: {
          headline,
          prose: step.narration ?? headline + '。',
          status: step.narration ? 'recorded' : 'baseline',
        },
        documentCard: {
          title: step.entityLabel,
          statusLabel: `已${step.activity}${flow.kind === 'breach_branch' ? ' · 违约处置' : ''}`,
          isBreach: flow.kind === 'breach_branch',
          submittedBy: `${actor.roleLabel}填报`,
          submittedFields: [
            {
              name: 'amount',
              label: '金额',
              value: '500',
              origin: 'submitted',
              emphasis: 'number',
            },
          ],
          systemFields: [],
        },
        ...(step.gaps.length
          ? {
              expectation: {
                assignedToRoleLabel: '采购方',
                expectedWorkObject: '交付确认',
                isControlGap: true,
              },
            }
          : {}),
      };
    }),
  },
});
