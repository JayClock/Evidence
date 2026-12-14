---
type: testing
title: Verification boundaries and focused tests
description: Which Evidence test layer proves schema, editing, delivery, HTTP, desktop and architecture behavior and which dependencies each test needs.
tags: [testing, vitest, nx, api, desktop, contracts]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-14T00:42:48.498Z
sources:
  - id: openwiki-source-66c2ef915cc65b281496d068
    resource: repo://apps/cli/vitest.config.mts
  - id: openwiki-source-1ea7682f1abe09b6e2edbf92
    resource: repo://apps/desktop/src/main/projectIpc.spec.ts
  - id: openwiki-source-5a8bb195f6c36951b548492b
    resource: repo://apps/desktop/tests/integration.spec.ts
  - id: openwiki-source-47ca9da7961156aadbba9a5c
    resource: repo://apps/desktop/tests/phase-3-loop.spec.ts
  - id: openwiki-source-15aba07b973e26bd886a7db3
    resource: repo://apps/desktop/vitest.config.mts
  - id: openwiki-source-0c1cc5dc86ad401eb9678504
    resource: repo://ENVIRONMENT.md
  - id: openwiki-source-29536c90f762c67d4e41b9c9
    resource: repo://libs/desktop/testing/src/desktopApi.ts
  - id: openwiki-source-1aca020c5ac5272f307b5709
    resource: repo://libs/evidence-acceptance-compiler/src/deriveNegativeFlows.spec.ts
  - id: openwiki-source-c53ccfe985cfdd632db6300d
    resource: repo://libs/evidence-acceptance-compiler/src/networkCoverage.spec.ts
  - id: openwiki-source-b08ff43cedd6cc1e612c288f
    resource: repo://libs/evidence-acceptance/src/diff/oasdiffRunner.spec.ts
  - id: openwiki-source-308b551091d63e8e127045ab
    resource: repo://libs/evidence-acceptance/src/runner/httpRunner.spec.ts
  - id: openwiki-source-a544df30c6a201129f85e07a
    resource: repo://libs/evidence-agent/src/client/acpAgentSession.spec.ts
  - id: openwiki-source-31bd0b97170aacf9a462374e
    resource: repo://libs/evidence-agent/src/harness/piAcpHarnessAgent.spec.ts
  - id: openwiki-source-062416ee8e7e3d6d3b09aaad
    resource: repo://libs/evidence-api/package.json
  - id: openwiki-source-561a740200649f731d1630c1
    resource: repo://libs/evidence-api/src/openapi/openapi.spec.ts
  - id: openwiki-source-e398636ffca2b40c892a35d8
    resource: repo://libs/evidence-api/src/openapi/splitContract.spec.ts
  - id: openwiki-source-708e179174bc4ebaab4551a5
    resource: repo://libs/evidence-api/src/projection/routes.spec.ts
  - id: openwiki-source-2050d152180fc886e9fc0d4f
    resource: repo://libs/evidence-api/src/testing/fixtures.ts
  - id: openwiki-source-86f3d1571cfcbf1c7d7cdd0d
    resource: repo://libs/evidence-api/src/testing/index.ts
  - id: openwiki-source-0fed0c6d3790dbbccdddb73a
    resource: repo://libs/evidence-delivery-pipeline/src/githubWorkflows.ts
  - id: openwiki-source-65aecc4d0c320b921968555c
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.spec.ts
  - id: openwiki-source-4b16ae600d62bb250ded558c
    resource: repo://libs/evidence-model-core/src/validation/modelDigest.spec.ts
  - id: openwiki-source-d72e0b169ed5313d27b92071
    resource: repo://libs/evidence-model-core/tests/fixtures/README.md
  - id: openwiki-source-dedfc22fcf8046b31159c04e
    resource: repo://libs/evidence-model-io/src/workspace.spec.ts
  - id: openwiki-source-ab7357e137066983da886ef4
    resource: repo://libs/evidence-model-session/src/mutations/graphAuthoring.spec.ts
  - id: openwiki-source-1e4673b91571005a01c29e78
    resource: repo://libs/evidence-model-session/src/session/createModelSession.spec.ts
  - id: openwiki-source-6ba748254f38112b13d529da
    resource: repo://nx.json
  - id: openwiki-source-7bc79a2fc50d74e54fb7a2bf
    resource: repo://tools/architecture/check-c4-drift.test.mjs
  - id: openwiki-source-d14fcd773fa50fef250e8b80
    resource: repo://tools/examples/verify-strict-delivery.mjs
  - id: openwiki-source-d8dbf281c85f8a886745ac24
    resource: repo://tools/workspace-rules/boundary-drill.mjs
  - id: openwiki-source-b58f839a189d87a7e1f37d39
    resource: repo://vitest.config.mts
generated: { by: "pi", at: "2026-12-14T00:42:48.498Z" }
---

# Verification boundaries and focused tests

Choose the narrowest test that exercises the changed contract. Repository tests are not a statement that a target service or history revision has passed. The root Vitest project set uses package configs; CLI and core use Node, desktop uses a jsdom project. Nx can build dependency outputs first; subprocess CLI tests need `dist/cli.js`. Nx provisions pinned oasdiff for tests that need it. Run `pnpm api:setup` before raw Vitest runs that invoke the native comparator.

| Boundary | Representative tests and contract |
| --- | --- |
| FM syntax and static graph | Schema strict-validation tests prove ownership, story and rule counterexamples, rejection of unknown keys and stable diagnostic codes. Core `fmCheck.spec.ts` and digest tests protect scope evidence and canonical hashes. |
| Editor operators and history | `evidence-model-session` mutation, session and patch tests cover guards, rejected and empty edits, atomic fulfillment pairs, streamed batches sharing one checkpoint, replay and undo without rerunning operators. |
| CEL and analysis | CEL evaluator and example tests cover lexical scope, exact integers and explicit `asOf`; core lineage tests protect field references and cycles. |
| Workspace and persistence | `workspace.spec.ts`, desktop project IPC and integration tests cover nearest-root discovery, external conflicts, repeated saves without churn, parsing, layout and 50 edits with undo. |
| Desktop ACP and IPC | `phase-3-loop.spec.ts` uses an injected ACP client to verify real host transactions and renderer session replay. Agent harness tests use controlled child processes; renderer tests use `installDesktopApi`. Loopback MCP tests still exercise the HTTP/stdio handshake and trust boundary. |
| API and compiler | Route, topology and OpenAPI tests protect canonical business addresses, HAL navigation and contract validation. `deriveNegativeFlows.spec.ts` protects forks for missing and forbidden input, unauthorized roles and state conflicts; `networkCoverage.spec.ts` checks authored transitions and breach links. |
| Execution and tooling | `httpRunner.spec.ts` binds a local fixture on a temporary port and executes HTTP via Playwright API Testing. oasdiff tests use the pinned native tool. Generated workspace CI performs API compatibility and Schemathesis checks; tutorial artifact verification is separate from runtime HTTP acceptance. |
| Architecture | Boundary tests keep API independent of acceptance and the compiler browser-safe. `pnpm c4:check` compares the architecture snapshot with Nx; `pnpm c4:test` tests digest, translation and graph drift detection. |

Reuse actual managed model trees and clone fixture input instead of mutating shared examples. The API testing entry provides shared fixture builders; acceptance can reuse them without importing private tests. Re-pin digest vectors only for an intentional canonicalization change, because path and content hashes are part of the saved evidence contract.

`tools/examples/verify-strict-delivery.mjs` copies the model and available config and selection into a temporary workspace, excluding `business`. It checks the manifest’s entry scopes with full sensors and rejects invalid FM or blocking findings before invoking CLI export. This is separate from exercising a running service.

Example targeted command: `pnpm exec vitest run --config libs/evidence-model-session/vitest.config.mts libs/evidence-model-session/src/session/jsonPatches.spec.ts`. See [build and package](../operations/build-and-package.md), [agent evaluations](./agent-evaluations.md) and [CLI governance](../workflows/cli-governance.md).
