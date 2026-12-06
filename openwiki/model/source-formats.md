---
type: storage
title: 模型工作区与源文件
description: 解析 .evidence 工作区目录结构与配置（FM v10 / schemaVersion '10.0'）、确定性文件命名与序列化、SHA-256 字节摘要及外部编辑冲突检测。
tags: [workspace, files, serialization, digest, model-io, cli, config]
verified:
  - by: openwiki/0.9.0
    at: 2026-12-06T09:02:30.306Z
sources:
  - id: openwiki-source-52a825b501b0001cef1b2ecc
    resource: repo://apps/cli/src/commands/check.ts
  - id: openwiki-source-64a2b18876b184e07c424672
    resource: repo://apps/cli/src/commands/model.ts
  - id: openwiki-source-934367cee5dc2ef07c9fb835
    resource: repo://apps/desktop/src/main/modelWatcher.ts
  - id: openwiki-source-7bb156d03ddba2cff4399f8b
    resource: repo://apps/desktop/src/main/projectIpc.ts
  - id: openwiki-source-7d6301f8bedb09df7ce20329
    resource: repo://apps/desktop/src/main/projectStore.ts
  - id: openwiki-source-13f52fb4800dd579eb332cd6
    resource: repo://libs/evidence-agent-sensors/src/sensors/native/modelSources.ts
  - id: openwiki-source-38e18c58a2be3089edddbc1a
    resource: repo://libs/evidence-model-core/src/adapters/modelSourceFiles.ts
  - id: openwiki-source-36b616eafb8331e3eddb8d31
    resource: repo://libs/evidence-model-core/src/purity.spec.ts
  - id: openwiki-source-9008514a60858ff717f539ab
    resource: repo://libs/evidence-model-core/src/validation/fmCheck.ts
  - id: openwiki-source-54f28741c6e97dfb9adcc096
    resource: repo://libs/evidence-model-core/tests/support/modelRoot.ts
  - id: openwiki-source-bcadd1e63a7d140ce717e9ea
    resource: repo://libs/evidence-model-io/package.json
  - id: openwiki-source-2c4cbeffd18cdc1b75d15ef4
    resource: repo://libs/evidence-model-io/src/adapters/diskAdapter.ts
  - id: openwiki-source-4fa503355d9f3a8084bea718
    resource: repo://libs/evidence-model-io/src/adapters/modelRoot.ts
  - id: openwiki-source-dedfc22fcf8046b31159c04e
    resource: repo://libs/evidence-model-io/src/workspace.spec.ts
  - id: openwiki-source-e399a918ad3d695b7f506627
    resource: repo://libs/evidence-model-io/src/workspace.ts
  - id: openwiki-source-1abe5bdff2f8d82bcf1b43e7
    resource: repo://libs/evidence-model-io/src/workspaceConfig.ts
  - id: openwiki-source-ebae7169c4c86b4368b9d4c7
    resource: repo://libs/evidence-schema/src/model/document.ts
generated: { by: "pi", at: "2026-12-06T09:02:30.306Z" }
---

# 模型工作区与源文件

领域模型以工作区内的 `.evidence/model/` 为唯一手写源树：由 `model.json` 清单及 `entities/`、`relationships/`、`rules/`、`stories/` 四个受管 JSON 子目录组成；工作区同时承载 `.evidence/config.json`、`deployment.overlay.json`、`delivery/selection.json` 以及 `derived/`、`delivery/release/`、`acceptance/`、`reports/`、`stories/` 与 `.github/workflows/evidence-*.yml` 等受管配置与派生产物。`evidence-model-core` 保持浏览器可运行的纯解析、命名与序列化逻辑，`evidence-model-io` 负责 Node 磁盘读写、安全路径校验与摘要计算。

---

## 1. 工作区布局、发现边界与配置

- **工作区路径表（`workspace.ts`）**：`workspacePaths(rootPath)` 统一映射 `.evidence/model/`（`model.json` 与四类源树）、`.evidence/config.json`、`.evidence/deployment.overlay.json`、`.evidence/delivery/selection.json`、`delivery/release/`（含上下文切片 `contexts/<id>/openapi.json`）、`acceptance/`、`derived/`、`reports/`、`stories/` 与受管工作流 `.github/workflows/evidence-*.yml`。
- **最近入口优先与仓库隔离**：CLI 使用 `findWorkspace` 向上查找最近包含 `.evidence` 的目录且不跨越 `.git` 仓库边界；即使最近入口缺少 `model.json` 也不会静默回退到父目录，而是由 `openWorkspace` 报错。`checkWorkspacePath` 逐级 `lstatSync` 检查真实目录/常规文件，禁止任何符号链接穿出 `.evidence/` 或 `.github/workflows/evidence-*.yml`；`initializeWorkspace` 遇到任何已有 `.evidence` 入口即拒绝，绝不覆盖现有工作区。
- **工作区配置（`workspaceConfig.ts`）**：`.evidence/config.json`（`version: 1`）严格校验 `delivery`（`hypermediaFormat: 'hal' | 'hal-forms'`、`bruno`、`githubWorkflows`、`deploymentOverlay`）与 `acceptance`（`timeoutMs` 500–120000、`concurrency` 1–32、`allowDrift`、`allowPending`），未知键直接报错 `WORKSPACE_CONFIG_INVALID`。

---

## 2. 解析、命名与确定性写入

- **按对象类别命名（`modelSourceFiles.ts`）**：`modelSourcePaths` 以业务标识符生成文件相对路径——实体按 `entities/<category>-<kind>--<key-slug>.json`，关系、规则与故事分别按 `relationships/relation--<slug>.json`、`rules/rule--<slug>.json`、`stories/story--<slug>.json`，冲突自动追加 `-2`、`-3` 后缀消歧。`serializeDomainModel` 按 `model.json` 优先、其余四类按路径稳定排序输出两空格缩进 JSON（末尾带换行，支持 `sortKeys` 深排序）。
- **FM v10 清单版本与解析诊断（`parseModelSourceFiles`）**：不抛异常而是收集结构化 `ModelSourceIssue`，检查坏 JSON、未知文档类型、ID 全局重复、实体 `id` UUID 格式与业务 `key` 唯一性、缺少 `model.json` 与空模型；**要求清单 `schemaVersion` 为 FM v10（`'10.0'`）**，版本不匹配标记 `MODEL_VERSION_ISSUE_CODE = 'model.schema-version'`。开启 `{ validate: true }` 时继续运行 `strictValidateDomainModel`。
- **原子单文件替换（`diskAdapter.ts`）**：`writeModelDirectory` 仅管理清单与四类源树（保留兄弟目录）；字节完全一致的文件跳过写入，变更文件通过同目录临时文件 + `rename` 原子替换，移除已不再存在的受管 JSON，并支持基于 `expectedFiles` 的乐观并发检查。

---

## 3. 读取范围、SHA-256 摘要与冲突检测

- **安全扫描范围（`modelRoot.ts`）**：`readModelRootBytes` / `readModelRootFiles` 读取 `model.json`、四类源树下的 `.json` 与根目录 `README.md`，自动忽略 `generated/`、`__pycache__/` 与隐藏点目录，且强制目标路径为常规文件或真实目录（拒绝非法类型）。
- **字节摘要与竞态防护（`modelDigestOf` & `modelSources.ts`）**：将每个读取到的 `{ path, content }` 按 POSIX 相对路径排序后对其内容 SHA-256 再哈希；路径增删或字节变动均会改变 `sha256:...` 摘要，搬动整个工作区路径不影响。`runNativeFmCheck` 与 API 加载流程会在检查/读取前后比对摘要，若期间文件被修改则将 `inputChanged` 置 `true` 并将 `consistent` 置 `false`。
- **桌面监视与外部改写保护（`projectStore.ts` & `modelWatcher.ts` & `projectIpc.ts`）**：Chokidar v4（`watchModelSource`）仅监听 `model.json` 与四类源树下 `.json` 的增删改（200ms 防抖 + `awaitWriteFinish`）以区分自身落盘提交与外部编辑器修改；一旦发现磁盘指纹与主进程写入摘要不一致，即暂停待写并发出外部变更通知，仅在用户确认从磁盘重载后替换画布模型，绝不静默覆盖。

---

## 4. 相关页面

- [FM DSL（FM v10）与静态校验体系](../language/fm-dsl.md)
- [桌面宿主与项目生命周期](../desktop/app-shell.md)
- [受控模型变更、会话与历史](./commands-and-session.md)
- [CLI 交付工作流与质量门禁](../workflows/cli-governance.md)
