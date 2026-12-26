# Changelog

All notable user-facing changes to **Evidence** are documented in this file.

This project adheres to [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).
Released desktop installers, SHA-256 checksums, and tag release notes are published on [GitHub Releases](https://github.com/JayClock/Evidence/releases).

## [Unreleased]

### Breaking changes

- Evidence now runs Pi as its only built-in modeling assistant. External ACP assistants, the ACP registry, and `evidence acp --stdio` have been removed. Select a model in AI Model Service for workbench chats, use `evidence agent` for terminal chats, or [connect an external MCP client](apps/docs/en/how-to/ai-and-mcp.md) to use Evidence tools outside the workbench. App-server clients must [upgrade to protocol 4.0](apps/docs/en/reference/cli.md#app-server-protocol), stop calling `agent.configure`, and read the simplified agent state.

- Published HTTP plans replace `data.exampleValues` with `data.examples` and explicit step references. [Update readers](apps/docs/en/libraries/evidence-acceptance.md) to locate each call by flow and occurrence. Run a full `evidence export` and `evidence export --verify` even if development outputs are disabled.

- Evidence now verifies service behavior over HTTP. Built-in UI acceptance, its binding templates, browser runner, CI jobs and reports have been removed. Story steps reject `observations`. Hand these requirements to the product team by story and step, then obtain approval before changing model sources. Keep read permissions and expected results in the model. Upgrade CLI, desktop and CI together and follow the [workspace migration and rollback guide](apps/docs/en/reference/workspace-layout.md#migrate-an-existing-workspace).
- `client` remains a frontend integration responsibility. Only service and verification tasks reference HTTP obligations. Update readers of implementation plans, manifests and impact reports, then regenerate and verify the full publication.

- Attribute `source.kind` now accepts `fact`, `reference`, and `capability-output`. Migrate saved models before opening them with this version. For MCP `bind_key_data_source`, use the same values in `decision.source`. Traceability reports now use `sourceKind: "reference"` for direct references. See the [attribute source migration](#attribute-source-migration).
- Collection reads now return strict `*Summary` records. Fetch `_links.self` for omitted details. Regenerate clients to pick up field titles, numeric bounds derived from CEL and literal numeric defaults. JavaScript safe-integer limits no longer appear as business constraints.
- `evidence export` and `--openapi` now publish and verify `stories/story.md` and `stories/journeys.md`. Move hand-edited reports out of those paths before regenerating. Direct journey links replace folded prerequisite summaries.
- Arazzo export has been removed. Run `evidence export` to replace old acceptance trees. Use the native suite for execution and Bruno for interactive HTTP checks, including embedded summary validation.

- Regenerate API clients and acceptance suites with `evidence export`. OpenAPI 3.1 now uses standard tags and JSON Schema keywords throughout. Integer inputs must be JSON numbers in the safe integer range. Byte strings declare `contentEncoding: base64`, and money objects accept only `minorUnits` and `currency`.
- Bearer authentication is the default. Gateways that forward role and actor headers must set `delivery.auth.scheme` to `header`. When idempotency keys are enabled, a payload mismatch now defaults to HTTP 422.
- `GET /` and collection reads alongside top-level creation routes are enabled by default. Clients can follow HAL links for role-specific actions, offset pagination and asynchronous status. Use OpenAPI for methods and form fields. The old affordance field metadata and Redoc extensions have been removed.
- HTTP errors now use RFC 9457 `application/problem+json`. Replace `ErrorResponse` with `ProblemDetails`, display `detail` and map `errors[].pointer` to form fields. Unsupported methods on known resources return 405 with `Allow`. See the [migration guide](docs/api-projection.md#client-migration).

### Added

- [Sign in to ChatGPT, GitHub Copilot or Kimi Code](apps/docs/en/how-to/ai-and-mcp.md) from AI Model Service to use a subscription with Pi. Signing out or losing authorization won't switch you to separately billed API keys.
- The [desktop dashboard](apps/docs/en/guide/first-model.md) previews local business matches, supporting phrases and questions. Start from a complete offline template, adapt an archetype outline, or combine fulfillment patterns. A quotation alone no longer suggests a goods procurement project.
- Both modeling MCP tools now return [explainable built-in suggestions](apps/docs/en/reference/mcp-tools.md) with `matchVersion: 2`. Use `matches[].archetypeId` and `patterns[].patternId` for identity. The deprecated `example` field remains available throughout v2. Rankings can change. See the [migration table and offline comparison](docs/internal/business-patterns.md) before updating strict readers.

- Choose [TypeScript declarations, local HTTP replay or MSW handlers](apps/docs/en/guide/examples.md#procurement-with-typescript-http-and-msw) under `delivery.development`. Start a published flow with `evidence mock --flow <id>`. Service acceptance rejects responses marked `X-Evidence-Mock: 1`.

- Rebuild delivery Markdown offline from published JSON using `evidence render --workspace <dir>`. `.evidence/markdown.json` records scope and input digests, and `.evidence/stories/stories.json` carries story and journey results. Add `--report <stage>` to render a saved, redacted report without rerunning verification.

- Business fixtures now issue preflight GETs. The native runner and Bruno check missing resources, disabled methods, authentication and conditional reads. Ensure the target has the fixture data before running acceptance.
- Model aggregate lifecycles in `domain-stories/`, select nested write routes and reference them from journeys. Each aggregate uses a shared strong ETag, owner roles and transactional CEL checks. The [publishing example](examples/column-subscription/README.md) exercises publication through subscription.
- Open a domain from its canvas title to inspect the aggregate tree and debug writes. MCP supports `get_aggregate_tree`, `list_domain_stories`, `upsert_domain_story` and `delete_domain_story`.

- `delivery/release/interaction-map.json` lists role capabilities, entry relations, state-specific HAL links, Mermaid diagrams and categories for all 19 problem codes. Story and journey reports link each bound step to its OpenAPI operation and show its business relations.

- **Cross-contract role-playing (`plays_role`) in Story & Canvas**: Project both party roles (`Party -> role.party`) and evidence roles (`Evidence -> role.evidence`, `viaRole`) into `flowStoryProjector`, desktop story drawer, canvas callouts, and CLI `story` output, with causal-direction edge highlighting (`party_link`, `roleify_link`).
- **Desktop AI Modeling Workbench**: Draft models from source text using built-in Pi (remote providers or keyless local OpenAI-compatible endpoints such as Ollama), with turn-level Keep (`Cmd/Ctrl+Enter`) and Revert (`Cmd/Ctrl+Backspace`) review.
- **What-If Breach Simulation & Continuation**: Pause business flows at any fulfillment request to evaluate five local exception hypotheses, observe downstream frozen steps, replay pre-modeled remedy branches, or draft new branches with AI.
- **OpenAPI 3.1 Projection & Dual-Gate HTTP Acceptance**: Export aggregate, per-context, and deployment-unit OpenAPI contracts alongside black-box HTTP acceptance suites supporting `regression` and `dod` gates, `--scope`, `--stub-map`, and `oasdiff` contract compatibility diffing.
- **Opt-in OTLP / Langfuse Observability & Promptfoo Evals**: Trace `invoke_agent evidence-pi` turns and `execute_tool` spans, attribute implicit review feedback (`reject_patch`, `undo_ai_write`, `overwrite_ai_write`, `retry_turn`), and import candidate traces into Promptfoo suites (`evals:regression`, `evals:capability`, `evals:ablation`, `evals:matrix`).
- **Bilingual Documentation & Community Standards**: Added Chinese/English `README`s, contributor guides, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`, Issue/PR templates, and a bilingual VitePress handbook (`apps/docs/`).

### Changed

- Standardized the project name to **Evidence** and workspace imports to `@evidence/*` (for example, `@evidence/schema`). CLI commands and desktop installer identifiers are unchanged.
- Standardized methodology terminology to **履约建模法** (Fulfillment Modeling) across schemas, diagnostics, templates, and the seven graded example workspaces.

---

## Attribute source migration

Run this from the workspace that holds your `.evidence/` model. The command updates only `attributes[].source.kind` in entity files and preserves references and capability bindings.

```sh
node --input-type=module - .evidence/model/entities/*.json <<'NODE'
import { readFileSync, writeFileSync } from 'node:fs';

const replacements = new Map([
  ['request-input', 'fact'],
  ['result-fact', 'fact'],
  ['contract-term', 'reference'],
  ['domain-source', 'reference'],
  ['preceding-evidence', 'reference'],
]);

for (const file of process.argv.slice(2)) {
  const entity = JSON.parse(readFileSync(file, 'utf8'));
  let changed = false;
  for (const { source } of entity.attributes ?? []) {
    const kind = replacements.get(source?.kind);
    if (kind === undefined) continue;
    source.kind = kind;
    changed = true;
  }
  if (changed) writeFileSync(file, JSON.stringify(entity, null, 2) + '\n');
}
NODE
```

`fact` is valid on fulfillment requests, fulfillment confirmations, and other evidence. If an old draft declared a fact source on a contract term, remove the source so the term is recorded by the contract itself. Run `evidence check` and `evidence export` after migration.

## Release Process

Preview the next desktop release version, tag (`vX.Y.Z`), and generated changelog entry locally with:

```sh
pnpm release:desktop:dry-run
```

Nx generates release notes from Conventional Commits into `apps/desktop/CHANGELOG.md`, and [`.github/workflows/release-desktop.yml`](.github/workflows/release-desktop.yml) attaches matching notes and installers to GitHub Releases. See [`nx.json`](nx.json) and [the desktop release workflow](.agents/skills/desktop-release/SKILL.md) for details.
