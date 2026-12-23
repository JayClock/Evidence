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
  - apps/cli/src/commands/context.ts
  - apps/cli/src/commands/test.ts
---

# End-to-End Walkthrough: Delivering a Verifiable Backend with Evidence + AI Coding

`POST /commodity-orders` returned `201 Created` with `"total_amount_minor": 1` in the response body. Every unit test in the pull request was green—because the same coding session wrote both the controller and the tests from prose, and never tried smuggling a forged total in the request payload.

Use `commodity-rfp` to trace the two signing paths from the published capability card to the HTTP results.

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

Working in parallel? The [procurement handoff](../concepts/parallel-development#start) shows how four roles can start from one signing occurrence.

Use the procurement model to inspect the published expectations. For the full application, follow its repository’s setup and acceptance steps from the application root. [Procurement README](https://github.com/evidence-modeling/example-commodity-rfp/tree/48bd63d77ef59af2b37171bc6e261b297c7f0557#readme)

### Step 1: Verify the Publication

Run the installed CLI from the procurement model’s workspace root.

```sh
evidence check
evidence export --verify
evidence context 'direct-order#sign' --flow direct-order --audience frontend
evidence context 'order-from-quotation#sign' --flow order-from-quotation --audience testing
```

Open `.evidence/INDEX.md` and browse `.evidence/delivery/docs/index.html` offline. If you are migrating an older checkout, [rebuild the publication](../reference/workspace-layout#migrate-an-existing-workspace) before checking it.

### Step 2: Read the Two Signing Cases

Follow `tasks.md` from `.evidence/INDEX.md` to find the client and service tasks. `interactions.md` describes inputs, actions, and outcomes by occurrence.

Look up `signContractCommodityOrder` in `.evidence/delivery/implementation/manifest.json` and follow the slice entry’s `file`. Use `data.cases` in that card to compare `direct-order#sign` and `order-from-quotation#sign`. Each case binds its own calculation, prerequisite chain and detail read. Direct signing has no quotation dependency. Quoted signing starts at the quotation’s advertised action and returns a `Location` for the newly signed order. See the [one-card workflow](../how-to/ai-coding-workflow) for the command and shared protocol.

### Step 3: Reproduce the Override Rejection

For your own test deployment, set `TEST_URL` to the service address and `AUTH_PROFILES` to the path to its local test profiles. Reset its test ledger before replaying a different scenario.

```sh
evidence test --target "$TEST_URL" --auth-profiles "$AUTH_PROFILES" --rule input.forbidden_field --verbose
```

The attempt to supply `total_amount_minor` must return `422` and problem type `https://evidence.local/problems/input.forbiddenField`. If the service returns `201`, give the implementer the failing occurrence, the operation’s `contract.forbiddenFields`, and the `forbidden-field-accepted` entry in `.evidence/delivery/implementation/triage.json`. The shared `protocol.json` describes checking roles before validating fields. The [Bruno handoff](../how-to/ai-coding-workflow) shows how to replay a mapped request prefix and follow its negative case.

In the desktop Engineering Lens (`Shift+D`), select the matching story step and open its chain debugger. Use the test backend and run the prerequisites, then select the negative case to inspect the response.

### Step 4: Replay the Full Plan and Verify Export Integrity

Use role-specific HAL links and field ownership to [write tests in the product repository](../how-to/ai-coding-workflow) for submitted fields and amount formatting. Run the complete HTTP plan with the same test service and credentials from step 3 and omit `--rule input.forbidden_field`. Use `evidence export --verify` for offline publication verification.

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
