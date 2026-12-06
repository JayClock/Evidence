---
name: evidence-bruno-incremental-dev
description: Use generated .evidence acceptance plans for causal backend slices (POST + canonical GET) and incremental Bruno verification. Triggers on "读取 .evidence", "按接口切片拆解", or "Bruno 增量验收". Not for authoring the model, packaging Evidence Desktop, or testing APIs without .evidence/.
compatibility: Requires a generated .evidence/acceptance/plan/index.json and Node.js to run npx @usebruno/cli. No Evidence CLI or Desktop is needed to execute the plan.
---

# Evidence incremental development with Bruno

From the project root (parent of `.evidence/`), read `.evidence/acceptance/PLAN.md`.
If the guide or `plan/index.json` is missing, stop and ask the project owner to
re-export with Bruno enabled. Do not reconstruct a plan from legacy artifacts.

1. Read `.evidence/acceptance/plan/index.json` once for the shared contract and queue.
2. Follow the queue in order. Open only the current task's `file`, implement it,
   and run its applicable checks from the project root as instructed in the guide.
3. On a Bruno failure, read `.evidence/acceptance/plan/triage.json` and resolve it
   before advancing. Do not edit generated `.evidence/` files.
