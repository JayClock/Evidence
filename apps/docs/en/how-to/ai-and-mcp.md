---
title: Configure AI Assistants & External MCP Clients
description: Set up the built-in Pi agent (cloud providers or local Ollama), attach local ACP CLI assistants, and connect Cursor or Claude Desktop via MCP.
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

Evidence supports three assistant workflows: **built-in Pi** inside the desktop workbench, **local ACP CLI** subprocesses, and external **Cursor / Claude Desktop** clients connected via the authorized MCP bridge.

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

1. Install and authenticate the target CLI in your terminal first so the command is available in the system environment.
2. Open **Local CLI Assistants** in Settings and confirm the `npx` or `uvx` launch method shown for the registry entry. Click **Test Connection** to verify the ACP handshake, or enter an existing local executable and its arguments in the custom command section.
3. Click **Enable** on the verified row to switch engines. For `npx` and `uvx`, Evidence invokes the system runtime. It does not download, extract, update, or uninstall ACP programs.

Evidence does not read historical managed-install records or automatically use a program with the same registry ID. When an older setting contains only an agent ID, confirm the `npx` or `uvx` method again in the registry, or configure a local command manually. Binary entries provide official installation guidance and a local-command configuration entry point.

### Historical managed files

ACP configuration and the registry cache live under Electron `userData` in `pi-agent/`. The default locations are `~/Library/Application Support/Evidence Modeling/pi-agent/` on macOS, `%APPDATA%\\Evidence Modeling\\pi-agent\\` on Windows, and `~/.config/Evidence Modeling/pi-agent/` on Linux. The actual directory is determined by Electron's `app.getPath('userData')` for the installed application.

Evidence does not access `pi-agent/acp-agents/` or its `installed.json`. After quitting Evidence, you may delete `acp-agents/` yourself if you have confirmed that the old managed files are no longer needed. Evidence does not migrate, delete, or clean these files in the background, and it does not remove other user files in that directory.

::: warning Switching Engines
Changing the active engine cancels any currently running turn. The handshake validates the ACP transport; provider authentication is checked when the CLI starts its first modeling session.
:::

## Option 3: Connect Cursor or Claude Desktop via MCP

External MCP clients can inspect the open canvas selection, capture screenshots, run sensors, and execute guarded modeling operators:

1. Launch the client once, then open the project in Evidence. Choose **文件 → 注册或更新 MCP 客户端…**. Review the destination and confirm each change. Evidence updates only `mcpServers.evidence-desktop` in these client files.
   - **Cursor**: `~/.cursor/mcp.json`
   - **Claude Desktop (macOS)**: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - **Claude Desktop (Windows)**: `%APPDATA%\Claude\claude_desktop_config.json`
2. **Verify Tools**: Reload MCP or restart the client, confirm `evidence-desktop` appears, and call `get_focus_context` for the canvas selection. Use `get_app_state` only to confirm an uncertain workspace, `search_model_entities` to find UUIDs, and `inspect_story` or `evaluate_rule_or_scenario` for story inspection or rehearsal.
3. Cursor uses Streamable HTTP with bearer authorization. Claude Desktop runs the bundled CLI in Electron Node mode with `mcp --stdio --bridge`. A custom client can run `evidence mcp --stdio --bridge` with `EVIDENCE_MCP_HTTP_URL` and `EVIDENCE_MCP_BEARER_TOKEN` from the authorized registration. Each desktop launch rotates the port and token. Register again and reload the client. Keep client files and private backups under `userData/mcp-backups` out of source control, logs and screenshots.

If a rehearsal cannot bind a rule to one record, inspect `bindingDiagnostic` on the failed step. Check the alias in `binding`, then compare instance IDs, source steps and paths in `candidates`. Two paths to one receipt still identify one record. Two receipts with the same amount and time remain distinct. Choose the intended references from `allowedBasedOn` and `allowedPathParameters`, then rerun the rehearsal.

### Upgrading a client

The former `headless.js --mcp-stdio` and `--acp-builtin` launchers are gone. Migrate custom commands manually to `evidence mcp --stdio --bridge` or `evidence acp --stdio`. The registration menu previews MCP file changes before each confirmation. If a file changed, review the difference before retrying. Roll back the desktop and its CLI together.

For independent modeling, close the project in the editor and run `evidence mcp --stdio --workspace .` from the project root. This process owns the write lock until it exits. Canvas captures need a live editor.

For a first draft, pass the material as `businessBrief` to `get_modeling_bootstrap_context`. Reuse existing objects and check the model's rules before writing. Use candidates when the material and confirmed facts support them. Flag conflicts for review and leave unresolved terms as assumptions. For a contract, add missing parts with `grow_contract` and `grow_fulfillment`, then use `trace_evidence` for known upstream sources and `upsert_stories` for the story. For a domain lifecycle, use `grow_domain` for missing domain items and `upsert_stories` for the story. Use `tracesTo` on the downstream record or domain Thing to point upstream and `playedBy` on a role to identify its player. Batch supporting records, boundary capabilities, field sources, and derivation rules with `trace_evidence`, then review the returned `sensorBlockers`. Use `get_focus_context` to revisit a specific object, relationship, or review request. [Matching a business brief](../reference/mcp-tools#business-pattern-matching)

Every MCP mutation uses the CLI runtime for revision checks and feeds into the same review/undo pipeline as canvas interactions. See [MCP Tools & Boundaries](../reference/mcp-tools).
