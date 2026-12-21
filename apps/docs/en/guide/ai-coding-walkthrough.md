---
title: 'End-to-End Walkthrough: Delivering a Verifiable Backend with Evidence + AI Coding'
description: Trace direct and quoted signing from one capability card through a modeled total override rejection and formal HTTP acceptance.
docType: guide
nxProjects:
  - cli
  - evidence-acceptance
nxTargets:
  - cli:build
  - evidence-acceptance:test
covers:
  - examples/commodity-rfp/.evidence/model/model.json
  - examples/commodity-rfp/reference-server/server.spec.mjs
---

# End-to-End Walkthrough: Delivering a Verifiable Backend with Evidence + AI Coding

`POST /commodity-orders` returned `201 Created` with `"total_amount_minor": 1` in the response body. Every unit test in the pull request was green—because the same coding session wrote both the controller and the tests from prose, and never tried smuggling a forged total in the request payload.

Use `examples/commodity-rfp` to trace the two signing paths from the published capability card to the HTTP results.

The core business rules cover two signing entry points:

- **Order from quotation (`order-from-quotation`)**: Follow the signing link on the quotation and submit `{"sku":"cotton-01","quantity":12,"unit_price_minor":1250}`. The server computes 12 × 1,250 = `15,000` minor units.
- **Direct order (`direct-order`)**: 3 units × 1,500 minor units = `4,500` computed server-side;
- On either entry point, sending `total_amount_minor` in the request body must fail immediately with HTTP `422` (`input.forbiddenField`).

## 1. Prose Spec + Unconstrained AI: Three Typical Failures

Handing an 800-word Markdown spec of these requirements to a coding assistant typically fails in three predictable ways:

1. **Divergent entry-point rules**: The assistant implements `POST /inquiries/{inquiryId}/quotation/commodity-orders` with derived pricing, then half an hour later implements direct `POST /commodity-orders` and leaves `total_amount_minor` optional—"use client value if provided, otherwise multiply."
2. **Brittle prompt guardrails**: Even with a bold line saying _"Never trust client-supplied `total_amount_minor`"_, the DTO still accepts extra properties and relies on a code comment. A forged request writes `1` minor unit with status `201`.
3. **Self-justifying green unit tests**: The assistant generates 15 unit tests built solely from happy-path inputs. A tired reviewer sees `15 passed` and approves the diff.

## 2. Switching to the Evidence Workspace: Four Steps to Green

Now run the same delivery against the `.evidence/` workspace exported from `examples/commodity-rfp`.

### Step 1: Verify the Publication

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp
pnpm evidence export --workspace examples/commodity-rfp --verify
pnpm evidence context 'direct-order#sign' --flow direct-order --workspace examples/commodity-rfp --audience frontend
pnpm evidence context 'order-from-quotation#sign' --flow order-from-quotation --workspace examples/commodity-rfp --audience testing
```

Open `.evidence/INDEX.md` and browse `.evidence/delivery/docs/index.html` offline. If you are migrating an older checkout, [rebuild the publication](../reference/workspace-layout#migrate-an-existing-workspace) before checking it.

### Step 2: Read the Two Signing Cases

Follow `tasks.md` from `.evidence/INDEX.md` to find the client and service tasks. `interactions.md` describes inputs, actions, and outcomes by occurrence.

Look up `signContractCommodityOrder` in `.evidence/delivery/implementation/manifest.json` and follow the slice entry’s `file`. Use `data.cases` in that card to compare `direct-order#sign` and `order-from-quotation#sign`. Each case binds its own calculation, prerequisite chain and detail read. Direct signing has no quotation dependency. Quoted signing starts at the quotation’s advertised action and returns a `Location` for the newly signed order. See the [one-card workflow](../how-to/ai-coding-workflow) for the command and shared protocol.

Start the reference server and load its local test profiles from the source checkout:

```sh
# Terminal 1: start the reference server (default port 8080)
pnpm example:commodity-rfp:server

# Terminal 2: export local test subject profiles
export EVIDENCE_ACCEPTANCE_AUTH_PROFILES="$(node --input-type=module -e 'import { fixtureProfiles } from "./examples/commodity-rfp/reference-server/server.mjs"; console.log(JSON.stringify(fixtureProfiles()))')"
```

### Step 3: Reproduce the Override Rejection

Run the forbidden-field check against the test server. Reset the test ledger before changing scenarios.

```sh
pnpm evidence test --workspace examples/commodity-rfp --target http://127.0.0.1:8080 --rule input.forbidden_field --verbose
```

The attempt to supply `total_amount_minor` must return `422` and problem type `https://evidence.local/problems/input.forbiddenField`. If the service returns `201`, give the implementer the failing occurrence, the operation’s `contract.forbiddenFields`, and the `forbidden-field-accepted` entry in `.evidence/delivery/implementation/triage.json`. The shared `protocol.json` describes checking roles before validating fields. The [Bruno handoff](../how-to/ai-coding-workflow) shows how to replay a mapped request prefix and follow its negative case.

In the desktop Engineering Lens (`Shift+D`), select the matching story step and open its chain debugger. Use the test backend and run the prerequisites, then select the negative case to inspect the response.

### Step 4: Replay the Full Plan and Verify Export Integrity

Use the [procurement reference client](https://github.com/JayClock/Evidence/blob/main/examples/commodity-rfp/README.md#运行-web-客户端验收) to check the displayed amount and actual submitted fields. It collects client evidence independently of the HTTP replay below.

```sh
pnpm example:commodity-rfp:accept
pnpm evidence export --workspace examples/commodity-rfp --verify
```

The first command runs the current plan against the reference service on an ephemeral port and prints the observed flow, step and drift counts. The second checks the exported files without invoking the service. Use `pnpm example:commodity-rfp:accept-python` to replay the same plan against the Python implementation.

## 3. Side-by-Side Comparison

| Dimension                    | Prose Spec + Self-Authored Tests                          | Evidence Slices + Black-Box HTTP Suite                                                             |
| ---------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **Where humans review**      | Skimming hundreds of generated implementation lines       | Confirming rules & stories upfront; forwarding raw HTTP failures if needed                         |
| **Cross-entry consistency**  | Depends on prompt memory across long sessions             | Both entry paths have distinct cases and derived negative checks in one card                       |
| **Derived field protection** | Prompt warnings routinely leak into DTOs                  | `input.forbidden_field` and `contract.forbiddenFields` probe every write endpoint                  |
| **Protocol & race checks**   | Idempotency, conditional GET, and races are often skipped | `evidence test` covers `idempotency.*`, `cache.conditional_get`, and `concurrency.singleton_race`  |
| **Switching backend stacks** | Rewriting the service requires rewriting unit tests       | Keep `.evidence/` unchanged and run the exact same `evidence test` suite against Go, Java, or Rust |

## Boundaries and Tradeoffs

Do not force this workflow onto simple CRUD admin tables, single-purpose scripts, or pass-through proxies with no multi-party rules—pre-modeling timelines adds overhead you do not need. Running black-box acceptance also requires resetting or isolating your test ledger (and configuring local test auth profiles) between independent flows so singleton slots do not collide.

Whenever a service enforces multi-party commitments, server-owned calculations, and repeated iterations across human or AI contributors, locking down an immutable contract and black-box exam pays off quickly compared to hunting subtle regressions in generated diffs.

## Next Steps

- Apply this loop to your own service: [Driving AI Coding with Evidence: Context Slicing & Incremental Black-Box Acceptance](/en/how-to/ai-coding-workflow).
- Automate contract diffing and acceptance gates in GitHub Actions: [Integrate CI Contract & Acceptance Gates](/en/how-to/ci-gates).
- Explore more multi-contract and compensation examples: [Examples and Workflows](/en/guide/examples).
