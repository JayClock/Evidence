import { useEffect, useState, type ReactNode } from 'react';
import { createActor, fromPromise, type SnapshotFrom } from 'xstate';
import { errorMessage, openEditor } from '../../state/editorPersistence';

const opening = fromPromise(
  async ({ input, signal }: { input: string; signal: AbortSignal }) => {
    // Leave the one-shot launch prompt for the surviving Strict Mode mount.
    await Promise.resolve();
    signal.throwIfAborted();
    return openEditor(input);
  },
);

export const ProjectLoader = ({
  rootPath,
  children,
}: {
  rootPath: string;
  children: (project: Awaited<ReturnType<typeof openEditor>>) => ReactNode;
}) => {
  const [state, setState] = useState<SnapshotFrom<typeof opening>>();
  useEffect(() => {
    const actor = createActor(opening, { input: rootPath });
    actor.subscribe({
      next: setState,
      error: () => setState(actor.getSnapshot()),
    });
    actor.start();
    return () => {
      actor.stop();
    };
  }, [rootPath]);

  if (!state || state.status === 'active' || state.status === 'stopped') {
    return (
      <div className="flex h-full items-center justify-center bg-background text-[12px] text-muted-foreground">
        正在读取 .evidence/model 源树…
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="flex h-full items-center justify-center bg-background px-10">
        <p className="max-w-xl text-center text-[12px] whitespace-pre-wrap text-destructive">
          {errorMessage(state.error)}
        </p>
      </div>
    );
  }

  return children(state.output);
};
