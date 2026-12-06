import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

export interface ExportVerifyResult {
  readonly synchronized: boolean;
  readonly missingFiles: readonly string[];
  readonly staleFiles: readonly string[];
  readonly extraFiles: readonly string[];
}

/** Exact bytes, no writes, and no symlink traversal in a dedicated output tree. */
export function verifyDeliverables(
  out: string,
  expected: Readonly<Record<string, string>>,
  { skipBruno = false }: { skipBruno?: boolean } = {},
): ExportVerifyResult {
  const existing = new Set<string>();
  const nonRegularFiles = new Set<string>();
  const walk = (dir: string, prefix = ''): void => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return;
      throw error;
    }
    for (const entry of entries) {
      const name = prefix + entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), `${name}/`);
      else {
        existing.add(name);
        if (!entry.isFile()) nonRegularFiles.add(name);
      }
    }
  };
  walk(out);
  const ignored = (name: string) =>
    skipBruno &&
    (name === 'bruno.json' ||
      name.endsWith('.bru') ||
      name === 'PLAN.md' ||
      name.startsWith('plan/'));
  const missingFiles: string[] = [],
    staleFiles: string[] = [];
  for (const [name, content] of Object.entries(expected)) {
    if (ignored(name)) continue;
    if (!existing.has(name)) missingFiles.push(name);
    else if (
      nonRegularFiles.has(name) ||
      !readFileSync(path.join(out, name)).equals(Buffer.from(content))
    )
      staleFiles.push(name);
  }
  const extraFiles = [...existing]
    .filter((name) => !Object.hasOwn(expected, name) && !ignored(name))
    .sort();
  return {
    synchronized:
      !missingFiles.length && !staleFiles.length && !extraFiles.length,
    missingFiles: missingFiles.sort(),
    staleFiles: staleFiles.sort(),
    extraFiles,
  };
}
