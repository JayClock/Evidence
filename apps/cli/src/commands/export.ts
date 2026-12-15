import {
  commitWorkspaceDeliverables,
  planWorkspaceDeliverables,
  verifyWorkspaceDeliverables,
} from '@evidence/delivery-pipeline';
import { watchDelivery } from './watchDelivery.js';
import { reportPendingAssumptions } from './pendingAssumptions.js';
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
  const watch = values.watch === true;
  const verify = values.verify === true;
  const strict = values.strict === true;
  if (strict && !verify) throw new Error('--strict requires --verify');
  const githubOnly = values.githubOnly === true;
  if (
    githubOnly &&
    (values.github === false || values.openapi || values.tests || watch)
  )
    throw new Error('--github-only is exclusive with other output selections');
  const confirm = stringOption(values.confirmRemoval);
  const sunset = stringOption(values.deprecateRemoved);
  if (
    (confirm || sunset) &&
    ((confirm && sunset) ||
      verify ||
      watch ||
      githubOnly ||
      (values.tests && !values.openapi))
  )
    throw new Error('Choose one removal decision for an OpenAPI export');
  if (watch) {
    if (values.openapi || values.tests || verify)
      throw new Error(
        '--watch syncs all model artifacts and cannot be combined with --openapi, --tests or --verify',
      );
    if (values.github !== undefined || values.agentsMd !== undefined)
      throw new Error(
        '--watch uses workspace settings; remove the GitHub or agent entry flags',
      );
    return watchDelivery(workspace.root, context);
  }
  const openapi = !githubOnly && (values.openapi === true || !values.tests);
  const tests = !githubOnly && (values.tests === true || !values.openapi);
  const { document, rulePaths } = await readSourceModel(workspace.model);
  const plan = await planWorkspaceDeliverables(workspace, document, {
    openapi,
    tests,
    verify,
    rulePaths,
    removal: confirm ? { confirm } : sunset ? { sunset } : undefined,
    overrides: {
      ...(typeof values.agentsMd === 'boolean' && {
        agentsMd: values.agentsMd,
      }),
      ...(typeof values.github === 'boolean'
        ? { githubWorkflows: values.github }
        : githubOnly
          ? { githubWorkflows: true }
          : {}),
    },
  });
  for (const warning of plan.warnings)
    context.stderr(`${warning.code}: ${warning.message}`);
  const pendingGateFailed = reportPendingAssumptions(
    context,
    plan.pendingAssumptions,
    strict,
  );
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
    if (pendingGateFailed) return 1;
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
