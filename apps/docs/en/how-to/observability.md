---
title: Trace Modeling Turns with OTLP & Langfuse
description: Enable opt-in OTLP/Langfuse tracing for Pi modeling turns, inspect span attributes and sensor loops, and import feedback traces into Promptfoo evals.
docType: how-to
nxProjects:
  - evidence-agent
  - evidence-evals
nxTargets:
  - evidence-agent:test
  - evidence-evals:test
covers:
  - libs/evidence-evals/src/sync/importFromLangfuse.ts
---

# Trace Modeling Turns with OTLP & Langfuse

Telemetry for the built-in Pi runtime is **disabled by default**. When you need to inspect token usage, MCP tool latencies, repeated sensor loops, or turn human review rejections into Promptfoo test candidates, opt in via environment variables before starting the workbench. External ACP CLIs use their own telemetry configurations.

## Step 1: Configure an Exporter Before Launching

Set one of the following configurations in the **same shell session** that starts `pnpm desktop`:

### Option A: Local OTLP/HTTP Collector

```sh
export EVIDENCE_OTEL_ENDPOINT=http://127.0.0.1:4318/v1/traces
pnpm desktop
```

Optionally pass `EVIDENCE_OTEL_HEADERS` (comma-separated `Key=Value` pairs; percent-encode commas or `%` inside values).

### Option B: Langfuse (Cloud or Self-Hosted)

```sh
export LANGFUSE_PUBLIC_KEY=pk-lf-...
export LANGFUSE_SECRET_KEY=sk-lf-...
export LANGFUSE_BASE_URL=https://cloud.langfuse.com   # replace for self-hosted instances
pnpm desktop
```

Evidence exports OTLP/HTTP protobuf traces to `${LANGFUSE_BASE_URL}/api/public/otel/v1/traces` with Basic auth. When both are set, an explicit `EVIDENCE_OTEL_ENDPOINT` takes precedence.

## Step 2: Trace Hierarchy & Key Attributes

Filter sessions by `gen_ai.conversation.id` and individual turns by `evidence.turn.id`:

- **Root Span (`invoke_agent evidence-pi`)**: Records model ID, system prompt SHA-256 hash, stop reason, and total input/output tokens (including cache read/write). Langfuse maps this span to a generation for cost tracking.
- **Child Spans (`execute_tool <tool_name>`)**: Record each MCP call ID, duration, and error flag.
- **Sensor Loop Flag (`evidence.sensor_loop=true`)**: Flagged automatically when two consecutive `run_sensors` calls in the same turn emit the exact same blocking code.

## Step 3: Privacy & Content Capture Boundary

::: warning Metadata-Only by Default
By default, **user prompts, business contracts, assistant replies, and tool arguments never leave your machine**. Only set the following when your target telemetry platform is authorized to store model text:

```sh
export EVIDENCE_OTEL_CAPTURE_CONTENT=1
```

Captured snippets are truncated to `2,048` characters with common credentials, emails, and long numeric identifiers masked; however, free-form text from real agreements can still contain business terms or names.
:::

## Step 4: Feedback Attribution & Promptfoo Trace Import

The desktop main process tracks the W3C trace contexts of the most recent **100 traced turns** per editor window. Four human review actions emit an `evidence.feedback` event span attributed back to the originating turn (`score=0`, Langfuse tag `eval-candidate`, deduplicated once per kind per turn):

| Human Action                      | Signal               | Trigger Window                                                               |
| --------------------------------- | -------------------- | ---------------------------------------------------------------------------- |
| Revert pending review batch       | `reject_patch`       | Rejecting an active turn before keeping.                                     |
| Undo kept AI write                | `undo_ai_write`      | Pressing `Cmd/Ctrl+Z` within **60 seconds** of the turn's last disk write.   |
| Overwrite the same field manually | `overwrite_ai_write` | Editing the exact same attribute within **60 seconds** after keeping a turn. |
| Re-submit a historical message    | `retry_turn`         | Retrying an earlier user turn attributes feedback to that retried turn.      |

### Import Candidate Traces into Promptfoo

Maintainers can turn zero-score or `eval-candidate` traces into reviewable draft cases:

```sh
pnpm evals:import-traces --tag eval-candidate
```

Draft YAML files land in `libs/evidence-evals/promptfoo/cases/imported/` with `metadata.observed` preserving the observed tool sequence for investigation (never treated automatically as ground truth). Sanitize inputs, author explicit `vars.criterion` and `vars.checks`, evaluate under `pnpm evals:capability`, and promote only after repeated stability. See [docs/observability-langfuse.md](https://github.com/JayClock/Evidence/blob/main/docs/observability-langfuse.md) and [libs/evidence-evals/README.md](https://github.com/JayClock/Evidence/blob/main/libs/evidence-evals/README.md).
