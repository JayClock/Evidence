import {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
  verifyWorkspaceDeliverables,
} from '@evidence-poc/evidence-delivery-pipeline';
import { watchDelivery } from './watchDelivery.js';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { getWorkspace, readSourceModel } from '../model.js';

export async function exportCommand(
  values: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const workspace = getWorkspace(context, values);
  const explicitFormat = stringOption(values.hypermedia);
  if (
    explicitFormat !== undefined &&
    explicitFormat !== 'hal' &&
    explicitFormat !== 'hal-forms'
  )
    throw new Error('--hypermedia must be hal or hal-forms');
  const watch = values.watch === true;
  const verify = values.verify === true;
  const githubOnly = values.githubOnly === true;
  if (
    githubOnly &&
    (values.github === false || values.openapi || values.tests || watch)
  )
    throw new Error('--github-only is exclusive with other output selections');
  if (watch) {
    if (values.tests || verify)
      throw new Error(
        '--watch syncs the OpenAPI draft and cannot be combined with --tests or --verify',
      );
    return watchDelivery(workspace.root, explicitFormat, context);
  }
  const openapi = !githubOnly && (values.openapi === true || !values.tests);
  const tests = !githubOnly && (values.tests === true || !values.openapi);
  const { document, rulePaths } = await readSourceModel(workspace.model);
  const plan = await planWorkspaceDeliverables(workspace, document, {
    openapi,
    tests,
    verify,
    rulePaths,
    overrides: {
      ...(explicitFormat !== undefined && { hypermediaFormat: explicitFormat }),
      ...(typeof values.bruno === 'boolean' && { bruno: values.bruno }),
      ...(typeof values.agentsMd === 'boolean' && {
        agentsMd: values.agentsMd,
      }),
      ...(typeof values.github === 'boolean'
        ? { githubWorkflows: values.github }
        : githubOnly
          ? { githubWorkflows: true }
          : {}),
    },
    githubWorkflowsFallback: 'default',
    inferBrunoFromDisk: verify && tests,
  });
  for (const warning of plan.warnings)
    context.stderr(`${warning.code}: ${warning.message}`);
  if (verify) {
    const differences = verifyWorkspaceDeliverables(workspace, plan);
    if (differences.length) {
      context.stderr(
        differences
          .map(
            ({ kind, path, section }) =>
              `${kind.toUpperCase()}: ${path}${section ? ' (' + section + ' section)' : ''}`,
          )
          .join('\n'),
      );
      return 1;
    }
    context.stdout(
      'Deliverables synchronized (exact byte comparison; no files written).',
    );
    return 0;
  }
  await commitWorkspaceDeliverables(workspace, plan);
  const stats = plan.stats;
  if (stats)
    context.stdout(
      `OpenAPI 3.1 validation: PASSED (${stats.endpointCount} endpoints)\nAcceptance: ${stats.flowCount} flows, ${stats.stepCount} steps (Authored: ${stats.authoredFlowCount}, Rule counterexamples: ${stats.ruleCounterexampleFlowCount}, Derived: ${stats.derivedFlowCount})`,
    );
  if (plan.releaseFiles) context.stdout(workspace.release);
  if (plan.acceptanceFiles) context.stdout(workspace.acceptance);
  if (plan.workflows) context.stdout(workspace.workflows);
  return 0;
}
