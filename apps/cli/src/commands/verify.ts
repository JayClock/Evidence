import path from 'node:path';
import {
  renderVerificationReport,
  verifyAcceptance,
  verifyContract,
  verifyClient,
  verifyContractFuzz,
  writeVerificationReports,
  type VerificationResult,
} from '@evidence/runtime';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { WORKSPACE_ACCEPTANCE_LIMITS } from '@evidence/model-io';
import { getWorkspace } from '../model.js';
import { acceptanceOptions } from './test.js';

export async function verifyCommand(
  stage: string,
  values: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const format = stringOption(values.report);
  if (format && values.json)
    throw Error('--report and --json are mutually exclusive');
  if (
    format !== undefined &&
    format !== 'markdown' &&
    format !== 'junit' &&
    format !== 'sarif'
  )
    throw Error('--report must be markdown, junit or sarif');
  const { root } = getWorkspace(context, values);
  const common = ['workspace', 'json', 'report', 'writeReports', '--'];
  const contract = ['agentsMd', 'requireBaseline'];
  const fuzz = ['mode', 'maxExamples', 'seed'];
  const client = ['binding', 'flow', 'occurrence'];
  const unsupported = Object.keys(values).find((key) => {
    if (common.includes(key)) return false;
    if (stage === 'client')
      return (
        !client.includes(key) &&
        !['target', 'authProfiles', 'timeout'].includes(key)
      );
    if (client.includes(key)) return true;
    if (stage === 'contract')
      return !contract.includes(key) && key !== 'baselineWorkspace';
    if (stage === 'contract-fuzz')
      return !fuzz.includes(key) && key !== 'target';
    return contract.includes(key) || fuzz.includes(key);
  });
  if (unsupported)
    throw Error(`Unexpected option ${unsupported} for verify ${stage}`);
  let result: VerificationResult;
  if (stage === 'contract') {
    const baseline = stringOption(values.baselineWorkspace);
    result = await verifyContract(root, {
      baselineRoot: baseline && path.resolve(context.cwd, baseline),
      baselineRequired: values.requireBaseline === true,
      agentsMd:
        typeof values.agentsMd === 'boolean' ? values.agentsMd : undefined,
    });
  } else if (stage === 'client') {
    const resolve = (file: string | undefined) =>
      file && path.resolve(context.cwd, file);
    const profiles = stringOption(values.authProfiles);
    const controller = new AbortController();
    const cancel = () => controller.abort();
    process.once('SIGINT', cancel);
    process.once('SIGTERM', cancel);
    try {
      result = await verifyClient(root, {
        target: stringOption(values.target),
        bindingFile: resolve(stringOption(values.binding)),
        profiles: profiles?.trimStart().startsWith('{')
          ? profiles
          : resolve(profiles),
        flow: stringOption(values.flow),
        occurrence: stringOption(values.occurrence),
        timeoutMs:
          values.timeout === undefined
            ? undefined
            : Number(stringOption(values.timeout)),
        signal: controller.signal,
      });
    } finally {
      process.off('SIGINT', cancel);
      process.off('SIGTERM', cancel);
    }
  } else if (stage === 'acceptance') {
    if (values.bail !== undefined && typeof values.bail !== 'boolean')
      throw Error('--bail must be true or false');
    const input = acceptanceOptions(values, context);
    const { min, max } = WORKSPACE_ACCEPTANCE_LIMITS.concurrency;
    if (
      input.concurrency !== undefined &&
      (!Number.isSafeInteger(input.concurrency) ||
        input.concurrency < min ||
        input.concurrency > max)
    )
      throw Error(`Concurrency must be an integer from ${min} to ${max}`);
    result = await verifyAcceptance(root, input);
  } else if (stage === 'contract-fuzz') {
    result = await verifyContractFuzz(root, {
      targetUrl: stringOption(values.target),
      ...(values.mode !== undefined && { mode: stringOption(values.mode) }),
      ...(values.maxExamples !== undefined && {
        maxExamples: Number(stringOption(values.maxExamples)),
      }),
      ...(values.seed !== undefined && {
        seed: Number(stringOption(values.seed)),
      }),
    });
  } else
    throw Error(
      'Expected verify contract, verify acceptance, verify client or verify contract-fuzz',
    );
  await writeVerificationReports(root, result);
  context.stdout(
    renderVerificationReport(
      result,
      values.json ? 'json' : (format ?? 'terminal'),
    ),
  );
  return result.validation.data.disposition.allowContinue ? 0 : 1;
}
