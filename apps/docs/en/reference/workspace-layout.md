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
│   │   └── implementation/             # manifest.json, slices/, shared protocol and triage
│   │       ├── plan.json               # Tasks, batches, and scenario prerequisites
│   │       ├── tasks.md                # Task assignments
│   │       └── interactions.md         # Client interaction guide
│   ├── acceptance/
│   │   ├── evidence-acceptance.json    # HTTP acceptance plan
│   │   ├── interaction-acceptance.json # Client acceptance plan
│   │   ├── client-binding.example.json # Managed client binding template
│   │   ├── evidence-output-digests.json # Managed acceptance output digests
│   │   ├── bruno-tool-binding.json     # Flow, occurrence and obligation mapping
│   │   └── bruno.json / *.bru          # Bruno collection and generated README.md
│   ├── stories/                        # Generated story.md and journeys.md
│   ├── derived/                        # Snapshots & lineage from `compile` / `lineage`
│   ├── reports/                        # Run reports from verify and test --write-reports
│   └── cache/                          # Local cache & built-in session logs (gitignored)
└── .github/workflows/
    ├── evidence-contract-gate.yml      # Managed static check & oasdiff gate
    ├── evidence-acceptance.yml         # Managed HTTP and authorized client acceptance
    └── evidence-contract-fuzz.yml      # Managed OpenAPI contract fuzz workflow
```

## Migrate an existing workspace

Keep a backup of the current model, release and any locally edited files before upgrading. Remove retired `delivery.bruno` and `delivery.hypermediaFormat` entries from `.evidence/config.json` if present. Close the desktop workspace or stop the watcher before running a full `evidence export`, then `evidence export --verify`. If ownership checks block export, review and move the conflicting files to a backup outside the managed directories before retrying. Keep any user-authored changes. When a release baseline still uses split OpenAPI, regenerate that version from its saved model in a separate workspace before using `evidence diff`.

Update readers to use the self-contained `release/openapi.json`, `data.flows[].steps` and `data.execution` in `acceptance/evidence-acceptance.json`, and the cards indexed in `delivery/implementation/manifest.json`. Follow `tasks.md` from `.evidence/INDEX.md`, and read `plan.json` for implementation batches. The Bruno mapping lives at `acceptance/bruno-tool-binding.json`. Keep the executable binding in the client project and update it from the exported template and current specification digest. Keep historical reports as recorded. Roll back older tools with their matching artifacts and model snapshots. See the [CLI reference](./cli#export) for export options and the [AI coding workflow](../how-to/ai-coding-workflow) for assignments and verification.

For a workflow-only upgrade, run `evidence export --github-only` and review the YAML. Ownership checks use generated content digests and recognize supported, unedited legacy workflows. If export reports `WORKFLOW_NOT_MANAGED`, back up and move the edited file first. Upgrade the CLI version used by CI at the same time. See the [CI gates guide](../how-to/ci-gates).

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
