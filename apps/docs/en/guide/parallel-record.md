---
title: Procurement delivery timeline
description: Follow four independent handoffs, recompute their overlap, and trace order search from the first blocked run through two repairs.
docType: guide
---

<script setup>
import ParallelRecord from '../../.vitepress/theme/ParallelRecord.vue'
</script>

# Procurement delivery timeline

Buyers and suppliers need to find an order by SKU and reopen the contract within their own scope. Four AI assistants started from the same revision in independent workspaces. **QA [registered eight expectations](https://github.com/evidence-modeling/Evidence/issues/88#issuecomment-8000607573) before the backend handoff.** The frontend was already building the page without a running service.

[Event record #87](https://github.com/evidence-modeling/Evidence/issues/87) · [Original product brief](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/product.md#读取需求) · [Integration PR #8](https://github.com/evidence-modeling/example-commodity-rfp/pull/8) · [Live board](https://github.com/users/JayClock/projects/2/views/2)

<ParallelRecord />

## What could start and what had to wait

The [business release](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/.evidence/INDEX.md) already defined order roles and contract details. Its list could not filter by SKU. Before kickoff, the four tracks agreed on an application query, `GET /app/orders`: match the exact SKU within the current actor and role, count before paging, then follow the contract link. The business contract stayed unchanged.

| Track                                                                   | Independent handoff                                              | Required integration                                                                                                                                                                              |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Product #89](https://github.com/evidence-modeling/Evidence/issues/89)  | Specify search, return, empty states and recovery for both roles | Compare keyboard behavior and feedback with the [review checklist](https://github.com/evidence-modeling/example-commodity-rfp/blob/fc21edccddbc2b1fbe9b68be54dcad28b623b336/docs/order-search.md) |
| [Backend #90](https://github.com/evidence-modeling/Evidence/issues/90)  | Scope the query, count, sort and issue cursors                   | Check isolation across pages with two real ledgers                                                                                                                                                |
| [Frontend #91](https://github.com/evidence-modeling/Evidence/issues/91) | Exercise search, pagination and return with temporary responses  | Follow the live links to the right contract                                                                                                                                                       |
| [QA #88](https://github.com/evidence-modeling/Evidence/issues/88)       | Write five API and three page checks independently               | Run them against MySQL, Spring Boot and Vue at one revision                                                                                                                                       |

## Why the first attempt did not pass

[A Maven repository returned 403](https://github.com/evidence-modeling/Evidence/issues/87#issuecomment-8000936664) before any O1 check ran. With a mirror and no code change, five API checks passed. All three page checks stopped at the SKU field: **the form and the input had the same accessible name**.

[The first repair](https://github.com/evidence-modeling/Evidence/issues/91#issuecomment-8000955933) distinguished the form from the input and added focus assertions from the product checklist. Returning to the list lost the selected row. The narrow-screen test also compared two different representations of text. [The second repair](https://github.com/evidence-modeling/Evidence/issues/91#issuecomment-8001047925) kept the row address and compared visible text both times, retaining the full-row and focus checks.

[Final local report](https://github.com/evidence-modeling/example-commodity-rfp/pull/8#issuecomment-8001076083): model 5/5, engineering 17/17, business HTTP 117/117 and Playwright 14/14 including six existing checks. No business contract drift was observed. Manual product review is pending. The separate deployment DoD was not run. CI is linked by revision and never contributes passes to a local score.

## Recompute the record

Run from the Evidence root using only the checked-in snapshot. Each interval starts at the public GitHub kickoff and excludes the handoff instant. Explicit pauses do not count. Count each second with two or more active tracks once. Integration wait is separate; do not subtract it from each track.

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs';
import { measure } from './apps/docs/scripts/parallel-record.mjs';
const data = JSON.parse(readFileSync('apps/docs/.vitepress/theme/order-search.json', 'utf8'));
const m = measure(data);
console.log(m.overlap, m.allFour, m.first - m.start, m.integrationWait);
console.table(m.results.map(({ run, passed, expected, missing }) => ({ run, passed, expected, unobserved: missing.length })));
JS
```

The four values are seconds of overlap, seconds with all four active, time to first handoff and integration wait. The denominator stays at eight even when execution is blocked. Human interventions were not logged separately and their count is unknown. This [parallel delivery](../concepts/parallel-development) covers only order search in [#49](https://github.com/evidence-modeling/Evidence/issues/49), not the full workspaces, tasks or fulfillment timeline. It is not [the paired experiment #52](https://github.com/evidence-modeling/Evidence/issues/52) and does not measure labor saved.
