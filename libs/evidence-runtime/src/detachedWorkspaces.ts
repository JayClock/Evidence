import { readWorkspaceConfig } from '@evidence/model-io';
import { compactCanonicalJson } from '@evidence/schema';
import { workspaceIdentities } from './lease.js';
import { WorkspaceOwner } from './workspaceOwner.js';
import { workspaceFingerprint } from './workspaces.js';

export function configOf(root: string) {
  return compactCanonicalJson(readWorkspaceConfig(root));
}

type Detached = {
  owner: WorkspaceOwner;
  invalidate: () => void;
  sourceDigest: string;
  config: string;
};

/** No session or window identity transfers. Only an unfinished publication can
 * keep a lease alive after the last editor's watcher has been stopped. */
export class DetachedWorkspaces {
  private readonly pending = new Map<string, Detached>();
  private readonly finishing = new Set<Promise<void>>();

  get size() {
    return this.pending.size;
  }

  retire(root: string, job: Detached) {
    const [key] = workspaceIdentities(root);
    this.pending.set(key, job);
    const done = job.owner.pipeline.drain().finally(() => {
      this.finishing.delete(done);
      // A new session may have taken this lease and even detached it again.
      if (this.pending.get(key) === job) {
        this.pending.delete(key);
        job.owner.release();
      }
    });
    this.finishing.add(done);
    void done.catch(() =>
      console.warn('[artifacts] Failed to finish detached workspace'),
    );
  }

  async acquire(root: string) {
    const [key] = workspaceIdentities(root);
    const job = this.pending.get(key);
    if (!job) return new WorkspaceOwner(root);
    // Reserve synchronously: the finalizer above must not release while opening.
    this.pending.delete(key);
    const { owner } = job;
    try {
      const reusable = await owner.publication.read(async () => {
        job.invalidate();
        owner.assertHeld(root);
        return (
          job.sourceDigest === (await workspaceFingerprint(root)) &&
          job.config === configOf(root)
        );
      });
      if (reusable) return owner;
    } catch {
      // Changed directory identity or unreadable sources require a fresh open.
    }
    await owner.pipeline.drain();
    owner.release();
    return new WorkspaceOwner(root);
  }

  async drain() {
    await Promise.all([...this.finishing]);
  }
}
