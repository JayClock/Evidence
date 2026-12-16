import {
  existsSync,
  lstatSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { intact } from './render-theme.mjs';

// Sync is explicit. Never run this during a build, or from the read-only checks.
export function publish(root, outputs, design, rename = renameSync) {
  const changes = [];
  for (const [name, content] of outputs) {
    const dest = join(root, name);
    if (existsSync(dest) && !lstatSync(dest).isFile())
      throw new Error(`${name}: not a regular file`);
    const old = existsSync(dest) ? readFileSync(dest, 'utf8') : null;
    if (old === content) continue;
    if (name === 'DESIGN.md' ? old !== design : old !== null && !intact(old))
      throw new Error(`${name}: refusing to overwrite manual changes`);
    changes.push({ name, dest, old, content });
  }
  if (!changes.length) return [];
  // Keep staging on the same filesystem. Complete all validation and backups
  // before the first rename. Synchronous renames cannot interleave JS callbacks.
  const temp = mkdtempSync(join(root, '.design-'));
  const replaced = [];
  let recoverable = true;
  try {
    for (const [i, change] of changes.entries()) {
      change.stage = join(temp, `output-${i}`);
      change.backup = join(temp, `before-${i}`);
      writeFileSync(change.stage, change.content);
      if (change.old !== null) writeFileSync(change.backup, change.old);
    }
    for (const change of changes) {
      const current = existsSync(change.dest)
        ? readFileSync(change.dest, 'utf8')
        : null;
      if (current !== change.old)
        throw new Error(`${change.name}: modified during sync`);
      rename(change.stage, change.dest);
      replaced.push(change);
    }
    return changes.map((c) => c.name);
  } catch (error) {
    recoverable = false;
    for (const { dest, old, backup } of replaced.reverse()) {
      if (old === null) rmSync(dest);
      else renameSync(backup, dest);
    }
    recoverable = true;
    throw error;
  } finally {
    if (recoverable) rmSync(temp, { recursive: true, force: true });
    else console.error(`Recovery copies retained in ${temp}`);
  }
}
