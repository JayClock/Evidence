import { useEffect, useRef, useState } from 'react';
import type { OpenProjectResult } from '@evidence/desktop-contracts/projects';
import type { ReactNode } from 'react';

type LoadState =
  | { name: 'loading' }
  | { name: 'ready'; result: Extract<OpenProjectResult, { success: true }> }
  | { name: 'error'; message: string };

export const ProjectLoader = ({
  rootPath,
  children,
}: {
  rootPath: string;
  children: (
    project: Extract<OpenProjectResult, { success: true }>,
  ) => ReactNode;
}) => {
  const [state, setState] = useState<LoadState>({ name: 'loading' });
  const opening = useRef<{
    rootPath: string;
    result: Promise<OpenProjectResult>;
  }>(undefined);

  useEffect(() => {
    if (rootPath === '') {
      setState({
        name: 'error',
        message: '缺少项目路径：请从仪表盘重新打开项目。',
      });
      return;
    }

    let active = true;

    setState({ name: 'loading' });
    // The launch text is delivered once. Effect replays must share the same open.
    if (opening.current?.rootPath !== rootPath)
      opening.current = {
        rootPath,
        result: window.evidenceAPI.projects.open(rootPath),
      };
    let runtimeHandle: string | undefined;
    void opening.current.result
      .then(async (result) => {
        if (!result.success) return result;
        // The CLI host is the authoritative reader when the packaged bridge is available.
        // Test fixtures and an unpackaged checkout may omit it and retain the legacy read.
        const runtime = (
          window.evidenceAPI as typeof window.evidenceAPI & {
            runtime?: {
              attach: (
                rootPath: string,
                readOnly?: boolean,
              ) => Promise<Record<string, unknown>>;
              request: (handle: string, method: string) => Promise<unknown>;
              close: (handle: string, discard?: boolean) => Promise<void>;
            };
          }
        ).runtime;
        if (runtime) {
          try {
            const attached = await runtime.attach(rootPath, false);
            runtimeHandle = String(attached.handle);
            const snapshot = (await runtime.request(
              runtimeHandle,
              'workspace.snapshot',
            )) as {
              data?: {
                document?: typeof result.document;
                sourceDigest?: string;
              };
            };
            if (snapshot.data?.document) {
              return {
                ...result,
                document: snapshot.data.document,
                sourceDigest: snapshot.data.sourceDigest ?? result.sourceDigest,
              };
            }
          } catch {
            // The old read remains a safe compatibility fallback before C20 cleanup.
          }
        }
        return result;
      })
      .then((result) => {
        if (active)
          setState(
            result.success
              ? { name: 'ready', result }
              : { name: 'error', message: result.error },
          );
      })
      .catch((error: unknown) => {
        if (active)
          setState({
            name: 'error',
            message:
              error instanceof Error ? error.message : '无法读取工作区。',
          });
      });

    return () => {
      active = false;
      if (runtimeHandle)
        void (
          window.evidenceAPI as typeof window.evidenceAPI & {
            runtime?: { close: (handle: string) => Promise<void> };
          }
        ).runtime?.close(runtimeHandle);
    };
  }, [rootPath]);

  if (state.name === 'loading') {
    return (
      <div className="flex h-full items-center justify-center bg-background text-[12px] text-muted-foreground">
        正在读取 .evidence/model 源树…
      </div>
    );
  }

  if (state.name === 'error') {
    return (
      <div className="flex h-full items-center justify-center bg-background px-10">
        <p className="max-w-xl text-center text-[12px] whitespace-pre-wrap text-destructive">
          {state.message}
        </p>
      </div>
    );
  }

  return children(state.result);
};
