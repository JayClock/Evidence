---
title: MCP Tools & Write Boundaries
description: Inventory of read-only queries, text/blueprint ingestion helpers, and controlled write operators exposed over MCP to Pi, ACP, and external clients.
docType: reference
nxProjects:
  - evidence-mcp
  - evidence-tools
nxTargets:
  - evidence-mcp:test
  - evidence-tools:test
covers:
  - libs/evidence-mcp/src/server/toolset.ts
  - libs/evidence-tools/src/index.ts
---

# MCP Tools & Write Boundaries

When a workspace is open in the desktop workbench, built-in Pi, ACP CLIs, and external `--mcp-stdio` clients (Cursor, Claude Desktop) share the exact same MCP tool surface. Call `tools/list` to inspect live schemas, and start every session with `get_app_state` to confirm the active workspace.

## Tool Catalog

### 1. Canvas State & Selection (Read-Only)

| Tool                       | Purpose                                                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_app_state`            | Returns active project metadata, selection, sensor gate status, and connected MCP clients.                                                    |
| `get_domain_model`         | Returns the full domain model AST (entities, relationships, rules), optionally filtered by `contextRef`.                                      |
| `get_selected_entity`      | Returns the currently selected object, its context, neighboring edges, rules, and fulfillment pair.                                           |
| `get_key_data_audit`       | Lists key attributes (amounts, deadlines, counts) still missing a provider or derivation rule.                                                |
| `get_canvas_screenshot`    | Renders a clean 1:1 PNG of the canvas or target node (with editor rings and zoom HUD hidden).                                                 |
| `get_canvas_focus_context` | Returns business context, relationships, candidate operators, and active What-If state for the selection or specified `nodeRefs` / `edgeRef`. |

### 2. Read-Only Topology, Diagnostics & Projection

| Tool                           | Purpose                                                                                                                                            |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `inspect_context_map_topology` | Reads contracts, domains, channels, and cross-context business dependencies (edges point to providers, not deployment layout).                     |
| `inspect_fulfillment_request`  | Inspects a request's deadlines, paired confirmations, breach remediation chains, and breach rules.                                                 |
| `scan_model_health`            | Runs health checks on responsibilities, breach remedies, subject matters, and cross-contract collaboration (advisory only; does not block saving). |
| `run_sensors`                  | Executes consistency and key-data sensors (optionally scoped) to verify changes after mutations.                                                   |
| `run_stage_gate`               | Evaluates the `api` stage gate readiness for the current model.                                                                                    |
| `get_api_diff`                 | Computes read-only API deltas against the session baseline (optionally simulating `proposedPatches`).                                              |
| `read_context_topology`        | Returns context ownership, business routes, and cross-context dependencies for selected endpoints.                                                 |
| `export_openapi_contract`      | Returns the projected OpenAPI 3.1 document in memory for inspection.                                                                               |
| `sync_api_projection`          | Re-projects the model and refreshes diagnostics without writing release artifacts to disk.                                                         |

### 3. Document & Blueprint Ingestion (Read-Only)

| Tool                        | Purpose                                                                                                          |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `annotate_contract_clauses` | Classifies source text clauses into `business`, `domain`, and `boilerplate`, flagging computational clauses.     |
| `parse_service_blueprint`   | Parses a Stage / Activity / Evidence / Party / Subject Matter blueprint table into a draft fulfillment skeleton. |

### 4. Guarded Model Mutation Operators (Write)

| Category                             | Tools                                                                                                                                                                                                                        |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Entities & Relationships**         | `create_entities`, `batch_add_evidence_stubs`, `rename_entity`, `rename_relationship`, `delete_entities`, `delete_relationship`, `update_relationship_cardinality`, `link_cross_context_evidence`, `identify_subject_matter` |
| **Responsibilities, Roles & Pairs**  | `rebind_responsible_role`, `expand_context_role`, `split_evidence_to_pair`, `link_proposal_to_rfp`, `bind_party_role`, `bind_boundary_role`, `assign_fulfillment_context`, `roleify_and_invert_dependency`                   |
| **Attributes, Capabilities & Rules** | `add_attribute`, `update_attribute`, `remove_attribute`, `define_role_capability`, `remove_role_capability`, `bind_key_data_source`, `create_rule`, `update_rule`, `delete_rule`, `record_breach_outcome`                    |
| **Stories & Scenarios**              | `create_story`, `fork_story`, `upsert_story_step`, `reorder_story_steps`, `remove_story_step`, `replace_story`, `delete_story`, `create_scenario`, `copy_scenario`                                                           |
| **Constrained RFC 6902 Patch**       | `apply_model_patch` (cannot add/delete entities, mutate `id`/`key`, or alter rules/entity attributes; use typed operators such as `rename_entity`, `create_rule`, `add_attribute`, and `define_role_capability` instead)     |

## Architectural & Safety Rules

- **Local Transport**: The desktop listens only on `127.0.0.1` with a per-launch Bearer token. Streamable HTTP clients connect directly; stdio-only clients use `headless.js --mcp-stdio` as a proxy. ACP credentials are scoped to the owning editor.
- **Never Edit `.evidence/model/` Directly**: External agents must use MCP operators rather than raw file edits so changes remain atomic and reversible inside the desktop review/undo flow.
- **Non-Idempotent Writes**: Write tools carry `destructiveHint: true` and `idempotentHint: false`. After a timeout, call `get_domain_model` first to check current state before retrying.
- **Release Export via CLI**: `sync_api_projection` and `export_openapi_contract` are read-only previews; run `pnpm evidence export` to write `.evidence/delivery/release/`, `.evidence/acceptance/evidence-acceptance.json` (plus optional Bruno debug collections), and managed workflows, then execute `pnpm evidence test` against your running service.
