import {
  alignStoryVariations,
  createDomainGraph,
  indexStorySteps,
  matchesRuleBinding,
  projectVariationComparison,
  storyProjectionStepKey,
  summarizeStoryReceiptFields,
  uniqueMatch,
  type BusinessStoryProjection,
  type DocumentCardField,
  type FlowScenarioTrace,
  type FlowStepTrace,
  type StoryScene,
  type VariationComparisonClass,
  type VariationComparisonRow,
} from '@evidence/model-core';
import {
  equalJsonData,
  groupDefinedBy,
  type DomainModelDocument,
  type RuleAST,
} from '@evidence/schema';

export type VariationComparisonSide = 'base' | 'variant';
export type VariationComparisonFilter =
  | 'all'
  | 'differences'
  | Exclude<VariationComparisonClass, 'unverified'>;

interface StepTarget {
  readonly flowId: string;
  readonly stepRef: string;
}

export interface VariationComparisonSelection {
  readonly rowKey: string;
  readonly side: VariationComparisonSide;
  readonly fieldName?: string;
  readonly action?: 'glossary';
  readonly sourceStepRef?: string;
  readonly sourceFieldName?: string;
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

export interface ComparisonSource extends StepTarget {
  readonly purpose: string;
  readonly label: string;
  readonly fieldName?: string;
  readonly fieldLabel?: string;
}

type ComparisonRule = Pick<RuleAST, 'id' | 'label' | 'expression'>;
type CoreField = VariationComparisonRow['fields'][number];
type CoreStep = NonNullable<VariationComparisonRow['base']>;

type ComparedField = NonNullable<CoreField['base']> & {
  readonly sources: readonly ComparisonSource[];
  readonly rule?: ComparisonRule;
};

export type BusinessComparisonField = Omit<CoreField, 'base' | 'variant'> & {
  readonly base?: ComparedField;
  readonly variant?: ComparedField;
};

type ComparedStep = CoreStep & {
  readonly sources: readonly ComparisonSource[];
  readonly result?: DocumentCardField;
};

export type BusinessComparisonRow = Omit<
  VariationComparisonRow,
  'base' | 'variant' | 'fields'
> & {
  readonly base?: ComparedStep;
  readonly variant?: ComparedStep;
  readonly fields: readonly BusinessComparisonField[];
  readonly hasDifferences: boolean;
  readonly roleChanged: boolean;
  readonly credentialChanged: boolean;
  readonly sourceChanged: boolean;
  readonly resultChanged: boolean;
};

function alignBusinessSteps(
  base: BusinessStoryProjection,
  variant: BusinessStoryProjection,
  baseFlow: FlowScenarioTrace,
  variantFlow: FlowScenarioTrace,
) {
  const strongAlignment = alignStoryVariations(base, variant);
  type Alignment = (typeof strongAlignment)[number];
  const keyedScenes = (
    projection: BusinessStoryProjection,
    flow: FlowScenarioTrace,
  ) => {
    const steps = indexStorySteps(flow.steps);
    return projection.scenes.map((scene) => {
      const { workObject, verb, fulfillment } = scene.activity;
      const step = uniqueMatch(steps.get(storyProjectionStepKey(scene)));
      const context = step?.contextRef ?? flow.primaryContextRef;
      return {
        scene,
        credential: JSON.stringify([
          workObject.entityId,
          verb,
          fulfillment?.phase,
        ]),
        purpose:
          context &&
          JSON.stringify([
            context,
            scene.stepId,
            workObject.entityKind,
            verb,
            fulfillment?.phase,
          ]),
      };
    });
  };
  const baseKeys = keyedScenes(base, baseFlow);
  const variantKeys = keyedScenes(variant, variantFlow);
  const pairs = new Map<StoryScene, StoryScene>();
  const used = new Set<StoryScene>();
  for (const key of ['credential', 'purpose'] as const) {
    const left = groupDefinedBy(baseKeys, (entry) => entry[key]);
    const right = groupDefinedBy(variantKeys, (entry) => entry[key]);
    for (const [id, candidates] of left) {
      const a = uniqueMatch(candidates)?.scene;
      const b = uniqueMatch(right.get(id))?.scene;
      if (a && b && !pairs.has(a) && !used.has(b)) {
        pairs.set(a, b);
        used.add(b);
      }
    }
  }

  const rows: Alignment[] = [];
  let left: StoryScene[] = [];
  let right: StoryScene[] = [];
  // Keep trusted anchors from the model projection. Match unique business
  // purposes inside each gap while preserving both stories' execution order.
  const flush = () => {
    const rightIndexes = new Map(right.map((scene, index) => [scene, index]));
    const matched = left.flatMap((scene, index) => {
      const target = pairs.get(scene);
      const other = target && rightIndexes.get(target);
      return other === undefined ? [] : [{ left: index, right: other }];
    });
    const chains: number[] = [];
    const previous: (number | undefined)[] = [];
    for (const [index, match] of matched.entries()) {
      let slot = 0;
      while (
        slot < chains.length &&
        matched[chains[slot]!]!.right < match.right
      )
        slot++;
      previous[index] = slot > 0 ? chains[slot - 1] : undefined;
      chains[slot] = index;
    }
    const anchors: typeof matched = [];
    for (
      let index = chains.at(-1);
      index !== undefined;
      index = previous[index]
    )
      anchors.push(matched[index]!);
    let i = 0;
    let j = 0;
    const emitFork = (endLeft: number, endRight: number) => {
      while (i < endLeft)
        rows.push({ kind: 'variation_fork', base: left[i++] });
      while (j < endRight)
        rows.push({ kind: 'variation_fork', variant: right[j++] });
    };
    for (const match of anchors.reverse()) {
      emitFork(match.left, match.right);
      rows.push({ kind: 'shared_core', base: left[i++], variant: right[j++] });
    }
    emitFork(left.length, right.length);
    left = [];
    right = [];
  };
  for (const row of strongAlignment) {
    if (row.base && row.variant) {
      flush();
      rows.push(row);
    } else if (row.base) {
      left.push(row.base);
    } else if (row.variant) {
      right.push(row.variant);
    }
  }
  flush();
  return rows;
}

function roleIdentity(scene: StoryScene) {
  const { actor, recipient, workObject, fulfillment } = scene.activity;
  const role = (item: typeof recipient) =>
    item && [item.roleId, item.parties.map(({ partyId }) => partyId).sort()];
  return [
    role(actor),
    role(recipient),
    workObject.playedRoles.map(({ roleId }) => roleId).sort(),
    fulfillment?.requests
      .map(({ viaRole, rightHolder, obligor }) =>
        JSON.stringify([viaRole?.roleId, role(rightHolder), role(obligor)]),
      )
      .sort(),
  ];
}

function sourceKeys(sources: readonly ComparisonSource[]) {
  return sources
    .map(({ purpose, fieldName }) => JSON.stringify([purpose, fieldName]))
    .sort();
}

const resultIdentity = ({ scene, calculation, result }: ComparedStep) => {
  const card = scene.documentCard;
  return [
    card.statusLabel,
    card.isBreach,
    calculation,
    scene.acceptanceStatus,
    result && [
      result.name,
      result.rawValue === undefined ? result.value : result.rawValue,
    ],
    card.businessChanges?.map(({ entityRef, field, before, after }) => [
      entityRef,
      field,
      before,
      after,
    ]),
  ];
};

export function projectBusinessVariationComparison({
  base,
  variant,
  baseFlow,
  variantFlow,
  document,
  bindings,
}: {
  base: BusinessStoryProjection;
  variant: BusinessStoryProjection;
  baseFlow: FlowScenarioTrace;
  variantFlow: FlowScenarioTrace;
  document: DomainModelDocument;
  bindings: Parameters<typeof projectVariationComparison>[0]['bindings'];
}): BusinessComparisonRow[] {
  const graph = createDomainGraph(document);
  const prepare = (flow: FlowScenarioTrace) => {
    const steps = indexStorySteps(flow.steps);
    const locate = (ref: string) => uniqueMatch(steps.get(ref));
    const source = (
      step: FlowStepTrace,
      fieldName?: string,
    ): ComparisonSource => ({
      flowId: flow.flowId,
      stepRef: step.ref,
      purpose: JSON.stringify([step.entityId, step.stepId, step.activity]),
      label: `第 ${step.sequence} 步 · ${step.entityLabel}`,
      fieldName,
      fieldLabel: fieldName && graph.attribute(step.entityId, fieldName)?.label,
    });
    return (item: CoreStep | undefined) => {
      if (!item) return;
      const step = item.target && locate(item.target.stepRef);
      const preceding = step
        ? step.basedOn.flatMap((ref) => {
            const entry = locate(ref);
            return entry && entry.sequence < step.sequence ? [entry] : [];
          })
        : [];
      let ancestors: FlowStepTrace[] | undefined;
      const upstream = () => {
        if (ancestors) return ancestors;
        if (!step) return [];
        const refs = new Set(step.basedOn);
        ancestors = [];
        for (const ref of refs) {
          const entry = locate(ref);
          if (!entry || entry.sequence >= step.sequence) continue;
          ancestors.push(entry);
          for (const parent of entry.basedOn) refs.add(parent);
        }
        return ancestors;
      };
      const entityId = item.scene.activity.workObject.entityId;
      return {
        side: {
          ...item,
          sources: preceding.map((entry) => source(entry)),
          result: summarizeStoryReceiptFields(item.scene.documentCard).primary,
        },
        field: (record: CoreField['base']): ComparedField | undefined => {
          if (!record) return undefined;
          const { field } = record;
          if (!field || record.status !== 'recorded')
            return { ...record, sources: [] };
          const attribute = graph.attribute(entityId, field.name);
          const evidence = record.canVisit
            ? step?.receiptFields?.[field.name]
            : undefined;
          const ruleId =
            evidence?.kind === 'derivation'
              ? evidence.ruleRef
              : attribute?.derivedByRuleRef;
          const rule = ruleId ? graph.getRule(ruleId) : undefined;
          const fieldSource = attribute?.source;
          if (
            !step ||
            (!evidence &&
              !rule &&
              !field.isReference &&
              fieldSource?.kind !== 'reference')
          ) {
            return { ...record, sources: [], rule };
          }
          const refs = field.isReference
            ? Array.isArray(field.rawValue)
              ? field.rawValue
              : [field.rawValue]
            : [];
          const sources = new Map<string, ComparisonSource>();
          const addSource = (entry: FlowStepTrace, attribute?: string) => {
            const fieldName =
              attribute !== 'id' && attribute !== 'ref' ? attribute : undefined;
            const key = JSON.stringify([entry.ref, fieldName]);
            if (!sources.has(key)) sources.set(key, source(entry, fieldName));
          };
          if (evidence) {
            const inputs =
              evidence.kind === 'derivation'
                ? evidence.operands
                : [evidence.source];
            for (const input of inputs) {
              const entry = locate(input.ref);
              if (
                entry &&
                entry.sequence < step.sequence &&
                entry.entityId === input.entityRef
              ) {
                const fieldName = Object.hasOwn(entry.values, input.attribute)
                  ? input.attribute
                  : undefined;
                addSource(entry, fieldName);
              }
            }
            return { ...record, sources: [...sources.values()], rule };
          }
          for (const ref of refs) {
            if (typeof ref !== 'string') continue;
            const entry =
              locate(ref) ??
              uniqueMatch(
                upstream().filter(({ values }) => values['id'] === ref),
              );
            if (entry && entry.sequence < step.sequence) addSource(entry);
          }
          if (fieldSource?.kind === 'reference') {
            const entry = uniqueMatch(
              upstream().filter(
                ({ entityId, values }) =>
                  entityId === fieldSource.entityRef &&
                  Object.hasOwn(values, fieldSource.attribute),
              ),
            );
            if (entry) addSource(entry, fieldSource.attribute);
          }
          if (rule) {
            for (const binding of Object.values(rule.bindings)) {
              if (!('ref' in binding)) continue;
              const entries = upstream().filter(({ entityId }) =>
                matchesRuleBinding(graph, entityId, binding.ref),
              );
              if (binding.cardinality === 'many' || entries.length === 1) {
                for (const entry of entries) addSource(entry);
              }
            }
          }
          return { ...record, sources: [...sources.values()], rule };
        },
      };
    };
  };
  const left = prepare(baseFlow);
  const right = prepare(variantFlow);
  return projectVariationComparison({
    rows: alignBusinessSteps(base, variant, baseFlow, variantFlow),
    baseFlow,
    variantFlow,
    document,
    bindings,
  }).map((row) => {
    const a = left(row.base);
    const b = right(row.variant);
    const fields = row.fields.map((field): BusinessComparisonField => {
      const base = a?.field(field.base);
      const variant = b?.field(field.variant);
      const differentSource =
        base?.status === 'recorded' &&
        variant?.status === 'recorded' &&
        !field.differences.includes('origin') &&
        !equalJsonData(sourceKeys(base.sources), sourceKeys(variant.sources));
      return {
        ...field,
        base,
        variant,
        differences: differentSource
          ? [...field.differences, 'origin']
          : field.differences,
      };
    });
    const roleChanged = !!(
      a &&
      b &&
      !equalJsonData(roleIdentity(a.side.scene), roleIdentity(b.side.scene))
    );
    const credentialChanged = !!(
      a &&
      b &&
      a.side.scene.activity.workObject.entityId !==
        b.side.scene.activity.workObject.entityId
    );
    const sourceChanged = !!(
      a &&
      b &&
      !equalJsonData(sourceKeys(a.side.sources), sourceKeys(b.side.sources))
    );
    const resultChanged = !!(
      a &&
      b &&
      !equalJsonData(resultIdentity(a.side), resultIdentity(b.side))
    );
    return {
      ...row,
      base: a?.side,
      variant: b?.side,
      fields,
      roleChanged,
      credentialChanged,
      sourceChanged,
      resultChanged,
      hasDifferences:
        !a ||
        !b ||
        row.reasons.length > 0 ||
        roleChanged ||
        credentialChanged ||
        sourceChanged ||
        resultChanged ||
        fields.some(({ differences }) => differences.length > 0),
    };
  });
}
