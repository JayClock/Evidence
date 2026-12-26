import {
  indexStoryFlowSteps,
  uniqueMatch,
  type FlowScenarioTrace,
  type FlowStepTrace,
} from '@evidence/model-core';
import {
  disputeStepIn,
  type StoryLocation,
  type StoryLocationRequest,
} from '@evidence/desktop-feature-story';
import { enqueueActions, setup } from 'xstate';
import type { EditorSessionState } from '../../state/useEditorSession';
import type { EditorSurfaces } from './useEditorSurfaces';

type Lens = EditorSurfaces['canvasLens'];
type NavigationEntry = Omit<StoryLocation, 'source'> & { lens: Lens };
type Cursor = {
  entry: NavigationEntry;
  request?: StoryLocationRequest;
  awaitingView?: true;
};

type Workspace = { rootPath: string; persistenceId: string; revision: number };
const requestScope = Symbol('story navigation scope');

const sourceLabels: Record<StoryLocation['source'], string> = {
  initial: '首次加载',
  tree: '流程树',
  act: '旅程分幕',
  favorite: '收藏',
  search: '流程搜索',
  command: '快速命令',
  review: '待确认',
  history: '历史',
  graph: '图谱',
  diagnostic: '诊断',
  receipt: '回执',
};

type NavigationModel = {
  workspace: Workspace;
  index: {
    byFlow: ReadonlyMap<string, readonly FlowScenarioTrace[]>;
    byStep: ReadonlyMap<string, ReadonlyMap<string, readonly FlowStepTrace[]>>;
  };
  primary: FlowScenarioTrace | undefined;
  document: EditorSessionState['document'];
};

export function storyNavigationModel(
  workspace: Workspace,
  flows: readonly FlowScenarioTrace[],
  document: EditorSessionState['document'],
): NavigationModel {
  return {
    workspace,
    index: indexStoryFlowSteps(flows, ({ flowId }) => flowId),
    primary:
      flows.find(
        ({ kind, source, journey }) =>
          kind === 'primary' && source === 'authored' && !journey,
      ) ?? flows[0],
    document,
  };
}

const flowOf = (model: NavigationModel, flowId: string) =>
  uniqueMatch(model.index.byFlow.get(flowId));

export function exactStoryStep(
  model: NavigationModel,
  flow: FlowScenarioTrace,
  stepKey: string | undefined,
) {
  if (stepKey === undefined) return;
  const step = uniqueMatch(model.index.byStep.get(flow.flowId)?.get(stepKey));
  return step && (flow.journey || step.origin === 'local') ? step : undefined;
}

type View = {
  flowId: string | null;
  sequence: number | null;
  request?: StoryLocationRequest;
  lens: Lens;
  canReuse: boolean;
};

export type StoryNavigationChange =
  | {
      type: 'locate';
      flow: FlowScenarioTrace;
      sequence: number | null;
      request: StoryLocationRequest;
      reviewLens?: Lens;
      restoreLens?: Lens;
    }
  | { type: 'step'; sequence: number | null }
  | { type: 'clear' }
  | { type: 'clearRequest' };

type Input = {
  model: NavigationModel;
  apply: (change: StoryNavigationChange) => void;
};
type NavigationEvent = Input &
  (
    | { type: 'SYNC'; view: View }
    | {
        type: 'LOCATE';
        location: StoryLocation;
        explicitNull: boolean;
        accepted: () => void;
      }
    | {
        type: 'STEP';
        from: Cursor | undefined;
        flowId: string;
        stepRef: string | null;
        followFlow?: boolean;
        focus?: boolean;
        accepted?: () => void;
      }
    | {
        type: 'RESTORE';
        from: Cursor | undefined;
        direction: 'past' | 'future';
        entry: NavigationEntry;
      }
  );

type NavigationContext = {
  model?: NavigationModel;
  cursor?: Cursor;
  canReuse: boolean;
  past: readonly NavigationEntry[];
  future: readonly NavigationEntry[];
  remembered: ReadonlyMap<string, string>;
  nonce: number;
};

const emptyHistory = {
  past: [],
  future: [],
  remembered: new Map<string, string>(),
};

function withCursor(context: NavigationContext, cursor: Cursor) {
  const { flowId, stepKey } = cursor.entry;
  let remembered = context.remembered;
  if (flowId && stepKey && remembered.get(flowId) !== stepKey)
    remembered = new Map(remembered).set(flowId, stepKey);
  return { cursor, remembered };
}

const opensReview = ({ item, engineering, source }: StoryLocation) =>
  Boolean(
    item || engineering || source === 'diagnostic' || source === 'receipt',
  );

function defaultStep(model: NavigationModel, flow: FlowScenarioTrace) {
  const steps = flow.journey
    ? flow.steps
    : flow.steps.filter(({ origin }) => origin === 'local');
  const disputed = new Set(
    model.document.disputes
      ?.filter(({ status }) => status !== 'accepted')
      .map((dispute) => disputeStepIn(steps, dispute)),
  );
  const pending = steps.find(
    (step) =>
      disputed.has(step) ||
      model.document.assumptions?.some(
        ({ status, impact, targetRefs }) =>
          status === 'ai_assumed' &&
          impact === 'high' &&
          targetRefs.some(
            ({ storyId, stepId }) =>
              storyId === step.storyId && (!stepId || stepId === step.stepId),
          ),
      ),
  );
  return exactStoryStep(model, flow, (pending ?? steps[0])?.ref);
}

function reviewLensFor(location: StoryLocation, lens: Lens) {
  if (!opensReview(location)) return;
  const engineering =
    location.engineering ?? (!location.item && lens === 'engineering');
  return engineering ? 'engineering' : 'business';
}

function visit(
  context: NavigationContext,
  model: NavigationModel,
  flow: FlowScenarioTrace,
  step: FlowStepTrace | undefined,
  location: StoryLocation,
  lens: Lens,
  viaLabel?: string,
  restoreLens?: Lens,
) {
  const nonce = context.nonce + 1;
  const request = {
    ...location,
    stepKey: step?.ref,
    workspace: model.workspace.rootPath,
    nonce,
    [requestScope]: model.workspace,
  };
  const reviewLens = reviewLensFor(location, lens);
  const entry = {
    flowId: flow.flowId,
    stepKey: step?.ref,
    fieldName: location.fieldName,
    item: location.item,
    viaLabel,
    lens: restoreLens ?? reviewLens ?? lens,
  };
  const sequence = step?.sequence ?? null;
  const change: StoryNavigationChange = {
    type: 'locate',
    flow,
    sequence,
    request,
    reviewLens,
    restoreLens,
  };
  return {
    next: {
      nonce,
      canReuse: true,
      ...withCursor(context, { entry, request, awaitingView: true }),
    },
    change,
  };
}

function validEntry(
  model: NavigationModel,
  flowId: string,
  stepKey: string | undefined,
) {
  const flow = flowOf(model, flowId);
  return (
    flow !== undefined &&
    (stepKey === undefined ||
      exactStoryStep(model, flow, stepKey) !== undefined)
  );
}

export const editorStoryNavigationMachine = setup({
  types: {
    context: {} as NavigationContext,
    events: {} as NavigationEvent,
  },
  guards: {
    currentModel: ({ context, event }) => context.model === event.model,
    currentCursor: ({ context, event }) =>
      context.model === event.model &&
      'from' in event &&
      !!event.from &&
      context.cursor === event.from,
  },
}).createMachine({
  context: { ...emptyHistory, nonce: 0, canReuse: false },
  on: {
    SYNC: {
      actions: enqueueActions(({ context, event, enqueue }) => {
        const { model, view, apply } = event;
        const previous = context.model?.workspace;
        const samePath =
          !previous || previous.rootPath === model.workspace.rootPath;
        const sameHandle =
          samePath && previous?.persistenceId === model.workspace.persistenceId;
        const scopeChanged =
          previous !== undefined && previous !== model.workspace;
        const existing =
          samePath && view.flowId ? flowOf(model, view.flowId) : undefined;
        const pinned =
          context.cursor?.entry.flowId === existing?.flowId
            ? context.cursor
            : undefined;
        const next = { ...context, ...(!sameHandle && emptyHistory), model };
        if (sameHandle && context.model?.index !== model.index) {
          next.past = context.past.filter(({ flowId, stepKey }) =>
            validEntry(model, flowId, stepKey),
          );
          next.future = context.future.filter(({ flowId, stepKey }) =>
            validEntry(model, flowId, stepKey),
          );
          next.remembered = new Map(
            Array.from(context.remembered).filter(([flowId, stepKey]) =>
              validEntry(model, flowId, stepKey),
            ),
          );
        }
        const primary = model.primary && flowOf(model, model.primary.flowId);
        if (
          !existing ||
          (view.request?.source === 'initial' &&
            existing.source === 'structural' &&
            primary?.source === 'authored' &&
            primary.primaryContextRef === existing.primaryContextRef)
        ) {
          if (primary) {
            const { next: selected, change } = visit(
              next,
              model,
              primary,
              defaultStep(model, primary),
              { flowId: primary.flowId, source: 'initial' },
              view.lens,
            );
            enqueue.assign({ ...next, ...selected });
            enqueue(() => apply(change));
          } else {
            enqueue.assign({ ...next, cursor: undefined });
            if (view.flowId !== null) enqueue(() => apply({ type: 'clear' }));
          }
          return;
        }

        // The surface uses a sequence. Reconcile an existing selection against
        // its occurrence ref before reading that sequence in a different model.
        const modelChanged =
          scopeChanged || context.model?.index !== model.index;
        const pinnedRef =
          modelChanged && pinned
            ? pinned.entry.stepKey
            : existing.steps.find(({ sequence }) => sequence === view.sequence)
                ?.ref;
        const step = exactStoryStep(model, existing, pinnedRef);
        const sequence = step?.sequence ?? null;
        const request =
          !scopeChanged &&
          view.request?.flowId === existing.flowId &&
          view.request.stepKey === step?.ref
            ? view.request
            : undefined;
        const entry = {
          flowId: existing.flowId,
          stepKey: step?.ref,
          lens: view.lens,
          fieldName: request?.fieldName,
          item: request?.item,
          viaLabel: sameHandle ? pinned?.entry.viaLabel : undefined,
        };
        // Closing a source modal changes reuse eligibility while its pending
        // handoff still owns the same selection.
        const cursor =
          !modelChanged &&
          pinned &&
          !pinned.awaitingView &&
          pinned.request === request &&
          pinned.entry.stepKey === entry.stepKey &&
          pinned.entry.lens === entry.lens
            ? pinned
            : { entry, request };
        enqueue.assign({
          ...next,
          canReuse: view.canReuse,
          ...withCursor(next, cursor),
        });
        if (sequence !== view.sequence)
          enqueue(() => apply({ type: 'step', sequence }));
        else if (scopeChanged && view.request)
          enqueue(() => apply({ type: 'clearRequest' }));
      }),
    },
    LOCATE: {
      guard: 'currentModel',
      actions: enqueueActions(({ context, event, enqueue }) => {
        const { model, location, explicitNull, accepted, apply } = event;
        if (
          requestScope in location &&
          location[requestScope] !== model.workspace
        )
          return;
        const flow = flowOf(model, location.flowId);
        if (!flow) return;
        const explicit = exactStoryStep(model, flow, location.stepKey);
        if (location.stepKey !== undefined && !explicit) return;
        const step = explicitNull
          ? undefined
          : (explicit ??
            exactStoryStep(model, flow, context.remembered.get(flow.flowId)) ??
            defaultStep(model, flow));
        const current = context.cursor;
        const moves =
          current &&
          (current.entry.flowId !== flow.flowId ||
            current.entry.stepKey !== step?.ref);
        const lens = current?.entry.lens ?? 'business';
        const reviewLens = reviewLensFor(location, lens);
        const targetsDetail =
          location.stepKey !== undefined ||
          reviewLens !== undefined ||
          location.fieldName !== undefined;
        enqueue(accepted);
        if (
          current &&
          context.canReuse &&
          !moves &&
          (!targetsDetail || current.awaitingView) &&
          current.entry.fieldName === location.fieldName &&
          current.entry.item?.kind === location.item?.kind &&
          current.entry.item?.id === location.item?.id &&
          (!reviewLens ||
            (reviewLens === lens &&
              current.request &&
              opensReview(current.request)))
        )
          return;
        const { next, change } = visit(
          context,
          model,
          flow,
          step,
          location,
          lens,
          moves
            ? (location.viaLabel ?? sourceLabels[location.source])
            : current?.entry.viaLabel,
        );
        enqueue.assign(
          moves
            ? { ...next, past: [...context.past, current.entry], future: [] }
            : next,
        );
        enqueue(() => apply(change));
      }),
    },
    STEP: {
      guard: 'currentCursor',
      actions: enqueueActions(({ context, event, enqueue }) => {
        const { flowId, stepRef, model, apply, accepted } = event;
        const current = context.cursor!;
        const changesFlow = flowId !== current.entry.flowId;
        if (changesFlow && !event.followFlow) return;
        const flow = flowOf(model, flowId);
        if (!flow) return;
        const step = exactStoryStep(model, flow, stepRef ?? undefined);
        if (stepRef !== null && !step) return;
        if (accepted) enqueue(() => accepted());
        if (changesFlow) {
          const { next, change } = visit(
            context,
            model,
            flow,
            step,
            { flowId, stepKey: step?.ref, source: 'receipt' },
            current.entry.lens,
            sourceLabels.receipt,
          );
          // Playing a modeled branch keeps its explicit return to the fork step.
          enqueue.assign({ ...next, future: [] });
          enqueue(() => apply(change));
          return;
        }
        if (current.entry.stepKey === step?.ref && !event.focus) return;
        enqueue.assign(
          withCursor(context, {
            entry: {
              flowId,
              stepKey: step?.ref,
              lens: current.entry.lens,
              viaLabel: current.entry.viaLabel,
            },
          }),
        );
        enqueue(() =>
          apply({ type: 'step', sequence: step?.sequence ?? null }),
        );
      }),
    },
    RESTORE: {
      guard: 'currentCursor',
      actions: enqueueActions(({ context, event, enqueue }) => {
        const { direction, entry, model, apply } = event;
        const from = context[direction];
        const index = from.indexOf(entry);
        const flow = flowOf(model, entry.flowId);
        if (index < 0 || !flow) return;
        const step = exactStoryStep(model, flow, entry.stepKey);
        if (entry.stepKey !== undefined && !step) return;
        const current = context.cursor!.entry;
        const { lens, ...location } = entry;
        const { next, change } = visit(
          context,
          model,
          flow,
          step,
          {
            ...location,
            engineering: lens === 'engineering',
            source: 'history',
          },
          current.lens,
          entry.viaLabel,
          lens,
        );
        const other = direction === 'past' ? 'future' : 'past';
        enqueue.assign({
          ...next,
          [direction]: from.slice(0, index),
          [other]: [
            ...context[other],
            current,
            ...from.slice(index + 1).reverse(),
          ],
        });
        enqueue(() => apply(change));
      }),
    },
  },
});
