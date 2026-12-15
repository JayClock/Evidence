import { EntityIdSchema } from '@evidence/schema';
import { buildFmCheckReport, pendingAssumptionsOf } from '@evidence/model-core';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { getWorkspace, loadModel } from '../model.js';
import { reportPendingAssumptions } from './pendingAssumptions.js';

export async function checkCommand(
  values: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const model = await loadModel(getWorkspace(context, values).model);
  const scopeRefs = values.scope as string[] | undefined;
  scopeRefs?.forEach((ref) => EntityIdSchema.parse(stringOption(ref)));
  const { report } = buildFmCheckReport({
    model,
    ...(scopeRefs ? { scopeRefs } : {}),
  });
  const pendingAssumptions = pendingAssumptionsOf(model);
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
