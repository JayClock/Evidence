import {
  compareText,
  equalJsonData,
  groupDefinedBy,
  type DomainModelDocument,
} from '@evidence/schema';
import { semanticTermKey } from '../model/semanticResult.js';
import { receiptCalculation } from '../story/storyDocument.js';
import { storyProjectionStepKey } from '../story/storyProjectionDiff.js';
import type { DocumentCardField, StoryScene } from '../story/types.js';
import {
  indexStoryFlowSteps,
  indexStorySteps,
  storyLocationKey,
  uniqueMatch,
} from '../trace/storyLocations.js';
import type { FlowScenarioTrace, FlowStepTrace } from '../trace/types.js';
import type { VariationAlignmentRow } from './variationAlignment.js';

export type VariationComparisonClass =
  | 'changed'
  | 'shared'
  | 'single'
  | 'unverified';
type Route = { id: string; method: string; path: string; operationId: string };

export interface VariationComparisonBinding {
  readonly flowId: string;
  readonly stepRef: string;
  readonly route: Route;
}

interface StepTarget {
  readonly flowId: string;
  readonly stepRef: string;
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

const fieldKey = (entityId: string, attribute: string) =>
  semanticTermKey({ kind: 'field', entityId, attribute });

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

function compareRequest(
  left: readonly (string | undefined)[],
  right: readonly (string | undefined)[],
) {
  for (const [index, value] of left.entries()) {
    const result = compareText(value ?? '', right[index] ?? '');
    if (result) return result;
  }
  return 0;
}

function agreement(
  scene: StoryScene,
  steps: ReadonlyMap<number, readonly FlowStepTrace[]>,
) {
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
      .map(({ action, viaRole, rightHolder, obligor, stepIndex }) => {
        const entityId = uniqueMatch(steps.get(stepIndex))?.entityId;
        const keys = [
          entityId,
          action,
          viaRole?.roleId,
          rightHolder?.roleId,
          obligor?.roleId,
        ];
        return keys;
      })
      .sort(compareRequest),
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
  const rules = new Map(document.rules.map((rule) => [rule.id, rule]));
  const routes = groupDefinedBy(bindings, ({ flowId, stepRef }) =>
    storyLocationKey(flowId, stepRef),
  );
  const baseSteps = indexStorySteps(baseFlow.steps);
  const variantSteps = indexStorySteps(variantFlow.steps);
  const baseSequences = groupDefinedBy(
    baseFlow.steps,
    ({ sequence }) => sequence,
  );
  const variantSequences = groupDefinedBy(
    variantFlow.steps,
    ({ sequence }) => sequence,
  );

  const prepare = (
    scene: StoryScene | undefined,
    flow: FlowScenarioTrace,
    steps: ReturnType<typeof indexStorySteps<FlowStepTrace>>,
  ) => {
    if (!scene) return undefined;
    const stepRef = storyProjectionStepKey(scene);
    const match = uniqueMatch(steps.get(stepRef));
    const step =
      match &&
      match.storyId === scene.storyId &&
      match.stepId === scene.stepId &&
      match.entityId === scene.activity.workObject.entityId &&
      match.stepHash === scene.stepHash
        ? match
        : undefined;
    const bound = routes.get(storyLocationKey(flow.flowId, stepRef));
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
            rules.get(ruleRef),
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
      fields: groupDefinedBy(fields, ({ name }) =>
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
    const left = prepare(base, baseFlow, baseSteps);
    const right = prepare(variant, variantFlow, variantSteps);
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
      !equalJsonData(
        agreement(base, baseSequences),
        agreement(variant, variantSequences),
      )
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

/** Resolve only the two selected flows' bindings, by expanded step and route ID. */
export function variationRouteBindings(
  flowIds: readonly string[],
  flows: readonly {
    storyId: string;
    steps: readonly {
      ref: string;
      routeId: string | null;
      bindingError?: string;
    }[];
  }[],
  routes: readonly Route[],
): VariationComparisonBinding[] {
  const { byStep } = indexStoryFlowSteps(
    flows.filter(({ storyId }) => flowIds.includes(storyId)),
    ({ storyId }) => storyId,
  );
  const byRoute = groupDefinedBy(routes, ({ id }) => id);
  const bindings: VariationComparisonBinding[] = [];
  for (const [flowId, steps] of byStep) {
    for (const [stepRef, matches] of steps) {
      const step = uniqueMatch(matches);
      const route =
        step?.routeId && !step.bindingError
          ? uniqueMatch(byRoute.get(step.routeId))
          : undefined;
      if (route) {
        const { id, method, path, operationId } = route;
        bindings.push({
          flowId,
          stepRef,
          route: { id, method, path, operationId },
        });
      }
    }
  }
  return bindings;
}
