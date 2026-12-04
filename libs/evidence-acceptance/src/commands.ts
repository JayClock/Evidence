import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import {
  buildProjection,
  diagnosticToJson,
  readPublishedProjection,
  loadModel,
} from '@evidence-poc/evidence-api';
import {
  compareContracts,
  compareOpenApiContracts,
} from './diff/compareContracts.js';
import { OasdiffError } from './diff/oasdiffRunner.js';
import {
  checkWorkspacePath,
  openWorkspace,
  workspacePaths,
  selectionForModelDirectory,
  contextContractPath,
} from '@evidence-poc/evidence-model-io';

export interface DiffCliOptions {
  base: string;
  target: string;
  format: 'json' | 'markdown';
  context?: string;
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
    const releaseScope = (file: string) => {
      const match =
        /^(.*)\/\.evidence\/delivery\/release\/(?:(contexts|deployments|services)\/([^/]+)\/)?openapi\.json$/.exec(
          file.split(path.sep).join('/'),
        );
      if (!match) return undefined;
      const workspace = workspacePaths(match[1]!);
      if (!statSync(workspace.manifest, { throwIfNoEntry: false }))
        return undefined;
      const projectionFile = path.join(workspace.release, 'projection.json');
      const modelId = statSync(projectionFile, { throwIfNoEntry: false })
        ? readPublishedProjection(workspace.root).modelId
        : undefined;
      return { modelId, scope: JSON.stringify(match.slice(2)) };
    };
    const input = (operand: string) => {
      if (!options.context) return operand;
      const { root } = openWorkspace(operand);
      const artifact = contextContractPath(root, options.context);
      checkWorkspacePath(root, artifact, 'file');
      return artifact;
    };
    const baseFile = input(options.base),
      targetFile = input(options.target);
    const baseScope = releaseScope(baseFile),
      targetScope = releaseScope(targetFile);
    if (baseScope && targetScope) {
      if (
        baseScope.modelId &&
        targetScope.modelId &&
        baseScope.modelId !== targetScope.modelId
      )
        throw new Error('API_MODEL_MISMATCH: 不能比较不同模型');
      if (baseScope.scope !== targetScope.scope)
        throw new Error('API_SCOPE_MISMATCH: 两个工作区的契约范围不同');
    }
    const baseArtifact = readOpenApiArtifact(baseFile);
    const targetArtifact = readOpenApiArtifact(targetFile);
    if (baseArtifact !== undefined || targetArtifact !== undefined) {
      if (baseArtifact === undefined || targetArtifact === undefined)
        throw new Error(
          'API_DIFF_INPUT_MISMATCH: 基线和目标必须同为模型或 OpenAPI JSON',
        );
      const diff = await compareOpenApiContracts(baseArtifact, targetArtifact);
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
            readPublishedProjection,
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
