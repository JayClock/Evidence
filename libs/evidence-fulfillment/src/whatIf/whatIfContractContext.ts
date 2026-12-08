import {
  canonicalStepRef,
  isContractContext,
  type AttributeAST,
  type RuleAST,
  type TerminalRemedyKind,
} from '@evidence-poc/evidence-schema';

import {
  type DomainGraph,
  type FulfillmentPair,
  responsibleRoleOptions,
  formatBusinessQuantity,
  type FlowStepTrace,
  extractRuleAttributeAccesses,
  businessTextValue,
} from '@evidence-poc/evidence-model-core';

export interface WhatIfContractContext {
  readonly contractTitle?: string;
  readonly contextTitle?: string;
  readonly rightHolder?: string;
  readonly obligor?: string;
  readonly availableRoles: readonly { id: string; label: string }[];
  readonly contractTerms: readonly { label: string; value: string }[];
  readonly modeledBreachOutcomes: readonly (
    | {
        kind: 'compensation_pair';
        condition?: string;
        requestTitle: string;
        confirmationTitles: readonly string[];
      }
    | {
        kind: 'terminal_escalation';
        condition?: string;
        remedyKind: TerminalRemedyKind;
        handoffTitle: string;
      }
  )[];
}

interface BusinessFact {
  label: string;
  value: string;
}

function businessValue(
  field: AttributeAST,
  value: unknown,
  graph: DomainGraph,
  stepLabels: ReadonlyMap<string, string>,
): string {
  if (value == null) return '未填写';
  if (Array.isArray(value))
    return value.length
      ? value
          .map((item) => businessValue(field, item, graph, stepLabels))
          .join('、')
      : '无';
  if (
    field.valueType === 'money' ||
    field.valueType === 'int' ||
    field.valueType === 'uint' ||
    typeof value === 'number'
  )
    return formatBusinessQuantity(field, value) ?? '金额单位待核对';
  if (typeof value === 'boolean') return value ? '是' : '否';
  if (typeof value !== 'string') return '见所附明细';
  return businessTextValue(value, field, graph, (ref) => stepLabels.get(ref));
}

export function whatIfContractContext(
  graph: DomainGraph,
  pair: FulfillmentPair,
  current: FlowStepTrace,
  upstream: readonly FlowStepTrace[],
  rules: readonly RuleAST[],
): WhatIfContractContext {
  const { contract, request, obligorRoleRef } = pair;
  const context =
    request.contextRef === undefined
      ? undefined
      : graph.getEntity(request.contextRef);
  const roleOrContextTitle = (id: string | undefined) =>
    id ? graph.getEntity(id)?.label : undefined;
  const contractTerms: BusinessFact[] = [];
  if (contract) {
    const fields = new Set<string>();
    // A request may carry an agreed term even when the signing scene was omitted.
    // Keep the authored value independent of any sandbox override on that request.
    const carried: Record<string, unknown> = {};
    for (const { name, source } of request.attributes ?? []) {
      if (
        source?.kind === 'contract-term' &&
        source.entityRef === contract.id
      ) {
        fields.add(source.attribute);
        if (Object.hasOwn(current.values, name))
          carried[source.attribute] = current.values[name];
      }
    }
    const signingSteps = upstream.filter(
      (step) => step.entityId === contract.id,
    );
    const labels = new Map(
      upstream.map((step) => [
        canonicalStepRef(step.storyId, step.stepId),
        step.entityLabel,
      ]),
    );
    if (signingSteps.length) {
      const derivations = graph
        .rules()
        .filter(
          (rule) =>
            rule.kind === 'derivation' && rule.target?.entityRef === request.id,
        );
      for (const rule of [...rules, ...derivations]) {
        for (const { entityRef, attribute } of extractRuleAttributeAccesses(
          rule,
        ).accesses)
          if (entityRef === contract.id) fields.add(attribute);
      }
    }
    const signed = signingSteps.map((step) => step.values);
    for (const field of contract.attributes ?? []) {
      if (!fields.has(field.name)) continue;
      const sources = signed.filter((values) =>
        Object.hasOwn(values, field.name),
      );
      if (!sources.length && Object.hasOwn(carried, field.name))
        sources.push(carried);
      for (const values of sources) {
        contractTerms.push({
          label: field.label.replace(/最小(?:货币)?单位/gu, ''),
          value: businessValue(field, values[field.name], graph, labels),
        });
      }
    }
  }
  return {
    contractTitle: contract?.label,
    contextTitle: roleOrContextTitle(request.contextRef),
    rightHolder: roleOrContextTitle(request.responsibleRoleRef),
    obligor: roleOrContextTitle(obligorRoleRef),
    availableRoles: isContractContext(context)
      ? responsibleRoleOptions(graph, request).map(({ id, label }) => ({
          id,
          label,
        }))
      : [],
    contractTerms,
    modeledBreachOutcomes: graph.breachOutcomesOf(request.id).map((branch) =>
      branch.kind === 'compensation_pair'
        ? {
            kind: branch.kind,
            condition: branch.edge.notes,
            requestTitle: branch.compensation.request.label,
            confirmationTitles: branch.compensation.confirmations.map(
              ({ label }) => label,
            ),
          }
        : {
            kind: branch.kind,
            condition: branch.edge.notes,
            remedyKind: branch.remedyKind,
            handoffTitle: branch.handoff.label,
          },
    ),
  };
}
