import path from 'node:path';
import { runFuzz } from '@evidence-poc/evidence-acceptance/commands';
import { getWorkspace } from '../model.js';
import {
  stringOption,
  type CommandOptions,
  type CommandContext,
} from '../context.js';

const integerOption = (value: unknown, name: string): number | undefined => {
  const text = stringOption(value);
  if (text === undefined) return undefined;
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(Number(text)))
    throw new Error(`--${name} must be a nonnegative integer`);
  return Number(text);
};

export async function fuzzCommand(
  options: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const targetUrl = stringOption(options.target);
  if (!targetUrl) throw new Error('--target is required');
  const mode = stringOption(options.mode);
  if (mode !== undefined && mode !== 'negative' && mode !== 'all')
    throw new Error('--mode must be negative or all');
  const maxExamples = integerOption(options.maxExamples, 'max-examples');
  if (maxExamples === 0)
    throw new Error('--max-examples must be a positive integer');
  const junit = stringOption(options.junit);
  const result = await runFuzz({
    workspaceRoot: getWorkspace(context, options).root,
    targetUrl,
    context: stringOption(options.context),
    headers: Array.isArray(options.header) ? options.header : undefined,
    mode,
    maxExamples,
    seed: integerOption(options.seed, 'seed'),
    junit: junit === undefined ? undefined : path.resolve(context.cwd, junit),
  });
  if (options.json) context.stdout(JSON.stringify(result, null, 2));
  else {
    if (result.stdout.trim()) context.stdout(result.stdout.trimEnd());
    if (result.stderr.trim()) context.stderr(result.stderr.trimEnd());
    context.stdout(
      `Schemathesis ${result.version} ${result.passed ? 'passed' : 'failed'} (seed ${result.seed}).`,
    );
  }
  return result.passed ? 0 : 1;
}
