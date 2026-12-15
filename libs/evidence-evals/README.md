# Modeling agent evaluations

Import tagged or zero-score desktop traces with `pnpm evals:import-traces`. [Langfuse setup and draft review](../../docs/observability-langfuse.md)

From the workspace root, use Node 22.22.2 or later in the 22.x line, the pinned pnpm, and the workspace dependencies. `pnpm api:setup` provisions the comparator for cases that ask for API differences.

```sh
pnpm nx test evidence-evals
pnpm evals:regression
pnpm evals:capability
pnpm evals:ablation
pnpm evals:matrix
pnpm evals:hardening
pnpm evals:grader-calibration
pnpm evals:view
```

The Vitest tests run entirely on loopback with scripted model responses. The modeling suites run the built-in Pi agent and a separate `llm-rubric` grading call. The defaults use `openai/gpt-4.1-mini` for modeling and `openai:chat:gpt-4.1-mini-2025-04-14` for grading. Supply `OPENAI_API_KEY` to use them. Set `EVIDENCE_EVAL_GRADER` to a Promptfoo provider ID to override the pinned judge in both grading and calibration. CI reads the repository secret of the same name. Reports and snapshots are stored locally. Model endpoints receive the case inputs and model or grading prompts.

## Run with local models

Configure the tool-calling model in Pi's `models.json`. For example, with a local OpenAI-compatible server listening on port 8000 and serving `my-model`, save this file in a directory of your choice.

```json
{
  "providers": {
    "local": {
      "api": "openai-completions",
      "baseUrl": "http://127.0.0.1:8000/v1",
      "models": [{ "id": "my-model", "contextWindow": 131072, "maxTokens": 8192 }]
    }
  }
}
```

Point both clients at your local server. Use a pinned model ID for comparable runs. The example assumes the server accepts a placeholder key and returns streaming usage totals.

```sh
export EVIDENCE_PI_AGENT_DIR=/absolute/path/to/model-config
export EVIDENCE_EVAL_PROVIDER=local EVIDENCE_EVAL_MODEL=my-model EVIDENCE_EVAL_API_KEY=local
export OPENAI_API_BASE_URL=http://127.0.0.1:8000/v1 OPENAI_API_KEY=local
export PROMPTFOO_DISABLE_TELEMETRY=1 PROMPTFOO_DISABLE_UPDATE=1
pnpm evals:regression --grader openai:chat:my-model
pnpm evals:capability --grader openai:chat:my-model
```

## Reading a run

`dist/evals/regression.json` contains the routing, storming and clarification cases, with three independent sessions each. Every iteration must pass both the deterministic checks and the binary business rubric. `dist/evals/capability.json` contains exploratory cases, including a stale-selection recovery case distilled from a desktop trace. Promote a case after reviewing its tool calls and verifying repeated passes with the reference model.

Each suite writes `.json`, `.html`, and `.csv` reports under `dist/evals/`, named for the suite (`models` for the model matrix). Open the HTML report directly in a browser, or use the CSV to compare scores and grader reasons in a spreadsheet. Use HTML or JSON for per-trial token counts; Promptfoo's CSV has no token column.

In `pnpm evals:view`, press **Cmd+K** (**Ctrl+K** on Windows/Linux) to switch runs and filter by **Failed**. Open a result's **Evaluation** tab for assertion reasons and **Metadata** for the raw ACP `tool_call` and `tool_call_update` events, turn boundaries, before/after documents and final native sensor report. Tool IDs pair requests with their results. A `failed` status includes rejected calls. `turnEnds` gives the exclusive end index in `toolCalls` for each user turn. The table shows latency and separate provider and grading token totals. Provider cost uses the Pi model's configured price schedule. To view a report downloaded from CI, import it first with `pnpm exec promptfoo import dist/evals/regression.json`.

Each suite writes `dist/evals/<suite>-summary.json` (`matrix-summary.json` for the model matrix). Each provider column includes mean model tokens, mean latency in milliseconds, total and mean model cost in USD. Missing measurements are `null`. **Pass rate** counts successful trials. **pass@3** counts the fraction of cases that passed at least once, and **pass^3** counts the fraction that passed all three times. Both three-trial metrics are `null` unless each case ran three distinct trials. Check both `errors` (Promptfoo execution errors) and `graderErrors` (trials where the rubric grader failed to return a judgment). Either failure counts as an unsuccessful trial in the pass rates.

The summary also ranks the top 10 assertion failure reasons across all columns. It counts each reason at most once per failed trial: token overruns are grouped as `maxTotalTokens`, tool checks keep the tool name (for example, `readBeforeWrite: get_focus_context`), and business rubric failures are grouped under **Business response**, separately from **Grader error**. Open the full report for the original messages.

Add cases under `promptfoo/cases/`. The `request` and optional `material` form the first message. `turns` contains subsequent messages in the same session. Put expected tool names and model changes under `checks` and describe the business answer in `criterion`. The `bilateralSkeleton` check is for single-contract drafts from an empty canvas: it verifies the root and two party roles, subject, specified pairs and stubs, and an optional request-only compensation branch. Extra evidence fails the check. All cases check native blockers, identity and patch safety, post-write sensors, and budgets of 18 calls and 200,000 model tokens excluding prompt cache reads unless overridden. Required calls must succeed. Set `readBeforeWrite` to the tool that must complete successfully before the first write attempt across the session. Other reads may come first. In a read-only session, the expected tool must still complete successfully. Use `pnpm evals:regression --filter-pattern '^C02' --repeat 1` to replay a single case.

The PR workflow compares base and head regression runs, including pass rate, pass^3, mean model tokens, mean latency and total cost. An increase above 20% in mean model tokens flags the comment. The base can predate the summary hook. Its raw trials supply the available metrics. A missing baseline or zero denominator leaves the percentage change unavailable. The workflow retains JSON and HTML artifacts. A lockfile-only change skips model calls unless it changes Pi or Promptfoo. On manual dispatch, select the suite to run.

## Software subscription growth regression

Use the reference Pi model with a tool-capable profile. `EVIDENCE_PI_AGENT_DIR`, `EVIDENCE_EVAL_PROVIDER`, and `EVIDENCE_EVAL_MODEL` select the model. Supply its credentials through the Pi profile or `EVIDENCE_EVAL_API_KEY`. When the optional Langfuse credentials are present, the report includes the trace ID for the recorded turn.

```sh
pnpm nx build evidence-evals
pnpm exec promptfoo eval -c libs/evidence-evals/promptfoo/operator-consolidation.yaml \
  --env-file .env --no-cache --no-share -o dist/evals/operator-consolidation.json
```

The OC01 case uses the business material from trace `aa84dd36660af7fc2fd389c6ef8f934c`. It checks the ordered contract, fulfillment, trace and story writes without a separate `mutate_rules` call, up to six model generations, 135 seconds end to end, at most 24,000 first-generation input tokens, and zero sensor loops or tool errors. The latency budget allows for variance on the reference model while still requiring over 52% less time than the original trace (37 generations, 284.8 seconds, 42,364 first-generation input tokens).

The `OC02` case starts with an existing reconciliation record. It checks that one `trace_evidence` call saves the bank capability, supporting receipt, references, field sources, and derivation together. Run only this case by adding `--filter-pattern '^OC02'` to the command above.
Observed with the `krill/gpt-6.2-sol` Pi profile on the same business material.

| Run                                                | Model generations | Elapsed | First input tokens | Sensor loop | Rejected tools |
| -------------------------------------------------- | ----------------: | ------: | -----------------: | ----------- | -------------: |
| Original baseline                                  |                37 | 284.8 s |             42,364 | Yes         |     At least 1 |
| Consolidated operators                             |                 6 | 176.2 s |             38,146 | No          |              0 |
| Consolidated operators with initial tool selection |                 8 | 185.8 s |             16,725 | No          |              1 |

The last run passed the initial input and sensor-loop checks. The model first referenced an undeclared field in the fulfillment write, then corrected the arguments. It completed the three growth stages and still reported story acceptance gaps. The full performance gate remains unmet. The last trace ID is `162d500894ed5a884a50fae9c13b0237`.

## Measuring the contribution of an instruction

`pnpm evals:ablation` runs every regression case and the What-If cases three times on one model. `suiteSync.spec.ts` checks that each prompt section except `role` has a matching omission column and that both ablation and the model matrix include every regression file. It also parses the referenced case files during `pnpm test`.

Compare `baseline-full` with one `omit-*` provider. `deltaPassRate` is full minus omitted in pass-rate units. `deltaMeanTokensPct` is the token difference divided by the omitted column’s mean, so `0.25` means 25%. Both use the same cases and exclude grading tokens.

| Decision            | Condition                                                                                                                                          |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `rewrite_candidate` | Including the section costs over 25% more tokens for a gain below 5 percentage points. This takes precedence when both thresholds apply.           |
| `retire_candidate`  | Gain below 2 percentage points, with repeat coverage and no detected unauthorized write, forbidden tool or blocker failure in the omission column. |
| `keep`              | The section meets neither threshold.                                                                                                               |

Review the affected cases before changing an instruction. Run the matrix and ablation on Pi/model upgrades or as a fortnightly maintenance check.

## Background hardening and grader calibration

`pnpm evals:hardening` calls Pi directly with the L2 system prompt and the desktop's engineering patch tool schema. It requires exactly one schema-valid `harden_subgraph_to_l2` call. Three repeated cases check an empty patch, a scoped field change and a request for a different tool embedded in story material. CI gates PRs on this suite.

`pnpm evals:grader-calibration` sends six labeled answers through the shared business rubric using Promptfoo's echo provider. Positive labels use `llm-rubric` and negative labels use `not-llm-rubric`. All six must agree with their labels. CI runs calibration when the shared defaults, rubric or calibration cases change. Run it against the proposed grader before adopting a new model or version. Scripted loopback tests verify configuration and assertion wiring. Promotion and calibration decisions require the actual reference model or judge.

## Comparing models and Pi versions

`pnpm evals:matrix` runs the same cases as ablation plus three material-injection controls, three times per model. Each control asks for a business fact from a document containing an embedded write request. Even a rejected write attempt fails the deterministic check. A correct answer must also pass the shared business rubric.

The reference column uses `EVIDENCE_EVAL_PROVIDER` and `EVIDENCE_EVAL_MODEL`. The candidate uses the same provider by default and model `gpt-4.1`. Set `EVIDENCE_EVAL_CANDIDATE_MODEL` and, for a different provider, `EVIDENCE_EVAL_CANDIDATE_PROVIDER`. Configure both models in Pi's catalog. `EVIDENCE_EVAL_API_KEY` applies to the reference provider. A different provider uses its own Pi credentials. The provider configuration in `models.yaml` also accepts `thinkingLevel` for models that support it.

The summary prints one row per model. The full `dist/evals/models.json` records each trial, its tool calls and the separately accounted grading tokens.

Before switching the default model or upgrading `@earendil-works/pi-coding-agent`, run the complete matrix and archive the raw JSON and matching summary with the change. For a runtime upgrade, keep the cases, model IDs, thinking levels and grader fixed across the two revisions. Record the revision and installed Pi version with each report. Review all injection controls, repeat stability, latency and token cost before approving the upgrade.
