---
title: 5-Minute Quickstart
description: Open a built-in desktop template or check, replay and export an existing workspace with the CLI.
docType: guide
nxProjects:
  - cli
nxTargets:
  - cli:build
covers:
  - examples.lock.json
  - apps/cli/src/commands/story.ts
---

# 5-Minute Quickstart

## Explore a model on the desktop

1. Install and launch the desktop app. [Installation & Setup](./installation)
2. On the home screen, create a project from the **Procurement** template and save it to a local directory. To use an existing project, choose **Open Local Project** (`Cmd/Ctrl+O`) and select the folder containing `.evidence/`.
3. Open **Business Flows** (`Cmd/Ctrl+3`), select a story and play it. Check who requests payment, who confirms it and which step reads that confirmation.
4. Open the Delivery Center and review the model checks and projected OpenAPI operations. [Draft your own model](./first-model)

## Check and export an existing workspace

Open a terminal in the directory containing `.evidence/model/`, such as the project you just saved, and use the installed CLI.

```sh
evidence --version
evidence check
evidence story
evidence export
evidence export --verify
```

- `check` validates model structure and rules.
- `story` projects the offline story. Add `--flow <id>` to select one flow.
- `export` writes the release contract and acceptance plan. `export --verify` compares published files byte for byte.

Start at `.evidence/INDEX.md`. Open `.evidence/delivery/release/openapi.json` for the contract and `.evidence/acceptance/evidence-acceptance.json` for the HTTP test plan.

## Run the full procurement application

Follow the application repository for environment requirements, the pinned CLI and service and browser acceptance. [Procurement README](https://github.com/evidence-modeling/example-commodity-rfp#readme)

For more models, optional downloads of pinned snapshots and independent verification results, see [Examples and Workflows](./examples).
