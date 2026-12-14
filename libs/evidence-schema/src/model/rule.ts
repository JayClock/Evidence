import { z } from 'zod';
import { EntityIdSchema } from './entity.js';
import {
  AttributeNameSchema,
  CelVariableNameSchema,
  DomainIdSchema,
} from '../primitives/identifiers.js';
import {
  BindingCardinalitySchema,
  ValueTypeSchema,
} from '../primitives/valueTypes.js';
import { isVocabularyId, vocabularyIds } from '../primitives/vocabulary.js';

import { JsonObjectSchema } from '../primitives/json.js';
import {
  StoryExpectationSchema,
  StoryStepIdSchema,
  StoryStepRefSchema,
} from './story.js';

// The assertion reader accepts dot notation and either form of bracket notation.
export const REJECTION_ASSERTION_PATHS = [
  'status',
  'code',
  'failedRuleRef',
].flatMap((key) => [`$.${key}`, `$["${key}"]`, `$['${key}']`]);

const RuleCounterexampleSchema = z.strictObject({
  id: StoryStepIdSchema,
  title: z.string().trim().min(1),
  storyId: DomainIdSchema,
  atStepId: StoryStepIdSchema,
  inputs: JsonObjectSchema.optional(),
  basedOn: z.array(StoryStepRefSchema).optional(),
  expect: StoryExpectationSchema.optional(),
});
export type RuleCounterexample = z.infer<typeof RuleCounterexampleSchema>;

export const RULE_TRIGGER_EVENT_DEFINITIONS = {
  before_write: { label: '领域写入前（Before Write）' },
  on_write: { label: '领域写入后（On Write）' },
  before_emit: { label: '凭证发出前（Before Emit）' },
  on_emit: { label: '凭证发出时（On Emit）' },
  on_deadline: { label: '履约超时触发（On Deadline）' },
} as const;
export type RuleTriggerEvent = keyof typeof RULE_TRIGGER_EVENT_DEFINITIONS;
export const RULE_TRIGGER_EVENTS = vocabularyIds(
  RULE_TRIGGER_EVENT_DEFINITIONS,
);
export const RuleTriggerEventSchema = z.enum(
  RULE_TRIGGER_EVENTS as [RuleTriggerEvent, ...RuleTriggerEvent[]],
);
export const RuleTriggerSchema = z
  .object({
    event: RuleTriggerEventSchema,
    subjectRef: EntityIdSchema,
    requestRef: EntityIdSchema.optional(),
  })
  .strict();
export type RuleTrigger = z.infer<typeof RuleTriggerSchema>;

/** What a rule asserts and whether its result is a decision. */
export interface RuleKindDefinition {
  readonly label: string;
  readonly booleanResult: boolean;
}

export const RULE_KIND_DEFINITIONS = {
  derivation: { label: '派生规则（Derivation）', booleanResult: false },
  precondition: { label: '前置条件（Precondition）', booleanResult: true },
  invariant: { label: '不变量（Invariant）', booleanResult: true },
  eligibility: { label: '资格判定（Eligibility）', booleanResult: true },
  completion: { label: '完成判定（Completion）', booleanResult: true },
  breach: { label: '违约判定（Breach）', booleanResult: true },
} as const satisfies Record<string, RuleKindDefinition>;

export type RuleKind = keyof typeof RULE_KIND_DEFINITIONS;

export interface RuleRejectionContract {
  readonly status: 409 | 422;
  readonly code: 'guard.rejected' | 'invariant.violated';
}

export const RULE_REJECTION_CONTRACT = {
  eligibility: { status: 422, code: 'guard.rejected' },
  precondition: { status: 409, code: 'guard.rejected' },
  invariant: { status: 409, code: 'invariant.violated' },
} as const satisfies Record<
  'eligibility' | 'precondition' | 'invariant',
  RuleRejectionContract
>;

export type GuardRuleKind = keyof typeof RULE_REJECTION_CONTRACT;

export function ruleRejectionContract(
  kind: RuleKind,
): RuleRejectionContract | undefined {
  return isVocabularyId(RULE_REJECTION_CONTRACT, kind)
    ? RULE_REJECTION_CONTRACT[kind]
    : undefined;
}

export const RULE_KINDS = vocabularyIds(RULE_KIND_DEFINITIONS);
export const RuleKindSchema = z.enum(
  RULE_KINDS as unknown as [RuleKind, ...RuleKind[]],
);

export const RULE_TRIGGER_EVENTS_BY_KIND: Record<
  Exclude<RuleKind, 'derivation'>,
  RuleTriggerEvent[]
> = {
  precondition: ['before_emit', 'before_write'],
  eligibility: ['before_emit'],
  invariant: ['on_emit', 'on_write'],
  completion: ['on_emit'],
  breach: ['on_emit', 'on_deadline'],
};

export const BOOLEAN_RULE_KINDS: readonly RuleKind[] = RULE_KINDS.filter(
  (kind) => RULE_KIND_DEFINITIONS[kind].booleanResult,
);

export const RuleBindingSchema = z.union([
  z
    .object({
      ref: EntityIdSchema,
      cardinality: BindingCardinalitySchema.optional(),
    })
    .strict(),
  z.object({ type: ValueTypeSchema }).strict(),
]);
export type RuleBinding = z.infer<typeof RuleBindingSchema>;

export const RuleTargetSchema = z
  .object({
    entityRef: EntityIdSchema,
    attribute: AttributeNameSchema,
  })
  .strict();
export const RuleASTSyntaxSchema = z
  .object({
    type: z.literal('rule'),
    id: DomainIdSchema,
    kind: RuleKindSchema,
    label: z.string().min(1),
    description: z.string().min(1),
    contextRef: EntityIdSchema,
    bindings: z.record(CelVariableNameSchema, RuleBindingSchema),
    expression: z.string().min(1),
    resultType: ValueTypeSchema,
    target: RuleTargetSchema.optional(),
    trigger: RuleTriggerSchema.optional(),
    counterexamples: z.array(RuleCounterexampleSchema).optional(),
    notes: z.string().min(1).optional(),
  })
  .strict();

export const RuleASTSchema = RuleASTSyntaxSchema.superRefine((rule, ctx) => {
  const { kind, trigger } = rule;
  if (rule.counterexamples !== undefined && !ruleRejectionContract(kind))
    ctx.addIssue({
      code: 'custom',
      path: ['counterexamples'],
      message: `${kind} rules cannot declare counterexamples.`,
    });
  const counterexampleIds = new Set<string>();
  for (const [index, example] of (rule.counterexamples ?? []).entries()) {
    if (counterexampleIds.has(example.id))
      ctx.addIssue({
        code: 'custom',
        path: ['counterexamples', index, 'id'],
        message: `duplicate counterexample id '${example.id}'`,
      });
    counterexampleIds.add(example.id);
    for (const path of REJECTION_ASSERTION_PATHS)
      if (example.expect && Object.hasOwn(example.expect, path))
        ctx.addIssue({
          code: 'custom',
          path: ['counterexamples', index, 'expect', path],
          message: `${path} is derived from the rejecting rule.`,
        });
  }
  if (kind === 'derivation') {
    if (trigger !== undefined)
      ctx.addIssue({
        code: 'custom',
        path: ['trigger'],
        message: 'A derivation is triggered by its target.',
        params: { validationCode: 'rule.trigger.forbidden' },
      });
  } else if (!trigger) {
    ctx.addIssue({
      code: 'custom',
      path: ['trigger'],
      message: 'Decision rules require a trigger.',
      params: { validationCode: 'rule.trigger.required' },
    });
  } else {
    const events = RULE_TRIGGER_EVENTS_BY_KIND[kind];
    if (!events.includes(trigger.event))
      ctx.addIssue({
        code: 'custom',
        path: ['trigger', 'event'],
        message: `${kind} requires ${events.join(' or ')}.`,
        params: { validationCode: 'rule.trigger.invalidEvent' },
      });
    const needsRequest =
      kind === 'completion' ||
      (kind === 'breach' && trigger.event === 'on_emit');
    if (needsRequest !== (trigger.requestRef !== undefined))
      ctx.addIssue({
        code: 'custom',
        path: ['trigger', 'requestRef'],
        message: needsRequest
          ? 'Specify the request decided by this confirmation.'
          : 'This trigger cannot declare a requestRef.',
        params: {
          validationCode: needsRequest
            ? 'rule.trigger.requestRequired'
            : 'rule.trigger.requestForbidden',
        },
      });
  }
  if (rule.kind === 'derivation' && rule.target === undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['target'],
      message: 'a derivation Rule must declare the target attribute it writes',
      params: { validationCode: 'rule.target.required' },
    });
  }

  if (rule.kind !== 'derivation' && rule.target !== undefined) {
    ctx.addIssue({
      code: 'custom',
      path: ['target'],
      message: 'only a derivation Rule may define target',
      params: { validationCode: 'rule.target.forbidden' },
    });
  }

  if (
    RULE_KIND_DEFINITIONS[rule.kind].booleanResult &&
    rule.resultType !== 'bool'
  ) {
    ctx.addIssue({
      code: 'custom',
      path: ['resultType'],
      message: `${rule.kind} Rule resultType must be bool`,
      params: { validationCode: 'rule.resultType' },
    });
  }
});
export type RuleAST = z.infer<typeof RuleASTSchema>;

/** Request whose outcome this rule decides, independent of the values it reads. */
export function decisionRequestRef(
  rule: Pick<RuleAST, 'kind' | 'trigger'>,
): string | undefined {
  if (rule.kind !== 'completion' && rule.kind !== 'breach') return undefined;
  return rule.trigger?.event === 'on_deadline'
    ? rule.trigger.subjectRef
    : rule.trigger?.requestRef;
}

export function isRuleKind(value: unknown): value is RuleKind {
  return isVocabularyId(RULE_KIND_DEFINITIONS, value);
}

export function isBooleanRuleKind(value: unknown): boolean {
  return isRuleKind(value) && RULE_KIND_DEFINITIONS[value].booleanResult;
}

export function isRuleBinding(value: unknown): value is RuleBinding {
  return RuleBindingSchema.safeParse(value).success;
}

/** A derivation rule is the only rule kind allowed to write an attribute. */
export function isDerivationRule(rule: RuleAST | undefined): boolean {
  return rule?.kind === 'derivation';
}

export function ruleTargetsAttribute(
  rule: RuleAST | undefined,
  entityRef: string,
  attribute: string,
): boolean {
  return (
    rule?.target?.entityRef === entityRef && rule.target.attribute === attribute
  );
}
