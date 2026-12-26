import {
  DomainModelManifestSchema,
  EntityIdSchema,
  EntityKeySchema,
  StoryStepASTSchema,
  createEmptyDomainModel,
  isRecord,
  type DomainModelDocument,
  type DomainModelManifest,
  type DomainStoryAST,
  type DomainJourneyAST,
  type AggregateStory,
  type ReadStoryAST,
  type Assumption,
  type DisputePlayback,
  type EntityAST,
  type RelationshipAST,
  type RuleAST,
} from '@evidence/schema';
import { strictValidateDomainModel } from '../validation/strictValidate.js';

export const MODEL_MANIFEST_PATH = 'model.json';

/** Trees that hold model sources and are therefore rewritten by the adapter. */
export const MODEL_SOURCE_TREES = [
  'entities',
  'relationships',
  'rules',
  'stories',
  'journeys',
  'domain-stories',
  'read-stories',
  'assumptions',
  'disputes',
] as const;

/** Sibling trees that are not model sources; the adapter never rewrites them. */
export const MODEL_NON_SOURCE_TREES = ['generated'] as const;

export interface ModelSourceFile {
  /** POSIX-style path relative to the model root. */
  path: string;
  content: string;
}

export interface ModelSourceIssue {
  path: string;
  message: string;
  code?: string;
}

export interface ModelSourceParseResult {
  document: DomainModelDocument;
  issues: ModelSourceIssue[];
  /** Actual model-root-relative paths keyed by source document ID. */
  sourcePaths: ReadonlyMap<string, string>;
}

export interface SerializeOptions {
  /** Sort object keys so the same document always produces the same bytes. */
  sortKeys?: boolean;
  /** Existing model-root-relative paths to retain for surviving source IDs. */
  sourcePaths?: ReadonlyMap<string, string>;
}

export interface ParseOptions {
  /** Run static FM checks after parsing and append their findings. */
  validate?: boolean;
}

const normalizePath = (path: string): string =>
  path.replaceAll('\\', '/').replace(/^\.\//, '');

const isManagedJsonPath = (path: string): boolean => {
  const parts = path.split('/');

  if (parts.length < 2 || !path.endsWith('.json')) {
    return false;
  }

  const tree = parts[0] as (typeof MODEL_SOURCE_TREES)[number];

  return (
    (MODEL_SOURCE_TREES as readonly string[]).includes(tree) &&
    !parts.some((part) => part.startsWith('.') || part === '__pycache__')
  );
};

const isIgnoredPath = (path: string): boolean => {
  const parts = path.split('/');

  return parts.some(
    (part) =>
      part.startsWith('.') ||
      part === '__pycache__' ||
      (MODEL_NON_SOURCE_TREES as readonly string[]).includes(part),
  );
};

const fileNameSegment = (value: string): string =>
  value.replaceAll('_', '-').replaceAll(/[^a-z0-9-]/g, '-');

const slugOf = (id: string): string => {
  const parts = id.split('.');
  const tail = parts.length > 1 ? parts.slice(1).join('-') : parts[0];

  return fileNameSegment(tail);
};

type ModelItem =
  | EntityAST
  | RelationshipAST
  | RuleAST
  | DomainStoryAST
  | DomainJourneyAST
  | AggregateStory
  | ReadStoryAST
  | Assumption
  | DisputePlayback;

const relativePathFor = (item: ModelItem): string => {
  if (item.type === 'entity') {
    const slug = slugOf(item.key);
    return `${MODEL_SOURCE_TREES[0]}/${fileNameSegment(item.category)}-${fileNameSegment(item.kind)}--${slug}.json`;
  }

  const slug = slugOf(item.id);
  if (item.type === 'relationship') {
    return `${MODEL_SOURCE_TREES[1]}/relation--${slug}.json`;
  }

  if (item.type === 'story') return `stories/story--${slug}.json`;
  if (item.type === 'read_story')
    return `read-stories/read-story--${slug}.json`;
  if (item.type === 'domain_story')
    return `domain-stories/domain-story--${slug}.json`;
  if (item.type === 'assumption') return `assumptions/assumption--${slug}.json`;
  if (item.type === 'dispute_playback') return `disputes/dispute--${slug}.json`;
  if (item.type === 'journey') return `journeys/journey--${slug}.json`;

  return `${MODEL_SOURCE_TREES[2]}/rule--${slug}.json`;
};

interface NamedItem {
  id: string;
  path: string;
  sortKey: string;
}

/** Deterministic, collision-free file names for a set of model sources. */
export const modelSourcePaths = (
  items: readonly ModelItem[],
  existingPaths?: ReadonlyMap<string, string>,
): Map<string, string> => {
  const desired: NamedItem[] = items
    .map((item) => ({
      id: item.id,
      path: relativePathFor(item),
      sortKey: item.type === 'entity' ? item.key : item.id,
    }))
    .sort((left, right) =>
      left.path === right.path
        ? left.sortKey.localeCompare(right.sortKey)
        : left.path.localeCompare(right.path),
    );
  const reserved = new Set(desired.map((entry) => entry.path));
  const assigned = new Set<string>();
  const paths = new Map<string, string>();
  if (existingPaths) {
    for (const { id } of desired) {
      const path = existingPaths.get(id);
      if (path === undefined) continue;
      paths.set(id, path);
      assigned.add(path);
    }
  }
  for (const entry of desired) {
    if (paths.has(entry.id)) continue;
    let path = entry.path;
    if (assigned.has(path)) {
      let suffix = 2;
      do {
        path = entry.path.replace(/\.json$/, `-${suffix++}.json`);
      } while (assigned.has(path) || reserved.has(path));
    }
    assigned.add(path);
    paths.set(entry.id, path);
  }

  return paths;
};

const sortKeysDeep = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(sortKeysDeep);
  }

  if (typeof value !== 'object' || value === null) {
    return value;
  }

  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, entry]) => [key, sortKeysDeep(entry)]),
  );
};

/** Pretty JSON with a trailing newline, matching the on-disk FM convention. */
export const stringifyModelJson = (
  value: unknown,
  options: SerializeOptions = {},
): string =>
  `${
    JSON.stringify(
      options.sortKeys === true ? sortKeysDeep(value) : value,
      null,
      2,
    ) ?? 'null'
  }\n`;

/**
 * Projects a document onto the `.evidence/model/` file layout.
 *
 * Files are ordered manifest first, then entities, relationships, rules, stories and journeys so
 * callers can write them in a stable order.
 */
export function serializeDomainModel(
  document: DomainModelDocument,
  options: SerializeOptions = {},
): ModelSourceFile[] {
  const paths = modelSourcePaths(
    [
      ...document.entities,
      ...document.relationships,
      ...document.rules,
      ...document.stories,
      ...document.readStories,
      ...document.journeys,
      ...(document.domainStories ?? []),
      ...(document.assumptions ?? []),
      ...(document.disputes ?? []),
    ],
    options.sourcePaths,
  );
  const files: ModelSourceFile[] = [
    {
      path: MODEL_MANIFEST_PATH,
      content: stringifyModelJson(document.manifest, options),
    },
  ];

  for (const items of [
    document.entities,
    document.relationships,
    document.rules,
    document.stories,
    document.readStories,
    document.journeys,
    document.domainStories ?? [],
    document.assumptions ?? [],
    document.disputes ?? [],
  ]) {
    const treeFiles = items
      .map((item) => ({
        path: paths.get(item.id) ?? relativePathFor(item),
        content: stringifyModelJson(item, options),
      }))
      .sort((left, right) => left.path.localeCompare(right.path));

    files.push(...treeFiles);
  }

  return files;
}

/**
 * Parses a set of source files into a document.
 *
 * File-level problems (bad JSON, unknown document type, duplicate ids, missing
 * manifest) are reported as issues; `validate: true` additionally runs the
 * static FM checks. Parsing never throws on malformed input.
 */
export function parseModelSourceFiles(
  files: readonly ModelSourceFile[],
  options: ParseOptions = {},
): ModelSourceParseResult {
  const issues: ModelSourceIssue[] = [];
  const document = createEmptyDomainModel();
  let manifest: DomainModelManifest | undefined;
  const seenIds = new Map<string, string>();
  const seenKeys = new Map<string, string>();

  for (const file of files) {
    const path = normalizePath(file.path);

    if (path === MODEL_MANIFEST_PATH) {
      const parsed = parseJson(path, file.content, issues);

      if (parsed !== undefined) {
        manifest = parsed as unknown as DomainModelManifest;
      }

      continue;
    }

    if (isIgnoredPath(path) || !isManagedJsonPath(path)) {
      continue;
    }

    const parsed = parseJson(path, file.content, issues);

    if (parsed === undefined) {
      continue;
    }

    const id = parsed['id'];

    if (typeof id === 'string') {
      const previous = seenIds.get(id);

      if (previous !== undefined) {
        issues.push({
          path,
          message: `duplicate id '${id}' also defined in ${previous}.`,
        });
        continue;
      }

      seenIds.set(id, path);
    }

    switch (parsed['type']) {
      case 'entity': {
        const key = EntityKeySchema.safeParse(parsed['key']);
        if (!EntityIdSchema.safeParse(id).success)
          issues.push({
            path,
            code: 'id.invalid',
            message: 'Entity id must be a lowercase UUID.',
          });
        if (!key.success) {
          issues.push({
            path,
            code: 'entity.shape',
            message: 'Entity key must be a valid business key.',
          });
        } else {
          const previous = seenKeys.get(key.data);
          if (previous !== undefined)
            issues.push({
              path,
              code: 'key.duplicate',
              message: `duplicate entity key '${key.data}' also defined in ${previous}.`,
            });
          else seenKeys.set(key.data, path);
        }
        document.entities.push(parsed as unknown as EntityAST);
        break;
      }
      case 'relationship':
        document.relationships.push(parsed as unknown as RelationshipAST);
        break;
      case 'story':
        // Disk readers normally defer full validation. Reject retired fields
        // before a workspace can be edited or rewritten, even in that mode.
        if (!options.validate && Array.isArray(parsed['steps'])) {
          for (const [index, step] of parsed['steps'].entries()) {
            if (!isRecord(step) || !Object.hasOwn(step, 'observations'))
              continue;
            const result = StoryStepASTSchema.safeParse(step);
            const issue = result.error?.issues.find(
              (item) => item.code === 'unrecognized_keys' && !item.path.length,
            );
            if (issue)
              issues.push({
                path,
                code: 'story.shape',
                message: `steps[${index}].observations: ${issue.message}`,
              });
          }
        }
        document.stories.push(parsed as unknown as DomainStoryAST);
        break;
      case 'read_story':
        document.readStories.push(parsed as unknown as ReadStoryAST);
        break;
      case 'domain_story':
        (document.domainStories ??= []).push(
          parsed as unknown as AggregateStory,
        );
        break;
      case 'journey':
        document.journeys.push(parsed as unknown as DomainJourneyAST);
        break;
      case 'assumption':
        (document.assumptions ??= []).push(parsed as unknown as Assumption);
        break;
      case 'dispute_playback':
        (document.disputes ??= []).push(parsed as unknown as DisputePlayback);
        break;
      case 'rule':
        document.rules.push(parsed as unknown as RuleAST);
        break;
      default:
        issues.push({
          path,
          message: `unsupported document type ${JSON.stringify(parsed['type'])}.`,
        });
    }
  }

  if (manifest === undefined) {
    issues.push({
      path: MODEL_MANIFEST_PATH,
      message: 'model.json is required at the model root.',
    });
  } else {
    document.manifest = manifest;
    if (options.validate !== true) {
      const result = DomainModelManifestSchema.safeParse(manifest);
      if (!result.success) {
        for (const issue of result.error.issues) {
          issues.push({ path: MODEL_MANIFEST_PATH, message: issue.message });
        }
      }
    }
  }

  if (options.validate === true) {
    for (const issue of strictValidateDomainModel(document).issues) {
      const storyPath =
        issue.objectId && issue.path.startsWith('stories[')
          ? seenIds.get(issue.objectId)
          : undefined;
      issues.push({
        path: storyPath ?? issue.path,
        message: storyPath ? `${issue.path}: ${issue.message}` : issue.message,
        code: issue.code,
      });
    }
  }

  return { document, issues, sourcePaths: seenIds };
}

const parseJson = (
  path: string,
  content: string,
  issues: ModelSourceIssue[],
): Record<string, unknown> | undefined => {
  try {
    const parsed: unknown = JSON.parse(content);

    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      Array.isArray(parsed)
    ) {
      issues.push({ path, message: 'source file must contain a JSON object.' });

      return undefined;
    }

    return parsed as Record<string, unknown>;
  } catch (error) {
    issues.push({
      path,
      message: `invalid JSON: ${error instanceof Error ? error.message : String(error)}`,
    });

    return undefined;
  }
};
