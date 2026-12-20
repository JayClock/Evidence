import { checkModel, readCommandModel } from '@evidence/runtime/queries';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { getWorkspace } from '../model.js';
import { reportPendingAssumptions } from './pendingAssumptions.js';

export async function checkCommand(
  values: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const model = await readCommandModel(getWorkspace(context, values).root);
  const scopeRefs = values.scope as string[] | undefined;
  const { modelCheck, pendingAssumptions } = checkModel(
    model,
    scopeRefs?.map((ref) => stringOption(ref) ?? ''),
  );
  const report = modelCheck.data;
  const pendingGateFailed = reportPendingAssumptions(
    context,
    pendingAssumptions,
    values.strict === true,
  );
  const valid = report.valid && !pendingGateFailed;
  context.stdout(
    values.json
      ? JSON.stringify({ ...report, valid, pendingAssumptions }, null, 2)
      : [
          `Model: ${model.manifest.id}`,
          valid
            ? 'PASSED: static model checks (not HTTP acceptance)'
            : report.valid
              ? 'FAILED: unresolved business assumptions'
              : 'FAILED: static model checks',
          ...report.errors,
        ].join('\n'),
  );
  return valid ? 0 : 1;
}
