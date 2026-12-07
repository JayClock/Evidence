import {
  DomainModelDocumentSyntaxSchema,
  prettyCanonicalJson as canonicalJson,
  type DomainModelDocument,
} from '@evidence-poc/evidence-schema';
import {
  analyzeCelExpression,
  collectCelCandidates,
} from '@evidence-poc/evidence-cel';
import {
  completenessFindings,
  createDomainGraph,
} from '@evidence-poc/evidence-model-core';
import type { ApiSelectionDocument } from '@evidence-poc/evidence-model-io';
import {
  errorDiagnostic,
  hasErrors,
  normalizeDiagnostics,
  type Diagnostic,
} from '../diagnostics.js';
import type { HypermediaFormat } from '../hypermedia/format.js';
import { digestBytes } from '../model/modelIndex.js';
import {
  splitOpenApiContract,
  type DeliveryFile,
} from '../openapi/splitContract.js';
import { assertOpenApiContract } from '../openapi/validateContract.js';
import { buildDelivery } from '../projection/projector.js';

export type DeliveryPlan = {
  modelId: string;
  modelDigest: string;
  issues: readonly Diagnostic[];
} & (
  | { status: 'synced'; files: readonly DeliveryFile[] }
  | { status: 'blocked' }
);

/** A draft is one contract: any blocking diagnostic retains the last valid tree. */
export async function planDelivery(
  input: DomainModelDocument,
  hypermediaFormat?: HypermediaFormat,
  selection?: ApiSelectionDocument,
): Promise<DeliveryPlan> {
  const modelId = input.manifest.id;
  let modelDigest = `sha256:${digestBytes(canonicalJson(input))}`;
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
    const snapshot = buildDelivery(model, hypermediaFormat, selection);
    modelDigest = snapshot.digests.model;
    diagnostics.push(...snapshot.diagnostics);
    for (const { entityRef, message } of completenessFindings(model))
      diagnostics.push(errorDiagnostic('FM_INCOMPLETE', message, entityRef));
    const graph = createDomainGraph(model);
    for (const rule of model.rules) {
      for (const { code, message } of analyzeCelExpression({
        expression: rule.expression,
        candidates: collectCelCandidates({
          graph,
          ruleId: rule.id,
          entityRef: rule.target?.entityRef ?? rule.contextRef,
        }),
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
