import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export interface DirectoryVerifyResult {
  readonly synchronized: boolean;
  readonly missingFiles: readonly string[];
  readonly staleFiles: readonly string[];
  /** Includes unexpected empty directories and `.` for a non-directory root. */
  readonly extraFiles: readonly string[];
}

export interface VerifyDirectoryOptions {
  /** Skip matching relative paths, written with `/` separators. */
  readonly ignore?: (relativePath: string) => boolean;
  /** Compare an encoded form (e.g. SHA-256) rather than the raw UTF-8 bytes. */
  readonly encode?: (bytes: Buffer) => string;
}

/** Compare a generated tree without writing or reading non-regular entries. */
export function verifyDirectoryOutput(
  directory: string,
  expected: Readonly<Record<string, string>>,
  { ignore, encode }: VerifyDirectoryOptions = {},
): DirectoryVerifyResult {
  const remaining = new Map(
    Object.entries(expected).filter(([relative]) => !ignore?.(relative)),
  );
  const expectedDirectories = new Set<string>();
  for (const relative of remaining.keys()) {
    let parent = relative;
    while (parent.includes('/')) {
      parent = parent.slice(0, parent.lastIndexOf('/'));
      if (!parent || expectedDirectories.has(parent)) break;
      expectedDirectories.add(parent);
    }
  }
  const staleFiles: string[] = [];
  const extraFiles: string[] = [];
  const walk = (dir: string, prefix = ''): boolean => {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const relative = prefix + entry.name;
      const file = path.join(dir, entry.name);
      const content = remaining.get(relative);
      const ignored = ignore?.(relative);
      if (content !== undefined) {
        remaining.delete(relative);
        if (!entry.isFile()) staleFiles.push(relative);
        else {
          const bytes = readFileSync(file);
          if (
            !(encode
              ? encode(bytes) === content
              : bytes.equals(Buffer.from(content)))
          )
            staleFiles.push(relative);
        }
      } else if (!entry.isDirectory() && !ignored) {
        extraFiles.push(relative);
      }
      if (entry.isDirectory()) {
        const empty = walk(file, `${relative}/`);
        // Do not silently discard user-created empty directories in autosync.
        if (
          empty &&
          !ignored &&
          content === undefined &&
          !expectedDirectories.has(relative)
        )
          extraFiles.push(relative);
      }
    }
    return entries.length === 0;
  };
  // A trailing separator can make lstat follow a directory symlink.
  const rootPath = path.resolve(directory);
  const root = lstatSync(rootPath, { throwIfNoEntry: false });
  if (root?.isDirectory()) walk(rootPath);
  else if (root) extraFiles.push('.');
  return {
    synchronized:
      remaining.size === 0 &&
      staleFiles.length === 0 &&
      extraFiles.length === 0,
    missingFiles: [...remaining.keys()].sort(),
    staleFiles: staleFiles.sort(),
    extraFiles: extraFiles.sort(),
  };
}
