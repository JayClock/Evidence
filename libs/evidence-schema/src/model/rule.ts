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
import {
  RULE_REJECTION_CONTRACT,
  type RuleRejectionContract,
} from './ruleRejection.js';

import { equalJsonData, JsonObjectSchema } from '../primitives/json.js';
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

export {
  RULE_REJECTION_CONTRACT,
  type GuardRuleKind,
  type RuleRejectionContract,
} from './ruleRejection.js';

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

export function isRuleClockBinding(
  alias: string,
  binding: RuleBinding,
): boolean {
  return (
    'type' in binding &&
    binding.type === 'timestamp' &&
    (alias === 'now' || alias === 'asOf')
  );
}

export const RuleTargetSchema = z
  .object({
    entityRef: EntityIdSchema,
    attribute: AttributeNameSchema,
  })
  .strict();
export const RuleCommonFieldsSchema = z.strictObject({
  type: z.literal('rule'),
  id: DomainIdSchema,
  label: z.string().min(1),
  description: z.string().min(1),
  contextRef: EntityIdSchema,
  bindings: z.record(CelVariableNameSchema, RuleBindingSchema),
  expression: z.string().min(1),
  notes: z.string().min(1).optional(),
});

const DecisionRuleFieldsSchema = RuleCommonFieldsSchema.extend({
  resultType: z.literal('bool'),
  trigger: RuleTriggerSchema,
});
export const RuleASTSyntaxSchema = z.discriminatedUnion('kind', [
  DecisionRuleFieldsSchema.extend({
    kind: z.enum(['precondition', 'eligibility', 'invariant']),
    counterexamples: z.array(RuleCounterexampleSchema).optional(),
  }),
  DecisionRuleFieldsSchema.extend({ kind: z.enum(['completion', 'breach']) }),
  RuleCommonFieldsSchema.extend({
    kind: z.literal('derivation'),
    resultType: ValueTypeSchema,
    target: RuleTargetSchema,
  }),
]);

type RuleVariant = z.infer<typeof RuleASTSyntaxSchema>;
// Allow optional reads across variants without exposing inapplicable fields in JSON Schema.
type WithAbsentFields<T> = T extends RuleVariant
  ? T & {
      [K in Exclude<'target' | 'trigger' | 'counterexamples', keyof T>]?: never;
    }
  : never;
export type RuleAST = WithAbsentFields<RuleVariant>;

export const RuleASTSchema: z.ZodType<
  RuleAST,
  z.input<typeof RuleASTSyntaxSchema>
> = RuleASTSyntaxSchema.superRefine((rule, ctx) => {
  const { kind } = rule;
  const counterexamples =
    'counterexamples' in rule ? rule.counterexamples : undefined;
  const counterexampleIds = new Set<string>();
  for (const [index, example] of (counterexamples ?? []).entries()) {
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
  if (kind !== 'derivation') {
    const { trigger } = rule;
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
});

/** Request whose outcome this rule decides, independent of the values it reads. */
export function decisionRequestRef(
  rule: Pick<RuleAST, 'kind' | 'trigger'>,
): string | undefined {
  if (rule.kind !== 'completion' && rule.kind !== 'breach') return undefined;
  return rule.trigger?.event === 'on_deadline'
    ? rule.trigger.subjectRef
    : rule.trigger?.requestRef;
}

export function sameBreachDecision(left: RuleAST, right: RuleAST): boolean {
  return (
    left.kind === 'breach' &&
    right.kind === 'breach' &&
    decisionRequestRef(left) === decisionRequestRef(right) &&
    left.trigger.event === right.trigger.event &&
    left.trigger.subjectRef === right.trigger.subjectRef &&
    left.expression.trim() === right.expression.trim() &&
    equalJsonData(left.bindings, right.bindings)
  );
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
