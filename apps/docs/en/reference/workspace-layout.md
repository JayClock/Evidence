---
title: Workspace Layout & Git Management
description: Directory structure of .evidence/, shared config.json settings, Git commit vs. ignore boundaries, and external edit conflict detection.
docType: reference
nxProjects:
  - evidence-model-io
  - cli
nxTargets:
  - evidence-model-io:test
covers:
  - libs/evidence-model-io/src/workspace.ts
  - libs/evidence-model-io/src/workspaceConfig.ts
---

# Workspace Layout & Git Management

Every Evidence business project keeps its model and projected artifacts under `.evidence/` at the project root. Initialize an existing folder with `pnpm evidence init --workspace <dir> --name <name>` (fails safely if `.evidence/` already exists).

## Directory Anatomy

```text
my-business-project/
├── AGENTS.md                           # Managed Evidence block; CLAUDE.md only if already present
├── .evidence/
│   ├── INDEX.md                        # Generated workspace navigation
│   ├── markdown.json                   # Markdown rebuild scope and input digests
│   ├── config.json                     # Workspace configuration
│   ├── model/                          # Authoritative model sources (commit to Git)
│   │   ├── model.json                  # Manifest, entryContextRefs, and source clauses
│   │   ├── entities/*.json             # Contexts, participants, roles, and evidence
│   │   ├── relationships/*.json        # `references` and `plays_role` links
│   │   ├── rules/*.json                # CEL derivation, invariant, completion & breach rules
│   │   ├── stories/*.json              # Primary flows, breach branches & negative steps
│   │   ├── read-stories/*.json         # Read scenarios, roles and prerequisites
│   │   ├── domain-stories/*.json       # Create, read, modify and delete domain participants
│   │   └── journeys/*.json             # Journey roots, overrides and role bindings
│   ├── delivery/
│   │   ├── release/                    # openapi.json, topology.json, interaction-map.json, delivery-status.json
│   │   ├── docs/                       # index.html and bundled Scalar assets
│   │   ├── development/                # Optional manifest.json, types/ and mock/
│   │   └── implementation/             # manifest.json, slices/, shared protocol and triage
│   │       ├── plan.json               # Tasks, batches, and scenario prerequisites
│   │       ├── tasks.md                # Task assignments
│   │       └── interactions.md         # Operations by role and occurrence
│   ├── acceptance/
│   │   ├── evidence-acceptance.json    # HTTP acceptance plan
│   │   ├── evidence-output-digests.json # Managed acceptance output digests
│   │   ├── bruno-tool-binding.json     # Flow, occurrence and obligation mapping
│   │   └── bruno.json / *.bru          # Bruno collection and generated README.md
│   ├── stories/                        # stories.json feeds story.md and journeys.md
│   ├── derived/                        # Snapshots & lineage from `compile` / `lineage`
│   ├── reports/                        # Run reports from verify and test --write-reports
│   └── cache/                          # Local cache & built-in session logs (gitignored)
└── .github/workflows/
    ├── evidence-contract-gate.yml      # Managed static check & oasdiff gate
    ├── evidence-acceptance.yml         # Managed HTTP service acceptance
    └── evidence-contract-fuzz.yml      # Managed OpenAPI contract fuzz workflow
```

## Migrate an existing workspace

1. Stop `export --watch` and close the desktop workspace. Take one snapshot of the model, configuration, publication, workflows, user-maintained bindings and historical reports. Record the matching CLI, desktop and CI versions. Keep credentials in secure storage.
2. Story steps now reject `observations`. Use the reported file and step to find each declaration. Hand it to the product test team with the story ID, step ID, role and timing. Express read access through role permissions and read stories. Keep business result assertions in `expect`. **Get the model owner’s approval before removing old fields from source files.** Also review any retired `delivery.bruno` and `delivery.hypermediaFormat` entries in `.evidence/config.json` before removing them.
3. Upgrade the CLI, desktop and CI together. Update downstream readers and workflow callers. Run `evidence check` first. Clean up only unchanged managed files whose ownership can be verified. If the model is invalid, files have local edits, ownership is unclear or you encounter `WORKFLOW_NOT_MANAGED`, list the conflicts and stop before overwriting anything. If the old manifest is unrecognized, agree on a backup location and move the old publication directories there intact, keeping model and configuration in place. Preserve custom workflows, user bindings, credentials and historical reports.
4. From the workspace root, run a full `evidence export` followed by `evidence export --verify`. Review the changes and use [`render`](./cli#render) in a copy containing only JSON from that publication. For workflow-only updates, run `evidence export --github-only` and confirm that only managed YAML changed. See [CI gates](../how-to/ci-gates).
5. Compare the API with `evidence diff` and run HTTP acceptance on an authorized, isolated test deployment. For a split OpenAPI baseline, rebuild that version from its own saved model in a separate workspace first. Check the executed count and verdict. Keep historical reports for reference only.

**Update readers.** Read the self-contained `delivery/release/openapi.json` and find cards in `delivery/implementation/manifest.json`. In `plan.json`, frontend tasks identify operations through `operationRefs`. Service and verification tasks use `obligationRefs` for HTTP obligations only. Read `data.flows[].steps` and `data.execution` in `acceptance/evidence-acceptance.json` and use `acceptance/bruno-tool-binding.json` for the Bruno mapping. Maintain frontend tests in the [product repository](../how-to/ai-coding-workflow).

**Interruption and rollback.** Rehearse interruption and recovery on a disposable copy. If the upgrade is interrupted or rendering, API comparison or service acceptance fails, stop all writers and keep the failure record. Restore tool versions, model, configuration, deliverables and CI workflows together from the same snapshot. Confirm the old tools can read the workspace and verify the original publication before restarting watchers. Avoid mixing versions.

**Plan migration and rollback drill.** Back up external reader versions with the workspace. Even with all development targets off, current readers reject plans with `data.exampleValues`. In a disposable copy, confirm the old plan is rejected, upgrade [readers](../libraries/evidence-acceptance) to use `data.examples` and `step.exampleRef`, and export the entire workspace against the new schema. Verify the release. Restore the old snapshot **with its old readers and tools** in the copy and run the old `evidence export --verify`. Keep both results and historical reports. Never splice a plan, contract or scenario file from another release into the snapshot.

## Shared settings

With a workspace open in the desktop app, press `Cmd/Ctrl+,` and choose **项目与交付** (Project and Delivery). Saving writes all fields to `.evidence/config.json`. Commit this file with the model so the desktop, CLI, and GitHub Actions share its defaults. This example shows the built-in values.

```json
{
  "delivery": {
    "agentsMd": true,
    "githubWorkflows": true
  },
  "acceptance": {
    "timeoutMs": 5000,
    "concurrency": 4,
    "allowDrift": false,
    "allowPending": false
  }
}
```

`timeoutMs` accepts integers from 500 to 120000 and `concurrency` accepts integers from 1 to 32. `allowPending` applies only to the `dod` gate. Successful representations use `application/hal+json`; OpenAPI 3.1 declares operation methods and input schemas.

The release contains a self-contained `openapi.json` with document-local references. `topology.json` identifies business context links, async seams and variation points. `interaction-map.json` lists roles, entry relations, transitions and problem categories. Each step in `stories/journeys.md` links to its published operation. Open `.evidence/delivery/docs/index.html` with its sibling assets intact to browse the published contract offline using Scalar.

Explicit CLI flags override shared settings. Unknown configuration fields fail validation. Omitted settings use built-in defaults, not values inferred from published artifacts. `evidence init --no-github` records the workflow opt-out.

Set `delivery.agentsMd` to `false` to disable synchronization and verification of the root agent sections in the CLI. The workspace index is still generated.

Turning off GitHub workflows stops updating and verifying those files. GitHub continues to recognize committed workflows. Desktop and `evidence export --watch` refresh release contracts and all acceptance artifacts from valid saved models. Model validation failures or external edits to the acceptance tree preserve the last valid contract and suite. Compilation records pending assumptions in `release/delivery-status.json` and continues. CI requires zero pending assumptions with `evidence verify contract`.

### Optional development outputs

Merge this fragment into `.evidence/config.json`. Each list is optional. Omit `delivery.development` to disable all targets. Unknown or repeated targets fail validation.

```json
{
  "delivery": {
    "development": {
      "types": ["typescript"],
      "mock": ["http", "msw"]
    }
  }
}
```

| Selection                       | Files under `.evidence/delivery/development/`                                                                                           |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Any target                      | `manifest.json` records selections, paths, generator versions, input and output digests, coverage and gaps. It excludes its own digest. |
| `types` includes `typescript`   | `types/api.d.ts` comes from the published OpenAPI 3.1 schemas via a pinned `openapi-typescript`.                                        |
| `mock` includes `http` or `msw` | `mock/scenarios.json` contains ordered requests and responses for both adapters. Only `http` enables [`evidence mock`](./cli#mock).     |
| `mock` includes `msw`           | `mock/msw/handlers.ts` exports `handlersFor` and `reset`. Your app owns MSW installation, worker registration and lifecycle.            |

Desktop saves and `export --watch` follow these selections without starting a server. To retire a target, remove it and run a full `evidence export` followed by `evidence export --verify`. Only unchanged files with verified ownership can be removed. Preserve local changes and move custom declarations or handlers out of managed paths before retrying a conflict. With everything disabled, consumers can still use OpenAPI and the HTTP plan without TypeScript or MSW. See the [procurement walkthrough](../guide/examples#procurement-with-typescript-http-and-msw).

## What to Commit vs. Ignore

| Path                                           | Role & Git Policy                                                                                                                       |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `.evidence/config.json`                        | Delivery and acceptance settings shared by the desktop, CLI, and CI. Commit with the model.                                             |
| `.evidence/model/`                             | Single source of truth. Always review and commit with business changes.                                                                 |
| `.evidence/delivery/`, `.evidence/acceptance/` | Published contract, offline reference, implementation cards and acceptance assets. Check them with `export --verify` before committing. |
| `.github/workflows/evidence-*.yml`             | Managed CI workflows placed at the business repo root (skip with `--no-github`).                                                        |
| `.evidence/stories/`                           | Commit `story.md` and `journeys.md` with the release. Regenerate with `export` and check with `export --verify`.                        |
| `.evidence/cache/`, `.evidence/reports/`       | Local sessions and run artifacts; keep gitignored.                                                                                      |

## Persistence & External Conflict Detection

- Kept AI turns and manual desktop edits auto-save atomically per modified file (`Cmd/Ctrl+S` flushes queued writes immediately and syncs deliverables).
- If external tools or Git modify `.evidence/model/` on disk, file digests detect the change, pause local writes, and prompt **Reload** so you can inspect the Git diff before adopting the external version.
