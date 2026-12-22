#!/usr/bin/env node
/**
 * Anti-drift validator for Evidence documentation (`apps/docs/` & `libs/`).
 *
 * Enforces seven offline deterministic checks:
 *  1. Directory allowlist for markdown files across the repository.
 *  2. Unified YAML Frontmatter schema and per-section matrix.
 *  3. Nx project & target liveness against the live Nx graph.
 *  4. `covers` file/glob liveness against repository files.
 *  5. Fenced code block `nx` command liveness against the live Nx graph.
 *  6. Bilingual (`zh`/`en`) mirror parity and VitePress sidebar registration.
 *  7. Design roles, motion and component bindings agree across code and Pencil.
 */
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  globSync,
  readdirSync,
  readFileSync,
  statSync,
} from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';
import { isMap, isScalar, isSeq, parseDocument } from 'yaml';
import { loadNxGraph } from '../architecture/check-c4-drift.mjs';
import { checkPencil } from './check-pencil.mjs';
import { checkWorkbench } from './workbench-contract.mjs';
import { checkPatternIndex } from './pattern-index.mjs';
import { checkDesignTokens, designContract } from './design-tokens.mjs';

export const DOCS_DIR = path.join('apps', 'docs');
export const VITEPRESS_CONFIG_PATH = path.join(
  DOCS_DIR,
  '.vitepress',
  'config.mts',
);

export const VALID_DOC_TYPES = new Set([
  'library',
  'architecture',
  'reference',
  'how-to',
  'guide',
  'concept',
]);

export const SECTION_TO_DOC_TYPE = {
  libraries: 'library',
  architecture: 'architecture',
  reference: 'reference',
  'how-to': 'how-to',
  guide: 'guide',
  concepts: 'concept',
};

const ROOT_ALLOWED_MD = new Set([
  'AGENTS.md',
  'CHANGELOG.md',
  'CODE_OF_CONDUCT.md',
  'CONTRIBUTING.en.md',
  'CONTRIBUTING.md',
  'DESIGN.md',
  'ENVIRONMENT.md',
  'README.en.md',
  'README.md',
  'ROADMAP.md',
  'SECURITY.md',
  'SUPPORT.md',
]);

// Existing engineering specs in docs/ linked by AGENTS.md, CONTRIBUTING*.md, and READMEs.
const LEGACY_DOCS_ALLOWED_MD = new Set([
  'docs/api-projection.md',
  'docs/observability-langfuse.md',
  'docs/workspace-layout.md',
]);

const SKIP_WALK_DIRS = new Set([
  '.git',
  '.nx',
  'node_modules',
  'dist',
  'out-tsc',
  'coverage',
  '.vitepress',
]);

const BUILTIN_NX_COMMANDS = new Set([
  'run',
  'run-many',
  'affected',
  'affected:apps',
  'affected:libs',
  'print-affected',
  'dep-graph',
  'graph',
  'g',
  'generate',
  'sync',
  'sync:check',
  'format',
  'format:write',
  'format:check',
  'init',
  'migrate',
  'reset',
  'repair',
  'show',
  'list',
  'report',
  'daemon',
  'watch',
  'exec',
  'release',
  'login',
  'logout',
  'connect',
  'add',
  'import',
  'new',
]);

/** Normalize path separators to forward slashes. */
export function toPosix(filePath) {
  return filePath.replaceAll('\\', '/');
}

/** Check whether a repo-relative markdown path belongs to an allowlisted location. */
export function isAllowedMarkdownPath(relPath) {
  const normalized = toPosix(relPath);
  if (!normalized.endsWith('.md')) return true;

  if (!normalized.includes('/')) {
    return ROOT_ALLOWED_MD.has(normalized);
  }
  if (
    /^docs\/examples(?:\.en)?\.md$/.test(normalized) ||
    normalized.startsWith('apps/docs/') ||
    normalized.startsWith('docs/architecture/') ||
    normalized.startsWith('docs/internal/') ||
    normalized.startsWith('openwiki/') ||
    normalized.startsWith('.github/') ||
    normalized.startsWith('.agents/')
  ) {
    return true;
  }
  if (LEGACY_DOCS_ALLOWED_MD.has(normalized)) return true;
  if (normalized === 'apps/desktop/CHANGELOG.md') return true;
  if (normalized === 'templates/ci/README.md') return true;
  if (/^apps\/[^/]+\/README\.md$/.test(normalized)) return true;
  if (/^libs\/[^/]+\/README\.md$/.test(normalized)) return true;
  if (/^libs\/desktop\/[^/]+\/README\.md$/.test(normalized)) return true;
  if (/^libs\/.+\/tests\/fixtures\/.+\.md$/.test(normalized)) return true;
  if (normalized === 'libs/desktop/ui-chat/src/assistant-ui/README.md') {
    return true;
  }
  return false;
}

/** Read top-level scalars and lists without expanding YAML aliases. */
export function parseFrontmatter(markdown) {
  const normalized = markdown.replaceAll('\r\n', '\n');
  const absent = { present: false, data: {}, error: null };
  if (!normalized.startsWith('---\n')) return absent;
  const fail = (error) => ({ present: true, data: {}, error });
  const closing = /\n---(?:\n|$)/g;
  closing.lastIndex = 3;
  const end = closing.exec(normalized);
  if (!end) return fail('Unterminated YAML frontmatter block.');

  const document = parseDocument(normalized.slice(4, end.index), {
    schema: 'failsafe',
  });
  if (document.errors.length) return fail(document.errors[0].message);
  if (document.contents === null) return { ...absent, present: true };
  if (!isMap(document.contents))
    return fail('YAML frontmatter must be a mapping.');

  const fields = [];
  for (const { key, value } of document.contents.items) {
    if (!isScalar(key)) return fail('YAML frontmatter keys must be scalars.');
    const name = key.value;
    const stringList = ['nxProjects', 'nxTargets', 'covers'].includes(name);
    if (isSeq(value)) {
      if (!stringList && !value.flow) continue;
      if (!value.items.every(isScalar))
        return fail(`YAML frontmatter list '${name}' must contain scalars.`);
      fields.push([name, value.items.map((item) => item.value)]);
    } else if (isScalar(value)) {
      const text = value.value;
      if (value.type === 'PLAIN' && text === '') {
        if (stringList) fields.push([name, []]);
      } else
        fields.push([
          name,
          value.type === 'PLAIN' && (text === 'true' || text === 'false')
            ? text === 'true'
            : text,
        ]);
    } else if (stringList)
      return fail(`YAML frontmatter list '${name}' must contain scalars.`);
  }
  return { present: true, data: Object.fromEntries(fields), error: null };
}

/** Extract static sidebar links without executing the VitePress configuration. */
export function extractVitePressSidebarLinks(configSource) {
  const source = ts.createSourceFile(
    'config.mts',
    configSource,
    ts.ScriptTarget.Latest,
  );
  const property = (node, name) =>
    ts.isPropertyAssignment(node) && node.name.text === name
      ? node.initializer
      : undefined;
  const find = (node, visit) =>
    visit(node) ?? node.forEachChild((child) => find(child, visit));
  const sidebarLinks = (locales, key) => {
    const locale = locales.properties
      .map((node) => property(node, key))
      .find(Boolean);
    if (!locale) return [];
    const sidebar = find(locale, (node) => {
      const value = property(node, 'sidebar');
      return value && ts.isArrayLiteralExpression(value) ? value : undefined;
    });
    const links = [];
    if (sidebar)
      find(sidebar, (node) => {
        const value = property(node, 'link');
        if (value && ts.isStringLiteral(value) && value.text)
          links.push(value.text);
      });
    return links;
  };
  return (
    find(source, (node) => {
      const locales = property(node, 'locales');
      if (!locales || !ts.isObjectLiteralExpression(locales)) return;
      const root = sidebarLinks(locales, 'root');
      const en = sidebarLinks(locales, 'en');
      if (root.length || en.length) return { root, en };
    }) ?? { root: [], en: [] }
  );
}

/** Convert a VitePress route link such as `/architecture/` into a doc-relative `.md` path. */
export function sidebarLinkToDocPath(link) {
  if (!link || /^https?:\/\//.test(link)) return null;
  const withoutHash = link.split('#')[0];
  const trimmed = withoutHash.replace(/^\/+/, '');
  if (!trimmed) return 'index.md';
  if (trimmed.endsWith('/')) return `${trimmed}index.md`;
  if (trimmed.endsWith('.md')) return trimmed;
  return `${trimmed}.md`;
}

function parseRunManyFlags(tokens) {
  const targets = [];
  const projects = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if ((tok === '-t' || tok === '--targets') && tokens[i + 1]) {
      targets.push(...tokens[i + 1].split(',').filter(Boolean));
      i += 1;
    } else if (tok.startsWith('--targets=')) {
      targets.push(
        ...tok.slice('--targets='.length).split(',').filter(Boolean),
      );
    } else if ((tok === '-p' || tok === '--projects') && tokens[i + 1]) {
      projects.push(...tokens[i + 1].split(',').filter(Boolean));
      i += 1;
    } else if (tok.startsWith('--projects=')) {
      projects.push(
        ...tok.slice('--projects='.length).split(',').filter(Boolean),
      );
    }
  }
  return { targets, projects };
}

/**
 * Extract Nx project:target invocations from fenced code blocks in markdown content.
 * Supports `nx run <p>:<t>`, `nx <t> <p>`, `pnpm nx <t> <p>`, `pnpm exec nx ...`,
 * `npx nx ...`, and `nx run-many -t <t1,t2> -p <p1,p2>`.
 */
export function extractNxCommandsFromMarkdown(markdown) {
  const lines = markdown.replaceAll('\r\n', '\n').split('\n');
  const refs = [];
  let fenceMarker = null;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    const fenceMatch = /^(```+|~~~+)/.exec(trimmed);
    if (fenceMatch) {
      const markerChar = fenceMatch[1][0];
      if (!fenceMarker) {
        fenceMarker = markerChar;
      } else if (fenceMarker === markerChar) {
        fenceMarker = null;
      }
      continue;
    }
    if (!fenceMarker) continue;

    const noComment = line.replace(/\s+#.*$/, '').trim();
    if (!noComment || noComment.startsWith('#')) continue;

    const nxMatch =
      /(?:^|&&|\|\||;)\s*(?:(?:pnpm\s+(?:exec\s+)?|npx\s+))?nx\s+(.+)$/.exec(
        noComment,
      );
    if (!nxMatch) continue;

    const tokens = nxMatch[1].trim().split(/\s+/);
    if (tokens.length === 0) continue;

    if (tokens[0] === 'run' && tokens[1] && tokens[1].includes(':')) {
      const colon = tokens[1].indexOf(':');
      refs.push({
        line: i + 1,
        raw: noComment,
        project: tokens[1].slice(0, colon),
        target: tokens[1].slice(colon + 1),
      });
      continue;
    }

    if (tokens[0] === 'run-many') {
      const parsed = parseRunManyFlags(tokens.slice(1));
      if (parsed.targets.length > 0 && parsed.projects.length > 0) {
        for (const project of parsed.projects) {
          if (project.includes('*')) continue;
          for (const target of parsed.targets) {
            refs.push({ line: i + 1, raw: noComment, project, target });
          }
        }
      }
      continue;
    }

    if (
      tokens.length >= 2 &&
      !BUILTIN_NX_COMMANDS.has(tokens[0]) &&
      !tokens[0].startsWith('-') &&
      !tokens[1].startsWith('-') &&
      !tokens[0].includes(':')
    ) {
      refs.push({
        line: i + 1,
        raw: noComment,
        target: tokens[0],
        project: tokens[1],
      });
    }
  }

  return refs;
}

function validateStringListField(fm, field, fileLabel, errors) {
  if (fm[field] === undefined) return [];
  if (
    !Array.isArray(fm[field]) ||
    fm[field].some((item) => typeof item !== 'string' || !item.trim())
  ) {
    errors.push(
      `${fileLabel}: frontmatter "${field}" must be an array of non-empty strings.`,
    );
    return [];
  }
  return fm[field];
}

function validateFrontmatterAndMatrix(relDocPath, fm, errors) {
  const fileLabel = `apps/docs/${relDocPath}`;
  if (
    fm.layout === 'home' &&
    (relDocPath === 'index.md' || relDocPath === 'en/index.md')
  ) {
    return null;
  }

  if (typeof fm.title !== 'string' || !fm.title.trim()) {
    errors.push(`${fileLabel}: missing required frontmatter "title".`);
  }
  if (typeof fm.description !== 'string' || !fm.description.trim()) {
    errors.push(`${fileLabel}: missing required frontmatter "description".`);
  }
  if (typeof fm.docType !== 'string' || !VALID_DOC_TYPES.has(fm.docType)) {
    errors.push(
      `${fileLabel}: "docType" must be one of [${[...VALID_DOC_TYPES].join(', ')}].`,
    );
    return null;
  }

  const localeStripped = relDocPath.startsWith('en/')
    ? relDocPath.slice('en/'.length)
    : relDocPath;
  const parts = localeStripped.split('/');
  const section = parts[0];
  const fileName = parts.at(-1);
  const slug = fileName ? fileName.replace(/\.md$/, '') : '';
  const expectedDocType = SECTION_TO_DOC_TYPE[section];

  if (!expectedDocType) {
    errors.push(`${fileLabel}: unexpected documentation section "${section}".`);
  } else if (fm.docType !== expectedDocType) {
    errors.push(
      `${fileLabel}: docType="${fm.docType}" does not match section "${section}" (expected "${expectedDocType}").`,
    );
  }

  const nxProjects = validateStringListField(
    fm,
    'nxProjects',
    fileLabel,
    errors,
  );
  const nxTargets = validateStringListField(fm, 'nxTargets', fileLabel, errors);
  const covers = validateStringListField(fm, 'covers', fileLabel, errors);
  const targetsExempt = fm.targetsExempt === true;

  if (fm.docType === 'library') {
    if (nxProjects.length !== 1 || nxProjects[0] !== slug) {
      errors.push(
        `${fileLabel}: library docs must declare exactly 1 nxProjects item matching "${slug}".`,
      );
    }
    if (nxTargets.length < 1) {
      errors.push(
        `${fileLabel}: library docs must declare at least 1 nxTargets entry.`,
      );
    }
    const expectedEntry = `libs/${slug}/src/index.ts`;
    if (covers.length < 1 || !covers.includes(expectedEntry)) {
      errors.push(
        `${fileLabel}: library docs must declare "covers" including "${expectedEntry}".`,
      );
    }
  } else if (fm.docType === 'architecture') {
    if (nxProjects.length < 1) {
      errors.push(
        `${fileLabel}: architecture docs must declare at least 1 nxProjects entry.`,
      );
    }
    if (nxTargets.length < 1) {
      errors.push(
        `${fileLabel}: architecture docs must declare at least 1 nxTargets entry.`,
      );
    }
  } else if (fm.docType === 'reference') {
    if (!targetsExempt && (nxProjects.length < 1 || nxTargets.length < 1)) {
      errors.push(
        `${fileLabel}: reference docs must declare both nxProjects and nxTargets (or targetsExempt: true).`,
      );
    }
  } else if (fm.docType === 'how-to') {
    if (!targetsExempt && nxTargets.length < 1) {
      errors.push(
        `${fileLabel}: how-to docs must declare at least 1 nxTargets entry (or targetsExempt: true).`,
      );
    }
  } else if (fm.docType === 'guide') {
    if (nxTargets.length < 1) {
      errors.push(
        `${fileLabel}: guide docs must declare at least 1 nxTargets entry.`,
      );
    }
  }

  return {
    docType: fm.docType,
    nxProjects,
    nxTargets,
    covers,
    targetsExempt,
  };
}

function arraysEqual(a, b) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function validateNxTargetRef(nodes, project, target, contextLabel, errors) {
  const node = nodes[project];
  if (!node) {
    errors.push(`${contextLabel}: references unknown Nx project "${project}".`);
    return;
  }
  const targets = node.data?.targets || {};
  if (!Object.hasOwn(targets, target)) {
    errors.push(
      `${contextLabel}: Nx target "${project}:${target}" does not exist on project "${project}".`,
    );
  }
}

/**
 * Evaluate all six documentation anti-drift rules from pure in-memory inputs.
 */
export function evaluateDocsDrift({
  nxGraph,
  repoMarkdownPaths,
  docPages,
  readmeFiles,
  sidebarLinks,
  matchCoverFiles,
}) {
  const errors = [];
  const nodes = nxGraph?.graph?.nodes || {};

  // Rule 1: Directory allowlist across repository markdown files
  for (const relPath of [...repoMarkdownPaths].sort()) {
    if (!isAllowedMarkdownPath(relPath)) {
      errors.push(
        `Stray markdown file outside allowlisted documentation roots: "${relPath}". Move user docs under apps/docs/ or internal specs under docs/internal/.`,
      );
    }
  }

  const parsedByLocale = { zh: new Map(), en: new Map() };

  // Rules 2, 3, 4, 5 for apps/docs/**/*.md
  for (const [relDocPath, content] of [...docPages.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    const fileLabel = `apps/docs/${relDocPath}`;
    const parsed = parseFrontmatter(content);
    if (!parsed.present) {
      errors.push(`${fileLabel}: missing YAML frontmatter block.`);
    } else if (parsed.error) {
      errors.push(`${fileLabel}: ${parsed.error}`);
    } else {
      const meta = validateFrontmatterAndMatrix(
        relDocPath,
        parsed.data,
        errors,
      );
      if (meta) {
        const isEn = relDocPath.startsWith('en/');
        const canonical = isEn ? relDocPath.slice('en/'.length) : relDocPath;
        parsedByLocale[isEn ? 'en' : 'zh'].set(canonical, meta);

        // Rule 3: nxProjects & nxTargets liveness
        for (const project of meta.nxProjects) {
          if (!nodes[project]) {
            errors.push(
              `${fileLabel}: frontmatter nxProjects references unknown Nx project "${project}".`,
            );
          }
        }
        for (const targetRef of meta.nxTargets) {
          const colon = targetRef.indexOf(':');
          if (colon <= 0 || colon === targetRef.length - 1) {
            errors.push(
              `${fileLabel}: invalid nxTargets entry "${targetRef}" (expected "<project>:<target>").`,
            );
            continue;
          }
          const project = targetRef.slice(0, colon);
          const target = targetRef.slice(colon + 1);
          validateNxTargetRef(
            nodes,
            project,
            target,
            `${fileLabel} (frontmatter nxTargets)`,
            errors,
          );
        }

        // Rule 4: covers path/glob liveness
        for (const pattern of meta.covers) {
          if (path.isAbsolute(pattern) || pattern.split('/').includes('..')) {
            errors.push(
              `${fileLabel}: covers pattern "${pattern}" must be a repository-relative path without "..".`,
            );
            continue;
          }
          const matches = matchCoverFiles(pattern);
          if (!matches || matches.length === 0) {
            errors.push(
              `${fileLabel}: covers pattern "${pattern}" matches no files in the repository.`,
            );
          }
        }
      } else if (
        parsed.data.layout === 'home' &&
        (relDocPath === 'index.md' || relDocPath === 'en/index.md')
      ) {
        const isEn = relDocPath.startsWith('en/');
        const canonical = isEn ? relDocPath.slice('en/'.length) : relDocPath;
        parsedByLocale[isEn ? 'en' : 'zh'].set(canonical, { home: true });
      }
    }

    // Rule 5: Fenced code block nx commands
    for (const cmd of extractNxCommandsFromMarkdown(content)) {
      validateNxTargetRef(
        nodes,
        cmd.project,
        cmd.target,
        `${fileLabel}:${cmd.line} (\`${cmd.raw}\`)`,
        errors,
      );
    }
  }

  // Rule 5 (also check libs/*/README.md commands)
  for (const [readmePath, content] of [...readmeFiles.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    for (const cmd of extractNxCommandsFromMarkdown(content)) {
      validateNxTargetRef(
        nodes,
        cmd.project,
        cmd.target,
        `${readmePath}:${cmd.line} (\`${cmd.raw}\`)`,
        errors,
      );
    }
  }

  // Rule 6a & 6b: Bilingual pairing & metadata parity
  const allCanonical = new Set([
    ...parsedByLocale.zh.keys(),
    ...parsedByLocale.en.keys(),
  ]);
  for (const canonical of [...allCanonical].sort()) {
    const zhMeta = parsedByLocale.zh.get(canonical);
    const enMeta = parsedByLocale.en.get(canonical);
    if (!zhMeta) {
      errors.push(
        `Missing Chinese mirror page "apps/docs/${canonical}" for "apps/docs/en/${canonical}".`,
      );
      continue;
    }
    if (!enMeta) {
      errors.push(
        `Missing English mirror page "apps/docs/en/${canonical}" for "apps/docs/${canonical}".`,
      );
      continue;
    }
    if (zhMeta.home || enMeta.home) continue;

    if (zhMeta.docType !== enMeta.docType) {
      errors.push(
        `Bilingual metadata mismatch on "${canonical}": docType "${zhMeta.docType}" vs "${enMeta.docType}".`,
      );
    }
    if (!arraysEqual(zhMeta.nxProjects, enMeta.nxProjects)) {
      errors.push(
        `Bilingual metadata mismatch on "${canonical}": nxProjects [${zhMeta.nxProjects.join(', ')}] vs [${enMeta.nxProjects.join(', ')}].`,
      );
    }
    if (!arraysEqual(zhMeta.nxTargets, enMeta.nxTargets)) {
      errors.push(
        `Bilingual metadata mismatch on "${canonical}": nxTargets [${zhMeta.nxTargets.join(', ')}] vs [${enMeta.nxTargets.join(', ')}].`,
      );
    }
    if (!arraysEqual(zhMeta.covers, enMeta.covers)) {
      errors.push(
        `Bilingual metadata mismatch on "${canonical}": covers [${zhMeta.covers.join(', ')}] vs [${enMeta.covers.join(', ')}].`,
      );
    }
    if (zhMeta.targetsExempt !== enMeta.targetsExempt) {
      errors.push(
        `Bilingual metadata mismatch on "${canonical}": targetsExempt ${zhMeta.targetsExempt} vs ${enMeta.targetsExempt}.`,
      );
    }
  }

  // Rule 6c: VitePress sidebar alignment
  const rootSidebarDocs = new Set();
  for (const link of sidebarLinks.root || []) {
    const docPath = sidebarLinkToDocPath(link);
    if (!docPath) continue;
    rootSidebarDocs.add(docPath);
    if (docPath.startsWith('en/')) {
      errors.push(
        `VitePress root sidebar link "${link}" should not target English locale.`,
      );
    } else if (!docPages.has(docPath)) {
      errors.push(
        `VitePress root sidebar link "${link}" points to missing file "apps/docs/${docPath}".`,
      );
    }
  }

  const enSidebarDocs = new Set();
  for (const link of sidebarLinks.en || []) {
    const docPath = sidebarLinkToDocPath(link);
    if (!docPath) continue;
    enSidebarDocs.add(docPath);
    if (!docPath.startsWith('en/')) {
      errors.push(`VitePress en sidebar link "${link}" must target "/en/...".`);
    } else if (!docPages.has(docPath)) {
      errors.push(
        `VitePress en sidebar link "${link}" points to missing file "apps/docs/${docPath}".`,
      );
    }
  }

  for (const [relDocPath] of [...docPages.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    const isEn = relDocPath.startsWith('en/');
    const canonical = isEn ? relDocPath.slice('en/'.length) : relDocPath;
    if (canonical === 'index.md') continue;
    const registered = isEn
      ? enSidebarDocs.has(relDocPath)
      : rootSidebarDocs.has(relDocPath);
    if (!registered) {
      errors.push(
        `Orphan documentation page "apps/docs/${relDocPath}" is not registered in VitePress ${isEn ? 'en' : 'root'} sidebar.`,
      );
    }
  }

  return errors;
}

function walkMarkdownFiles(rootDir, relSubDir, { recursive = true } = {}) {
  const results = [];
  const startAbs = relSubDir ? path.join(rootDir, relSubDir) : rootDir;
  if (!existsSync(startAbs)) return results;

  function visit(absDir, relBase) {
    // A directory read failure must block validation of the workspace.
    for (const entry of readdirSync(absDir, { withFileTypes: true })) {
      if (SKIP_WALK_DIRS.has(entry.name)) continue;
      const rel = relBase ? path.posix.join(relBase, entry.name) : entry.name;
      if (entry.isDirectory()) {
        // Forge copies the CLI README into its generated application bundle.
        // The git pass still checks tracked files under this path.
        if (rel === 'apps/desktop/out') continue;
        if (recursive) visit(path.join(absDir, entry.name), rel);
      } else if (entry.isFile() && entry.name.endsWith('.md')) {
        results.push(rel);
      }
    }
  }

  visit(startAbs, relSubDir ? toPosix(relSubDir) : '');
  return results;
}

function collectRepoMarkdownPaths(rootDir) {
  const paths = new Set();

  // Catch any tracked markdown file anywhere in git (if this is a git repo).
  if (existsSync(path.join(rootDir, '.git'))) {
    try {
      const out = execFileSync(
        'git',
        ['ls-files', '-z', '--', '*.md', ':(top,exclude)examples'],
        { cwd: rootDir, encoding: 'utf8' },
      );
      for (const file of out.split('\0')) {
        if (file) paths.add(toPosix(file));
      }
    } catch {
      // Non-git or uninitialized repo fixture; disk walk below covers everything.
    }
  }

  // Also walk workspace directories + root *.md on disk to catch unstaged stray docs.
  for (const rel of walkMarkdownFiles(rootDir, '', { recursive: false })) {
    paths.add(rel);
  }
  for (const dir of [
    'apps',
    'libs',
    'docs',
    'openwiki',
    'templates',
    '.github',
  ]) {
    for (const rel of walkMarkdownFiles(rootDir, dir)) paths.add(rel);
  }

  return [...paths].sort();
}

const motionTokens = {
  'state-change': ['state', 'state'],
  'disclosure-expand': ['disclosure', 'enter'],
  'panel-toggle': ['panel', 'enter'],
  'surface-enter': ['enter', 'enter'],
  'surface-exit': ['exit', 'exit'],
  'flow-pulse': ['flow', 'flow'],
};

export function checkMotionTokens(design, css, pencilVariables) {
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(
    design,
  )?.[1];
  const yaml = frontmatter && parseDocument(frontmatter);
  if (!yaml || yaml.errors.length)
    return ['DESIGN.md: invalid YAML frontmatter.'];
  const theme = /@theme static\s*\{/.exec(css);
  // Use the first declaration (the theme), not a reduced-motion override.
  const valueOf = (name) =>
    theme &&
    new RegExp(`--${name}\\s*:\\s*([^;]+);`)
      .exec(css.slice(theme.index))?.[1]
      .trim();
  const normalize = (value) =>
    typeof value === 'string' ? value.replace(/\s+/g, '') : value;
  const errors = [];
  for (const [token, [duration, ease]] of Object.entries(motionTokens)) {
    const value = yaml.getIn(['motion', token]);
    const ms = value?.get?.('duration');
    const curve = value?.get?.('timingFunction');
    if (
      !/^\d+ms$/.test(ms ?? '') ||
      value?.get?.('delay') !== '0ms' ||
      typeof curve !== 'string'
    ) {
      errors.push(
        `DESIGN.md: motion.${token} needs duration, 0ms delay and timingFunction.`,
      );
      continue;
    }
    for (const [name, expected] of [
      [`duration-${duration}`, ms],
      [`ease-${ease}`, curve],
    ]) {
      if (normalize(valueOf(name)) !== normalize(expected))
        errors.push(
          `styles.css: --${name} must match DESIGN.md motion.${token} (${expected}).`,
        );
      const pen =
        pencilVariables?.[
          `motion-${name}${name.startsWith('duration-') ? '-ms' : ''}`
        ];
      if (
        name.startsWith('duration-')
          ? pen?.type !== 'number' ||
            pen.value !== Number.parseInt(expected, 10)
          : pen?.type !== 'string' ||
            normalize(pen.value) !== normalize(expected)
      )
        errors.push(
          `Pencil: motion-${name} got ${pen?.type} ${pen?.value}, expected DESIGN.md motion.${token} (${expected}).`,
        );
    }
  }
  return [...new Set(errors)];
}

/** Run the full offline documentation anti-drift check on `rootDir`. */
export async function runDocsDriftCheck(rootDir, { nxGraphFile } = {}) {
  const configAbs = path.join(rootDir, VITEPRESS_CONFIG_PATH);
  if (!existsSync(configAbs)) {
    return [`Missing VitePress config at ${VITEPRESS_CONFIG_PATH}.`];
  }

  const nxGraph = await loadNxGraph(rootDir, nxGraphFile);
  const repoMarkdownPaths = collectRepoMarkdownPaths(rootDir);

  const docPages = new Map();
  for (const relDocPath of walkMarkdownFiles(rootDir, DOCS_DIR).sort()) {
    const subPath = relDocPath.slice(toPosix(DOCS_DIR).length + 1);
    docPages.set(subPath, readFileSync(path.join(rootDir, relDocPath), 'utf8'));
  }

  const readmeFiles = new Map();
  for (const relPath of repoMarkdownPaths) {
    if (
      /^libs\/[^/]+\/README\.md$/.test(relPath) ||
      /^libs\/desktop\/[^/]+\/README\.md$/.test(relPath)
    ) {
      const abs = path.join(rootDir, relPath);
      if (existsSync(abs)) {
        readmeFiles.set(relPath, readFileSync(abs, 'utf8'));
      }
    }
  }

  const sidebarLinks = extractVitePressSidebarLinks(
    readFileSync(configAbs, 'utf8'),
  );

  const matchCoverFiles = (pattern) => {
    const matched = globSync(pattern, {
      cwd: rootDir,
      exclude: ['examples', 'examples/**'],
    });
    return matched.filter((rel) => {
      const abs = path.join(rootDir, rel);
      return existsSync(abs) && statSync(abs).isFile();
    });
  };

  const errors = evaluateDocsDrift({
    nxGraph,
    repoMarkdownPaths,
    docPages,
    readmeFiles,
    sidebarLinks,
    matchCoverFiles,
  });
  const lockFile = path.join(rootDir, 'examples.lock.json');
  if (existsSync(lockFile) || docPages.has('concepts/business-patterns.md')) {
    try {
      checkPatternIndex(docPages, JSON.parse(readFileSync(lockFile, 'utf8')));
    } catch (error) {
      errors.push(`Business pattern index: ${error.message}`);
    }
  }
  if (repoMarkdownPaths.includes('DESIGN.md')) {
    const read = (file) => readFileSync(path.join(rootDir, file), 'utf8');
    try {
      const design = read('DESIGN.md');
      const css = read('apps/desktop/src/renderer/styles.css');
      const canvas = JSON.parse(read('docs/workbench.pen'));
      const library = JSON.parse(read('docs/ui.lib.pen'));
      const pencil = checkPencil(canvas, library);
      for (const warning of pencil.warnings) console.warn(warning);
      errors.push(
        ...pencil.errors,
        ...checkWorkbench(canvas, library),
        ...checkMotionTokens(design, css, pencil.variables),
        ...checkDesignTokens(
          designContract(design),
          css + '\n' + read('libs/desktop/ui-kit/src/tokens/dev-mode.css'),
          pencil.variables,
        ),
      );
    } catch (error) {
      errors.push(`Design contract: ${error.message}`);
    }
  }
  return errors;
}

async function main() {
  const rootDir = path.resolve(
    path.dirname(new URL(import.meta.url).pathname),
    '../..',
  );
  const args = process.argv.slice(2);
  const graphIdx = args.indexOf('--nx-graph');
  const nxGraphFile = graphIdx >= 0 ? args[graphIdx + 1] : undefined;

  const errors = await runDocsDriftCheck(rootDir, { nxGraphFile });
  if (errors.length > 0) {
    process.stderr.write(
      `FAIL: Documentation drift detected (${errors.length} issue${errors.length === 1 ? '' : 's'}):\n`,
    );
    for (const err of errors) {
      process.stderr.write(`  - ${err}\n`);
    }
    process.exitCode = 1;
    return;
  }

  const docCount = walkMarkdownFiles(rootDir, DOCS_DIR).length;
  process.stdout.write(
    `PASS: Documentation verified (${docCount} pages, Frontmatter, Nx targets, covers, bilingual mirrors & sidebar aligned, 0 drift).\n`,
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  await main();
}
