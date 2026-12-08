import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import {
  readAcceptanceSuite,
  renderAcceptanceSuite,
  suiteManifest,
} from '@evidence-poc/evidence-acceptance';
import { writeOutput } from '@evidence-poc/evidence-api';
import {
  checkWorkspacePath,
  verifyDirectoryOutput,
  writeWorkspaceFile,
  type workspacePaths,
} from '@evidence-poc/evidence-model-io';

const digest = (bytes: string | Buffer) =>
  createHash('sha256').update(bytes).digest('hex');

function writeBrunoProof(
  root: string,
  proofFile: string,
  files: Record<string, string>,
) {
  if (!Object.hasOwn(files, 'bruno.json')) return;
  const proof = Object.fromEntries(
    Object.entries(files)
      .filter(([name]) => name !== suiteManifest)
      .map(([name, bytes]) => [name, digest(bytes)]),
  );
  return writeWorkspaceFile(root, proofFile, JSON.stringify(proof) + '\n');
}

/** Never replace hand-maintained files in the automatic export path. */
export async function prepareAcceptanceOutput(
  workspace: ReturnType<typeof workspacePaths>,
  files: Record<string, string>,
  { preserveBruno = false }: { preserveBruno?: boolean } = {},
) {
  const directory = workspace.acceptance;
  const retainedBruno = path.join(workspace.cache, 'retained-bruno.json');
  if (preserveBruno)
    return prepareManifest(workspace, retainedBruno, files[suiteManifest]);
  if (verifyDirectoryOutput(directory, files).synchronized)
    return async () => {
      await writeBrunoProof(workspace.root, retainedBruno, files);
    };
  const hasNative = Boolean(
    lstatSync(path.join(directory, suiteManifest), { throwIfNoEntry: false }),
  );
  const projection = hasNative
    ? await readAcceptanceSuite(directory)
    : undefined;
  const hasBruno = Boolean(
    lstatSync(path.join(directory, 'bruno.json'), { throwIfNoEntry: false }),
  );
  const native = projection
    ? renderAcceptanceSuite(projection, { bruno: false })
    : {};
  const previous =
    projection && hasBruno ? renderAcceptanceSuite(projection) : native;
  const matchesRetained = () => {
    if (!hasBruno) return false;
    checkWorkspacePath(workspace.root, retainedBruno, 'file');
    if (!lstatSync(retainedBruno, { throwIfNoEntry: false })) return false;
    const proofs: Record<string, string> = JSON.parse(
      readFileSync(retainedBruno, 'utf8'),
    );
    const manifest = native[suiteManifest];
    return verifyDirectoryOutput(
      directory,
      {
        ...proofs,
        ...(manifest !== undefined && { [suiteManifest]: digest(manifest) }),
      },
      { encode: digest },
    ).synchronized;
  };
  return async () => {
    if (verifyDirectoryOutput(directory, files).synchronized) {
      await writeBrunoProof(workspace.root, retainedBruno, files);
      return;
    }
    if (
      !verifyDirectoryOutput(directory, previous).synchronized &&
      !matchesRetained()
    )
      throw new Error('验收目录含外部修改或非生成文件，未替换。');
    mkdirSync(path.dirname(directory), { recursive: true });
    writeOutput(directory, files);
    // Contract index cards also depend on release metadata, not only the suite.
    await writeBrunoProof(workspace.root, retainedBruno, files);
  };
}

/** With Bruno off, verify and replace only the native suite manifest. */
async function prepareManifest(
  workspace: ReturnType<typeof workspacePaths>,
  retainedBruno: string,
  next: string | undefined,
) {
  const directory = workspace.acceptance;
  const file = path.join(directory, suiteManifest);
  const read = () => {
    const stat = lstatSync(file, { throwIfNoEntry: false });
    if (!stat) return undefined;
    if (!stat.isFile())
      throw new Error(`Expected a regular ${suiteManifest} file`);
    return readFileSync(file, 'utf8');
  };
  const current = read();
  if (current === next) return async () => undefined;
  if (current !== undefined) {
    const projection = await readAcceptanceSuite(directory);
    const previous = renderAcceptanceSuite(projection, { bruno: false });
    if (previous[suiteManifest] !== current)
      throw new Error('验收清单含外部修改，未替换。');
    // When the native suite moves forward, keep proof of any untouched Bruno
    // files so enabling Bruno later can safely pick up where it left off.
    if (
      lstatSync(path.join(directory, 'bruno.json'), { throwIfNoEntry: false })
    ) {
      try {
        const generated = renderAcceptanceSuite(projection);
        if (verifyDirectoryOutput(directory, generated).synchronized)
          await writeBrunoProof(workspace.root, retainedBruno, generated);
      } catch {
        // A paused Bruno collection must never prevent native suite updates.
      }
    }
  }
  return async () => {
    if (read() !== current) throw new Error('验收清单已变更，未替换。');
    if (next === undefined) {
      rmSync(file, { force: true });
      return;
    }
    await writeWorkspaceFile(workspace.root, file, next);
  };
}
