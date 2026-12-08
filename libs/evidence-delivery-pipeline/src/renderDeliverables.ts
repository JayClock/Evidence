import type {
  openWorkspace,
  ResolvedWorkspaceConfig,
} from '@evidence/model-io';
import { readWorkspaceDeliverableInputs } from './workspaceConfig.js';
import type {
  DeliveryProjectionPolicy,
  DomainModelDocument,
} from '@evidence/schema';
import {
  buildDelivery,
  splitOpenApiContract,
  type HypermediaFormat,
  type ApiSelectionDocument,
  type Diagnostic,
  hasErrors,
  assertOpenApiContract,
  releaseFilesOf,
} from '@evidence/api';
import { projectAcceptanceTests } from '@evidence/acceptance-compiler';
import { indexPaths, renderAcceptanceSuite } from '@evidence/acceptance';
import {
  renderAgentsEntryBlock,
  renderWorkspaceIndex,
} from './workspaceIndex.js';

function validatedDelivery(
  model: DomainModelDocument,
  hypermediaFormat?: HypermediaFormat,
  selection?: ApiSelectionDocument,
  policy?: DeliveryProjectionPolicy,
) {
  const delivery = buildDelivery(model, hypermediaFormat, selection, policy);
  if (hasErrors(delivery.diagnostics))
    throw new Error(
      delivery.diagnostics
        .map((item) => `${item.code}: ${item.message}`)
        .join('\n'),
    );
  return delivery;
}

/** Compile a baseline through the same delivery validation as an export. */
export async function compileWorkspaceAcceptanceBaseline(
  workspace: ReturnType<typeof openWorkspace>,
  model: DomainModelDocument,
) {
  const { effectiveConfig, selection } =
    readWorkspaceDeliverableInputs(workspace);
  const delivery = validatedDelivery(
    model,
    effectiveConfig.delivery.hypermediaFormat,
    selection,
    effectiveConfig.delivery,
  );
  await assertOpenApiContract(delivery.openapi);
  return projectAcceptanceTests(
    model,
    delivery.routes,
    undefined,
    delivery.openapi,
    {
      delivery,
      execution: {
        auth: effectiveConfig.delivery.auth,
        acceptance: effectiveConfig.acceptance,
      },
    },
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
    effectiveConfig?: ResolvedWorkspaceConfig;
    rulePaths?: ReadonlyMap<string, string>;
  },
) {
  const delivery = validatedDelivery(
    model,
    options.hypermediaFormat,
    options.selection,
    options.effectiveConfig?.delivery,
  );
  const files: Record<string, string> = {};
  const split = splitOpenApiContract(delivery.openapi);
  await assertOpenApiContract(split.files);
  const releaseFiles = options.openapi
    ? Object.fromEntries(
        releaseFilesOf(delivery, split).map(({ path, content }) => [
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
        {
          delivery,
          ...(options.effectiveConfig && {
            execution: {
              auth: options.effectiveConfig.delivery.auth,
              acceptance: options.effectiveConfig.acceptance,
            },
          }),
        },
      )
    : undefined;
  if (projection)
    Object.assign(
      files,
      renderAcceptanceSuite(projection, {
        ...options,
        indexContext: { delivery, model, split, rulePaths: options.rulePaths },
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
    ruleCounterexampleFlowCount:
      projection?.flows.filter(({ origin }) => origin === 'rule_counterexample')
        .length ?? 0,
    derivedFlowCount:
      projection?.flows.filter(({ origin }) => origin === 'derived').length ??
      0,
    stepCount:
      projection?.flows.reduce((total, flow) => total + flow.steps.length, 0) ??
      0,
  };
}
