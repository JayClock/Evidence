# Modeling agent evaluations

From the workspace root, use Node 22.22.2 or later in the 22.x line, the pinned pnpm, and the workspace dependencies. `pnpm api:setup` provisions the comparator for cases that ask for API differences.

```sh
pnpm nx test evidence-evals
pnpm evals:regression
pnpm evals:capability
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

`dist/evals/regression.json` contains 16 cases with three independent sessions each. Every iteration must pass both the deterministic checks and the binary business rubric. `dist/evals/capability.json` contains four exploratory cases. Promote a case after reviewing its tool calls and verifying repeated passes with the reference model.

In `pnpm evals:view`, open a result's **Evaluation** tab for assertion reasons and **Metadata** for the raw ACP `tool_call` and `tool_call_update` events, turn boundaries, before/after documents and final native sensor report. Tool IDs pair requests with their results. A `failed` status includes rejected calls. `turnEnds` gives the exclusive end index in `toolCalls` for each user turn. The table shows latency and separate provider and grading token totals. Provider cost uses the Pi model's configured price schedule.

Add cases under `promptfoo/cases/`. The `request` and optional `material` form the first message. `turns` contains subsequent messages in the same session. Put expected tool names and model changes under `checks` and describe the business answer in `criterion`. All cases check native blockers, identity and patch safety, post-write sensors, and budgets of 18 calls and 200,000 model tokens unless overridden. Required calls must succeed. Use `pnpm evals:regression --filter-pattern '^C02' --repeat 1` to replay a single case.

The PR workflow runs the base and proposed revisions, posts both pass rates and retains the proposed result JSON as an artifact. The first PR introducing the suite establishes its baseline. Manual dispatch also records capability results. Capability assertion failures are informational.
