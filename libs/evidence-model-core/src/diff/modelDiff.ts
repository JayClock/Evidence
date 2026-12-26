import type { KeyDataSourceKind } from '../keyData/keyDataSource.js';
import {
  isRecord,
  type AggregateStory,
  type ReadStoryAST,
  type AttributeAST,
  type DomainJourneyAST,
  type DomainModelDocument,
  type DomainStoryAST,
  type EntityAST,
  type RelationshipAST,
  type RuleAST,
} from '@evidence/schema';

import {
  buildKeyDataLedger,
  type KeyDataLedger,
} from '../keyData/keyDataLedger.js';

/** How one object changed between two model snapshots. */
export type DiffChangeType = 'added' | 'removed' | 'modified' | 'unchanged';

/** One attribute row inside an entity diff. */
export interface AttributeDiff {
  name: string;
  label: string;
  changeType: DiffChangeType;
  /** Field names that differ when `changeType` is `modified`. */
  fields?: readonly string[];
  base?: AttributeAST;
  target?: AttributeAST;
}

/** One entity (or Context) in a model diff. */
export interface EntityDiff {
  id: string;
  label: string;
  category: EntityAST['category'];
  kind: string;
  changeType: DiffChangeType;
  /** Top-level entity fields that differ when `changeType` is `modified`. */
  fields?: readonly string[];
  /** Only listed when the entity exists on at least one side. */
  attributeDiffs?: readonly AttributeDiff[];
  base?: EntityAST;
  target?: EntityAST;
}

/** One relationship in a model diff. */
export interface RelationshipDiff {
  id: string;
  label: string;
  kind: string;
  changeType: DiffChangeType;
  fields?: readonly string[];
  base?: RelationshipAST;
  target?: RelationshipAST;
}

/** One CEL rule in a model diff. */
export interface RuleDiff {
  id: string;
  label: string;
  kind: string;
  changeType: DiffChangeType;
  fields?: readonly string[];
  baseExpression?: string;
  targetExpression?: string;
  base?: RuleAST;
  target?: RuleAST;
}

type StorySource =
  | ReadStoryAST
  | DomainStoryAST
  | AggregateStory
  | DomainJourneyAST;

export interface StoryDiff {
  id: string;
  title: string;
  changeType: DiffChangeType;
  fields: readonly string[];
  /** Changed steps that still exist in the target story. */
  changedStepIds: readonly string[];
  base?: StorySource;
  target?: StorySource;
}

/**
 * One key data item whose provider decision changed.
 *
 * `source` is what the key data ledger classifies, so a branch that trades a
 * contract term for a pending decision shows up here as drift rather than as a
 * silent count change.
 */
export interface KeyDataDiff {
  entityRef: string;
  attribute: string;
  label: string;
  changeType: DiffChangeType;
  baseSource?: KeyDataSourceKind;
  targetSource?: KeyDataSourceKind;
  baseExpression?: string;
  targetExpression?: string;
  baseDecisionOwed?: boolean;
  targetDecisionOwed?: boolean;
}

export interface ModelDiffSummary {
  /** Added, removed and modified objects of every kind. */
  addedCount: number;
  removedCount: number;
  modifiedCount: number;
  keyDataChangedCount: number;
  /** True when at least one side still owes a provider decision. */
  hasKeyDataDrift: boolean;
  decisionOwedBase: number;
  decisionOwedTarget: number;
}

/** Structural difference between two `.evidence/model` snapshots. */
export interface ModelDiff {
  baseModelId: string;
  targetModelId: string;
  summary: ModelDiffSummary;
  /** Context containers, so the panel can announce a new boundary. */
  contexts: readonly EntityDiff[];
  entities: readonly EntityDiff[];
  relationships: readonly RelationshipDiff[];
  rules: readonly RuleDiff[];
  stories: readonly StoryDiff[];
  keyData: readonly KeyDataDiff[];
}

type KeysOf<T> = T extends object ? keyof T : never;

// Identity is compared by the enclosing index, including attribute names.

const ENTITY_FIELDS = Object.keys({
  key: true,
  category: true,
  kind: true,
  name: true,
  label: true,
  aliases: true,
  notes: true,
  stage: true,
  contextRef: true,
  responsibleRoleRef: true,
  fulfillmentAction: true,
  callbackRoleRefs: true,
  capabilities: true,
  asyncAcceptance: true,
  roleRefs: true,
  entryPlacement: true,
  subjectMatter: true,
  rootRefs: true,
} satisfies Record<
  Exclude<KeysOf<EntityAST>, 'type' | 'id' | 'attributes'>,
  true
>);

const RELATIONSHIP_FIELDS = Object.keys({
  kind: true,
  flowKind: true,
  terminalRemedyKind: true,
  breachRuleRef: true,
  label: true,
  sourceRef: true,
  targetRef: true,
  sourceCardinality: true,
  targetCardinality: true,
  notes: true,
} satisfies Record<Exclude<keyof RelationshipAST, 'type' | 'id'>, true>);

const RULE_FIELDS = Object.keys({
  kind: true,
  label: true,
  description: true,
  contextRef: true,
  bindings: true,
  expression: true,
  resultType: true,
  target: true,
  trigger: true,
  counterexamples: true,
  notes: true,
} satisfies Record<Exclude<keyof RuleAST, 'type' | 'id'>, true>);

const ATTRIBUTE_FIELDS = Object.keys({
  label: true,
  meaning: true,
  valueType: true,
  timeRole: true,
  required: true,
  keyData: true,
  derivedByRuleRef: true,
  source: true,
  notes: true,
  immutable: true,
} satisfies Record<Exclude<keyof AttributeAST, 'name'>, true>);

const STORY_FIELDS = Object.keys({
  title: true,
  kind: true,
  description: true,
  tags: true,
  notes: true,
  forkedFrom: true,
  cast: true,
  fixtures: true,
  steps: true,
  primaryContextRef: true,
  prerequisites: true,
  inputs: true,
  assumptionRefs: true,
} satisfies Record<Exclude<keyof DomainStoryAST, 'type' | 'id'>, true>);

const STORY_FIELDS_BY_TYPE = {
  story: STORY_FIELDS,
  read_story: [
    'title',
    'description',
    'origin',
    'primaryContextRef',
    'prerequisites',
    'steps',
  ],
  domain_story: Object.keys({
    title: true,
    contextRef: true,
    rootEntityRef: true,
    steps: true,
    tags: true,
    description: true,
  } satisfies Record<Exclude<keyof AggregateStory, 'type' | 'id'>, true>),
  journey: Object.keys({
    title: true,
    rootStoryId: true,
    status: true,
    prerequisites: true,
    prerequisiteBindings: true,
    roleBindings: true,
    tags: true,
    description: true,
  } satisfies Record<Exclude<keyof DomainJourneyAST, 'type' | 'id'>, true>),
};

/** Compare JSON structure while treating undefined model members as omitted. */
function sameModelValue(before: unknown, after: unknown): boolean {
  if (before === after) return true;
  if (Array.isArray(before) && Array.isArray(after)) {
    if (before.length !== after.length) return false;
    for (let index = 0; index < before.length; index++) {
      if (!sameModelValue(before[index] ?? null, after[index] ?? null))
        return false;
    }
    return true;
  }
  if (!isRecord(before) || !isRecord(after)) return false;
  for (const key of Object.keys(before)) {
    if (
      !sameModelValue(
        before[key],
        Object.hasOwn(after, key) ? after[key] : undefined,
      )
    )
      return false;
  }
  return Object.keys(after).every(
    (key) => after[key] === undefined || Object.hasOwn(before, key),
  );
}

const changedFields = (
  base: object | undefined,
  target: object | undefined,
  fields: readonly string[],
): readonly string[] => {
  if (base === undefined || target === undefined) return [];
  const previous = base as Readonly<Record<string, unknown>>;
  const next = target as Readonly<Record<string, unknown>>;
  return fields.filter(
    (field) => !sameModelValue(previous[field], next[field]),
  );
};

const changeTypeOf = (
  base: object | undefined,
  target: object | undefined,
  fields: readonly string[],
): DiffChangeType => {
  if (base === undefined) return 'added';
  if (target === undefined) return 'removed';
  return fields.length ? 'modified' : 'unchanged';
};

const describeChange = (
  base: object | undefined,
  target: object | undefined,
  fields: readonly string[],
) => ({
  changeType: changeTypeOf(base, target, fields),
  ...(fields.length ? { fields } : {}),
});

const sources = <T>(base: T | undefined, target: T | undefined) => ({
  ...(base === undefined ? {} : { base }),
  ...(target === undefined ? {} : { target }),
});

const compareById = <T extends { id: string }, Diff>(
  base: readonly T[],
  target: readonly T[],
  makeDiff: (id: string, before: T | undefined, after: T | undefined) => Diff,
) => {
  const before = new Map(base.map((item) => [item.id, item]));
  const after = new Map(target.map((item) => [item.id, item]));
  return unionIds(before, after).map((id) =>
    makeDiff(id, before.get(id), after.get(id)),
  );
};

const attributeDiff = (
  base: AttributeAST | undefined,
  target: AttributeAST | undefined,
  name: string,
): AttributeDiff => ({
  name,
  label: target?.label ?? base?.label ?? name,
  ...describeChange(
    base,
    target,
    changedFields(base, target, ATTRIBUTE_FIELDS),
  ),
  ...sources(base, target),
});

const attributeDiffs = (
  base: EntityAST | undefined,
  target: EntityAST | undefined,
): readonly AttributeDiff[] => {
  const byName = (attributes: readonly AttributeAST[] = []) => {
    const index = new Map<string, AttributeAST>();
    for (const attribute of attributes)
      if (!index.has(attribute.name)) index.set(attribute.name, attribute);
    return index;
  };
  const before = byName(base?.attributes);
  const after = byName(target?.attributes);
  return unionIds(before, after).map((name) =>
    attributeDiff(before.get(name), after.get(name), name),
  );
};

const entityDiff = (
  id: string,
  base: EntityAST | undefined,
  target: EntityAST | undefined,
): EntityDiff => {
  const attributes = attributeDiffs(base, target);
  const attributesChanged = attributes.some(
    (attribute) => attribute.changeType !== 'unchanged',
  );
  const fields = changedFields(base, target, ENTITY_FIELDS);
  const allFields = attributesChanged ? [...fields, 'attributes'] : fields;

  return {
    id,
    label: target?.label ?? base?.label ?? id,
    category: (target ?? base)!.category,
    kind: (target ?? base)!.kind,
    ...describeChange(base, target, allFields),
    attributeDiffs: attributes,
    ...sources(base, target),
  };
};

const relationshipDiff = (
  id: string,
  base: RelationshipAST | undefined,
  target: RelationshipAST | undefined,
): RelationshipDiff => ({
  id,
  label: target?.label ?? base?.label ?? id,
  kind: (target ?? base)!.kind,
  ...describeChange(
    base,
    target,
    changedFields(base, target, RELATIONSHIP_FIELDS),
  ),
  ...sources(base, target),
});

const ruleDiff = (
  id: string,
  base: RuleAST | undefined,
  target: RuleAST | undefined,
): RuleDiff => ({
  id,
  label: target?.label ?? base?.label ?? id,
  kind: (target ?? base)!.kind,
  ...describeChange(base, target, changedFields(base, target, RULE_FIELDS)),
  ...(base?.expression === undefined
    ? {}
    : { baseExpression: base.expression }),
  ...(target?.expression === undefined
    ? {}
    : { targetExpression: target.expression }),
  ...sources(base, target),
});

const storiesOf = (document: DomainModelDocument): StorySource[] => [
  ...document.stories,
  ...document.readStories,
  ...(document.domainStories ?? []),
  ...(document.journeys ?? []),
];

function changedStorySteps(
  before: StorySource | undefined,
  after: StorySource | undefined,
  fields: readonly string[],
): readonly string[] {
  if (!after || !('steps' in after)) return [];
  if (before?.type !== after.type) return after.steps.map(({ id }) => id);
  if (!('steps' in before) || !fields.includes('steps')) return [];

  const previous = new Map(before.steps.map((step) => [step.id, step]));
  const targetIds = new Set(after.steps.map(({ id }) => id));
  // Compare the order of surviving steps independently of insertions and removals.
  const survivingOrder = before.steps.filter(({ id }) => targetIds.has(id));
  const changed: string[] = [];
  let position = 0;
  for (const step of after.steps) {
    const previousStep = previous.get(step.id);
    if (!previousStep) {
      changed.push(step.id);
      continue;
    }
    const previousId = survivingOrder[position++]?.id;
    if (previousId !== step.id || !sameModelValue(previousStep, step)) {
      changed.push(step.id);
    }
  }
  return changed;
}

const unionIds = (
  ...maps: readonly ReadonlyMap<string, unknown>[]
): string[] => {
  const ids = new Set<string>();

  for (const map of maps) {
    for (const id of map.keys()) {
      ids.add(id);
    }
  }

  return [...ids].sort((left, right) => left.localeCompare(right));
};

/**
 * Lists the key data items whose provider decision differs.
 *
 * Items that exist on only one side are reported as `added`/`removed` so the
 * diff never implies a decision was carried across branches by accident.
 */
const keyDataDiffs = (
  base: KeyDataLedger,
  target: KeyDataLedger,
): readonly KeyDataDiff[] => {
  const keyOf = (entry: { entityRef: string; attribute: string }): string =>
    `${entry.entityRef}#${entry.attribute}`;
  const baseEntries = new Map(
    base.entries.map((entry) => [keyOf(entry), entry]),
  );
  const targetEntries = new Map(
    target.entries.map((entry) => [keyOf(entry), entry]),
  );
  const diffs: KeyDataDiff[] = [];

  for (const key of unionIds(baseEntries, targetEntries)) {
    const baseEntry = baseEntries.get(key);
    const targetEntry = targetEntries.get(key);
    const reference = targetEntry ?? baseEntry!;
    const same =
      baseEntry !== undefined &&
      targetEntry !== undefined &&
      baseEntry.source === targetEntry.source &&
      baseEntry.expression === targetEntry.expression &&
      baseEntry.ruleRef === targetEntry.ruleRef;

    if (same) {
      continue;
    }

    diffs.push({
      entityRef: reference.entityRef,
      attribute: reference.attribute,
      label: reference.label,
      changeType:
        baseEntry === undefined
          ? 'added'
          : targetEntry === undefined
            ? 'removed'
            : 'modified',
      ...(baseEntry === undefined ? {} : { baseSource: baseEntry.source }),
      ...(targetEntry === undefined
        ? {}
        : { targetSource: targetEntry.source }),
      ...(baseEntry?.expression === undefined
        ? {}
        : { baseExpression: baseEntry.expression }),
      ...(targetEntry?.expression === undefined
        ? {}
        : { targetExpression: targetEntry.expression }),
      ...(baseEntry === undefined
        ? {}
        : { baseDecisionOwed: baseEntry.decisionOwed }),
      ...(targetEntry === undefined
        ? {}
        : { targetDecisionOwed: targetEntry.decisionOwed }),
    });
  }

  return diffs;
};

/**
 * Compares two model snapshots object by object.
 *
 * Contexts are reported separately because they are containers: the canvas
 * renders them as boundaries rather than nodes, and a branch that adds a
 * Context has not added a business object.
 */
export const diffDomainModels = (
  base: DomainModelDocument,
  target: DomainModelDocument,
): ModelDiff => {
  const entityDiffs = compareById(base.entities, target.entities, entityDiff);
  const relationships = compareById(
    base.relationships,
    target.relationships,
    relationshipDiff,
  );
  const rules = compareById(base.rules, target.rules, ruleDiff);
  const stories = compareById(
    storiesOf(base),
    storiesOf(target),
    (id, before, after): StoryDiff => {
      const fields =
        before && after
          ? before.type === after.type
            ? changedFields(before, after, STORY_FIELDS_BY_TYPE[before.type])
            : ['type']
          : [];
      return {
        id,
        title: (after ?? before)!.title,
        fields,
        changedStepIds: changedStorySteps(before, after, fields),
        changeType: changeTypeOf(before, after, fields),
        base: before,
        target: after,
      };
    },
  );
  const baseLedger = buildKeyDataLedger(base);
  const targetLedger = buildKeyDataLedger(target);
  const keyData = keyDataDiffs(baseLedger, targetLedger);
  const baseDecisionOwed = baseLedger.decisionOwed.length;
  const targetDecisionOwed = targetLedger.decisionOwed.length;
  const counts = { added: 0, removed: 0, modified: 0, unchanged: 0 };
  for (const item of [...entityDiffs, ...relationships, ...rules, ...stories])
    counts[item.changeType]++;

  return {
    baseModelId: base.manifest.id,
    targetModelId: target.manifest.id,
    summary: {
      addedCount: counts.added,
      removedCount: counts.removed,
      modifiedCount: counts.modified,
      keyDataChangedCount: keyData.length,
      hasKeyDataDrift:
        baseDecisionOwed !== targetDecisionOwed || keyData.length > 0,
      decisionOwedBase: baseDecisionOwed,
      decisionOwedTarget: targetDecisionOwed,
    },
    contexts: entityDiffs.filter((diff) => diff.category === 'context'),
    entities: entityDiffs.filter((diff) => diff.category !== 'context'),
    relationships,
    rules,
    stories,
    keyData,
  };
};
