---
title: 'Business acceptance: establish expectations before testing'
description: Trace signing occurrences to amount assertions and rejection cases, then account independently for real HTTP results, missing coverage and product evidence.
docType: how-to
targetsExempt: true
---

# Business acceptance: establish expectations before testing

Both signing requests returned `201`. One total was off by one fen. To explain why you would reject it before the service is available, take the [acceptance preparation task](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/signing-handoff.md). Never copy expectations from the implementation or a successful response.

## When to start and what to read

Check the [shared baseline](../concepts/parallel-development#start). From [`.evidence/INDEX.md`](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/INDEX.md), find `delivery/implementation/plan.json` and the card named by the manifest. Use Bash and jq at the **example repository root** to select the `verification` task. Record its full ID, the service task in `requires`, business prerequisites and `gaps`. No service is needed yet.

```sh
for flow in direct-order order-from-quotation; do
  scripts/tasks "$flow" "$flow#sign" |
    jq '.batches[].tasks[] | select(.responsibility == "verification")
      | {taskId, card, requires, prerequisites, obligations, gaps}'
done
```

Match both flow and occurrence in the card's `data.cases` and in `data.obligations` of `acceptance/evidence-acceptance.json`. Keep the original `obligationId` for review. A task's full list of obligations covers more than one call.

```sh
jq '.data.obligations[]
  | select(.flowId == "direct-order" or .flowId == "order-from-quotation")
  | select(.occurrenceId == (.flowId + "#sign"))
  | select(.assertion.kind == "json-equal" and .origin.field.name == "total_amount_minor")
  | {flowId, occurrenceId, operationId, obligationId, assertion}' \
  .evidence/acceptance/evidence-acceptance.json
```

## Sample expectation sheet for the acceptance owner

**Status: prepared only, no HTTP run.** Both cases belong to the `verification` task (ID prefix `implementation-task-f433ea4b`), which requires the `service` task (prefix `implementation-task-22479d54`). Compare `$["total_amount_minor"]` in fen using `json-equal` under `rule.order-total`.

- `direct-order` / `direct-order#sign`, smoke: start with an empty ledger. The buyer signs directly with an idempotency key. 3 × 1,500 = **4,500**.
- `order-from-quotation` / `order-from-quotation#sign`, happy: in a separate ledger, create the inquiry and quotation, then discover the signing action as the inquirer. 12 × 1,250 = **15,000**. Check `201`, `Location` and the detail readback for both. The quoted path also requires `ev:proposal`.

**Counterexample:** follow the same prerequisites but add `total_amount_minor` to an otherwise valid signing request. Look up the derived flow's own `#reject`, not the positive `#sign` or the earlier `201` for creating the inquiry.

```sh
flow=order-from-quotation__neg__sign__input-forbidden-field-total_amount_minor
jq --arg flow "$flow" '.data.obligations[]
  | select(.flowId == $flow and .occurrenceId == ($flow + "#reject"))
  | {obligationId, assertion}' .evidence/acceptance/evidence-acceptance.json
```

Expect `422`. Find this flow by `id` in `data.flows[]` and compare the actors, requests and order in `steps[]`. Change the variable to `direct-order__neg__sign__input-forbidden-field-total_amount_minor` for the other rejection. Repeat with the `__neg__sign__input-missing-required-quantity` suffix for missing quantity. Attach the queries and untested scope to the sheet.

## Run and read the example report {#report}

Use the application revision and scripts specified in the [four-layer results (#51)](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/acceptance-results.md). Do not substitute an earlier checkout's output directory. Prepare JDK 17, Maven 3.9, Docker Compose v2, a supported Node.js 22 release, npm and jq per the [example README](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/README.md). Disable mocks and MSW. The script starts a temporary database and real service and manages test actors and isolated data. Never target production.

```sh
scripts/install-evidence
scripts/evidence --version
scripts/evidence export --verify
scripts/accept
```

Add live pages in a separate run:

```sh
npm --prefix frontend ci
(cd frontend && npx playwright install chromium)
scripts/accept --with-ui
```

For each run save the exit status and the distinct `.evidence/reports/run.*/summary.json` path printed by the script. Set `SUMMARY` to the file printed for **this run**. Do not merge results.

```sh
jq '.layers | map_values({status, checks})' "$SUMMARY"
```

- `model`: check the release baseline, stories and export consistency. Investigate drift without rewriting artifacts to erase a failure.
- `business`: compare required scope with actual HTTP counts, unmet obligations and raw results. Match `flow`, `occurrenceId` and `assertions` in `suites[].steps[]` to the expectation sheet. A service that never started, an environment failure, zero cases, missing reports and omitted or skipped required cases cannot count as passes.
- `engineering`: list unit tests, integration checks and builds that ran. Distinguish a failed prerequisite from subsequent checks that did not run.
- `product`: without `--with-ui` this is `not_selected`. With it, compare actual pages and viewport coverage with [D1, Q1, O1 and other features](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/product.md). `pending_review` means human review is outstanding. Passing automation alone does not complete acceptance.

**Example rejection:** in the [isolated drill](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/change-drills.md), `order-from-quotation#sign` returned 15,001 fen and failed the original assertion. Trace the report through `scripts/tasks` and `triage.json` to [backend](./parallel-backend). If the response is 15,000 and only the page is wrong, give [frontend](./parallel-frontend) the network trace and screenshot. Preserve the failure and rerun the same scope after repair. Give the release owner the example and model revisions, tools, environment, layer decisions, raw report links, omission reasons, owners and commands. An old pass covers only its own revision and scope.
