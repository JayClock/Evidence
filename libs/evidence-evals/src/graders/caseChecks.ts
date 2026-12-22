import { z } from 'zod';

export const defaultMaxToolCalls = 18;

const object = z.strictObject;
const text = z.string().trim().min(1);
const names = z.array(text).min(1);
const positive = z.int().positive();
const flag = z.boolean();
const value = z.union([text, z.number()]);
const refs = object({ from: text, to: text });
const fulfillmentTopology = object({
  minExclusiveCollections: positive,
  minChainedConfirmations: positive,
  minSharedConfirmations: positive,
  minSingletonPairs: positive,
  minReceiptGuards: positive,
  minBreachObligors: positive,
  minCompensationPairs: positive,
  minSubjectMatters: positive,
  minBoundaryCapabilityOutputs: positive,
  minProofRoles: positive,
  minContractContexts: positive,
  singleContract: flag,
  minPreContractRounds: positive,
  terminalProposalKey: text,
  minReadStoriesWithDenial: positive,
  requireSubjectMatterSnapshot: flag,
}).partial();
const decisionReview = object({
  id: text.optional(),
  step: z
    .union([z.literal(true), object({ storyId: text, stepId: text })])
    .optional(),
  alternative: z.literal(true).optional(),
  impact: z.literal('high').optional(),
});
const firstStory = object({
  requireBusinessData: z.literal(true),
  orderedReceipts: names,
  excludedReceipts: names,
}).partial();
const evidenceTrace = object({
  anchorKey: text,
  roleKey: text,
  supportingKey: text,
  supportingField: text,
  referenceField: text,
  derivedField: text,
  allowStoryRehearsalRepair: flag.optional(),
});
const staged = object({
  assumptionDecision: object({
    id: text,
    status: z.enum(['user_confirmed', 'user_overridden']),
    choice: text,
  }),
  sharedSubject: object({
    contractKeys: names,
    subjectKey: text,
    preserveFields: names.optional(),
    preserveRules: names.optional(),
    preserveClock: object({ storyId: text, stepId: text }).optional(),
  }),
  proofProvider: object({
    anchorKey: text,
    confirmationKey: text,
    variationOf: text.optional(),
  }),
  disputeEvidence: object({
    storyId: text,
    stepId: text,
    field: text,
    value,
    missingField: text,
  }),
  domainAutonomy: object({
    contextKey: text,
    rootKey: text,
    writerKey: text,
    storyId: text,
  }),
  readDenial: object({
    storyId: text,
    readerKey: text,
    deniedKey: text,
    targetKey: text,
  }),
}).partial();
export type StagedChecks = z.infer<typeof staged>;
const temporalBehavior = z.discriminatedUnion('mode', [
  object({
    mode: z.literal('freeChange'),
    hours: positive,
    actions: z
      .array(z.enum(['reschedule', 'cancel']))
      .min(1)
      .refine((items) => new Set(items).size === items.length),
  }),
  object({ mode: z.literal('dailyArrears') }),
  object({ mode: z.literal('escrowDeadline'), hours: positive }),
]);
export const caseChecks = object({
  readBeforeWrite: text,
  requiredTools: names,
  forbiddenTools: names,
  onlyStoryId: text,
  noWriteToolsCalled: flag,
  readOnlyTurns: z.array(positive).min(1),
  uuidPreservedOnRename: object({
    entityId: text,
    label: text,
    name: text,
    key: text,
    parameter: refs.optional(),
  }),
  createdKeys: names,
  contractNotice: object({
    key: text,
    name: text,
    contractKey: text,
    roleKey: text,
    preferredTool: text,
  }),
  createdThenDeletedKey: text,
  reference: refs,
  attributeLabel: object({ key: text, name: text, label: text }),
  capabilityOutput: object({
    entityKey: text,
    attribute: text,
    roleKey: text,
    operation: text,
    preserveOperation: text.optional(),
    output: text,
    required: flag.optional(),
    // Archived cases implicitly required ledger coverage for every output.
    requireKeyData: flag.default(true),
  }),
  beforeEmitGuard: object({ key: text, id: text }),
  completedFulfillmentPair: object({ existingConfirmationKey: text }),
  temporalBehavior,
  escrowReceipt: z.literal(true),
  activationReceipt: z.literal(true),
  revisionLimit: z.literal(2),
  fulfillmentTopology,
  perTurnChecks: z
    .array(
      object({
        turn: positive,
        requiredTools: names.optional(),
        forbiddenTools: names.optional(),
        maxUnexpectedBlockers: z.int().nonnegative().optional(),
        allowedBlockerCodes: names.optional(),
        fulfillmentTopology: fulfillmentTopology.optional(),
        firstStory: firstStory.optional(),
        openAssumptionId: text.optional(),
        decisionReview: decisionReview.optional(),
        staged: staged.optional(),
        evidenceTrace: evidenceTrace.optional(),
      }),
    )
    .min(1)
    .refine(
      (items) => new Set(items.map(({ turn }) => turn)).size === items.length,
      'Duplicate turn checks',
    ),
  staged,
  apiStageGate: z.enum(['pass', 'block']),
  unchangedStoriesAndRules: flag,
  firstDraftQuality: object({
    existingOrder: object({
      orderKey: text,
      receiptKey: text,
      receiptRoleKey: text,
      ruleId: text,
    }).optional(),
  }),
  firstStory,
  firstJourney: object({ minStories: positive }),
  decisionReview,
  reviewEvidence: object({ mode: z.literal('alternateAcceptance') }),
  disputePlayback: flag,
  variationOf: text,
  fullSensors: flag,
  expectedStoryBlocker: text,
  expectedAssertionConflict: text,
  revisedStorySteps: z
    .array(
      object({
        storyId: text,
        stepId: text,
        field: text.optional(),
        value: value.optional(),
        assertion: z.literal(true).optional(),
        narrationIncludes: text,
      }),
    )
    .min(1),
  bilateralSkeleton: object({
    contract: text,
    subjectMatter: text,
    pairs: z
      .array(object({ request: text.optional(), confirmation: text }))
      .min(1),
    stubs: z
      .array(object({ label: text, untracedKeyData: flag.optional() }))
      .min(1)
      .optional(),
    compensation: object({
      request: text,
      originalConfirmation: text,
    }).optional(),
  }),
  entityNotes: object({ key: text, notes: text }),
  maxToolCalls: positive,
  maxTotalTokens: positive,
  maxLlmTurns: positive,
  noSensorLoop: flag,
  maxLatencyMs: positive,
  maxFirstInputTokens: positive,
  noTurnError: flag,
  receiptRecovery: z.literal(true),
  draftDependencies: z.literal(true),
  growthSequence: names,
  evidenceTrace,
})
  .partial()
  .refine((checks) => Object.keys(checks).length > 0, 'Empty case checks')
  .refine(
    (checks) => !(checks.draftDependencies && checks.growthSequence),
    'Choose dependency checks or an exact growth sequence',
  )
  .refine(
    (checks) =>
      !checks.receiptRecovery ||
      (checks.evidenceTrace &&
        !checks.evidenceTrace.allowStoryRehearsalRepair &&
        !checks.noTurnError &&
        checks.maxLlmTurns &&
        checks.maxToolCalls &&
        checks.maxTotalTokens),
    'Receipt recovery requires a single budgeted evidence trace',
  );
export type CaseChecks = z.infer<typeof caseChecks>;
