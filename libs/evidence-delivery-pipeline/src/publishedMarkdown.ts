import path from 'node:path';
import {
  indexPaths,
  renderBrunoReadme,
  renderInteractionDelivery,
  validateImplementationManifest,
  checkPublishedImplementationAssets,
  implementationByteDigest,
} from '@evidence/acceptance';
import {
  validateImplementationPlan,
  type ImplementationSlice,
} from '@evidence/acceptance-compiler/implementation';
import {
  readWorkspaceFile,
  withStagedOutputs,
  WORKSPACE_RELATIVE_PATHS,
  type workspacePaths,
} from '@evidence/model-io';
import {
  compactCanonicalJson,
  digestBytes,
  equalJsonData,
  isRecord,
} from '@evidence/schema';
import { renderStoryReports } from './storyReferences.js';
import {
  renderAgentsEntryBlock,
  renderWorkspaceIndex,
} from './workspaceIndex.js';
import { agentEntriesOf } from './publication/agentEntries.js';
import { developmentNavigation } from './development.js';

const {
  storiesDir,
  developmentDir,
  implementationDir,
  acceptanceDir,
  releaseDir,
  evidenceDir,
} = WORKSPACE_RELATIVE_PATHS;
export const markdownFile = `${evidenceDir}/markdown.json`;
type Files = Readonly<Record<string, string>>;
interface Publication {
  modelId: string;
  modelDigest: string;
  hasDomainStories: boolean;
  agents: boolean;
  documentation: boolean;
  inputs: Record<string, string>;
}

export function publishNavigation(
  metadata: Omit<Publication, 'inputs'>,
  stories: Files | undefined,
  release: Files,
  implementation: Files | undefined,
  acceptance: Files,
  development: Files,
) {
  const inputs: Record<string, string> = {};
  for (const [directory, files] of [
    [storiesDir, stories],
    [releaseDir, release],
    [implementationDir, implementation],
    [acceptanceDir, acceptance],
    [developmentDir, development],
  ] as const) {
    if (!files) continue;
    for (const [file, content] of Object.entries(files)) {
      if (
        file.endsWith('.json') &&
        (directory !== acceptanceDir ||
          file === 'evidence-acceptance.json' ||
          file === 'bruno-tool-binding.json')
      )
        inputs[`${directory}/${file}`] = digestBytes(content);
    }
  }
  const data = { ...metadata, inputs };
  const markdownManifest =
    compactCanonicalJson({
      kind: 'MarkdownPublication',
      data,
      digest: digestBytes(compactCanonicalJson(data)),
    }) + '\n';
  return { markdownManifest, ...navigation(data, development) };
}

function navigation(data: Publication, development: Files) {
  const scope = {
    openapi: Object.hasOwn(data.inputs, `${releaseDir}/openapi.json`),
    tests: Object.hasOwn(
      data.inputs,
      `${acceptanceDir}/evidence-acceptance.json`,
    ),
    documentation: data.documentation,
    development: developmentNavigation(development),
  };
  return {
    workspaceIndex: {
      path: indexPaths.workspaceIndexFile,
      content: renderWorkspaceIndex(data.hasDomainStories, scope),
    },
    agentsEntryBlock: data.agents ? renderAgentsEntryBlock(scope) : undefined,
  };
}

function readPublication(bytes: string): Publication {
  const { kind, data, digest } = JSON.parse(bytes);
  if (
    kind !== 'MarkdownPublication' ||
    !isRecord(data) ||
    !isRecord(data.inputs) ||
    typeof data.modelId !== 'string' ||
    typeof data.modelDigest !== 'string' ||
    typeof data.hasDomainStories !== 'boolean' ||
    typeof data.agents !== 'boolean' ||
    typeof data.documentation !== 'boolean' ||
    digestBytes(compactCanonicalJson(data)) !== digest
  )
    throw new Error('invalid publication or digest');
  return data as unknown as Publication;
}

/** A scoped verify may omit managed agent sections or select part of a full publication. */
export function includesPublication(
  bytes: Buffer,
  selected: string,
  allowFull: boolean,
) {
  try {
    const actual = readPublication(bytes.toString('utf8'));
    const expected = readPublication(selected);
    if (actual.agents === expected.agents && !allowFull) return false;
    if (
      bytes.toString('utf8') !==
      compactCanonicalJson(JSON.parse(bytes.toString('utf8'))) + '\n'
    )
      return false;
    if (!expected.agents) actual.agents = false;
    if (
      allowFull &&
      Object.hasOwn(actual.inputs, `${releaseDir}/openapi.json`) &&
      Object.hasOwn(actual.inputs, `${acceptanceDir}/evidence-acceptance.json`)
    ) {
      if (!actual.documentation) return false;
      actual.documentation = expected.documentation;
      for (const file of Object.keys(actual.inputs)) {
        if (!Object.hasOwn(expected.inputs, file)) delete actual.inputs[file];
      }
    }
    return compactCanonicalJson(actual) === compactCanonicalJson(expected);
  } catch {
    return false;
  }
}

export async function rebuildMarkdown(
  workspace: ReturnType<typeof workspacePaths>,
) {
  const { root } = workspace;
  function read(file: string) {
    const bytes = readWorkspaceFile(root, path.join(root, file));
    if (!bytes) throw new Error(`Missing Markdown input: ${file}`);
    return bytes;
  }
  let publication: Publication;
  try {
    publication = readPublication(read(markdownFile).toString('utf8'));
  } catch (cause) {
    throw new Error(`${markdownFile}: ${String(cause)}`, { cause });
  }
  const { inputs, modelId, modelDigest } = publication;
  function input(file: string) {
    const bytes = read(file);
    if (digestBytes(bytes) !== inputs[file])
      throw new Error(`Markdown input digest mismatch: ${file}`);
    return bytes;
  }
  function json<T>(file: string, parse: (value: unknown) => T): T {
    try {
      return parse(JSON.parse(input(file).toString('utf8')));
    } catch (cause) {
      throw new Error(`${file}: ${String(cause)}`, { cause });
    }
  }
  const development: Record<string, string> = {};
  for (const file of ['manifest.json', 'mock/scenarios.json']) {
    const relative = `${developmentDir}/${file}`;
    if (Object.hasOwn(inputs, relative))
      development[file] = input(relative).toString('utf8');
  }
  const { workspaceIndex, agentsEntryBlock } = navigation(
    publication,
    development,
  );
  const outputs: Record<string, string> = {
    [workspaceIndex.path]: workspaceIndex.content,
  };
  if (Object.hasOwn(inputs, `${releaseDir}/openapi.json`)) {
    for (const name of [
      'openapi.json',
      'interaction-map.json',
      'topology.json',
      'delivery-status.json',
    ])
      input(`${releaseDir}/${name}`);
    const stories = json(`${storiesDir}/stories.json`, (value) => {
      const data = value as Parameters<typeof renderStoryReports>[0];
      if (
        data.kind !== 'StoryReports' ||
        data.source.modelId !== modelId ||
        data.source.modelDigest !== modelDigest
      )
        throw new Error('story source differs');
      return renderStoryReports(data);
    });
    for (const [name, content] of Object.entries(stories))
      outputs[`${storiesDir}/${name}`] = content;
  }
  if (Object.hasOwn(inputs, `${acceptanceDir}/evidence-acceptance.json`)) {
    const manifest = json(
      `${implementationDir}/manifest.json`,
      validateImplementationManifest,
    );
    if (
      manifest.source.modelId !== modelId ||
      manifest.source.modelDigest !== modelDigest
    )
      throw new Error('manifest.json: implementation source differs');
    const readImplementation = (file: string) =>
      input(`${implementationDir}/${file}`);
    const cards: ImplementationSlice[] = [];
    checkPublishedImplementationAssets(
      { readImplementation },
      manifest,
      new Set(),
      (card) => cards.push(card),
    );
    const implementationPlan = json(
      `${implementationDir}/plan.json`,
      validateImplementationPlan,
    );
    const { tasks, interactions } = renderInteractionDelivery({
      source: manifest.source,
      slices: cards,
      implementationPlan,
    });
    outputs[`${implementationDir}/tasks.md`] = tasks;
    outputs[`${implementationDir}/interactions.md`] = interactions;
    const plan = json(
      `${acceptanceDir}/evidence-acceptance.json`,
      (value) => value,
    );
    if (!isRecord(plan) || !equalJsonData(plan.source, manifest.source))
      throw new Error('evidence-acceptance.json: source differs');
    outputs[`${acceptanceDir}/README.md`] = json(
      `${acceptanceDir}/bruno-tool-binding.json`,
      (binding) => renderBrunoReadme(plan, binding),
    );
    for (const { base, files } of Object.values(manifest.data.products)) {
      const directory =
        base === 'implementation-root' ? implementationDir : acceptanceDir;
      for (const [name, digest] of Object.entries(files)) {
        const file = `${directory}/${name}`;
        if (
          (outputs[file] !== undefined &&
            implementationByteDigest(outputs[file]) !== digest) ||
          (inputs[file] && `sha256:${inputs[file]}` !== digest)
        )
          throw new Error(`manifest.json: digest mismatch for ${file}`);
      }
    }
  }
  if (Object.keys(outputs).length === 1)
    throw new Error(`${markdownFile}: no published inputs`);
  const files: { file: string; content: Buffer; previous?: Buffer }[] =
    Object.entries(outputs).map(([relative, content]) => {
      const file = path.join(root, relative);
      return {
        file,
        content: Buffer.from(content),
        previous: readWorkspaceFile(root, file),
      };
    });
  for (const entry of agentEntriesOf(workspace, agentsEntryBlock, true))
    if (entry.content) files.push({ ...entry, content: entry.content });
  const changes = files.filter(
    ({ content, previous }) => !previous?.equals(content),
  );
  if (changes.length)
    await withStagedOutputs({ files: changes }, async (swap) => {
      for (const { file, previous } of changes) {
        const current = readWorkspaceFile(root, file);
        if (previous ? !current?.equals(previous) : current !== undefined)
          throw new Error(`Output changed during rendering: ${file}`);
      }
      swap();
      return true;
    });
  return files.map(({ file }) => path.relative(root, file));
}
