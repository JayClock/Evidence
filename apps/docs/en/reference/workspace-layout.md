# Workspace Layout & Git Management

Every Evidence business project keeps its model and projected artifacts under `.evidence/` at the project root. Initialize an existing folder with `pnpm evidence init --workspace <dir> --name <name>` (fails safely if `.evidence/` already exists).

## Directory Anatomy

```text
my-business-project/
├── .evidence/
│   ├── config.json                     # Workspace configuration
│   ├── deployment.overlay.json         # [Optional] Deployment unit partitioning
│   ├── model/                          # Authoritative model sources (commit to Git)
│   │   ├── model.json                  # Manifest, entryContextRefs, and source clauses
│   │   ├── entities/*.json             # Contexts, participants, roles, and evidence
│   │   ├── relationships/*.json        # `references` and `plays_role` links
│   │   ├── rules/*.json                # CEL derivation, invariant, completion & breach rules
│   │   └── stories/*.json              # Primary flows, breach branches & negative steps
│   ├── delivery/
│   │   ├── selection.json              # [Optional] Explicit delivery route selections
│   │   ├── openapi.json / contexts/    # Auto-refreshed desktop drafts & block status
│   │   └── release/                    # Released contracts & topology (commit to Git)
│   ├── acceptance/
│   │   ├── evidence-acceptance.json    # Compiled HTTP acceptance manifest (commit to Git)
│   │   └── bruno/                      # Optional Bruno collection (omit via --no-bruno)
│   ├── stories/                        # Rendered story reports from `story --export`
│   ├── derived/                        # Snapshots & lineage from `compile` / `lineage`
│   ├── reports/                        # Test reports written by `test --write-reports`
│   └── cache/                          # Local cache & built-in session logs (gitignored)
└── .github/workflows/
    ├── evidence-contract-gate.yml      # Managed static check & oasdiff gate
    └── evidence-acceptance.yml         # Managed post-deploy HTTP acceptance workflow
```

## What to Commit vs. Ignore

| Path                                                                     | Role & Git Policy                                                                                                                |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `.evidence/model/`                                                       | Single source of truth. Always review and commit with business changes.                                                          |
| `.evidence/deployment.overlay.json`, `.evidence/delivery/selection.json` | Controls deployment partitioning and optional routes; commit alongside the model for reproducible exports.                       |
| `.evidence/delivery/release/`, `.evidence/acceptance/`                   | Released contracts and acceptance suites for implementers and CI diffing. Verify parity via `export --verify` before committing. |
| `.github/workflows/evidence-*.yml`                                       | Managed CI workflows placed at the business repo root (skip with `--no-github`).                                                 |
| `.evidence/stories/`                                                     | Offline human-readable story reports; sync via `story --export` when enforced by CI.                                             |
| Root drafts under `.evidence/delivery/`                                  | Live desktop previews reflecting block status; do not replace `release/`.                                                        |
| `.evidence/cache/`, `.evidence/reports/`                                 | Local sessions and run artifacts; keep gitignored.                                                                               |

## Persistence & External Conflict Detection

- Kept AI turns and manual desktop edits auto-save atomically per modified file (`Cmd/Ctrl+S` flushes queued writes immediately and refreshes delivery drafts).
- If external tools or Git modify `.evidence/model/` on disk, file digests detect the change, pause local writes, and prompt **Reload** so you can inspect the Git diff before adopting the external version.
