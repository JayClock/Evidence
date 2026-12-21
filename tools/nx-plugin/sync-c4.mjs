import { readCachedProjectGraph } from '@nx/devkit';
import {
  runDriftCheck,
  SNAPSHOT_PATH,
} from '../architecture/check-c4-drift.mjs';
import { createArchitectureSnapshot } from '../architecture/sync-architecture.mjs';

export default async function syncC4(tree) {
  const nxGraph = { graph: readCachedProjectGraph() };
  if (!(await runDriftCheck(tree.root, { graph: nxGraph })).length) return;

  tree.write(
    SNAPSHOT_PATH,
    await createArchitectureSnapshot(tree.root, nxGraph),
  );
  return { outOfSyncMessage: 'The LikeC4 model snapshot is stale.' };
}
