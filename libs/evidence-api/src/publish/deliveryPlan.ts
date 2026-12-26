import {
  DomainModelDocumentSyntaxSchema,
  type DomainModelDocument,
} from '@evidence/schema';
import type { DeliveryProjectionPolicy } from '@evidence/delivery-contracts';
import {
  digestOf,
  pendingAssumptionsOf,
  type PendingAssumption,
} from '@evidence/model-core';
import {
  errorDiagnostic,
  hasErrors,
  normalizeDiagnostics,
  type Diagnostic,
} from '../diagnostics.js';
import { openApiFile, type DeliveryFile } from '../openapi/contractDocument.js';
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
  pendingAssumptions?: readonly PendingAssumption[];
} & (
  | { status: 'synced'; files: readonly DeliveryFile[] }
  | { status: 'blocked' }
);

/** Delivery is one contract: any blocking diagnostic retains the last valid tree. */
export async function planDelivery(
  input: DomainModelDocument,
  policy?: DeliveryProjectionPolicy,
  includeExample?: BuildProjectionInput['includeExample'],
): Promise<DeliveryPlan> {
  const modelId = input.manifest.id;
  let modelDigest = digestOf(input);
  let pendingAssumptions: PendingAssumption[] = [];
  const diagnostics: Diagnostic[] = [];
  const blocked = (): DeliveryPlan => ({
    modelId,
    modelDigest,
    status: 'blocked',
    issues: normalizeDiagnostics(diagnostics),
    pendingAssumptions,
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
  pendingAssumptions = pendingAssumptionsOf(model);
  try {
    const index = loadModelFromDocument(model, { modelDigest }).index!;
    const { projection: snapshot } = buildProjection({
      index,
      policy,
      includeExample,
    });
    modelDigest = snapshot.digests.model;
    diagnostics.push(...snapshot.diagnostics);
    if (hasErrors(diagnostics)) return blocked();
    await assertOpenApiContract(snapshot.openapi);
    const files = [openApiFile(snapshot.openapi)];
    return {
      modelId,
      modelDigest,
      status: 'synced',
      issues: normalizeDiagnostics(diagnostics),
      pendingAssumptions,
      files,
    };
  } catch (error) {
    diagnostics.push(
      errorDiagnostic(
        'API_DELIVERY_INVALID',
        error instanceof Error ? error.message : String(error),
      ),
    );
    return blocked();
  }
}
