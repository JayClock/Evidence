import { acquireWorkspaceLease, workspaceIdentities } from './lease.js';
import { createArtifactPipeline } from './artifactPipelineService.js';

/** Reserve every identity synchronously, before waiting for any predecessor.
 * No operation holds a slot while acquiring another slot, even for A → B / B → A. */
export class WorkspaceQueue {
  private readonly tails = new Map<string, Promise<void>>();

  async run<T>(roots: string[], work: () => Promise<T>): Promise<T> {
    const ids = roots.map(workspaceIdentities);
    const keys = [...new Set(ids.flat())].sort();
    if (!keys.length) keys.push('draft');
    const prior = keys.map((key) => this.tails.get(key));
    const result = Promise.all(prior).then(() => {
      // A missing target can be created by a predecessor. Existing identities
      // must not change while a request waits behind another operation.
      for (const [i, root] of roots.entries()) {
        const actual = workspaceIdentities(root);
        if (ids[i].some((key, j) => actual[j] !== key))
          throw Error('SOURCE_CHANGED');
      }
      return work();
    });
    // Queue tails are barriers only. Return the operation error to its caller
    // without poisoning the next task or relying on Promise.withResolvers.
    const done = result.then(
      () => undefined,
      () => undefined,
    );
    for (const key of keys) this.tails.set(key, done);
    try {
      return await result;
    } finally {
      for (const key of keys) {
        if (this.tails.get(key) === done) this.tails.delete(key);
      }
    }
  }

  async drain() {
    await Promise.all(this.tails.values());
  }
}

/** This critical section never waits for a request lane, rendering, or network I/O. */
export class Publication {
  private tail = Promise.resolve();
  private generation = 0;

  read<T>(work: (generation: number) => Promise<T>): Promise<T> {
    const result = this.tail.then(() => work(this.generation));
    this.tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  publish(commit: () => Promise<boolean>) {
    return this.read(async () => {
      try {
        return await commit();
      } finally {
        // Even an interrupted replacement may have changed some files.
        this.generation++;
      }
    });
  }
}

/** The host, not an individual editor or publication, owns the file lease. */
export class WorkspaceOwner {
  readonly publication = new Publication();
  readonly pipeline = createArtifactPipeline({
    publish: (commit) =>
      this.publication.publish(async () => {
        this.assertHeld(this.root);
        return commit();
      }),
  });
  private readonly root: string;
  private readonly identity: string;
  private readonly lease: ReturnType<typeof acquireWorkspaceLease>;
  private released = false;

  constructor(root: string) {
    this.root = root;
    this.identity = JSON.stringify(workspaceIdentities(root));
    this.lease = acquireWorkspaceLease([root]);
  }
  assertHeld(root: string) {
    if (
      this.released ||
      this.identity !== JSON.stringify(workspaceIdentities(root))
    )
      throw Error('SOURCE_CHANGED');
  }
  release() {
    this.released = true;
    this.lease.release();
  }
}
