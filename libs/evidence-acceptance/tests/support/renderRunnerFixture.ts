import {
  buildDelivery,
  releaseFilesOf,
  splitOpenApiContract,
  type HypermediaFormat,
} from '@evidence-poc/evidence-api';
import { projectAcceptanceTests } from '@evidence-poc/evidence-acceptance-compiler';
import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import { renderAcceptanceSuite } from '../../src/renderers/suiteRenderer.js';

/** Build local suite and contract inputs for runner tests, without workspace delivery orchestration. */
export function renderRunnerFixture(
  document: DomainModelDocument,
  hypermediaFormat?: HypermediaFormat,
  bruno = true,
) {
  const delivery = buildDelivery(document, hypermediaFormat);
  const split = splitOpenApiContract(delivery.openapi);
  const projection = projectAcceptanceTests(
    document,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery },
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
      bruno,
      indexContext: { delivery, model: document, split },
    }),
  };
}
