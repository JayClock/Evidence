import { readdirSync, statSync } from 'node:fs';
import { join, posix } from 'node:path';

export const modelManifest = '.evidence/model/model.json';
export const entityDirectory = '.evidence/model/entities';
export const ingestionPlayground = 'workflows/ingestion-playground';
export const orderEvolution = 'workflows/order-evolution';

// Keys are relative to examples/ and use '/' on every platform.
export function discoverExamples(root) {
  const directories = (path) =>
    readdirSync(join(root, path), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
      .map((entry) => posix.join(path, entry.name))
      .sort();
  const isWorkspace = (path) =>
    statSync(join(root, path, modelManifest), {
      throwIfNoEntry: false,
    })?.isFile();

  const topLevel = directories('');
  const workspaces = topLevel.filter(
    (path) => path !== 'workflows' && isWorkspace(path),
  );
  const workflowTopics = topLevel.includes('workflows')
    ? directories('workflows')
    : [];
  function visit(path) {
    if (isWorkspace(path)) {
      workspaces.push(path);
      return;
    }
    for (const child of directories(path)) visit(child);
  }
  for (const topic of workflowTopics) visit(topic);
  return { workspaces: workspaces.sort(), workflowTopics };
}
