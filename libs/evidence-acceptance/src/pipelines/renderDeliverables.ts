import type { DomainModelDocument } from '@evidence-poc/evidence-schema';
import {
  buildDelivery,
  projectDeployment,
  type HypermediaFormat,
  type DeploymentOverlay,
  type ApiSelectionDocument,
  type Diagnostic,
  hasErrors,
  assertOpenApiContract,
  releaseFilesOf,
} from '@evidence-poc/evidence-api';
import { projectAcceptanceTests } from '../compiler/projectSuite.js';
import {
  indexPaths,
  renderAgentsEntryBlock,
  renderWorkspaceIndex,
} from '../renderers/bruno/contractIndexProtocol.js';
import { renderAcceptanceSuite } from '../renderers/suiteRenderer.js';

async function validatedDelivery(
  model: DomainModelDocument,
  hypermediaFormat?: HypermediaFormat,
  selection?: ApiSelectionDocument,
) {
  const delivery = buildDelivery(model, hypermediaFormat, selection);
  if (hasErrors(delivery.diagnostics))
    throw new Error(
      delivery.diagnostics
        .map((item) => `${item.code}: ${item.message}`)
        .join('\n'),
    );
  await assertOpenApiContract(delivery.openapi);
  return delivery;
}

/** Compile a baseline through the same delivery validation as an export. */
export async function compileAcceptanceBaseline(
  model: DomainModelDocument,
  hypermediaFormat?: HypermediaFormat,
  selection?: ApiSelectionDocument,
) {
  const delivery = await validatedDelivery(model, hypermediaFormat, selection);
  return projectAcceptanceTests(
    model,
    delivery.routes,
    undefined,
    delivery.openapi,
    { delivery },
  );
}

/** Compile everything before the caller atomically publishes a single output tree. */
export async function renderDeliverables(
  model: DomainModelDocument,
  options: {
    openapi: boolean;
    tests: boolean;
    bruno?: boolean;
    hypermediaFormat?: HypermediaFormat;
    selection?: ApiSelectionDocument;
    deploymentOverlay?: DeploymentOverlay;
  },
) {
  const delivery = await validatedDelivery(
    model,
    options.hypermediaFormat,
    options.selection,
  );
  const files: Record<string, string> = {};
  const deployment =
    options.deploymentOverlay &&
    projectDeployment(delivery, model, options.deploymentOverlay);
  const releaseFiles = options.openapi
    ? Object.fromEntries(
        releaseFilesOf(delivery, deployment).map(({ path, content }) => [
          path,
          content,
        ]),
      )
    : {};
  const projection = options.tests
    ? projectAcceptanceTests(
        model,
        delivery.routes,
        undefined,
        delivery.openapi,
        { delivery },
      )
    : undefined;
  if (projection)
    Object.assign(
      files,
      renderAcceptanceSuite(projection, {
        ...options,
        indexContext: { delivery, model, deployment },
      }),
    );
  const warnings: Diagnostic[] = delivery.diagnostics.filter(
    (issue) => issue.severity === 'warning',
  );
  return {
    files,
    releaseFiles,
    workspaceIndex: {
      path: indexPaths.workspaceIndexFile,
      content: renderWorkspaceIndex(),
    },
    agentsEntryBlock: renderAgentsEntryBlock(),
    contexts: delivery.contexts,
    warnings,
    endpointCount: delivery.routes.length,
    flowCount: projection?.flows.length ?? 0,
    authoredFlowCount:
      projection?.flows.filter(({ origin }) => origin === 'authored').length ??
      0,
    derivedFlowCount:
      projection?.flows.filter(({ origin }) => origin === 'derived').length ??
      0,
    stepCount:
      projection?.flows.reduce((total, flow) => total + flow.steps.length, 0) ??
      0,
  };
}
