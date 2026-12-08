import { lstatSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  readAcceptanceSuite,
  renderAcceptanceSuite,
  suiteManifest,
} from '@evidence-poc/evidence-acceptance';

import {
  digestBytes,
  checkWorkspacePath,
  verifyDirectoryOutput,
  writeWorkspaceFile,
  type workspacePaths,
} from '@evidence-poc/evidence-model-io';

function writeBrunoProof(
  root: string,
  proofFile: string,
  files: Readonly<Record<string, string>>,
) {
  if (!Object.hasOwn(files, 'bruno.json')) return;
  const proof = Object.fromEntries(
    Object.entries(files)
      .filter(([name]) => name !== suiteManifest)
      .map(([name, bytes]) => [name, digestBytes(bytes)]),
  );
  return writeWorkspaceFile(root, proofFile, JSON.stringify(proof) + '\n');
}

/** Never replace hand-maintained files in the automatic export path. */
export async function prepareAcceptanceOutput(
  workspace: ReturnType<typeof workspacePaths>,
  files: Readonly<Record<string, string>>,
  write: () => Promise<void>,
  { preserveBruno = false }: { preserveBruno?: boolean } = {},
) {
  const directory = workspace.acceptance;
  const retainedBruno = path.join(workspace.cache, 'retained-bruno.json');
  if (preserveBruno)
    return prepareManifest(
      workspace,
      retainedBruno,
      files[suiteManifest],
      write,
    );
  if (verifyDirectoryOutput(directory, files).synchronized)
    return async () => {
      if (!verifyDirectoryOutput(directory, files).synchronized)
        throw new Error('验收目录已变更，未替换。');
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
        ...(manifest !== undefined && {
          [suiteManifest]: digestBytes(manifest),
        }),
      },
      { encode: digestBytes },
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
    await write();
    // Contract index cards also depend on release metadata, not only the suite.
    await writeBrunoProof(workspace.root, retainedBruno, files);
  };
}

/** With Bruno off, verify and replace only the native suite manifest. */
async function prepareManifest(
  workspace: ReturnType<typeof workspacePaths>,
  retainedBruno: string,
  next: string | undefined,
  write: () => Promise<void>,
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
  let proof: Readonly<Record<string, string>> | undefined;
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
          proof = generated;
      } catch {
        // A paused Bruno collection must never prevent native suite updates.
      }
    }
  }
  return async () => {
    if (read() !== current) throw new Error('验收清单已变更，未替换。');
    try {
      if (proof && verifyDirectoryOutput(directory, proof).synchronized)
        await writeBrunoProof(workspace.root, retainedBruno, proof);
    } catch {
      // Proof of an untouched Bruno collection is best-effort while paused.
    }
    if (read() !== current) throw new Error('验收清单已变更，未替换。');
    await write();
  };
}
