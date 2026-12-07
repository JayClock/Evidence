---
layout: home
hero:
  name: Evidence Framework
  text: From Business Agreements to HTTP Verification
  tagline: The Pencil for Backend Architecture · A modeling tool that writes zero app code—align teams on core evidence & references with Schema + React Flow, then project OpenAPI 3.1 and black-box HTTP pipelines.
  image:
    src: /logo.svg
    alt: Evidence Framework
  actions:
    - theme: brand
      text: 5-Minute Quickstart
      link: /en/guide/quickstart
    - theme: alt
      text: Why "The Pencil for Backend"
      link: /en/concepts/philosophy
    - theme: alt
      text: Installation & Setup
      link: /en/guide/installation
    - theme: alt
      text: Build Your First Model
      link: /en/guide/first-model
features:
  - title: Align Roles Around Agreements & Evidence
    details: Stop talking past dashboards, forms, and DB tables. Start with "Agreement → Evidence → Reference & Calculation" using Domain Storytelling and FM—without generating app code.
    link: /en/concepts/domain-storytelling-and-fm
  - title: React Flow Overview & AI Turn Gate
    details: An FM v11 Schema core keeps data unambiguous while a deterministic React Flow canvas renders the business overview for conversational AI modeling and atomic Keep/Revert review.
    link: /en/concepts/philosophy
  - title: CEL Derivation & Capability Contracts
    details: Evaluate totals, deadlines, and cross-period references via CEL rules or capability outputs; strip derived fields from request inputs and verify HTTP 422 rejections.
    link: /en/how-to/cel-derivation
  - title: Story Replay & What-If Simulation
    details: Replay domain stories offline with explicit business clocks and narration. Evaluate five local breach hypotheses to see frozen downstream steps and co-author remedies with AI.
    link: /en/how-to/story-and-whatif
  - title: OpenAPI 3.1 & HTTP E2E Pipeline
    details: Export extension-free OpenAPI 3.1 (ready for client/server typegen & mocks) alongside a Hurl-inspired declarative HTTP acceptance suite and oasdiff compatibility gates.
    link: /en/how-to/ci-gates
  - title: Opt-In OTLP / Langfuse Observability
    details: Disabled by default. Trace turn-level model usage and MCP tool calls, attribute implicit human review feedback, and import candidate traces into Promptfoo suites.
    link: /en/how-to/observability
---

<script setup>
import { withBase } from 'vitepress'
</script>

## End-to-End Modeling & Verification Loop

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/workflow-en.svg')" alt="Evidence Framework End-to-End Workflow" />
  <div class="ev-diagram-caption">Just as Pencil pairs a UI DSL with screenshot-diff repair, Evidence pairs a formal Schema + React Flow overview with OpenAPI 3.1 and an iterative black-box HTTP test loop.</div>
</div>

## Desktop Workbench & CLI Preview

<div class="ev-media-frame">
  <img :src="withBase('/media/draft-review.jpg')" alt="Evidence Desktop Workbench — AI Draft and Turn Review" />
</div>

::: info Source Preview Mode
The CLI is currently previewed by cloning this repository and building locally (standalone Desktop installers are available via [GitHub Releases](https://github.com/JayClock/Evidence/releases); a standalone global `evidence` CLI distribution is planned in an upcoming release).
:::

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```
