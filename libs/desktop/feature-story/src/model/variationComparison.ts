import {
  receiptCalculation,
  storyProjectionStepKey,
  type DocumentCardField,
  type FlowScenarioTrace,
  type StoryScene,
  type VariationAlignmentRow,
} from '@evidence/model-core';
import type { DeliveryCandidateRoute } from '@evidence/desktop-contracts/delivery';
import { equalJsonData, type DomainModelDocument } from '@evidence/schema';

export type VariationComparisonSide = 'base' | 'variant';
export type VariationComparisonClass =
  | 'changed'
  | 'shared'
  | 'single'
  | 'unverified';
export type VariationComparisonFilter =
  | 'all'
  | Exclude<VariationComparisonClass, 'unverified'>;

type Route = Pick<
  DeliveryCandidateRoute,
  'id' | 'method' | 'path' | 'operationId'
>;

export interface VariationComparisonBinding {
  readonly flowId: string;
  readonly stepRef: string;
  readonly route: Route;
}

interface StepTarget {
  readonly flowId: string;
  readonly stepRef: string;
}

export interface VariationComparisonSelection {
  readonly rowKey: string;
  readonly side: VariationComparisonSide;
  readonly fieldName?: string;
  readonly action?: 'glossary';
}

export interface VariationComparisonRestoreState {
  readonly baseStoryId: string;
  readonly variantStoryId: string;
  readonly filter: VariationComparisonFilter;
  readonly engineering: boolean;
  readonly expandedRowKeys: readonly string[];
  readonly expandedSystemRowKeys: readonly string[];
  readonly selected: VariationComparisonSelection;
  readonly scroll: {
    readonly rowKey: string;
    readonly offset: number;
    readonly left?: number;
  };
}

export interface VariationComparisonVisitTarget extends StepTarget {
  readonly side: VariationComparisonSide;
  readonly fieldName?: string;
  readonly variantStoryId: string;
  readonly restoreState: VariationComparisonRestoreState;
}

type FieldDifference =
  | 'presence'
  | 'example'
  | 'value'
  | 'display'
  | 'origin'
  | 'reference'
  | 'unit'
  | 'definition';
type RowReason =
  | 'responsibility'
  | 'agreement'
  | 'fields'
  | 'rules'
  | 'operation';

interface ComparedField {
  readonly field?: DocumentCardField;
  readonly status: 'recorded' | 'unprovided' | 'missing';
  readonly canVisit: boolean;
  readonly canViewConcept: boolean;
}

export interface VariationComparisonField {
  readonly key: string;
  readonly name: string;
  readonly label: string;
  readonly group: 'submitted' | 'system';
  readonly differences: readonly FieldDifference[];
  readonly base?: ComparedField;
  readonly variant?: ComparedField;
}

interface ComparedStep {
  readonly scene: StoryScene;
  readonly calculation?: string;
  readonly stepRef: string;
  readonly target?: StepTarget;
  readonly conceptEntityId?: string;
  readonly route?: Route;
  readonly technicalName?: string;
}

export interface VariationComparisonRow {
  readonly key: string;
  readonly kind: VariationAlignmentRow['kind'];
  readonly classification: VariationComparisonClass;
  readonly incomplete: boolean;
  readonly reasons: readonly RowReason[];
  readonly fields: readonly VariationComparisonField[];
  readonly base?: ComparedStep;
  readonly variant?: ComparedStep;
}

const fieldKey = (entityId: string, fieldName: string) =>
  JSON.stringify([entityId, fieldName]);
const stepKey = (flowId: string, stepRef: string) =>
  JSON.stringify([flowId, stepRef]);

function groupByKey<T>(items: readonly T[], keyOf: (item: T) => string) {
  const grouped = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = grouped.get(key);
    if (group) group.push(item);
    else grouped.set(key, [item]);
  }
  return grouped;
}

const rulesOf = (scene: StoryScene) =>
  scene.engineeringXRay?.rules
    .map(({ id, kind, expression }) => ({
      id,
      kind,
      expression: expression.trim(),
    }))
    .sort((a, b) => a.id.localeCompare(b.id));

function fieldDifferences(
  left: ComparedField,
  right: ComparedField,
  definitionChanged: boolean,
): FieldDifference[] {
  const differences: FieldDifference[] = [];
  if ((left.status === 'missing') !== (right.status === 'missing'))
    differences.push('presence');
  else if (left.status !== right.status) differences.push('example');
  if (definitionChanged) differences.push('definition');
  const a = left.field;
  const b = right.field;
  if (left.status !== 'recorded' || right.status !== 'recorded' || !a || !b)
    return differences;
  const hasRawValues = a.rawValue !== undefined && b.rawValue !== undefined;
  const differentValues =
    hasRawValues && !equalJsonData(a.rawValue, b.rawValue);
  if (differentValues) differences.push('value');
  if (!hasRawValues && a.value !== b.value) differences.push('display');
  if (a.origin !== b.origin) differences.push('origin');
  if (
    a.isReference !== b.isReference ||
    (differentValues && (a.isReference || b.isReference))
  )
    differences.push('reference');
  if (a.unit !== b.unit) differences.push('unit');
  return differences;
}

function roleIds(scene: StoryScene) {
  const { actor, recipient, workObject } = scene.activity;
  return [
    actor.roleId,
    recipient?.roleId,
    workObject.playedRoles.map(({ roleId }) => roleId).sort(),
  ];
}

function agreement(scene: StoryScene, flow: FlowScenarioTrace) {
  const { workObject, verb, fulfillment } = scene.activity;
  const { expectation } = scene;
  return {
    credential: workObject.entityId,
    kind: workObject.entityKind,
    verb,
    breach: scene.documentCard.isBreach,
    phase: fulfillment?.phase,
    // Request sequence numbers are local to the trace. Compare the modeled
    // obligation and its credential, not the position or the example deadline.
    requests: fulfillment?.requests
      .map(({ action, viaRole, rightHolder, obligor, stepIndex }) =>
        JSON.stringify([
          flow.steps.find(({ sequence }) => sequence === stepIndex)?.entityId,
          action,
          viaRole?.roleId,
          rightHolder?.roleId,
          obligor?.roleId,
        ]),
      )
      .sort(),
    expectation: expectation && [
      expectation.assignedToRoleLabel,
      expectation.expectedWorkObject,
    ],
  };
}

export function projectVariationComparison({
  rows,
  baseFlow,
  variantFlow,
  document,
  bindings,
}: {
  rows: readonly VariationAlignmentRow[];
  baseFlow: FlowScenarioTrace;
  variantFlow: FlowScenarioTrace;
  document: DomainModelDocument;
  bindings: readonly VariationComparisonBinding[];
}): VariationComparisonRow[] {
  const entities = new Map(
    document.entities.map((entity) => [entity.id, entity]),
  );
  const routes = groupByKey(bindings, (binding) =>
    stepKey(binding.flowId, binding.stepRef),
  );

  const prepare = (scene: StoryScene | undefined, flow: FlowScenarioTrace) => {
    if (!scene) return undefined;
    const stepRef = storyProjectionStepKey(scene);
    const matches = flow.steps.filter(({ ref }) => ref === stepRef);
    const step =
      matches.length === 1 &&
      matches[0]?.storyId === scene.storyId &&
      matches[0].stepId === scene.stepId &&
      matches[0].entityId === scene.activity.workObject.entityId &&
      matches[0].stepHash === scene.stepHash
        ? matches[0]
        : undefined;
    const bound = routes.get(stepKey(flow.flowId, stepRef));
    const entity = entities.get(scene.activity.workObject.entityId);
    const attributes = entity?.attributes ?? [];
    const fields = [
      ...scene.documentCard.submittedFields,
      ...scene.documentCard.systemFields,
    ];
    const derived = scene.documentCard.systemFields.find(
      ({ origin }) => origin === 'derived',
    );
    const ruleRef =
      derived &&
      attributes.find(({ name }) => name === derived.name)?.derivedByRuleRef;
    const calculation =
      scene.documentCard.calculation ??
      (step && derived && ruleRef
        ? receiptCalculation(
            document.rules.find(({ id }) => id === ruleRef),
            step.entityId,
            derived,
            scene.documentCard.submittedFields,
          )
        : undefined);
    return {
      side: {
        scene,
        ...(calculation && { calculation }),
        stepRef,
        target: step && { flowId: flow.flowId, stepRef },
        conceptEntityId: step && scene.stepRef ? entity?.id : undefined,
        route: step && bound?.length === 1 ? bound[0]?.route : undefined,
        technicalName: entity?.key,
      },
      step,
      fields: groupByKey(fields, ({ name }) =>
        fieldKey(scene.activity.workObject.entityId, name),
      ),
      declaredFields: new Set(
        attributes.map(({ name }) =>
          fieldKey(scene.activity.workObject.entityId, name),
        ),
      ),
    };
  };

  type Prepared = NonNullable<ReturnType<typeof prepare>>;
  const compareField = (
    record: Prepared | undefined,
    key: string,
  ): ComparedField | undefined => {
    if (!record) return undefined;
    const fields = record.fields.get(key);
    const field = fields?.[0];
    const traceValue =
      field && record.step && Object.hasOwn(record.step.values, field.name)
        ? record.step.values[field.name]
        : undefined;
    const hasExample =
      field &&
      (field.rawValue !== undefined ||
        field.value !== '' ||
        traceValue !== undefined);
    return {
      field,
      status: hasExample
        ? 'recorded'
        : field || record.declaredFields.has(key)
          ? 'unprovided'
          : 'missing',
      canViewConcept:
        !!record.side.conceptEntityId &&
        fields?.length === 1 &&
        record.declaredFields.has(key),
      canVisit:
        fields?.length === 1 &&
        traceValue !== undefined &&
        !!field &&
        (field.rawValue === undefined ||
          equalJsonData(traceValue, field.rawValue)),
    };
  };

  return rows.map(({ base, variant, kind }) => {
    const left = prepare(base, baseFlow);
    const right = prepare(variant, variantFlow);
    const a = left?.side;
    const b = right?.side;
    const key = JSON.stringify([
      baseFlow.flowId,
      variantFlow.flowId,
      a?.stepRef ?? null,
      b?.stepRef ?? null,
    ]);
    const fieldKeys = new Set([
      ...(left?.fields.keys() ?? []),
      ...(right?.fields.keys() ?? []),
    ]);
    const baseDerived = base?.engineeringXRay?.derived;
    const variantDerived = variant?.engineeringXRay?.derived;
    const sameCredential =
      base?.activity.workObject.entityId ===
      variant?.activity.workObject.entityId;
    const fields = Array.from(fieldKeys, (key): VariationComparisonField => {
      const base = compareField(left, key);
      const variant = compareField(right, key);
      const field = (base?.field ?? variant?.field)!;
      const definitionChanged =
        sameCredential &&
        !!baseDerived &&
        !!variantDerived &&
        baseDerived.includes(field.name) !==
          variantDerived.includes(field.name);
      return {
        key,
        name: field.name,
        label: field.label,
        group: [base?.field, variant?.field].some(
          (item) => item && item.origin !== 'submitted',
        )
          ? 'system'
          : 'submitted',
        differences:
          base && variant
            ? fieldDifferences(base, variant, definitionChanged)
            : [],
        base,
        variant,
      };
    });
    const shared = { key, kind, fields, base: a, variant: b };
    if (!base || !variant || !a || !b || !left || !right)
      return {
        ...shared,
        classification: 'single',
        reasons: [],
        incomplete: false,
      };
    const reasons: RowReason[] = [];
    if (!equalJsonData(roleIds(base), roleIds(variant)))
      reasons.push('responsibility');
    if (
      !equalJsonData(agreement(base, baseFlow), agreement(variant, variantFlow))
    )
      reasons.push('agreement');
    if (
      fields.some(
        ({ differences }) =>
          differences.includes('origin') || differences.includes('definition'),
      )
    )
      reasons.push('fields');
    const baseRules = rulesOf(base);
    const variantRules = rulesOf(variant);
    if (baseRules && variantRules && !equalJsonData(baseRules, variantRules))
      reasons.push('rules');
    if (a.route && b.route && !equalJsonData(a.route, b.route))
      reasons.push('operation');
    const incomplete = !(
      a.target &&
      b.target &&
      a.route &&
      b.route &&
      a.technicalName &&
      b.technicalName &&
      baseRules &&
      variantRules
    );
    return {
      ...shared,
      classification: reasons.length
        ? 'changed'
        : incomplete
          ? 'unverified'
          : 'shared',
      incomplete,
      reasons,
    };
  });
}
