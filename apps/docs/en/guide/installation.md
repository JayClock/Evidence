---
title: Installation & Setup
description: Install the Evidence desktop release or set up a source workspace with Node.js 22, pnpm, the unified CLI, and pinned oasdiff.
docType: guide
nxProjects:
  - cli
  - desktop
nxTargets:
  - cli:build
covers:
  - apps/cli/package.json
  - apps/desktop/package.json
---

# Installation & Setup

Evidence Framework ships as a **Desktop Modeling Workbench** (Electron + React Flow) and a **Unified CLI** (`evidence`). Install the prebuilt desktop app for visual modeling, or clone the repository to use the CLI, `diff`, and CI verification gates.

## Option 1: Prebuilt Desktop Installer

1. Visit [GitHub Releases](https://github.com/JayClock/Evidence/releases) to download the installer and SHA-256 checksum file for your platform:
   - **macOS**: Apple Silicon (`arm64`) and Intel (`x64`)
   - **Windows**: `x64`
   - **Linux**: `x64`
2. Optionally verify the checksum after downloading:
   ```sh
   shasum -a 256 Evidence-*.dmg
   ```
3. Grab the example workspaces: click **Code → Download ZIP** on [the repository page](https://github.com/JayClock/Evidence), extract it, and open `examples/commodity-rfp` inside the desktop app.

::: tip Zero External Runtimes Required
The packaged desktop app bundles all in-process sensors, the CEL evaluator, and the pinned native `oasdiff` binary. No Python, Go, or Docker installation is needed.
:::

## Option 2: Run Desktop & CLI from Source

### Prerequisites

| Tool        | Required Version                      | Notes                                                                      |
| ----------- | ------------------------------------- | -------------------------------------------------------------------------- |
| **Node.js** | `22.22.2` or newer in the `22.x` line | Manage via `nvm`, `fnm`, or `mise`                                         |
| **pnpm**    | `12.16.1`                             | Pinned via `packageManager` (`corepack enable` activates it automatically) |
| **Git**     | Any modern version                    | Used for cloning and reviewing `.evidence/` diffs                          |

### Clone and Install

```sh
git clone https://github.com/JayClock/Evidence.git
cd Evidence
pnpm install
```

### Build CLI and Optional Tools

1. **Build the unified CLI** (required before calling `pnpm evidence ...`):
   ```sh
   pnpm nx build cli
   pnpm evidence --version
   # evidence/0.0.1
   ```
2. **Provision pinned native `oasdiff`** (required for `evidence diff` and running the full test suite):
   ```sh
   pnpm api:setup
   ```
   This downloads the pinned release binary, verifies its archive checksum and executable version, and caches it inside `node_modules/.cache/`. Re-run it if you delete `node_modules`.
3. **Launch the desktop workbench in dev mode**:
   ```sh
   pnpm desktop
   ```

## Verify Your Setup

Run the following commands from the repository root:

```sh
pnpm evidence inspect --workspace examples/commodity-rfp
pnpm examples:verify
```

Once `inspect` prints the model counts and `examples:verify` passes across all seven workspaces, move on to the [5-Minute Quickstart](./quickstart). If something fails, check [Troubleshooting & FAQ](../how-to/troubleshooting).
