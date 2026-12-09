---
title: Troubleshooting & FAQ
description: Troubleshoot Evidence CLI builds, oasdiff setup, export --verify mismatches, local Ollama/MCP connections, and black-box HTTP acceptance failures.
docType: how-to
nxProjects:
  - cli
nxTargets:
  - cli:build
covers:
  - apps/cli/src/router.ts
---

# Troubleshooting & FAQ

Solutions to the most common issues with the Evidence CLI, desktop workbench, AI/MCP connections, and black-box HTTP acceptance runs.

## Installation & Build

### 1. `pnpm evidence ...` fails or runs stale code

`pnpm evidence` executes the compiled bundle at `apps/cli/dist/cli.js`. Rebuild it after cloning or pulling CLI/library updates:

```sh
pnpm nx build cli
```

### 2. `evidence diff` or workspace tests fail because `oasdiff` is missing

`oasdiff` is provisioned separately from `pnpm install`, and deleting `node_modules` clears `node_modules/.cache`. Re-provision and verify the pinned binary:

```sh
pnpm api:setup
```

If you manage a compatible `oasdiff` binary externally, set `EVIDENCE_OASDIFF_BIN=/path/to/oasdiff`.

### 3. Custom bundlers or tests load `dist/` instead of `src/`

Workspace libraries resolve from TypeScript `src/` via the `@evidence/source` export condition. Ensure custom Vite/Vitest configs include `@evidence/source` in `resolve.conditions`.

---

## Checks, Export Sync & Stories

### 4. `evidence export --verify` reports out-of-sync deliverables

Common causes:

1. **Model changed without re-exporting**: Run `pnpm evidence export --workspace <dir>` and review the Git diff.
2. **Hypermedia mismatch**. Run `evidence export` to refresh delivery and acceptance files. Verify that successful backend representations use `application/hal+json` and actions are described by `_links` and OpenAPI operations.
3. **Workflow settings mismatch**. Check `delivery.githubWorkflows`. If you supplied `--no-github` or `--github-only` during export, use the same flag when verifying.

### 5. `pnpm examples:verify` reports `Stale story report`

Refresh the rendered Markdown report after updating a model or story narration:

```sh
pnpm evidence story --workspace examples/<example> --export
```

### 6. Model saves cleanly, but the API stage gate remains closed

Check **Diagnostics (`Cmd/Ctrl+2`)** and **Total Ledger (`Cmd/Ctrl+1`)** for key data still marked as needing a source (`decision owed`), missing `responsibleRoleRef`, or unpaired fulfillment requests. Workspaces allow saving incomplete drafts, while stage gates wait until provenance and obligations are resolved.

---

## AI Assistants & MCP Bridge

### 7. Canvas locks editing with a pending AI review prompt

Evidence runs one modeling turn at a time. Settle the active review bar first with `Cmd/Ctrl+Enter` (Keep) or `Cmd/Ctrl+Backspace` (Revert) before making manual edits, opening the ledger, or triggering undo.

### 8. Local Ollama model replies with text instead of calling modeling tools

- Pull a model with reliable **tool calling / function calling** support;
- Use protocol `openai-completions` with base URL `http://127.0.0.1:11434/v1`;
- Run **Test Connection** inside Settings to confirm the streaming tool-call probe passes before saving.

### 9. Cursor or Claude Desktop does not list `evidence-desktop` tools

1. Launch the target client at least once so its config directory exists before starting Evidence;
2. Keep an Evidence desktop editor window **open with a workspace loaded** (`--mcp-stdio` proxies to the live desktop socket);
3. Confirm `command` and `headless.js` in the MCP config point to your active Evidence installation;
4. Reload MCP in the client and call `get_app_state` first.

---

## HTTP Black-Box Acceptance

### 10. Running multiple stories back-to-back produces `409` or duplicate ID errors

Primary flows and breach branches (such as `on-time-settlement` and `late-settlement`) frequently reuse the same initial document IDs. **Reset your test service database/ledger before running each `--filter` flow**.

### 11. `evidence test` fails on a negative override step (e.g., returns `200` instead of `422`)

Your backend is likely accepting client-supplied derived fields (such as `total_amount_minor`) directly into persistence. Follow [Lock Server-Side Derivation & Capability Outputs](./cel-derivation) so derived fields are computed server-side and overridden payloads fail validation with the modeled 4xx status and error payload. See `.evidence/acceptance/index/triage.json` for common symptom mappings.

### 12. `evidence test` fails with `Missing primary/foreign auth profile for role ...`

Workspaces using Bearer/API Key auth or strict ownership (`acceptance.ownership.mode: "strict"`) require test subject credentials. Set `EVIDENCE_ACCEPTANCE_AUTH_PROFILES` or pass `--auth-profiles /path/to/local.json`. For `examples/commodity-rfp`, export `fixtureProfiles()` from `reference-server/server.mjs` as shown in the [5-Minute Quickstart](../guide/quickstart).

### 13. `evidence export --watch` or desktop autosync refuses to overwrite `.evidence/acceptance/`

Acceptance outputs are guarded by `evidence-output-digests.json`. If you manually modified files under `.evidence/acceptance/`, or are migrating an older workspace (remove retired `delivery.bruno` / `delivery.hypermediaFormat` fields if present), inspect your local diff and run `evidence export` once to regenerate the full suite with digests.
