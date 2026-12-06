---
title: Evidence CLI Commands & Flags
description: Complete command and flag reference for the evidence CLI (init, check, story, export, test, diff, fuzz, compile, inspect, lineage).
docType: reference
nxProjects:
  - cli
nxTargets:
  - cli:build
  - cli:test
covers:
  - apps/cli/src/router.ts
  - apps/cli/src/commands/*.ts
---

# Evidence CLI Commands & Flags

Build the unified CLI once from the repository root:

```sh
pnpm nx build cli
pnpm evidence --help
pnpm evidence --version   # evidence/0.0.1
```

## Global Options

- `--workspace <dir>`: Target project root containing `.evidence/` (defaults to auto-discovery from current working directory).
- `--help` / `help`: Display command usage and options.
- `--version`: Print the CLI version (`evidence/0.0.1`).

> [!NOTE]
> Every command exits with code `0` on success and `1` on validation, sync, or acceptance failures.

## Command Summary

| Command                | Key Options                                                             | Purpose                                                                                   |
| ---------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `init`                 | `--name <name>`, `--no-github`                                          | Initialize `.evidence/` in an existing directory (fails if already initialized).          |
| `check`                | `--scope <id>` (repeatable), `--json`                                   | Run in-memory static model consistency and scoped responsibility checks.                  |
| `story`                | `--flow <id>`, `--format markdown\|json\|text`, `--export`, `--compact` | Project declared stories, narration, and `plays_role` metadata offline.                   |
| `test`                 | See [`test`](#test)                                                     | Execute exported black-box HTTP acceptance suites against `--target`.                     |
| `export`               | See [`export`](#export)                                                 | Generate or byte-verify OpenAPI 3.1 contracts, acceptance suites, and managed workflows.  |
| `diff <base> <target>` | `--format markdown\|json`, `--context <contextId>`                      | Compare two workspaces or OpenAPI specs via pinned `oasdiff` (requires `pnpm api:setup`). |
| `compile`              | `--compact`                                                             | Check and write `.evidence/derived/model.json`.                                           |
| `inspect`              | `--json`                                                                | Print model name and entity, relationship, and rule counts.                               |
| `lineage`              | `--compact`                                                             | Write `.evidence/derived/lineage.json` attribute provenance report.                       |

---

## `check`

```sh
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
```

- `--scope <id>`: Repeatable Context UUID specifying the boundary that must pass full responsibility closure checks.
- `--json`: Print a machine-readable report including `modelDigest`, rules, and diagnostics.

---

## `story`

```sh
pnpm evidence story --workspace examples/video-vip-membership --flow purchase-and-activate
pnpm evidence story --workspace examples/commodity-rfp --export
```

- `--flow <id>`: Filter by exact story ID.
- `--format <type>`: Output format (`markdown` default, `json`, or `text`).
- `--export`: Write rendered story files into `.evidence/stories/`.
- `--compact`: Emit single-line JSON when `--format json` is selected.

---

## `export`

The CLI reads delivery and acceptance defaults from the [shared workspace settings](workspace-layout.md#shared-settings). Run `evidence export --verify` to check artifacts against the saved configuration. Explicit flags take priority. `init --no-github` records `delivery.githubWorkflows: false`.

```sh
pnpm evidence export --workspace examples/commodity-rfp
pnpm evidence export --workspace examples/commodity-rfp --verify
```

| Flag                                         | Effect                                                                                                                      |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `--verify`                                   | Read-only byte comparison against committed deliverables; exits `1` on missing, stale, or modified files.                   |
| `--openapi` / `--tests`                      | Export only OpenAPI contracts or only the HTTP acceptance suite (default exports both).                                     |
| `--deployment-overlay <path>`                | Load a JSON deployment overlay partitioning released operations across deployment units (requires OpenAPI output).          |
| `--hypermedia <format>`                      | Choose `hal` or `hal-forms` to override the shared setting.                                                                 |
| `--bruno` / `--no-bruno`                     | Enable or skip generation and verification of the Bruno collection and development plan. Skipping preserves existing files. |
| `--github` / `--no-github` / `--github-only` | Enable or skip managed workflows. Use `--github-only` to generate or verify workflows alone.                                |
| `--only-unblocked`                           | Sync unblocked business-context OpenAPI drafts and matching released contracts (supports `--verify`).                       |
| `--watch`                                    | Continuously sync context drafts when source files save (cannot combine with `--verify` or `--tests`).                      |

With Bruno enabled, start at `.evidence/acceptance/PLAN.md` and follow the queue in `plan/index.json` one task at a time. Open `plan/triage.json` only when a check fails. For older collections, `export --verify` reports the missing plan files; run `evidence export` to refresh the collection.

---

## `test`

```sh
TEST_URL=http://127.0.0.1:8080
pnpm evidence test --workspace examples/commodity-rfp --target "$TEST_URL" --verbose
```

| Flag                                     | Effect                                                                                                                                                  |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--target <url>`                         | **Required** base URL of the running backend under test.                                                                                                |
| `--as-of <utc>`                          | Override request clock header (`x-evidence-asof`); compiled expectations still come from the story. Only trusted test servers should honor this header. |
| `--timeout <ms>`                         | Per-request timeout in milliseconds. Reads `acceptance.timeoutMs` (built-in default `5000`).                                                            |
| `--concurrency <n>`                      | Max concurrent flows. Reads `acceptance.concurrency` (built-in default `4`). Steps within a flow run in sequence.                                       |
| `--filter <pattern>`                     | Substring or glob matching whole flows (includes inherited prefix steps for branches).                                                                  |
| `--tag <label>`                          | Repeatable tag filter; flows must match all specified tags.                                                                                             |
| `--gate <gate>`                          | Run `regression` or `dod` acceptance gate.                                                                                                              |
| `--baseline-workspace <dir>`             | Baseline workspace used with `--gate` to diff flow fingerprints; falls back to story tags when omitted.                                                 |
| `--scope <id>`                           | Test a single Context UUID or published deployment unit ID against `--target`.                                                                          |
| `--stub-map <json-or-file>`              | Map external context/unit IDs to HTTP stub URLs via inline JSON or file path.                                                                           |
| `--allow-drift` / `--no-allow-drift`     | Report response schema drift without failing the gate.                                                                                                  |
| `--allow-pending` / `--no-allow-pending` | `dod` gate only: allow qualifying unfinished flows to report `pending`; execution errors and strict drift still fail.                                   |
| `--verbose` / `--json`                   | Print detailed step diagnostics or machine-readable JSON output.                                                                                        |
| `--report <format>`                      | Stdout report format: `markdown` or `junit` (mutually exclusive with `--json`).                                                                         |
| `--write-reports`                        | Write JSON, Markdown, and JUnit XML reports into `.evidence/reports/`.                                                                                  |

---

## `diff`

```sh
pnpm api:setup
pnpm evidence diff ./baseline-workspace ./target-workspace --format markdown
pnpm evidence diff ./baseline-workspace ./target-workspace --context <contextId>
```

- Compares two workspace directories or two OpenAPI JSON files.
- `--format json|markdown`: Output format (default `markdown`).
- `--context <contextId>`: Compare a single published Context contract across two workspaces.
