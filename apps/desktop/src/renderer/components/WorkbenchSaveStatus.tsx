import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
  Button,
} from '@evidence/desktop-ui-kit';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { diffDomainModels } from '@evidence/model-core';
import { equalJsonData, isDomainModelDocumentShape } from '@evidence/schema';
import type { EditorSessionState } from '../state/useEditorSession';

interface WorkbenchSaveStatusProps {
  persistence: import('@evidence/desktop-contracts/projects').PersistenceState;
  runtimeConnected: boolean;
  reloadError: string | null;
  workspace: Pick<
    EditorSessionState,
    'document' | 'rootPath' | 'persistenceId' | 'persistenceRevision'
  >;
  onReload: (sourceDigest: string) => void;
  onRetryPersistence: () => void;
}

function DiskComparison({
  workspace,
  onReload,
}: Pick<WorkbenchSaveStatusProps, 'workspace' | 'onReload'>) {
  const { document, rootPath, persistenceId, persistenceRevision } = workspace;
  const [copy, setCopy] = useState('复制画布草稿');
  const disk = useQuery({
    queryKey: ['inspect-disk', rootPath, persistenceId, persistenceRevision],
    gcTime: 0,
    retry: false,
    networkMode: 'always',
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async ({ signal }) => {
      await Promise.resolve();
      signal.throwIfAborted();
      const result = await window.evidenceAPI.projects.inspectDisk(rootPath);
      signal.throwIfAborted();
      if (!result.success) throw Error(result.error);
      if (
        result.rootPath !== rootPath ||
        !result.sourceDigest?.trim() ||
        !isDomainModelDocumentShape(result.document)
      )
        throw Error('磁盘版本与当前工作区不匹配。');
      const { sourceDigest, document: saved } = result;
      if (equalJsonData(saved, document))
        return { sourceDigest, detail: '画布模型与磁盘内容一致。' };
      const { addedCount, removedCount, modifiedCount } = diffDomainModels(
        saved,
        document,
      ).summary;
      const other = [
        !equalJsonData(saved.manifest, document.manifest) && '模型资料',
        !equalJsonData(saved.assumptions, document.assumptions) && '业务口径',
        !equalJsonData(saved.disputes, document.disputes) && '争议回放',
        saved.readme !== document.readme && '模型说明',
      ].filter(Boolean);
      const summary =
        addedCount + removedCount + modifiedCount
          ? `与磁盘相比，画布中的对象、关系、规则和故事新增 ${addedCount} 项，移除 ${removedCount} 项，修改 ${modifiedCount} 项。`
          : '';
      const extra = other.length ? `${other.join('、')}有差异。` : '';
      return {
        sourceDigest,
        detail:
          summary + extra || '画布与磁盘内容不同。请先复制草稿，核对其他差异。',
      };
    },
  });
  const verified = disk.isSuccess && !disk.isFetching ? disk.data : undefined;
  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(document, null, 2));
      setCopy('已复制草稿');
    } catch {
      setCopy('复制失败，重试');
    }
  }
  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>放弃未保存的修改并重新加载？</AlertDialogTitle>
        <AlertDialogDescription>
          重新加载会用磁盘版本替换当前画布。可先复制草稿，保留一份模型 JSON。
        </AlertDialogDescription>
      </AlertDialogHeader>
      <div className="min-w-0 rounded-md bg-muted p-3 text-xs">
        <p className="break-all text-muted-foreground">
          {rootPath} · 画布修订 {persistenceRevision}
        </p>
        <p role="status" className="mt-1">
          {disk.error
            ? `无法核对磁盘版本。${disk.error.message}`
            : (verified?.detail ?? '正在读取磁盘版本…')}
        </p>
      </div>
      <AlertDialogFooter>
        <Button variant="outline" onClick={copyDraft}>
          {copy}
        </Button>
        <AlertDialogCancel asChild>
          <Button>取消</Button>
        </AlertDialogCancel>
        {verified && (
          <AlertDialogAction asChild>
            <Button
              variant="destructive"
              onClick={() => onReload(verified.sourceDigest)}
            >
              放弃修改并重新加载
            </Button>
          </AlertDialogAction>
        )}
        {disk.isError && (
          <Button onClick={() => void disk.refetch()}>重新核对</Button>
        )}
      </AlertDialogFooter>
    </>
  );
}

export const WorkbenchSaveStatus = ({
  persistence,
  runtimeConnected,
  reloadError,
  workspace,
  onReload,
  onRetryPersistence,
}: WorkbenchSaveStatusProps) =>
  runtimeConnected &&
  persistence.kind === 'persisted' &&
  !reloadError ? null : (
    <div className="flex min-w-0 flex-wrap items-center gap-1 rounded-lg bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
      <span
        role="status"
        title={
          reloadError ??
          ('error' in persistence ? persistence.error : undefined)
        }
        className={
          !runtimeConnected || reloadError || persistence.kind === 'failed'
            ? 'text-destructive'
            : persistence.kind === 'conflict'
              ? 'text-warning'
              : undefined
        }
      >
        {!runtimeConnected
          ? 'CLI 连接中断'
          : reloadError
            ? '重新加载失败'
            : persistence.kind === 'failed'
              ? '保存失败'
              : persistence.kind === 'conflict'
                ? '文件已在外部更新'
                : '正在保存…'}
      </span>
      {runtimeConnected && persistence.kind === 'failed' && (
        <Button size="xs" variant="ghost" onClick={onRetryPersistence}>
          重试保存
        </Button>
      )}
      {(!runtimeConnected ||
        persistence.kind === 'conflict' ||
        persistence.kind === 'failed') && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button size="xs">重新加载</Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <DiskComparison workspace={workspace} onReload={onReload} />
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
