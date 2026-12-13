import {
  DomainModelDocumentSyntaxSchema,
  type DeliveryProjectionPolicy,
  type DomainModelDocument,
} from '@evidence/schema';
import {
  analyzeCelExpression,
  collectCelCandidates,
  type CelCandidate,
} from '@evidence/cel';
import {
  aggregateCollectionName,
  aggregateTree,
  completenessFindings,
  digestOf,
  type AggregateNode,
} from '@evidence/model-core';
import type { ApiSelectionDocument } from '@evidence/model-io';
import {
  errorDiagnostic,
  hasErrors,
  normalizeDiagnostics,
  type Diagnostic,
} from '../diagnostics.js';
import {
  splitOpenApiContract,
  type DeliveryFile,
} from '../openapi/splitContract.js';
import { assertOpenApiContract } from '../openapi/validateContract.js';
import { loadModelFromDocument } from '../model/modelIndex.js';
import {
  buildProjection,
  type BuildProjectionInput,
} from '../projection/projector.js';

export type DeliveryPlan = {
  modelId: string;
  modelDigest: string;
  issues: readonly Diagnostic[];
} & (
  | { status: 'synced'; files: readonly DeliveryFile[] }
  | { status: 'blocked' }
);

const writeVariables: readonly CelCandidate[] = [
  'previous',
  'next',
  'operation',
].map((alias) => ({
  alias,
  label: alias,
  attributes: [],
}));

/** A draft is one contract: any blocking diagnostic retains the last valid tree. */
export async function planDelivery(
  input: DomainModelDocument,
  selection?: ApiSelectionDocument,
  policy?: DeliveryProjectionPolicy,
  includeExample?: BuildProjectionInput['includeExample'],
): Promise<DeliveryPlan> {
  const modelId = input.manifest.id;
  let modelDigest = digestOf(input);
  const diagnostics: Diagnostic[] = [];
  const blocked = (): DeliveryPlan => ({
    modelId,
    modelDigest,
    status: 'blocked',
    issues: normalizeDiagnostics(diagnostics),
  });
  const parsed = DomainModelDocumentSyntaxSchema.safeParse(input);
  if (!parsed.success) {
    diagnostics.push(
      ...parsed.error.issues.map(({ path, message }) =>
        errorDiagnostic(
          'FM_INVALID',
          message,
          undefined,
          path.map(String).join('.'),
        ),
      ),
    );
    return blocked();
  }
  const model = parsed.data;
  try {
    const index = loadModelFromDocument(model).index!;
    const { graph } = index;
    const { projection: snapshot } = buildProjection({
      index,
      selection,
      policy,
      includeExample,
    });
    modelDigest = snapshot.digests.model;
    diagnostics.push(...snapshot.diagnostics);
    for (const { entityRef, message } of completenessFindings(model))
      diagnostics.push(errorDiagnostic('FM_INCOMPLETE', message, entityRef));
    let childrenByParent: Map<string | undefined, AggregateNode[]> | undefined;
    for (const rule of model.rules) {
      let candidates = collectCelCandidates({
        graph,
        ruleId: rule.id,
        entityRef: rule.target?.entityRef ?? rule.contextRef,
      });
      if (
        rule.trigger?.event === 'before_write' ||
        rule.trigger?.event === 'on_write'
      ) {
        const children = (childrenByParent ??= Map.groupBy(
          aggregateTree(model).values(),
          ({ parentRef }) => parentRef,
        ));
        candidates = [
          ...candidates.map((candidate) => ({
            ...candidate,
            attributes:
              candidate.ref === undefined
                ? candidate.attributes
                : [
                    ...candidate.attributes,
                    ...(children.get(candidate.ref) ?? []).map(
                      ({ entity }) => ({
                        name: aggregateCollectionName(entity.key),
                        label: entity.label,
                        valueType: 'list' as const,
                      }),
                    ),
                  ],
          })),
          ...writeVariables,
        ];
      }
      for (const { code, message } of analyzeCelExpression({
        expression: rule.expression,
        candidates,
      }).diagnostics)
        diagnostics.push(errorDiagnostic(code, message, rule.id));
    }
    if (hasErrors(diagnostics)) return blocked();
    const { files } = splitOpenApiContract(snapshot.openapi);
    await assertOpenApiContract(files);
    return {
      modelId,
      modelDigest,
      status: 'synced',
      issues: normalizeDiagnostics(diagnostics),
      files,
    };
  } catch (error) {
    diagnostics.push(
      errorDiagnostic(
        'API_DRAFT_INVALID',
        error instanceof Error ? error.message : String(error),
      ),
    );
    return blocked();
  }
}
