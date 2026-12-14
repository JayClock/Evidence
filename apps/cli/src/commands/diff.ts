import { getWorkspace, readSourceModel } from '../model.js';
import { planWorkspaceDeliverables } from '@evidence/delivery-pipeline';
import { runDiff } from '@evidence/acceptance/commands';
import {
  stringOption,
  type CommandOptions,
  type CommandContext,
} from '../context.js';

export async function diffCommand(
  base: string,
  target: string,
  options: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const format = stringOption(options.format) ?? 'markdown';
  if (format !== 'json' && format !== 'markdown')
    throw new Error('--format must be json or markdown');
  if (options.reviewRemovals) {
    if (base || target)
      throw new Error(
        '--review-removals compares the workspace against its published contract',
      );
    const workspace = getWorkspace(context, options);
    const { document } = await readSourceModel(workspace.model);
    let operations: string[] = [];
    let digest: string | undefined;
    await planWorkspaceDeliverables(workspace, document, {
      openapi: true,
      tests: false,
      verify: true,
      removal: {
        review: (items, hash) => {
          operations = items;
          digest = hash;
        },
      },
    });
    context.stdout(
      format === 'json'
        ? JSON.stringify({ operations, digest })
        : operations.length
          ? [...operations, `evidence export --confirm-removal ${digest}`].join(
              '\n',
            )
          : '没有已发布接口下线。',
    );
    return 0;
  }
  if (!base || !target)
    throw new Error('Expected diff <base> <target> or diff --review-removals');
  const result = await runDiff({ base, target, format, cwd: context.cwd });
  if (result.error) throw new Error(result.error);
  context.stdout(
    typeof result.output === 'string'
      ? result.output
      : JSON.stringify(result.output, null, 2),
  );
  return result.exitCode === 0 ? 0 : 1;
}
