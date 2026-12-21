import path from 'node:path';
import { bindDefaultProduct } from '@evidence/acceptance-compiler';
import {
  buildProjection,
  diagnosticToJson,
  assertOpenApiContract,
  bundleOpenApiContract,
  readOpenApiContractFiles,
  loadModel,
} from '@evidence/api';
import {
  compareContracts,
  type ContractComparison,
} from './compareContracts.js';
import { OasdiffRunner, type OasdiffComparison } from './oasdiffRunner.js';
import { resolveDiffTarget, type DiffTarget } from './resolveDiffTarget.js';
import {
  verifyContainedPath,
  configForModelDirectory,
} from '@evidence/model-io';

export interface CompareDiffTargetsOptions {
  base: string;
  target: string;
  /** Relative operands are accepted only with an explicit working directory. */
  cwd?: string;
}

export type CompareDiffTargetsResult =
  | { kind: 'compared'; diff: OasdiffComparison | ContractComparison }
  | {
      kind: 'invalid-model';
      diagnostics: ReturnType<typeof diagnosticToJson>[];
    };

async function readContract(input: DiffTarget) {
  const files = readOpenApiContractFiles(input.path, (file) =>
    verifyContainedPath(
      input.workspaceRoot ?? path.dirname(input.path),
      file,
      'file',
    ),
  );
  await assertOpenApiContract(files);
  return files;
}

/** Compare saved models or OpenAPI contracts without writing to either input. */
export const compareDiffTargets = bindDefaultProduct(
  'verify',
  'verify.api-compatibility',
  'cli.diff.oasdiff',
  async function compareDiffTargets(
    options: CompareDiffTargetsOptions,
  ): Promise<CompareDiffTargetsResult> {
    for (const name of ['base', 'target'] as const) {
      if (!options[name]) throw new Error(`API_DIFF_INPUT_REQUIRED: ${name}`);
      if (options.cwd === undefined && !path.isAbsolute(options[name]))
        throw new Error(`PATH_NOT_ABSOLUTE: ${name} must be an absolute path`);
    }

    const cwd = options.cwd ?? process.cwd();
    const beforeTarget = resolveDiffTarget(cwd, options.base);
    const afterTarget = resolveDiffTarget(cwd, options.target);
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
      const [base, target] = await Promise.all([
        readContract(beforeTarget),
        readContract(afterTarget),
      ]);
      const runner = new OasdiffRunner();
      // With mixed layouts, oasdiff would match an external filename against
      // an inlined component name when comparing the same union member.
      const mixedLayouts = base.length > 1 !== target.length > 1;
      const diff = mixedLayouts
        ? await runner.compare(
            bundleOpenApiContract(base),
            bundleOpenApiContract(target),
          )
        : await runner.compare(base, target);
      return { kind: 'compared', diff };
    }

    const [base, target] = await Promise.all([
      loadModel(beforeTarget.path),
      loadModel(afterTarget.path),
    ]);
    if (base.index === null || target.index === null)
      return {
        kind: 'invalid-model',
        diagnostics: [...base.diagnostics, ...target.diagnostics].map(
          diagnosticToJson,
        ),
      };
    const before = buildProjection({
      policy: configForModelDirectory(beforeTarget.path).delivery,
      index: base.index,
    }).projection;
    const after = buildProjection({
      policy: configForModelDirectory(afterTarget.path).delivery,
      index: target.index,
    }).projection;
    return { kind: 'compared', diff: await compareContracts(before, after) };
  },
);
