import {
  buildDelivery,
  deliveryStatusFile,
  releaseFilesOf,
} from '@evidence/api';
import {
  compileAcceptancePlan,
  projectAcceptanceTests,
} from '@evidence/acceptance-compiler';
import {
  digestBytes,
  prettyCanonicalJson,
  type DomainModelDocument,
} from '@evidence/schema';
import { workspaceConfigSchema } from '@evidence/delivery-contracts';
import { renderCompiledAcceptancePlan } from '../../src/renderers/suiteRenderer.js';

/** Build local suite and contract inputs for runner tests, without workspace delivery orchestration. */
export const fixtureConfig = workspaceConfigSchema.parse({
  delivery: { auth: { scheme: 'header' } },
});
export const fixtureExecution = {
  auth: fixtureConfig.delivery.auth,
  acceptance: fixtureConfig.acceptance,
};
export function renderRunnerFixture(document: DomainModelDocument) {
  const delivery = buildDelivery(document, fixtureConfig.delivery);
  const projection = projectAcceptanceTests(
    document,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery, execution: fixtureExecution },
  );
  const outputs = releaseFilesOf(delivery);
  const releaseFiles = Object.fromEntries(
    outputs.map(({ path, content }) => [path, content]),
  );
  releaseFiles[deliveryStatusFile] = prettyCanonicalJson({
    status: 'synced',
    modelId: delivery.modelId,
    modelDigest: delivery.digests.model,
    outputs: Object.fromEntries(
      outputs.map(({ path, content }) => [path, digestBytes(content)]),
    ),
  });
  const compiled = compileAcceptancePlan(
    document,
    projection,
    undefined,
    fixtureConfig.delivery,
  );
  return {
    delivery,
    plan: compiled.plan,
    releaseFiles,
    files: renderCompiledAcceptancePlan(compiled, delivery),
  };
}
