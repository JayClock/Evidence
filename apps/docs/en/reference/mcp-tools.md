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

When a workspace is open in the desktop workbench, built-in Pi, ACP CLIs, and external MCP clients (Cursor, Claude Desktop) share the exact same MCP tool surface. Call `tools/list` to inspect live schemas, call `get_app_state` only when you need to confirm the workspace. Read the selection directly with `get_focus_context`.

## Tool Catalog

### 1. Canvas, Model & Session (Read-Only)

| Tool                             | Purpose                                                                                                                                                                                                                                                    |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_app_state`                  | Confirms the open workspace, canvas selection, sensor status, and MCP connections.                                                                                                                                                                         |
| `get_canvas_screenshot`          | Renders a 1:1 PNG of the canvas or target node without editor chrome.                                                                                                                                                                                      |
| `get_modeling_bootstrap_context` | Selection, model summary and optional business-pattern matches.                                                                                                                                                                                            |
| `get_focus_context`              | Current selection or an explicit target.                                                                                                                                                                                                                   |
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
| `get_implementation_context`  | Find capabilities and tasks by slice key, operation, flow and occurrence, or obligation. Use `frontend` for interactions, `backend` for service rules, `testing` for acceptance obligations, and `full` for the complete card.                                                                       |
| `match_business_archetype`    | Matches a business description against standard fulfillment patterns and their typical assumptions.                                                                                                                                                                                                  |
| `inspect_story`               | Without a `storyId`, lists story summaries, the fork tree, and issue counts. With an ID, returns the authored story, resolved steps and fixtures, and diagnostics. Set `includeResolvedSteps: false` or `includeDrift: false` to skip those computations.                                            |
| `evaluate_rule_or_scenario`   | Use `mode: 'rule'` and `ruleId` for the rule AST and input references. Pass `inputs` keyed by rule binding alias to evaluate it, and `asOf` if the rule binds a business clock. With `mode: 'scenario'`, pass only `storyId` to rehearse it in memory and inspect per-step rule outcomes and values. |
| `scan_model_health`           | Checks responsibilities, breach remedies, subject matter, and cross-contract collaboration without blocking saving or delivery.                                                                                                                                                                      |
| `run_sensors`                 | Runs consistency and key-data sensors. Omit `scope` or pass `null` to check the whole model; pass an independent context key or UUID to scope the run. Set `includeKeyDataDetails: true` for the same run's unresolved decisions and derivation details.                                             |
| `run_stage_gate`              | Evaluates the saved model against the `api` stage gate.                                                                                                                                                                                                                                              |
| `get_api_diff`                | Compares live API projections against the session baseline. Pass `proposedPatches` to simulate changes, or set `refreshSensors: true` to refresh diagnostics first. Neither option edits the model or accepts a baseline.                                                                            |
| `get_api_topology`            | Reads the context ownership, business routes, and dependencies of selected APIs, not the business context map.                                                                                                                                                                                       |
| `get_api_network_next_hops`   | Finds entrypoints by `roleRef`; add a `routeId` for navigation links and action metadata.                                                                                                                                                                                                            |
| `preview_openapi_contract`    | Projects the OpenAPI 3.1 contract in memory without writing release artifacts.                                                                                                                                                                                                                       |

### 3. Guarded Model Mutation Operators (Write)

| Purpose                       | Tools                                                                                                                             |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Model growth                  | `grow_domain`, `grow_contract`, `grow_fulfillment`, `trace_evidence`                                                              |
| Objects and relationships     | `upsert_entities`, `delete_entities`, `upsert_relationships`, `delete_relationships`                                              |
| Stories and rules             | `upsert_stories`, `delete_stories`, `mutate_rules`                                                                                |
| Model information             | `update_model_manifest`                                                                                                           |
| Business review and variation | `record_assumptions`, `resolve_assumptions`, `upsert_dispute_playbacks`, `spawn_variation_story`, `roleify_and_invert_dependency` |

Entity references accept a business key or a UUID. The saved model stores UUIDs. Use `get_modeling_bootstrap_context` with `businessBrief` to read the selection, a compact model index, and matching patterns. Omit `target` or pass `null` to `get_focus_context` for the current focus. For an explicit target, set `target.kind` to `entities`, `relationship`, `gap_slot`, or `story_review`, with `nodeRefs`, `edgeRef`, `gapSlotFocus`, or `storyReviewFocus` respectively. For example: `{"target":{"kind":"entities","nodeRefs":["contract.procurement"]}}`.

Use `grow_contract` to establish a contract and its channel. `signedFromProposalRef` connects the final proposal to the agreement. In `grow_fulfillment`, draft the `result` before the `request` for embedded pairs. When `result.kind` is `confirmation`, omit `request.responsibleRoleRef` to infer the other party from the root contract. A `proof_role` result still requires an explicit request role. Use `breachOutcomes` to attach a remedy to a normal `requestRef`.

Use `trace_evidence` to add requests, earlier confirmations, supporting records, boundary capabilities, and field sources. `supportingEvidences[].anchorRef` overrides the default anchor per item, and `completionRules` attaches completion decisions to requests. An explicit reference involving a new supporting record suppresses its automatic anchor link; when you need both links, include the anchor's reference in top-level `tracesTo`.

Use `grow_domain` for a self-hosted aggregate. Save stories, examples, journeys, assumptions, and dispute playbacks with `upsert_stories`. If the first story uses a Thing anchored by the contract or channel, seed it in `fixtures` and reference the fixture ID in the relevant step's `basedOn`. These five writes return a `sensorBlockers` summary.

Pass arrays to general edits. For example, this call renames one entity and updates its notes in a single transaction.

```json
{ "entities": [{ "ref": "proposal.subscription", "label": "Annual Subscription Quote", "notes": "Price reflects annual billing." }] }
```

## Architectural & Safety Rules

- **Local Transport**: The desktop listens only on `127.0.0.1` with a per-launch Bearer token. Streamable HTTP clients connect directly; stdio-only clients use `evidence mcp --stdio --bridge` as a proxy. ACP credentials are scoped to the owning editor.
- **Typed Writes Only**: Submit model changes through MCP operators, not raw file edits or JSON Patch requests. The host checks the model snapshot, runs the operator, then generates reversible patches for review. `get_api_diff` can still simulate `proposedPatches` without changing the model.
- **Non-Idempotent Writes**: Write tools carry `destructiveHint: true` and `idempotentHint: false`. After a timeout, call `get_domain_model` first to check current state before retrying.
- **Queries and previews are read-only**. `get_implementation_context` queries the captured revision. `get_api_diff` and `preview_openapi_contract` provide previews and diagnostics. Desktop saves and `evidence export --watch` sync the release, implementation plan, and acceptance assets. Use `pnpm evidence export` to publish explicitly, then follow the offline handoff or verification links from `.evidence/INDEX.md`.
