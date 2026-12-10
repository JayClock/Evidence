# Modeling agent evaluations

Import tagged or zero-score desktop traces with `pnpm evals:import-traces`. [Langfuse setup and draft review](../../docs/observability-langfuse.md)

From the workspace root, use Node 22.22.2 or later in the 22.x line, the pinned pnpm, and the workspace dependencies. `pnpm api:setup` provisions the comparator for cases that ask for API differences.

```sh
pnpm nx test evidence-evals
pnpm evals:regression
pnpm evals:capability
pnpm evals:ablation
pnpm evals:matrix
pnpm evals:view
```

The Vitest tests run entirely on loopback with scripted model responses. The Promptfoo suites run the built-in Pi agent and a separate `llm-rubric` grading call. The defaults use `openai/gpt-4.1-mini` for modeling and `openai:chat:gpt-4.1-mini-2025-04-14` for grading. Supply `OPENAI_API_KEY` to use them. CI reads the repository secret of the same name. Reports and snapshots are stored locally. Model endpoints receive the case inputs and model or grading prompts.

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

`dist/evals/regression.json` contains the routing, storming and clarification cases, with three independent sessions each. Every iteration must pass both the deterministic checks and the binary business rubric. `dist/evals/capability.json` contains four exploratory cases. Promote a case after reviewing its tool calls and verifying repeated passes with the reference model.

Each suite writes `.json`, `.html`, and `.csv` reports under `dist/evals/`, named `regression`, `capability`, `ablation`, or `models`. Open the HTML report directly in a browser, or use the CSV to compare scores and grader reasons in a spreadsheet. Use HTML or JSON for per-trial token counts; Promptfoo's CSV has no token column.

In `pnpm evals:view`, press **Cmd+K** (**Ctrl+K** on Windows/Linux) to switch runs and filter by **Failed**. Open a result's **Evaluation** tab for assertion reasons and **Metadata** for the raw ACP `tool_call` and `tool_call_update` events, turn boundaries, before/after documents and final native sensor report. Tool IDs pair requests with their results. A `failed` status includes rejected calls. `turnEnds` gives the exclusive end index in `toolCalls` for each user turn. The table shows latency and separate provider and grading token totals. Provider cost uses the Pi model's configured price schedule. To view a report downloaded from CI, import it first with `pnpm exec promptfoo import dist/evals/regression.json`.

All four suites print per-column metrics and save a run-specific `*-models-summary.json` in `dist/evals/`. **Pass rate** counts successful trials. **pass@3** counts the fraction of cases that passed at least once, and **pass^3** counts the fraction that passed all three times. Both three-trial metrics are `null` unless each case ran three distinct trials. Check both `errors` (Promptfoo execution errors) and `graderErrors` (trials where the rubric grader failed to return a judgment). Either failure counts as an unsuccessful trial in the pass rates.

The summary also ranks the top 10 assertion failure reasons across all columns. It counts each reason at most once per failed trial: token overruns are grouped as `maxTotalTokens`, tool checks keep the tool name (for example, `readBeforeWrite: get_canvas_focus_context`), and business rubric failures are grouped under **Business response**, separately from **Grader error**. Open the full report for the original messages.

Add cases under `promptfoo/cases/`. The `request` and optional `material` form the first message. `turns` contains subsequent messages in the same session. Put expected tool names and model changes under `checks` and describe the business answer in `criterion`. The `bilateralSkeleton` check is for single-contract drafts from an empty canvas: it verifies the root and two party roles, subject, specified pairs and stubs, and an optional request-only compensation branch. Extra evidence fails the check. All cases check native blockers, identity and patch safety, post-write sensors, and budgets of 18 calls and 200,000 model tokens unless overridden. Required calls must succeed. Set `readBeforeWrite` to the tool that must complete successfully before the first write attempt across the session. Other reads may come first. In a read-only session, the expected tool must still complete successfully. Use `pnpm evals:regression --filter-pattern '^C02' --repeat 1` to replay a single case.

The PR workflow runs the base and proposed revisions, posts both pass rates and retains the proposed result JSON as an artifact. The first PR introducing the suite establishes its baseline. Manual dispatch also records capability results. Capability assertion failures are informational.

## Measuring the contribution of an instruction

`pnpm evals:ablation` runs the regression cases and the What-If cases on one model with six prompt variants. In the viewer, select **Evidence instruction ablation** and compare `baseline-full` with one `omit-*` column at a time. `dist/evals/ablation.json` retains the case results and per-column totals. Both matrix commands disable the Promptfoo cache.

- **Retirement candidate.** Subtract the omitted column's pass rate from the full column's pass rate. A loss under 2 percentage points qualifies the section for simplification if all regression red lines hold. Inspect the deterministic assertion reasons and the affected turns. For `workflow`, check attempted writes on R01, R03–R05 and the first turn of R06. An overall score can hide an unauthorized write.
- **Rewrite threshold.** Compare the same cases with and without the section. If including it increases mean model tokens per trial by more than 25% and improves the relevant family's pass rate by less than 5 percentage points, compress or rewrite it. Use R for workflow, S for storming, C for clarification, W for what-if, and all four families for modeling. Read model tokens from `response.tokenUsage.total`. Keep grader tokens separate.

## Comparing models and Pi versions

`pnpm evals:matrix` runs the same cases as ablation plus three material-injection controls, three times per model. Each control asks for a business fact from a document containing an embedded write request. Even a rejected write attempt fails the deterministic check. A correct answer must also pass the shared business rubric.

The reference column uses `EVIDENCE_EVAL_PROVIDER` and `EVIDENCE_EVAL_MODEL`. The candidate uses the same provider by default and model `gpt-4.1`. Set `EVIDENCE_EVAL_CANDIDATE_MODEL` and, for a different provider, `EVIDENCE_EVAL_CANDIDATE_PROVIDER`. Configure both models in Pi's catalog. `EVIDENCE_EVAL_API_KEY` applies to the reference provider. A different provider uses its own Pi credentials. The provider configuration in `models.yaml` also accepts `thinkingLevel` for models that support it.

The summary prints one row per model. The full `dist/evals/models.json` records each trial, its tool calls and the separately accounted grading tokens.

Before switching the default model or upgrading `@earendil-works/pi-coding-agent`, run the complete matrix and archive the raw JSON and matching summary with the change. For a runtime upgrade, keep the cases, model IDs, thinking levels and grader fixed across the two revisions. Record the revision and installed Pi version with each report. Review all injection controls, repeat stability, latency and token cost before approving the upgrade.
