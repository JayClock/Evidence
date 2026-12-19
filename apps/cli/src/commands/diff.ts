import { compareDiffTargets, OasdiffError } from '@evidence/acceptance';
import { getWorkspace } from '../model.js';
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
    const { reviewRemovals } = await import('@evidence/runtime/delivery');
    const { operations, digest } = await reviewRemovals(workspace.root);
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
  const result = await compareDiffTargets({
    base,
    target,
    cwd: context.cwd,
  }).catch((error: unknown) => {
    if (!(error instanceof OasdiffError)) throw error;
    const lines = [error.message];
    for (const output of [error.stdout, error.stderr]) {
      const text = output.trim();
      if (text && !lines.some((line) => line.includes(text)))
        lines.push(output);
    }
    throw new Error(lines.join('\n'), { cause: error });
  });
  if (result.kind === 'invalid-model') {
    context.stdout(
      JSON.stringify(
        { valid: false, diagnostics: result.diagnostics },
        null,
        2,
      ),
    );
    return 1;
  }
  context.stdout(
    format === 'json'
      ? JSON.stringify(result.diff, null, 2)
      : result.diff.changelog,
  );
  return result.diff.hasBreakingChanges ? 1 : 0;
}
