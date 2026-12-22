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

### Missing example workspace or unexpected revision

A fresh Evidence checkout contains `examples.lock.json`. Run `pnpm examples:fetch` from the Evidence root to populate `examples/`, then `pnpm examples:fetch --check` to check for local changes and mismatched commits. Fetch updates only clean repositories with a detached HEAD. If you checked out a branch, save your changes there before detaching HEAD in the example repository and fetching again.

## Checks, Export Sync & Stories

### 4. `evidence export --verify` reports out-of-sync deliverables

Common causes:

1. **Model changed without re-exporting**: Run `pnpm evidence export --workspace <dir>` and review the Git diff.
2. **Hypermedia mismatch**. Run `evidence export` to refresh delivery and acceptance files. Verify that successful backend representations use `application/hal+json` and actions are described by `_links` and OpenAPI operations.
3. **Managed workflows are out of sync**. Check `delivery.githubWorkflows` and use the same export scope for verification. If only the YAML is stale, run `evidence export --github-only`. For `WORKFLOW_NOT_MANAGED`, back up and move the edited workflow before regenerating. See the [CI workflow upgrade guide](./ci-gates).

### 5. `pnpm examples:verify` reports `Stale story report`

Refresh the rendered Markdown report after updating a model or story narration:

```sh
pnpm evidence story --workspace examples/<example> --export
```

### 6. Model saves cleanly, but the API stage gate remains closed

Open **Delivery Center** (`Cmd/Ctrl+E`) to review blockers. In the **Business Glossary** (`Cmd/Ctrl+1`), open each flagged field and check whether its source still needs a decision. Also check for unpaired `fulfillment_request` records and missing `responsibleRoleRef` values. You can save an incomplete draft while these issues still block API delivery.

---

## AI Assistants & MCP Bridge

### 7. Canvas locks editing with a pending AI review prompt

The editor pauses modeling and access to the Glossary while an AI turn is running. Once the turn settles, use the checkpoint summary to restore an earlier version if needed.

### 8. Local Ollama model replies with text instead of calling modeling tools

- Pull a model with reliable **tool calling / function calling** support;
- Use protocol `openai-completions` with base URL `http://127.0.0.1:11434/v1`;
- Run **Test Connection** inside Settings to confirm the streaming tool-call probe passes before saving.

### 9. Cursor or Claude Desktop does not list `evidence-desktop` tools

1. Launch the target client at least once so its config directory exists before starting Evidence;
2. Keep a project open in the Evidence editor.
3. After a restart, choose **文件 → 注册或更新 MCP 客户端…** to refresh the endpoint and token. For custom commands see [MCP setup](./ai-and-mcp).
4. Reload MCP in the client and call `get_app_state` first.

---

## HTTP Black-Box Acceptance

### 10. Running multiple stories back-to-back produces `409` or duplicate ID errors

Primary flows and breach branches (such as `on-time-settlement` and `late-settlement`) frequently reuse the same initial document IDs. **Reset your test service database/ledger before running each `--filter` flow**.

### 11. `evidence test` fails on a negative override step (e.g., returns `200` instead of `422`)

Check whether the backend accepts client-supplied derived fields such as `total_amount_minor`. Follow [Lock Server-Side Derivation & Capability Outputs](./cel-derivation) to compute these fields on the server and return the modeled status and problem type on a forbidden-field request. See `.evidence/delivery/implementation/triage.json` for common failures.

### 12. `evidence test` fails with `Missing primary/foreign auth profile for role ...`

Workspaces using Bearer/API Key auth or strict ownership (`acceptance.ownership.mode: "strict"`) require test subject credentials. Set `EVIDENCE_ACCEPTANCE_AUTH_PROFILES` or pass `--auth-profiles /path/to/local.json`. For `examples/commodity-rfp`, export `fixtureProfiles()` from `reference-server/server.mjs` as shown in the [5-Minute Quickstart](../guide/quickstart).

### 13. `evidence export --watch` or desktop autosync refuses to overwrite `.evidence/acceptance/`

See [workspace migration](../reference/workspace-layout#migrate-an-existing-workspace) for reviewing conflicting files and rebuilding the publication. For a failed HTTP check, match its flow and occurrence to the card, then consult `.evidence/delivery/implementation/triage.json`.
