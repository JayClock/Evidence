import {
  readCompiledAcceptancePlan,
  type CompiledAcceptancePlan,
} from '@evidence/acceptance-compiler';
import type { ImplementationContext } from '@evidence/acceptance-compiler/implementation';
import { brunoProjectionOf } from './bruno/brunoProjection.js';
import { brunoStages, layoutBrunoFlows } from './bruno/brunoLayout.js';
import { assertBrunoHandoff } from './bruno/brunoToolBinding.js';
import { indexPaths } from '../implementationGuidance.js';
import { suiteManifest } from '../suite/schema.js';
import { writeCanonicalJson } from '@evidence/schema';

/** Check the published plan, Bruno handoff and runnable files against the compiled input. */
export function assertAcceptanceDelivery(
  compiled: CompiledAcceptancePlan,
  files: Readonly<Record<string, string>>,
  context?: ImplementationContext,
): void {
  function invalid(file: string): never {
    throw new Error(
      `DEFAULT_PRODUCT_OUTPUT: required or invalid ${indexPaths.acceptanceDir}/${file}`,
    );
  }
  function content(file: string): string {
    if (!Object.hasOwn(files, file) || !files[file]) invalid(file);
    return files[file]!;
  }

  const { plan, suite } = readCompiledAcceptancePlan(compiled);
  const manifest = content(suiteManifest);
  if (!plan.data.flows.length) invalid(suiteManifest);
  let offset = 0;
  writeCanonicalJson(plan, (chunk) => {
    if (!manifest.startsWith(chunk, offset)) invalid(suiteManifest);
    offset += chunk.length;
  });
  if (offset + 1 !== manifest.length || manifest[offset] !== '\n')
    invalid(suiteManifest);
  const projection = brunoProjectionOf(suite);
  for (const { tier } of projection.stages)
    content(`${brunoStages[tier].folder}/folder.bru`);
  const layout = layoutBrunoFlows(projection.flows);
  assertBrunoHandoff(plan, layout, files, context);
  for (const { folder, requestPaths } of layout) {
    content(`${folder}/folder.bru`);
    for (const request of requestPaths) content(request);
  }
}
