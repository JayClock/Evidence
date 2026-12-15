---
title: Configure AI Assistants & External MCP Clients
description: Set up the built-in Pi agent (cloud providers or local Ollama), attach local ACP CLI assistants, and connect Cursor or Claude Desktop via --mcp-stdio.
docType: how-to
nxProjects:
  - evidence-mcp
  - evidence-agent
nxTargets:
  - evidence-mcp:test
  - evidence-agent:test
covers:
  - libs/evidence-mcp/src/server/mcpServer.ts
---

# Configure AI Assistants & External MCP Clients

Evidence supports three assistant workflows: **built-in Pi** inside the desktop workbench, **local ACP CLI** subprocesses, and external **Cursor / Claude Desktop** clients connected via `--mcp-stdio`.

## Option 1: Built-in Pi (Cloud Providers & Local Ollama)

1. Click the AI badge in the desktop header to open **AI 模型服务** (AI Model Service) in Settings. You can also press `Cmd/Ctrl+,` and choose the tab.
2. **Cloud Providers**: Choose a provider, model, and supported thinking level. Enter an API key or rely on the corresponding provider environment variable.
3. **Local Ollama / OpenAI-Compatible Endpoints**:
   - Start Ollama locally and pull a model that supports tool calling.
   - Click **Add Custom Endpoint** and configure:
     - **Display Name**: e.g., `Local Ollama`
     - **Provider ID**: an unused identifier (e.g., `local-ollama`)
     - **Protocol**: `openai-completions`
     - **Base URL**: `http://127.0.0.1:11434/v1`
     - **Model ID**: exact pulled local model ID
   - Local endpoints may leave the API key blank.
4. Click **Test Connection** to exercise the draft configuration with a live streaming tool call. Once verified, select your default model and click **Save & Apply**.

::: info Credential & Config Storage
Pi configuration lives under `pi-agent/` in the Electron `userData` directory. Saved keys use Electron `safeStorage` (OS keyring); when no keyring is available, keys remain in memory only until the app exits.
:::

## Option 2: Local ACP CLI Assistants

Use existing authenticated coding CLIs over the Agent Client Protocol (ACP) v1 stdio bridge:

| Preset          | Executable         | Arguments |
| --------------- | ------------------ | --------- |
| **Claude Code** | `claude-agent-acp` | None      |
| **Codex CLI**   | `codex-acp`        | None      |
| **OpenCode**    | `opencode`         | `acp`     |

1. Install and authenticate the target CLI in your terminal first.
2. Open **Local CLI Assistants** in Settings and click **Test Connection** to verify the ACP handshake (or fill in a custom executable and arguments and click **Save & Apply**).
3. Click **Enable** on the verified row to switch engines.

::: warning Switching Engines
Changing the active engine cancels any currently running turn. The handshake validates the ACP transport; provider authentication is checked when the CLI starts its first modeling session.
:::

## Option 3: Connect Cursor or Claude Desktop via MCP

External MCP clients can inspect the open canvas selection, capture screenshots, run sensors, and execute guarded modeling operators:

1. **Automatic Registration**: Launch your target client at least once so its config directory exists, then start Evidence and open a workspace. Evidence idempotently merges `evidence-desktop` into existing config files while preserving other servers:
   - **Cursor**: `~/.cursor/mcp.json`
   - **Claude Desktop (macOS)**: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - **Claude Desktop (Windows)**: `%APPDATA%\Claude\claude_desktop_config.json`
2. **Verify Tools**: Reload MCP or restart the client, confirm `evidence-desktop` appears, and call `get_focus_context` for the canvas selection. Use `get_app_state` only to confirm an uncertain workspace, `search_model_entities` to find UUIDs, and `inspect_story` or `evaluate_rule_or_scenario` for story inspection or rehearsal.
3. **Other clients**: Copy the `mcpServers.evidence-desktop` entry from a registered config that uses the transport your client supports. Cursor uses Streamable HTTP (`url` and bearer `Authorization`); Claude Desktop uses `headless.js --mcp-stdio` with `EVIDENCE_MCP_HTTP_URL` and `EVIDENCE_MCP_BEARER_TOKEN`. Evidence rotates the port and token on each launch, so reload client configuration after Evidence restarts. Keep the token out of version control.

For a first draft, send the material through `get_modeling_bootstrap_context`. Use `grow_contract`, `grow_fulfillment`, `trace_evidence` where upstream sources are known, and `upsert_stories` in that order for a contract workflow. Use `grow_domain` and `upsert_stories` for a domain lifecycle. Use `tracesTo` on the downstream record or domain Thing to point upstream and `playedBy` on a role to identify its player. Batch supporting records, boundary capabilities, field sources, and derivation rules with `trace_evidence`, then review the returned `sensorBlockers`. Use `get_focus_context` to revisit a specific object, relationship, or review request.

Every MCP mutation runs revision checks in the main process and feeds into the same review/undo pipeline as canvas interactions. See [MCP Tools & Boundaries](../reference/mcp-tools).
