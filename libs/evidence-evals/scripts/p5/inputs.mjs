import { readFileSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';

const materialCases = new Set(['R01', 'S01', 'S02', 'S06', 'S07']);
export const materialFiles = [...materialCases].map(
  (id) => `materials/${id}.txt`,
);

export function containedPath(root, path) {
  const directory = realpathSync(root);
  const file = resolve(directory, path);
  const rel = relative(directory, file);
  if (!rel || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel))
    throw new Error(`Evaluation input leaves its directory: ${path}`);
  if (realpathSync(file) !== file)
    throw new Error(
      `Evaluation input resolves through a symbolic link: ${path}`,
    );
  return file;
}

export function readEvalText(root, path) {
  const file = containedPath(root, path);
  if (!statSync(file).isFile())
    throw new Error(`Invalid evaluation input: ${path}`);
  const text = readFileSync(file, 'utf8').trim();
  if (!text) throw new Error(`Empty evaluation input: ${path}`);
  return text;
}

export function checkMaterialReference(id, material) {
  if (materialCases.has(id)) {
    const path = `materials/${id}.txt`;
    if (material !== `file://${path}`)
      throw new Error(`Expected file://${path} for ${id}`);
    return path;
  }
  if (material !== undefined && typeof material !== 'string')
    throw new Error(`Expected text material for ${id}`);
  if (material?.startsWith('file://'))
    throw new Error(`Unexpected material file for ${id}: ${material}`);
}
