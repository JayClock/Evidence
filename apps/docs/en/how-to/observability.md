---
title: Trace Modeling Turns with OTLP & Langfuse
description: Enable OTLP or Langfuse tracing, inspect individual model requests and MCP tool calls, and review feedback in Langfuse Datasets and Promptfoo.
docType: how-to
nxProjects:
  - evidence-agent
  - evidence-evals
nxTargets:
  - evidence-agent:test
  - evidence-evals:test
covers:
  - libs/evidence-agent/src/telemetry/otlpTelemetry.ts
  - libs/evidence-evals/src/promptfoo/langfuseReporter.ts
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
export LANGFUSE_TRACING_ENVIRONMENT=development
pnpm desktop
```

The Langfuse SDK sends OTLP/HTTP traces to `${LANGFUSE_BASE_URL}/api/public/otel/v1/traces` with Basic auth. Use the address and project keys for your region. Self-hosted instances need Langfuse v4 ingestion. Set `LANGFUSE_TRACING_ENVIRONMENT` to distinguish development from production. An explicit `EVIDENCE_OTEL_ENDPOINT` takes precedence.

## Step 2: Trace Hierarchy & Key Attributes

Use Sessions in Langfuse or filter on `gen_ai.conversation.id` in an OTLP collector to find the conversation. Use `evidence.turn.id` to locate a turn.

- `invoke_agent evidence-pi` is the agent root for one modeling turn. It records the system prompt's SHA-256 hash and the turn's stop reason.
- `generate-model-response` is a generation for each model request. It records the model, provider, timing, stop reason, and token counts, including cache and reasoning breakdowns when available.
- `execute_tool <tool_name>` is a tool observation alongside the generations. It records the MCP call ID, timing, and error status. Two successive `run_sensors` calls with a shared blocking code set `evidence.sensor_loop=true` on the turn.

## Step 3: Privacy & Content Capture Boundary

::: warning Metadata-Only by Default
Tracing exports metadata by default. Enable content capture when your target telemetry platform is authorized to store model text.

```sh
export EVIDENCE_OTEL_CAPTURE_CONTENT=1
```

Content capture adds user messages, visible replies, recent model context, visible reasoning, and tool data. Snippets are limited to `2,048` characters each. Common credentials, email addresses, and long numeric identifiers are masked. Free-form contract text can still contain business terms and names.
:::

## Step 4: Feedback Attribution & Evaluation

The desktop main process tracks the W3C trace contexts of the most recent **100 traced turns** per editor window. The actions below record an `evidence.feedback` event on the original turn. The direct Langfuse integration also writes a numeric trace score of `0` named for the signal. Each signal is recorded once per turn.

| Human Action                      | Signal               | Trigger Window                                                               |
| --------------------------------- | -------------------- | ---------------------------------------------------------------------------- |
| Revert pending review batch       | `reject_patch`       | Rejecting an active turn before keeping.                                     |
| Undo kept AI write                | `undo_ai_write`      | Pressing `Cmd/Ctrl+Z` within **60 seconds** of the turn's last disk write.   |
| Overwrite the same field manually | `overwrite_ai_write` | Editing the exact same attribute within **60 seconds** after keeping a turn. |
| Re-submit a historical message    | `retry_turn`         | Retrying an earlier user turn attributes feedback to that retried turn.      |

### Review candidates in Langfuse

Filter for zero scores or `eval-candidate`. Open the relevant observation in Langfuse and choose **Add to → Dataset**, for example `eval-candidates`. Review and sanitize inputs and write independent expectations; the observed answer and tools are evidence, not ground truth. For a repository check, author a Promptfoo case with `vars.criterion` and `vars.checks`, run `pnpm evals:capability`, and promote repeatedly passing cases to `regression`.

### Inspect evaluations

Set both Langfuse keys in the eval shell and run with `--no-cache`. Promptfoo prints an Experiment link where each trial opens a trace with turns, model calls and tool spans. By default, only metadata and numeric scores are sent. Set `EVIDENCE_OTEL_CAPTURE_CONTENT=1` to include redacted inputs, outputs, tool content and assertion reasons. Without keys, use `pnpm evals:view` locally.

Group turns by `evidence.task.id` and link a write to its individual recovery lookup by `evidence.operation.id`. The `evidence.tool.attempt` counter is scoped to one tool, operation and turn. Check the actual edit target and business outcome separately. Run `pnpm nx run evidence-evals:eval-modeling-local` to replay eight modeling tasks offline. See the [evaluation guide](https://github.com/evidence-modeling/Evidence/blob/main/libs/evidence-evals/README.md).
