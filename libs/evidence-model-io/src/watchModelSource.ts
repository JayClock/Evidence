import { existsSync } from 'node:fs';
import path from 'node:path';
import { watch } from 'chokidar';

import { MODEL_MANIFEST_PATH, MODEL_SOURCE_TREES } from '@evidence/model-core';
import { isIgnoredModelPathSegment } from './adapters/modelRoot.js';
const SOURCE_TREES = new Set<string>(MODEL_SOURCE_TREES);
const DEFAULT_DEBOUNCE_MS = 200;

export interface ModelWatcher {
  /** Initial discovery is complete; existing files never trigger onChange. */
  readonly ready: Promise<void>;
  close(): Promise<void>;
}

interface WatchOptions {
  debounceMs?: number;
  additionalFiles?: readonly string[];
  persistent?: boolean;
  onError?: (error: unknown) => void;
}

const within = (parent: string, file: string) => {
  const relative = path.relative(parent, file);
  return (
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  );
};

/**
 * Chokidar v4 takes real paths, not globs. Watch the parent so replacing or
 * creating the entire model root is observable, pruning unrelated trees before
 * traversal. Only model.json and JSON files in the managed source trees matter.
 */
export const watchModelSource = (
  source: string,
  onChange: (paths: readonly string[]) => void,
  {
    debounceMs = DEFAULT_DEBOUNCE_MS,
    additionalFiles = [],
    persistent = false,
    onError = (error) =>
      console.warn('[modelWatcher] File watching degraded:', error),
  }: WatchOptions = {},
): ModelWatcher => {
  const target = path.resolve(source);
  const explicit = new Set(additionalFiles.map((file) => path.resolve(file)));
  if ([...explicit].some((file) => !within(path.dirname(target), file)))
    throw new Error(
      'Additional watched files must be alongside the model directory',
    );
  const relevant = (file: string): boolean => {
    const relative = path.relative(target, file);
    const parts = relative.split(path.sep);
    return (
      explicit.has(file) ||
      relative === MODEL_MANIFEST_PATH ||
      (SOURCE_TREES.has(parts[0] ?? '') &&
        !parts.some(isIgnoredModelPathSegment) &&
        path.extname(file) === '.json')
    );
  };
  // Watch an existing ancestor even before first save creates .evidence/model.
  let watchRoot = path.dirname(target);
  while (!existsSync(watchRoot) && path.dirname(watchRoot) !== watchRoot)
    watchRoot = path.dirname(watchRoot);
  const watcher = watch(watchRoot, {
    ignoreInitial: true,
    persistent,
    followSymlinks: false,
    atomic: true,
    awaitWriteFinish: { stabilityThreshold: 150, pollInterval: 50 },
    ignored: (file, stats) => {
      // Chokidar may probe missing parents up to the nearest existing ancestor.
      if (
        within(file, target) ||
        [...explicit].some((extra) => within(file, extra))
      )
        return false;
      const relative = path.relative(target, file);
      const parts = relative.split(path.sep);
      if (!SOURCE_TREES.has(parts[0] ?? ''))
        return relative !== MODEL_MANIFEST_PATH;
      return (
        parts.some(isIgnoredModelPathSegment) ||
        (stats !== undefined && !stats.isDirectory() && !relevant(file))
      );
    },
  });
  const ready = new Promise<void>((resolve) => watcher.once('ready', resolve));
  const pending = new Set<string>();
  let timer: NodeJS.Timeout | undefined;
  let closed = false;

  const flush = (): void => {
    timer = undefined;
    if (closed || pending.size === 0) return;
    const paths = [...pending].sort();
    pending.clear();
    onChange(paths);
  };
  const onEvent = (file: string): void => {
    if (closed || !relevant(file)) return;
    pending.add(file);
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(flush, debounceMs);
  };
  watcher.on('add', onEvent).on('change', onEvent).on('unlink', onEvent);
  watcher.on('error', onError);

  return {
    ready,
    async close() {
      closed = true;
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      pending.clear();
      await watcher.close();
    },
  };
};
