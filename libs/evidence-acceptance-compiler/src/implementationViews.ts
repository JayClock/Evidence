import type { ImplementationQuery } from '@evidence/schema';
import { reverseImplementationClosure } from './implementationDependencies.js';
import {
  readImplementationContext,
  type ImplementationContext,
} from './implementationSlices.js';
import type {
  ImplementationOccurrence,
  ImplementationOperation,
  ImplementationSlice,
} from './implementationSliceSchema.js';

type Readiness = ImplementationContext['storyReadiness'][number];
type SnapshotIdentity = Pick<ImplementationContext, 'planDigest'> & {
  kind: 'ImplementationContextView';
  schemaVersion: 1;
  snapshot: ImplementationContext['source'];
  storyReadiness: Readiness[];
};

type CardData = ImplementationSlice['data'];
type ClientOperation = Omit<ImplementationOperation, 'contract'> & {
  contract: Omit<ImplementationOperation['contract'], 'capabilities'>;
};

type ViewData = {
  frontend: Omit<CardData, 'operations' | 'supportingReads'> & {
    operations: ClientOperation[];
    supportingReads: ClientOperation[];
  };
  backend: Omit<CardData, 'cases'> & {
    cases: Omit<CardData['cases'][number], 'calculations'>[];
  };
  testing: Omit<CardData, 'rules'> & {
    rules: Omit<CardData['rules'][number], 'definition'>[];
  };
};

type ViewIdentity = Pick<
  CardData,
  'sliceKey' | 'identity' | 'summary' | 'coverage' | 'dependsOn'
> &
  SnapshotIdentity & {
    status: 'available';
    source: ImplementationSlice['source'];
    verificationDigest: string;
    dependents: string[];
    selection: Partial<ImplementationOccurrence> & {
      operationId?: string;
      obligationId?: string;
      obligationIds?: string[];
    };
  };

export type ImplementationContextView =
  | (SnapshotIdentity & {
      status: 'uncompiled';
      audience: NonNullable<ImplementationQuery['audience']>;
      selection: ImplementationOccurrence;
      step: Readiness['steps'][number];
      omitted: [];
      full?: ImplementationQuery;
    })
  | (ViewIdentity &
      (
        | { audience: 'full'; card: ImplementationSlice; omitted: [] }
        | {
            [Audience in keyof ViewData]: {
              audience: Audience;
              data: ViewData[Audience];
              full: ImplementationQuery;
              omitted: string[];
            };
          }[keyof ViewData]
      ));

const clientOperation = ({
  contract,
  ...operation
}: ImplementationOperation): ClientOperation => {
  const { capabilities: _, ...clientContract } = contract;
  return { ...operation, contract: clientContract };
};

/** Audience views share the validated card's source identity and acceptance scope. */
export function implementationView(
  context: ImplementationContext,
  { target, audience = 'full' }: ImplementationQuery,
  verificationDigestOf: (card: ImplementationSlice) => string,
): ImplementationContextView {
  const snapshot = {
    kind: 'ImplementationContextView' as const,
    schemaVersion: 1 as const,
    snapshot: context.source,
    planDigest: context.planDigest,
  };
  const full: ImplementationQuery = { target, audience: 'full' };
  if ('flowId' in target) {
    const readiness = context.storyReadiness.find(
      ({ storyId }) => storyId === target.flowId,
    );
    const step = readiness?.steps.find(
      ({ stepKey, status }) =>
        stepKey === target.occurrenceId && status !== 'compiled',
    );
    if (readiness && step)
      return {
        ...snapshot,
        status: 'uncompiled',
        audience,
        selection: target,
        step,
        storyReadiness: [readiness],
        omitted: [],
        ...(audience !== 'full' && { full }),
      };
  }
  const {
    slice: card,
    occurrence,
    prefixOccurrence,
    operation,
  } = readImplementationContext(context, target);
  const { data } = card;
  const { sliceKey, identity, summary, dependsOn, coverage } = data;
  const affected = reverseImplementationClosure(
    context.slices.map(({ data }) => data),
    [sliceKey],
  );
  affected.delete(sliceKey);
  const selected = occurrence ?? prefixOccurrence;
  const stories = new Set(data.cases.map(({ flowId }) => flowId));
  if (selected) stories.add(selected.flowId);
  const common: ViewIdentity = {
    ...snapshot,
    status: 'available',
    source: card.source,
    verificationDigest: verificationDigestOf(card),
    storyReadiness: context.storyReadiness.filter(({ storyId }) =>
      stories.has(storyId),
    ),
    sliceKey,
    identity,
    summary,
    coverage,
    dependsOn,
    dependents: [...affected].sort(),
    selection: {
      ...(operation && { operationId: operation.operationId }),
      ...(occurrence && { operationId: occurrence.step.route.operationId }),
      ...(prefixOccurrence && {
        operationId: prefixOccurrence.obligations[0]?.operationId,
      }),
      ...(selected && {
        flowId: selected.flowId,
        occurrenceId: selected.occurrenceId,
        obligationIds: selected.obligations.map(
          ({ obligationId }) => obligationId,
        ),
      }),
      ...('obligationId' in target && { obligationId: target.obligationId }),
    },
  };
  if (audience === 'full') return { ...common, audience, card, omitted: [] };

  switch (audience) {
    case 'frontend':
      return {
        ...common,
        audience,
        full,
        omitted: [
          'operations.*.contract.capabilities',
          'supportingReads.*.contract.capabilities',
        ],
        data: {
          ...data,
          operations: data.operations.map(clientOperation),
          supportingReads: data.supportingReads.map(clientOperation),
        },
      };
    case 'backend':
      return {
        ...common,
        audience,
        full,
        omitted: ['cases.*.calculations'],
        data: {
          ...data,
          cases: data.cases.map(({ calculations: _, ...item }) => item),
        },
      };
    case 'testing':
      return {
        ...common,
        audience,
        full,
        omitted: ['rules.*.definition'],
        data: {
          ...data,
          rules: data.rules.map(({ definition: _, ...rule }) => rule),
        },
      };
  }
}
