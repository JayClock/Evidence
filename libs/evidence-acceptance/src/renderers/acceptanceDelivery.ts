import { z } from 'zod';
import type { DeliveryRoute } from '@evidence/api';
import {
  readCompiledAcceptancePlan,
  type CompiledAcceptancePlan,
} from '@evidence/acceptance-compiler';
import { brunoProjectionOf } from './bruno/brunoProjection.js';
import { brunoStages, layoutBrunoFlows } from './bruno/brunoRenderer.js';
import { assertBrunoHandoff } from './bruno/brunoToolBinding.js';
import { indexPaths } from '../implementationGuidance.js';

const manifest = z.object({
  slices: z.array(
    z.object({
      sliceKey: z.string().regex(/^[^/\\]+$/),
      routeId: z.string(),
      file: z.string(),
      method: z.string(),
      path: z.string(),
    }),
  ),
});
const card = z.object({ sliceKey: z.string() });
const operation = ({ method, path }: { method: string; path: string }) =>
  `${method} ${path}`;

/** Derive Bruno requests from the executable suite and card files from the legacy index. */
export function assertAcceptanceDelivery(
  compiled: CompiledAcceptancePlan,
  routes: readonly DeliveryRoute[],
  files: Readonly<Record<string, string>>,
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
  function json(file: string): unknown {
    try {
      return JSON.parse(content(file));
    } catch {
      return invalid(file);
    }
  }

  const { plan, suite } = readCompiledAcceptancePlan(compiled);
  const projection = brunoProjectionOf(suite);
  const runnableFlows = new Set(projection.flows.map(({ id }) => id));
  const routeIds = new Set(routes.map(({ id }) => id));
  const expectedSlices = new Map(
    routes
      .filter(({ domainWrite }) => domainWrite)
      .map((route) => [operation(route), route.id]),
  );
  for (const flow of plan.data.flows) {
    if (flow.origin !== 'authored' || !runnableFlows.has(flow.id)) continue;
    for (const { occurrenceId, expectedAllow, route } of flow.steps) {
      if (
        !expectedAllow &&
        (route.method !== 'GET' ||
          (occurrenceId.startsWith(`${flow.id}#`) && routeIds.has(route.id)))
      )
        expectedSlices.set(operation(route), route.id);
    }
  }
  for (const { tier } of projection.stages)
    content(`${brunoStages[tier].folder}/folder.bru`);
  const layout = layoutBrunoFlows(projection.flows);
  assertBrunoHandoff(plan, layout, files);
  for (const { folder, requestPaths } of layout) {
    content(`${folder}/folder.bru`);
    for (const request of requestPaths) content(request);
  }

  const indexFile = 'index/manifest.json';
  const index = manifest.safeParse(json(indexFile));
  if (!index.success) return invalid(indexFile);
  const cards = new Set<string>();
  for (const slice of index.data.slices) {
    const { sliceKey, routeId, file } = slice;
    const relative = `index/slices/${sliceKey}.json`;
    const key = operation(slice);
    if (
      file !== `${indexPaths.acceptanceDir}/${relative}` ||
      cards.has(relative) ||
      expectedSlices.get(key) !== routeId
    )
      invalid(indexFile);
    const parsed = card.safeParse(json(relative));
    if (!parsed.success || parsed.data.sliceKey !== sliceKey) invalid(relative);
    cards.add(relative);
    expectedSlices.delete(key);
  }
  if (expectedSlices.size) invalid(indexFile);
  for (const file in files)
    if (file.startsWith('index/slices/') && !cards.has(file)) invalid(file);
}
