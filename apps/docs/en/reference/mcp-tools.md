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

## Recovering from rejected calls

When `isError` is `true`, read the `code`, `reason`, optional `target`, and suggested `actions` in `structuredContent.error`. For a missing relationship, look up the actual ID rather than changing an update into a create. Ask the user for required approvals and reconcile uncertain writes before retrying. The built-in assistant blocks a third equivalent failed attempt in the same turn. Obtain new evidence or correct the arguments before proceeding.

## Tool Catalog

### 1. Canvas, Model & Session (Read-Only)

| Tool                             | Purpose                                                                                                                                                                                                                                                                                 |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `get_app_state`                  | Confirms the open workspace, canvas selection, sensor status, and MCP connections.                                                                                                                                                                                                      |
| `get_canvas_screenshot`          | Renders a 1:1 PNG of the canvas or target node without editor chrome.                                                                                                                                                                                                                   |
| `get_modeling_bootstrap_context` | Current focus, entity, rule and story summaries, and optional matching against a business brief.                                                                                                                                                                                        |
| `get_focus_context`              | Current selection or an explicit target.                                                                                                                                                                                                                                                |
| `search_model_entities`          | Matches `query` against key, name, or label and filters by `category`, `kind` or `contextRef`. Returns compact records with UUIDs and the total before truncation; `limit` defaults to 20 and is capped at 100.                                                                         |
| `get_domain_model`               | Returns entities, relationships, rules, and stories. With `contextRef`, it retains whole stories whose primary context matches or whose steps reference an entity in that context. Omit collections with `includeRules: false` or `includeStories: false`.                              |
| `get_model_history`              | Returns recent operator transactions for this session, newest first (`limit` defaults to 20, max 100). Set `includeBaselineDiff: true` for a model diff; the diff is `null` if there is no session baseline. Does not read Git history.                                                 |
| `get_model_operation`            | Checks workspace MCP write outcomes. Pass `operationId` to look up a specific write, or omit it to list recent operations awaiting confirmation. A committed outcome has durable evidence. Unknown means neither success nor failure; do not replay. Records are retained for 24 hours. |

### 2. Model Diagnostics & API Previews (Read-Only)

| Tool                          | Purpose                                                                                                                                                                                                                                                                                                                  |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `inspect_context_map`         | Reads the business context map and dependencies between contexts. Edges point to providers, not to deployment units.                                                                                                                                                                                                     |
| `inspect_fulfillment_request` | Inspects a request's deadlines, paired confirmations, breach remediation chains, and breach rules.                                                                                                                                                                                                                       |
| `get_aggregate_tree`          | List aggregate paths, write roles and ownership for a domain.                                                                                                                                                                                                                                                            |
| `list_domain_stories`         | Read lifecycle steps, optionally filtered by `contextRef`.                                                                                                                                                                                                                                                               |
| `get_implementation_context`  | Find capabilities and tasks by slice key, operation, flow and occurrence, or obligation. Use `frontend` for field ownership, role-specific readable results and next actions, `backend` for service rules, `testing` for HTTP obligations, and `full` for the complete card.                                             |
| `match_business_archetype`    | Suggests built-in business archetypes and fulfillment patterns from a description, with evidence and open questions.                                                                                                                                                                                                     |
| `search_model_flows`          | Finds business stories, branches, journeys, domain stories and read stories by title, stable ID, keyword, owning context or related story. Returns bounded candidates without rehearsal or delivery compilation.                                                                                                         |
| `inspect_story`               | Reads a candidate by `storyId` and `type`. Domain stories and read stories return the authored record; story and journey reads can resolve steps. Still supports ID-only lookup and the original directory without an ID.                                                                                                |
| `evaluate_rule_or_scenario`   | Use `mode: 'rule'` and `ruleId` for the rule AST and input references. Pass `inputs` keyed by rule binding alias to evaluate it, and `asOf` if the rule binds a business clock. With `mode: 'scenario'`, pass only `storyId` to rehearse it in memory and inspect per-step rule outcomes and values.                     |
| `scan_model_health`           | Checks responsibilities, breach remedies, subject matter, and cross-contract collaboration without blocking saving or delivery.                                                                                                                                                                                          |
| `run_sensors`                 | Runs consistency and key-data sensors. Omit `scope` or pass `null` to check the whole model; pass an independent context key or UUID to scope the run. Set `includeKeyDataDetails: true` for unresolved decisions and derivation details, or pass only the current write's `receiptId` to recheck without another write. |
| `run_stage_gate`              | Evaluates the saved model against the `api` stage gate.                                                                                                                                                                                                                                                                  |
| `get_api_diff`                | Compares live API projections against the session baseline. Pass `proposedPatches` to simulate changes, or set `refreshSensors: true` to refresh diagnostics first. Neither option edits the model or accepts a baseline.                                                                                                |
| `get_api_topology`            | Reads the context ownership, business routes, and dependencies of selected APIs, not the business context map.                                                                                                                                                                                                           |
| `get_api_network_next_hops`   | Finds entrypoints by `roleRef`; add a `routeId` for navigation links and action metadata.                                                                                                                                                                                                                                |
| `preview_flow_rename`         | Previews a title or technical ID change for an explicitly typed source, returning exact field paths and a `previewRevision`.                                                                                                                                                                                             |
| `preflight_model_operator`    | Checks an `operator` and its normal `input` against the current model. Returns the first blocker with available field paths, candidates or review requirements. It neither writes nor grants approval. Submission validates again.                                                                                       |
| `preview_openapi_contract`    | Projects the OpenAPI 3.1 contract in memory without writing release artifacts.                                                                                                                                                                                                                                           |

#### Record fulfillment in an existing story

For a selected document, `get_focus_context` returns `storyCandidates` with the stories and steps that reference it. Pass a candidate's `read.arguments` to `inspect_story`. A document may occur in multiple transactions. Check the step and parties before editing. To update an existing entity, pass its original business key or UUID in `entities[].ref` to `upsert_entities`.

When adding an earlier event, call `inspect_story` with `{"type":"story","storyId":"payment","reviewFrom":"2026-05-01T00:00:00+08:00"}`. `timeReview.atOrAfter` lists local steps at or after that instant and `undatedStepIds` lists steps with no timestamp. The tool returns the whole story for review. If only the month is known, the start of the month can serve as a search boundary. The event date remains unconfirmed.

A `storyFollowUp` in the `grow_fulfillment` receipt identifies new evidence missing from existing stories. When the user requests a story update and the fulfillment facts are available, use `storyId` and `steps.upsert` with `upsert_stories`. Check that write's receipt for replay results. Keep supporting documents as trace evidence. Passing model checks alone does not demonstrate that the new steps ran.

#### Find a story or journey by business name

- If you only know the title, call `search_model_flows`, for example with `{"query":"财务核算全程","type":"journey"}`. Omit `type` if unsure. Narrow the search with `contextRef` (context business key or UUID). Journeys are scoped by their root story's context.
- If you know the stable ID, use `{"type":"journey","id":"finance-flow"}` for exact lookup. Do not combine `id` and `query`; a missing ID never falls back to a similar record. Use `{"relatedStoryId":"payment","limit":10}` to find branches, dependent stories, and related journeys without expanding a rehearsal.
- `status` is `exact` for one exact match and `ambiguous` for multiple exact matches. On no exact hit, `suggestions` lists keyword or similar matches with fields and reasons. Omit `query` and `id` for a `directory`. If there are no matches, check the scope. Follow `next` when present to open the directory or context map.
- Results include `total`, `truncated` and `candidates`. Each page returns up to 20 by default, or up to 100 if requested. Narrow the query or follow `next` if more candidates remain. Restart from the first page after a model revision or query change; do not assume the first candidate or page is unique. Fork anchors and journey associations come from authored references and are not rehearsal results.
- Follow a candidate's `read` arguments to read it exactly, e.g. `inspect_story` with `{"type":"journey","storyId":"finance-flow","includeResolvedSteps":false,"includeDrift":false}`. Supported types are `story`, `journey`, `domainStory` and `readStory`. Enable `includeResolvedSteps` to expand a story or journey, or `includeDrift` for story diagnostics. Discovery locates records; it does not authorize changes.

For a directed edit in the built-in assistant, specify the type, full name or ID, and allowed fields in the current instruction. Resolve ambiguity first: neither focus nor a lookup grants permission. To change only a description, pass `{"descriptions":[{"type":"journey","id":"finance-flow","description":"Review does not recognize revenue again."}]}` to `upsert_stories`. Use the record's own `type`; `description: null` clears the description. Commit checks the revision and actual differences. Name all intended targets explicitly and submit them together.

### 3. Guarded Model Mutation Operators (Write)

| Purpose                       | Tools                                                                                                                             |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Model growth                  | `grow_domain`, `grow_contract`, `grow_fulfillment`, `trace_evidence`                                                              |
| Objects and relationships     | `upsert_entities`, `delete_entities`, `upsert_relationships`, `delete_relationships`                                              |
| Stories and rules             | `upsert_stories`, `delete_stories`, `rename_flow`, `mutate_rules`                                                                 |
| Model information             | `update_model_manifest`                                                                                                           |
| Business review and variation | `record_assumptions`, `resolve_assumptions`, `upsert_dispute_playbacks`, `spawn_variation_story`, `roleify_and_invert_dependency` |

Entity references accept a business key or a UUID. The saved model stores UUIDs. Omit `target` or pass `null` to `get_focus_context` for the current focus. For an explicit target, set `target.kind` to `entities`, `relationship`, `gap_slot`, or `story_review`, with `nodeRefs`, `edgeRef`, `gapSlotFocus`, or `storyReviewFocus` respectively. For example: `{"target":{"kind":"entities","nodeRefs":["contract.procurement"]}}`.

Use `grow_contract` to establish a contract and its channel. `signedFromProposalRef` connects the final proposal to the agreement. In `grow_fulfillment`, draft the `result` before the `request` for embedded pairs. When `result.kind` is `confirmation`, omit `request.responsibleRoleRef` to infer the other party from the root contract. A `proof_role` result still requires an explicit request role. Use `breachOutcomes` to attach a remedy to a normal `requestRef`.

Use `trace_evidence` to add requests, earlier confirmations, supporting records, boundary capabilities, and field sources. `supportingEvidences[].anchorRef` overrides the default anchor per item, and `completionRules` attaches completion decisions to requests. An explicit reference involving a new supporting record suppresses its automatic anchor link; when you need both links, include the anchor's reference in top-level `tracesTo`.

Use `grow_domain` for a self-hosted aggregate. Save stories, examples, journeys, assumptions, and dispute playbacks with `upsert_stories`. If the first story uses a Thing anchored by the contract or channel, seed it in `fixtures` and reference the fixture ID in the relevant step's `basedOn`. These five writes return a `sensorBlockers` summary.

When `upsert_stories` rejects an invalid example field, check `error.code` and `error.target.path` in the structured result. For example, `story.value` can point to `values.signed_at`. The story and revision stay unchanged. For a step's occurrence time, use `asOf` instead of adding an undeclared attribute to `values`.

To change a display title without changing its ID, call `preview_flow_rename` with `{ "rename": { "source": { "kind": "journey", "id": "finance" }, "mode": "title", "newTitle": "Finance journey" } }`. Use `mode: "id"` and `newId` only when migrating the technical ID. Review and confirm the impact, then pass the returned `rename` and `previewRevision` unchanged to `rename_flow`. Preview again if the model changes. One undo restores the model changes. External links, scripts, integrations, and previously produced files are not migrated.

Pass arrays to general edits. For example, this call renames one entity and updates its notes in a single transaction.

```json
{ "entities": [{ "ref": "proposal.subscription", "label": "Annual Subscription Quote", "notes": "Price reflects annual billing." }] }
```

## Matching a business brief {#business-pattern-matching}

Use `get_modeling_bootstrap_context` to check a brief against the current workspace or `match_business_archetype` to match the same brief independently of the workspace. Both calls are read-only. For example, these are the parameters for two MCP `tools/call` requests with the same material.

```json
{ "name": "get_modeling_bootstrap_context", "arguments": { "businessBrief": "先询价租设备，按月结算用量，退租检查后退押金" } }
```

```json
{ "name": "match_business_archetype", "arguments": { "summary": "先询价租设备，按月结算用量，退租检查后退押金" } }
```

With a brief, both responses return the same matching fields at the top level, including `matchVersion: 2`, `catalogVersion: 1`, and the trimmed `businessBrief`. `matches` lists up to three archetypes with `archetypeId`, `title`, `spine` and `assumption`. The original `matches[].example` key is deprecated and retained in version 2 for compatibility. Use `archetypeId` as the stable identifier. `patterns` lists up to six fulfillment patterns, each with a `patternId`, `title`, `spine`, possible `roles` and `questions`. Both lists include `source: "builtin"`, the phrases that matched in `evidence`, and a `reason`. The top-level `questions` covers indirect signals, conflicts in the brief, and gaps to check.

Bootstrap also returns `focus` and `model` with summaries of existing entities, rules and stories. `model.briefMentions` lists IDs of entities and rules mentioned in the text, including rules attached to the mentioned entities. Use these as leads to confirm against the model. Omit `businessBrief` or pass `null` to get only `focus` and `model` without `briefMentions`. Standalone matching requires `summary`. Both tools reject empty or whitespace-only strings. A valid brief with no hits still returns empty candidate arrays and you can draft from the material.

Before writing, reuse existing objects by business key or UUID and check existing rules. Follow explicit material and confirmed facts when a candidate conflicts with them. If the material conflicts with an existing rule or fact, explain the disagreement and leave the model as it is until the user confirms which applies. Record unresolved choices as reviewable assumptions. Specific prices, deadlines, parties, responsibilities, and acceptance outcomes require business evidence.

## Architectural & Safety Rules

- **Local Transport**: The desktop listens only on `127.0.0.1` with a per-launch Bearer token. Streamable HTTP clients connect directly; stdio-only clients use `evidence mcp --stdio --bridge` as a proxy. ACP credentials are scoped to the owning editor.
- **Typed Writes Only**: Submit model changes through MCP operators, not raw file edits or JSON Patch requests. The host checks the model snapshot, runs the operator, then generates reversible patches for review. `get_api_diff` can still simulate `proposedPatches` without changing the model.
- **Non-Idempotent Writes**: Write tools carry `destructiveHint: true` and `idempotentHint: false`. After a timeout, call `get_domain_model` first to check current state before retrying.
- **Queries and previews are read-only**. `get_implementation_context` queries the captured revision. `get_api_diff` and `preview_openapi_contract` provide previews and diagnostics. Desktop saves and `evidence export --watch` sync the release, implementation plan, and acceptance assets. Use `pnpm evidence export` to publish explicitly, then follow the offline handoff or verification links from `.evidence/INDEX.md`.
