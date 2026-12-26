---
title: 'Module 1: Schema Contracts & Workspace IO'
description: 'Architecture of the foundational layer:schema (evidence-schema) and layer:io (evidence-model-io) boundaries, symlink guards, and atomic persistence.'
docType: architecture
nxProjects:
  - evidence-schema
  - evidence-model-io
nxTargets:
  - evidence-schema:test
  - evidence-model-io:test
  - cli:build
covers:
  - libs/evidence-schema/src/index.ts
  - libs/evidence-model-io/src/index.ts
---

# Module 1: Schema Contracts & Workspace IO

This module forms the foundational `layer:schema` and `layer:io` boundary of Evidence, defining the canonical `DomainModelDocument` AST and deterministic disk persistence for `.evidence/` workspaces.

- **Source Packages**: [`libs/evidence-schema`](https://github.com/evidence-modeling/Evidence/tree/main/libs/evidence-schema), [`libs/evidence-model-io`](https://github.com/evidence-modeling/Evidence/tree/main/libs/evidence-model-io)
- **Runtime Boundary**: `evidence-schema` is `platform:universal` (zero Node or DOM dependencies); `evidence-model-io` is `platform:node`, isolating filesystem discovery, symlink checks, and atomic writes.

---

## 1. Input & Output Contract

| Boundary       | Details                                                                                                                                                                              |
| :------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Inputs**     | Workspace `.evidence/model/` (`model.json`, `entities/*.json`, `relationships/*.json`, `rules/*.json`, `stories/*.json`), `.evidence/config.json`, and external JSON Patch payloads. |
| **Outputs**    | Syntax- and semantics-validated `DomainModelDocument` (`ruleLanguage: "CEL"`), structured path-level FM diagnostics, and deterministic path-sorted `SHA-256` model digests.          |
| **Invariants** | `evidence-schema` cannot import any upper ring (`onlyDependOnLibsWithTags: []`); `evidence-model-io` blocks symlinks escaping the workspace root.                                    |

---

## 2. Layered Schema Design (`evidence-schema`)

[`libs/evidence-schema/src/index.ts`](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-schema/src/index.ts) separates vocabulary primitives, AST syntax, and semantic validation:

1. **L0 Primitives (`primitives/`)**
   - Identifiers & patterns: `DomainIdSchema`, `AttributeNameSchema`, `CEL_VARIABLE_PATTERN`.
   - Value types & HTTP schema map: `VALUE_TYPES` and `HTTP_VALUE_SCHEMAS`, ensuring consistent typing from model authoring through OpenAPI 3.1 emission.
   - Canonical serialization & patches: `prettyCanonicalJson`, `compactCanonicalJson`, and `JsonPatchSchema` (RFC 6902).
2. **L1 Model AST (`model/`)**
   - `DomainModelManifestSchema`: checks the model ID, name, `ruleLanguage: "CEL"`, and `entryContextRefs`.
   - Core collections: `EntityASTSchema` (`context`, `participant`, `role`, `evidence`), `RelationshipASTSchema` (`references`, `plays_role`), `RuleASTSchema`, and `DomainStoryASTSchema` (`primary`, `breach_branch`).
3. **L2 Queries & Two-Stage Validation (`queries/` & `validation/`)**
   - `DomainModelDocumentSyntaxSchema` rejects unknown keys (`.strict()`);
   - `strictValidateDomainModel` enforces cross-object invariants—validating reference targets, `timeRole` requirements (`timestamp`, `required`, `keyData`), mutual exclusion of `source` vs `derivedByRuleRef`, and `breach_branch` `forkedFrom` links.

---

## 3. Workspace Discovery & Atomic Persistence (`evidence-model-io`)

1. **Discovery & Boundary Checks**
   - `workspacePaths(root)` resolves `.evidence/`, `model/`, `delivery/`, and `config.json`.
   - CLI discovery walks upward to the nearest `.evidence` directory without crossing Git repository boundaries and rejects symlink escapes on reads and writes.
2. **Deterministic Loading & Digests**
   - The editor, file watcher and delivery pipeline use the same model sources, including `.evidence/model/model.json` and JSON files in managed source trees. Saves preserve `README.md`, hidden files and directories, `generated/` and `__pycache__/`. These files do not contribute to the model digest.
   - `modelDigestOf` hashes sorted `path -> sha256(bytes)` entries into an aggregate `SHA-256`, making digests invariant to directory relocation while detecting any byte-level external edit.
3. **Idempotent Atomic Writes**
   - `writeModelDirectory` skips unchanged files byte-for-byte, writes modified JSON files via temp-file + `rename`, prunes removed managed entities, and supports `expectedFiles` optimistic concurrency checks.

---

## 4. Minimal Verification

```sh
pnpm nx test evidence-schema
pnpm nx test evidence-model-io

pnpm nx build cli
pnpm evidence inspect --workspace ./my-workspace --json
```

> Related: [`evidence-schema` Library](/en/libraries/evidence-schema) · [DSL & JSON Schemas](/en/reference/dsl-schema) · [Workspace Layout & Git](/en/reference/workspace-layout)
