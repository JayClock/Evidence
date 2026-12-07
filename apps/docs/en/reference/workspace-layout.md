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
│   │   └── stories/*.json              # Primary flows, breach branches & negative steps
│   ├── delivery/
│   │   ├── selection.json              # [Optional] Explicit delivery route selections
│   │   ├── openapi.json, paths/, components/  # Split draft contract
│   │   ├── manifest.json, delivery-status.json  # Draft digests and diagnostics
│   │   └── release/                    # Released contracts & topology (commit to Git)
│   ├── acceptance/
│   │   ├── evidence-acceptance.json    # Compiled HTTP acceptance manifest (commit to Git)
│   │   ├── bruno.json / *.bru          # Optional Bruno collection
│   │   └── index/                      # Contract index, generated with Bruno
│   ├── stories/                        # Rendered story reports from `story --export`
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
  "version": 1,
  "delivery": {
    "hypermediaFormat": "hal",
    "bruno": true,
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

`timeoutMs` accepts integers from 500 to 120000 and `concurrency` accepts integers from 1 to 32. `allowPending` applies only to the `dod` gate. `hypermediaFormat` accepts `hal` and `hal-forms`. Switching formats changes the response media type, so review clients and downstream contracts when you save it.

Use the Delivery Hub to select optional API routes in `.evidence/delivery/selection.json`. The release contains one `openapi.json` entry with relative references to `paths/` and `components/`. `topology.json` identifies business context links, async seams and variation points.

Explicit CLI flags override shared settings. The legacy file `{"version":1}` is still supported. Omitted format falls back to the existing published contract. The desktop detects existing Bruno and workflow outputs for omitted switches. The CLI generates workflows by default and detects Bruno when verifying a legacy acceptance directory. `evidence init --no-github` records the workflow opt-out.

Set `delivery.agentsMd` to `false` to disable synchronization and verification of the root agent sections in the CLI. The workspace index is still generated.

Turning off Bruno or GitHub workflows stops updating and verifying those files. You can remove the existing files from Git manually. GitHub continues to recognize any committed workflow. The desktop refreshes the release contract and acceptance suite from valid saved models. A blocked draft preserves the last valid outputs.

## What to Commit vs. Ignore

| Path                                                   | Role & Git Policy                                                                                                                |
| ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `.evidence/config.json`                                | Delivery and acceptance settings shared by the desktop, CLI, and CI. Commit with the model.                                      |
| `.evidence/model/`                                     | Single source of truth. Always review and commit with business changes.                                                          |
| `.evidence/delivery/selection.json`                    | Optional API route selection; commit with the model for reproducible exports.                                                    |
| `.evidence/delivery/release/`, `.evidence/acceptance/` | Released contracts and acceptance suites for implementers and CI diffing. Verify parity via `export --verify` before committing. |
| `.github/workflows/evidence-*.yml`                     | Managed CI workflows placed at the business repo root (skip with `--no-github`).                                                 |
| `.evidence/stories/`                                   | Offline human-readable story reports; sync via `story --export` when enforced by CI.                                             |
| Root drafts under `.evidence/delivery/`                | Live desktop previews reflecting block status; do not replace `release/`.                                                        |
| `.evidence/cache/`, `.evidence/reports/`               | Local sessions and run artifacts; keep gitignored.                                                                               |

## Persistence & External Conflict Detection

- Kept AI turns and manual desktop edits auto-save atomically per modified file (`Cmd/Ctrl+S` flushes queued writes immediately and refreshes delivery drafts).
- If external tools or Git modify `.evidence/model/` on disk, file digests detect the change, pause local writes, and prompt **Reload** so you can inspect the Git diff before adopting the external version.
