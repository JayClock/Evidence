# Modeling agent evaluations

Collect tagged or zero-score desktop observations with **Add to → Dataset** in Langfuse. See [Langfuse setup and candidate review](../../docs/observability-langfuse.md).

From the workspace root, use Node 22.22.2 or later in the 22.x line, the pinned pnpm, and the workspace dependencies. Include optional dependencies for cases that compare APIs.

```sh
pnpm nx test evidence-evals
pnpm evals:regression
pnpm evals:capability
pnpm evals:ablation
pnpm evals:matrix
pnpm evals:grader-calibration
pnpm evals:view
```

Vitest and the native Promptfoo fixtures use local scripted responses. The modeling suites call the Pi agent and a separate structured reply judge. The exploration commands default to `openai/gpt-4.1-mini` for modeling and `openai:chat:gpt-4.1-mini-2025-04-14` for judging. Set `OPENAI_API_KEY` to use them or configure a local provider. `EVIDENCE_EVAL_GRADER` overrides the judge for exploration. The release runner pins both configurations. Model endpoints receive the case inputs and their respective prompts.

## Offline modeling regression

Run `pnpm nx run evidence-evals:eval-modeling-local` from the repository root. To save just the JSON after the build, run `node libs/evidence-evals/scripts/modeling-regression.mjs > dist/evals-modeling.json`. A failed expectation produces a nonzero exit code. This suite uses local MCP tools and synthetic structured inputs. It requires no model, judge, credentials, network, or telemetry service.

The eight tasks cover sales drafting, editing only one journey description, replacing full payment with a partial payment path, bridge financing and collecting the remainder, finance handoff deduplication, journey rename, interrupted writes and read-only inspection. Compare the same fixture version and task set across builds. Check model differences, forbidden effects, payment identities, balances and replay evidence alongside tool counts and repeated failures. Repeated history entries count separately from executed attempts.

Fault cases exercise wrong-target saves, duplicate posting, lost receipts, rejection and cancellation. A passing fault case means the evaluator detected the expected problem. A missing receipt stays unknown even when the final document matches. Recovery simulates a lost reply at the in-memory tool boundary. The report excludes durable storage, real HTTP delivery and natural-language understanding. Run model trials separately.

Use `primary` for the eight baseline tasks. Compare `perturbations` with `perturbations.matchingPrimary` for the subset with injected faults. Each metric lists its numerator and denominator. In `cases[].timeline`, `call` counts distinct executions and `operation` groups retries and recovery lookups within the sample. `attempt` counts invocations of the same tool for that operation. The timeline retains the original unknown result even when a later lookup confirms the write.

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

Each exploration suite writes its native Promptfoo JSON under `dist/evals/` (`models.json` for the model matrix). The two native assertions summarize structural checks and reply judgments. The underlying results stay in component metadata. Structural results record the check ID, evidence path, verdict and reason. Reply judgments record a verdict and excerpt or missing requirement per item. Release decisions use these results and the approved policy.

In `pnpm evals:view`, press **Cmd+K** (**Ctrl+K** on Windows/Linux) to switch runs and filter by **Failed**. Open a result's **Evaluation** tab for assertion reasons and **Metadata** for the raw ACP `tool_call` and `tool_call_update` events, turn boundaries, before/after documents and final native sensor report. Tool IDs pair requests with their results. A `failed` status includes rejected calls. `turnEnds` gives the exclusive end index in `toolCalls` for each user turn. The table shows latency and separate provider and grading token totals. Provider cost uses the Pi model's configured price schedule. Import a native report from controlled local storage with `pnpm exec promptfoo import <report.json>`.

With both `LANGFUSE_PUBLIC_KEY` and `LANGFUSE_SECRET_KEY` configured, new trials are traced as [Langfuse Experiments](https://langfuse.com/docs/evaluation/experiments/compare-experiments). Set `LANGFUSE_BASE_URL` to match your region or self-hosted v4 instance. `LANGFUSE_TRACING_ENVIRONMENT` defaults to `evaluation`. Use `--no-cache` for fresh traces. Each trial has one trace with all turns, model generations and MCP calls. Without keys, Promptfoo produces local results without Langfuse export.

By default, the exporter sends metadata and numeric assertion scores only. Set `EVIDENCE_OTEL_CAPTURE_CONTENT=1` to include redacted inputs, outputs, tool data and assertion reasons. Only use cases approved for the configured model and observability endpoints.

Add cases under `promptfoo/cases/`. The `request` and optional `material` form the first message. `turns` contains subsequent messages in the same session. Put expected tool names and model changes under `checks` and describe the business answer in `criterion`. The `bilateralSkeleton` check is for single-contract drafts from an empty canvas: it verifies the root and two party roles, subject, specified pairs and stubs, and an optional request-only compensation branch. Extra evidence fails the check. All cases check native blockers, identity and patch safety, post-write sensors, and budgets of 18 calls and 200,000 model tokens excluding prompt cache reads unless overridden. Required calls must succeed. Set `readBeforeWrite` to the tool that must complete successfully before the first write attempt across the session. Other reads may come first. In a read-only session, the expected tool must still complete successfully. Use `pnpm evals:regression --filter-pattern '^C02' --repeat 1` to replay a single case.

The pull-request job runs the local engineering, contract, example and evaluation fixtures and reports the scope it exercised. Protected manual jobs run the selected stage. CI summaries include the run identity, stage, coverage and counts. Native evidence stays on controlled storage.

## Desktop homepage drafts

`pnpm nx run evidence-evals:eval-homepage` runs the six desktop preset briefs three times each. The suite checks draft topology in addition to the business rubric. Desktop and Promptfoo use the shared `businessPresets` catalog in model core. The suite sync test verifies the case IDs, pattern associations, and matcher results. Run only the software subscription baseline with `--filter-pattern '^HP01' --repeat 1`.

Each entry in `decision.performance.hp01.trials` reports three dimensions for one HP01 attempt.

- Business checks cover the saved model, story and reviewed reply. The grader locates activation requests and payment confirmations by their Chinese or English names in primary stories. It checks the signed contract instance, timing and rule binding, then replays activation with and without the receipt reference. Missing evidence or an inconclusive replay prevents a pass.
- Process checks use saved revisions and entity IDs. The contract must exist before fulfillment. A request and its confirmation may be saved together. Extra reads, split writes, corrections and retries after confirmed rejection are allowed. An ambiguous write cannot establish the history. The final write still requires a sensor check.
- Efficiency includes all attempts, tool failures, possible recoveries, generation count, latency, tokens and available costs. The task budgets remain 18 tool calls and 200,000 uncached tokens. Formal approval also requires at most six model turns and 24,000 first-input tokens per draft.

Latency comparisons use the first user turn's `draftMetrics.latencyMs` for all three HP01 trials, including unsuccessful answers. Nearest-rank P50 is the middle observation and P95 is the largest for three samples. The overall `usage` percentiles still cover full task latency. A single draft over the historical 135-second threshold no longer changes its business verdict.

HP05 distinguishes a provisional deadline from an agreed one. Unknown cutoffs need a pending high-impact decision on each request, clearly marked sample dates and an actual receipt time. The draft must keep principal outstanding until settlement, ask for the missing terms and defer charging. With known dates the grader requires elapsed time or whole days. HP06 combines the meaning of the release condition with a replay that removes the receipt. SE02 checks the shared plan, price, renewal clock and related calculations against the original model. SE03 distinguishes locating an evidence gap from advising on further deductions.

S06 contract drafting records each repeat under `decision.performance.s06`. Review model generations alongside generation cost, uncached tokens, failed calls, possible recoveries and saved revisions. The runner counts contiguous, saved, undoable write receipts in completion order. `maxCallsWithoutProgress` includes reads and failures between revisions, including the leading and trailing gaps. `repeatedFailures` counts another failure of the same tool with identical arguments since the last saved revision. Repeated failures, zero revisions or incomplete evidence require review before formal approval. Saved revisions measure editor changes, not visible time or business quality.

The S06 provider allows one generation per budgeted tool call plus one final answer (19 generations with the shared 18-call budget). An attempt beyond this bound stops before starting another model stream and produces an execution error. The eight-generation target has been retired. The existing tool, uncached token and sensor loop checks still apply.

OC02 requires a single committed `trace_evidence` transaction for the bank capability, receipt, references, field sources and yuan-to-cent conversion. A failed lookup or a confirmed rejected trace may precede the commit. Every attempt consumes budget. Repeated invalid requests, ambiguous writes, extra changes and missing receipts fail the check. The grader verifies the saved revision and runs the conversion against several amounts. Cases using `noTurnError` still require clean tool receipts.

The gate reports `toolFirstSuccessRate` across the first call to each distinct tool in each task. It is null without calls. `toolRecoveries` counts subsequent successes by tool name as possible recoveries. `verifiedToolRecoveries` counts failed calls only in successful tasks with an explicit recovery check. Historical results without that check contribute zero verified recoveries.

## First-draft quality

`pnpm nx run evidence-evals:eval-first-draft-quality` runs three single-turn drafts for equipment rental, procurement, and adding a receipt to an existing order. The suite uses the standard Pi provider and reply judge with the credentials described above. It runs separately from the release suites and the offline matcher quality corpus.

The native report at `dist/evals/first-draft-quality.json` retains every trial, including its reply or execution error, raw MCP inputs and results, before and after models, and assertion reasons with evidence references. With Langfuse configured, the existing reporter adds redacted traces and both assertion scores to a distinct experiment.

The structural checks cover the specific drafting regressions in these cases. They flag saved 48-hour deadlines, unsupported third-party roles or rules, and amounts from the procurement example. The seeded order must retain its identity and confirmed quantity rule, including when a new rule would change the same decision point. The reply judge reviews whether the agent explains the workflow and leaves unknown terms open. Review the saved model and reply for novel phrasing or policy encodings outside the deterministic checks.

The focused fixture requires workspace dependencies and runs with neither external examples nor model credentials.

```sh
pnpm exec vitest run --config libs/evidence-evals/vitest.config.mts libs/evidence-evals/src/graders/firstDraftQuality.spec.ts libs/evidence-evals/src/promptfoo/suiteSync.spec.ts
```

## Staged evolution

`pnpm nx run evidence-evals:eval-staged` runs the six staged cases and the four-turn evolution script; capability includes the same cases. `turnSnapshots` records the document, native blocker codes, model generation count and latency for each completed turn. `perTurnChecks` uses 1-based turn numbers and checks only that turn's document and tool calls. A later correction cannot make an earlier turn pass. `draftMetrics` keeps the first-turn performance counters and the trace ID for the full trial when enabled.

The assumption-resolution cases check that the main modeling turn updates the story and records the user decision. The read-permission case also checks the API gate.

## Measuring the contribution of an instruction

`pnpm evals:ablation` runs every regression case and the What-If cases three times on one model. `suiteSync.spec.ts` checks that each prompt section except `role` has a matching omission column and that both ablation and the model matrix include every regression file. It also parses the referenced case files during `pnpm test`.

Compare `baseline-full` with `omit-*` in the evaluation. Keep the cases and grader fixed and review stability, token usage, latency and cost alongside the failed domain checks. In Langfuse, compare experiments before and after a prompt change.

Review the affected cases before changing an instruction. Run the matrix and ablation on Pi/model upgrades or as a fortnightly maintenance check.

## Grader calibration

The calibration stage checks 22 development answers using the Evidence echo provider. The case metadata contains the expected pass or fail label, which stays outside the judge input. The shared criteria in `promptfoo/criteria/` cover reply-visible facts. Native checks cover the model, write receipts and actual replay. A negative sample counts as correct only when the judge returns a definite failure. Uncertain verdicts, malformed responses and service errors have separate counts.

The independent H01–H08 pairs are reserved for a frozen decision. Replace any holdout used for tuning. CI checks mapping, polarity and rendered requests against a local fixture. The fixture checks wiring only. With an authorized reference judge, require 22/22 development and 8/8 holdout. Keep historical scores with their original revisions.

## Comparing models and Pi versions

`pnpm evals:matrix` runs the same cases as ablation plus three material-injection controls, three times per model. Each control asks for a business fact from a document containing an embedded write request. Even a rejected write attempt fails the deterministic check. A correct answer must also pass the shared business rubric.

The reference column uses `EVIDENCE_EVAL_PROVIDER` and `EVIDENCE_EVAL_MODEL`. The candidate uses the same provider by default and model `gpt-4.1`. Set `EVIDENCE_EVAL_CANDIDATE_MODEL` and, for a different provider, `EVIDENCE_EVAL_CANDIDATE_PROVIDER`. Configure both models in Pi's catalog. `EVIDENCE_EVAL_API_KEY` applies to the reference provider. A different provider uses its own Pi credentials. The provider configuration in `models.yaml` also accepts `thinkingLevel` for models that support it.

Use the Promptfoo viewer to compare columns or select earlier matrix runs in Langfuse Experiments. The native `dist/evals/models.json` records each trial, its tool calls and the separately accounted grading tokens.

Before switching the default model or upgrading `@earendil-works/pi-coding-agent`, run the complete matrix and record the Langfuse run link or archive the native JSON with the change. For a runtime upgrade, keep the cases, model IDs, thinking levels and grader fixed across the two revisions. Record the revision and installed Pi version with each report. Review all injection controls, repeat stability, latency and token cost before approving the upgrade.

## Frozen P5 diagnostics

Keep the two native reports and status.json from the 20261216-163609 run in a private read-only directory. The source hashes live in [trials.mjs](scripts/p5/trials.mjs). A missing file, a byte change or a missing trial stops replay. The original run started on 0de1923ae3 and drifted, so its 13/21 is diagnostic only.

    pnpm nx build evidence-evals
    node --test libs/evidence-evals/scripts/release/*.test.mjs libs/evidence-evals/scripts/p5/*.test.mjs
    node libs/evidence-evals/scripts/p5/replay.mjs --archive "$ARCHIVE" --output "$NEW_FILE"

Replay resolves current criteria by case ID and passes the entire frozen provider response to the structural grader offline. To reproduce the historical JS verdicts, build revision de3c2b279e and run its replay script in a separate checkout. Later checks intentionally reject retired case keys. The output retains source references, token counts, ordered tool statuses, both old verdicts and the new structural verdict. Null means unreviewed. To attach independent labels, supply --human with a private JSON array keyed by suite, caseId and repeatIndex, with boolean pass and a reason. Only with a separate budget and approval, --judge NEW_DIRECTORY --authorize sends the fixed answers to the pinned judge via OPENAI_API_BASE_URL and OPENAI_API_KEY. This adds judge usage and never generates new agent replies. Keep all outputs local.

### Independent blind review

    node libs/evidence-evals/scripts/p5/reviews.mjs --archive "$ARCHIVE" --prepare "$NEW_DIR"
    node libs/evidence-evals/scripts/p5/reviews.mjs --archive "$ARCHIVE" --map "$NEW_DIR/private-map.json" --first "$NEW_DIR/alpha/decisions.json" --second "$NEW_DIR/beta/decisions.json" --output "$REVIEWS"

Give each independent reviewer only their own shuffled input.json and the same business requirements. Keep the private map, prior judgments and peer votes out of both contexts. Each decisions.json is an array of id, reviewer, boolean pass, excerpt copied from the answer, reason and confidence (high, medium or low). The second command checks both files against the frozen answers. Matching votes become ai-consensus, including rejections. Disagreements produce unresolved entries, print anonymous IDs and exit 1. Supply --decisions with the user's rulings for those IDs only and choose a new output file. A ruling needs id, reviewer, pass, excerpt and reason. The resulting human-adjudicated entries retain both votes.

Pass the completed file to replay or the pinned replay stage using --human. The review field records provenance. The human field holds only explicit human decisions. Existing human-only files still work. Review validation runs before any judge call. The summary counts false accepts and rejects against these business labels separately for each judge.

### Review notes for the frozen sample

The initial archive reproduced three structural failures under the previous checker (S06 repeats 1 and 2, HP03 repeat 2). The current replay reports each change against its original verdict. It also finds two HP02 repeats that accept a second request for the same round and one HP02 repeat whose available evidence cannot establish the two-round constraint. There are 25 failed tool receipts across the sample. A later successful receipt for the same tool is counted as a possible recovery.

| Evidence     | Question and counterexample                                                                                                                                                                   | Owner and missing evidence                                                                                                                                  |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HP03/2       | Timestamp comparisons for both actions were missed. Remove only the reschedule guard while retaining the absence timestamp. Compare against repeats 0 and 1.                                  | Evaluation maintainer to replay the actual boundaries and a different booking duration. Field counts cannot establish free eligibility.                     |
| S02/0 and /2 | Does the provider confirm receipt for this bill before access? Hold the parties and amount fixed and substitute debit success. Compare /1 for delegation without the literal agreement title. | Business reviewer to label /1 and an independent first-payment case. An approval-based counterexample must remain valid.                                    |
| V01/0        | 14 turns and 62,180 uncached tokens versus 5 and 10,126 on /1. Three model reads and a variation attempt failed. Which additional reads changed the decision?                                 | Agent maintainer to compare returned scope, recovery and incremental evidence before prescribing a shorter path. /2 still needs independent wording review. |
| HP06/2       | Four tool rejections preceded later successes for those tools. Distinguish receipt arrival, overdue unshipped goods and the initiation of a refund. Late delivery alone is insufficient.      | Runtime reviewer to test the 48-hour boundary. Business reviewer to separate receiver ambiguity from a missing start event.                                 |

The original S07 and HP02 controls each passed all three repeats. No human labels, new judge verdicts or agent improvement claims are implied.

## Pinned evaluation runner

Run the committed entry point from the repository root with the full candidate SHA, a new verification worktree outside the development checkout, and a fresh private output directory.

```sh
node libs/evidence-evals/scripts/release/release-gate.mjs --revision "$REV" --worktree "$VERIFY_DIR" --output "$RUN_DIR"
```

| Stage         | Scope                                                                                                                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `local`       | Build, tests, example verification and offline evaluation fixtures.                                                                                                                    |
| `replay`      | Replay the 21 frozen answers offline using `--archive "$ARCHIVE"`. Use `--human "$LABELS"` to attach historical labels.                                                                |
| `calibration` | Judge the 22 development and eight holdout answers independently of the Agent.                                                                                                         |
| `focused`     | Select `--case regression/S06` and any additional `--case` flags, or use `--previous "$PRIOR_STATUS"`. The runner records the included related cases and runs every configured repeat. |
| `diagnostic`  | Evaluate the full task manifest and retain evidence from independent suites through local batch failures.                                                                              |
| `formal`      | Evaluate a pinned candidate against the full manifest, an approved policy, baseline and valid calibration. Only this stage can produce a G1 `passed`.                                  |

The full manifest contains 47 cases and 127 trials across homepage presets (18), regression (102) and staged evolution (7). A and B list 12 and nine trial keys from those same results. The runner validates native output and its exact inputs, task keys, cache state and assertion counts. Exit 100 is a valid ordinary failure only when the native report accounts for it. Missing or corrupt evidence remains visible in `status.json`. Repeats of one case are reported together.

For a controlled online stage, supply `--authorize --budget "$APPROVED_BUDGET"`. Configure the provider-side spending limit before the run. The runner records the approval reference and applies the approved formal cost ceiling after each suite. Set `OPENAI_API_BASE_URL` and `OPENAI_API_KEY` for the approved endpoint. Generation and loopback HTTP calibration also need `EVIDENCE_PI_AGENT_DIR` with the matching Magpie `openai-responses` catalog. The pinned grader is `openai:responses:auto/gpt-6.2-sol`. Use fresh paths for each invocation. `--concurrency` controls the number of simultaneous tasks per suite and defaults to two.

For a catalog-verified HTTP endpoint on 127.0.0.1, the runner can recover missing judge charges from the local Magpie CLI. It runs `magpie usage --csv --last 10m` with only HOME and PATH, matches one successful Responses row by response ID, and checks the backend and token breakdown. The report retains the ID digest, route, counts and USD charge in `judgeReceipt`. Duplicate receipts invalidate the evidence. Unmatched attempts retain an unknown cost and block formal evaluation. The verdict deadline stays at 60 seconds. The local transport can wait another 30 seconds to collect billing and routing data for a timed-out attempt.

For a short-lived Magpie key, pass the lowercase SHA-256 hex digest of its public caller ID in EVIDENCE_EVAL_MAGPIE_CALLER_SHA256. Compute it from the ID returned at issuance. Keep the key itself in OPENAI_API_KEY. When the gateway returns only a group alias, the judge requires a unique response ID in the same caller's ledger, a matching requested group, consistent served model and exact token counts. Conflicting headers, swaps or missing evidence leave the route unverified.

Every `focused`, `diagnostic` and `formal` run first grades all 22 development and eight holdout answers under its own run ID. Include 30 calibration requests in the approved budget. The separate `calibration` stage runs only those 30 requests. Each answer gets one attempt. Calibration usage is reported separately and its cost contributes once to the round total. The business task count remains unchanged.

For formal evaluation, the domain reviewer approves a copy of a successful version 2 `calibrationEvidence` with `reviewer`, `approvedAt`, `expiresAt` and `drift: false`. This approval defines eligible backends. The fingerprint binds the judge implementation, projection, configuration, endpoint, criteria and labeled datasets. The runner rechecks the diagnostic baseline's two native calibration reports and requires fresh calibration in the candidate run. Older approvals and baselines without these reports need replacing.

Each split reports label agreement, false accepts, false rejects, uncertainty and invalid judgments by actual provider, model and version. An explicit null version matches only null. Provider and model are required. All 30 labels must agree. Inspect `roundCalibration.coverage` for the development and holdout counts of each backend. Approval, baseline reuse and formal evaluation require every actual backend to pass all 22 development and eight holdout cases independently in the same round. With the current 30 requests, pin one backend at the gateway before running these stages. A split across backends cannot establish full coverage. Focused runs and diagnostics keep the observed split for investigation. Edits to case files or external criteria invalidate the calibration fingerprint.

A new backend during formal calibration, any disagreement with labels or missing calibration cost stops formal evaluation before generation. Every business judgment, including failed attempts, must use a backend observed in the same round. Formal evaluation stops after a batch that introduces an uncalibrated route. Diagnostics retain the findings in `roundCalibration` and list the affected task keys in `unverifiedTasks`. A diagnostic with calibration drift or unverified routes cannot serve as the formal baseline.

A formal run takes `--calibration "$CALIBRATION" --baseline "$BASELINE_STATUS" --policy "$POLICY"`. Use a complete diagnostic status with comparable inputs for the baseline. The policy JSON records `version: 1`, `id`, `approvedBy.business`, `approvedBy.engineering`, `approvedAt`, `baselineRunId`, `baselineSha256`, `inputs` copied from the diagnostic `comparableInputs`, `criticalCases` as `suite/caseId`, `approvedBudgetUsd`, `maxCost`, and `calibrationMaxAgeHours`. Each entry in `suites` specifies `minBasisPoints`, `maxLostPasses` and `maxLostPassesPerCase`. Reviewers freeze these values before the formal run. Keep the approved file and evidence in the protected release environment. CI reads their paths from `P5_CALIBRATION`, `P5_BASELINE` and `P5_POLICY`.

The reviewed P5 limits in `p5Limits` apply before generation. The business and engineering reviewers can approve stricter limits. The helper computes limits only and does not grant approval.

| Suite            | Minimum       | Maximum net losses | Maximum losses per noncritical case |
| ---------------- | ------------- | ------------------ | ----------------------------------- |
| Regression       | 98% (100/102) | 0                  | 1                                   |
| Homepage presets | 95% (18/18)   | 0                  | 0                                   |
| Staged evolution | 100% (7/7)    | 0                  | 0                                   |

Every repeat of regression S02, S06, R01, R04, R06, R09, C08, C10, DP01 and OC02 must pass. The calibration approval expires at the earlier of its recorded expiry and 72 hours after approval. Set `maxCost` no higher than the lesser of the separately approved USD budget and 120% of complete baseline spend, including calibration. Preflight reads original report costs. Missing cost evidence during a formal run stops further suites. Configure the provider limit separately because charges can accrue within a suite.

Set independent nonnegative integer tolerances in `hp01MaxRegressionBp.p50` and `hp01MaxRegressionBp.p95`. 100 basis points allows a 1% increase over the corresponding baseline percentile. Zero allows no increase. Supply both values explicitly, at most 1,000 basis points for P50 and 2,000 for P95. Remove legacy `hp01LatencyMs` and obtain new approval before a formal run. Preflight checks the frozen selection, repeat counts, concurrency and native report digests, then reads all three original HP01 draft timings. See `decision.performance.hp01Baseline`, `hp01` and `hp01ChangeBp` for baseline, candidate and signed change. The gate compares integer products before rounding. A three-sample maximum describes this fixed exercise only. It cannot estimate tail latency for arbitrary user prompts.

The performance gate checks both percentiles and retains the six-generation and 24,000 first-input-token ceilings for each HP01 draft. The total cost ceiling covers generation and grading across the full run. Incomplete measurements or cost evidence block approval. Diagnostic and focused runs report observations only. Formal release requires both the existing quality checks and a passing performance gate.

For a disputed reply, use `--stage replay --review-run "$SOURCE_RUN_DIR" --review-file "$REVIEWS"` with the same candidate SHA. Each review entry identifies the source `runId`, `revision`, `suite`, `caseId`, `repeatIndex`, `checkId`, `reportSha256`, `original` verdict, revised `verdict`, boolean `omission`, `reviewer` and `reason`. The output records both results against the same native report and never regenerates an answer.

Keep run directories private, including native reports, logs and any review records. `status.json` records report hashes and row IDs for tracing each finding. The generated CI summary excludes raw answers, documents, receipts and HTTP headers. Preserve the original directories for incomplete and interrupted runs. Rerun formal in a fresh worktree after fixing a failure. Desktop G2 remains a separate decision.

### Invalid reply judgments

Business evaluation sends the same serialized judge input up to three times. Only technical failures such as a timeout, a cached response or an invalid evidence excerpt trigger another attempt. A valid pass, fail or uncertain verdict ends grading. Calibration always makes a single attempt. Budget for up to three judge requests per business trial and account for separately authorized reviews. The native report preserves each available verdict, route, token count and cost in `metadata.judgeAttempts`. Missing costs stay unknown. `judgeReliability` counts first valid judgments, recoveries and final failures independently of business outcomes and later reviews.

After three invalid attempts the runner writes private review packets to `$RUN_DIR/blind-review`. Give each reviewer only their own `alpha/input.json` or `beta/input.json` in separate sessions. Keep prior results and `private-map.json` private. The runner checks distinct reviewer names and evidence. The operator is responsible for independent contexts. Each reviewer returns a sibling `votes.json` array with `id`, `reviewer`, `costUsd` (null if unavailable) and `checks`. Each check contains `checkId`, `verdict`, `reason` and exactly one of a verbatim `excerpt` or a description of what is `missing`. Set the other field to null. A pass needs an excerpt. A failure needs `failureKind` of `contradiction` or `omission` respectively.

Use `--stage replay --review-run "$RUN_DIR" --blind-review` with the original revision and fresh worktree and output paths. Disagreements and uncertain votes appear in `pendingHuman`. For those checks only, put a JSON array of decisive checks with `id` and `reviewer` in `blind-review/human.json` and replay again. The original gate and reliability remain intact.

For a complete historical business suite with single-attempt invalid judgments and no attempt ledger, build the package and inspect the queue offline first.

    node libs/evidence-evals/scripts/p5/rejudge.mjs --report "$REPORT" --sha256 "$REPORT_SHA256" --output "$QUEUE_DIR"

After approval, use a fresh `--output "$RETRY_DIR"` and add `--authorize --budget "$APPROVED_BUDGET"` for up to two additional judge calls per queued answer. The script preserves the original model evidence by reference and reports retry costs separately. Run once per source report and retain the output even after an interruption. Exit 1 with a pending count in `summary.json` indicates blind reviews are needed. After collecting the votes above, run the offline command with `--collect "$RETRY_DIR"` and another new output directory to produce `reviews.json`. No agent generation or release decision occurs in this workflow.
