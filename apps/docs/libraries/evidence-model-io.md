---
title: evidence-model-io 磁盘适配库
description: 工作区发现与初始化、模型源树原子读写、乐观并发指纹校验、路径防逃逸守卫以及受管工作流同步。
docType: library
nxProjects:
  - evidence-model-io
nxTargets:
  - evidence-model-io:build
  - evidence-model-io:test
  - evidence-model-io:typecheck
  - evidence-model-io:lint
covers:
  - libs/evidence-model-io/src/index.ts
---

# `evidence-model-io` 磁盘适配库

`@evidence-poc/evidence-model-io` 是 Evidence Framework 的工作区与磁盘 I/O 适配层（`layer:io`、`platform:node`、`scope:model`），为 CLI、桌面端 Electron 主进程与传感器提供**工作区发现、`.evidence/model/` 源树原子读写、确定性模型指纹计算、共享配置解析与受管 GitHub 工作流同步**。

- **运行环境**：强依赖 `node:fs`、`node:crypto` 与 `node:path`，仅可在 Node 进程侧（桌面主进程、CLI、传感器或脚本）导入；纯内存模型解析与序列化由 `evidence-model-core` 承担。
- **源码位置**：[`libs/evidence-model-io`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-model-io) · 统一从根入口 `@evidence-poc/evidence-model-io` 导出。

### 明确非目标（Non-Goals）

为保持职责单向清晰，本包**刻意不包含**以下能力：

- **浏览器或 Electron 渲染进程运行**：禁止在浏览器包或渲染进程直接 `import` 本包（应改用 `evidence-model-core` 的内存接口）。
- **领域图构建、变更算子与静态门禁**：模型修改与 `FmCheckReport` 校验归属 `evidence-model-core`。
- **OpenAPI 3.1 投影与 HTTP 验收执行**：契约投影与交付目录同步由 `evidence-api` 负责，HTTP 验收与 `oasdiff` 由 `evidence-acceptance` 负责。

## 1. 最小可运行闭环

下面的自包含 Node 示例展示了如何发现或打开一个业务工作区、读取模型并计算确定性摘要，并在带 `expectedFiles` 乐观并发检查的条件下原子写回修改：

```ts
import { ModelSourceChangedError, findWorkspace, modelDigestOf, readModelDirectory, writeModelDirectory } from '@evidence-poc/evidence-model-io';

async function updateModelName(startDir: string, nextName: string) {
  // 1) 从任意子目录向上定位最近的工作区（在 .git 边界停止，不跨越仓库）
  const paths = findWorkspace(startDir);

  // 2) 读取受管模型源树并计算输入指纹
  const { document, issues, files } = await readModelDirectory(paths.model);
  if (issues.length > 0) {
    throw new Error(`模型解析存在 ${issues.length} 个问题：${issues[0]?.message}`);
  }
  const digestBefore = modelDigestOf(files);
  console.log(`Loaded ${document.manifest.id} (${digestBefore})`);

  // 3) 仅更新内存中的名称后原子写回，并通过 expectedFiles 防范外部并发修改
  const updated = {
    ...document,
    manifest: { ...document.manifest, name: nextName },
  };

  try {
    const result = await writeModelDirectory(paths.model, updated, {
      sortKeys: true,
      expectedFiles: files,
    });
    console.log('Written:', result.written, 'Unchanged:', result.unchanged);
  } catch (err) {
    if (err instanceof ModelSourceChangedError) {
      console.error('磁盘上的模型文件已被外部修改，请先重新加载再试。');
    }
    throw err;
  }
}

void updateModelName(process.cwd(), 'Commodity Order v2');
```

> **幂等落盘不变量**：`writeModelDirectory` 会逐个比对目标字节——内容完全一致的文件保持原样不动（不制造多余 `mtime` 或 Git 噪声），变更文件通过同目录临时文件 + `rename` 原子替换，文档中已删除对象的旧 JSON 文件会被自动清理。

## 2. 常见误用对比（Do / Don't）

磁盘路径安全、并发冲突与受管资产所有权都由本包严格守卫。下面 5 组对比覆盖了最常见的误用边界：

| 主题                 | 推荐写法（Do）                                                                                    | 避免写法（Don't）                                                                 | 对应守卫 / 报错                                         |
| :------------------- | :------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------------- | :------------------------------------------------------ |
| **路径解析与防逃逸** | 用 `workspacePaths(root)` 派生路径，并在读写前经过 `checkWorkspacePath` 检查符号链接与受管根目录  | 手工 `path.join` 拼接用户传入路径后直接调用 `fs.writeFile`                        | `WORKSPACE_UNSAFE_PATH`、`MODEL_UNSAFE_PATH`            |
| **乐观并发写回**     | 先读取 `files` 并将其传入 `writeModelDirectory(..., { expectedFiles: files })`                    | 不传 `expectedFiles` 直接覆写磁盘，吞掉 `git checkout` 或外部编辑器的新改动       | `ModelSourceChangedError`                               |
| **渲染进程隔离**     | 在 Electron 渲染进程或浏览器中只导入 `@evidence-poc/evidence-model-core` 处理 `ModelSourceFile[]` | 在渲染进程组件中直接 `import '@evidence-poc/evidence-model-io'`                   | ESLint 边界规则 & 打包失败                              |
| **工作区初始化边界** | 通过 `initializeWorkspace(root, doc, config)` 初始化，并接受 `findWorkspace` 在 `.git` 边界停止   | 手工创建残缺 `.evidence/` 目录，或在缺失子工作区时静默回退到父仓库的 `.evidence/` | `WORKSPACE_ALREADY_EXISTS`、`WORKSPACE_NOT_INITIALIZED` |
| **受管 CI 工作流**   | 通过 `checkManagedFiles` / `writeManagedFiles` 校验首行 `workflowMarker` 再更新 `evidence-*.yml`  | 直接覆盖用户手写的 `.github/workflows/*.yml`，或删掉受管文件首行注释标记          | `WORKFLOW_NOT_MANAGED`                                  |

## 3. 核心 API 速查

以下全部导出均位于根入口 `@evidence-poc/evidence-model-io`：

### 3.1 工作区发现、初始化与路径守卫

- **工作区定位与初始化**：`workspacePaths`（返回 `.evidence/`、`model/`、`delivery/`、`release/`、`acceptance/`、`config.json`、`deployment.overlay.json` 等规范路径）、`openWorkspace`（校验目录、符号链接与合法 `config.json`）、`findWorkspace`（自底向上定位最近工作区，遇 `.git` 即止）、`initializeWorkspace`（独占创建 `.evidence/`、`.gitignore`、`config.json` 与初始 `model/`）。
- **路径与原子文件写入**：`checkWorkspacePath`（确保路径位于 `.evidence/` 或受管 `evidence-*.yml` 内且沿途无符号链接逃逸）、`writeWorkspaceFile`（字节相同时跳过、否则经临时文件原子替换）、`contextContractPath`（安全拼接并校验 `contexts/<contextId>/openapi.json`）。

### 3.2 模型源树读写与指纹

- **模型读写**：`readModelDirectory`（读取 `model.json` 与四类受管源树并调用 `parseModelSourceFiles`）、`writeModelDirectory`（返回 `{ written, unchanged, removed }`，支持 `sortKeys` 与 `expectedFiles`）、`ModelSourceChangedError`。
- **根指纹与诊断读取**：`readModelRoot`、`readModelRootBytes`、`modelDigestOf`（忽略 `generated/`、`__pycache__` 与点目录，按相对路径排序汇总 `path -> sha256(bytes)` 生成 `sha256:...` 指纹，保证迁移工作区目录不改变哈希）。

### 3.3 工作区配置与路由选区

- **共享配置（`.evidence/config.json`）**：`DEFAULT_WORKSPACE_CONFIG`、`WORKSPACE_ACCEPTANCE_LIMITS`（`timeoutMs`: `500..120000`、`concurrency`: `1..32`）、`parseWorkspaceConfig`、`readWorkspaceConfig`、`resolveWorkspaceConfig`、`writeWorkspaceConfig`；类型含 `WorkspaceConfig`、`ResolvedWorkspaceConfig`、`WorkspaceDeliveryConfig`、`WorkspaceAcceptanceConfig`。
- **发布路由选区（`.evidence/delivery/selection.json`）**：`parseDeliverySelection`、`readDeliverySelection`、`selectionForModelDirectory`、`ApiSelectionDocument`（`schemaVersion: '1.0'`）。

### 3.4 受管工作流同步

- **GitHub Workflows**：`workflowMarker`（`# Generated by Evidence Framework. Do not edit manually.`）、`checkManagedFiles`（返回 `{ missing, stale }`，传 `{ forWrite: true }` 时强制校验所有权标记）、`writeManagedFiles`（原子写入或仅更新带有标记的 `evidence-*.yml`）。

## 4. 常见错误与排查表

本包对路径逃逸、配置越界与并发竞争均采用 fail-closed 报错策略：

| 错误类型 / 错误码前缀                                  | 典型触发原因                                                                                      | 修复方向                                                                   |
| :----------------------------------------------------- | :------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------- |
| `ModelSourceChangedError`                              | `writeModelDirectory` 校验时发现磁盘文件与 `expectedFiles` 快照不一致                             | 重新调用 `readModelDirectory` 获取最新快照与文档后再合并或重放修改         |
| `WORKSPACE_UNSAFE_PATH` / `MODEL_UNSAFE_PATH`          | 目标路径超出 `.evidence/` / 受管工作流范围，或路径中存在符号链接、非常规文件/目录                 | 使用 `workspacePaths` 派生目标路径，移除工作区受管树内的符号链接           |
| `WORKSPACE_NOT_FOUND` / `WORKSPACE_NOT_INITIALIZED`    | 直到仓库 `.git` 边界仍未找到 `.evidence/`，或 `.evidence/` 存在但缺少 `model/model.json`          | 先在项目根目录调用 `initializeWorkspace` 或 `evidence init` 完成初始化     |
| `WORKSPACE_ALREADY_EXISTS` / `WORKSPACE_NOT_DIRECTORY` | 对已存在 `.evidence/` 的目录调用 `initializeWorkspace`，或传入了非目录路径                        | 改用 `openWorkspace` 打开现有工作区，或先确认目标路径为目录                |
| `WORKSPACE_CONFIG_INVALID`                             | `.evidence/config.json` 含未知键、`version !== 1`、`timeoutMs`/`concurrency` 超出范围或 JSON 损坏 | 用 `parseWorkspaceConfig` 校验，确保取值符合 `WORKSPACE_ACCEPTANCE_LIMITS` |
| `WORKFLOW_NOT_MANAGED`                                 | `writeManagedFiles` 遇到首行缺少 `workflowMarker` 的工作流文件，或文件名不匹配 `evidence-*.yml`   | 保留文件首行注释标记，或改名保留用户自定义工作流                           |
| `API_SELECTION_INVALID`                                | `delivery/selection.json` 的 `schemaVersion` 非 `'1.0'` 或路由 ID 列表格式无效                    | 用 `parseDeliverySelection` 校验并输出规范化的去重排序路由列表             |

## 5. 开发与验证命令

```sh
pnpm nx build evidence-model-io
pnpm nx test evidence-model-io
pnpm nx typecheck evidence-model-io
pnpm nx lint evidence-model-io
```

## 延伸阅读

- [模块一：Schema 契约与工作区 IO](/architecture/schema-and-io) — 了解 `evidence-schema` 与 `evidence-model-io` 在流水线底层的分工。
- [业务工作区文件结构与 Git 管理](/reference/workspace-layout) — 查阅 `.evidence/` 完整目录布局、`.gitignore` 边界与共享配置字段。
- [`evidence-schema` 契约库](/libraries/evidence-schema) — 了解磁盘源树解析后生成的 `DomainModelDocument` 结构与静态校验。
