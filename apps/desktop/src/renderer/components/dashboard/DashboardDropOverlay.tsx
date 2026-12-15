import { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';

export function DashboardDropOverlay({
  disabled,
  onFolder,
  onFiles,
  onError,
}: {
  disabled: boolean;
  onFolder: (rootPath: string) => void;
  onFiles: (files: readonly File[]) => void;
  onError: (message: string) => void;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    let depth = 0;
    const reset = () => {
      depth = 0;
      setVisible(false);
    };
    const canDrop = () =>
      !disabled &&
      !document.querySelector('[role="dialog"]:not([data-state="closed"])');
    const containsFiles = (event: DragEvent) =>
      event.dataTransfer?.types.includes('Files');
    const enter = (event: DragEvent) => {
      if (!containsFiles(event)) return;
      event.preventDefault();
      if (canDrop() && depth++ === 0) setVisible(true);
    };
    const over = (event: DragEvent) => {
      if (!event.dataTransfer || !containsFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = canDrop() ? 'copy' : 'none';
    };
    const leave = () => {
      if (depth > 0 && --depth === 0) setVisible(false);
    };
    const drop = (event: DragEvent) => {
      reset();
      if (!event.dataTransfer || !containsFiles(event)) return;
      event.preventDefault();
      if (!canDrop()) return;
      const files = Array.from(event.dataTransfer.files);
      if (files.length !== 1) {
        onError('每次请拖入一个项目目录或一个业务文档。');
        return;
      }
      const directory = Array.from(event.dataTransfer.items).some(
        (item) =>
          item.kind === 'file' && item.webkitGetAsEntry?.()?.isDirectory,
      );
      if (!directory) {
        onFiles(files);
        return;
      }
      try {
        const rootPath = window.evidenceAPI.system.getPathForFile(files[0]);
        if (rootPath) onFolder(rootPath);
        else onError('无法读取拖入的项目目录。');
      } catch {
        onError('无法读取拖入的项目目录。');
      }
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    window.addEventListener('dragend', reset);
    window.addEventListener('blur', reset);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
      window.removeEventListener('dragend', reset);
      window.removeEventListener('blur', reset);
    };
  }, [disabled, onFolder, onFiles, onError]);

  const open = visible && !disabled;
  const state = open ? 'open' : 'closed';
  return (
    <div
      role="status"
      aria-hidden={!open || undefined}
      data-surface-motion="scrim"
      data-persistent-surface=""
      data-state={state}
      className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-foreground/22 p-5"
    >
      <div
        data-surface-motion="dialog"
        data-persistent-surface=""
        data-state={state}
        className="grid w-full max-w-lg justify-items-center gap-2 rounded-lg border border-dashed border-primary/60 bg-surface px-8 py-7 text-center shadow-overlay"
      >
        <Upload aria-hidden="true" className="size-8 text-primary" />
        <p className="text-lg font-semibold">放下业务文档或项目目录</p>
        <p className="text-sm text-muted-foreground">
          文档将载入起草区；包含 .evidence/model 的项目将直接打开。
        </p>
      </div>
    </div>
  );
}
