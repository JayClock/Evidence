---
type: workflow
title: Promptfoo agent evaluations and trace feedback
description: Evaluating Evidence modeling behavior with the in-process MCP session and turning traced failures into independently reviewed cases.
tags: [evaluations, promptfoo, pi, mcp, langfuse]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:42:48.498Z
sources:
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
  - id: openwiki-source-43124963e5e65ce20ce607c8
    resource: repo://libs/evidence-evals/src/graders/sensorAssertions.ts
  - id: openwiki-source-47715d761aac3b9db7fd48bf
    resource: repo://libs/evidence-evals/src/harness/inMemoryMcpClient.ts
  - id: openwiki-source-f13ebae77901b41f0bdd5d8d
    resource: repo://libs/evidence-evals/src/promptfoo/evidenceProvider.ts
  - id: openwiki-source-0a586e260354c3327ce2ffd4
    resource: repo://libs/evidence-evals/src/promptfoo/matrixReport.ts
  - id: openwiki-source-c835c1394c40ab91d982be4f
    resource: repo://libs/evidence-evals/src/sync/importFromLangfuse.ts
generated: { by: "pi", at: "2026-12-14T00:42:48.498Z" }
---

# Promptfoo agent evaluations and trace feedback

The Pi Promptfoo provider creates an in-memory model host. It exercises the same MCP registry, projections, committed-operator behavior and sensors using `createInProcessMcpSession`, without opening Electron. Deterministic assertions check tool use, patches, graph state and sensor results, while an independent rubric judge scores the business answer. Reports include aggregate metrics and failure reasons; `pnpm evals:view` lets reviewers inspect conversation events and snapshots instead of relying on a score alone.

The provider runs sensors on the final snapshot with a fixed report clock. To test a deliberately blocked story, set `expectedStoryBlocker` to the target identifier: the grader requires a blocking `STORY_ACCEPTANCE_FRONTIER` with that ID suffix. An assumption review may also permit `ASSUMPTION_UNRESOLVED`; unrelated blockers still fail. `readBeforeWrite` requires the named read to finish before the first write.

| Suite | Use |
| --- | --- |
| `pnpm evals:regression` | Three repeats covering domain modeling, routing, storming, clarification, assumption elicitation, dispute playback, second-example variation and incremental hardening. |
| `pnpm evals:capability` | Exploratory What-If cases, useful for locating the specific failing step. |
| `pnpm evals:ablation` | Full prompts versus versions with a modeling, storming, clarification, What-If or workflow section removed. |
| `pnpm evals:matrix` | Compare configured models over the case groups plus material-injection controls; three repeats with separate execution and grader errors, `pass@3` and `pass^3`. |

Use the provider and candidate configuration documented in `libs/evidence-evals/README.md` to compare runtimes. The agent evaluation workflow archives logs and reports for review.

## Importing a trace as a draft

`pnpm evals:import-traces --tag eval-candidate` imports Evidence modeling turns from Langfuse. Draft YAML records redacted captured request text when available plus observed tools, feedback and sensor codes. It uses a private staging file and no-clobber link to preserve an existing draft. Observed calls are snapshots, not expected assertions: a historical choice of tool might be the failure being investigated.

Review free text for private business data, supply a synthetic request if capture did not include one, and write an independent criterion and expected checks. Start with an appropriate empty, synthetic or example model. Try the draft individually, then add it to the exploratory suite and promote it to regression only once stable. See [turn telemetry](../agents/turn-observability.md) and [verification strategy](./verification-strategy.md).
