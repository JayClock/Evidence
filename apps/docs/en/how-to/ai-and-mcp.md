---
title: Configure AI Assistants & External MCP Clients
description: Set up the built-in Pi agent with a cloud provider or local endpoint, and connect Cursor or Claude Desktop via MCP.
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

**Pi** is the desktop workbench's built-in modeling assistant. Tools such as **Cursor** and **Claude Desktop** can inspect and edit the open model through the authorized MCP bridge without becoming the workbench's assistant.

## Configure built-in Pi (cloud providers and local Ollama)

1. Click the AI badge in the desktop header to open **AI 模型服务** (AI Model Service) in Settings. You can also press `Cmd/Ctrl+,` and choose the tab.
2. **Cloud providers**: Choose a provider and an authentication method, then pick a model and thinking level.
   - **Subscription login**: Select OpenAI (ChatGPT), GitHub Copilot (github.com), or Kimi Code and authorize in your browser. Enter the device code if prompted. If ChatGPT doesn't return automatically, paste the full callback URL from the browser into Settings. Your provider determines model access and usage limits.
   - **API key**: Enter a key or use the provider's environment variable. API billing is separate from subscription usage. If authorization expires, sign in again. Signing out removes local authorization without cancelling the plan or switching to an API key.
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
Pi configuration lives under `pi-agent/` in the Electron `userData` directory. The app encrypts API keys and subscription credentials with Electron `safeStorage`. Without an OS keyring, credentials stay in memory only until the app exits.
:::

## Connect Cursor or Claude Desktop via MCP

External MCP clients can inspect the open canvas selection, capture screenshots, run sensors, and execute guarded modeling operators:

1. Launch the client once, then open the project in Evidence. Choose **文件 → 注册或更新 MCP 客户端…**. Review the destination and confirm each change. Evidence updates only `mcpServers.evidence-desktop` in these client files.
   - **Cursor**: `~/.cursor/mcp.json`
   - **Claude Desktop (macOS)**: `~/Library/Application Support/Claude/claude_desktop_config.json`
   - **Claude Desktop (Windows)**: `%APPDATA%\Claude\claude_desktop_config.json`
2. **Verify Tools**: Reload MCP or restart the client, confirm `evidence-desktop` appears, and call `get_focus_context` for the canvas selection. Use `get_app_state` only to confirm an uncertain workspace, `search_model_entities` to find UUIDs, and `inspect_story` or `evaluate_rule_or_scenario` for story inspection or rehearsal.
3. Cursor uses Streamable HTTP with bearer authorization. Claude Desktop runs the bundled CLI in Electron Node mode with `mcp --stdio --bridge`. A custom client can run `evidence mcp --stdio --bridge` with `EVIDENCE_MCP_HTTP_URL` and `EVIDENCE_MCP_BEARER_TOKEN` from the authorized registration. Each desktop launch rotates the port and token. Register again and reload the client. Keep client files and private backups under `userData/mcp-backups` out of source control, logs and screenshots.

If a rehearsal cannot bind a rule to one record, inspect `bindingDiagnostic` on the failed step. Check the alias in `binding`, then compare instance IDs, source steps and paths in `candidates`. Two paths to one receipt still identify one record. Two receipts with the same amount and time remain distinct. Choose the intended references from `allowedBasedOn` and `allowedPathParameters`, then rerun the rehearsal.

### Upgrading a client

If a custom MCP configuration still uses `headless.js --mcp-stdio`, switch it to `evidence mcp --stdio --bridge`. The registration menu previews MCP file changes before each confirmation. If a file changed, review the difference before retrying. Roll back the desktop and its CLI together.

For independent modeling, close the project in the editor and run `evidence mcp --stdio --workspace .` from the project root. This process owns the write lock until it exits. Canvas captures need a live editor.

For a first draft, pass the material as `businessBrief` to `get_modeling_bootstrap_context`. Reuse existing objects and check the model's rules before writing. Use candidates when the material and confirmed facts support them. Flag conflicts for review and leave unresolved terms as assumptions. For a contract, add missing parts with `grow_contract` and `grow_fulfillment`, then use `trace_evidence` for known upstream sources and `upsert_stories` for the story. For a domain lifecycle, use `grow_domain` for missing domain items and `upsert_stories` for the story. Use `tracesTo` on the downstream record or domain Thing to point upstream and `playedBy` on a role to identify its player. Batch supporting records, boundary capabilities, field sources, and derivation rules with `trace_evidence`, then review the returned `sensorBlockers`. Use `get_focus_context` to revisit a specific object, relationship, or review request. [Matching a business brief](../reference/mcp-tools#business-pattern-matching)

Every MCP mutation uses the CLI runtime for revision checks and feeds into the same review/undo pipeline as canvas interactions. See [MCP Tools & Boundaries](../reference/mcp-tools).
