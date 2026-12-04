import { readFileSync } from 'node:fs';
import path from 'node:path';
import { readPublishedProjection } from '@evidence-poc/evidence-api';
import {
  checkWorkspacePath,
  workspacePaths,
} from '@evidence-poc/evidence-model-io';
import { z } from 'zod';
import type { SuiteStep } from '../delivery/scenarioProjector.js';

const topology = z.object({
  schemaVersion: z.literal('1.0'),
  modelId: z.string(),
  units: z.array(z.object({ id: z.string(), routes: z.array(z.string()) })),
});

export interface ScopeRouting {
  /** Target scope, mapped stub key, or context ID of the built-in stub. */
  destination(step: SuiteStep, read?: boolean): string;
}

/** Resolve published operations rather than matching URI prefixes or changing business ownership. */
export function scopeRouting(
  root: string,
  modelId: string,
  scope: string,
  mapped: ReadonlyMap<string, string>,
): ScopeRouting {
  const file = path.join(
    workspacePaths(root).release,
    'deployments',
    'deployment-topology.json',
  );
  checkWorkspacePath(root, file, 'file');
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return { destination: (step) => step.contextRef };
  }
  const deployment = topology.parse(JSON.parse(text));
  const projection = readPublishedProjection(root);
  if (deployment.modelId !== modelId || projection.modelId !== modelId)
    throw new Error(
      'DEPLOYMENT_MODEL_MISMATCH: regenerate the release and acceptance suite',
    );
  const unitByRoute = new Map<string, string>();
  for (const unit of deployment.units)
    for (const id of unit.routes) {
      if (unitByRoute.has(id))
        throw new Error(`DEPLOYMENT_ROUTE_CONFLICT: ${id}`);
      unitByRoute.set(id, unit.id);
    }
  const routes = new Map(
    projection.routes.map((route) => [`${route.method} ${route.path}`, route]),
  );
  if (
    unitByRoute.size !== routes.size ||
    projection.routes.some((route) => !unitByRoute.has(route.id))
  )
    throw new Error(
      'DEPLOYMENT_ROUTE_UNASSIGNED: regenerate the deployment topology',
    );
  const destination = (step: SuiteStep, read = false) => {
    const route = routes.get(`${step.route.method} ${step.route.path}`);
    if (!route || route.contextRef !== step.contextRef)
      throw new Error(`DEPLOYMENT_TARGET_NOT_FOUND: ${step.ref}`);
    const operation = read ? routes.get(`GET ${route.itemPath}`) : route;
    if (!operation)
      throw new Error(`DEPLOYMENT_TARGET_NOT_FOUND: GET ${route.itemPath}`);
    const unit = unitByRoute.get(operation.id)!;
    if (operation.contextRef === scope || unit === scope) return scope;
    return mapped.has(unit) ? unit : operation.contextRef;
  };
  return { destination };
}
