---
title: Installation & Setup
description: Install the Evidence desktop app or npm CLI, or set up the source workspace.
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

Evidence ships as a **Desktop Modeling Workbench** (Electron + React Flow) and a **Unified CLI** (`evidence`). Install the prebuilt desktop app for visual modeling, or use the CLI on its own to run checks and acceptance tests.

## Option 1: Prebuilt Desktop Installer

1. Visit [GitHub Releases](https://github.com/evidence-modeling/Evidence/releases) to download the installer and SHA-256 checksum file for your platform:
   - **macOS**: Apple Silicon (`arm64`) and Intel (`x64`)
   - **Windows**: `x64`
   - **Linux**: `x64`
2. Optionally verify the checksum after downloading:
   ```sh
   shasum -a 256 Evidence-*.dmg
   ```
3. On the [Commodity RFP repository](https://github.com/evidence-modeling/example-commodity-rfp), choose **Code → Download ZIP** and extract the archive. In the desktop app, open the extracted folder containing `.evidence/`.

::: tip Zero External Runtimes Required
The packaged desktop app bundles all in-process sensors, the CEL evaluator, and the pinned native `oasdiff` binary. No Python, Go, or Docker installation is needed.
:::

## Option 2: Install the CLI from npm

The published CLI requires Node.js 22.22.2 or later. You do not need to clone the Evidence repository.

```sh
npm install -g @jayclock/evidence-cli
evidence --version
evidence inspect --workspace ./my-project
```

To run without a global install, use `npx @jayclock/evidence-cli --help`. Stable releases use the default `latest` tag. To try a prerelease, run `npx @jayclock/evidence-cli@next --version`.

- `evidence test` uses Playwright for HTTP requests only and requires no browser.
- On macOS, Linux, and Windows (x64 and arm64), npm installs the matching `oasdiff` binary automatically. Keep optional dependencies enabled. On other platforms, set `EVIDENCE_OASDIFF_BIN` to an executable of the version reported in the error message.

## Option 3: Run Desktop & CLI from Source

### Prerequisites

| Tool        | Required Version                      | Notes                                                                      |
| ----------- | ------------------------------------- | -------------------------------------------------------------------------- |
| **Node.js** | `22.22.2` or newer in the `22.x` line | Manage via `nvm`, `fnm`, or `mise`                                         |
| **pnpm**    | `12.16.1`                             | Pinned via `packageManager` (`corepack enable` activates it automatically) |
| **Git**     | Any modern version                    | Used for cloning and reviewing `.evidence/` diffs                          |

### Clone and Install

```sh
git clone https://github.com/evidence-modeling/Evidence.git
cd Evidence
pnpm install
```

The [examples](./examples) live in independent repositories. From the Evidence root, run `pnpm examples:fetch commodity-rfp` for the quickstart, or `pnpm examples:fetch` for all examples. Git places the pinned checkouts under the ignored `examples/` directory.

### Build CLI and Optional Tools

1. **Build the unified CLI** (required before calling `pnpm evidence ...`):
   ```sh
   pnpm nx build cli
   pnpm evidence --version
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
pnpm examples:fetch
pnpm evidence inspect --workspace examples/commodity-rfp
pnpm examples:verify
```

Once `inspect` prints the model counts and `examples:verify` passes for the example library, move on to the [5-Minute Quickstart](./quickstart). If something fails, check [Troubleshooting & FAQ](../how-to/troubleshooting).
