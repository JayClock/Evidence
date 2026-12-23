---
title: Parallel development from release to acceptance
description: Use two purchase order signings to split product, backend, frontend and acceptance work and trace changes back to the affected features.
docType: concept
---

# Parallel development from release to acceptance

[See the delivery timeline](../guide/parallel-record) for four independent workspaces using the same order search brief. Follow the work from kickoff through handoff and integration.

A buyer can sign directly or accept a quotation. Both paths create the same kind of order. Without a live quotation, the backend team can implement totals, the frontend team can replay scenarios, and a tester can find the expected amounts. Nobody can claim that signing against a real quotation works yet.

<script setup>
import { withBase } from 'vitepress'
</script>

<figure class="ev-diagram-card">
  <img :src="withBase('/diagrams/parallel-development-en.svg')" alt="From one release to work items, obligations and run evidence" />
  <figcaption class="ev-diagram-caption">Stories and rules identify the actors and the checks. Compare the work delivered for each actor with those checks. The dashed arrow marks work to reopen after a change.</figcaption>
</figure>

| Pick a path                                          | Hand over now                                                                                | What must wait                                                                |
| ---------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [Product design](../how-to/parallel-product)         | Give both teams user goals, Q1 read needs and recovery criteria                              | Business owners settle permissions and terms; product reviews the experience  |
| [Backend](../how-to/parallel-backend)                | Give the client and testers a signing implementation, rejection cases and a service revision | Testing the quoted path needs an isolated ledger, actors and a real quotation |
| [Frontend](../how-to/parallel-frontend)              | Show product the typed requests, action sources and replay traces                            | Integrate without mocks; verify states and amounts in the live UI             |
| [Business acceptance](../how-to/parallel-acceptance) | Give the release owner independent expectations, counterexamples and rerun instructions      | Judge HTTP only after a real response; report UI and manual review separately |

## Start with one work link {#start}

Open the [signing handoff (#50)](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/signing-handoff.md) and its [release index](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/INDEX.md). You can read them online without a desktop app, installed skills or chat history. To work locally, download or check out one complete revision of the [procurement example](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/README.md). Run all commands at the **example repository root**. For four-layer reports use the script revision in the [recorded runs (#51)](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/acceptance-results.md); earlier checkouts did not have this reporting feature.

1. The published baseline is `commodity-rfp` at `48bd63d`. Follow `.evidence/INDEX.md` to `delivery/implementation/`. Check the handoff's `modelDigest` and `policyDigest` against `source` in both `manifest.json` and `plan.json`. Match the slice's `semanticDigest` to the card's `source.contentDigest`. Stop and resolve any mismatch.
2. Choose a responsibility in [tasks.md](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/delivery/implementation/tasks.md#L79-L108). Use `occurrences` and `sliceKey` in `plan.json` to find the manifest entry and open its `file` relative to the manifest. The example script and jq perform this read-only lookup without installing the CLI.

```sh
for flow in direct-order order-from-quotation; do
  scripts/tasks "$flow" "$flow#sign" |
    jq '.batches[].tasks[] | {responsibility, taskId, requires, card, calls}'
done

card=$(scripts/tasks order-from-quotation 'order-from-quotation#sign' |
  jq -er '.batches[].tasks[] | select(.responsibility == "service") | .card')
jq '.data.cases[]
  | select(.flowId == "direct-order" or .flowId == "order-from-quotation")
  | select(.occurrenceId == (.flowId + "#sign"))
  | {flowId, occurrenceId, operationId: .step.route.operationId, tier}' "$card"
```

- `direct-order` / `direct-order#sign` → `signContractCommodityOrder`. The buyer signs from the root entry. The story expects 4,500 fen. This is feature D1.
- `order-from-quotation` / `order-from-quotation#sign` → `sign-from-proposal.quotationContractCommodityOrder`. The inquirer signs from quotation details. The story expects 15,000 fen. This is Q1. Both designs lead to the O1 order view.

An operation name alone also matches other scenarios. For the second call, find Q1's review and confirmation decision in the [feature trace (#48)](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/product.md). Pick the full `taskId` for service, client or verification in the output. Use the same `flowId + occurrenceId` in `data.obligations` of the [acceptance plan](https://github.com/evidence-modeling/example-commodity-rfp/blob/48bd63d77ef59af2b37171bc6e261b297c7f0557/.evidence/acceptance/evidence-acceptance.json). Going backwards from a failed step's `flow` and `occurrenceId`, check whether the other entry shares the faulty code.

Record the implementation revision, responsibility, decision sources, deliverable links, blockers and owners, reruns and untested scope in the [original work item](../how-to/ai-coding-workflow#minimal-work-handoff). Compare two runs on the same revision in the [example report](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/acceptance-results.md). `scripts/accept` excludes product checks; `scripts/accept --with-ui` adds live pages. Read each layer's `status` and `checks`. Leave outstanding human reviews pending. These four layers belong to the example, not a new CLI gate or a replacement for [Evidence’s three gates](./three-gates).

## Who decides what changes? {#changes}

- **Move a hint.** Product chooses where the Q1 hint belongs. Frontend changes the page and rechecks visibility, keyboard focus and accidental submissions on desktop and narrow screens. No model change or invented business call is needed.
- **A total is off by one fen.** Inspect HTTP for the same order. If the response is wrong, backend fixes the shared calculation and reruns unit tests, both signings and detail reads. If only the display is wrong, frontend fixes formatting and compares the live pages with the responses. Keep the assertions. In the [isolated drill](https://github.com/evidence-modeling/example-commodity-rfp/blob/f1894b673524f0155cd0de85306c19b395f24c0f/docs/change-drills.md), both `201` responses failed: they returned 4,501 and 15,001 fen.
- **Shorten quotation validity.** A business owner decides. The modeler changes `rule.proposal.quotation-deadline` on an isolated branch. Set `BASE` to the unchanged published workspace and run the commands below in the new workspace. Use `impact` for tasks, `diff` for API compatibility and the feature trace for Q1 and other consumers. The 48-to-24-hour drill found no breaking API change, yet the old service returned the wrong expiry. It was not a policy decision. Retest time boundaries, disappearing actions, signing and the UI. Keep direct signing as a shared-card regression. Discard evidence for the old window and broaden testing if impact is unclear.

```sh
scripts/evidence export
scripts/evidence export --verify
scripts/evidence impact --baseline-workspace "$BASE"
scripts/evidence diff "$BASE" . --format json
```

The [desktop modeling assistant](../how-to/ai-and-mcp) helps discuss or edit a model. This handoff concerns downstream product and implementation work. [Core repository checks](../how-to/contributing-and-extending) test Evidence itself. The application service, database, browser and [application acceptance](../how-to/parallel-acceptance#report) belong in the example repository.
