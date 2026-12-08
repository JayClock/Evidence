# Changelog

All notable user-facing changes to **Evidence** are documented in this file.

This project adheres to [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).
Released desktop installers, SHA-256 checksums, and tag release notes are published on [GitHub Releases](https://github.com/JayClock/Evidence/releases).

## [Unreleased]

### Added

- **Cross-contract role-playing (`plays_role`) in Story & Canvas**: Project both party roles (`Party -> role.party`) and evidence roles (`Evidence -> role.evidence`, `viaRole`) into `flowStoryProjector`, desktop story drawer, canvas callouts, and CLI `story` output, with causal-direction edge highlighting (`party_link`, `roleify_link`).
- **Desktop AI Modeling Workbench**: Draft models from source text using built-in Pi (remote providers or keyless local OpenAI-compatible endpoints such as Ollama) or external ACP CLIs (`claude-agent-acp`, `codex-acp`, `opencode acp`), with turn-level Keep (`Cmd/Ctrl+Enter`) and Revert (`Cmd/Ctrl+Backspace`) review.
- **What-If Breach Simulation & Continuation**: Pause business flows at any fulfillment request to evaluate five local exception hypotheses, observe downstream frozen steps, replay pre-modeled remedy branches, or draft new branches with AI.
- **OpenAPI 3.1 Projection & Dual-Gate HTTP Acceptance**: Export aggregate, per-context, and deployment-unit OpenAPI contracts alongside black-box HTTP acceptance suites supporting `regression` and `dod` gates, `--scope`, `--stub-map`, and `oasdiff` contract compatibility diffing.
- **Opt-in OTLP / Langfuse Observability & Promptfoo Evals**: Trace `invoke_agent evidence-pi` turns and `execute_tool` spans, attribute implicit review feedback (`reject_patch`, `undo_ai_write`, `overwrite_ai_write`, `retry_turn`), and import candidate traces into Promptfoo suites (`evals:regression`, `evals:capability`, `evals:ablation`, `evals:matrix`).
- **Bilingual Documentation & Community Standards**: Added Chinese/English `README`s, contributor guides, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`, Issue/PR templates, and a bilingual VitePress handbook (`apps/docs/`).

### Changed

- Standardized the project name to **Evidence** and workspace imports to `@evidence/*` (for example, `@evidence/schema`). CLI commands and desktop installer identifiers are unchanged.
- Standardized methodology terminology to **履约建模法** (Fulfillment Modeling) across schemas, diagnostics, templates, and the seven graded example workspaces.

---

## Release Process

Preview the next desktop release version, tag (`vX.Y.Z`), and generated changelog entry locally with:

```sh
pnpm release:desktop:dry-run
```

Nx generates release notes from Conventional Commits into `apps/desktop/CHANGELOG.md`, and [`.github/workflows/release-desktop.yml`](.github/workflows/release-desktop.yml) attaches matching notes and installers to GitHub Releases. See [`nx.json`](nx.json) and [the desktop release workflow](.agents/skills/desktop-release/SKILL.md) for details.
