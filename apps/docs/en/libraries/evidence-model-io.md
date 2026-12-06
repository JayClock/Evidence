---
title: evidence-model-io Library
description: Workspace discovery and initialization, atomic model source tree I/O, optimistic concurrency digests, path traversal guards, and managed workflow sync.
docType: library
nxProjects:
  - evidence-model-io
nxTargets:
  - evidence-model-io:build
  - evidence-model-io:test
  - evidence-model-io:typecheck
  - evidence-model-io:lint
covers:
  - libs/evidence-model-io/src/index.ts
---

# `evidence-model-io` Library

`@evidence-poc/evidence-model-io` is the Node.js workspace and disk adapter layer of Evidence Framework (`layer:io`, `platform:node`, `scope:model`). It provides **workspace discovery, atomic `.evidence/model/` reads and writes, deterministic content digests, shared config validation, and managed GitHub workflow synchronization** for the CLI, Electron main process, and sensors.

- **Runtime Boundary**: Depends on `node:fs`, `node:crypto`, and `node:path`—import only from Node process entrypoints (desktop main process, CLI, sensors, or Node scripts). Pure in-memory parsing and serialization live in `evidence-model-core`.
- **Source**: [`libs/evidence-model-io`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-model-io) · all public APIs are exported from `@evidence-poc/evidence-model-io`.

### Explicit Non-Goals

To keep layer dependencies strictly unidirectional, this package **deliberately excludes**:

- **Browser or Electron renderer execution**: Never import this package in browser bundles or renderer components (use `evidence-model-core` for in-memory operations).
- **Domain graph construction, mutation operators, and static gates**: Owned by `evidence-model-core`.
- **OpenAPI 3.1 projection and HTTP acceptance execution**: Delivery projection and sync belong to `evidence-api`; HTTP acceptance and `oasdiff` belong to `evidence-acceptance`.

## 1. Minimal Runnable Loop

The self-contained Node example below discovers a workspace, loads its model source tree with a deterministic digest, and writes an update atomically using optimistic concurrency (`expectedFiles`):

```ts
import { ModelSourceChangedError, findWorkspace, modelDigestOf, readModelDirectory, writeModelDirectory } from '@evidence-poc/evidence-model-io';

async function updateModelName(startDir: string, nextName: string) {
  // 1) Walk up to the nearest workspace (stops at .git, never crosses repo boundaries)
  const paths = findWorkspace(startDir);

  // 2) Read the managed model tree and compute a deterministic SHA-256 digest
  const { document, issues, files } = await readModelDirectory(paths.model);
  if (issues.length > 0) {
    throw new Error(`Model read reported ${issues.length} issue(s): ${issues[0]?.message}`);
  }
  const digestBefore = modelDigestOf(files);
  console.log(`Loaded ${document.manifest.id} (${digestBefore})`);

  // 3) Persist atomically with optimistic concurrency check via expectedFiles
  const updated = {
    ...document,
    manifest: { ...document.manifest, name: nextName },
  };

  try {
    const result = await writeModelDirectory(paths.model, updated, {
      sortKeys: true,
      expectedFiles: files,
    });
    console.log('Written:', result.written, 'Unchanged:', result.unchanged);
  } catch (err) {
    if (err instanceof ModelSourceChangedError) {
      console.error('Model files on disk were modified externally; reload before retrying.');
    }
    throw err;
  }
}

void updateModelName(process.cwd(), 'Commodity Order v2');
```

> **Idempotent Write Invariant**: `writeModelDirectory` compares serialized bytes against existing files on disk—byte-identical files are left untouched (avoiding Git noise), changed files are atomically swapped via same-directory temp files + `rename`, and stale JSON files from removed or renamed objects are cleaned up automatically.

## 2. Common Pitfalls (Do / Don't)

Path safety, concurrent edit detection, and managed artifact ownership are enforced at runtime. These five Do/Don't pairs cover the primary boundaries:

| Topic                        | Do                                                                                                             | Don't                                                                                  | Guard / Error                                           |
| :--------------------------- | :------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------- | :------------------------------------------------------ |
| **Safe path resolution**     | Derive targets via `workspacePaths(root)` and guard reads/writes with `checkWorkspacePath` against symlinks    | Construct paths with raw `path.join` and write directly with `fs.writeFile`            | `WORKSPACE_UNSAFE_PATH`, `MODEL_UNSAFE_PATH`            |
| **Optimistic concurrency**   | Pass the `files` snapshot from `readModelDirectory` into `writeModelDirectory(..., { expectedFiles: files })`  | Blindly overwrite model files without `expectedFiles`, clobbering `git checkout` edits | `ModelSourceChangedError`                               |
| **Renderer isolation**       | Import `@evidence-poc/evidence-model-core` in Electron renderers or browsers to work with `ModelSourceFile[]`  | Import `@evidence-poc/evidence-model-io` in renderer or browser code                   | ESLint boundary rules & bundle failure                  |
| **Workspace initialization** | Initialize new workspaces with `initializeWorkspace` and respect `.git` stopping boundaries in `findWorkspace` | Hand-create partial `.evidence/` folders or fall back to a parent repo's workspace     | `WORKSPACE_ALREADY_EXISTS`, `WORKSPACE_NOT_INITIALIZED` |
| **Managed CI workflows**     | Use `checkManagedFiles` / `writeManagedFiles` so `workflowMarker` ownership is verified before overwriting     | Clobber hand-authored `.github/workflows/*.yml` or strip the generated header marker   | `WORKFLOW_NOT_MANAGED`                                  |

## 3. Core API Quick Reference

All symbols below are exported from the root entrypoint `@evidence-poc/evidence-model-io`:

### 3.1 Workspace Discovery, Initialization & Path Guards

- **Discovery & Initialization**: `workspacePaths` (computes canonical paths for `.evidence/`, `model/`, `delivery/`, `release/`, `acceptance/`, `config.json`, `deployment.overlay.json`, and `.github/workflows`), `openWorkspace` (validates directory, symlink safety, and `config.json`), `findWorkspace` (walks upward until `.evidence` or `.git`), `initializeWorkspace` (exclusively initializes `.evidence/`, `.gitignore`, `config.json`, and `model/`).
- **Safe File Operations**: `checkWorkspacePath` (asserts paths reside under `.evidence/` or managed `evidence-*.yml` without symlinks), `writeWorkspaceFile` (no-op on identical bytes; atomic temp-file rename otherwise), `contextContractPath` (safely resolves `contexts/<contextId>/openapi.json`).

### 3.2 Model Tree I/O & Digests

- **Model Persistence**: `readModelDirectory` (reads `model.json` and the four managed source trees, returning `{ document, issues, files }`), `writeModelDirectory` (returns `{ written, unchanged, removed }`, supports `sortKeys` and `expectedFiles`), `ModelSourceChangedError`.
- **Root Digest & Diagnostics**: `readModelRoot`, `readModelRootBytes`, `modelDigestOf` (ignores `generated/`, `__pycache__`, and dot directories; computes a path-sorted `sha256:...` digest independent of checkout directory location).

### 3.3 Workspace Config & Route Selection

- **Shared Settings (`.evidence/config.json`)**: `DEFAULT_WORKSPACE_CONFIG`, `WORKSPACE_ACCEPTANCE_LIMITS` (`timeoutMs`: `500..120000`, `concurrency`: `1..32`), `parseWorkspaceConfig`, `readWorkspaceConfig`, `resolveWorkspaceConfig`, `writeWorkspaceConfig`, and types `WorkspaceConfig`, `ResolvedWorkspaceConfig`, `WorkspaceDeliveryConfig`, `WorkspaceAcceptanceConfig`.
- **Route Selection (`.evidence/delivery/selection.json`)**: `parseDeliverySelection`, `readDeliverySelection`, `selectionForModelDirectory`, `ApiSelectionDocument` (`schemaVersion: '1.0'`).

### 3.4 Managed GitHub Workflows

- **Workflow Sync**: `workflowMarker` (`# Generated by Evidence Framework. Do not edit manually.`), `checkManagedFiles` (returns `{ missing, stale }`; checks marker ownership when `{ forWrite: true }`), `writeManagedFiles` (writes or updates only `evidence-*.yml` files carrying the marker).

## 4. Common Errors & Troubleshooting

This package fails closed on path traversal, invalid workspace configs, and concurrent external edits:

| Error Class / Code Prefix                              | Typical Cause                                                                                               | How to Fix                                                                         |
| :----------------------------------------------------- | :---------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------- |
| `ModelSourceChangedError`                              | Disk contents diverged from `expectedFiles` during `writeModelDirectory`                                    | Reload via `readModelDirectory` to get the latest `files` snapshot before retrying |
| `WORKSPACE_UNSAFE_PATH` / `MODEL_UNSAFE_PATH`          | Target path escapes `.evidence/` or managed workflows, or traverses a symlink / non-regular entry           | Derive targets with `workspacePaths` and remove symlinks inside managed trees      |
| `WORKSPACE_NOT_FOUND` / `WORKSPACE_NOT_INITIALIZED`    | No `.evidence/` found before reaching `.git`, or `.evidence/` exists without `model/model.json`             | Run `initializeWorkspace` or `evidence init` at the project root                   |
| `WORKSPACE_ALREADY_EXISTS` / `WORKSPACE_NOT_DIRECTORY` | Calling `initializeWorkspace` when `.evidence/` already exists, or passing a non-directory path             | Use `openWorkspace` for existing workspaces or pass a valid directory path         |
| `WORKSPACE_CONFIG_INVALID`                             | `.evidence/config.json` has unknown keys, `version !== 1`, out-of-range limits, or malformed JSON           | Validate with `parseWorkspaceConfig` within `WORKSPACE_ACCEPTANCE_LIMITS`          |
| `WORKFLOW_NOT_MANAGED`                                 | `writeManagedFiles` encountered a workflow missing `workflowMarker`, or a filename outside `evidence-*.yml` | Preserve the leading marker line or keep custom workflows under another filename   |
| `API_SELECTION_INVALID`                                | `delivery/selection.json` has an unsupported `schemaVersion` or malformed `selectedOptionalRouteIds`        | Validate via `parseDeliverySelection` to normalize and deduplicate route IDs       |

## 5. Development & Verification Commands

```sh
pnpm nx build evidence-model-io
pnpm nx test evidence-model-io
pnpm nx typecheck evidence-model-io
pnpm nx lint evidence-model-io
```

## Related Reading

- [Module 1: Schema Contracts & Workspace IO](/en/architecture/schema-and-io) — how `evidence-schema` and `evidence-model-io` divide contract and disk responsibilities.
- [Workspace Layout & Git](/en/reference/workspace-layout) — full `.evidence/` directory layout, `.gitignore` rules, and shared config schema.
- [`evidence-schema` Library](/en/libraries/evidence-schema) — AST types and two-stage static validation consumed after reading model files.
