import { lstatSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  buildProjection,
  diagnosticToJson,
  assertOpenApiContract,
  bundleOpenApiContract,
  readOpenApiContractFiles,
  loadModel,
} from '@evidence-poc/evidence-api';
import { compareContracts } from './compareContracts.js';
import { OasdiffError, OasdiffRunner } from './oasdiffRunner.js';
import {
  checkWorkspacePath,
  workspacePaths,
  selectionForModelDirectory,
} from '@evidence-poc/evidence-model-io';

export interface DiffCliOptions {
  base: string;
  target: string;
  format: 'json' | 'markdown';
}

export interface CliResult {
  output: unknown;
  error?: string;
  exitCode: number;
}

const isDirectory = (target: string): boolean => {
  try {
    return statSync(target).isDirectory();
  } catch {
    return false;
  }
};

const readOpenApiArtifact = (
  file: string,
): Record<string, unknown> | undefined => {
  if (!file.endsWith('.json') || isDirectory(file)) return undefined;
  const input: unknown = JSON.parse(readFileSync(file, 'utf8'));
  return typeof input === 'object' && input !== null && 'openapi' in input
    ? (input as Record<string, unknown>)
    : undefined;
};

export const runDiff = async (options: DiffCliOptions): Promise<CliResult> => {
  for (const name of ['base', 'target'] as const) {
    if (!options[name])
      return {
        output: null,
        error: `API_DIFF_INPUT_REQUIRED: ${name}`,
        exitCode: 2,
      };
    if (!path.isAbsolute(options[name]))
      return {
        output: null,
        error: `PATH_NOT_ABSOLUTE: ${name} must be an absolute path`,
        exitCode: 2,
      };
  }
  try {
    const modelId = (file: string): string | undefined => {
      const match = /^(.*)\/\.evidence\/delivery\/release\/openapi\.json$/.exec(
        file.split(path.sep).join('/'),
      );
      if (!match) return undefined;
      const workspace = workspacePaths(match[1]!);
      const topology = path.join(workspace.release, 'topology.json');
      checkWorkspacePath(workspace.root, topology, 'file');
      if (statSync(topology, { throwIfNoEntry: false }))
        return JSON.parse(readFileSync(topology, 'utf8')).modelId;
      checkWorkspacePath(workspace.root, workspace.manifest, 'file');
      return statSync(workspace.manifest, { throwIfNoEntry: false })
        ? JSON.parse(readFileSync(workspace.manifest, 'utf8')).id
        : undefined;
    };
    const baseFile = options.base;
    const targetFile = options.target;
    const baseModel = modelId(baseFile);
    const targetModel = modelId(targetFile);
    if (baseModel && targetModel && baseModel !== targetModel)
      throw new Error('API_MODEL_MISMATCH: 不能比较不同模型');
    const baseArtifact = readOpenApiArtifact(baseFile);
    const targetArtifact = readOpenApiArtifact(targetFile);
    if (baseArtifact !== undefined || targetArtifact !== undefined) {
      if (baseArtifact === undefined || targetArtifact === undefined)
        throw new Error(
          'API_DIFF_INPUT_MISMATCH: 基线和目标必须同为模型或 OpenAPI JSON',
        );
      const read = async (entry: string) => {
        const files = readOpenApiContractFiles(entry, (file) => {
          for (
            let current = file;
            current !== path.dirname(entry);
            current = path.dirname(current)
          ) {
            const stat = lstatSync(current);
            if (!(current === file ? stat.isFile() : stat.isDirectory()))
              throw new Error(
                'OPENAPI_INVALID: unsafe contract path ' + current,
              );
          }
        });
        await assertOpenApiContract(files);
        return files;
      };
      const [base, target] = await Promise.all([
        read(baseFile),
        read(targetFile),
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
    const base = await loadModel(options.base),
      target = await loadModel(options.target);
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
    const before = buildProjection({
      index: base.index,
      selection: selectionForModelDirectory(options.base),
    }).projection;
    const after = buildProjection({
      index: target.index,
      selection: selectionForModelDirectory(options.target),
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
