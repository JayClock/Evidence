---
title: Stability Policy & Schema Versioning
description: Compatibility guarantees and evolution tiers for FM v13 (schemaVersion 13.0), API projections (15.0), extension-free OpenAPI 3.1, and CLI exit codes.
docType: reference
nxProjects:
  - evidence-schema
nxTargets:
  - evidence-schema:test
covers:
  - libs/evidence-schema/src/model/document.ts
  - libs/evidence-api/schemas/api-projection.schema.json
---

# Stability Policy & Schema Versioning

Evidence assigns explicit stability guarantees across model sources, projected deliverables, and interactive surfaces so downstream repositories, SDK integrators, and CI pipelines know which contracts can be pinned safely and which surfaces evolve actively.

## 1. Version Identifiers & Evolution Policy

Each layer pins its own explicit format version:

| Layer                      | Constant / Field                             | Current Version         | Source Location                                                                                                                                               |
| :------------------------- | :------------------------------------------- | :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **FM Source AST**          | `FM_SCHEMA_VERSION` / `ruleLanguage`         | `"13.0"` / `"CEL"`      | [`libs/evidence-schema/src/model/document.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/src/model/document.ts)                     |
| **Business Model Version** | `manifest.version` (`MODEL_VERSION_PATTERN`) | SemVer (e.g. `"1.0.0"`) | [`libs/evidence-schema/src/primitives/identifiers.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-schema/src/primitives/identifiers.ts)     |
| **Static Check Report**    | `FM_CHECK_VERSION`                           | `6`                     | [`libs/evidence-model-core/src/validation/fmCheck.ts`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-model-core/src/validation/fmCheck.ts)     |
| **API Projection**         | `schemaVersion`                              | `"15.0"`                | [`libs/evidence-api/schemas/api-projection.schema.json`](https://github.com/JayClock/Evidence/blob/main/libs/evidence-api/schemas/api-projection.schema.json) |
| Acceptance suite           | `version`                                    | 17                      | `evidence export --tests`                                                                                                                                     |
| Workspace config           | `version`                                    | 2                       | `.evidence/config.json`                                                                                                                                       |

### Backward-Compatible Additions vs. Breaking Upgrades

- **Additive changes (stay within `schemaVersion: "13.0"`)**: introducing optional entity/attribute fields, adding new `ValidationCode` checks or non-blocking `ModelAdvisoryCode` hints, and adding new typed operators or read-only queries—existing valid `.evidence/model/` trees remain valid without migration.
- **Breaking changes (bump the explicit version constant)**: removing or renaming required fields, tightening existing enum/endpoint semantics, changing the `FmCheckReport` shape (bumps `FM_CHECK_VERSION`), or altering projected snapshot structure (bumps projection `schemaVersion`).
- **Locked rule language**: model rules always use native `CEL` (`FM_RULE_LANGUAGE = "CEL"`), preventing cross-runtime expression drift.

To migrate from FM v11, replace each `anchorRef` with a primary `references` edge whose target cardinality is `1..1`, and keep signing references only to terminal RFPs or Proposals. Add or review `entryPlacement` if the entry must stay top-level. Update `schemaVersion` to `12.0`, review request schemas for inherited signing fields, then regenerate the story and acceptance artifacts.

To migrate from FM v12, split stories by context. Use `prerequisites` for earlier facts and `role.evidence` slots with `journeys/` bindings for mid-story delegation. Update the version to `13.0` and regenerate exports.

## 2. Stability Tiers

### 2.1 Stable Contracts

These contracts face downstream code generation, third-party OpenAPI tooling, and CI gates:

- **7 Published JSON Schemas**: shipped under `libs/evidence-schema/schemas/*.schema.json` and kept field-for-field aligned with `DomainModelDocumentSchema`.
- **Extension-Free OpenAPI 3.1**: `.evidence/delivery/release/openapi.json` emits pure OpenAPI 3.1 (`info.version` carries `manifest.version`) with zero `x-evidence-*` vendor extensions, paired with standard HAL hypermedia.
- **CLI Exit Codes** ([`apps/cli/src/router.ts`](https://github.com/JayClock/Evidence/blob/main/apps/cli/src/router.ts)):
  - `0`: command succeeded (including `--help`, `--version`, and `evidence test --gate dod --allow-pending` when no execution errors or strict schema drift occurred).
  - `1`: invalid arguments/inputs, static check errors, byte mismatch on `evidence export --verify`, breaking API changes reported by `evidence diff`, or failed black-box HTTP acceptance.
- **Deterministic Outputs & Digests**: `prettyCanonicalJson` / `compactCanonicalJson` and path-sorted `SHA-256` model digests ensure byte-identical exports across machines.

### 2.2 Evolving Surfaces

These surfaces iterate rapidly as modeling workflows and agent ergonomics mature:

- **Desktop Workbench UI & Controls**: React Flow canvas interactions, inspector layout, and workbench shortcuts evolve with UX feedback.
- **AI System Prompts & Eval Suites**: `libs/evidence-agent` system instructions, ablation variants, and Promptfoo cases in `libs/evidence-evals` are tuned continuously against model releases.
- **MCP Tool Descriptions & Operators**: while the single transaction channel stays constant, new operators and parameter descriptions may expand—external MCP clients (Cursor / Claude Desktop) should always run `tools/list` on connect.
- **Desktop Pre-Release Cadence**: `apps/desktop` releases track active milestones (see [CHANGELOG](https://github.com/JayClock/Evidence/blob/main/CHANGELOG.md) and [ROADMAP](https://github.com/JayClock/Evidence/blob/main/ROADMAP.md)).

## 3. Upgrade Verification Checklist

Whenever you upgrade the Evidence toolchain or revise a business model, verify compatibility in order:

```sh
# 1. Build the latest CLI and run scoped static checks
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34

# 2. Verify OpenAPI 3.1 and HTTP acceptance artifacts byte-for-byte
pnpm evidence export --workspace examples/commodity-rfp --verify

# 3. Run native oasdiff compatibility checks against a baseline workspace (requires pnpm api:setup)
pnpm api:setup
pnpm evidence diff ./baseline-workspace ./target-workspace --format markdown

# 4. Re-verify bottom-layer schema tests and all graded examples in the framework repo
pnpm nx test evidence-schema
pnpm examples:verify
```

- **If `evidence export --verify` fails**: the upgraded projector or model edit changed generated deliverables—run `pnpm evidence export --workspace <dir>` to refresh `.evidence/delivery/release/`, `.evidence/acceptance/`, and managed workflows, then review the Git diff.
- **If `evidence diff` reports breaking changes**: existing API consumers may break—resolve compatibility in your model or `selection.json` before deploying.

## Related Reading

- [`evidence-schema` Library](/en/libraries/evidence-schema) — `FM_SCHEMA_VERSION`, AST types, and static validation APIs.
- [DSL & JSON Schemas (FM v13)](/en/reference/dsl-schema) — all 8 formal JSON Schema specifications.
- [CI Contract & Acceptance Gates](/en/how-to/ci-gates) — pinning framework versions and running `oasdiff` plus Regression/DoD gates in CI.
