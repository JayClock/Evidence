---
layout: home
hero:
  name: Evidence Framework
  text: From Obligations to HTTP Verification
  tagline: The Pencil for Backend Architecture · Co-create business models with Domain Storytelling and Fulfillment Modeling on a deterministic canvas, then project OpenAPI 3.1 contracts and black-box HTTP acceptance suites.
  image:
    src: /logo.svg
    alt: Evidence Framework
  actions:
    - theme: brand
      text: 5-Minute Quickstart
      link: /en/guide/quickstart
    - theme: alt
      text: Installation & Setup
      link: /en/guide/installation
    - theme: alt
      text: Build Your First Model
      link: /en/guide/first-model
features:
  - title: Story-First & Fulfillment Modeling
    details: Start fuzzy requirements with reviewable domain stories, classify contract clauses or parse service blueprints, and converge into contracts, pairs, and plays_role.
    link: /en/concepts/domain-storytelling-and-fm
  - title: Deterministic Canvas & Turn Review
    details: Connect built-in Pi (including keyless Ollama endpoints), local ACP CLIs, or Cursor / Claude Desktop via MCP. Every write runs as an atomic patch with Keep/Revert review.
    link: /en/concepts/philosophy
  - title: CEL Derivation & Capability Contracts
    details: Evaluate totals, deadlines, and statuses via CEL rules or domain/third-party capability outputs; strip derived fields from request inputs and verify HTTP 422 rejections.
    link: /en/how-to/cel-derivation
  - title: Story Replay & What-If Simulation
    details: Replay domain stories offline with explicit business clocks and narration. Evaluate five local breach hypotheses to see frozen downstream steps and co-author remedies with AI.
    link: /en/how-to/story-and-whatif
  - title: OpenAPI 3.1 & Dual-Gate Acceptance
    details: Export aggregate, per-context, and deployment-unit contracts, run Regression / DoD HTTP acceptance tests, and check compatibility with pinned native oasdiff.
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
  <div class="ev-diagram-caption">Your model stays independent of any backend stack. Humans guard obligations and derivation rules; exported HTTP tests keep implementations honest.</div>
</div>

## Desktop Workbench & CLI Preview

<div class="ev-media-frame">
  <img :src="withBase('/media/draft-review.jpg')" alt="Evidence Desktop Workbench — AI Draft and Turn Review" />
</div>

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/commodity-rfp --scope c4ba2d7b-cf05-58b9-95e4-d24365c36c34
pnpm evidence story --workspace examples/commodity-rfp --flow order-from-quotation
pnpm evidence export --workspace examples/commodity-rfp --verify
```
