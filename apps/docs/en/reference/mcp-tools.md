---
title: MCP Tools & Write Boundaries
description: Inventory of read-only queries and controlled write operators exposed over MCP to Pi, ACP, and external clients.
docType: reference
nxProjects:
  - evidence-mcp
nxTargets:
  - evidence-mcp:test
covers:
  - libs/evidence-mcp/src/server/toolset.ts
  - libs/evidence-mcp/src/server/modelTools.ts
---

# MCP Tools & Write Boundaries

When a workspace is open in the desktop workbench, built-in Pi, ACP CLIs, and external `--mcp-stdio` clients (Cursor, Claude Desktop) share the exact same MCP tool surface. Call `tools/list` to inspect live schemas, call `get_app_state` only when you need to confirm the workspace. Read the selection directly with `get_canvas_focus_context`.

## Tool Catalog

### 1. Canvas, Model & Session (Read-Only)

| Tool                             | Purpose                                                                                                                                                                                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_app_state`                  | Confirms the open workspace, canvas selection, sensor status, and MCP connections.                                                                                                                                                                         |
| `get_canvas_screenshot`          | Renders a 1:1 PNG of the canvas or target node without editor chrome.                                                                                                                                                                                      |
| `get_modeling_bootstrap_context` | Selection, model summary and optional business-pattern matches.                                                                                                                                                                                            |
| `get_focus_context`              | Current selection or an explicit target.                                                                                                                                                                                                                   |
| `get_canvas_focus_context`       | Reads the current canvas selection, What-If context, or desktop review request and story comments. Takes no arguments.                                                                                                                                     |
| `get_entity_focus_context`       | Reads the entities in `nodeRefs` and their relationships, field sources, derivations, capabilities, and fulfillment pairs.                                                                                                                                 |
| `get_relationship_focus_context` | Reads the relationship identified by `edgeRef`, its endpoints, and available operations.                                                                                                                                                                   |
| `get_gap_slot_context`           | Reads the original step and suggested operations for the gap identified by `flowId`, `stepSequence`, `entityId`, and `kind`.                                                                                                                               |
| `get_story_review_context`       | Takes `flowId` and `comments` and reads the associated steps, fields, rules, dependencies, and narration.                                                                                                                                                  |
| `search_model_entities`          | Matches `query` against key, name, or label and filters by `category`, `kind` or `contextRef`. Returns compact records with UUIDs and the total before truncation; `limit` defaults to 20 and is capped at 100.                                            |
| `get_domain_model`               | Returns entities, relationships, rules, and stories. With `contextRef`, it retains whole stories whose primary context matches or whose steps reference an entity in that context. Omit collections with `includeRules: false` or `includeStories: false`. |
| `get_model_history`              | Returns recent operator transactions for this session, newest first (`limit` defaults to 20, max 100). Set `includeBaselineDiff: true` for a model diff; the diff is `null` if there is no session baseline. Does not read Git history.                    |

### 2. Model Diagnostics & API Previews (Read-Only)

| Tool                          | Purpose                                                                                                                                                                                                                                                                                              |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `inspect_context_map`         | Reads the business context map and dependencies between contexts. Edges point to providers, not to deployment units.                                                                                                                                                                                 |
| `inspect_fulfillment_request` | Inspects a request's deadlines, paired confirmations, breach remediation chains, and breach rules.                                                                                                                                                                                                   |
| `get_aggregate_tree`          | List aggregate paths, write roles and ownership for a domain.                                                                                                                                                                                                                                        |
| `list_domain_stories`         | Read lifecycle steps, optionally filtered by `contextRef`.                                                                                                                                                                                                                                           |
| `match_business_archetype`    | Matches a business description against standard fulfillment patterns and their typical assumptions.                                                                                                                                                                                                  |
| `inspect_story`               | Without a `storyId`, lists story summaries, the fork tree, and issue counts. With an ID, returns the authored story, resolved steps and fixtures, and diagnostics. Set `includeResolvedSteps: false` or `includeDrift: false` to skip those computations.                                            |
| `evaluate_rule_or_scenario`   | Use `mode: 'rule'` and `ruleId` for the rule AST and input references. Pass `inputs` keyed by rule binding alias to evaluate it, and `asOf` if the rule binds a business clock. With `mode: 'scenario'`, pass only `storyId` to rehearse it in memory and inspect per-step rule outcomes and values. |
| `scan_model_health`           | Checks responsibilities, breach remedies, subject matter, and cross-contract collaboration without blocking saving or delivery.                                                                                                                                                                      |
| `run_sensors`                 | Runs consistency and key-data sensors. Omit `scope` or pass `null` to check the whole model; pass an independent context UUID to scope the run. Set `includeKeyDataDetails: true` for the same run's unresolved decisions and derivation details.                                                    |
| `run_stage_gate`              | Evaluates the saved model against the `api` stage gate.                                                                                                                                                                                                                                              |
| `get_api_diff`                | Compares live API projections against the session baseline. Pass `proposedPatches` to simulate changes, or set `refreshSensors: true` to refresh diagnostics first. Neither option edits the model or accepts a baseline.                                                                            |
| `get_api_topology`            | Reads the context ownership, business routes, and dependencies of selected APIs, not the business context map.                                                                                                                                                                                       |
| `get_api_network_next_hops`   | Finds entrypoints by `roleRef`; add a `routeId` for navigation links and action metadata.                                                                                                                                                                                                            |
| `preview_openapi_contract`    | Projects the OpenAPI 3.1 contract in memory without writing release artifacts.                                                                                                                                                                                                                       |

### 3. Guarded Model Mutation Operators (Write)

| Category                             | Tools                                                                                                                                                                                                                                                                                                          |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Model growth                         | `grow_domain`, `grow_contract`, `grow_fulfillment`                                                                                                                                                                                                                                                             |
| Batch edits                          | `upsert_entities`, `upsert_relationships`, `delete_relationships`, `upsert_stories`, `delete_stories`, `mutate_rules`                                                                                                                                                                                          |
| **Entities & Relationships**         | `create_entities`, `batch_add_evidence_stubs`, `update_entity`, `rename_entity`, `rename_relationship`, `delete_entities`, `create_relationship`, `sign_contract`, `delete_relationship`, `set_relationship_flow`, `update_relationship_cardinality`, `link_cross_context_evidence`, `identify_subject_matter` |
| **Responsibilities, Roles & Pairs**  | `rebind_responsible_role`, `expand_context_role`, `split_evidence_to_pair`, `promote_evidence_to_confirmation`, `link_channel_response`, `bind_party_role`, `bind_boundary_role`, `assign_fulfillment_context`, `roleify_and_invert_dependency`                                                                |
| **Attributes, Capabilities & Rules** | `add_attribute`, `update_attribute`, `remove_attribute`, `define_role_capability`, `remove_role_capability`, `bind_key_data_source`, `create_rule`, `update_rule`, `delete_rule`, `record_breach_outcome`                                                                                                      |
| **Story Review**                     | `record_assumptions`, `resolve_assumptions`, `upsert_dispute_playbacks`, `spawn_variation_story`                                                                                                                                                                                                               |
| **Stories & Scenarios**              | `create_story`, `fork_story`, `upsert_story_step`, `reorder_story_steps`, `remove_story_step`, `replace_story`, `delete_story`, `upsert_read_story`, `upsert_domain_story`, `delete_domain_story`, `upsert_journey`, `delete_journey`                                                                          |
| **Contexts & Model Metadata**        | `create_contract_context`, `set_context_roots`, `update_model_manifest`                                                                                                                                                                                                                                        |

Use `sign_contract` with `proposalRef` and `contractRef` to link a terminal proposal to its contract. `create_relationship` creates references and role-playing edges. Use `record_breach_outcome` to create a remedy or `set_relationship_flow` to classify an existing relationship.

## Architectural & Safety Rules

- **Local Transport**: The desktop listens only on `127.0.0.1` with a per-launch Bearer token. Streamable HTTP clients connect directly; stdio-only clients use `headless.js --mcp-stdio` as a proxy. ACP credentials are scoped to the owning editor.
- **Typed Writes Only**: Submit model changes through MCP operators, not raw file edits or JSON Patch requests. The host checks the model snapshot, runs the operator, then generates reversible patches for review. `get_api_diff` can still simulate `proposedPatches` without changing the model.
- **Non-Idempotent Writes**: Write tools carry `destructiveHint: true` and `idempotentHint: false`. After a timeout, call `get_domain_model` first to check current state before retrying.
- **Read-only previews**: `get_api_diff` and `preview_openapi_contract` are read-only previews; desktop saves and `evidence export --watch` sync release contracts and acceptance files (native, Bruno and index); `pnpm evidence export` performs an explicit export. Use `pnpm evidence test` to check your running service.
