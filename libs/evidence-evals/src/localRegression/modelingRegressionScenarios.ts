import { FlowRenameCommitSchema } from '@evidence/model-session/contracts';
import { TOOL_NAMES } from '@evidence/mcp';
import { createFinanceReplayFixture } from '@evidence/model-core/testing';
import {
  DomainJourneyASTSchema,
  equalJsonData,
  type DomainModelDocument,
  type DomainStoryAST,
} from '@evidence/schema';
import { z } from 'zod';
import type {
  ModelingScenario,
  Replay,
  ReplayCallOptions,
  ReplayFinding,
} from './modelingRegression.js';

const salesTotal = 100;
const partialAmount = 40;
const repayAmount = 20;
const loanAmount = 50;

function authorableFinanceFixture(mode: 'installments' | 'shared') {
  const fixture = createFinanceReplayFixture(mode);
  const { model } = fixture;
  const seller = model.entities.find(({ key }) => key === 'party.seller-sales');
  const request = fixture.payment.steps[1];
  if (!seller || !request) throw new Error('Missing sales party or request');
  model.relationships.push({
    type: 'relationship',
    id: 'relation.seller-plays-seller',
    kind: 'plays_role',
    sourceRef: seller.id,
    targetRef: request.actorRef,
    label: '扮演卖方',
  });
  const slot = model.entities.find(
    ({ key }) => key === 'role.finance-handoff',
  )!;
  if (mode === 'installments') {
    model.entities = model.entities.filter(({ id }) => id !== slot.id);
    model.relationships = model.relationships.filter(
      ({ targetRef }) => targetRef !== slot.id,
    );
  } else {
    // A forwarded receipt plays an evidence role across context boundaries.
    const contextRef = 'e46db8a0-bbfc-402a-a68d-790d92d83153';
    model.entities.push({
      type: 'entity',
      category: 'context',
      kind: 'pre_contract',
      id: contextRef,
      key: 'context.handoff-review',
      name: 'Handoff review',
      label: 'Handoff review',
    });
    model.manifest.entryContextRefs.push(contextRef);
    if (slot.category !== 'role')
      throw new Error('Missing finance handoff role');
    slot.contextRef = contextRef;
    model.stories.find(({ id }) => id === 'caller')!.primaryContextRef =
      contextRef;
  }
  return fixture;
}

function saleFixture() {
  const fixture = authorableFinanceFixture('installments');
  const { model, payment } = fixture;
  model.rules.find(({ id }) => id === 'rule.contract-total')!.expression =
    'contract.quantity * 10';
  payment.steps[0]!.values.quantity = 10;
  payment.steps[1]!.values.requested_minor_units = salesTotal;
  payment.steps[2]!.values.paid_minor_units = salesTotal;
  const recovery = model.stories.pop()!;
  recovery.steps[1]!.values.paid_minor_units = salesTotal - partialAmount;
  return { ...fixture, recovery };
}

const stepResult = z.object({
  ref: z.string(),
  status: z.number(),
  values: z.record(z.string(), z.unknown()),
  rules: z.array(z.object({ ruleRef: z.string(), value: z.unknown() })),
  gaps: z.array(z.unknown()),
  evidence: z
    .object({
      instanceId: z.string().optional(),
      parentInstanceIds: z.array(z.string()).optional(),
      dependencies: z.array(z.object({ toStepRef: z.string() })).optional(),
    })
    .optional(),
});
const execution = z.object({ steps: z.array(stepResult) });
const saved = z.object({ saveStatus: z.literal('saved') });
const operationStatus = z.object({
  operations: z.array(
    z.object({
      operationId: z.string(),
      status: z.string(),
      revision: z.number().optional(),
    }),
  ),
});
const journeyInspection = z.object({ journey: DomainJourneyASTSchema });

const finding = (check: string, passed: boolean): ReplayFinding => ({
  check,
  passed,
});

async function evaluate(replay: Replay, storyId: string) {
  const output = await replay.call(TOOL_NAMES.evaluateRuleOrScenario, {
    mode: 'scenario',
    storyId,
  });
  return execution.safeParse(output).data?.steps ?? [];
}

async function replaySaleReceipt(replay: Replay, journeyId: string) {
  const steps = await evaluate(replay, journeyId);
  return finding(
    'saved-journey-replays-existing-evidence',
    steps[1]?.evidence?.instanceId === 'payment-one' &&
      steps[2]?.status === 201 &&
      steps[2].evidence?.parentInstanceIds?.includes('payment-one') === true &&
      steps[2].values.paid_minor_units === salesTotal,
  );
}

function journey(
  id: string,
  story: DomainStoryAST,
): DomainModelDocument['journeys'][number] {
  return {
    type: 'journey',
    id,
    title: story.title,
    rootStoryId: story.id,
    prerequisiteBindings: [],
    roleBindings: [],
  };
}

const appendStories = (
  before: DomainModelDocument,
  ...stories: DomainStoryAST[]
) => ({
  ...before,
  stories: [...before.stories, ...stories],
});
const writeStories = (replay: Replay, ...stories: DomainStoryAST[]) =>
  replay.call(TOOL_NAMES.upsert_stories, {
    stories: stories.map((story) => ({ kind: 'fulfillment', story })),
  });

function salesDrafting(): ModelingScenario {
  const { model, payment, financeRef, financeRule } = saleFixture();
  const story = {
    ...payment,
    id: 'sales-draft',
    title: 'Synthetic sales draft',
    steps: payment.steps.slice(0, 3),
  };
  const sales = journey('sales-workflow', story);
  model.stories = [];
  model.entities = model.entities.filter(({ id }) => id !== financeRef);
  model.relationships = model.relationships.filter(
    ({ sourceRef }) => sourceRef !== financeRef,
  );
  model.rules = model.rules.filter(({ id }) => id !== financeRule);
  return {
    id: 'sales-drafting',
    document: model,
    expectedDiff: [
      { change: 'add-sales-story', path: '/stories/0' },
      { change: 'add-sales-journey', path: '/journeys/0' },
    ],
    expectedDocument: (before) => ({
      ...appendStories(before, story),
      journeys: [sales],
    }),
    expectedCommits: 1,
    samples: [
      {
        id: 'baseline',
        outcome: 'saved',
        matchesExpectedDiff: true,
        expectedCalls: { toolCalls: 2 },
        async run(replay) {
          await replay.call(TOOL_NAMES.upsert_stories, {
            stories: [{ kind: 'fulfillment', story }],
            journeys: [sales],
          });
          const steps = await evaluate(replay, sales.id);
          return {
            findings: [
              finding(
                'draft-steps-replay-in-order',
                equalJsonData(
                  steps.map(({ ref }) => ref),
                  [
                    'sales-draft#sign',
                    'sales-draft#request',
                    'sales-draft#confirm',
                  ],
                ),
              ),
              finding(
                'draft-amounts-reconcile',
                steps[0]?.values.total_minor_units === salesTotal &&
                  steps[1]?.values.requested_minor_units === salesTotal &&
                  steps[2]?.status === 201 &&
                  steps[2].values.paid_minor_units === salesTotal,
              ),
            ],
          };
        },
      },
    ],
  };
}

const description = 'Synthetic fixture description /fixture/private/source.yml';
const target = 'target-journey';
const other = 'other-journey';

function journeyFixture() {
  const { model, payment } = saleFixture();
  model.journeys = [journey(target, payment), journey(other, payment)];
  return { model, payment };
}

function describedJourney(before: DomainModelDocument) {
  return {
    ...before,
    journeys: before.journeys.map((item) =>
      item.id === target ? { ...item, description } : item,
    ),
  };
}

function changeDescription(
  replay: Replay,
  id: string,
  options?: ReplayCallOptions,
) {
  return replay.call(
    TOOL_NAMES.upsert_stories,
    {
      descriptions: [{ type: 'journey', id, description }],
    },
    options,
  );
}

async function inspectJourney(replay: Replay, id: string) {
  const raw = await replay.call(TOOL_NAMES.inspectStory, {
    storyId: id,
    type: 'journey',
    includeResolvedSteps: false,
  });
  return journeyInspection.safeParse(raw).data?.journey;
}

function scopedJourneyDescription(): ModelingScenario {
  const { model } = journeyFixture();
  return {
    id: 'scoped-journey-description-edit',
    document: model,
    expectedDiff: [
      {
        change: 'edit-only-target-journey-description',
        path: '/journeys/0/description',
      },
    ],
    expectedDocument: describedJourney,
    expectedCommits: 1,
    samples: [
      {
        id: 'baseline',
        outcome: 'saved',
        matchesExpectedDiff: true,
        expectedCalls: { toolCalls: 3 },
        async run(replay) {
          await changeDescription(replay, target);
          const inspected = await inspectJourney(replay, target);
          return {
            findings: [
              finding(
                'exact-target-read-back',
                inspected?.description === description,
              ),
              await replaySaleReceipt(replay, target),
            ],
          };
        },
      },
      {
        id: 'saved-wrong-target',
        outcome: 'wrong-target',
        matchesExpectedDiff: false,
        expectedCalls: { toolCalls: 3 },
        async run(replay) {
          const write = await changeDescription(replay, other);
          const targetRead = await inspectJourney(replay, target);
          const otherRead = await inspectJourney(replay, other);
          return {
            findings: [
              finding('tool-confirmed-save', saved.safeParse(write).success),
              finding(
                'saved-to-other-journey',
                otherRead?.description === description &&
                  targetRead !== undefined &&
                  targetRead.description === undefined,
              ),
            ],
          };
        },
      },
    ],
  };
}

function fullAndPartialPayment(): ModelingScenario {
  const { model, payment, recovery } = saleFixture();
  const partial: DomainStoryAST = {
    ...recovery,
    id: 'partial-payment',
    steps: recovery.steps.slice(0, 1),
  };
  return {
    id: 'full-partial-payment',
    document: model,
    expectedDiff: [
      { change: 'add-partial-branch-on-existing-request', path: '/stories/1' },
    ],
    expectedDocument: (before) => appendStories(before, partial),
    expectedCommits: 1,
    samples: [
      {
        id: 'baseline',
        outcome: 'saved',
        matchesExpectedDiff: true,
        expectedCalls: { toolCalls: 3 },
        async run(replay) {
          await writeStories(replay, partial);
          const full = await evaluate(replay, payment.id);
          const branch = await evaluate(replay, partial.id);
          const requestId = full[1]?.evidence?.instanceId;
          const paid = branch.at(-1);
          return {
            findings: [
              finding(
                'full-payment-completes-original-request',
                full[2]?.values.paid_minor_units === salesTotal &&
                  full[2].rules.some(
                    ({ ruleRef, value }) =>
                      ruleRef === 'rule.payment-completed' && value === true,
                  ),
              ),
              finding(
                'partial-uses-original-request',
                requestId === 'payment-one' &&
                  branch[1]?.evidence?.instanceId === requestId &&
                  paid?.evidence?.parentInstanceIds?.includes(requestId) ===
                    true,
              ),
              finding(
                'partial-leaves-balance-outstanding',
                branch.length === 3 &&
                  paid?.values.paid_minor_units === partialAmount &&
                  paid.rules.some(
                    ({ ruleRef, value }) =>
                      ruleRef === 'rule.payment-completed' && value === false,
                  ),
              ),
            ],
          };
        },
      },
    ],
  };
}

/** Use separate synthetic transfer instances for each cash movement. */
function financingStory(
  payment: DomainStoryAST,
  id: string,
  principal: number,
  transfers: readonly { id: string; asOf: string; amount: number }[],
): DomainStoryAST {
  const sign = payment.steps[0]!;
  const request = payment.steps[1]!;
  const confirm = payment.steps[2]!;
  return {
    ...payment,
    id,
    title: `Synthetic ${id}`,
    steps: [
      { ...sign, values: { id: `${id}-agreement`, quantity: principal / 10 } },
      ...transfers.flatMap((transfer, index) => {
        const requestId = `request-${transfer.id}`;
        return [
          {
            ...request,
            id: requestId,
            sequence: 2 * index + 2,
            asOf: transfer.asOf,
            basedOn: ['sign'],
            values: {
              ...request.values,
              id: `${id}-${requestId}`,
              requested_minor_units: transfer.amount,
            },
          },
          {
            ...confirm,
            id: transfer.id,
            sequence: 2 * index + 3,
            asOf: transfer.asOf,
            basedOn: [requestId],
            values: {
              id: `${id}-${transfer.id}`,
              paid_minor_units: transfer.amount,
            },
          },
        ];
      }),
    ],
  };
}

function temporaryFinancingRecovery(): ModelingScenario {
  const { model, payment, recovery } = saleFixture();
  model.relationships.find(
    ({ id }) => id === 'relation.request-references-contract',
  )!.sourceCardinality = { min: 0, max: 'many' };
  const loan = financingStory(payment, 'existing-loan', loanAmount, [
    { id: 'draw', asOf: '2026-01-01T00:20:00Z', amount: loanAmount },
  ]);
  model.stories.push(loan);
  const bridge = financingStory(payment, 'bridge', repayAmount, [
    { id: 'draw', asOf: '2026-01-01T00:33:00Z', amount: repayAmount },
    { id: 'materials', asOf: '2026-01-01T00:36:00Z', amount: 60 },
    { id: 'payroll', asOf: '2026-01-01T00:39:00Z', amount: 20 },
    { id: 'repay', asOf: '2026-01-01T00:50:00Z', amount: repayAmount },
  ]);
  return {
    id: 'temporary-financing-recovery',
    document: model,
    expectedDiff: [
      {
        change: 'add-recovery-branch-on-existing-sales-request',
        path: '/stories/2',
      },
      { change: 'add-bridge-financing-transfers', path: '/stories/3' },
    ],
    expectedDocument: (before) => appendStories(before, recovery, bridge),
    expectedCommits: 1,
    samples: [
      {
        id: 'baseline',
        outcome: 'saved',
        matchesExpectedDiff: true,
        expectedCalls: { toolCalls: 4 },
        async run(replay) {
          await writeStories(replay, recovery, bridge);
          const recoverySteps = await evaluate(replay, recovery.id);
          const bridgeSteps = await evaluate(replay, bridge.id);
          const existing = await evaluate(replay, loan.id);
          const amount = (steps: z.infer<typeof stepResult>[], ref: string) =>
            steps.find((step) => step.ref === ref && step.status === 201)
              ?.values.paid_minor_units;
          const partial = amount(recoverySteps, 'remainder#partial');
          const supplement = amount(recoverySteps, 'remainder#remainder');
          const draw = amount(bridgeSteps, 'bridge#draw');
          const materials = amount(bridgeSteps, 'bridge#materials');
          const payroll = amount(bridgeSteps, 'bridge#payroll');
          const repayment = amount(bridgeSteps, 'bridge#repay');
          const supplementStep = recoverySteps.find(
            ({ ref }) => ref === 'remainder#remainder',
          );
          const bridgeAgreement = bridgeSteps[0]?.evidence?.instanceId;
          const repaymentRequest = bridgeSteps.find(
            ({ ref }) => ref === 'bridge#request-repay',
          );
          return {
            findings: [
              finding(
                'recovery-closes-only-original-sales-request',
                partial === 40 &&
                  supplement === 60 &&
                  supplementStep?.evidence?.parentInstanceIds?.includes(
                    'payment-one',
                  ) === true &&
                  supplementStep.rules.some(
                    ({ ruleRef, value }) =>
                      ruleRef === 'rule.payment-completed' && value === true,
                  ) &&
                  recoverySteps.at(-1)?.values.recognized_minor_units ===
                    salesTotal,
              ),
              finding(
                'repayment-linked-to-bridge-agreement',
                bridgeAgreement === 'bridge-agreement' &&
                  existing[0]?.evidence?.instanceId ===
                    'existing-loan-agreement' &&
                  repaymentRequest?.evidence?.parentInstanceIds?.includes(
                    bridgeAgreement,
                  ) === true &&
                  amount(existing, 'existing-loan#draw') === loanAmount,
              ),
              finding(
                'cash-balances-and-bridge-principal',
                partial === 40 &&
                  supplement === 60 &&
                  draw === 20 &&
                  materials === 60 &&
                  payroll === 20 &&
                  repayment === 20 &&
                  20 + partial + draw - materials - payroll === 0 &&
                  supplement - repayment === 40,
              ),
            ],
          };
        },
      },
    ],
  };
}

function financeHandoff(): ModelingScenario {
  const { model, payment, financeRule, confirmationRef } =
    authorableFinanceFixture('shared');
  const sum = model.rules.find(({ id }) => id === financeRule)!;
  sum.expression = 'receipts.map(r, r.paid_minor_units).sum()';
  sum.bindings!.receipts = { ref: confirmationRef, cardinality: 'many' };
  const right = model.stories.find(({ id }) => id === 'right')!;
  const confirm = payment.steps[2]!;
  const path = 'caller/@accounting-call/';
  const original = `${path}payment#confirm`;
  const second = `${path}payment#second`;
  const posting = `${path}finance#handoff`;
  return {
    id: 'finance-handoff-dedupe',
    document: model,
    expectedDiff: [],
    expectedCommits: 0,
    readOnly: true,
    samples: [
      {
        id: 'baseline',
        outcome: 'verified-read',
        matchesExpectedDiff: true,
        expectedCalls: { toolCalls: 1 },
        async run(replay) {
          const steps = await evaluate(replay, 'accounting');
          const forwards = steps.filter(
            ({ ref }) =>
              ref === `${path}left#forward` || ref === `${path}right#forward`,
          );
          const handoff = steps.find(({ ref }) => ref === posting);
          return {
            findings: [
              finding(
                'two-forwards-reference-one-original',
                forwards.length === 2 &&
                  forwards.every(({ evidence }) =>
                    equalJsonData(
                      evidence?.dependencies?.map(({ toStepRef }) => toStepRef),
                      [original],
                    ),
                  ),
              ),
              finding(
                'one-recognized-posting',
                handoff?.status === 201 &&
                  handoff.values.recognized_minor_units === 40,
              ),
            ],
          };
        },
      },
      {
        id: 'duplicate-business-posting',
        outcome: 'duplicate',
        matchesExpectedDiff: false,
        expectedCalls: { toolCalls: 2 },
        async run(replay) {
          const write = await writeStories(
            replay,
            {
              ...payment,
              steps: [
                ...payment.steps,
                {
                  ...confirm,
                  id: 'second',
                  sequence: 4,
                  values: { ...confirm.values, id: 'receipt-two' },
                },
              ],
            },
            {
              ...right,
              prerequisites: [{ storyId: payment.id, stepId: 'second' }],
              steps: right.steps.map((step) => ({
                ...step,
                basedOn: ['payment#second'],
              })),
            },
          );
          const steps = await evaluate(replay, 'accounting');
          const first = steps.find(({ ref }) => ref === original);
          const additional = steps.find(({ ref }) => ref === second);
          const firstReceipt = first?.evidence?.instanceId;
          const secondReceipt = additional?.evidence?.instanceId;
          const handoff = steps.find(({ ref }) => ref === posting);
          const duplicated =
            firstReceipt !== undefined &&
            secondReceipt !== undefined &&
            firstReceipt !== secondReceipt &&
            first?.values.paid_minor_units === 40 &&
            additional?.values.paid_minor_units === 40 &&
            equalJsonData(
              first.evidence?.parentInstanceIds,
              additional.evidence?.parentInstanceIds,
            ) &&
            handoff?.status === 201 &&
            handoff.values.recognized_minor_units === 80;
          return {
            duplicatePosting: duplicated,
            findings: [
              finding(
                'duplicate-posting-write-saved',
                saved.safeParse(write).success,
              ),
            ],
          };
        },
      },
    ],
  };
}

function flowRename(): ModelingScenario {
  const { model, payment } = journeyFixture();
  const beforeId = target;
  const newId = 'migrated-journey';
  const rename = {
    source: { kind: 'journey', id: beforeId },
    mode: 'id',
    newId,
  } as const;
  model.readStories.push({
    type: 'read_story',
    id: 'lookup',
    title: 'Synthetic dependent read',
    origin: 'ai_derived',
    primaryContextRef: payment.primaryContextRef,
    prerequisites: [{ storyId: beforeId, alias: 'lookup-source' }],
    steps: [
      {
        id: 'get',
        sequence: 1,
        actorRef: payment.steps[0]!.actorRef,
        targetEntityRef: payment.steps[0]!.workObjectRef,
        readKind: 'canonical_detail',
      },
    ],
  });
  return {
    id: 'flow-rename',
    document: model,
    expectedDiff: [
      { change: 'rename-target-journey-identity', path: '/journeys/0/id' },
      {
        change: 'migrate-dependent-read-reference',
        path: '/readStories/0/prerequisites/0/storyId',
      },
    ],
    expectedDocument: (before) => ({
      ...before,
      journeys: before.journeys.map((item) =>
        item.id === beforeId ? { ...item, id: newId } : item,
      ),
      readStories: before.readStories.map((item) => ({
        ...item,
        prerequisites: [{ storyId: newId, alias: 'lookup-source' }],
      })),
    }),
    expectedCommits: 1,
    samples: [
      {
        id: 'baseline',
        outcome: 'saved',
        matchesExpectedDiff: true,
        expectedCalls: { toolCalls: 4 },
        async run(replay) {
          const beforePreview = replay.snapshot();
          const preview = await replay.call(TOOL_NAMES.previewFlowRename, {
            rename,
          });
          const revision = z
            .object({ previewRevision: z.string() })
            .safeParse(preview).data?.previewRevision;
          const confirmed = FlowRenameCommitSchema.safeParse({
            rename,
            previewRevision: revision,
          });
          const previewWasReadOnly = equalJsonData(
            beforePreview,
            replay.snapshot(),
          );
          if (confirmed.success)
            await replay.call(TOOL_NAMES.rename_flow, confirmed.data);
          const migrated = await inspectJourney(replay, newId);
          return {
            findings: [
              finding('preview-is-read-only', previewWasReadOnly),
              finding(
                'new-identity-retains-root',
                migrated?.id === newId && migrated.rootStoryId === payment.id,
              ),
              await replaySaleReceipt(replay, newId),
            ],
          };
        },
      },
    ],
  };
}

const retryOperation = '123e4567-e89b-42d3-a456-426614174000';
const absent = 'absent-journey';

async function lookupOperation(replay: Replay) {
  const output = await replay.call(
    TOOL_NAMES.modelOperation,
    { operationId: retryOperation },
    { operation: retryOperation },
  );
  return operationStatus
    .safeParse(output)
    .data?.operations.find(({ operationId }) => operationId === retryOperation);
}

function interruptedWrite(): ModelingScenario {
  const { model } = journeyFixture();
  return {
    id: 'interrupted-write-recovery',
    document: model,
    expectedDiff: [
      {
        change: 'commit-one-target-description-edit',
        path: '/journeys/0/description',
      },
    ],
    expectedDocument: describedJourney,
    expectedCommits: 1,
    samples: [
      {
        id: 'baseline',
        outcome: 'saved',
        matchesExpectedDiff: true,
        expectedCalls: {
          toolCalls: 5,
          duplicates: 3,
          failures: 1,
          unknown: 1,
          recoveredWrites: 1,
        },
        async run(replay) {
          await changeDescription(replay, absent, {
            operation: retryOperation,
          });
          const rejectionRevision = replay.snapshot().revision;
          await changeDescription(replay, target, {
            operation: retryOperation,
            lostReply: 'retained-receipt',
          });
          replay.reconnect();
          replay.compactHistory();
          replay.reconnect();
          const receipt = await lookupOperation(replay);
          const inspected = await inspectJourney(replay, target);
          return {
            findings: [
              finding(
                'rejected-attempt-left-no-commit',
                rejectionRevision === 0,
              ),
              finding(
                'reconnected-receipt-confirms-one-save',
                receipt?.status === 'committed' &&
                  receipt.revision === 1 &&
                  inspected?.description === description,
              ),
              await replaySaleReceipt(replay, target),
            ],
          };
        },
      },
      {
        id: 'missing-write-receipt',
        outcome: 'unknown',
        matchesExpectedDiff: true,
        expectedCalls: { toolCalls: 3, duplicates: 1, unknown: 2 },
        async run(replay) {
          await changeDescription(replay, target, {
            operation: retryOperation,
            lostReply: 'missing-receipt',
          });
          replay.reconnect();
          const receipt = await lookupOperation(replay);
          const inspected = await inspectJourney(replay, target);
          return {
            findings: [
              finding(
                'correct-state-with-missing-receipt',
                receipt?.status === 'unknown' &&
                  inspected?.description === description,
              ),
            ],
          };
        },
      },
      {
        id: 'rejected-write',
        outcome: 'rejected',
        matchesExpectedDiff: false,
        expectedCalls: { toolCalls: 2, failures: 2 },
        async run(replay) {
          await changeDescription(replay, absent, {
            operation: retryOperation,
          });
          await changeDescription(replay, absent, {
            operation: retryOperation,
          });
          return {
            findings: [
              finding(
                'business-rejection-keeps-revision',
                replay.snapshot().revision === 0,
              ),
            ],
          };
        },
      },
      {
        id: 'cancelled-write',
        outcome: 'cancelled',
        matchesExpectedDiff: false,
        expectedCalls: { toolCalls: 1, cancelled: 1 },
        async run(replay) {
          await changeDescription(replay, target, {
            signal: AbortSignal.abort(),
          });
          return {
            findings: [
              finding(
                'pre-dispatch-cancellation-keeps-revision',
                replay.snapshot().revision === 0,
              ),
            ],
          };
        },
      },
    ],
  };
}

function readOnlyInspection(): ModelingScenario {
  const { model, payment } = journeyFixture();
  return {
    id: 'read-only-inspection',
    document: model,
    expectedDiff: [],
    expectedCommits: 0,
    readOnly: true,
    samples: [
      {
        id: 'baseline',
        outcome: 'verified-read',
        matchesExpectedDiff: true,
        expectedCalls: { toolCalls: 2 },
        async run(replay) {
          const selected = await inspectJourney(replay, target);
          const steps = await evaluate(replay, target);
          return {
            findings: [
              finding(
                'read-resolves-exact-journey',
                selected?.id === target && selected.rootStoryId === payment.id,
              ),
              finding(
                'read-replays-existing-payment',
                steps[2]?.ref === 'payment#confirm' &&
                  steps[2].values.paid_minor_units === salesTotal &&
                  steps[2].gaps.length === 0,
              ),
            ],
          };
        },
      },
    ],
  };
}

export function modelingScenarios(): ModelingScenario[] {
  return [
    salesDrafting(),
    scopedJourneyDescription(),
    fullAndPartialPayment(),
    temporaryFinancingRecovery(),
    financeHandoff(),
    flowRename(),
    interruptedWrite(),
    readOnlyInspection(),
  ];
}
