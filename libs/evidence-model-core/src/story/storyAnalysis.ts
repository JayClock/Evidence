import type { DomainModelDocument } from '@evidence/schema';

import { buildKeyDataLedger } from '../keyData/keyDataLedger.js';
import { createDomainGraph, type DomainGraph } from '../model/graph.js';
import {
  indexAuthoredTraceGaps,
  resolveStoryTraces,
} from '../trace/storyResolver.js';
import {
  resolveStructuralStoryTraces,
  structuralStoryFindings,
} from '../trace/structuralWalkthrough.js';
import type { FlowScenarioTrace, FlowStepTrace } from '../trace/types.js';
import {
  buildFmCheckReport,
  type FmCheckReport,
} from '../validation/fmCheck.js';
import type { StoryIndex } from './flowStoryProjector.js';
import {
  acceptanceGapKind,
  flowGapSlot,
  modelingGapKind,
  type FlowGapSlot,
  type FlowPrefixProgress,
  type FlowReadinessInput,
  type FlowStepStatus,
} from './flowProgress.js';
import {
  compiledStoryDocumentCalculation,
  completedStoryDocumentStatus,
  storyDocumentReferences,
} from './storyDocument.js';
import { projectStoryBusinessChanges } from './storyBusinessChanges.js';
import type {
  BusinessStoryProjection,
  StoryBusinessChange,
  StoryStateChangeObservation,
} from './types.js';

export interface StoryFlowAnalysis {
  readonly flowId: string;
  readonly prefixProgress: FlowPrefixProgress;
  readonly gapSlots: readonly FlowGapSlot[];
  readonly steps: readonly {
    readonly stepRef: string;
    readonly acceptanceStatus?: FlowStepStatus;
    readonly gapSlots: readonly FlowGapSlot[];
    readonly documentCalculation?: string;
    readonly businessChanges?: readonly StoryBusinessChange[];
  }[];
}

export function resolveModelStoryTraces(
  graph: DomainGraph,
): FlowScenarioTrace[] {
  return [
    ...resolveStoryTraces(graph.document, undefined, graph),
    ...resolveStructuralStoryTraces(graph),
  ];
}

export function buildStoryFindings(model: DomainModelDocument) {
  const { report, validation } = buildFmCheckReport({ model });
  return {
    errors: report.errors,
    strictlyValid: validation.valid,
    gaps: [
      ...report.gaps,
      ...validation.issues.flatMap(({ objectId, message }) =>
        objectId ? [`${objectId}: ${message}`] : [],
      ),
    ],
  };
}

/** Shared gap and frontier rules for full projections and the analysis overlay. */
export function createStoryFlowReviewer(
  graph: DomainGraph,
  report: Pick<FmCheckReport, 'gaps'>,
  readiness: readonly FlowReadinessInput[],
  includeReadiness = true,
) {
  const byStory = new Map(readiness.map((item) => [item.storyId, item]));
  const stepGaps = indexAuthoredTraceGaps(graph, report);
  const dataGaps = Map.groupBy(
    buildKeyDataLedger(graph.document).decisionOwed,
    ({ entityRef }) => entityRef,
  );
  return (flow: FlowScenarioTrace) => {
    if (flow.source === 'structural')
      return structuralStoryFindings(flow, graph, report, dataGaps);

    const rehearsal = byStory.get(flow.flowId);
    const compiled = includeReadiness ? rehearsal : undefined;
    let observedByStepRef:
      | Map<string, readonly StoryStateChangeObservation[]>
      | undefined;
    for (const { stepKey, stateChanges, status } of rehearsal?.steps ?? [])
      if (stepKey && stateChanges?.length && status === 'compiled')
        (observedByStepRef ??= new Map()).set(stepKey, stateChanges);
    const gapSlots: FlowGapSlot[] = [];
    const steps = flow.steps.map((step) => {
      const result = compiled?.steps[step.sequence - 1];
      const businessChanges = projectStoryBusinessChanges(
        graph,
        step.ref,
        observedByStepRef?.get(step.ref),
      );
      const gaps = stepGaps(step.entityId);
      for (const gap of gaps)
        gapSlots.push(
          flowGapSlot(
            flow.flowId,
            step,
            modelingGapKind(gap),
            gap.slice(gap.indexOf(':') + 1).trim(),
          ),
        );
      for (const { attribute } of dataGaps.get(step.entityId) ?? [])
        gapSlots.push(
          flowGapSlot(
            flow.flowId,
            step,
            'missing_data_source',
            '当前字段的数据来源尚待确认',
            attribute,
          ),
        );
      for (const { kind, message, fieldName } of result?.ownGaps ?? [])
        gapSlots.push(
          flowGapSlot(
            flow.flowId,
            step,
            acceptanceGapKind(kind),
            message,
            fieldName,
          ),
        );
      if (
        !step.asOf &&
        !result?.ownGaps.some(({ kind }) => kind === 'missing_as_of')
      )
        gapSlots.push(
          flowGapSlot(
            flow.flowId,
            step,
            'missing_as_of',
            '尚未设定模拟演练时点',
          ),
        );
      return {
        ...step,
        gaps,
        acceptanceStatus: result?.status,
        ...(businessChanges && { businessChanges }),
      };
    });
    gapSlots.sort(
      (a, b) =>
        a.stepSequence - b.stepSequence ||
        Number(a.category === 'example') - Number(b.category === 'example'),
    );
    const firstModelingSlot = gapSlots.find(
      ({ category }) => category === 'modeling',
    );
    const firstExample = gapSlots.find(
      ({ category }) => category === 'example',
    );
    const acceptanceFrontier = compiled
      ? compiled.frontierStepSequence
      : firstExample?.stepSequence;
    const modelingFrontier =
      firstModelingSlot &&
      (!compiled || acceptanceFrontier !== undefined) &&
      (acceptanceFrontier === undefined ||
        firstModelingSlot.stepSequence <= acceptanceFrontier)
        ? firstModelingSlot.stepSequence
        : undefined;
    const prefixProgress: FlowPrefixProgress = {
      compiledCount: compiled?.compiledPrefixLength ?? 0,
      totalCount: flow.steps.length,
      frontierStepSequence: modelingFrontier ?? acceptanceFrontier,
      frontierCategory:
        modelingFrontier === undefined
          ? compiled?.frontierCategory
          : 'modeling',
      ...(firstExample && {
        rehearsalRange: {
          fromStep: firstExample.stepSequence,
          toStep: gapSlots.findLast(({ category }) => category === 'example')!
            .stepSequence,
        },
      }),
      ...(compiled && {
        modelingReadyPrefixLength: Math.min(
          compiled.modelingReadyPrefixLength,
          firstModelingSlot
            ? firstModelingSlot.stepSequence - 1
            : flow.steps.length,
        ),
      }),
    };
    return { steps, prefixProgress, gapSlots };
  };
}

/** Analyze the same traces used for reading, without generating any narration. */
export function analyzeStoryFlows(
  model: DomainModelDocument,
  readiness: readonly FlowReadinessInput[],
  index?: StoryIndex,
): StoryFlowAnalysis[] {
  const graph = index?.graph ?? createDomainGraph(model);
  const flows = index?.flows ?? resolveModelStoryTraces(graph);
  if (!flows.length) return [];
  const findings = buildStoryFindings(model);
  const review = createStoryFlowReviewer(
    graph,
    findings,
    readiness,
    model.stories.length > 0 && findings.strictlyValid,
  );
  return flows.map((flow) => {
    const { prefixProgress, gapSlots, steps } = review(flow);
    const slotsBySequence = Map.groupBy(
      gapSlots,
      ({ stepSequence }) => stepSequence,
    );
    let references:
      | ((step: FlowStepTrace, ref: string) => string | undefined)
      | undefined;
    const calculationOptions = {
      referenceLabel: (step: FlowStepTrace, ref: string) =>
        (references ??= storyDocumentReferences(steps))(step, ref),
    };
    return {
      flowId: flow.flowId,
      prefixProgress,
      gapSlots,
      steps: steps.map((step) => {
        const { ref, sequence, acceptanceStatus, businessChanges } = step;
        const documentCalculation = compiledStoryDocumentCalculation(
          step,
          graph,
          calculationOptions,
        );
        return {
          stepRef: ref,
          ...(acceptanceStatus !== undefined && { acceptanceStatus }),
          gapSlots: slotsBySequence.get(sequence) ?? [],
          ...(documentCalculation !== undefined && { documentCalculation }),
          ...(businessChanges && { businessChanges }),
        };
      }),
    };
  });
}

export function storyGapStatusLabel(
  source: BusinessStoryProjection['source'],
  gapSlots: readonly FlowGapSlot[],
  asOf: string | undefined,
): string | undefined {
  if (source === 'structural') return '仅预览';
  if (gapSlots.some(({ category }) => category === 'modeling'))
    return '模型规范待澄清';
  if (gapSlots.length || !asOf) return '待补示例单据';
  return undefined;
}

/** Overlay readiness and replay evidence without rebuilding the story body. */
export function applyStoryAnalysis(
  projection: BusinessStoryProjection,
  analysis: StoryFlowAnalysis,
): BusinessStoryProjection {
  if (projection.flowId !== analysis.flowId) return projection;
  const byRef = new Map(analysis.steps.map((step) => [step.stepRef, step]));
  return {
    ...projection,
    prefixProgress: analysis.prefixProgress,
    gapSlots: analysis.gapSlots,
    scenes: projection.scenes.map((scene) => {
      const step =
        scene.stepRef === undefined ? undefined : byRef.get(scene.stepRef);
      if (!step) return scene;
      const { documentCard } = scene;
      const { acceptanceStatus, gapSlots } = step;
      const statusLabel =
        storyGapStatusLabel(projection.source, gapSlots, scene.timing.rawIso) ??
        (scene.gapSlots?.length
          ? completedStoryDocumentStatus(
              scene.activity.verb,
              documentCard.isBreach,
            )
          : documentCard.statusLabel);
      const calculation = step.documentCalculation ?? documentCard.calculation;
      const { businessChanges } = step;
      const cardChanged =
        statusLabel !== documentCard.statusLabel ||
        calculation !== documentCard.calculation ||
        businessChanges !== documentCard.businessChanges;
      if (
        !cardChanged &&
        acceptanceStatus === scene.acceptanceStatus &&
        (gapSlots === scene.gapSlots ||
          (gapSlots.length === 0 && scene.gapSlots?.length === 0))
      )
        return scene;
      const { acceptanceStatus: _previousStatus, ...body } = scene;
      let card = documentCard;
      if (cardChanged) {
        const { businessChanges: _previousChanges, ...rest } = documentCard;
        card = {
          ...rest,
          statusLabel,
          ...(calculation !== undefined && { calculation }),
          ...(businessChanges && { businessChanges }),
        };
      }
      return {
        ...body,
        ...(acceptanceStatus !== undefined && { acceptanceStatus }),
        gapSlots,
        documentCard: card,
      };
    }),
  };
}
