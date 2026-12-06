---
type: operations
title: 构建、打包与维护
description: 解析 Node/pnpm/Nx 工具链、oasdiff 与 Schemathesis 固定二进制准备、三重架构边界、Electron Forge 打包与签名发布，以及 Living C4 / Docs / OpenWiki 工作流合同。
tags: [build, packaging, nx, pnpm, eslint, electron-forge, oasdiff, schemathesis, c4, ci, openwiki]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-164e2da859b5277df81c7d94
    resource: repo://.github/workflows/ci.yml
  - id: openwiki-source-d558e38ccd1b08e055e4f3f5
    resource: repo://.github/workflows/docs.yml
  - id: openwiki-source-6d4b4e707b8d60b6ccfa3425
    resource: repo://.github/workflows/openwiki-update.yml
  - id: openwiki-source-afe88c3d8e9b032e5cd298f0
    resource: repo://.github/workflows/release-desktop.yml
  - id: openwiki-source-8037e2358a2c4f9b2c722a11
    resource: repo://AGENTS.md
  - id: openwiki-source-5466111549d3bdae4dce66a7
    resource: repo://apps/cli/package.json
  - id: openwiki-source-b9c537cd7841c97272e0ebfa
    resource: repo://apps/desktop/forge.config.mjs
  - id: openwiki-source-de5c5760d707be19e09eb7e3
    resource: repo://apps/desktop/project.json
  - id: openwiki-source-c7aa761965d5a6a030c418b4
    resource: repo://apps/desktop/scripts/forge-run.mjs
  - id: openwiki-source-b5ea8c8713a5b04ee1c21d2d
    resource: repo://apps/desktop/vite.main.config.mjs
  - id: openwiki-source-5b2f4571b417c1f942c2db50
    resource: repo://apps/desktop/vite.preload.config.mjs
  - id: openwiki-source-15aba07b973e26bd886a7db3
    resource: repo://apps/desktop/vitest.config.mts
  - id: openwiki-source-18fab4844d8695b257bd644b
    resource: repo://docs/workspace-layout.md
  - id: openwiki-source-0c1cc5dc86ad401eb9678504
    resource: repo://ENVIRONMENT.md
  - id: openwiki-source-2fda883e9b76745f69f487f7
    resource: repo://eslint.config.mjs
  - id: openwiki-source-089e2bd2aace21171ae406bc
    resource: repo://libs/desktop/feature-canvas/eslint.config.mjs
  - id: openwiki-source-100de7a731086244071952a9
    resource: repo://libs/evidence-agent/package.json
  - id: openwiki-source-6c0fdf3558dd7a2667c2fc40
    resource: repo://libs/evidence-api/eslint.config.mjs
  - id: openwiki-source-7c4f607b2d42287b8ffedc0c
    resource: repo://libs/evidence-model-core/package.json
  - id: openwiki-source-36b616eafb8331e3eddb8d31
    resource: repo://libs/evidence-model-core/src/purity.spec.ts
  - id: openwiki-source-446d2e0ab37269b2e7ef6f6d
    resource: repo://libs/evidence-model-core/vitest.config.mts
  - id: openwiki-source-6ba748254f38112b13d529da
    resource: repo://nx.json
  - id: openwiki-source-5b54a58d1b51cd490b0e7162
    resource: repo://package.json
  - id: openwiki-source-40275cb92c3610938f16ade3
    resource: repo://pnpm-workspace.yaml
  - id: openwiki-source-4f038bcb011ca31e113f59e3
    resource: repo://tools/architecture/check-c4-drift.mjs
  - id: openwiki-source-da160bc746274a42e9362b92
    resource: repo://tools/architecture/sync-architecture.mjs
  - id: openwiki-source-04d439a4726a77f120e211e4
    resource: repo://tools/eslint/browser-platform.mjs
  - id: openwiki-source-04eafa4f0ec9a916eff8a7cc
    resource: repo://tools/setup-fuzz.mjs
  - id: openwiki-source-d8dbf281c85f8a886745ac24
    resource: repo://tools/workspace-rules/boundary-drill.mjs
  - id: openwiki-source-df1e4d0dc0a35c64fd0e652b
    resource: repo://tsconfig.base.json
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 构建、打包与维护

开发工具链固定为 **Node.js 22**、**pnpm 12.16.1** 与 **Nx 23.2.0**，采用单一根 lockfile 协同 Workspace 内全部 **29 个 Nx 项目**（3 个应用 + 26 个共享库）。HTTP 验收直接使用 Node 原生 HTTP（Bruno 为可选导出调试集合）；OpenAPI 兼容性比对（`oasdiff`）与契约 Fuzz（`Schemathesis`）均通过显式准备脚本安装固定版本到本地缓存，而非隐式 `postinstall` 下载。

---

## 1. Workspace 布局与依赖解析边界

- **工作区清单与settings（`pnpm-workspace.yaml`）**：通过 `apps/*`、`libs/*`、`libs/desktop/*` 纳入应用与嵌套桌面库；设置 `nodeLinker: hoisted` 以满足 Electron Forge `flora-colossus` 对依赖树的解析需求，设置 `blockExoticSubdeps: false` 支持 `electron-winstaller` 的 git 依赖，显式列出 `allowBuilds` 生命周期白名单并按精确版本豁免 `@earendil-works/pi-*@1.5.2` 的发版冷静期。
- **单源解析与依赖检查**：由于 hoisted linker 会使未声明依赖偶发可解，所有运行时依赖必须通过 `workspace:*` 显式写入对应包 manifest，并由每项目 `eslint.config.mjs` 中的 `@nx/dependency-checks` 校验；`@evidence-poc/source` 条件优先映射到 `src/`，桌面端按 Electron `main`/`preload`（Node、`rolldownOptions.platform = 'node'`）与 `renderer`（browser）区分条件，测试侧则按项目差异分别配置（如 `evidence-model-core` 显式配置 `source` 条件，其他项目依赖 `^build`）。

---

## 2. Nx 构建图与三重架构边界

`nx.json` 通过 `@nx/js/typescript`、`@nx/eslint/plugin`、`@nx/vite/plugin` 与 `@nx/vitest` 自动推导 `typecheck`、`build`、`lint`、`dev`/`preview` 及逐文件 `test-ci` 目标（`test` 默认 `dependsOn: ["^build"]`），`namedInputs.sharedGlobals` 纳入 `tools/eslint/**/*` 并在 `production` 输入中排除测试与 lint 配置。

1. **源码条件解析**：`@evidence-poc/source` 保障开发与桌面构建直接读取最新 `src/`。
2. **`@nx/enforce-module-boundaries`（`eslint.config.mjs`）**：依据 `type`/`layer`/`platform`/`surface`/`scope` 标签约束依赖方向（`type:app` 仅依赖 `type:lib`，`universal` 不依赖 Node/Browser 专有层，`evidence-api` 不反向依赖 `evidence-acceptance`，`evidence-tools` 不依赖 SDK，各浏览器 UI 不直接引入 Node 根入口）。
3. **浏览器安全规则与演练（`tools/eslint/browser-platform.mjs` & `tools/workspace-rules/boundary-drill.mjs`）**：禁止 `browser` 项目引入 `node:*` / `fs` / `path` 等内建模块；`pnpm boundaries:drill` 临时植入越权导入验证 uncached lint 必败并在 `finally` 中自动清理探针。

---

## 3. 外部原生工具准备：`oasdiff` 与 `Schemathesis`

| 工具 | 准备脚本 | 缓存位置与版本钉死 | 校验与失败闭合机制 |
| --- | --- | --- | --- |
| **`oasdiff` 1.38.0** | `pnpm api:setup`（`tools/oasdiff/setup.mjs`） | `node_modules/.cache/evidence/oasdiff/1.38.0/<platform>/` | 下载官方 release 并校验平台包 SHA-256、解压 `oasdiff` 与 `LICENSE`、校验 `--version`、原子 rename；运行时优先 `EVIDENCE_OASDIFF_BIN` -> 包相对缓存 -> `PATH` |
| **`Schemathesis`** | `pnpm fuzz:setup`（`tools/setup-fuzz.mjs`） | `node_modules/.cache/evidence/schemathesis/<version>/` | 版本读取 `schemathesis-version.json`，使用 `uv` 或 Python 3.11+ `venv` 创建隔离环境安装并验证 `--version`；文件锁防并发竞态 |

---

## 4. Living C4 架构同步与文档工作流

- **单源模型与双向门禁**：`tools/architecture/sync-architecture.mjs`（`pnpm c4:sync`）执行严格无警告 `likec4 validate`、调用 Graphviz WASM 导出布局 JSON，结合 `docs/architecture/i18n.zh-CN.json` 为 7 个视角渲染 14 张中英双语 SVG 至 `apps/docs/public/diagrams/c4/` 并更新 `c4-snapshot.json`；`pnpm c4:check`（`check-c4-drift.mjs`）与 `pnpm c4:test` 检验源码与视图、Nx 项目标签、ESLint 边界策略之间零漂移。
- **Docs 验证与发布（`.github/workflows/docs.yml`）**：Push/PR 触发依次执行 `pnpm c4:check` -> `nx build cli` -> `pnpm examples:verify` -> `pnpm example:commodity-rfp:accept` -> `pnpm docs:build` 构建双语 VitePress 站点（检查内部链接），合入 `main` 后部署至 GitHub Pages。

---

## 5. Desktop 打包、冒烟测试与四平台发布

- **包装脚本与 Nx 目标（`apps/desktop/project.json` & `scripts/forge-run.mjs`）**：`prepare-oasdiff`、`build`（可缓存，输入追踪 `tools/oasdiff/setup.mjs` 与平台/架构运行时）、`package` 与 `make` 均经 `forge-run.mjs` 统一执行——在非 `--skip-package` 模式下自动将目标平台 `oasdiff` 与 `LICENSE` 暂存到 `apps/desktop/resources/<platform>-<arch>/oasdiff` 并通过 `FORGE_OASDIFF_DIR` 传入 Forge，随后执行对应 Electron Forge 命令；`typecheck` 先等待 `^build` 再串行检查 `tsconfig.app.json` 与 `tsconfig.spec.json`；`verify-packaged` 运行 `tests/packaged-smoke.mjs` 冒烟验证。
- **Forge 钩子与产物理想清单（`apps/desktop/forge.config.mjs`）**：启用 `asar` 打包与 Electron Fuses（保留 `RunAsNode: true` 供内置 Pi / 外部 MCP 复用随包 Node 运行时），Vite 分别产出 `main`、`headless`、`preload` 与 `main_window`；`postPackage` 钩子核验 `resources/oasdiff` 可执行文件及 `LICENSE`、`app.asar` 四大入口、`libavoid-*.wasm` 精确字节以及 `starter-models` 模板一致性；`makers` 覆盖 Windows Squirrel、macOS ZIP + DMG（`ULFO`）、Linux RPM + DEB；`postMake`（`stageMakeResults`）将产物整理至 `apps/desktop/out/release/<target>/`；存在 Apple/Windows 签名凭据时自动启用签名与公证，缺失凭据也可无签名构建。
- **CI 与发布工作流**：
  - `.github/workflows/ci.yml` 包含 5 个并行/独立作业：`static-quality`（`boundaries:drill`、`c4:check && c4:test`、`lint,typecheck`）、`unit-tests`（`api:setup` 后全量 `test`）、7 个教学样例 `examples-matrix`、`desktop-build` 以及 `contract-fuzz`（Python 3.12 + 缓存 + `fuzz:setup` + `examples:fuzz`）。
  - `.github/workflows/release-desktop.yml` 按四阶段执行：`verify` -> `prepare-release` -> 4 平台矩阵 `build-and-publish`（`darwin-arm64`/`darwin-x64`/`win32-x64`/`linux-x64`，Linux 下通过 `xvfb-run -a` 运行 `verify-packaged`）-> `finalize-release`（汇总校验和）。

---

## 6. OpenWiki 维护操作合同

`.github/workflows/openwiki-update.yml` 固定使用 `openwiki@0.9.0`（当前定时 `schedule` 已暂停，保留 `workflow_dispatch` 手动触发），检出完整 Git 历史（`fetch-depth: 0`），运行完成后清理瞬态 `openwiki/.run.json` 并发起 PR。实际更新遵循 Host 原生 `openwiki_begin` -> `openwiki_submit_plan` -> 逐页 `openwiki_next_page` + 核对代码 + `openwiki_submit_page` -> `openwiki_finish` 生命周期维护每页陈述、`repo://` 证据与自动生成的索引/provenance，禁止手工伪造 `.claims/*` 或 `.last-update.json`。

---

## 7. 相关页面

- [系统架构与依赖边界](../architecture/overview.md)
- [快速开始与任务导航](../quickstart.md)
- [测试边界与验证策略](../testing/verification-strategy.md)
- [CLI 交付工作流与质量门禁](../workflows/cli-governance.md)
