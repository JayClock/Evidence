import path from 'node:path';
import { readRegularFile } from '@evidence/model-io';
import { parseAuthProfiles, validateAsOf } from '@evidence/acceptance/runner';
import { getWorkspace } from '../model.js';
import {
  acceptWorkspace,
  renderAcceptanceReport,
  type AcceptanceInput,
} from '@evidence/runtime';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';

function readCredentialFile(file: string): string {
  const bytes = readRegularFile(file);
  if (!bytes) throw new Error('--auth-profiles file not found');
  return bytes.toString('utf8');
}

export function acceptanceOptions(
  values: CommandOptions,
  context: CommandContext,
): AcceptanceInput {
  const gate = stringOption(values.gate);
  if (gate !== undefined && gate !== 'regression' && gate !== 'dod')
    throw new Error('--gate must be regression or dod');
  if (values.allowPending && gate !== 'dod')
    throw new Error('--allow-pending is only valid for --gate dod');
  const baselinePath = stringOption(values.baselineWorkspace);
  if (baselinePath && !gate)
    throw new Error('--baseline-workspace requires --gate');
  const target = stringOption(values.target);
  const clock = stringOption(values.asOf);
  const asOf = clock === undefined ? undefined : validateAsOf(clock);
  const profiles = stringOption(values.authProfiles);
  const authProfiles =
    profiles === undefined
      ? undefined
      : parseAuthProfiles(
          profiles.trimStart().startsWith('{')
            ? profiles
            : readCredentialFile(path.resolve(context.cwd, profiles)),
        );
  const timeout = stringOption(values.timeout);
  const scope = stringOption(values.scope);
  const stubMapInput = stringOption(values.stubMap);
  function readStubMap(file: string): string {
    const absolute = path.resolve(context.cwd, file);
    const bytes = readRegularFile(absolute);
    if (!bytes) throw new Error(`Stub map not found: ${absolute}`);
    return bytes.toString('utf8');
  }
  const stubMap: unknown =
    stubMapInput === undefined
      ? undefined
      : JSON.parse(
          stubMapInput.trimStart().startsWith('{')
            ? stubMapInput
            : readStubMap(stubMapInput),
        );
  if (
    stubMap !== undefined &&
    (!stubMap ||
      typeof stubMap !== 'object' ||
      Array.isArray(stubMap) ||
      Object.values(stubMap).some((url) => typeof url !== 'string'))
  )
    throw new Error(
      '--stub-map must be a JSON object mapping business context IDs to HTTP URLs',
    );
  const parallel = stringOption(values.concurrency);
  return {
    targetUrl: target,
    authProfiles,
    asOf,
    timeoutMs: timeout === undefined ? undefined : Number(timeout),
    gate,
    tiers: values.tier as string[] | undefined,
    rules: values.rule as string[] | undefined,
    scope,
    filter: stringOption(values.filter),
    tags: values.tag as string[] | undefined,
    bail: typeof values.bail === 'boolean' ? values.bail : undefined,
    concurrency: parallel === undefined ? undefined : Number(parallel),
    stubMap: stubMap as Record<string, string> | undefined,
    baselineRoot: baselinePath
      ? path.resolve(context.cwd, baselinePath)
      : undefined,
    allowDrift:
      typeof values.allowDrift === 'boolean' ? values.allowDrift : undefined,
    allowPending:
      typeof values.allowPending === 'boolean'
        ? values.allowPending
        : undefined,
    writeReports: values.writeReports === true,
  };
}

export async function testCommand(
  values: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const format = stringOption(values.report);
  if (format && !['markdown', 'junit'].includes(format))
    throw new Error('--report must be markdown or junit');
  if (format && values.json)
    throw new Error('--report and --json are mutually exclusive');
  const input = acceptanceOptions(values, context);
  const report = await acceptWorkspace(
    getWorkspace(context, values).root,
    input,
  );
  context.stdout(
    values.json
      ? renderAcceptanceReport(report, 'json')
      : format === 'markdown' || format === 'junit'
        ? renderAcceptanceReport(report, format)
        : renderAcceptanceReport(report, 'terminal', {
            color: context.color,
            verbose: values.verbose === true,
          }),
  );
  return report.suites[0].validation.data.disposition.allowContinue ? 0 : 1;
}
