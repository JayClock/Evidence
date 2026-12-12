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
│   │   ├── domain-stories/*.json       # Create, read, modify and delete domain participants
│   │   └── journeys/*.json             # Journey roots, overrides and role bindings
│   ├── delivery/
│   │   ├── selection.json              # [Optional] Explicit delivery route selections
│   │   ├── openapi.json, paths/, components/  # Split draft contract
│   │   ├── manifest.json, delivery-status.json  # Draft digests and diagnostics
│   │   └── release/                    # Contracts, interaction map and topology (commit to Git)
│   ├── acceptance/
│   │   ├── evidence-acceptance.json    # Compiled HTTP acceptance manifest (commit to Git)
│   │   ├── evidence-output-digests.json # Complete output digests for safe autosync
│   │   ├── bruno.json / *.bru          # Bruno collection
│   │   └── index/                      # Bruno contract index
│   ├── stories/                        # Generated story.md and journeys.md
│   ├── derived/                        # Snapshots & lineage from `compile` / `lineage`
│   ├── reports/                        # Test reports written by `test --write-reports`
│   └── cache/                          # Local cache & built-in session logs (gitignored)
└── .github/workflows/
    ├── evidence-contract-gate.yml      # Managed static check & oasdiff gate
    ├── evidence-acceptance.yml         # Managed post-deploy HTTP acceptance workflow
    └── evidence-contract-fuzz.yml      # Managed OpenAPI contract fuzz workflow
```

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

Use the Delivery Hub to select optional API routes in `.evidence/delivery/selection.json`. The release contains one `openapi.json` entry with relative references to `paths/` and `components/`. `topology.json` identifies business context links, async seams and variation points. `interaction-map.json` lists roles, entry relations, transitions and problem categories. Each step in `stories/journeys.md` links to its published operation.

Explicit CLI flags override shared settings. Unknown configuration fields fail validation. Omitted settings use built-in defaults, not values inferred from published artifacts. `evidence init --no-github` records the workflow opt-out.

Set `delivery.agentsMd` to `false` to disable synchronization and verification of the root agent sections in the CLI. The workspace index is still generated.

Turning off GitHub workflows stops updating and verifying those files; GitHub continues to recognize any committed workflow. Desktop and `evidence export --watch` refresh release contracts and all acceptance artifacts from valid saved models. A blocked draft or external edits to the acceptance tree preserve the last valid release and suite.

## What to Commit vs. Ignore

| Path                                                   | Role & Git Policy                                                                                                                |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `.evidence/config.json`                                | Delivery and acceptance settings shared by the desktop, CLI, and CI. Commit with the model.                                      |
| `.evidence/model/`                                     | Single source of truth. Always review and commit with business changes.                                                          |
| `.evidence/delivery/selection.json`                    | Optional API route selection; commit with the model for reproducible exports.                                                    |
| `.evidence/delivery/release/`, `.evidence/acceptance/` | Released contracts and acceptance suites for implementers and CI diffing. Verify parity via `export --verify` before committing. |
| `.github/workflows/evidence-*.yml`                     | Managed CI workflows placed at the business repo root (skip with `--no-github`).                                                 |
| `.evidence/stories/`                                   | Commit `story.md` and `journeys.md` with the release. Regenerate with `export` and check with `export --verify`.                 |
| Root drafts under `.evidence/delivery/`                | Live desktop previews reflecting block status; do not replace `release/`.                                                        |
| `.evidence/cache/`, `.evidence/reports/`               | Local sessions and run artifacts; keep gitignored.                                                                               |

## Persistence & External Conflict Detection

- Kept AI turns and manual desktop edits auto-save atomically per modified file (`Cmd/Ctrl+S` flushes queued writes immediately and refreshes delivery drafts).
- If external tools or Git modify `.evidence/model/` on disk, file digests detect the change, pause local writes, and prompt **Reload** so you can inspect the Git diff before adopting the external version.
