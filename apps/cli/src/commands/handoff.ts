import path from 'node:path';
import { renderBrunoSliceHandoff } from '@evidence/acceptance';
import {
  entryAt,
  resolveWorkspaceDirectory,
  withStagedOutputs,
} from '@evidence/model-io';
import { deliverWorkspace } from '@evidence/runtime/delivery';
import {
  stringOption,
  type CommandContext,
  type CommandOptions,
} from '../context.js';
import { getWorkspace } from '../model.js';

function newOutputPath(output: string, managedDirectories: readonly string[]) {
  if (entryAt(output)) throw new Error(`HANDOFF_OUTPUT_EXISTS: ${output}`);
  let parent = path.dirname(output);
  while (!entryAt(parent)) parent = path.dirname(parent);
  const resolved = path.join(
    resolveWorkspaceDirectory(parent),
    path.relative(parent, output),
  );
  for (const directory of managedDirectories) {
    const relative = path.relative(directory, resolved);
    if (!path.isAbsolute(relative) && relative.split(path.sep)[0] !== '..')
      throw new Error(`HANDOFF_OUTPUT_MANAGED: ${output}`);
  }
  return resolved;
}

export async function handoffCommand(
  sliceKey: string,
  values: CommandOptions,
  context: CommandContext,
): Promise<number> {
  const directory = stringOption(values.out);
  if (!directory) throw new Error('HANDOFF_OUT_REQUIRED: Supply --out <dir>');
  const workspace = getWorkspace(context, values);
  const requestedOutput = path.resolve(context.cwd, directory);
  const { plan, differences, implementationValidation } =
    await deliverWorkspace(workspace.root, { verify: true, tests: true });
  if (
    differences.length ||
    implementationValidation?.data.conclusion !== 'passed' ||
    !plan.implementationFiles ||
    !plan.acceptanceFiles
  ) {
    context.stderr(
      'HANDOFF_PUBLICATION: Re-export the workspace before handing off a slice.',
    );
    for (const { kind, path } of differences)
      context.stderr(`${kind}: ${path}`);
    const findings = implementationValidation?.data.findings ?? [];
    for (const { file, reason } of findings)
      context.stderr(`${file}: ${reason}`);
    return 1;
  }

  // Use the expected bytes that just matched the publication, without reopening any files.
  const files = renderBrunoSliceHandoff(sliceKey, {
    implementationFiles: plan.implementationFiles,
    acceptanceFiles: plan.acceptanceFiles,
  });
  const output = newOutputPath(requestedOutput, [
    workspace.model,
    workspace.delivery,
    workspace.acceptance,
    workspace.stories,
  ]);
  await withStagedOutputs(
    { directories: [{ directory: output, files: Object.fromEntries(files) }] },
    async (publish) => {
      if (entryAt(output)) throw new Error(`HANDOFF_OUTPUT_EXISTS: ${output}`);
      publish();
      return true;
    },
  );
  context.stdout(requestedOutput);
  return 0;
}
