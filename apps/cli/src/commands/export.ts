import { deliverWorkspace } from '@evidence/runtime/delivery';
import { watchDelivery } from './watchDelivery.js';
import { reportPendingAssumptions } from './pendingAssumptions.js';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { getWorkspace } from '../model.js';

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
  const { plan, differences, implementationValidation } =
    await deliverWorkspace(workspace.root, {
      ...(githubOnly
        ? { openapi: false, tests: false }
        : {
            ...(values.openapi === true && { openapi: true }),
            ...(values.tests === true && { tests: true }),
          }),
      verify,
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
    const validation = implementationValidation?.data;
    if (validation && validation.conclusion !== 'passed') {
      for (const { reason } of validation.findings) context.stderr(reason);
    }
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
    if (pendingGateFailed || (validation && validation.conclusion !== 'passed'))
      return 1;
    context.stdout(
      'Deliverables synchronized (exact byte comparison; no files written).',
    );
    return 0;
  }
  const stats = plan.stats;
  if (stats)
    context.stdout(
      `OpenAPI 3.1 validation: PASSED (${stats.endpointCount} endpoints)\nAcceptance: ${stats.flowCount} flows, ${stats.stepCount} steps (Authored: ${stats.authoredFlowCount}, Rule counterexamples: ${stats.ruleCounterexampleFlowCount}, Derived: ${stats.derivedFlowCount})`,
    );
  if (plan.releaseFiles) context.stdout(workspace.release);
  if (plan.acceptanceFiles) context.stdout(workspace.acceptance);
  if (plan.workflows) context.stdout(workspace.workflows);
  if (plan.development) {
    const { types, mock, flows, unsupported, stale } = plan.development;
    context.stdout(`Development targets: ${[...types, ...mock].join(', ')}`);
    if (types.includes('typescript'))
      context.stdout(
        'TypeScript: .evidence/delivery/development/types/api.d.ts',
      );
    if (stale) {
      context.stdout('Development files are stale. Run evidence export.');
    } else if (mock.length) {
      context.stdout(
        'Scenarios: .evidence/delivery/development/mock/scenarios.json',
      );
      context.stdout(`Replayable flows (${flows.length}): ${flows.join(', ')}`);
      for (const { flowId, occurrenceId, reason } of unsupported)
        context.stdout(`Unsupported ${flowId} / ${occurrenceId}: ${reason}`);
      if (mock.includes('http') && flows.length)
        context.stdout(
          `From the workspace root, run evidence mock --flow ${flows[0]} --port 4010`,
        );
      if (mock.includes('msw'))
        context.stdout(
          'MSW: .evidence/delivery/development/mock/msw/handlers.ts',
        );
    }
  }
  return 0;
}
