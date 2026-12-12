import {
  buildDelivery,
  releaseFilesOf,
  splitOpenApiContract,
} from '@evidence/api';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import {
  workspaceConfigSchema,
  type DomainModelDocument,
} from '@evidence/schema';
import { renderAcceptanceSuite } from '../../src/renderers/suiteRenderer.js';

/** Build local suite and contract inputs for runner tests, without workspace delivery orchestration. */
export const fixtureConfig = workspaceConfigSchema.parse({
  delivery: { auth: { scheme: 'header' } },
});
export const fixtureExecution = {
  auth: fixtureConfig.delivery.auth,
  acceptance: fixtureConfig.acceptance,
};
export function renderRunnerFixture(document: DomainModelDocument) {
  const delivery = buildDelivery(document, undefined, fixtureConfig.delivery);
  const split = splitOpenApiContract(delivery.openapi);
  const projection = projectAcceptanceTests(
    document,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery, execution: fixtureExecution },
  );
  return {
    delivery,
    releaseFiles: Object.fromEntries(
      releaseFilesOf(delivery, split).map(({ path, content }) => [
        path,
        content,
      ]),
    ),
    files: renderAcceptanceSuite(projection, {
      indexContext: { delivery, model: document, split },
    }),
  };
}
