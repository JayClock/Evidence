---
type: operation
title: Modeling turn observability and feedback
description: How tool groups appear in the desktop conversation and how built-in Pi traces, user feedback and evaluation drafts relate to the original turn.
tags: [agent, pi, observability, telemetry, evaluations]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-08T11:13:44.479Z
sources:
  - id: openwiki-source-868f3a421e979f40ec307d55
    resource: repo://docs/observability-langfuse.md
  - id: openwiki-source-0eb1e2486ee737e76d47c212
    resource: repo://libs/desktop/services/src/agentRuntimeService.ts
  - id: openwiki-source-3772d0f2c2c465ad02fb6758
    resource: repo://libs/desktop/ui-chat/src/assistant-ui/README.md
  - id: openwiki-source-5ce264a3905b459e8a569db1
    resource: repo://libs/evidence-agent/src/telemetry/otlpTelemetry.ts
  - id: openwiki-source-3bb9b1c891930b5707f802f3
    resource: repo://libs/evidence-agent/src/telemetry/redactTraceText.ts
generated: { by: "pi", at: "2026-12-08T11:13:44.479Z" }
---

# Modeling turn observability and feedback

The desktop conversation groups the named tool cards for a turn. The group opens while active and can be collapsed when complete; `toolResultNeedsAttention` highlights results that need review. The separate patch review decides whether to keep or revert the model changes.

## Turn and tool spans

For built-in Pi, each ACP `session/prompt` is an `invoke_agent evidence-pi` span, with `execute_tool` children for MCP calls. Turn metadata includes the session and turn IDs, model, prompt hash, stop reason and token totals including cache accounting. Tool spans record the call ID, duration and error flag. When adjacent sensor runs return a shared blocking code, the turn records `evidence.sensor_loop` to help diagnose repeated repair attempts.

Export is off by default. An OTLP endpoint or Langfuse credentials enables metadata export; explicit content capture adds visible input and output and tool summaries, with common secrets redacted and 2,048-character truncation. Free text can still contain business details, so review it before reuse. External ACP CLI agents use their own telemetry configuration. See [deployment and capture settings](../../docs/observability-langfuse.md).

## Feedback and evaluations

The desktop retains trace context for the latest 100 traced turns per editor. Rejecting a pending patch, undoing a kept write, overwriting the same field, or retrying an older prompt attaches feedback to the original turn, once per kind. Undo and overwrite apply only within 60 seconds of an actual write. The feedback is scored zero and tagged `eval-candidate`. An operator's change of mind is not automatically a model failure: reconstruct the intended behavior before promoting a draft into [Promptfoo evaluations](../testing/agent-evaluations.md).
