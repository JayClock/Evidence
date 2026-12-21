---
title: Stability Policy & Schema Versioning
description: Structural validation, deterministic exports, external protocols, and upgrade checks during rapid iteration.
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

## 1. Internal contracts

Evidence is iterating rapidly. Model sources, workspace configuration, check reports, and generated artifacts carry no internal version fields. Runtime inputs are checked against the current Zod structures. The published JSON Schemas are generated from the runtime definitions. Fulfillment rules use `CEL`.

After upgrading the toolchain, bring older workspace sources into line with the current schemas and run `evidence export` to regenerate the deliverables. Run `evidence export --verify` to compare committed artifacts byte for byte against the deterministic export of the current model and configuration.

The exported acceptance file has `kind: "AcceptancePlan"` and `schemaVersion: 1`. The implementation manifest has `kind: "ImplementationManifest"` and `schemaVersion: 2`. Update file readers during [workspace migration](./workspace-layout#migrate-an-existing-workspace).

The CLI and Desktop installers use their release versions. The OpenAPI and Bruno version fields follow their respective protocols. Evidence uses `info.version: "0.0.0"` in exported OpenAPI documents. Run `evidence diff` to compare API contracts for compatibility.

## 2. Stability Tiers

### 2.1 Stable Contracts

These contracts face downstream code generation, third-party OpenAPI tooling, and CI gates:

- **8 Published JSON Schemas**: shipped under `libs/evidence-schema/schemas/*.schema.json` and kept field-for-field aligned with `DomainModelDocumentSchema`.
- **Extension-Free OpenAPI 3.1**: `.evidence/delivery/release/openapi.json` emits pure OpenAPI 3.1 (`info.version` is `0.0.0`) with zero `x-evidence-*` vendor extensions, paired with standard HAL hypermedia.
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
- Review removed operations with `evidence diff --review-removals` and choose a sunset date or confirm their removal before deployment.

## Related Reading

- [`evidence-schema` Library](/en/libraries/evidence-schema) — AST types and static validation APIs.
- [DSL & JSON Schemas](/en/reference/dsl-schema) — all 8 formal JSON Schema specifications.
- [CI Contract & Acceptance Gates](/en/how-to/ci-gates) — pinning framework versions and running `oasdiff` plus Regression/DoD gates in CI.
