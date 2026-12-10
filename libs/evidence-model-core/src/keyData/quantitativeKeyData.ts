import type { AttributeAST } from '@evidence/schema';

const AMOUNT =
  /\b(?:amount|money|price|cost|fee|costs|fees|cents|minor units?)\b|金额|款额|价款|单价|费用/;
const RATE = /\b(?:rate|ratio|percentage|percent)\b|费率|利率|税率|折扣率|比例/;
const QUANTITY = /\b(?:quantity|qty|count|units)\b|数量|件数|份数/;
const NUMERIC_TYPES = new Set(['int', 'uint', 'double', 'decimal']);

/** A naming hint for questions, not a type or lineage constraint. */
export const quantitativeKeyDataKind = (attribute: AttributeAST) => {
  if (!attribute.keyData || attribute.timeRole !== undefined) return;
  if (attribute.valueType === 'money') return 'amount';
  if (attribute.valueType && !NUMERIC_TYPES.has(attribute.valueType)) return;
  const text = `${attribute.name} ${attribute.label}`
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replaceAll('_', ' ')
    .toLowerCase();
  if (AMOUNT.test(text)) return 'amount';
  if (RATE.test(text)) return 'rate';
  if (QUANTITY.test(text)) return 'quantity';
  return undefined;
};

export const hasDeclaredLineage = ({
  source,
  derivedByRuleRef,
}: AttributeAST) => source !== undefined || derivedByRuleRef !== undefined;
