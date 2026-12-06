import { readFile } from 'node:fs/promises';
import path from 'node:path';
import {
  assertOpenApiContract,
  type DeliveryContract,
} from '@evidence-poc/evidence-api';
import {
  checkWorkspacePath,
  contextContractPath,
  workspacePaths,
} from '@evidence-poc/evidence-model-io';
import { validateTargetUrl } from '../runner/index.js';
import { SchemathesisRunner, type FuzzOptions } from './schemathesisRunner.js';

export async function runFuzz(
  {
    workspaceRoot,
    context,
    ...options
  }: FuzzOptions & { workspaceRoot: string; context?: string },
  runner = new SchemathesisRunner(),
) {
  const targetUrl = validateTargetUrl(options.targetUrl);
  const contract =
    context === undefined
      ? path.join(workspacePaths(workspaceRoot).release, 'openapi.json')
      : contextContractPath(workspaceRoot, context);
  try {
    checkWorkspacePath(workspaceRoot, contract, 'file');
    const document = JSON.parse(
      await readFile(contract, 'utf8'),
    ) as DeliveryContract;
    await assertOpenApiContract(document);
    if (
      !Object.values(document.paths ?? {}).some(({ get, post }) => get || post)
    )
      throw new Error('The release contains no HTTP operations.');
  } catch (error) {
    throw new Error(
      `Cannot load OpenAPI release at ${contract}. Run evidence export --openapi. ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const result = await runner.run(contract, { ...options, targetUrl });
  return {
    ...result,
    contract,
    targetUrl,
    ...(context !== undefined && { context }),
  };
}
