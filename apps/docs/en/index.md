---
layout: home
hero:
  name: Evidence
  text: From Business Agreements to HTTP Verification
  tagline: Trace a bill from payment to access. Turn the same business model into OpenAPI 3.1 contracts and HTTP acceptance tests.
  image:
    src: /logo.svg
    alt: Evidence
  actions:
    - theme: alt
      text: Follow a ¥39 payment
      link: '#overview'
    - theme: brand
      text: 5-Minute Quickstart
      link: /en/guide/quickstart
    - theme: alt
      text: Macro Determinism & Control Plane
      link: /en/concepts/ai-coding-paradigm
    - theme: alt
      text: AI Coding Workflow
      link: /en/how-to/ai-coding-workflow
    - theme: alt
      text: Installation & Setup
      link: /en/guide/installation
features:
  - title: Align Roles Around Agreements & Evidence
    details: Stop talking past dashboards, forms, and DB tables. Start with "Agreement → Evidence → Reference & Calculation" using Domain Storytelling and FM—without generating app code.
    link: /en/concepts/domain-storytelling-and-fm
  - title: React Flow Overview & AI Turn Gate
    details: An FM Schema core keeps data unambiguous while a deterministic React Flow canvas renders the business overview for conversational AI modeling and script review with checkpoint history.
    link: /en/concepts/philosophy
  - title: CEL Derivation & Capability Contracts
    details: Evaluate totals, deadlines, and cross-period references via CEL rules or capability outputs; strip derived fields from request inputs and verify HTTP 422 rejections.
    link: /en/how-to/cel-derivation
  - title: Story Replay & What-If Simulation
    details: Replay domain stories offline with explicit business clocks and narration. Evaluate five local breach hypotheses to see frozen downstream steps and co-author remedies with AI.
    link: /en/how-to/story-and-whatif
  - title: OpenAPI 3.1 & Slice-Driven HTTP Acceptance
    details: Export extension-free HAL-only OpenAPI 3.1 (ready for typegen & mocks), .evidence/INDEX.md slice cards, and black-box HTTP acceptance paired with oasdiff and in-place Engineering Lens debugging.
    link: /en/how-to/ai-coding-workflow
  - title: Opt-In OTLP / Langfuse Observability
    details: Disabled by default. Trace turn-level model usage and MCP tool calls, attribute implicit human review feedback, and import candidate traces into Promptfoo suites.
    link: /en/how-to/observability
---

<script setup>
import { withBase } from 'vitepress'
import DemoFilm from '../.vitepress/theme/DemoFilm.vue'
</script>

<span id="desktop-workbench-cli-preview"></span>

<DemoFilm scene="overview" title="Why is the column still locked after a ¥39 charge?">
  The publisher issues a bill. The subscriber records payment against that bill using the transfer receipt. The publisher checks the amount and the 24-hour deadline before granting the requested access.
</DemoFilm>

[Explore payment, royalties and refunds](/en/guide/examples#subscription) · [Draft a first model with AI](/en/guide/first-model#draft-review)

## End-to-End Modeling & Verification Loop

<div class="ev-diagram-card">
  <img :src="withBase('/diagrams/workflow-en.svg')" alt="Evidence End-to-End Workflow" />
  <div class="ev-diagram-caption">Just as Pencil pairs a UI DSL with screenshot-diff repair, Evidence pairs a formal Schema + React Flow overview with OpenAPI 3.1 and an iterative black-box HTTP test loop.</div>
</div>

::: tip Install via npm CLI, Desktop Release, or Source
Install `@jayclock/evidence-cli` via npm (`npm install -g @jayclock/evidence-cli` or `npx @jayclock/evidence-cli`), download standalone Desktop installers from [GitHub Releases](https://github.com/evidence-modeling/Evidence/releases), or run the source commands below (see [Installation & Setup](/en/guide/installation)).
:::

```sh
pnpm examples:fetch commodity-rfp
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```
