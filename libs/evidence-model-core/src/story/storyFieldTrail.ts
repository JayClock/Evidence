import {
  equalJsonData,
  type AttributeAST,
  type RuleAST,
} from '@evidence/schema';
import type { DomainGraph } from '../model/graph.js';
import type { FlowFixtureTrace, FlowStepTrace } from '../trace/types.js';
import { completionEqualities } from './storyCompletionEquality.js';
import {
  businessDate,
  fieldProvenance,
  internalIdentifierText,
  receiptFieldValue,
  storyReceiptSourceOf,
  storyReceiptValue,
  type BuildStoryDocumentContext,
} from './storyDocument.js';
import type { StoryFieldHop } from './types.js';

type Fact = FlowStepTrace | FlowFixtureTrace;
type FieldPresentation = Omit<StoryFieldHop, 'kind' | 'depth' | 'ruleLabel'>;
type FactPresentation = Pick<
  StoryFieldHop,
  | 'title'
  | 'entityId'
  | 'stepIndex'
  | 'date'
  | 'referenceCode'
  | 'instanceLabel'
  | 'facts'
>;

interface TrailNode {
  readonly field: FieldPresentation;
  predecessors?: readonly TrailEdge[];
}

interface TrailEdge {
  readonly kind: StoryFieldHop['kind'];
  readonly node: TrailNode;
  readonly ruleLabel?: string;
}

interface FieldCheck {
  readonly requestRef: string;
  readonly requestField: string;
  readonly rule: RuleAST;
}

function businessFieldValue(
  attribute: AttributeAST,
  value: unknown,
  origin: StoryFieldHop['origin'],
) {
  const { name, label, valueType } = attribute;
  if (
    name === 'id' ||
    name === 'ref' ||
    /_ids?$/u.test(name) ||
    valueType === 'id' ||
    valueType === 'bytes' ||
    /(?:内部|实例)(?:编号|标识|\s*ID)/iu.test(label) ||
    value === undefined
  )
    return;
  if (
    (typeof value === 'string' &&
      (!value.trim() || internalIdentifierText(value))) ||
    (typeof value === 'number' && !Number.isFinite(value)) ||
    (value !== null &&
      typeof value === 'object' &&
      (valueType !== 'money' ||
        !('minorUnits' in value) ||
        !Number.isSafeInteger(value.minorUnits) ||
        !('currency' in value) ||
        typeof value.currency !== 'string' ||
        !/^[A-Z]{3}$/u.test(value.currency)))
  )
    return;
  const display = storyReceiptValue(
    value,
    attribute,
    name,
    origin === 'fixture' ? 'submitted' : origin,
  );
  return receiptFieldValue(attribute, value, display).value;
}

function factPresentation(graph: DomainGraph, fact: Fact): FactPresentation {
  const base = { title: fact.entityLabel, entityId: fact.entityId };
  if ('sequence' in fact) {
    const { date, referenceCode, instanceLabel } = storyReceiptSourceOf(fact);
    return {
      ...base,
      stepIndex: fact.sequence,
      ...(date && { date }),
      ...(referenceCode && { referenceCode }),
      ...(instanceLabel &&
        !internalIdentifierText(instanceLabel) && { instanceLabel }),
    };
  }
  const facts: { label: string; value: string }[] = [];
  const codes = new Set<string>();
  let date: string | undefined;
  let occurrence: string | undefined;
  let start: string | undefined;
  for (const attribute of graph.attributesOf(fact.entityId)) {
    const value = fact.values[attribute.name];
    const display = businessFieldValue(attribute, value, 'fixture');
    if (display === undefined) continue;
    facts.push({ label: attribute.label, value: display });
    if (typeof value !== 'string') continue;
    if (
      /(?:编号|单号)/u.test(attribute.label) ||
      /(?:^|_)(?:no|number|code)$/u.test(attribute.name)
    )
      codes.add(value);
    const timestamp = businessDate(value);
    if (attribute.timeRole === 'occurrence') occurrence ??= timestamp;
    if (attribute.timeRole === 'start') start ??= timestamp;
    if (attribute.timeRole !== 'deadline') date ??= timestamp;
  }
  date = occurrence ?? start ?? date;
  const ref = fact.values.ref;
  const referenceCode =
    typeof ref === 'string' && ref.trim() && !internalIdentifierText(ref)
      ? ref
      : codes.size === 1
        ? codes.values().next().value
        : undefined;
  return {
    ...base,
    ...(date && { date }),
    ...(referenceCode && { referenceCode }),
    ...(facts.length && { facts }),
  };
}

/** Flatten only the requested field and visit shared upstream fields once. */
function readTrail(root: TrailNode): readonly StoryFieldHop[] {
  const trail: StoryFieldHop[] = [];
  const visited = new Set([root]);
  const stack = [{ edges: root.predecessors!, index: 0 }];
  while (stack.length) {
    const frame = stack[stack.length - 1]!;
    const edge = frame.edges[frame.index++];
    if (!edge) {
      stack.pop();
      continue;
    }
    const { node, kind, ruleLabel } = edge;
    if (visited.has(node)) continue;
    visited.add(node);
    trail.push({
      ...node.field,
      kind,
      depth: stack.length,
      ...(ruleLabel && { ruleLabel }),
    });
    if (node.predecessors?.length)
      stack.push({ edges: node.predecessors, index: 0 });
  }
  return trail;
}

/** Keep immediate evidence links for this flow. Receipt accessors flatten them on demand. */
export function createStoryFieldTrails(
  graph: DomainGraph,
  steps: readonly FlowStepTrace[],
  fixtures: readonly FlowFixtureTrace[],
  rulesByTrigger:
    | ReadonlyMap<string | undefined, readonly RuleAST[]>
    | undefined,
): (step: FlowStepTrace) => BuildStoryDocumentContext['trailFor'] {
  const byRef = new Map<string, Fact | null>();
  for (const facts of [steps, fixtures]) {
    for (const fact of facts) {
      byRef.set(fact.ref, byRef.has(fact.ref) ? null : fact);
    }
  }
  const nodes = new WeakMap<Fact, Map<string, TrailNode | null>>();
  const presentations = new WeakMap<Fact, FactPresentation>();
  const checksByConfirmation = new Map<
    string,
    Map<string, FieldCheck | null>
  >();

  const nodeFor = (fact: Fact, name: string): TrailNode | undefined => {
    let fields = nodes.get(fact);
    if (!fields) nodes.set(fact, (fields = new Map()));
    const cached = fields.get(name);
    if (cached !== undefined) return cached ?? undefined;
    const attribute = graph.attribute(fact.entityId, name);
    if (!attribute || !Object.hasOwn(fact.values, name)) {
      fields.set(name, null);
      return;
    }
    const origin =
      'sequence' in fact
        ? fieldProvenance(graph.getEntity(fact.entityId), attribute, graph)
            .origin
        : 'fixture';
    const value = businessFieldValue(attribute, fact.values[name], origin);
    if (value === undefined) {
      fields.set(name, null);
      return;
    }
    let presentation = presentations.get(fact);
    if (!presentation) {
      presentation = factPresentation(graph, fact);
      presentations.set(fact, presentation);
    }
    const node: TrailNode = {
      field: {
        ...presentation,
        fieldName: name,
        fieldLabel: attribute.label,
        origin,
        value,
      },
    };
    fields.set(name, node);
    return node;
  };

  function* parentsOf(fact: Fact) {
    for (const ref of 'sequence' in fact ? fact.basedOn : fact.dependsOn) {
      const parent = byRef.get(ref);
      if (
        parent &&
        'sequence' in parent &&
        (!('sequence' in fact) || parent.sequence >= fact.sequence)
      )
        continue;
      if (parent !== undefined) yield parent;
    }
  }

  return (step) => {
    if (byRef.get(step.ref) !== step) return;
    let checks = checksByConfirmation.get(step.entityId);
    if (!checks && step.entityKind === 'fulfillment_confirmation') {
      checks = new Map();
      checksByConfirmation.set(step.entityId, checks);
      const playedRoles = graph.playedEvidenceRolesOf(step.entityId);
      for (const rule of rulesByTrigger?.get(step.entityId) ?? []) {
        if (rule.kind !== 'completion' || rule.trigger.event !== 'on_emit')
          continue;
        const requestRef = rule.trigger.requestRef;
        const pair = requestRef && graph.fulfillmentPair(requestRef);
        if (
          !pair ||
          !(
            pair.confirmations.some(({ id }) => id === step.entityId) ||
            pair.confirmationRoles.some(({ id }) =>
              playedRoles.some((role) => role.id === id),
            )
          )
        )
          continue;
        for (const { confirmationField, requestField } of completionEqualities(
          graph,
          rule,
          pair.request.id,
        )) {
          const existing = checks.get(confirmationField);
          if (existing === undefined) {
            checks.set(confirmationField, {
              requestRef: pair.request.id,
              requestField,
              rule,
            });
          } else if (
            existing &&
            (existing.rule !== rule || existing.requestField !== requestField)
          )
            checks.set(confirmationField, null);
        }
      }
    }
    if (!checks?.size && !step.receiptFields) return;
    let ancestors: Set<Fact | null> | undefined;
    let remainingAncestors: IterableIterator<Fact | null> | undefined;
    const hasAncestor = (source: Fact): boolean => {
      if (!ancestors) {
        ancestors = new Set(parentsOf(step));
        remainingAncestors = ancestors.values();
      }
      while (!ancestors.has(source) && remainingAncestors) {
        const next = remainingAncestors.next();
        if (next.done) remainingAncestors = undefined;
        else if (next.value)
          for (const parent of parentsOf(next.value)) ancestors.add(parent);
      }
      return ancestors.has(source);
    };
    const nearestByEntity = new Map<string, Fact | null>();
    const uniqueAncestor = (entityId: string): Fact | undefined => {
      const cached = nearestByEntity.get(entityId);
      if (cached !== undefined) return cached ?? undefined;
      let source: Fact | undefined;
      const pending = new Set(parentsOf(step));
      for (const fact of pending) {
        // Keep the owner closest to this step on each causal path.
        // The expanded trace may contain multiple aliases of the same authored step.
        if (!fact || (fact.entityId === entityId && source)) {
          source = undefined;
          break;
        }
        if (fact.entityId === entityId) source = fact;
        else for (const parent of parentsOf(fact)) pending.add(parent);
      }
      nearestByEntity.set(entityId, source ?? null);
      return source;
    };
    return (field) => {
      if (field.internalIdentifier || field.isReference) return;
      const evidence = step.receiptFields?.[field.name];
      const check = field.origin === 'submitted' && checks?.get(field.name);
      if (!evidence && !check) return;
      const root = nodeFor(step, field.name);
      if (!root) return;
      const predecessors: TrailEdge[] = [];
      if (evidence?.kind === 'reference') {
        const { ref, entityRef, attribute } = evidence.source;
        const declared = graph.attribute(step.entityId, field.name)?.source;
        const source = uniqueAncestor(entityRef);
        if (
          declared?.kind === 'reference' &&
          declared.entityRef === entityRef &&
          declared.attribute === attribute &&
          source?.ref === ref &&
          equalJsonData(source.values[attribute], field.rawValue)
        ) {
          const node = nodeFor(source, attribute);
          if (node) predecessors.push({ kind: 'reference', node });
        }
      } else if (evidence?.kind === 'derivation') {
        const rule = graph.getRule(evidence.ruleRef);
        if (
          rule?.kind === 'derivation' &&
          rule.target.entityRef === step.entityId &&
          rule.target.attribute === field.name
        ) {
          const inputs = new Set<TrailNode>();
          for (const operand of evidence.operands) {
            if (operand.included === false) continue;
            const source = byRef.get(operand.ref);
            if (!source || source.entityId !== operand.entityRef) continue;
            if (source !== step && !hasAncestor(source)) continue;
            if (!equalJsonData(source.values[operand.attribute], operand.value))
              continue;
            const node = nodeFor(source, operand.attribute);
            if (!node || node === root || inputs.has(node)) continue;
            inputs.add(node);
            predecessors.push({ kind: 'operand', node, ruleLabel: rule.label });
          }
        }
      } else if (check) {
        const request = uniqueAncestor(check.requestRef);
        if (request && 'sequence' in request) {
          const node = nodeFor(request, check.requestField);
          if (node)
            predecessors.push({
              kind: 'check',
              node,
              ruleLabel: check.rule.label,
            });
        }
      }
      if (!predecessors.length) return;
      root.predecessors = predecessors;
      return readTrail.bind(undefined, root);
    };
  };
}
