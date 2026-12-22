import type { DomainModelDocument } from '@evidence/schema';

export interface LivePersistenceInput {
  persistenceId: string;
  revision: number;
  document: DomainModelDocument;
  sourcePaths?: ReadonlyMap<string, string>;
}

export type PersistenceResult =
  | { success: true }
  | { success: false; error: string };

export type PersistenceState =
  | { kind: 'queued' | 'writing' | 'persisted' }
  | { kind: 'conflict' | 'failed'; error: string };

export type PersistenceStatus = PersistenceState & {
  persistenceId: string;
  revision: number;
};

export type WriteProjectResult =
  | {
      success: true;
      written: readonly string[];
      unchanged: readonly string[];
      removed: readonly string[];
      sourceDigest: string;
      savedDocument?: DomainModelDocument;
      sourcePaths?: ReadonlyMap<string, string>;
    }
  | { success: false; error: string; conflict?: true };

export const PERSISTENCE_DEBOUNCE_MS = 400;

export type PersistedModel = {
  persistenceId: string;
  revision: number;
  rootPath: string;
  sourceDigest: string;
  document: DomainModelDocument;
  sourcePaths?: ReadonlyMap<string, string>;
};

type Options = {
  id: string;
  rootPath: string;
  sourceDigest: string;
  write: (
    document: DomainModelDocument,
    sourceDigest: string,
    sourcePaths?: ReadonlyMap<string, string>,
  ) => Promise<WriteProjectResult>;
  publish: (status: PersistenceStatus) => void;
  committed: (model: PersistedModel) => void;
};

/** A workspace has at most one writer and one waiting snapshot. The queue lives
 * in the host so unmounting or closing a renderer cannot cancel a pending debounce. */
export function createLivePersistence({
  id,
  rootPath,
  sourceDigest,
  write,
  publish,
  committed,
}: Options) {
  let revision = 0;
  let writes = 0;
  let pending: LivePersistenceInput | undefined;
  let running: Promise<void> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let blocked: Extract<PersistenceState, { error: string }> | undefined;
  let paused = false;
  let disposed = false;
  let latest: PersistenceStatus = {
    persistenceId: id,
    revision: 0,
    kind: 'persisted',
  };

  const emit = (status: PersistenceState & { revision: number }) => {
    if (disposed) return;
    const event = { persistenceId: id, ...status };
    if (event.revision >= latest.revision) latest = event;
    publish(event);
  };
  const clearTimer = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const canWrite = () => !paused && !disposed && !blocked;
  const start = () => {
    if (!pending || running || timer || !canWrite()) return;
    const input = pending;
    pending = undefined;
    ++writes;
    // Reserve the writer before publishing a status that can call back into the queue.
    running = Promise.resolve()
      .then(async () => {
        if (!canWrite()) {
          if (!disposed) pending ??= input;
          return;
        }
        let result: WriteProjectResult;
        try {
          result = await write(input.document, sourceDigest, input.sourcePaths);
        } catch (error) {
          result = { success: false, error: String(error) };
        }
        if (disposed) return;
        if (!result.success) {
          pending ??= input;
          if (blocked?.kind !== 'conflict') {
            blocked = {
              kind: result.conflict ? 'conflict' : 'failed',
              error: result.error,
            };
            emit({ ...blocked, revision });
          }
          return;
        }
        sourceDigest = result.sourceDigest;
        if (blocked?.kind !== 'conflict')
          emit({ kind: 'persisted', revision: input.revision });
        committed({
          persistenceId: id,
          revision: input.revision,
          rootPath,
          sourceDigest,
          // CLI exports use the parser's on-disk ordering and materialized defaults.
          document: result.savedDocument ?? input.document,
          sourcePaths: result.sourcePaths,
        });
      })
      .finally(() => {
        running = undefined;
        void start();
      });
    emit({ kind: 'writing', revision: input.revision });
    return running;
  };
  const arm = () => {
    clearTimer();
    if (!pending || !canWrite()) return;
    timer = setTimeout(() => {
      timer = undefined;
      void start();
    }, PERSISTENCE_DEBOUNCE_MS);
  };

  return {
    id,
    rootPath,
    status: () => latest,
    hasPending: () => !!(pending || running),
    async matchesDisk(fingerprint: () => Promise<string | null>) {
      while (!disposed) {
        if (running) {
          await running;
          continue;
        }
        const checked = writes;
        const found = await fingerprint();
        if (checked === writes) return found === sourceDigest;
      }
      return true;
    },
    enqueue(input: LivePersistenceInput): PersistenceResult {
      if (
        disposed ||
        paused ||
        input.persistenceId !== id ||
        input.revision <= revision
      )
        return { success: false, error: '当前编辑会话已失效。' };
      revision = input.revision;
      pending = input;
      emit({ ...(blocked ?? { kind: 'queued' }), revision });
      arm();
      return { success: true };
    },
    markExternalChange() {
      if (disposed || blocked?.kind === 'conflict') return;
      clearTimer();
      blocked = {
        kind: 'conflict',
        error: '磁盘上的模型已变更，请从磁盘重新加载。',
      };
      emit({ ...blocked, revision });
    },
    async flush(retry = false): Promise<PersistenceResult> {
      if (!paused && !disposed && retry && blocked?.kind === 'failed')
        blocked = undefined;
      while (!paused && !disposed) {
        clearTimer();
        if (running) await running;
        else if (blocked) return { success: false, error: blocked.error };
        else if (pending) await start();
        else return { success: true };
      }
      return { success: false, error: '正在重新加载模型。' };
    },
    async pause() {
      paused = true;
      clearTimer();
      await running;
    },
    resume() {
      paused = false;
      arm();
    },
    dispose() {
      disposed = true;
      pending = undefined;
      clearTimer();
    },
  };
}
