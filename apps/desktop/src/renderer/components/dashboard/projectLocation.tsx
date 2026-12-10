import { useEffect, useState } from 'react';
import { Folder, FolderOpen } from 'lucide-react';
import { Button } from '@evidence/desktop-ui-kit';
import type { CreateProjectInput } from '@evidence/desktop-contracts/projects';

export const DEFAULT_PROJECT_NAME = '新履约模型';

export function abbreviatePath(path: string, home?: string) {
  if (!home) return path;
  const prefix = home.replace(/[\\/]$/, '');
  if (path === prefix) return '~';
  return path.startsWith(prefix + '/') || path.startsWith(prefix + '\\')
    ? '~' + path.slice(prefix.length)
    : path;
}

type Destination = Pick<CreateProjectInput, 'targetPath' | 'createDirectory'>;
type Suggestion = { key: string; destination?: Destination; error?: string };

export function useProjectLocation(
  name: string,
  baseDirectory?: string,
  latestProject?: string,
) {
  const [revision, setRevision] = useState(0);
  const key = JSON.stringify([name, baseDirectory, latestProject, revision]);
  const [suggestion, setSuggestion] = useState<Suggestion>();
  const [custom, setCustom] = useState<Destination>();
  const [chooseError, setChooseError] = useState<string>();
  const [choosing, setChoosing] = useState(false);

  useEffect(() => {
    if (custom) return;
    let active = true;
    void window.evidenceAPI.projects.resolveDefaultPath(name).then(
      ({ rootPath }) => {
        if (active)
          setSuggestion({
            key,
            destination: { targetPath: rootPath, createDirectory: true },
          });
      },
      (cause: unknown) => {
        if (active)
          setSuggestion({
            key,
            error:
              cause instanceof Error ? cause.message : '无法读取默认保存位置。',
          });
      },
    );
    return () => {
      active = false;
    };
  }, [name, key, custom]);

  const choose = async () => {
    if (choosing) return;
    setChoosing(true);
    setChooseError(undefined);
    try {
      const result = await window.evidenceAPI.projects.showCreateDialog();
      if (result.success) setCustom({ targetPath: result.targetPath });
      else if (!result.canceled) setChooseError(result.error);
    } catch (cause) {
      setChooseError(
        cause instanceof Error ? cause.message : '无法选择保存位置。',
      );
    } finally {
      setChoosing(false);
    }
  };
  const current = suggestion?.key === key ? suggestion : undefined;
  return {
    destination: custom ?? current?.destination,
    error: chooseError ?? (!custom ? current?.error : undefined),
    choosing,
    choose,
    refresh: () => setRevision((current) => current + 1),
    reset: () => {
      setCustom(undefined);
      setChooseError(undefined);
      setRevision((current) => current + 1);
    },
  };
}

export function ProjectLocation({
  location,
  homeDirectory,
  disabled,
  rootPath,
}: {
  location: ReturnType<typeof useProjectLocation>;
  homeDirectory?: string;
  disabled?: boolean;
  rootPath?: string;
}) {
  const path = rootPath ?? location.destination?.targetPath;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
        {rootPath ? (
          <FolderOpen aria-hidden="true" className="size-4 shrink-0" />
        ) : (
          <Folder aria-hidden="true" className="size-4 shrink-0" />
        )}
        <span className="shrink-0">
          {rootPath
            ? '已保存至'
            : location.destination?.createDirectory === true
              ? '自动保存至'
              : '保存位置'}
        </span>
        <span
          className="truncate font-mono text-[11px] text-secondary-foreground"
          title={path}
        >
          {path
            ? abbreviatePath(path, homeDirectory)
            : location.error
              ? '选择一个目录'
              : '正在读取…'}
        </span>
        {!rootPath && (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="shrink-0"
            disabled={disabled || location.choosing}
            onClick={() => void location.choose()}
          >
            更改位置
          </Button>
        )}
      </div>
      {location.error && !rootPath && (
        <p role="alert" className="text-xs wrap-anywhere text-destructive">
          {location.error}
        </p>
      )}
    </div>
  );
}
