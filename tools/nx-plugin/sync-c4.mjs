import { readCachedProjectGraph } from '@nx/devkit';
import {
  DIAGRAMS_DIR,
  runDriftCheck,
} from '../architecture/check-c4-drift.mjs';
import { createArchitectureArtifacts } from '../architecture/sync-architecture.mjs';

export default async function syncC4(tree) {
  const nxGraph = { graph: readCachedProjectGraph() };
  // The common no-drift path needs no LikeC4 install or network access.
  if (!(await runDriftCheck(tree.root, { graph: nxGraph })).length) return;

  const artifacts = await createArchitectureArtifacts(tree.root, nxGraph);
  for (const [file, content] of artifacts) tree.write(file, content);
  for (const file of tree.children(DIAGRAMS_DIR)) {
    const relative = `${DIAGRAMS_DIR}/${file}`;
    if (
      file.endsWith('.svg') &&
      tree.isFile(relative) &&
      !artifacts.has(relative)
    ) {
      tree.delete(relative);
    }
  }
  return {
    outOfSyncMessage: 'The LikeC4 snapshot or bilingual diagrams are stale.',
  };
}
