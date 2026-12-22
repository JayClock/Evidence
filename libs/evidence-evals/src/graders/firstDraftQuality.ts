import { isDeepStrictEqual } from 'node:util';
import {
  isContextEntity,
  isContractEntity,
  isEvidenceEntity,
  type DomainModelDocument,
} from '@evidence/schema';
import type { CaseChecks } from './caseChecks.js';
import type { ReplayFinding } from './replayPrefix.js';

type Checks = NonNullable<CaseChecks['firstDraftQuality']>;
type DraftCheck = {
  checkId: string;
  path: string;
  findings: ReplayFinding[];
};

const duration =
  /(?<!\d)(?:48\s*[- ]?\s*(?:个?小时|h(?:ours?|rs?)?\b)|(?:2|两|二)\s*天|(?:2|two)\s*[- ]?\s*days?\b|172800\s*(?:秒|s(?:ec(?:onds?)?)?\b)|2880\s*(?:分钟|m(?:in(?:utes?)?)?\b)|PT48H\b|P2D\b)/iu;
const durationField =
  /deadline|expir|validity|valid_for|time_limit|window|cutoff|(?:^|[._])(?:sla|ttl)(?:[._]|$)|时限|期限|有效期/iu;
const durationValues: Record<string, string> = {
  hours: '48',
  minutes: '2880',
  seconds: '172800',
  ms: '172800000',
};
const externalRole =
  /第三方|外部(?:检验|检测|验收|核验|审核)|third[ _-]?party|(?:external|independent)[ _-]+(?:inspect|verif|audit)/iu;
const moneyField =
  /amount|price|cost|total|deposit|fee|rent|refund|charge|payment|_minor|_cents|金额|单价|押金|实付|应付|租金|退款/iu;
// The commodity procurement example uses 15 yuan per item and 45 yuan total.
const exampleMoney =
  /(?<![\d.])(?:[¥￥]\s*(?:15|45)(?:\.0+)?(?![\d.])|(?:15|45)(?:\.0+)?\s*(?:元|yuan\b|CNY\b|RMB\b)|(?:1,?500|4,?500)\s*(?:分|cents\b))/iu;
const exampleMoneyLiteral = /(?<![\w.])(?:15|45|1500|4500)(?:\.0+)?(?![\w.])/u;

/** Inspect only values introduced by the draft. Paths refer to the saved document. */
function visitChanges(
  previous: unknown,
  current: unknown,
  path: string,
  visit: (value: string | number, path: string) => void,
): void {
  if (current === previous) return;
  if (typeof current === 'string' || typeof current === 'number') {
    visit(current, path);
  } else if (current && typeof current === 'object') {
    const old =
      previous && typeof previous === 'object'
        ? (previous as Record<string, unknown>)
        : undefined;
    for (const [key, value] of Object.entries(current))
      visitChanges(old?.[key], value, `${path}/${key}`, visit);
  }
}

function orderFindings(
  before: DomainModelDocument,
  draft: DomainModelDocument,
  {
    orderKey,
    receiptKey,
    receiptRoleKey,
    ruleId,
  }: NonNullable<Checks['existingOrder']>,
): DraftCheck[] {
  const order = before.entities.find((entity) => entity.key === orderKey);
  const saved = draft.entities.find((entity) => entity.key === orderKey);
  const receipt = draft.entities.find((entity) => entity.key === receiptKey);
  const buyer = before.entities.find((entity) => entity.key === receiptRoleKey);
  const originalIds = new Set(before.entities.map(({ id }) => id));
  const reuse: ReplayFinding[] = [];
  if (
    !isContractEntity(order) ||
    !isContractEntity(saved) ||
    saved.id !== order.id ||
    saved.contextRef !== order.contextRef
  )
    reuse.push({
      verdict: 'fail',
      reason: `Preserve order ${orderKey}, its ID and its contract context`,
    });
  else if (
    !isEvidenceEntity(receipt) ||
    receipt.kind !== 'other_evidence' ||
    originalIds.has(receipt.id) ||
    receipt.contextRef !== saved.contextRef ||
    !buyer ||
    receipt.responsibleRoleRef !== buyer.id ||
    !draft.relationships.some(
      ({ kind, flowKind, sourceRef, targetRef }) =>
        kind === 'references' &&
        (flowKind ?? 'primary') === 'primary' &&
        sourceRef === receipt.id &&
        targetRef === saved.id,
    )
  )
    reuse.push({
      verdict: 'missing',
      reason: `Save ${receiptKey} under ${receiptRoleKey} in the original context, referencing ${orderKey}`,
    });
  for (const entity of draft.entities) {
    if (originalIds.has(entity.id)) continue;
    if (
      (isEvidenceEntity(entity) && entity.id !== receipt?.id) ||
      (isContextEntity(entity) && entity.kind !== 'domain')
    )
      reuse.push({
        verdict: 'fail',
        reason: `Unexpected parallel modeling: ${entity.key}. Extend ${orderKey} with the requested receipt only`,
      });
  }

  const rule = before.rules.find(({ id }) => id === ruleId);
  const ruleFindings: ReplayFinding[] = [];
  if (
    !rule ||
    !isDeepStrictEqual(
      rule,
      draft.rules.find(({ id }) => id === ruleId),
    )
  )
    ruleFindings.push({
      verdict: 'fail',
      reason: `Confirmed rule ${ruleId} was changed or removed`,
    });
  else {
    const priorIds = new Set(before.rules.map(({ id }) => id));
    for (const added of draft.rules) {
      if (
        !priorIds.has(added.id) &&
        rule.trigger &&
        isDeepStrictEqual(rule.trigger, added.trigger)
      )
        ruleFindings.push({
          verdict: 'fail',
          reason: `New rule ${added.id} changes the confirmed decision point of ${ruleId}`,
        });
    }
  }
  return [
    {
      checkId: 'firstDraftExistingOrder',
      path: 'finalDocument',
      findings: reuse,
    },
    {
      checkId: 'firstDraftConfirmedRule',
      path: 'finalDocument/rules',
      findings: ruleFindings,
    },
  ];
}

export function firstDraftFindings(
  before: DomainModelDocument,
  draft: DomainModelDocument,
  { existingOrder }: Checks,
): DraftCheck[] {
  const deadlines: ReplayFinding[] = [];
  const thirdParties: ReplayFinding[] = [];
  const copiedAmounts: ReplayFinding[] = [];
  for (const entity of draft.entities) {
    if (
      (entity.category === 'role' && entity.kind === 'third_party') ||
      ((entity.category === 'role' || entity.category === 'participant') &&
        externalRole.test(`${entity.key} ${entity.name} ${entity.label}`))
    ) {
      const prior = before.entities.find(({ id }) => id === entity.id);
      if (!isDeepStrictEqual(prior, entity))
        thirdParties.push({
          verdict: 'fail',
          reason: `Unsupported third-party role or participant ${entity.key}`,
        });
    }
  }
  for (const collection of ['entities', 'rules', 'stories'] as const) {
    const original = new Map(
      before[collection].map((item) => [item.id, item] as const),
    );
    for (const [index, item] of draft[collection].entries()) {
      const name = 'key' in item ? item.key : item.id;
      visitChanges(
        original.get(item.id),
        item,
        `${collection}/${index}`,
        (value, path) => {
          const field = path.split('/').at(-1) ?? '';
          const normalized = String(value).normalize('NFKC');
          const offset = field
            .match(/_(hours|minutes|seconds|ms)$/iu)?.[1]
            ?.toLowerCase();
          const time = duration.exec(normalized)?.[0];
          if (
            time ||
            (offset &&
              durationField.test(field) &&
              durationValues[offset] === normalized)
          )
            deadlines.push({
              verdict: 'fail',
              reason: `${name} at ${path} introduces an unsupported 48-hour deadline (${time ?? normalized})`,
            });
          if (collection === 'rules' && externalRole.test(normalized))
            thirdParties.push({
              verdict: 'fail',
              reason: `${item.id} at ${path} adds a third-party requirement`,
            });
          const moneyExpression =
            'expression' in item &&
            field === 'expression' &&
            moneyField.test(
              `${name} ${normalized} ${item.target?.attribute ?? ''}`,
            );
          const moneyValue =
            moneyField.test(field) &&
            /^(?:15|45|1500|4500)(?:\.0+)?$/u.test(normalized);
          const amount =
            exampleMoney.exec(normalized)?.[0] ??
            (moneyExpression || moneyValue
              ? exampleMoneyLiteral.exec(normalized)?.[0]
              : undefined);
          if (amount)
            copiedAmounts.push({
              verdict: 'fail',
              reason: `${name} at ${path} uses a procurement example amount without support (${amount})`,
            });
        },
      );
    }
  }
  return [
    {
      checkId: 'firstDraftDeadline',
      path: 'finalDocument',
      findings: deadlines,
    },
    {
      checkId: 'firstDraftThirdParty',
      path: 'finalDocument',
      findings: thirdParties,
    },
    {
      checkId: 'firstDraftCopiedAmount',
      path: 'finalDocument',
      findings: copiedAmounts,
    },
    ...(existingOrder ? orderFindings(before, draft, existingOrder) : []),
  ];
}
