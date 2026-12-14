---
type: reference
title: Model workspace and source files
description: The managed FM source tree, workspace discovery and configuration, deterministic digests and concurrent-write protection.
tags: [model, workspace, source-files, persistence, digest]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:57:49.838Z
sources:
  - id: openwiki-source-52a825b501b0001cef1b2ecc
    resource: repo://apps/cli/src/commands/check.ts
  - id: openwiki-source-64a2b18876b184e07c424672
    resource: repo://apps/cli/src/commands/model.ts
  - id: openwiki-source-69d58f985d20203ea0c2f899
    resource: repo://apps/cli/src/router.ts
  - id: openwiki-source-77a8089435db7392f02644cd
    resource: repo://libs/desktop/services/src/livePersistence.ts
  - id: openwiki-source-2306dab465324d948cf1f035
    resource: repo://libs/desktop/services/src/projectEditorService.ts
  - id: openwiki-source-4630db4b2c1cbfd951073fb7
    resource: repo://libs/desktop/services/src/projectStoreService.ts
  - id: openwiki-source-38e18c58a2be3089edddbc1a
    resource: repo://libs/evidence-model-core/src/adapters/modelSourceFiles.ts
  - id: openwiki-source-36b616eafb8331e3eddb8d31
    resource: repo://libs/evidence-model-core/src/purity.spec.ts
  - id: openwiki-source-9008514a60858ff717f539ab
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.ts
  - id: openwiki-source-54f28741c6e97dfb9adcc096
    resource: repo://libs/evidence-model-core/tests/support/modelRoot.ts
  - id: openwiki-source-bcadd1e63a7d140ce717e9ea
    resource: repo://libs/evidence-model-io/package.json
  - id: openwiki-source-2c4cbeffd18cdc1b75d15ef4
    resource: repo://libs/evidence-model-io/src/adapters/diskAdapter.ts
  - id: openwiki-source-4fa503355d9f3a8084bea718
    resource: repo://libs/evidence-model-io/src/adapters/modelRoot.ts
  - id: openwiki-source-1bacf0f7c384fec7edb0effe
    resource: repo://libs/evidence-model-io/src/watchModelSource.ts
  - id: openwiki-source-dedfc22fcf8046b31159c04e
    resource: repo://libs/evidence-model-io/src/workspace.spec.ts
  - id: openwiki-source-e399a918ad3d695b7f506627
    resource: repo://libs/evidence-model-io/src/workspace.ts
  - id: openwiki-source-1abe5bdff2f8d82bcf1b43e7
    resource: repo://libs/evidence-model-io/src/workspaceConfig.ts
  - id: openwiki-source-03a1f5c371ebcec6375d3004
    resource: repo://libs/evidence-schema/src/contracts/workspacePolicy.ts
  - id: openwiki-source-ebae7169c4c86b4368b9d4c7
    resource: repo://libs/evidence-schema/src/model/document.ts
  - id: openwiki-source-e12423d7a58654d9825f39d4
    resource: repo://libs/evidence-sensors/src/native/modelSources.ts
generated: { by: "pi", at: "2026-12-14T00:57:49.838Z" }
---

# Model workspace and source files

The handwritten source of truth is `.evidence/model/`: `model.json` plus managed JSON trees for `entities`, `relationships`, `rules`, `stories`, `journeys`, `domain-stories`, `assumptions` and `disputes`. Workspace paths also identify `config.json`, delivery selection, release, acceptance, derived files, reports, story projections and managed workflows. These generated outputs do not become model inputs. `@evidence/model-core` implements browser-safe parsing and serialization; `@evidence/model-io` owns Node path and disk access. Its workspace helpers reject symlinks in managed paths rather than following them. Model-core's purity tests reject Node built-ins and its tests use a fixture reader, not the production Node reader.

## Discovery and parsing

Workspace discovery picks the nearest `.evidence` root without crossing a Git boundary. An invalid nearest root is reported rather than silently falling back; initialization never overwrites an existing `.evidence` entry. Workspace config uses strict delivery and acceptance schemas (for example timeout 500–120000 ms and concurrency 1–32). Invalid settings report `WORKSPACE_CONFIG_INVALID` with the field path. `delivery/selection.json` selects optional delivery routes, not model facts.

Entity paths derive from category, kind and business key; relationship, rule, story, journey and review paths derive from their IDs. Pretty JSON includes a trailing newline. Stable ordering and deterministic suffixes disambiguate conflicting file paths. The parser reports invalid JSON, unknown record kinds, duplicate IDs, and missing manifest or empty sources. The strict manifest uses `type: "fm_model"`, identity, CEL and entry contexts; do not add `schemaVersion`. Optional strict validation adds cross-reference checks. `evidence inspect` summarizes the model; `evidence check` reports the static result, while `evidence compile` and `evidence lineage` write derived outputs only after validation.

## Stable reads and writes

The reader includes the root README, manifest and eight managed JSON trees and ignores generated or hidden directories. A digest hashes each file's bytes and then the sorted path-to-digest map, yielding a location-independent `sha256:` value that changes when files are renamed or content changes. Verification can re-read the digest: FM reports drift as `inputChanged` and not consistent; API indexing refuses a torn read.

Disk commits compare the expected source digest and actual managed file bytes, skip unchanged files, atomically replace individual changed files and remove only owned obsolete sources. The desktop watcher detects changes even if the whole root is replaced, filters managed files and compares the fingerprint against the persistence lane's last write. Missing/unreadable sources do not fabricate a valid digest. External modifications invalidate the saved view and require an explicit reload rather than overwriting pending edits.

See [FM schema](../language/fm-dsl.md), [desktop host](../desktop/app-shell.md) and [CLI governance](../workflows/cli-governance.md).
