---
title: Current delivery contracts and breaking changes
description: Identify the active CLI, MCP and delivery contracts and diagnose source mismatches, export drift and invalid inputs.
docType: reference
nxProjects:
  - evidence-schema
nxTargets:
  - evidence-schema:test
covers:
  - libs/evidence-schema/src/model/document.ts
  - libs/evidence-api/schemas/api-projection.schema.json
---

# Current delivery contracts and breaking changes

Record the running tool version, then check the workspace source, the shape of each deliverable and the execution report. The file locations below are relative to `.evidence/`. Use `INDEX.md` and the manifest to discover files. Framework sources, private `dist` files, demonstration services, retired entry points and fixed disk layouts carry no compatibility guarantee.

## Public interfaces

| Interface            | How to identify it                                                                                                                                                                                                                           | When to stop                                                                                                                                                 |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CLI                  | `evidence --version` prints `evidence/<SemVer>`. Use `evidence --help` for commands. Generated CI reads the exact version from `.evidence-cli-version` at the application repository root.                                                   | Stop if installation fails, the installed version differs or the required platform package is missing. Check diagnostics and exit status on command failure. |
| MCP                  | Run `evidence mcp --stdio --workspace .` at the workspace root. Read the negotiated `protocolVersion` and `serverInfo` from `initialize`, then inspect names and `inputSchema` in `tools/list`.                                              | Stop on a missing workspace, invalid bridge credentials or failed protocol negotiation. Treat `isError: true` as a tool failure.                             |
| Model                | In `model/model.json`, `type` is `fm_model`, `id` identifies the model and `ruleLanguage` is `CEL`. The current model schema has no separate format version.                                                                                 | Resolve structure, reference and rule errors reported by `evidence check`. Read the source again if it changes before a write.                               |
| OpenAPI              | `delivery/release/openapi.json` is self-contained. `openapi` is `3.1.0` and `info.version` is `0.0.0`.                                                                                                                                       | Stop on a missing document, a reference that cannot resolve within the document or a byte digest mismatch against the manifest.                              |
| Implementation tasks | `delivery/implementation/manifest.json` and `plan.json` have kinds `ImplementationManifest` and `ImplementationPlan`. Look up `data.tasks[].taskId`, then resolve `operationRefs` and `obligationRefs`. There is no separate format version. | Reject a mismatched kind, source or plan digest, or an unresolved task reference.                                                                            |
| Acceptance plan      | `acceptance/evidence-acceptance.json` has kind `AcceptancePlan`. Read `data.flows`, `data.execution` and `data.obligations`. There is no separate format version.                                                                            | `ACCEPTANCE_INPUT_INVALID` identifies invalid input. `ACCEPTANCE_INPUT_STALE` indicates stale input. Both block execution before HTTP requests.              |

## Versions, snapshots and digests

- CLI SemVer identifies the installed package. Record the MCP protocol and advertised server versions separately. Neither OpenAPI version field identifies the CLI.
- For each example, record its repository and commit SHA and the version and origin of the CLI that verified it. Include the build ID for a candidate package.
- `evidence inspect --digest --json` returns `sourceDigest` for source paths and bytes. Implementation and acceptance documents use `kind`, `source` and `data`. `source.modelDigest` identifies the normalized model and `source.policyDigest` identifies the delivery policy. Use the manifest’s `byteDigest` to check individual files.

## Breaking changes

1. Preserve user models, configuration, handwritten files and historical reports. Update current consumers, CI templates and tests together. Run `evidence check` at the workspace root. Protect local edits and resolve ownership conflicts using the [workspace migration steps](./workspace-layout#migrate-an-existing-workspace).
2. Run a full `evidence export` with the current CLI, followed by `evidence export --verify` for a read-only byte comparison. Fail explicitly on a version mismatch or stale input. Do not convert legacy products automatically, install an older tool or fall back to framework sources.
3. Run [acceptance](../how-to/ci-gates) independently against an authorized, isolated service. Check the executed flows, steps, skips and verdict. Use `evidence impact` and `evidence diff` to assess changes to business models and interfaces.

For example, after changing just the model name, `evidence export --verify` exits with 1 and reports `MODIFIED: .evidence/delivery/release/openapi.json` without changing the published file. Export again before repeating the check.

`evidence test` and `evidence verify acceptance` check existing acceptance plans in both the candidate and the baseline. Legacy inline manifests or undeclared top-level fields trigger `ACCEPTANCE_INPUT_INVALID`. The diagnostic identifies the workspace as `candidate` or `baseline`. Regenerate its plan from the matching model revision, never by copying the candidate plan into the baseline. A model-only baseline that has never published a plan can still be used for comparison.
