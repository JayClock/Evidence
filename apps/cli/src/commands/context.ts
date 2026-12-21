import path from 'node:path';
import { implementationQuerySchema } from '@evidence/schema';
import {
  implementationImpact,
  queryWorkspaceImplementation,
} from '@evidence/runtime/delivery';
import { readWorkspaceSnapshot } from '@evidence/runtime/queries';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { getWorkspace } from '../model.js';

export async function impactCommand(
  options: CommandOptions,
  context: CommandContext,
) {
  const baseline = stringOption(options.baselineWorkspace);
  const before = stringOption(options.baselineBinding),
    after = stringOption(options.binding);
  if (Boolean(before) !== Boolean(after))
    throw new Error('Supply --baseline-binding and --binding together');
  const result = await implementationImpact(
    getWorkspace(context, options).root,
    baseline && path.resolve(context.cwd, baseline),
    before && after
      ? {
          before: path.resolve(context.cwd, before),
          after: path.resolve(context.cwd, after),
        }
      : undefined,
  );
  context.stdout(JSON.stringify(result));
  return result.status === 'comparable' ? 0 : 1;
}

export async function implementationContextCommand(
  capability: string,
  options: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const flowId = stringOption(options.flow);
  if (flowId && options.obligation)
    throw new Error('Choose either --flow or --obligation');
  const target = flowId
    ? { flowId, occurrenceId: capability }
    : options.obligation
      ? { obligationId: capability }
      : /^cap-[a-z0-9-]{1,40}-[0-9a-f]{64}$/.test(capability)
        ? { sliceKey: capability }
        : { operationId: capability };
  const request = implementationQuerySchema.parse({
    target,
    audience: stringOption(options.audience),
  });
  const { root } = getWorkspace(context, options);
  const { document, sourcePaths } = await readWorkspaceSnapshot(
    root,
    'FM_INVALID:\n',
  );
  const view = await queryWorkspaceImplementation(
    root,
    document,
    request,
    sourcePaths,
  );
  context.stdout(JSON.stringify(view));
  return 0;
}
