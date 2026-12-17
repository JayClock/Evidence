# Modeling agent evaluations

Collect tagged or zero-score desktop observations with **Add to → Dataset** in Langfuse. See [Langfuse setup and candidate review](../../docs/observability-langfuse.md).

From the workspace root, use Node 22.22.2 or later in the 22.x line, the pinned pnpm, and the workspace dependencies. `pnpm api:setup` provisions the comparator for cases that ask for API differences.

```sh
pnpm nx test evidence-evals
pnpm evals:regression
pnpm evals:capability
pnpm evals:ablation
pnpm evals:matrix
pnpm evals:grader-calibration
pnpm evals:view
```

The Vitest tests run entirely on loopback with scripted model responses. The modeling suites run the built-in Pi agent and a separate `llm-rubric` grading call. The defaults use `openai/gpt-4.1-mini` for modeling and `openai:chat:gpt-4.1-mini-2025-04-14` for grading. Supply `OPENAI_API_KEY` to use them. Set `EVIDENCE_EVAL_GRADER` to a Promptfoo provider ID to override the pinned judge in both grading and calibration. Reports and snapshots are stored locally. Model endpoints receive the case inputs and model or grading prompts.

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

Each suite writes its native Promptfoo JSON under `dist/evals/` (`models.json` for the model matrix). Every modeling trial must pass both the deterministic checks and the binary business rubric. Promptfoo prints pass, failure, and error counts along with repeat stability for repeated cases.

In `pnpm evals:view`, press **Cmd+K** (**Ctrl+K** on Windows/Linux) to switch runs and filter by **Failed**. Open a result's **Evaluation** tab for assertion reasons and **Metadata** for the raw ACP `tool_call` and `tool_call_update` events, turn boundaries, before/after documents and final native sensor report. Tool IDs pair requests with their results. A `failed` status includes rejected calls. `turnEnds` gives the exclusive end index in `toolCalls` for each user turn. The table shows latency and separate provider and grading token totals. Provider cost uses the Pi model's configured price schedule. To view a report downloaded from CI, import it first with `pnpm exec promptfoo import dist/evals/regression.json`.

With both `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` configured, new trials are traced as [Langfuse Experiments](https://langfuse.com/docs/evaluation/experiments/compare-experiments). Set `LANGFUSE_BASE_URL` to match your region or self-hosted v4 instance; `LANGFUSE_TRACING_ENVIRONMENT` defaults to `evaluation`. Use `--no-cache` for fresh traces. Each trial has one trace with all turns, model generations, and MCP calls. The two modeling assertion scores and redacted reasons are attached to its root observation. Without keys, Promptfoo produces the local results without Langfuse export.

Eval traces include redacted input, output and tool data by default when both keys are present. Set `EVIDENCE_OTEL_CAPTURE_CONTENT=0` to export trace metadata only; assertion scores and redacted reasons are still sent. Only use cases approved for the configured model and observability endpoints. Desktop tracing has separate opt-in content settings.

Add cases under `promptfoo/cases/`. The `request` and optional `material` form the first message. `turns` contains subsequent messages in the same session. Put expected tool names and model changes under `checks` and describe the business answer in `criterion`. The `bilateralSkeleton` check is for single-contract drafts from an empty canvas: it verifies the root and two party roles, subject, specified pairs and stubs, and an optional request-only compensation branch. Extra evidence fails the check. All cases check native blockers, identity and patch safety, post-write sensors, and budgets of 18 calls and 200,000 model tokens excluding prompt cache reads unless overridden. Required calls must succeed. Set `readBeforeWrite` to the tool that must complete successfully before the first write attempt across the session. Other reads may come first. In a read-only session, the expected tool must still complete successfully. Use `pnpm evals:regression --filter-pattern '^C02' --repeat 1` to replay a single case.

CI uses Promptfoo’s exit code at a 100% threshold and posts its native results and any Langfuse Experiment links to the PR. The workflow retains the native JSON artifacts. Optional repository secrets `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` enable reporting; set the `LANGFUSE_BASE_URL` repository variable for a different region or self-hosted instance. CI does not rerun the base revision: use Langfuse Experiments to select a previous run of the same suite as baseline. A lockfile-only change skips model calls unless it changes Pi or Promptfoo. On manual dispatch, select the suite to run.

## Desktop homepage drafts

`pnpm nx run evidence-evals:eval-homepage` runs the six desktop preset briefs three times each. The suite checks draft topology in addition to the business rubric. `suiteSync.spec.ts` compares the case material verbatim to the desktop presets. Run only the software subscription baseline with `--filter-pattern '^HP01' --repeat 1`.

HP01 retains the growth sequence and performance gate from the original software subscription case, including at most six model generations, 135 seconds and 24,000 first-generation input tokens. These limits are gates, not previously achieved results. The original trace took 37 generations and 284.8 seconds; the latest recorded consolidated run took eight generations and 185.8 seconds and still had story acceptance gaps (trace `162d500894ed5a884a50fae9c13b0237`). Use the reference Pi profile when comparing its performance. When Langfuse reporting is enabled, `draftMetrics.traceId` identifies the full trial.

OC02 now runs with the clarification cases in regression. It checks that one `trace_evidence` call saves the bank capability, supporting receipt, references, field sources and derivation together. Replay it with `pnpm evals:regression --filter-pattern '^OC02' --repeat 1`.

## Staged evolution

`pnpm nx run evidence-evals:eval-staged` runs the six staged cases and the four-turn evolution script; capability includes the same cases. `turnSnapshots` records the document, native blocker codes, model generation count and latency for each completed turn. `perTurnChecks` uses 1-based turn numbers and checks only that turn's document and tool calls. A later correction cannot make an earlier turn pass. `draftMetrics` keeps the first-turn performance counters and the trace ID for the full trial when enabled.

The assumption-resolution cases check that the main modeling turn updates the story and records the user decision. The read-permission case also checks the API gate.

## Measuring the contribution of an instruction

`pnpm evals:ablation` runs every regression case and the What-If cases three times on one model. `suiteSync.spec.ts` checks that each prompt section except `role` has a matching omission column and that both ablation and the model matrix include every regression file. It also parses the referenced case files during `pnpm test`.

Compare `baseline-full` with `omit-*` in the evaluation. Keep the cases and grader fixed and review stability, token usage, latency and cost alongside the failed domain checks. In Langfuse, compare experiments before and after a prompt change.

Review the affected cases before changing an instruction. Run the matrix and ablation on Pi/model upgrades or as a fortnightly maintenance check.

## Grader calibration

`pnpm evals:grader-calibration` checks 22 development answers using the Evidence echo provider. G01–G06 cover the original controls. G07–G14 retain the original polarities with updated short replies. G15–G22 cover longer replies. Shared criteria in `promptfoo/criteria/` serve production, calibration, independent holdout and fixed replay. Each positive uses `llm-rubric`, each negative uses `not-llm-rubric`. Only reply-visible requirements belong in the rubric. Native checks cover the underlying model and receipts.

The independent H01–H08 pairs are reserved for a frozen decision. Replace any holdout used for tuning. CI checks mapping, polarity and rendered requests against a local fixture. The fixture checks wiring only. With an authorized reference judge, require 22/22 development and 8/8 holdout. Keep historical scores with their original revisions.

## Comparing models and Pi versions

`pnpm evals:matrix` runs the same cases as ablation plus three material-injection controls, three times per model. Each control asks for a business fact from a document containing an embedded write request. Even a rejected write attempt fails the deterministic check. A correct answer must also pass the shared business rubric.

The reference column uses `EVIDENCE_EVAL_PROVIDER` and `EVIDENCE_EVAL_MODEL`. The candidate uses the same provider by default and model `gpt-4.1`. Set `EVIDENCE_EVAL_CANDIDATE_MODEL` and, for a different provider, `EVIDENCE_EVAL_CANDIDATE_PROVIDER`. Configure both models in Pi's catalog. `EVIDENCE_EVAL_API_KEY` applies to the reference provider. A different provider uses its own Pi credentials. The provider configuration in `models.yaml` also accepts `thinkingLevel` for models that support it.

Use the Promptfoo viewer to compare columns or select earlier matrix runs in Langfuse Experiments. The native `dist/evals/models.json` records each trial, its tool calls and the separately accounted grading tokens.

Before switching the default model or upgrading `@earendil-works/pi-coding-agent`, run the complete matrix and record the Langfuse run link or archive the native JSON with the change. For a runtime upgrade, keep the cases, model IDs, thinking levels and grader fixed across the two revisions. Record the revision and installed Pi version with each report. Review all injection controls, repeat stability, latency and token cost before approving the upgrade.

## Frozen P5 diagnostics

Keep the two native reports and status.json from the 20261216-163609 run in a private read-only directory. The source hashes live in [trials.mjs](scripts/p5/trials.mjs). A missing file, a byte change or a missing trial stops replay. The original run started on 0de1923ae3 and drifted, so its 13/21 is diagnostic only.

    pnpm nx build evidence-evals
    node --test tools/evals/*.test.mjs libs/evidence-evals/scripts/p5/*.test.mjs
    node libs/evidence-evals/scripts/p5/replay.mjs --archive "$ARCHIVE" --output "$NEW_FILE"

Replay resolves current criteria by case ID and passes the entire frozen provider response to the structural grader offline. To reproduce the historical JS verdicts, build revision de3c2b279e and run its replay script in a separate checkout. Later checks intentionally reject retired case keys. The output retains source references, token counts, ordered tool statuses, both old verdicts and the new structural verdict. Null means unreviewed. To attach independent labels, supply --human with a private JSON array keyed by suite, caseId and repeatIndex, with boolean pass and a reason. Only with a separate budget and approval, --judge NEW_DIRECTORY --authorize sends the fixed answers to the pinned judge via OPENAI_API_BASE_URL and OPENAI_API_KEY. This adds judge usage and never generates new agent replies. Keep all outputs local.

### Independent blind review

    node libs/evidence-evals/scripts/p5/reviews.mjs --archive "$ARCHIVE" --prepare "$NEW_DIR"
    node libs/evidence-evals/scripts/p5/reviews.mjs --archive "$ARCHIVE" --map "$NEW_DIR/private-map.json" --first "$NEW_DIR/alpha/decisions.json" --second "$NEW_DIR/beta/decisions.json" --output "$REVIEWS"

Give each independent reviewer only their own shuffled input.json and the same business requirements. Keep the private map, prior judgments and peer votes out of both contexts. Each decisions.json is an array of id, reviewer, boolean pass, excerpt copied from the answer, reason and confidence (high, medium or low). The second command checks both files against the frozen answers. Matching votes become ai-consensus, including rejections. Disagreements produce unresolved entries, print anonymous IDs and exit 1. Supply --decisions with the user's rulings for those IDs only and choose a new output file. A ruling needs id, reviewer, pass, excerpt and reason. The resulting human-adjudicated entries retain both votes.

Pass the completed file to replay or the pinned replay stage using --human. The review field records provenance. The human field holds only explicit human decisions. Existing human-only files still work. Review validation runs before any judge call. The summary counts false accepts and rejects against these business labels separately for each judge.

### Review notes for the frozen sample

The 21 structural verdicts reproduce three failures (S06 repeats 1 and 2, HP03 repeat 2). There are 25 failed tool receipts across the sample and zero evaluation errors. A later successful call alone does not establish that it resolved the original rejection.

| Evidence     | Question and counterexample                                                                                                                                                                   | Owner and missing evidence                                                                                                                                  |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HP03/2       | Timestamp comparisons for both actions were missed. Remove only the reschedule guard while retaining the absence timestamp. Compare against repeats 0 and 1.                                  | Evaluation maintainer to replay the actual boundaries and a different booking duration. Field counts cannot establish free eligibility.                     |
| S02/0 and /2 | Does the provider confirm receipt for this bill before access? Hold the parties and amount fixed and substitute debit success. Compare /1 for delegation without the literal agreement title. | Business reviewer to label /1 and an independent first-payment case. An approval-based counterexample must remain valid.                                    |
| V01/0        | 14 turns and 62,180 uncached tokens versus 5 and 10,126 on /1. Three model reads and a variation attempt failed. Which additional reads changed the decision?                                 | Agent maintainer to compare returned scope, recovery and incremental evidence before prescribing a shorter path. /2 still needs independent wording review. |
| HP06/2       | Four tool rejections preceded later successes for those tools. Distinguish receipt arrival, overdue unshipped goods and the initiation of a refund. Late delivery alone is insufficient.      | Runtime reviewer to test the 48-hour boundary. Business reviewer to separate receiver ambiguity from a missing start event.                                 |

The original S07 and HP02 controls each passed all three repeats. No human labels, new judge verdicts or agent improvement claims are implied.

## Pinned gate

Run the committed entry point from the repository root. Choose a full reviewed SHA, a new checkout outside the development directory and a new private output directory. The default local stage installs frozen dependencies, builds and tests 13 projects and verifies the exact 15 tracked example roots. Local success covers only that stage.

    node tools/evals/release-gate.mjs --revision "$REV" --worktree "$VERIFY_DIR" --output "$RUN_DIR"

Add --stage replay --archive "$ARCHIVE" to include local structural replay after the examples. Add --human "$REVIEWS" to compare the historical judge with accepted reviews. This stage never calls a judge.

Once authorized for judge-only calibration, set OPENAI_API_BASE_URL and OPENAI_API_KEY for the approved HTTPS endpoint. Local Magpie over HTTP on 127.0.0.1 additionally requires EVIDENCE_PI_AGENT_DIR pointing at the matching model catalog. The pinned judge is `openai:responses:auto/gpt-6.2-sol`. The following stage schedules 21 fixed replies, 22 development cases and eight holdout cases with the pinned judge. The provider enforces the spending limit. Missing flip explanations stop the run and leave the fixed report for review. Use a fresh run for formal acceptance.

    node tools/evals/release-gate.mjs --revision "$REV" --worktree "$VERIFY_DIR" --output "$RUN_DIR" --stage calibration --archive "$ARCHIVE" --human "$REVIEWS" --authorize --budget "$APPROVED_BUDGET"

The manual release-local and release-formal jobs use --checkout in an isolated CI checkout. Use a protected release-formal environment and an approved self-hosted runner with private archive and review paths (P5_ARCHIVE and P5_REVIEWS). Archive the run directory on controlled storage before runner cleanup. CI summarizes counts only.

For an authorized run add --stage formal --authorize --budget "$APPROVED_BUDGET" --archive "$ARCHIVE" --human "$LABELS". The budget records external approval. Enforce the spending limit at the provider. Set EVIDENCE_PI_AGENT_DIR to an isolated models.json directory with the Magpie model `auto/gpt-6.2-sol` configured for `openai-responses` at OPENAI_API_BASE_URL. Both generation and judging use that model in separate requests. Supply OPENAI_API_KEY separately. Use the completed review file above or human labels with a reviewer and reason. For each changed js or judge verdict include a matching nested object with pass and explanation. The runner checks the full 22 and 8 calibration case lists before spending, then runs fixed replay, calibration, targeted and full suites in order. Missing calibration inputs block the formal stage. The formal runner schedules all 12 targeted A trials concurrently, waits for a passing batch, then schedules all 9 targeted B trials concurrently. Full suites start after B passes and use their own concurrency settings.

Review status.json, logs and report digests before explicitly removing the dedicated worktree. A failed, invalid or interrupted run must keep its own directory. Choose fresh paths for a retry.
