import path from 'node:path';
import {
  buildProjection,
  diagnosticToJson,
  assertOpenApiContract,
  bundleOpenApiContract,
  readOpenApiContractFiles,
  loadModel,
} from '@evidence/api';
import { compareContracts } from './compareContracts.js';
import { OasdiffError, OasdiffRunner } from './oasdiffRunner.js';
import {
  resolveWorkspaceDiffTarget,
  verifyContainedPath,
  selectionForModelDirectory,
  configForModelDirectory,
  type WorkspaceDiffTarget,
} from '@evidence/model-io';

export interface DiffCliOptions {
  base: string;
  target: string;
  format: 'json' | 'markdown';
  /** Relative operands are accepted only with an explicit working directory. */
  cwd?: string;
}

export interface CliResult {
  output: unknown;
  error?: string;
  exitCode: number;
}

export const runDiff = async (options: DiffCliOptions): Promise<CliResult> => {
  for (const name of ['base', 'target'] as const) {
    if (!options[name])
      return {
        output: null,
        error: `API_DIFF_INPUT_REQUIRED: ${name}`,
        exitCode: 2,
      };
    if (options.cwd === undefined && !path.isAbsolute(options[name]))
      return {
        output: null,
        error: `PATH_NOT_ABSOLUTE: ${name} must be an absolute path`,
        exitCode: 2,
      };
  }
  try {
    const cwd = options.cwd ?? process.cwd();
    const beforeTarget = resolveWorkspaceDiffTarget(cwd, options.base);
    const afterTarget = resolveWorkspaceDiffTarget(cwd, options.target);
    if (beforeTarget.kind !== afterTarget.kind)
      throw new Error(
        'API_DIFF_INPUT_MISMATCH: 基线和目标必须同为模型或 OpenAPI JSON',
      );
    if (
      beforeTarget.modelId &&
      afterTarget.modelId &&
      beforeTarget.modelId !== afterTarget.modelId
    )
      throw new Error('API_MODEL_MISMATCH: 不能比较不同模型');
    if (beforeTarget.kind === 'openapi') {
      const read = async (input: WorkspaceDiffTarget) => {
        const files = readOpenApiContractFiles(input.path, (file) =>
          verifyContainedPath(
            input.workspaceRoot ?? path.dirname(input.path),
            file,
            'file',
          ),
        );
        await assertOpenApiContract(files);
        return files;
      };
      const [base, target] = await Promise.all([
        read(beforeTarget),
        read(afterTarget),
      ]);
      const runner = new OasdiffRunner();
      // oasdiff matches union members by reference name: an external filename
      // and the same inlined component name look different in a mixed comparison.
      const needsNormalization = base.length > 1 !== target.length > 1;
      const diff = needsNormalization
        ? await runner.compare(
            bundleOpenApiContract(base),
            bundleOpenApiContract(target),
          )
        : await runner.compare(base, target);
      return {
        output: options.format === 'json' ? diff : diff.changelog,
        exitCode: diff.hasBreakingChanges ? 1 : 0,
      };
    }
    const [base, target] = await Promise.all([
      loadModel(beforeTarget.path),
      loadModel(afterTarget.path),
    ]);
    if (base.index === null || target.index === null)
      return {
        output: {
          valid: false,
          diagnostics: [...base.diagnostics, ...target.diagnostics].map(
            diagnosticToJson,
          ),
        },
        exitCode: 2,
      };
    const beforePolicy = configForModelDirectory(beforeTarget.path).delivery;
    const afterPolicy = configForModelDirectory(afterTarget.path).delivery;
    const before = buildProjection({
      policy: beforePolicy,
      hypermediaFormat: beforePolicy.hypermediaFormat,
      index: base.index,
      selection: selectionForModelDirectory(beforeTarget.path),
    }).projection;
    const after = buildProjection({
      policy: afterPolicy,
      hypermediaFormat: afterPolicy.hypermediaFormat,
      index: target.index,
      selection: selectionForModelDirectory(afterTarget.path),
    }).projection;
    const diff = await compareContracts(before, after);
    return {
      output: options.format === 'json' ? diff : diff.changelog,
      exitCode: diff.hasBreakingChanges ? 1 : 0,
    };
  } catch (error) {
    return {
      output: null,
      error:
        error instanceof OasdiffError
          ? [error.message, error.stdout, error.stderr]
              .filter(Boolean)
              .join('\n')
          : error instanceof Error
            ? error.message
            : String(error),
      exitCode: 2,
    };
  }
};
