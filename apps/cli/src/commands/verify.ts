import path from 'node:path';
import {
  renderVerificationReport,
  verifyAcceptance,
  verifyContract,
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
  if (
    stage !== 'contract' &&
    stage !== 'acceptance' &&
    stage !== 'contract-fuzz'
  )
    throw Error(
      'Expected verify contract, verify acceptance or verify contract-fuzz',
    );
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
  const unsupported = Object.keys(values).find((key) => {
    if (common.includes(key)) return false;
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
  } else {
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
  }
  await writeVerificationReports(root, result);
  context.stdout(
    renderVerificationReport(
      result,
      values.json ? 'json' : (format ?? 'terminal'),
    ),
  );
  return result.validation.data.disposition.allowContinue ? 0 : 1;
}
