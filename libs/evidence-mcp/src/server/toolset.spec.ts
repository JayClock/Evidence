import { queryWorkspaceImplementation } from '@evidence/delivery-pipeline';
import type { FlowReadinessInput } from '@evidence/model-core';
import {
  createCapabilityModel,
  createCatalogModel,
  createPaymentStory,
  createProcurementModel,
} from '@evidence/model-core/testing';
import {
  MODEL_OPERATORS,
  prepareCommittedTransaction,
} from '@evidence/model-session';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  assert,
  describe,
  expect,
  expectTypeOf,
  it,
  onTestFinished,
  vi,
} from 'vitest';
import { z } from 'zod';

import {
  createEmptyDomainModel,
  type DomainModelDocument,
} from '@evidence/schema';

import type {
  EvidenceMcpAppClient,
  McpPatchInput,
  McpPatchResult,
} from '../types.js';
import { canvasFocus } from './canvasFocus.js';
import {
  MCP_MODEL_OPERATOR_NAMES,
  createModelTools,
  type McpModelOperatorName,
} from './modelTools.js';
import {
  SERVER_INSTRUCTIONS,
  TOOL_NAMES,
  createEvidenceTools,
} from './toolset.js';

const createClient = (
  overrides: Partial<EvidenceMcpAppClient> = {},
): EvidenceMcpAppClient => ({
  readModelDiagnostics: vi.fn(async () => ({ value: null })),
  getModelHistory: vi.fn(async () => ({
    revision: 7,
    total: 0,
    transactions: [],
  })),
  getAppState: vi.fn(async () => ({
    isRunning: true,
    activeProject: {
      rootPath: '/repo',
      modelRoot: '/repo/.evidence/model',
      modelId: 'product-procurement',
      documentRevision: 7,
    },
    selection: {
      kind: 'entities' as const,
      primaryId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
      nodeIds: ['9f790b4d-f91f-59f1-afa0-5408679f49dd'],
      attributeName: null,
    },
    sensorsSummary: {
      blockCount: 0,
      warnCount: 1,
      decisionOwedCount: 2,
      isStageGateReady: false,
    },
    mcp: { connections: 1, calls: 3 },
  })),
  getDomainModel: vi.fn(async () => ({
    document: {
      manifest: {
        type: 'fm_model' as const,
        id: 'product-procurement',
        name: '商品采购（Product Procurement）',
        ruleLanguage: 'CEL' as const,
        entryContextRefs: [],
      },
      entities: [],
      relationships: [],
      stories: [],
      readStories: [],
      journeys: [],
      rules: [],
    },
    summary: { contracts: 1, fulfillments: 1, entities: 0, rules: 0 },
  })),
  getModelOperation: vi.fn(async () => ({ operations: [] })),
  getScreenshot: vi.fn(async () => ({
    nodeId: '9f790b4d-f91f-59f1-afa0-5408679f49dd',
    width: 320,
    height: 120,
    mimeType: 'image/png' as const,
    data: 'ZmFrZQ==',
  })),
  commitOperator: vi.fn(
    async (patch: McpPatchInput): Promise<McpPatchResult> => ({
      success: true,
      appliedCommands: [patch.operator],
      createdIds: [],
      createdEntities: [],
      revision: 8,
      undoable: true,
      diagnostics: [],
    }),
  ),
  runStageGate: vi.fn(async () => ({
    passed: true,
    exitCode: 0,
    blockingReasons: [],
  })),
  getApiNetworkNextHops: vi.fn(async () => ({ entrypoints: [] })),
  getApiTopology: vi.fn(async () => ({
    modelId: 'product-procurement',
    modelName: '商品采购',
    contexts: [
      {
        id: 'e0d0675e-06b3-5915-af89-0107287723fe',
        name: '采购',
        kind: 'fulfillment' as const,
        supplies: [],
        consumes: [],
        routeCount: 1,
        notes: '',
        routePrefixes: ['/product-procurements'],
        routes: ['route.sign.25cc1ca8-aa76-5b05-9b4f-cc85b10747f4'],
      },
    ],
    links: [],
    limitations: [],
  })),
  previewOpenApiContract: vi.fn(async () => ({
    modelId: 'product-procurement',
    pathCount: 0,
    document: {},
    limitations: [],
  })),
  ...overrides,
});

describe('shared Zod input contracts', () => {
  it('uses the schema object directly and rejects malformed input before any model access', async () => {
    const client = createClient();
    const tool = createEvidenceTools(client).find(
      (tool) => tool.name === 'upsert_entities',
    );
    if (tool === undefined) throw new Error('expected pair tool');
    expect(tool.inputSchema).toBe(MODEL_OPERATORS.upsert_entities.inputSchema);
    for (const input of [
      {
        entities: [
          {
            ref: 'evidence.refund',
            transform: {
              kind: 'split_to_pair',
              request: { mode: 'create', id: 'Invalid Id' },
            },
          },
        ],
      },
      {
        entities: [
          {
            ref: 'evidence.refund',
            transform: { kind: 'split_to_pair', request: { mode: 'reuse' } },
          },
        ],
      },
      { entities: [{ ref: 'evidence.refund' }], extra: true },
    ])
      await expect(tool.run(input)).rejects.toThrow();
    expect(client.getDomainModel).not.toHaveBeenCalled();
    expect(client.commitOperator).not.toHaveBeenCalled();
  });

  it('exports counterexamples only on rejecting rule definitions and never during growth', () => {
    const tools = createEvidenceTools(createClient());
    const json = (name: string) =>
      z.toJSONSchema(tools.find((tool) => tool.name === name)!.inputSchema, {
        io: 'input',
      });
    const upsert = json('mutate_rules').properties?.upsert as
      | z.core.JSONSchema.JSONSchema
      | undefined;
    expect(upsert).toMatchObject({
      items: {
        anyOf: [
          {
            properties: {
              rule: {
                oneOf: expect.arrayContaining([
                  expect.objectContaining({
                    properties: expect.objectContaining({
                      kind: {
                        type: 'string',
                        enum: ['precondition', 'eligibility', 'invariant'],
                      },
                      counterexamples: expect.any(Object),
                    }),
                  }),
                ]),
              },
            },
          },
          expect.any(Object),
        ],
      },
    });
    const variants = (upsert?.items as z.core.JSONSchema.JSONSchema).anyOf?.[0]
      ?.properties?.rule as z.core.JSONSchema.JSONSchema;
    expect(
      variants.oneOf?.map(({ properties }) =>
        Object.hasOwn(properties!, 'counterexamples'),
      ),
    ).toEqual([true, false, false]);
    for (const name of ['grow_domain', 'grow_fulfillment'])
      expect(JSON.stringify(json(name))).not.toContain('"counterexamples"');
  });

  it('does not silently substitute a stage-gate target', async () => {
    const { tool, client } = toolOf(TOOL_NAMES.stageGate);
    await expect(tool.run({ target: 'invalid' })).rejects.toThrow();
    expect(client.runStageGate).not.toHaveBeenCalled();
    expect(client.commitOperator).not.toHaveBeenCalled();
  });
});

const momentTime = (name: string) => ({
  name,
  timeRole: 'occurrence' as const,
  label: name,
  meaning: `${name}由责任方登记。`,
  valueType: 'timestamp' as const,
  required: true,
  keyData: true,
});

/** Contract Context an operator can read the root contract out of. */
const procurementDocument = (): DomainModelDocument => ({
  manifest: {
    type: 'fm_model',
    id: 'product-procurement',
    name: '商品采购（Product Procurement）',
    ruleLanguage: 'CEL',
    entryContextRefs: ['e0d0675e-06b3-5915-af89-0107287723fe'],
  },
  entities: [
    {
      type: 'entity',
      id: 'e0d0675e-06b3-5915-af89-0107287723fe',
      key: 'context.procurement',
      category: 'context',
      kind: 'contract',
      name: 'Product Procurement',
      label: '商品采购',
      rootRefs: ['bec92c11-2455-5e8f-a8c0-07e6e3759259'],
    },
    {
      type: 'entity',
      id: 'bec92c11-2455-5e8f-a8c0-07e6e3759259',
      key: 'contract.procurement',
      category: 'evidence',
      kind: 'contract',
      name: 'Procurement Contract',
      label: '采购合同',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      roleRefs: [
        '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
        '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      ],
      attributes: [momentTime('signed_at')],
    },
    {
      type: 'entity',
      id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b',
      key: 'role.buyer',
      category: 'role',
      kind: 'party',
      name: 'Buyer',
      label: '买方',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    },
    {
      type: 'entity',
      id: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4',
      key: 'role.seller',
      category: 'role',
      kind: 'party',
      name: 'Seller',
      label: '卖方',
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
    },
  ],
  relationships: [],
  stories: [],
  readStories: [],
  journeys: [],
  rules: [],
});

const readToolByDomain = {
  model: TOOL_NAMES.domainModel,
  entity: TOOL_NAMES.searchModelEntities,
  relationship: TOOL_NAMES.focusContext,
  context: TOOL_NAMES.inspectContextMap,
  fulfillment: TOOL_NAMES.inspectFulfillmentRequest,
  capability: TOOL_NAMES.focusContext,
  keyData: TOOL_NAMES.runSensors,
  rule: TOOL_NAMES.evaluateRuleOrScenario,
  story: TOOL_NAMES.inspectStory,
  aggregate: TOOL_NAMES.listDomainStories,
} as const;

const operatorDomain = {
  grow_domain: 'aggregate',
  grow_contract: 'context',
  grow_fulfillment: 'fulfillment',
  trace_evidence: 'keyData',
  upsert_entities: 'entity',
  upsert_relationships: 'relationship',
  delete_relationships: 'relationship',
  upsert_stories: 'story',
  delete_stories: 'story',
  rename_flow: 'story',
  mutate_rules: 'rule',
  update_model_manifest: 'model',

  delete_entities: 'entity',

  roleify_and_invert_dependency: 'context',

  record_assumptions: 'story',
  resolve_assumptions: 'story',
  upsert_dispute_playbacks: 'story',
  spawn_variation_story: 'story',
} as const satisfies Record<
  McpModelOperatorName,
  keyof typeof readToolByDomain
>;

const toolOf = (name: string) => {
  const client = createClient();
  const tool = createEvidenceTools(client).find(
    (candidate) => candidate.name === name,
  );

  if (tool === undefined) {
    throw new Error(`missing tool ${name}`);
  }

  return { client, tool };
};

describe('createEvidenceTools', () => {
  it('keeps single-entity and attribute details, including the active What-If', () => {
    const document = createProcurementModel();
    const request = document.entities.find(
      ({ key }) => key === 'request.payment',
    )!;
    const contract = document.entities.find(
      ({ key }) => key === 'contract.procurement',
    )!;
    const whatIf = {
      request: { id: request.id },
      forkSource: { storyId: 'payment', stepId: 'request' },
    };
    const selection = {
      kind: 'entities' as const,
      primaryId: request.id,
      nodeIds: [request.id],
      attributeName: 'expired_at',
    };
    expect(
      canvasFocus(document, { mode: 'current', selection }, whatIf).value,
    ).toMatchObject({
      selection,
      entity: request,
      attributeName: 'expired_at',
      whatIf,
      context: { id: document.manifest.entryContextRefs[0] },
      incomingRelations: [
        { id: 'relation.confirmation-references-request' },
        { id: 'relation.slip-references-request' },
      ],
      outgoingRelations: [{ id: 'relation.request-references-contract' }],
      fulfillmentPair: {
        request: { id: request.id },
        confirmations: [{ kind: 'fulfillment_confirmation' }],
        completionRules: [{ id: 'rule.payment-completed' }],
      },
    });
    const targeted = canvasFocus(
      document,
      { mode: 'entities', nodeRefs: [contract.id] },
      whatIf,
    ).value;
    expect(targeted).toMatchObject({
      entity: contract,
      attributeName: null,
      derivationRules: [{ id: 'rule.contract-total' }],
      fulfillmentPair: null,
    });
    expect(targeted).not.toHaveProperty('whatIf');
  });

  it('reads the selected evidence’s story using the focus candidate’s exact arguments', async () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    document.stories = [story];
    const step = story.steps.find(({ id }) => id === 'request');
    assert(step);
    step.values.id = 'request-instance';
    const entity = document.entities.find(
      ({ id }) => id === step.workObjectRef,
    );
    assert(entity);
    const { client, tool } = toolOf(TOOL_NAMES.focusContext);
    vi.mocked(client.getDomainModel).mockResolvedValue({
      ...(await client.getDomainModel({ includeRules: true })),
      document,
    });
    vi.mocked(client.getAppState).mockResolvedValue({
      ...(await client.getAppState()),
      selection: {
        kind: 'entities',
        primaryId: entity.id,
        nodeIds: [entity.id],
        attributeName: null,
      },
    });
    const focus = await tool.run({});
    expect(focus.value).toMatchObject({
      storyCandidateTotal: 1,
      storyCandidates: [
        {
          type: 'story',
          storyId: story.id,
          title: story.title,
          contextRef: story.primaryContextRef,
          stepTotal: 1,
          steps: [
            {
              stepId: step.id,
              sequence: step.sequence,
              activity: step.activity,
              asOf: step.asOf,
              instanceId: 'request-instance',
            },
          ],
        },
      ],
    });
    const byKey = await tool.run({
      target: { kind: 'entities', nodeRefs: [entity.key] },
    });
    expect(byKey.value).toEqual(focus.value);
    const { storyCandidates } = focus.value as {
      storyCandidates: {
        read: { tool: string; arguments: Record<string, unknown> };
      }[];
    };
    const read = storyCandidates[0]?.read;
    assert(read);
    expect(read.tool).toBe(TOOL_NAMES.inspectStory);
    const inspect = createEvidenceTools(client).find(
      ({ name }) => name === read.tool,
    );
    assert(inspect);
    expect(await inspect.run(read.arguments)).toMatchObject({
      value: { story },
    });
    expect(client.commitOperator).not.toHaveBeenCalled();
  });

  it('keeps same-title stories and distinct evidence instances while rejecting stale selection', () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    const step = story.steps[1];
    assert(step);
    step.values.id = 'request-first';
    const next = {
      ...step,
      id: 'request-again',
      sequence: 4,
      asOf: '2026-01-02T00:00:00Z',
      values: { id: 'request-second' },
    };
    story.steps.push(next);
    const confirmation = story.steps[2];
    assert(confirmation);
    const otherEntity = document.entities.find(
      ({ id }) => id === confirmation.workObjectRef,
    );
    const selected = document.entities.find(
      ({ id }) => id === step.workObjectRef,
    );
    assert(otherEntity && selected);
    otherEntity.label = selected.label;
    document.stories = [
      story,
      {
        ...story,
        id: 'another-payment',
        steps: [{ ...step, asOf: undefined, values: {} }],
      },
      { ...story, id: 'unrelated', steps: [confirmation] },
    ];
    const focus = canvasFocus(document, {
      mode: 'entities',
      nodeRefs: [step.workObjectRef],
    });
    expect(focus.value).toMatchObject({
      storyCandidateTotal: 2,
      storyCandidates: [
        {
          storyId: story.id,
          title: story.title,
          stepTotal: 2,
          steps: [
            { stepId: step.id, asOf: step.asOf, instanceId: 'request-first' },
            { stepId: next.id, asOf: next.asOf, instanceId: 'request-second' },
          ],
        },
        {
          storyId: 'another-payment',
          title: story.title,
          steps: [{ stepId: step.id, sequence: step.sequence }],
          read: { arguments: { storyId: 'another-payment', type: 'story' } },
        },
      ],
    });
    expect(focus.value).not.toHaveProperty('storyCandidates.1.steps.0.asOf');
    expect(focus.value).not.toHaveProperty(
      'storyCandidates.1.steps.0.instanceId',
    );
    const stale = canvasFocus(document, {
      mode: 'current',
      selection: {
        kind: 'entities',
        primaryId: step.workObjectRef,
        nodeIds: [step.workObjectRef, 'removed-entity'],
        attributeName: null,
      },
    });
    expect(stale).toMatchObject({
      isError: true,
      value: { ref: 'removed-entity', missing: true },
    });
    expect(stale.value).not.toHaveProperty('storyCandidates');
    expect(
      canvasFocus(document, {
        mode: 'entities',
        nodeRefs: [step.workObjectRef, otherEntity.id],
      }).value,
    ).not.toHaveProperty('storyCandidates');
  });

  it('finds aggregate business story steps and their authored instance references', () => {
    const document = createCatalogModel();
    const story = document.domainStories?.[0];
    assert(story);
    const focus = canvasFocus(document, {
      mode: 'entities',
      nodeRefs: [story.rootEntityRef],
    });
    expect(focus.value).toMatchObject({
      storyCandidateTotal: 1,
      storyCandidates: [
        {
          storyId: story.id,
          type: 'domainStory',
          title: story.title,
          steps: [
            { stepId: 'new', sequence: 1, activity: 'create' },
            {
              stepId: 'release',
              sequence: 3,
              activity: 'update',
              targetStepRef: 'new',
            },
          ],
          read: { arguments: { storyId: story.id, type: 'domainStory' } },
        },
      ],
    });
  });

  it('bounds related story and step results and reports the matching totals', () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    const step = story.steps[1];
    assert(step);
    document.stories = Array.from({ length: 12 }, (_, index) => ({
      ...story,
      id: `payment-${index + 1}`,
      steps: Array.from({ length: 13 }, (_, index) => ({
        ...step,
        id: `request-${index + 1}`,
        sequence: index + 1,
      })),
    }));
    const result = canvasFocus(document, {
      mode: 'entities',
      nodeRefs: [step.workObjectRef],
    });
    expect(result.value).toMatchObject({
      storyCandidateTotal: 12,
      storyCandidates: Array.from({ length: 10 }, (_, index) => ({
        storyId: `payment-${index + 1}`,
        stepTotal: 13,
        steps: Array.from({ length: 10 }, (_, index) => ({
          stepId: `request-${index + 1}`,
        })),
      })),
    });
  });

  it('resolves a frontier slot to its current receipt and rejects a stale pointer', async () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    document.stories = [story];
    delete story.steps[0]!.asOf;
    const gapSlotFocus = {
      flowId: story.id,
      stepSequence: 1,
      entityId: story.steps[0]!.workObjectRef,
      kind: 'missing_as_of' as const,
    };
    const readiness: FlowReadinessInput[] = [
      {
        storyId: story.id,
        compiledPrefixLength: 0,
        frontierStepSequence: 1,
        frontierCategory: 'example',
        modelingReadyPrefixLength: 1,
        steps: [
          {
            stepSequence: 1,
            status: 'frontier',
            ownGaps: [
              {
                kind: 'missing_as_of',
                category: 'example',
                message: '未设演练时点',
              },
            ],
          },
        ],
      },
    ];
    const { client, tool } = toolOf(TOOL_NAMES.focusContext);
    vi.mocked(client.getAppState).mockResolvedValue({
      ...(await client.getAppState()),
      storyReadiness: readiness,
    });
    vi.mocked(client.getDomainModel).mockResolvedValue({
      ...(await client.getDomainModel({ includeRules: true })),
      document,
    });
    const target = { kind: 'gap_slot', gapSlotFocus };
    expect((await tool.run({ target })).value).toMatchObject({
      entity: { id: gapSlotFocus.entityId },
      gapSlotFocus: {
        category: 'example',
        source: 'authored',
        storyId: story.id,
        stepId: story.steps[0]!.id,
        suggestedOperators: ['upsert_stories'],
      },
    });
    const receipt = document.entities.find(
      ({ id }) => id === gapSlotFocus.entityId,
    )!;
    receipt.attributes = receipt.attributes?.filter(
      ({ timeRole }) => !timeRole,
    );
    expect((await tool.run({ target })).value).toMatchObject({
      gapSlotFocus: {
        category: 'example',
        suggestedOperators: ['upsert_stories'],
      },
    });
    expect(
      await tool.run({
        target: {
          ...target,
          gapSlotFocus: { ...gapSlotFocus, stepSequence: 99 },
        },
      }),
    ).toMatchObject({ isError: true });
  });

  it('clarifies structural time attributes without proposing a story edit', () => {
    const document = createProcurementModel();
    document.stories = [];
    const receipt = document.entities.find(
      ({ category, kind }) => category === 'evidence' && kind === 'contract',
    )!;
    if (receipt.category !== 'evidence') throw new Error('Expected a contract');
    receipt.attributes = receipt.attributes?.filter(
      ({ timeRole }) => !timeRole,
    );
    expect(
      canvasFocus(document, {
        mode: 'gap_slot',
        gapSlotFocus: {
          flowId: `structural:${receipt.contextRef}`,
          stepSequence: 1,
          entityId: receipt.id,
          kind: 'missing_time_attribute',
        },
      }).value,
    ).toMatchObject({
      gapSlotFocus: {
        category: 'modeling',
        source: 'structural',
        suggestedOperators: ['upsert_entities'],
      },
    });
  });

  it.each(['missing_data_source', 'unresolvable_derivation'] as const)(
    'routes %s to evidence tracing',
    async (kind) => {
      const document = createProcurementModel();
      const story = createPaymentStory();
      document.stories = [story];
      const step = story.steps[0]!;
      const { client, tool } = toolOf(TOOL_NAMES.focusContext);
      vi.mocked(client.getAppState).mockResolvedValue({
        ...(await client.getAppState()),
        storyReadiness: [
          {
            storyId: story.id,
            compiledPrefixLength: 0,
            frontierStepSequence: step.sequence,
            frontierCategory: 'modeling',
            modelingReadyPrefixLength: 0,
            steps: [
              {
                stepSequence: step.sequence,
                status: 'frontier',
                ownGaps: [
                  { kind, category: 'modeling', message: '需追溯数据来源' },
                ],
              },
            ],
          },
        ],
      });
      vi.mocked(client.getDomainModel).mockResolvedValue({
        ...(await client.getDomainModel({ includeRules: true })),
        document,
      });
      expect(
        (
          await tool.run({
            target: {
              kind: 'gap_slot',
              gapSlotFocus: {
                flowId: story.id,
                stepSequence: step.sequence,
                entityId: step.workObjectRef,
                kind,
              },
            },
          })
        ).value,
      ).toMatchObject({
        gapSlotFocus: { suggestedOperators: ['trace_evidence'] },
      });
    },
  );

  it('keeps multiselect, edge and empty selection reads available', () => {
    const document = createProcurementModel();
    const relation = document.relationships[0];
    const selection = { kind: 'none' } as const;
    expect(
      canvasFocus(document, {
        mode: 'entities',
        nodeRefs: [relation.sourceRef, relation.targetRef],
      }).value,
    ).toMatchObject({
      entities: [{ id: relation.sourceRef }, { id: relation.targetRef }],
      relationships: [relation],
    });
    expect(
      canvasFocus(document, { mode: 'relationship', edgeRef: relation.id })
        .value,
    ).toMatchObject({
      relationship: relation,
      source: { id: relation.sourceRef },
      target: { id: relation.targetRef },
    });
    expect(
      canvasFocus(document, { mode: 'current', selection }).value,
    ).toMatchObject({
      entity: null,
      flowReadiness: null,
      keyData: [],
      contexts: expect.any(Array),
    });
  });

  it('includes the selected capability role’s contract and all consuming fields', () => {
    const document = createCapabilityModel();
    const role = document.entities.find((e) => e.key === 'role.pricing')!;
    expect(
      canvasFocus(document, { mode: 'entities', nodeRefs: [role.id] }).value,
    ).toMatchObject({
      entity: {
        capabilities: [
          {
            name: 'assess',
            outputs: [{ name: 'units' }, { name: 'reference' }],
          },
        ],
        capabilityBindings: [
          { attribute: 'quantity', operation: 'assess', output: 'units' },
          { attribute: 'assessment', operation: 'assess', output: 'reference' },
        ],
      },
    });
  });

  it('reports channel responses and undecided stages for supporting evidence in canvas focus', async () => {
    const { client, tool } = toolOf(TOOL_NAMES.focusContext);
    const document = createEmptyDomainModel();
    const channel = {
      type: 'entity',
      category: 'context',
      kind: 'pre_contract',
      id: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
      key: 'sourcing',
      name: 'Sourcing',
      label: '询价渠道',
    } as const;
    const attachment = {
      type: 'entity',
      category: 'evidence',
      kind: 'other_evidence',
      id: '689fb535-f834-537e-a33a-001ef0666d96',
      key: 'specification',
      name: 'Specification',
      label: '招标技术规范',
      contextRef: channel.id,
    } as const;
    const rfp = {
      ...attachment,
      id: 'ce4af3b3-730e-5a01-a94d-21bb82fe405c',
      key: 'inquiry',
      label: '询价单',
      kind: 'rfp',
    } as const;
    const proposal = {
      ...rfp,
      id: 'b6bc06b8-5048-5f7f-ab34-71835b442704',
      key: 'quote',
      label: '报价单',
      kind: 'proposal',
    } as const;
    const draft = {
      ...attachment,
      id: 'b0a9c2ec-b8f9-57e9-aa31-ea00c5fc2e75',
      key: 'unassigned',
      contextRef: undefined as never,
    };
    document.entities.push(channel, rfp, proposal, attachment, draft);
    const reference = {
      type: 'relationship',
      kind: 'references',
      id: 'relation.specification',
      sourceRef: attachment.id,
      targetRef: rfp.id,
      label: '询价附件',
    } as const;
    document.relationships.push(reference);
    vi.mocked(client.getDomainModel).mockResolvedValue({
      document,
      summary: { contracts: 0, fulfillments: 0, entities: 5, rules: 0 },
    });
    const focus = async (id: string) =>
      JSON.parse(
        (await tool.run({ target: { kind: 'entities', nodeRefs: [id] } })).text,
      );
    const unresolved = await focus(draft.id);
    expect(unresolved.evidences).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: draft.id, stage: null }),
        expect.objectContaining({ id: attachment.id, stage: 'rfp' }),
      ]),
    );
    expect(unresolved.flowReadiness).toMatchObject({
      stage: null,
      fulfillments: [],
    });
    expect(unresolved.flowReadiness).not.toHaveProperty('suggestedNextStep');
    expect((await focus(attachment.id)).flowReadiness).toMatchObject({
      stage: 'rfp',
      context: { id: channel.id },
      suggestedNextStep: 'clarify_channel_response',
    });
    document.relationships.push({
      ...reference,
      id: 'relation.response',
      sourceRef: proposal.id,
    });
    const answered = (await focus(attachment.id)).flowReadiness;
    expect(answered.channelResponses).toMatchObject([
      { rfp: { id: rfp.id }, proposals: [{ id: proposal.id }] },
    ]);
    expect(Object.keys(answered).sort()).toEqual([
      'channelResponses',
      'context',
      'contract',
      'externalConfirmations',
      'fulfillments',
      'isTerminalHandoff',
      'negotiationRounds',
      'parties',
      'socketRoleRefs',
      'stage',
      'subjectMatters',
    ]);
  });

  it.each([
    ['paid_minor_units', '实付', 'int'],
    ['units_delivered', '已交付', 'int'],
    ['fee_rate', '费率', 'decimal'],
    ['tracking_code', '跟踪号', 'string'],
  ] as const)(
    'suggests tracing pending fulfillment data (%s) until its source is declared',
    async (name, label, valueType) => {
      const { client, tool } = toolOf(TOOL_NAMES.focusContext);
      const document = createProcurementModel();
      const confirmation = document.entities.find(
        ({ key }) => key === 'confirmation.payment',
      )!;
      const attribute = {
        name,
        label,
        meaning: label,
        valueType,
        keyData: true,
        required: false,
      } as const;
      confirmation.attributes = [attribute];
      vi.mocked(client.getDomainModel).mockResolvedValue({
        document,
        summary: {
          contracts: 1,
          fulfillments: 1,
          entities: document.entities.length,
          rules: document.rules.length,
        },
      });
      const focus = async () =>
        (
          await tool.run({
            target: { kind: 'entities', nodeRefs: [confirmation.id] },
          })
        ).value;
      expect(await focus()).toMatchObject({
        flowReadiness: {
          stage: 'fulfillment',
          suggestedNextStep: 'clarify_key_data_lineage',
        },
        keyData: [
          { attribute: name, source: 'needs-decision', decisionOwed: true },
        ],
      });
      confirmation.attributes = [{ ...attribute, source: { kind: 'fact' } }];
      expect(await focus()).toMatchObject({
        flowReadiness: { stage: 'fulfillment' },
        keyData: [
          { attribute: name, source: 'result-fact', decisionOwed: false },
        ],
      });
      expect(await focus()).not.toHaveProperty(
        'flowReadiness.suggestedNextStep',
        'clarify_key_data_lineage',
      );
    },
  );

  it('keeps the priority of lineage, pairing, responsibility and deadline when fulfillment gaps coexist', () => {
    const document = createProcurementModel();
    const request = document.entities.find(
      ({ key }) => key === 'request.payment',
    );
    const pair = document.relationships.find(
      ({ id }) => id === 'relation.confirmation-references-request',
    );
    assert(request?.category === 'evidence' && pair);
    const role = request.responsibleRoleRef;
    const deadline = request.attributes?.find(
      ({ timeRole }) => timeRole === 'deadline',
    );
    assert(deadline);
    request.attributes = request.attributes?.filter(
      (field) => field !== deadline,
    );
    delete request.responsibleRoleRef;
    document.relationships = document.relationships.filter(
      (edge) => edge !== pair,
    );
    const focus = () =>
      canvasFocus(document, { mode: 'entities', nodeRefs: [request.id] });
    const suggestion = () =>
      JSON.parse(focus().text).flowReadiness.suggestedNextStep;

    expect(suggestion()).toBe('clarify_key_data_lineage');
    request.attributes = [];
    expect(suggestion()).toBe('clarify_fulfillment');
    document.relationships.push(pair);
    expect(suggestion()).toBe('clarify_agreement_and_parties');
    request.responsibleRoleRef = role;
    expect(suggestion()).toBe('clarify_time_window');
    request.attributes = [deadline];
    expect(JSON.parse(focus().text).flowReadiness).not.toHaveProperty(
      'suggestedNextStep',
    );
  });

  it('preserves the terminal handoff exception to fulfillment questions', () => {
    const document = createProcurementModel();
    const handoff = document.entities.find(
      ({ key }) => key === 'evidence.bank-slip',
    );
    assert(handoff?.category === 'evidence');
    document.relationships = document.relationships.map((edge) =>
      edge.id === 'relation.slip-references-request'
        ? { ...edge, flowKind: 'escalation', terminalRemedyKind: 'lawsuit' }
        : edge,
    );
    handoff.attributes = [
      {
        name: 'amount',
        label: '金额',
        meaning: '移交金额',
        valueType: 'int',
        required: true,
        keyData: true,
      },
    ];
    const result = canvasFocus(document, {
      mode: 'entities',
      nodeRefs: [handoff.id],
    });
    expect(JSON.parse(result.text)).toMatchObject({
      flowReadiness: { stage: 'fulfillment', isTerminalHandoff: true },
      keyData: [expect.objectContaining({ decisionOwed: true })],
    });
    expect(JSON.parse(result.text).flowReadiness).not.toHaveProperty(
      'suggestedNextStep',
    );
  });

  it('reports separate party roles when focusing on a channel and a contract', () => {
    const document = createProcurementModel();
    document.entities.push(
      {
        type: 'entity',
        category: 'context',
        kind: 'pre_contract',
        id: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
        key: 'context.sourcing',
        name: 'Sourcing',
        label: '询报价',
      },
      {
        type: 'entity',
        category: 'role',
        kind: 'party',
        id: '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
        key: 'role.inquirer',
        name: 'Inquirer',
        label: '询价方',
        contextRef: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
      },
      {
        type: 'entity',
        category: 'evidence',
        kind: 'rfp',
        id: 'ce4af3b3-730e-5a01-a94d-21bb82fe405c',
        key: 'rfp.product',
        name: 'Inquiry',
        label: '询价',
        contextRef: 'cf6547c6-f88b-5758-ae52-96ef96eaccc6',
        responsibleRoleRef: '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
      },
    );
    const buyer = document.entities.find(
      ({ key }) => key === 'party.buyer-agent',
    )!;
    const playsInquirer = {
      type: 'relationship',
      kind: 'plays_role',
      id: 'relation.plays-inquirer',
      label: '扮演询价方',
      sourceRef: buyer.id,
      targetRef: '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
    } as const;
    document.relationships.push(
      playsInquirer,
      { ...playsInquirer, id: 'relation.duplicate-player' },
      {
        ...playsInquirer,
        id: 'relation.non-party-player',
        sourceRef: 'ce4af3b3-730e-5a01-a94d-21bb82fe405c',
      },
    );
    const focus = (ref: string) =>
      canvasFocus(document, { mode: 'entities', nodeRefs: [ref] }).value;

    expect(focus('ce4af3b3-730e-5a01-a94d-21bb82fe405c')).toMatchObject({
      flowReadiness: {
        contract: null,
        parties: [
          {
            id: '2a8d52bd-3a76-5cfc-add2-03ddf66ada86',
            participantRefs: [buyer.id],
          },
        ],
      },
    });
    expect(focus('bec92c11-2455-5e8f-a8c0-07e6e3759259')).toMatchObject({
      flowReadiness: {
        parties: [
          { id: '60db6e9d-fb72-5844-a565-ecfdfeabe61b' },
          { id: '49cf3b57-b5d5-5982-a5a6-dda759fc3da4' },
        ],
      },
    });
  });

  it('adapts every shared model tool without replacing its schema or safety annotations', () => {
    const client = createClient();
    const registry = createModelTools({
      loadDocument: async () =>
        (await client.getDomainModel({ includeRules: true })).document,
      commitOperator: async () => {
        throw new Error('not invoked');
      },
    });
    const exposed = createEvidenceTools(client);
    for (const definition of registry) {
      const tool = exposed.find(({ name }) => name === definition.name);
      expect(tool?.inputSchema.safeParse({ unexpected: true }).success).toBe(
        false,
      );
      expect(tool?.annotations).toEqual(definition.annotations);
      expect(tool?.description).toBe(definition.description);
    }
  });

  it.each(['get_aggregate_tree', 'list_domain_stories'])(
    '%s guides unknown and non-domain references to valid contexts',
    async (name) => {
      const document = createProcurementModel();
      const domains = document.entities.filter(
        ({ category, kind }) => category === 'context' && kind === 'domain',
      );
      const domain = domains[0]!;
      const contract = document.entities.find(
        ({ category, kind }) => category === 'context' && kind === 'contract',
      )!;
      const tool = createModelTools({
        loadDocument: async () => document,
        commitOperator: async () => {
          throw new Error('not invoked');
        },
      }).find((tool) => tool.name === name)!;
      for (const contextRef of ['context.missing', contract.key]) {
        const result = await tool.run({ contextRef });
        expect(result.isError).toBe(true);
        expect(result.text).toContain('inspect_context_map');
        expect(result.value).toMatchObject({
          availableDomainContexts: domains.map(({ id, key, label }) => ({
            id,
            key,
            label,
          })),
        });
      }
      const byKey = await tool.run({ contextRef: domain.key });
      expect(byKey.isError).toBeUndefined();
      expect(byKey).toEqual(await tool.run({ contextRef: domain.id }));
      expect((await tool.run({})).isError).toBeUndefined();
    },
  );

  it('preserves focus and the model index when a brief is omitted or null', async () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    document.stories.push(story);
    const getDomainModel = vi.fn(async () => ({
      document,
      summary: {
        contracts: 1,
        fulfillments: 1,
        entities: document.entities.length,
        rules: document.rules.length,
      },
    }));
    const bootstrap = createEvidenceTools(
      createClient({ getDomainModel }),
    ).find(({ name }) => name === TOOL_NAMES.modelingBootstrapContext)!;
    const result = await bootstrap.run({});
    expect(result.value).toEqual({
      focus: expect.anything(),
      model: {
        entities: document.entities.map(
          ({ id, key, label, category, kind }) => ({
            id,
            key,
            label,
            category,
            kind,
          }),
        ),
        rules: document.rules.map(
          ({ id, label, kind, description, contextRef }) => ({
            id,
            label,
            kind,
            description,
            contextRef,
          }),
        ),
        stories: [{ id: story.id, title: story.title, type: story.type }],
      },
    });
    expect(await bootstrap.run({ businessBrief: null })).toEqual(result);
  });

  it('returns the same match payload while surfacing existing objects and rules for review', async () => {
    const document = createProcurementModel();
    const original = structuredClone(document);
    const client = createClient({
      getDomainModel: vi.fn(async () => ({
        document,
        summary: {
          contracts: 1,
          fulfillments: 1,
          entities: document.entities.length,
          rules: document.rules.length,
        },
      })),
    });
    const tools = createEvidenceTools(client);
    const bootstrap = tools.find(
      ({ name }) => name === TOOL_NAMES.modelingBootstrapContext,
    )!;
    const match = tools.find(
      ({ name }) => name === TOOL_NAMES.matchBusinessArchetype,
    )!;
    const businessBrief =
      '  采购合同先询价。付款请求过期后仍可确认付款。货运运费按月结算用量。  ';
    const standalone = await match.run({ summary: businessBrief });
    expect(client.getAppState).not.toHaveBeenCalled();
    expect(client.getDomainModel).not.toHaveBeenCalled();
    const result = await bootstrap.run({ businessBrief });
    const contract = document.entities.find(
      ({ key }) => key === 'contract.procurement',
    )!;
    const request = document.entities.find(
      ({ key }) => key === 'request.payment',
    )!;
    const completion = document.rules.find(
      ({ id }) => id === 'rule.payment-completed',
    )!;
    const { focus, model, ...matching } = JSON.parse(result.text);
    expect(focus).toBeDefined();
    expect(result.value).toEqual({ focus, model, ...matching });
    expect(matching).toEqual(standalone.value);
    expect(matching).toMatchObject({
      matchVersion: 2,
      catalogVersion: expect.any(Number),
      businessBrief: businessBrief.trim(),
      matches: expect.arrayContaining([
        expect.objectContaining({ archetypeId: 'goods-procurement' }),
        expect.objectContaining({ archetypeId: 'freight-transport' }),
      ]),
      patterns: expect.arrayContaining([
        expect.objectContaining({ patternId: 'request-quote' }),
        expect.objectContaining({ patternId: 'periodic-billing' }),
      ]),
    });
    expect(model.briefMentions.entityIds).toEqual([contract.id, request.id]);
    expect(model.briefMentions.ruleIds).toContain(completion.id);
    expect(model.rules).toContainEqual({
      id: completion.id,
      label: completion.label,
      kind: completion.kind,
      description: completion.description,
      contextRef: completion.contextRef,
    });
    expect(client.getDomainModel).toHaveBeenCalledWith({ includeRules: true });
    expect(bootstrap.annotations).toMatchObject({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
    });
    expect(client.commitOperator).not.toHaveBeenCalled();
    expect(document).toEqual(original);
  });

  it('returns empty candidates for unrelated material and rejects invalid briefs before reading', async () => {
    const { tool, client } = toolOf(TOOL_NAMES.modelingBootstrapContext);
    for (const input of [
      { businessBrief: '' },
      { businessBrief: '  ' },
      { businessBrief: 42 },
      { summary: '询价' },
    ]) {
      await expect(tool.run(input)).rejects.toThrow(z.ZodError);
    }
    expect(client.getAppState).not.toHaveBeenCalled();
    expect(client.getDomainModel).not.toHaveBeenCalled();
    expect(
      (await tool.run({ businessBrief: '　今天天气很好　' })).value,
    ).toMatchObject({
      focus: expect.anything(),
      model: { briefMentions: { entityIds: [], ruleIds: [] } },
      matchVersion: 2,
      catalogVersion: expect.any(Number),
      businessBrief: '今天天气很好',
      matches: [],
      patterns: [],
      questions: [],
    });
    expect(client.commitOperator).not.toHaveBeenCalled();
  });

  it('resolves focus targets by explicit business keys or UUIDs', async () => {
    const document = createProcurementModel();
    const entity = document.entities[0]!;
    const client = createClient({
      getDomainModel: vi.fn(async () => ({
        document,
        summary: {
          contracts: 1,
          fulfillments: 1,
          entities: document.entities.length,
          rules: document.rules.length,
        },
      })),
    });
    const tools = createEvidenceTools(client);
    const focus = tools.find(({ name }) => name === TOOL_NAMES.focusContext)!;
    expect(
      await focus.run({ target: { kind: 'entities', nodeRefs: [entity.key] } }),
    ).toEqual(
      await focus.run({ target: { kind: 'entities', nodeRefs: [entity.id] } }),
    );
    const relation = document.relationships[0]!;
    expect(
      await focus.run({
        target: { kind: 'relationship', edgeRef: relation.id },
      }),
    ).toEqual(
      canvasFocus(document, { mode: 'relationship', edgeRef: relation.id }),
    );
    expect(await focus.run({ target: null })).toEqual(await focus.run({}));
    vi.mocked(client.getDomainModel).mockClear();
    for (const input of [
      { nodeRefs: [entity.key] },
      { target: 'current' },
      { target: { kind: 'entities', nodeRefs: [] } },
      {
        target: {
          kind: 'entities',
          nodeRefs: [entity.key],
          edgeRef: relation.id,
        },
      },
    ])
      await expect(focus.run(input)).rejects.toThrow();
    expect(client.getDomainModel).not.toHaveBeenCalled();
  });

  it('registers the read and operator tools', () => {
    const evidenceToolNames = Object.values(TOOL_NAMES);
    expect(evidenceToolNames).toEqual([
      TOOL_NAMES.appState,
      TOOL_NAMES.domainModel,
      TOOL_NAMES.modelHistory,
      TOOL_NAMES.modelOperation,
      TOOL_NAMES.batchPreflight,
      TOOL_NAMES.screenshot,
      TOOL_NAMES.stageGate,
      TOOL_NAMES.runSensors,
      TOOL_NAMES.getApiDiff,
      TOOL_NAMES.modelingBootstrapContext,
      TOOL_NAMES.focusContext,
      TOOL_NAMES.matchBusinessArchetype,
      TOOL_NAMES.inspectContextMap,
      TOOL_NAMES.inspectFulfillmentRequest,
      TOOL_NAMES.scanModelHealth,
      TOOL_NAMES.searchModelEntities,
      TOOL_NAMES.getAggregateTree,
      TOOL_NAMES.listDomainStories,
      TOOL_NAMES.searchModelFlows,
      TOOL_NAMES.inspectStory,
      TOOL_NAMES.evaluateRuleOrScenario,
      TOOL_NAMES.previewFlowRename,
      ...MCP_MODEL_OPERATOR_NAMES,
      TOOL_NAMES.apiTopology,
      TOOL_NAMES.apiNetworkNextHops,
      TOOL_NAMES.previewOpenApiContract,
      TOOL_NAMES.implementationContext,
    ]);
    expect(createEvidenceTools(createClient())).toHaveLength(
      evidenceToolNames.length,
    );
  });

  it('hands an outside agent the delivery boundaries and the contract', async () => {
    const topology = toolOf(TOOL_NAMES.apiTopology);
    const contract = toolOf(TOOL_NAMES.previewOpenApiContract);

    const topologyResult = await topology.tool.run({});
    const contractResult = await contract.tool.run({});

    expect(topology.client.getApiTopology).toHaveBeenCalledTimes(1);
    expect(topology.tool.annotations.readOnlyHint).toBe(true);
    expect(topologyResult.value).toMatchObject({
      modelId: 'product-procurement',
      contexts: [
        {
          routePrefixes: ['/product-procurements'],
          routes: ['route.sign.25cc1ca8-aa76-5b05-9b4f-cc85b10747f4'],
        },
      ],
    });
    expect(contract.client.previewOpenApiContract).toHaveBeenCalledTimes(1);
    expect(contractResult.value).toMatchObject({ pathCount: 0 });
  });

  it('exposes the selected sign operation and its task scope to each audience', async () => {
    const root = mkdtempSync(join(tmpdir(), 'mcp-implementation-context-'));
    onTestFinished(() => rmSync(root, { recursive: true, force: true }));
    const document = createProcurementModel();
    document.stories = [createPaymentStory()];
    const client = createClient({
      async readModelDiagnostics(request) {
        if (request.method !== 'get_implementation_context')
          throw Error(request.method);
        const { target, audience } = request;
        return {
          value: await queryWorkspaceImplementation(root, document, {
            target,
            audience,
          }),
        };
      },
    });
    const tool = createEvidenceTools(client).find(
      ({ name }) => name === TOOL_NAMES.implementationContext,
    )!;
    const target = { flowId: 'payment', occurrenceId: 'payment#sign' };
    const result = (await tool.run({ target, audience: 'full' })).value;
    expect(result).toMatchObject({
      audience: 'full',
      selection: target,
      card: {
        data: {
          cases: expect.arrayContaining([expect.objectContaining(target)]),
        },
      },
      interactions: [expect.objectContaining({ occurrences: [target] })],
    });
    for (const [audience, responsibility] of [
      ['frontend', 'client'],
      ['backend', 'service'],
      ['testing', 'verification'],
    ] as const) {
      const view = (await tool.run({ target, audience })).value;
      expect(view).toMatchObject({
        audience,
        status: 'available',
        selection: target,
        full: { target, audience: 'full' },
        tasks: expect.arrayContaining([
          expect.objectContaining({ responsibility, occurrences: [target] }),
        ]),
        interactions: [expect.objectContaining({ occurrences: [target] })],
        gaps: expect.any(Array),
      });
      if (audience === 'frontend') {
        expect(view).toMatchObject({
          data: {
            operations: [{ method: 'POST', operationId: expect.any(String) }],
          },
          tasks: expect.arrayContaining([
            expect.objectContaining({
              obligationRefs: [],
              completionCriteria: expect.arrayContaining([expect.any(String)]),
            }),
          ]),
        });
      } else {
        expect(view).toMatchObject({
          data: {
            obligations: expect.arrayContaining([
              expect.objectContaining(target),
            ]),
          },
        });
      }
    }
  });

  it('forwards the role and optional route to the read-only network tool', async () => {
    const { tool, client } = toolOf(TOOL_NAMES.apiNetworkNextHops);
    const roleRef = 'bec92c11-2455-5e8f-a8c0-07e6e3759259';
    await expect(tool.run({ roleRef })).resolves.toMatchObject({
      value: { entrypoints: [] },
    });
    await tool.run({ roleRef, routeId: null });
    const routeId = 'route.read.example';
    await tool.run({ roleRef, routeId });
    expect(vi.mocked(client.getApiNetworkNextHops).mock.calls).toEqual([
      [{ roleRef }],
      [{ roleRef }],
      [{ roleRef, routeId }],
    ]);
    await expect(tool.run({ routeId })).rejects.toThrow();
    expect(tool.annotations.readOnlyHint).toBe(true);
  });

  it('keeps a registered read tool for every operator resource domain', () => {
    const tools = new Map(
      createEvidenceTools(createClient()).map((tool) => [tool.name, tool]),
    );
    expect(Object.keys(operatorDomain).sort()).toEqual(
      MCP_MODEL_OPERATOR_NAMES.toSorted(),
    );
    for (const [operator, domain] of Object.entries(operatorDomain)) {
      const reader = readToolByDomain[domain];
      expect(
        tools.get(reader)?.annotations.readOnlyHint,
        `${operator} needs ${reader}`,
      ).toBe(true);
    }
  });

  it('enforces read and write verb polarity and advertises only writers as destructive', () => {
    const tools = createEvidenceTools(createClient());
    const writers = tools.filter(
      (tool) => tool.annotations.readOnlyHint === false,
    );

    expect(writers.map((tool) => tool.name)).toEqual(MCP_MODEL_OPERATOR_NAMES);
    const readPrefix =
      /^(list|get|search|inspect|scan|run|evaluate|preview|preflight|parse|annotate|match)_/;
    for (const { name, annotations } of tools) {
      expect(annotations.readOnlyHint, name).toBe(readPrefix.test(name));
      expect(annotations.destructiveHint, name).toBe(!readPrefix.test(name));
    }
  });

  it('keeps the host port limited to authoritative state, diagnostics and commits', async () => {
    expectTypeOf<keyof EvidenceMcpAppClient>().toEqualTypeOf<
      | 'getAppState'
      | 'getDomainModel'
      | 'getModelHistory'
      | 'getModelOperation'
      | 'getScreenshot'
      | 'commitOperator'
      | 'readModelDiagnostics'
      | 'runStageGate'
      | 'getApiTopology'
      | 'getApiNetworkNextHops'
      | 'previewOpenApiContract'
    >();
    const client = createClient();
    const tools = createEvidenceTools(client);
    for (const name of [
      TOOL_NAMES.searchModelEntities,
      TOOL_NAMES.inspectStory,
    ]) {
      await tools.find((tool) => tool.name === name)!.run({});
    }
    await expect(
      tools
        .find(({ name }) => name === TOOL_NAMES.evaluateRuleOrScenario)!
        .run({ mode: 'rule', ruleId: 'rule.missing' }),
    ).rejects.toThrow('rule.missing');
    expect(client.getDomainModel).toHaveBeenCalledTimes(3);
    for (const [name, method] of Object.entries(client))
      if (name !== 'getDomainModel')
        expect(method, name).not.toHaveBeenCalled();
  });

  it('advertises first-turn drafts, review batches and read-only intent to external clients', () => {
    expect(SERVER_INSTRUCTIONS).toContain(
      "The user's intent controls whether a turn writes",
    );
    expect(SERVER_INSTRUCTIONS).toContain(
      'hypothetical scenarios and dispute rehearsal are read-only',
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /get_modeling_bootstrap_context[^\n]+grow_contract[^\n]+grow_fulfillment[^\n]+trace_evidence[^\n]+upsert_stories/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /grow_fulfillment\.rules[^\n]+do not call mutate_rules separately/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /model\.entities and model\.rules[^\n]+reuse their business keys or UUIDs/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /material and model disagree[^\n]+preserve the existing model/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /result[^\n]+before request[^\n]+omit request\.responsibleRoleRef[^\n]+breachOutcomes/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /grow_fulfillment\.evidences[^\n]+trace_evidence once[^\n]+supportingEvidences\[\]\.anchorRef/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /Thing as subjectMatter[^\n]+first story's fixtures[^\n]+fixture ID[^\n]+basedOn/,
    );
    expect(SERVER_INSTRUCTIONS).toContain(
      'For storyReviewFocus, review all supplied comments together',
    );
    expect(SERVER_INSTRUCTIONS).toContain('make at most one batch of fixes');
    expect(SERVER_INSTRUCTIONS).toMatch(
      /first draft may summarize the mainline[^\n]+For revisions, state what changed and its business impact[^\n]+effectiveness conditions and gates[^\n]+actual amount paid/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /offline replay only for a story listed in rehearsals[^.]+current revision/,
    );
    expect(SERVER_INSTRUCTIONS).not.toContain('story-suggestions');
  });

  it('answers local selection questions without reading the full model', () => {
    expect(SERVER_INSTRUCTIONS).toMatch(
      /Read get_focus_context[^\n]+read-only question about one node, answer directly[^\n]+Do not call get_domain_model in that case/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /cross-contract or global context, start with search_model_entities; use get_domain_model only when targeted reads cannot answer it/,
    );
  });

  it('preserves acceptance frontier blockers when applying story comments', () => {
    expect(SERVER_INSTRUCTIONS).toContain(
      'steps.upsert merges values by top-level field',
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /removeValues for explicitly requested field deletions. Use replaceValues alone/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /storyReviewFocus[^\n]+use upsert_stories steps\.upsert with only the commented step IDs[^\n]+Do not call mutate_rules or upsert_entities to clear warnings/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /sensorBlockers report STORY_ACCEPTANCE_FRONTIER, leave it in place[^\n]+rule conflicts with the sample[^\n]+reconfirmed before delivery/,
    );
  });

  it('returns the exact original story title and variation operator in focus', async () => {
    const document = createProcurementModel();
    const story = { ...createPaymentStory(), title: '直接下单' };
    const comparison = { ...story, id: 'channel-order', title: '经报价下单' };
    document.stories = [story, comparison];
    const { client, tool } = toolOf(TOOL_NAMES.focusContext);
    const state = await client.getAppState();
    vi.mocked(client.getDomainModel).mockResolvedValue({
      ...(await client.getDomainModel({ includeRules: true })),
      document,
    });
    for (const comparisonFlowId of [undefined, comparison.id]) {
      vi.mocked(client.getAppState).mockResolvedValue({
        ...state,
        reviewRequest: {
          kind: 'variation',
          storyId: story.id,
          variationKind: 'pre_contract',
          comparisonFlowId,
        },
      });
      const focus = await tool.run({});
      expect(focus.value).toMatchObject({
        story: { id: story.id },
        sourceStoryTitle: '直接下单',
        recommendedOperator: comparisonFlowId
          ? 'upsert_stories'
          : 'spawn_variation_story',
        comparison: comparisonFlowId ? expect.any(Object) : undefined,
      });
      expect(focus.value).not.toHaveProperty('rehearsals');
    }
  });

  it('grounds business replies in the focus, review receipt, and agreed terms', () => {
    expect(SERVER_INSTRUCTIONS).toMatch(
      /recommendedOperator[^.]+spawn_variation_story[^.]+upsert_stories/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /pendingReview[^.]+high-impact choices[^.]+\. State the working choice, viable alternatives and their consequences, and ask the user to decide the specific point/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /daily deductions[^.]+\. Mark only unspecified details as undecided/,
    );
    expect(SERVER_INSTRUCTIONS).toContain(
      'agreed trigger event, the calculation basis used and open implementation choices',
    );
    expect(SERVER_INSTRUCTIONS).toContain(
      'receiving system can remain undecided even when the receipt event and deadline are fixed',
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /read-only extraction[^\n]+delegation[^\n]+issuer[^\n]+funds received[^\n]+approval controls release/,
    );
  });

  it('aggregates field and story comments with their receipts and neighbors', async () => {
    const document = createProcurementModel();
    const story = createPaymentStory();
    document.stories = [story];
    const comments = story.steps.slice(0, 2).map((step) => ({
      storyId: story.id,
      stepId: step.id,
      stepSequence: step.sequence,
      workObjectRef: step.workObjectRef,
      comment: '调整演练金额',
    }));
    const storyReviewFocus = { flowId: story.id, comments };
    const { client, tool } = toolOf(TOOL_NAMES.focusContext);
    vi.mocked(client.getAppState).mockResolvedValue({
      ...(await client.getAppState()),
      storyReviewFocus,
    });
    vi.mocked(client.getDomainModel).mockResolvedValue({
      ...(await client.getDomainModel({ includeRules: true })),
      document,
    });
    const { value } = await tool.run({});
    expect(
      (await tool.run({ target: { kind: 'story_review', storyReviewFocus } }))
        .value,
    ).toEqual(value);
    expect(value).toMatchObject({
      storyReviewFocus: {
        comments: [
          {
            ...comments[0],
            entity: { id: comments[0].workObjectRef },
            downstream: expect.any(Array),
          },
          {
            ...comments[1],
            entity: { id: comments[1].workObjectRef },
            upstream: expect.any(Array),
            narration: expect.any(Object),
          },
        ],
      },
    });
  });

  it('treats signing as the root contract event unless effectiveness is conditional', () => {
    expect(SERVER_INSTRUCTIONS).toMatch(
      /takes effect at its own signed_at by default[^\n]+starting evidence; do not split signing into a request and a confirmation[^\n]+makes effectiveness conditional[^\n]+do not ask which party initiates signing or what record proves the agreement took effect/,
    );
  });

  it('prioritizes main fulfillment before remedies and record details', () => {
    expect(SERVER_INSTRUCTIONS).toMatch(
      /Close the main fulfillment pairs and clarify who can require what from whom first\. Address breach remedies and cross-contract collaboration next\. Only then ask[^\n]+timestamps, field sources or CEL/,
    );
    expect(SERVER_INSTRUCTIONS).toContain(
      'ask what record proves completion only if the evidence is missing and matters to a downstream dependency or a dispute',
    );
  });

  it('does not create or pursue further obligations at a terminal outcome', () => {
    expect(SERVER_INSTRUCTIONS).toMatch(
      /automatic expiry or automatic termination without additional liability as terminal[^\n]+without creating a new fulfillment request/,
    );
    expect(SERVER_INSTRUCTIONS).toContain(
      'Stop following the breach chain at legal remedies or litigation, or once the business confirms there is no further compensation.',
    );
  });

  it('describes explicit gates, confirmation chains and breach outcomes to external clients', () => {
    expect(SERVER_INSTRUCTIONS).toMatch(
      /breachOutcomes[^\n]+remedy_pair[^\n]+remedyConfirmation before drafting remedyRequest[^\n]+terminal with a breachRule/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /confirmation or receipt must be verified[^\n]+before_emit precondition in grow_fulfillment\.rules[^\n]+tracesTo link or story order alone does not enforce/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /fulfillment_confirmation[^\n]+grow_fulfillment\.evidences[^\n]+tracesTo[^\n]+sourceCardinality[^\n]+completionRule via fulfillmentPairs[^\n]+two roles bound to the root contract for responsibleRoleRef/,
    );
  });

  it('prompts for both stipulated breaches and one confirmation for a single delivery', () => {
    expect(SERVER_INSTRUCTIONS).toMatch(
      /breaches by both parties[^.]+that party's obligation[^.]+breachOutcomes and breachRule/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /single delivery[^.]+one core fulfillment_confirmation[^.]+one-to-one exclusive pair/,
    );
    expect(SERVER_INSTRUCTIONS).toContain(
      'confirmation chain only when the evidence distinguishes acceptance stages',
    );
  });

  it('keeps evidence and variation claims specific', () => {
    expect(SERVER_INSTRUCTIONS).toMatch(
      /name the claimant[^.]+actual rehearsal receipt and field values[^.]+rate or deduction rule/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /original mainline[^.]+sourceStoryTitle[^.]+preservation or impact/,
    );
    expect(SERVER_INSTRUCTIONS).toContain(
      'A variation ending at a proposal shows no signing in that example',
    );
    expect(SERVER_INSTRUCTIONS).toContain(
      'Each branch and the original story require their own entry',
    );
  });

  it('distinguishes the fixture reference from a declared input attribute', () => {
    expect(SERVER_INSTRUCTIONS).toMatch(
      /reference its fixture ID in the consuming step's basedOn\. Supply fixture values\.id only when the domain object declares id as an input/,
    );
  });

  it('describes service subjects, locked catalog prices and overdue rule skeletons', () => {
    expect(SERVER_INSTRUCTIONS).toMatch(
      /service package, slot, or membership benefit[^\n]+Thing in grow_contract\.contracts\[\]\.subjectMatter/,
    );
    expect(SERVER_INSTRUCTIONS).toMatch(
      /omits a rate or grace period[^\n]+on_deadline breachRule[^\n]+assumptions for review[^\n]+reference field source or a derivation[^\n]+catalog Thing's unit price/,
    );
  });

  it('keeps the bilingual tool catalog and tool references aligned with the live registry', () => {
    const names = new Set(
      createEvidenceTools(createClient()).map(({ name }) => name),
    );
    const root = new URL('../../../../', import.meta.url);
    const read = (path: string) => readFileSync(new URL(path, root), 'utf8');
    const toolLikeToken = /\b[a-z][a-z0-9]*(?:_[a-z][a-z0-9]*)+\b/g;
    // Non-tool tokens used by the model vocabulary and client configuration.
    const nonTools = new Set([
      'before_write',
      'on_write',
      'before_emit',
      'breach_branch',
      'claude_desktop_config',
      'clarify_model_spec',
      'expired_at',
      'fulfillment_confirmation',
      'fulfillment_request',
      'gap_slot',
      'on_deadline',
      'on_emit',
      'other_evidence',
      'plays_role',
      'pre_contract',
      'proof_role', // A fulfillment result kind, not an MCP tool.
      'promote_to_confirmation', // An upsert_entities transform kind.
      'propose_rehearsal_example',
      'remedy_pair',
      'signed_at',
      'story_review',
      'third_party',
      'top_level',
    ]);
    const assertLinks = (text: string, source: string) => {
      expect(
        [...new Set(text.match(toolLikeToken) ?? [])].filter(
          (token) => !names.has(token) && !nonTools.has(token),
        ),
        source,
      ).toEqual([]);
    };
    assertLinks(SERVER_INSTRUCTIONS, 'SERVER_INSTRUCTIONS');
    const promptsDir = 'libs/evidence-agent/src/prompts/';
    for (const path of readdirSync(new URL(promptsDir, root)))
      if (path.endsWith('.ts') && !path.endsWith('.spec.ts'))
        assertLinks(read(promptsDir + path), path);
    for (const locale of ['', 'en/']) {
      const catalogPath = `apps/docs/${locale}reference/mcp-tools.md`;
      const markdown = read(catalogPath);
      const catalogRows = markdown
        .split('\n')
        .filter((line) => line.startsWith('|'))
        .join('\n');
      const documented = [
        ...catalogRows.matchAll(/`([a-z][a-z0-9]*(?:_[a-z][a-z0-9]*)+)`/g),
      ].map(([, name]) => name);
      expect(documented.sort(), catalogPath).toEqual([...names].sort());
      assertLinks(markdown, catalogPath);
      const guidePath = `apps/docs/${locale}how-to/ai-and-mcp.md`;
      assertLinks(read(guidePath), guidePath);
    }
  });

  it('reads the model before trying to pair a missing proof', async () => {
    const { client, tool } = toolOf('upsert_entities');
    vi.mocked(client.commitOperator).mockImplementationOnce(async (request) => {
      const { document } = await client.getDomainModel({
        includeRules: true,
      });
      try {
        prepareCommittedTransaction(document, request, 'mcp');
        throw new Error('expected refusal');
      } catch (error) {
        return {
          success: false,
          error: String(error),
          revision: 7,
          undoable: false,
          diagnostics: [],
        };
      }
    });
    const result = await tool.run({
      entities: [
        {
          ref: '326376e9-a4e1-581a-a905-cb31080d3f47',
          transform: {
            kind: 'split_to_pair',
            request: {
              mode: 'create',
              key: 'request.refund',
              name: 'Refund Request',
              label: '退款申请',
              deadlineMeaning: '按合同期限退款',
            },
          },
        },
      ],
    });
    expect(client.getDomainModel).toHaveBeenCalledWith({ includeRules: true });
    expect(result.isError).toBe(true);
    expect(result.text).toContain('326376e9-a4e1-581a-a905-cb31080d3f47');
    expect(client.commitOperator).toHaveBeenCalledOnce();
  });

  it('forwards the domain model filter', async () => {
    const { client, tool } = toolOf(TOOL_NAMES.domainModel);

    await tool.run({
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      includeRules: false,
      includeStories: false,
    });

    expect(client.getDomainModel).toHaveBeenCalledWith({
      contextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      includeRules: false,
      includeStories: false,
    });
    vi.mocked(client.getDomainModel).mockClear();
    expect(await tool.run({ contextRef: null })).toEqual(await tool.run({}));
    expect(vi.mocked(client.getDomainModel).mock.calls).toEqual([[{}], [{}]]);
  });

  it('passes read-only diagnostic options through without requiring a rationale', async () => {
    const diff = toolOf(TOOL_NAMES.getApiDiff);
    await diff.tool.run({ refreshSensors: true });
    expect(diff.client.readModelDiagnostics).toHaveBeenCalledWith({
      method: 'get_api_diff',
      refreshSensors: true,
    });
    await expect(
      diff.tool.run({ rationale: 'old contract' }),
    ).rejects.toThrow();
  });

  it.each([undefined, false, true])(
    'preserves sensor details (%s) independently of the scope form',
    async (includeKeyDataDetails) => {
      const { client, tool } = toolOf(TOOL_NAMES.runSensors);
      const scope = 'c4ba2d7b-cf05-58b9-95e4-d24365c36c34';
      const detail =
        includeKeyDataDetails === undefined ? {} : { includeKeyDataDetails };
      await tool.run(detail);
      await tool.run({ ...detail, scope: null });
      await tool.run({ ...detail, scope });
      const query = { method: 'run_sensors', ...detail };
      expect(client.readModelDiagnostics).toHaveBeenCalledTimes(3);
      expect(client.readModelDiagnostics).toHaveBeenNthCalledWith(1, query);
      expect(client.readModelDiagnostics).toHaveBeenNthCalledWith(2, query);
      expect(client.readModelDiagnostics).toHaveBeenNthCalledWith(3, {
        ...query,
        scope,
      });
    },
  );

  it('returns the screenshot as text metadata plus a PNG image', async () => {
    const { client, tool } = toolOf(TOOL_NAMES.screenshot);
    const result = await tool.run({});
    expect(await tool.run({ targetNodeId: null })).toEqual(result);
    expect(vi.mocked(client.getScreenshot).mock.calls).toEqual([[{}], [{}]]);

    expect(result.image).toEqual({ data: 'ZmFrZQ==', mimeType: 'image/png' });
    expect(JSON.parse(result.text)).toMatchObject({
      width: 320,
      height: 120,
    });
  });

  it('reports a rejected operator as an error result', async () => {
    const client = createClient({
      commitOperator: vi.fn(
        async (): Promise<McpPatchResult> => ({
          success: false,
          revision: 7,
          undoable: false,
          diagnostics: [
            {
              severity: 'block' as const,
              code: 'attribute.duplicate',
              message: 'duplicate',
            },
          ],
          error: '静态检查拒绝',
        }),
      ),
    });
    const tool = createEvidenceTools(client).find(
      (candidate) => candidate.name === TOOL_NAMES.update_model_manifest,
    )!;
    const result = await tool.run({
      name: 'updated',
    });

    expect(result.isError).toBe(true);
    expect(result.text).toContain('静态检查拒绝');
    expect(client.readModelDiagnostics).not.toHaveBeenCalled();
  });

  it('does not read sensor blockers when a commit throws', async () => {
    const { client, tool } = toolOf(TOOL_NAMES.update_model_manifest);
    vi.mocked(client.commitOperator).mockRejectedValueOnce(
      new Error('commit unavailable'),
    );

    const result = await tool.run({ name: 'updated' });

    expect(result.isError).toBe(true);
    expect(result.text).toContain('commit unavailable');
    expect(client.readModelDiagnostics).not.toHaveBeenCalled();
  });

  it('passes the stage gate target through', async () => {
    const { client, tool } = toolOf(TOOL_NAMES.stageGate);

    await tool.run({ target: 'api' });

    expect(client.runStageGate).toHaveBeenCalledWith({
      target: 'api',
    });
  });

  it.each([
    {
      operator: 'upsert_entities',
      input: { entities: [{ ref: 'evidence.payment', label: '付款凭证' }] },
    },
    {
      operator: 'mutate_rules',
      input: {
        upsert: [
          { ruleId: 'rule.payment-completed', patch: { expression: 'true' } },
        ],
      },
    },
    {
      operator: 'delete_entities',
      input: { entityRefs: ['evidence.payment'], cascade: true },
    },
  ])(
    'returns fresh sensor blockers after $operator commits',
    async ({ operator, input }) => {
      const { client, tool } = toolOf(operator);
      const blockers = Array.from({ length: 13 }, (_, i) => ({
        code: `BLOCK_${i}`,
        message: `Blocker ${i}`,
      }));
      const diagnostics = vi.mocked(client.readModelDiagnostics);
      diagnostics.mockResolvedValueOnce({
        value: {
          documentRevision: 8,
          issues: [
            { severity: 'warn', code: 'WARN', message: '提示' },
            ...blockers.map((issue) => ({ severity: 'block', ...issue })),
          ],
        },
      });

      const result = await tool.run(input);

      expect(client.readModelDiagnostics).toHaveBeenCalledExactlyOnceWith({
        method: 'run_sensors',
      });
      expect(client.commitOperator).toHaveBeenCalledBefore(diagnostics);
      expect(result.isError).toBeUndefined();
      expect(JSON.parse(result.text).sensorBlockers).toEqual({
        blockCount: 13,
        issues: blockers.slice(0, 12),
      });
    },
  );

  it('preserves the successful commit when sensor blockers are unavailable', async () => {
    const { client, tool } = toolOf(TOOL_NAMES.update_model_manifest);
    vi.mocked(client.readModelDiagnostics).mockRejectedValueOnce(
      new Error('sensors unavailable'),
    );

    const result = await tool.run({ name: 'updated' });

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.text)).toMatchObject({
      success: true,
      revision: 8,
      check: { reasonCode: 'check-error', retryable: true },
      sensorBlockers: { unavailable: true },
    });
  });

  it('returns fresh sensor blockers after an evidence tracing transaction', async () => {
    const { client, tool } = toolOf('trace_evidence');
    vi.mocked(client.commitOperator).mockResolvedValueOnce({
      success: true,
      appliedCommands: ['trace_evidence'],
      createdIds: ['01000006-0000-4000-8000-000000000000'],
      createdEntities: [
        { id: '01000006-0000-4000-8000-000000000000', key: 'evidence.refund' },
      ],
      revision: 8,
      undoable: true,
      diagnostics: [],
    });
    vi.mocked(client.readModelDiagnostics).mockResolvedValueOnce({
      value: {
        documentRevision: 8,
        issues: [
          { severity: 'block', code: 'MISSING_SOURCE', message: '缺少来源' },
          { severity: 'warn', code: 'WARN', message: '提示' },
        ],
      },
    });
    const input = {
      anchorEvidenceRef: 'evidence.payment',
      supportingEvidences: [
        {
          key: 'evidence.refund',
          kind: 'other_evidence' as const,
          name: 'Refund Confirmation',
          label: '退款确认',
          responsibleRoleRef: 'role.seller',
        },
      ],
    };
    const result = await tool.run(input);
    expect(client.commitOperator).toHaveBeenCalledWith(
      expect.objectContaining({
        operator: 'trace_evidence',
        rationale: MODEL_OPERATORS.trace_evidence.label,
        baseline: expect.any(Object),
        command: {
          operator: 'trace_evidence',
          input: MODEL_OPERATORS.trace_evidence.inputSchema.parse(input),
        },
      }),
    );
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.text)).toMatchObject({
      sensorBlockers: {
        blockCount: 1,
        issues: [{ code: 'MISSING_SOURCE', message: '缺少来源' }],
      },
      createdIds: ['01000006-0000-4000-8000-000000000000'],
      createdEntities: [
        { id: '01000006-0000-4000-8000-000000000000', key: 'evidence.refund' },
      ],
    });
  });

  it('reports an operator refusal without touching the model', async () => {
    const client = createClient({
      getDomainModel: vi.fn(async () => ({
        document: procurementDocument(),
        summary: { contracts: 1, fulfillments: 0, entities: 4, rules: 0 },
      })),
    });
    const tool = createEvidenceTools(client).find(
      (candidate) => candidate.name === 'grow_fulfillment',
    )!;
    vi.mocked(client.commitOperator).mockImplementationOnce(async (request) => {
      const { document } = await client.getDomainModel({
        includeRules: true,
      });
      try {
        prepareCommittedTransaction(document, request, 'mcp');
        throw new Error('expected refusal');
      } catch (error) {
        return {
          success: false,
          error: String(error),
          revision: 7,
          undoable: false,
          diagnostics: [],
        };
      }
    });
    const result = await tool.run({
      contractContextRef: 'e0d0675e-06b3-5915-af89-0107287723fe',
      breachOutcomes: [
        {
          requestRef: '7f5fc217-c7e6-5190-a8f2-e1c297f3da5a',
          condition: '根本不存在',
          outcome: {
            kind: 'remedy_pair',
            remedyConfirmation: { label: '违约金到账确认' },
            remedyRequest: {
              key: 'request.penalty',
              label: '违约金申请',
              deadlineMeaning: '按合同期限赔付',
            },
          },
        },
      ],
    });

    expect(result.isError).toBe(true);
    expect(result.text).toContain('7f5fc217-c7e6-5190-a8f2-e1c297f3da5a');
    expect(client.commitOperator).toHaveBeenCalledOnce();
  });
});
