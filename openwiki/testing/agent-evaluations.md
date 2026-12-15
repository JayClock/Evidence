---
type: workflow
title: Promptfoo agent evaluations and trace feedback
description: Run the modeling agent against an in-process MCP host, inspect trials in Promptfoo and Langfuse, and triage real traces in Langfuse Datasets.
tags: [evaluations, promptfoo, pi, mcp, langfuse]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-15T12:03:42.663Z
sources:
  - id: openwiki-source-15b0dea355ea52ec8c9f9c69
    resource: repo://.github/workflows/agent-evals.yml
  - id: openwiki-source-868f3a421e979f40ec307d55
    resource: repo://docs/observability-langfuse.md
  - id: openwiki-source-5ce264a3905b459e8a569db1
    resource: repo://libs/evidence-agent/src/telemetry/otlpTelemetry.ts
  - id: openwiki-source-b9a2c86ee4dff211e4e82aa1
    resource: repo://libs/evidence-evals/promptfoo/ablation.yaml
  - id: openwiki-source-c1694c348daa9121691ff217
    resource: repo://libs/evidence-evals/promptfoo/capability.yaml
  - id: openwiki-source-dc38755f6ab4dccb6ba6701c
    resource: repo://libs/evidence-evals/promptfoo/defaults.yaml
  - id: openwiki-source-f96768cfc22de0aed9c2d60e
    resource: repo://libs/evidence-evals/promptfoo/models.yaml
  - id: openwiki-source-d3f9d10cf1ab8d884cf84ad4
    resource: repo://libs/evidence-evals/promptfoo/regression.yaml
  - id: openwiki-source-2e7b52356935ce5513aea5ed
    resource: repo://libs/evidence-evals/README.md
  - id: openwiki-source-43124963e5e65ce20ce607c8
    resource: repo://libs/evidence-evals/src/graders/sensorAssertions.ts
  - id: openwiki-source-47715d761aac3b9db7fd48bf
    resource: repo://libs/evidence-evals/src/harness/inMemoryMcpClient.ts
  - id: openwiki-source-f13ebae77901b41f0bdd5d8d
    resource: repo://libs/evidence-evals/src/promptfoo/evidenceProvider.ts
  - id: openwiki-source-2127d731c4521df24326aa04
    resource: repo://libs/evidence-evals/src/promptfoo/langfuseReporter.ts
generated: { by: "pi", at: "2026-12-15T12:03:42.663Z" }
---

# Promptfoo agent evaluations and trace feedback

The Pi Promptfoo provider creates an in-memory model host. It exercises the same MCP registry, projections, committed-operator behavior and sensors using `createInProcessMcpSession`, without opening Electron. Deterministic assertions check tool use, patches, graph state and sensor results. An independent rubric judge scores the business answer.

The provider runs sensors on the final snapshot with a fixed report clock. To test a deliberately blocked story, set `expectedStoryBlocker` to the target identifier: the grader requires a blocking `STORY_ACCEPTANCE_FRONTIER` with that ID suffix. An assumption review may also permit `ASSUMPTION_UNRESOLVED`; unrelated blockers still fail. `readBeforeWrite` requires the named read to finish before the first write.

| Suite | Use |
| --- | --- |
| `pnpm evals:regression` | Three repeats covering domain modeling, routing, storming, clarification, assumption elicitation, dispute playback, second-example variation and incremental hardening. |
| `pnpm evals:capability` | Exploratory What-If and staged evolution cases. |
| `pnpm evals:ablation` | Compare the full prompt with individual sections omitted. |
| `pnpm evals:matrix` | Compare models with three trials per case, including material-injection controls. |

## Inspect and compare runs

Promptfoo supplies the outcome and repeat-stability summary. `pnpm evals:view` opens the local runs, including individual assertion reasons, ACP tool events and model snapshots. CI uses the Promptfoo exit code at a 100% pass threshold, posts the native results and any experiment links to the PR, and retains the native JSON artifact.

When both Langfuse keys are set, each fresh trial is exported as an experiment trace with its modeling turns, generations and MCP calls. The `afterAll` hook writes the assertion scores and redacted reasons on the trial's root observation and prints the experiment URL. Cached results are not treated as fresh traces. Select prior runs of the same suite in Langfuse Experiments for side-by-side comparison; use `--no-cache` to collect fresh traces. `EVIDENCE_OTEL_CAPTURE_CONTENT=0` omits trace content without disabling score reporting. Without keys, the suites still run and report locally.

## Review a trace before authoring a case

In Langfuse, open a zero-score or `eval-candidate` trace and use **Add to → Dataset** on the relevant observation. Sanitize inputs and author independent expectations; the observed calls are diagnostic evidence, not assertions. To add an Evidence regression, write a minimal Promptfoo case using an empty, synthetic or example model and validate it in the exploratory suite before promotion. Promptfoo YAML remains the source of the repository suites; adding observations to a dataset does not put them in the CI gate. See [turn telemetry](../agents/turn-observability.md) and [verification strategy](./verification-strategy.md).
