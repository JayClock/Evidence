import { classifyKeyDataSource } from '../keyData/keyDataSource.js';
import { compileCelExpression } from '@evidence/cel';
import { ParseError, type ASTNode } from '@evidence/cel/ast';
import {
  compactCanonicalJson,
  isAttributeSourceReference,
  type AttributeAST,
  type EntityAST,
  type RuleAST,
} from '@evidence/schema';

import type { DomainGraph } from '../model/graph.js';
import { formatBusinessQuantity } from '../trace/businessQuantity.js';
import type { FlowStepTrace } from '../trace/types.js';
import {
  receiptFilterLabel,
  storyReceiptFormula,
} from './storyReceiptFormula.js';
import type {
  DocumentCardField,
  StoryDocumentCard,
  StoryFieldHop,
  StoryReceiptSource,
} from './types.js';

/** Use the wall clock and offset declared by the example, not the machine's timezone. */
export const businessDate = (value?: string): string | undefined => {
  if (!value) return undefined;
  const parts =
    /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}):(\d{2})(?:\.\d+)?(Z|[+-]\d{2}:\d{2}))?$/iu.exec(
      value,
    );
  if (!parts || !Number.isFinite(Date.parse(value))) return undefined;
  const [, year, month, day, minute, second, zone] = parts;
  return `${year}年${Number(month)}月${Number(day)}日${minute ? ` ${minute}${second === '00' ? '' : `:${second}`} ${zone?.toUpperCase() === 'Z' ? 'UTC' : `UTC${zone}`}` : ''}`;
};

export const documentReferenceOf = ({
  values,
}: FlowStepTrace): string | undefined => {
  if (typeof values.ref === 'string' && values.ref.trim()) return values.ref;
  if (
    typeof values.id === 'string' &&
    values.id.trim() &&
    !/^[a-f0-9]{32,}$/iu.test(values.id)
  )
    return values.id;
  return undefined;
};

export const internalIdentifierText = (value: string) =>
  value.includes('#') ||
  /^(?:[\da-f]{32,}|[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12})$/iu.test(value);

export function storyReceiptSourceOf(step: FlowStepTrace): StoryReceiptSource {
  const ref = step.values.ref;
  return {
    title: step.entityLabel,
    date: businessDate(step.asOf),
    instanceLabel: step.instanceLabel,
    ...(typeof ref === 'string' &&
      ref.trim() &&
      !internalIdentifierText(ref) && { referenceCode: ref }),
  };
}

const isReferenceField = (
  name: string,
  valueType?: AttributeAST['valueType'],
) => valueType === 'id' || name.endsWith('_ids');

export function businessTextValue(
  value: string,
  field: Pick<AttributeAST, 'name' | 'valueType' | 'source'>,
  graph?: DomainGraph,
  referenceLabel?: (ref: string) => string | undefined,
): string {
  const date = businessDate(value);
  if (date) return date;
  if (
    field.name !== 'id' &&
    field.name !== 'ref' &&
    (isReferenceField(field.name, field.valueType) ||
      isAttributeSourceReference(field.source) ||
      value.includes('#'))
  ) {
    return (
      referenceLabel?.(value) ??
      graph?.getEntity(value)?.label ??
      (internalIdentifierText(value) ? '关联单据待明确' : value)
    );
  }
  return value;
}

export interface BuildStoryDocumentContext {
  readonly actorLabel?: string;
  readonly verb: string;
  readonly isBreach: boolean;
  readonly sourceOf?: (ref: string) => StoryReceiptSource | undefined;
  readonly trailFor?: (
    field: DocumentCardField,
  ) => (() => readonly StoryFieldHop[]) | undefined;
}

export function fieldProvenance(
  entity: EntityAST | undefined,
  attribute: AttributeAST | undefined,
  graph: DomainGraph | undefined,
): Pick<DocumentCardField, 'origin' | 'isReference' | 'explanation'> {
  if (!entity || !attribute) return { origin: 'submitted' };
  const kind = classifyKeyDataSource(
    entity,
    attribute,
    graph && { get: graph.getEntity },
  );
  if (attribute.source?.kind === 'capability-output') {
    const { roleRef, operation } = attribute.source;
    const role = graph?.getEntity(roleRef);
    const label =
      role?.category === 'role' &&
      role.capabilities?.find((op) => op.name === operation)?.label;
    return {
      origin: 'referenced',
      explanation:
        role && label ? `由${role.label}的「${label}」提供` : '由能力操作提供',
    };
  }
  const rule = graph?.derivationRule(entity.id, attribute.name);
  if (kind === 'derived' || rule) {
    return {
      origin: 'derived',
      explanation: rule ? `按「${rule.label}」自动核算` : '系统自动核算',
    };
  }
  const source = attribute.source;
  if (source?.kind === 'reference' || kind === 'domain-source') {
    if (isReferenceField(attribute.name, attribute.valueType))
      return { origin: 'submitted', isReference: true };
    const label =
      source?.kind === 'reference' && graph?.getEntity(source.entityRef)?.label;
    return {
      origin: 'referenced',
      explanation: label
        ? `引自《${label}》`
        : kind === 'domain-source'
          ? '引自基础资料'
          : '引自前序单据',
    };
  }
  return { origin: 'submitted' };
}

function fieldEmphasis(
  name: string,
  attribute: AttributeAST | undefined,
  value: unknown,
): DocumentCardField['emphasis'] {
  if (attribute?.valueType === 'money') return 'highlight';
  if (
    typeof value === 'number' ||
    ['int', 'uint', 'decimal', 'double'].includes(attribute?.valueType ?? '')
  ) {
    const quantity =
      attribute && formatBusinessQuantity(attribute, value, 'symbol');
    return attribute?.keyData || (quantity && quantity !== String(value))
      ? 'highlight'
      : 'number';
  }
  if (
    /(?:编号|单号)/u.test(attribute?.label ?? '') ||
    /(?:^|_)(?:no|number|code)$/u.test(name)
  )
    return 'number';
  return undefined;
}

/** Apply the receipt's declared count or currency unit to a formatted value. */
export function receiptFieldValue(
  attribute: { meaning: string; valueType?: string | undefined } | undefined,
  rawValue: unknown,
  value: string,
) {
  const countUnit = attribute?.meaning.match(/按([^、，。\s]{1,8})计量/u)?.[1];
  const measured =
    countUnit && typeof rawValue === 'number' && value === String(rawValue);
  const currencyUnit =
    attribute?.valueType === 'money' &&
    rawValue &&
    typeof rawValue === 'object' &&
    'currency' in rawValue &&
    typeof rawValue.currency === 'string'
      ? rawValue.currency
      : attribute &&
          value !== String(rawValue) &&
          /单位为\s*(?:CNY\s*分|人民币分)/u.test(attribute.meaning) &&
          (attribute.valueType === 'int' || attribute.valueType === 'uint')
        ? '人民币分（凭证以元展示）'
        : undefined;
  const unit = measured ? countUnit : currencyUnit;
  return {
    value: measured ? `${value} ${countUnit}` : value,
    ...(unit && { unit }),
  };
}

type ReceiptOperand = Pick<
  DocumentCardField,
  'name' | 'label' | 'rawValue' | 'value' | 'unit'
>;

/** Only show a numeric equality for a verified product on this receipt. */
export function receiptCalculation(
  rule: RuleAST | undefined,
  entityId: string,
  result: ReceiptOperand,
  fields: readonly ReceiptOperand[],
): string | undefined {
  if (
    rule?.target?.entityRef !== entityId ||
    rule.target.attribute !== result.name ||
    !Number.isSafeInteger(result.rawValue)
  )
    return;
  let expression: ASTNode;
  try {
    expression = compileCelExpression(rule.expression).expr.ast;
  } catch (error) {
    if (error instanceof ParseError) return;
    throw error;
  }
  if (expression.op !== '*') return;
  const [left, right] = expression.args.map((operand) => {
    if (operand.op !== '.' || operand.args[0].op !== 'id') return;
    const binding = rule.bindings[operand.args[0].args];
    if (
      !binding ||
      !('ref' in binding) ||
      binding.ref !== entityId ||
      binding.cardinality === 'many'
    )
      return;
    return fields.find(({ name }) => name === operand.args[1]);
  });
  if (
    !left ||
    !right ||
    !Number.isSafeInteger(left.rawValue) ||
    !Number.isSafeInteger(right.rawValue)
  )
    return;
  if (Number(left.rawValue) * Number(right.rawValue) !== result.rawValue)
    return;
  if (result.unit && left.unit !== result.unit && right.unit !== result.unit)
    return;
  return `${result.label} = ${left.value} × ${right.value} = ${result.value}`;
}

/** A raw document number identifies a receipt only until it has two preceding matches. */
export function storyDocumentReferences(
  ordered: readonly FlowStepTrace[],
  exact: ReadonlyMap<string, FlowStepTrace> = new Map(
    ordered.map((step) => [step.ref, step]),
  ),
) {
  const byNumber = new Map<
    string,
    { first: FlowStepTrace; duplicate?: number }
  >();
  for (const step of ordered) {
    for (const number of new Set([step.values.id, step.values.ref])) {
      if (typeof number !== 'string' || !number) continue;
      const entry = byNumber.get(number);
      if (entry) entry.duplicate ??= step.sequence;
      else byNumber.set(number, { first: step });
    }
  }
  return (step: FlowStepTrace, ref: string): string | undefined => {
    let linked = exact.get(ref);
    if (!linked) {
      const entry = byNumber.get(ref);
      if (
        entry &&
        (entry.duplicate === undefined || entry.duplicate >= step.sequence)
      )
        linked = entry.first;
    }
    return linked && linked.sequence < step.sequence
      ? `《${linked.entityLabel}》`
      : undefined;
  };
}

export function storyReceiptValue(
  value: unknown,
  attribute: AttributeAST | undefined,
  name: string,
  origin: DocumentCardField['origin'],
  graph?: DomainGraph,
  referenceLabel?: (ref: string) => string | undefined,
): string {
  if (value === null) return '空值（null）';
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (
    attribute?.valueType === 'money' ||
    attribute?.valueType === 'int' ||
    attribute?.valueType === 'uint'
  ) {
    const money = formatBusinessQuantity(attribute, value, 'symbol');
    if (money) return money;
  }
  if (Array.isArray(value))
    return value
      .map((item: unknown) =>
        storyReceiptValue(item, attribute, name, origin, graph, referenceLabel),
      )
      .join('、');
  if (typeof value !== 'string') return compactCanonicalJson(value);
  // A carried-over scalar is the recorded value, even if it resembles a document reference.
  if (origin === 'referenced') return businessDate(value) ?? value;
  return businessTextValue(
    value,
    attribute ?? { name, valueType: 'dynamic' },
    graph,
    referenceLabel,
  );
}

function storyDocumentFields(
  step: FlowStepTrace,
  graph: DomainGraph | undefined,
  referenceLabel?: (ref: string) => string | undefined,
  sourceOf?: (ref: string) => StoryReceiptSource | undefined,
  trailFor?: BuildStoryDocumentContext['trailFor'],
) {
  const entity = graph?.getEntity(step.entityId);
  const attributes = new Map(
    entity?.attributes?.map((attribute) => [attribute.name, attribute]),
  );
  const priority = (name: string): number => {
    const attribute = attributes.get(name);
    if (attribute?.timeRole)
      return { start: 2, deadline: 3, occurrence: 4 }[attribute.timeRole];
    if (attribute?.valueType === 'timestamp' || attribute?.valueType === 'date')
      return 4;
    const value = step.values[name];
    if (
      isReferenceField(name, attribute?.valueType) ||
      (typeof value === 'string' &&
        value.includes('#') &&
        referenceLabel?.(value))
    )
      return 1;
    if (
      attribute?.keyData ||
      ['money', 'int', 'uint', 'decimal', 'double', 'enum'].includes(
        attribute?.valueType ?? '',
      )
    )
      return 0;
    return 5;
  };
  const consumed = new Set<string>();
  const derivationOrder = new Map<string, number>();
  const stages = new Map<string, string | null>();
  for (const [name, evidence] of Object.entries(step.receiptFields ?? {})) {
    if (evidence.kind !== 'derivation') continue;
    derivationOrder.set(name, derivationOrder.size);
    if (evidence.expressionKey) {
      stages.set(
        evidence.expressionKey,
        stages.has(evidence.expressionKey) ? null : name,
      );
    }
    for (const { ref, attribute } of evidence.operands)
      if (ref === step.ref) consumed.add(attribute);
  }

  const sourceAt = (
    ref: string,
    entityRef: string,
  ): StoryReceiptSource | undefined => {
    if (ref === step.ref) return undefined;
    const receipt = sourceOf?.(ref);
    if (receipt) return receipt;
    const provider = graph?.getEntity(entityRef);
    return provider ? { title: provider.label } : undefined;
  };
  const submittedFields: DocumentCardField[] = [];
  const systemFields: DocumentCardField[] = [];
  const names = Object.keys(step.values)
    .filter((name) => name !== 'id' && name !== 'ref')
    .sort()
    .sort((a, b) => priority(a) - priority(b));
  for (const name of names) {
    const attribute = attributes.get(name);
    const provenance = fieldProvenance(entity, attribute, graph);
    const rawValue = step.values[name];
    const emphasis = fieldEmphasis(name, attribute, rawValue);
    const value = storyReceiptValue(
      rawValue,
      attribute,
      name,
      provenance.origin,
      graph,
      referenceLabel,
    );
    const display = receiptFieldValue(attribute, rawValue, value);
    // Older models may link a prior step by ID without declaring an explicit source.
    const references = Array.isArray(rawValue) ? rawValue : [rawValue];
    const linksPriorStep =
      provenance.origin === 'submitted' &&
      references.length > 0 &&
      references.every(
        (ref) =>
          typeof ref === 'string' &&
          (isReferenceField(name, attribute?.valueType) || ref.includes('#')) &&
          referenceLabel?.(ref),
      );
    const explicitInternal =
      isReferenceField(name, attribute?.valueType) &&
      /(?:内部|实例)(?:编号|标识|\s*ID)/iu.test(attribute?.label ?? '');
    const internalIdentifier =
      !linksPriorStep &&
      (explicitInternal ||
        references.some(
          (value) => typeof value === 'string' && internalIdentifierText(value),
        ));
    const isMoney =
      attribute?.valueType === 'money' ||
      display.unit === '人民币分（凭证以元展示）';
    const evidence = step.receiptFields?.[name];
    let source: DocumentCardField['source'];
    let derivation: DocumentCardField['derivation'];
    if (evidence?.kind === 'reference') {
      const { ref, entityRef, attribute } = evidence.source;
      const receipt = sourceAt(ref, entityRef);
      const fieldLabel = graph?.attribute(entityRef, attribute)?.label;
      if (receipt) source = { ...receipt, fieldLabel };
    } else if (linksPriorStep && references.length === 1) {
      source = sourceOf?.(String(references[0]));
    } else if (evidence?.kind === 'derivation') {
      const rule = graph?.getRule(evidence.ruleRef);
      if (rule) {
        const operands = evidence.operands.flatMap(
          ({ ref, entityRef, attribute, binding, value, included }) => {
            const field = graph?.attribute(entityRef, attribute);
            if (
              !field ||
              isReferenceField(attribute, field.valueType) ||
              (typeof value === 'string' && internalIdentifierText(value))
            )
              return [];
            const shown = receiptFieldValue(
              field,
              value,
              storyReceiptValue(
                value,
                field,
                attribute,
                'derived',
                graph,
                referenceLabel,
              ),
            );
            const minor =
              field.valueType === 'money' &&
              value &&
              typeof value === 'object' &&
              'minorUnits' in value
                ? value.minorUnits
                : undefined;
            const rawNumber =
              typeof value === 'number' && Number.isFinite(value)
                ? String(value)
                : undefined;
            const minorUnits =
              rawNumber && shown.unit === '人民币分（凭证以元展示）'
                ? `${rawNumber} 分`
                : undefined;
            const rate =
              typeof value === 'number' && /万分比|基点/u.test(field.meaning)
                ? `${value} 基点（${value / 100}%）`
                : typeof value === 'number' && /[%％]/u.test(field.label)
                  ? `${value}%`
                  : undefined;
            return [
              {
                binding,
                attribute,
                rawNumber,
                minor,
                presentation: {
                  label: field.label,
                  value: rate ?? shown.value,
                  inputValue: minorUnits,
                  source: sourceAt(ref, entityRef),
                  included,
                },
              },
            ];
          },
        );
        const operand = (binding: string, attribute: string) => {
          let found: (typeof operands)[number] | undefined;
          for (const value of operands) {
            if (value.binding !== binding || value.attribute !== attribute)
              continue;
            if (found) return;
            found = value;
          }
          return found;
        };
        const fieldLabel = (
          binding: string,
          attribute: string,
          member?: string,
        ) => {
          const bound = rule.bindings[binding];
          if (!bound || !('ref' in bound)) return undefined;
          const label =
            graph?.attribute(bound.ref, attribute)?.label ??
            operand(binding, attribute)?.presentation.label;
          return label && member === 'currency' ? `${label}币种` : label;
        };
        const stageFor = (key: string) => {
          const stage = stages.get(key);
          if (!stage) return undefined;
          const reference = step.receiptFields?.[stage];
          if (reference?.kind !== 'derivation') return undefined;
          const sameInputs = reference.operands.every((expected) =>
            evidence.operands.some(
              (actual) =>
                actual.ref === expected.ref &&
                actual.binding === expected.binding &&
                actual.attribute === expected.attribute &&
                actual.value === expected.value &&
                actual.included === expected.included,
            ),
          );
          return sameInputs ? stage : undefined;
        };
        const dependencies = new Set(
          evidence.operands.flatMap(({ ref, attribute }) =>
            ref === step.ref &&
            derivationOrder.has(attribute) &&
            attribute !== name
              ? [attribute]
              : [],
          ),
        );
        const formula = storyReceiptFormula(
          rule.expression,
          fieldLabel,
          (key) => {
            const stage = stageFor(key);
            if (stage) dependencies.add(stage);
            return stage ? attributes.get(stage)?.label : undefined;
          },
        );
        const numericFormula =
          formula &&
          storyReceiptFormula(
            rule.expression,
            (binding, attribute, member) => {
              const input = operand(binding, attribute);
              return member === 'minorUnits' && typeof input?.minor === 'number'
                ? String(input.minor)
                : input?.rawNumber;
            },
            (key) => {
              const stage = stageFor(key);
              const amount = stage && step.values[stage];
              return amount &&
                typeof amount === 'object' &&
                'minorUnits' in amount &&
                typeof amount.minorUnits === 'number'
                ? String(amount.minorUnits)
                : undefined;
            },
          );
        const filter =
          operands.some(
            ({ presentation }) => presentation.included !== undefined,
          ) && receiptFilterLabel(rule.expression, fieldLabel);
        derivation = {
          order: derivationOrder.get(name)!,
          dependsOn: [...dependencies],
          ruleLabel: rule.label,
          ruleDescription: rule.description,
          ...(formula && { formula }),
          ...(numericFormula && { numericFormula }),
          ...(filter && { filter }),
          operands: operands.map(({ presentation }) => presentation),
          ...(consumed.has(name) && { consumedByDerivation: true }),
        };
      }
    }
    const fields =
      provenance.origin === 'submitted' ? submittedFields : systemFields;
    const field: DocumentCardField = {
      name,
      label: attribute?.label ?? name,
      rawValue,
      ...display,
      ...provenance,
      ...(linksPriorStep && { isReference: true }),
      ...(internalIdentifier && { internalIdentifier: true }),
      ...(isMoney && { isMoney: true }),
      ...(emphasis && { emphasis }),
      ...(source && { source }),
      ...(derivation && { derivation }),
    };
    const trail = trailFor?.(field);
    if (trail)
      Object.defineProperty(field, 'trail', { enumerable: true, get: trail });
    fields.push(field);
  }
  return { submittedFields, systemFields, attributes };
}

/** The verified receipt equation depends only on compiled numeric fields, not document links. */
export function compiledStoryDocumentCalculation(
  step: FlowStepTrace,
  graph: DomainGraph | undefined,
  {
    fields,
    referenceLabel,
  }: {
    fields?: {
      submittedFields: readonly DocumentCardField[];
      systemFields: readonly DocumentCardField[];
      attributes: ReadonlyMap<string, AttributeAST>;
    };
    referenceLabel?: (step: FlowStepTrace, ref: string) => string | undefined;
  },
): string | undefined {
  if (step.acceptanceStatus !== 'compiled' || !graph) return undefined;
  if (
    !fields &&
    !graph
      .attributesOf(step.entityId)
      .some(
        ({ name, derivedByRuleRef }) =>
          derivedByRuleRef && Number.isSafeInteger(step.values[name]),
      )
  )
    return undefined;
  const { systemFields, submittedFields, attributes } =
    fields ??
    storyDocumentFields(
      step,
      graph,
      referenceLabel && ((ref) => referenceLabel(step, ref)),
    );
  const derived = systemFields.find(({ origin }) => origin === 'derived');
  const ruleId = derived && attributes.get(derived.name)?.derivedByRuleRef;
  if (!derived || !ruleId) return undefined;
  return receiptCalculation(
    graph.getRule(ruleId),
    step.entityId,
    derived,
    submittedFields,
  );
}

export function completedStoryDocumentStatus(
  verb: string,
  isBreach: boolean,
): string {
  const completed = verb.startsWith('已') ? verb : `已${verb}`;
  return isBreach ? `${completed} · 违约处置` : completed;
}

export const buildStoryDocument = (
  step: FlowStepTrace,
  graph: DomainGraph | undefined,
  referenceLabel: (ref: string) => string | undefined,
  { actorLabel, verb, isBreach, sourceOf, trailFor }: BuildStoryDocumentContext,
): StoryDocumentCard => {
  const fields = storyDocumentFields(
    step,
    graph,
    referenceLabel,
    sourceOf,
    trailFor,
  );
  const { submittedFields, systemFields } = fields;
  const calculation =
    step.acceptanceStatus === 'compiled'
      ? compiledStoryDocumentCalculation(step, graph, { fields })
      : undefined;
  const referenceCode = documentReferenceOf(step);
  const { referenceCode: businessReferenceCode } = storyReceiptSourceOf(step);
  const instanceIdentifier = step.values.id;
  const sources =
    sourceOf &&
    [...new Set(step.basedOn)].flatMap((ref) => {
      const source = sourceOf(ref);
      return source ? [source] : [];
    });
  return {
    title: step.entityLabel,
    ...(calculation && { calculation }),
    ...(referenceCode && { referenceCode }),
    ...(businessReferenceCode && { businessReferenceCode }),
    ...(typeof instanceIdentifier === 'string' &&
      instanceIdentifier.trim() &&
      instanceIdentifier !== referenceCode && { instanceIdentifier }),
    ...(sources?.length && { sources }),
    statusLabel: completedStoryDocumentStatus(verb, isBreach),
    isBreach,
    ...(actorLabel &&
      actorLabel !== '经办方待明确' && { submittedBy: `${actorLabel}填报` }),
    submittedFields,
    systemFields,
  };
};
