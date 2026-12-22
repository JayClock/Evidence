---
title: 安装与环境准备
description: 安装 Evidence 桌面端、通过 npm 安装 CLI，或从源码搭建开发环境。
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

# 安装与环境准备

Evidence 由 **桌面建模工作台**（Electron + React Flow）与 **统一 CLI**（`evidence`）组成。可以安装桌面应用浏览模型与画布，也可以单独安装 CLI 运行检查和验收。

## 方式一：下载桌面安装包（推荐用于快速体验画布）

1. 前往 [GitHub Releases](https://github.com/evidence-modeling/Evidence/releases) 查看对应平台的安装包与 SHA-256 校验文件。发布流程覆盖：
   - **macOS**：Apple Silicon (`arm64`) 与 Intel (`x64`)
   - **Windows**：`x64`
   - **Linux**：`x64`
2. 校验安装包哈希（可选但推荐）：
   ```sh
   shasum -a 256 Evidence-*.dmg
   ```
3. 在[商品询价示例仓库](https://github.com/evidence-modeling/example-commodity-rfp)点击 **Code → Download ZIP**，解压下载的文件。在桌面端打开解压后包含 `.evidence/` 的目录。

::: tip 无需额外运行环境
桌面安装包内置全部建模传感器、CEL 求值器与固定版本原生 `oasdiff`，无需在本机安装 Python、Go 或 Docker。
:::

## 方式二：通过 npm 安装 CLI

已发布的 CLI 需要 Node.js 22.22.2 或更高版本。不需要克隆 Evidence 仓库。

```sh
npm install -g @jayclock/evidence-cli
evidence --version
evidence inspect --workspace ./my-project
```

也可以不全局安装：`npx @jayclock/evidence-cli --help`。正式版使用默认的 `latest`，预发布可显式使用 `npx @jayclock/evidence-cli@next --version`。

- `evidence test` 通过 Playwright 发起 HTTP 请求，无需浏览器。
- macOS、Linux、Windows 的 x64 和 arm64 平台会自动安装匹配的 `oasdiff`，请勿省略 npm 的可选依赖。其他平台可设置 `EVIDENCE_OASDIFF_BIN`，指向错误提示中要求的版本。

## 方式三：从源码运行桌面端与 CLI

### 系统前置要求

| 工具        | 要求版本                  | 说明                                                                     |
| ----------- | ------------------------- | ------------------------------------------------------------------------ |
| **Node.js** | `22.22.2` 或更新的 `22.x` | 建议使用 `nvm` / `fnm` / `mise` 管理                                     |
| **pnpm**    | `12.16.1`                 | 仓库通过 `packageManager` 声明固定版本（`corepack enable` 后可直接激活） |
| **Git**     | 任意现代版本              | 用于克隆仓库与审阅 `.evidence/` 产物差异                                 |

### 克隆并安装依赖

```sh
git clone https://github.com/evidence-modeling/Evidence.git
cd Evidence
pnpm install
```

[示例](./examples)各有独立仓库。在 Evidence 根目录运行 `pnpm examples:fetch commodity-rfp` 获取快速体验所需的示例，或运行 `pnpm examples:fetch` 获取全部案例。Git 会按锁定版本将各仓库检出到主仓库忽略的 `examples/` 目录。

### 按需准备组件

1. **构建统一 CLI**（使用 `pnpm evidence ...` 前必需）：
   ```sh
   pnpm nx build cli
   pnpm evidence --version
   ```
2. **下载并校验原生 `oasdiff`**（使用 `evidence diff` 比较接口契约或运行全量单测前必需）：
   ```sh
   pnpm api:setup
   ```
   `api:setup` 会从官方 Release 下载对应平台二进制、校验归档 SHA-256 与版本并缓存到 `node_modules/.cache/`。若删掉 `node_modules`，重新运行一次即可。
3. **启动桌面端开发态**：
   ```sh
   pnpm desktop
   ```

## 验证安装是否完整

在 Evidence 根目录获取全部示例，验证 CLI 和示例工作区是否就绪。

```sh
pnpm examples:fetch
pnpm evidence inspect --workspace examples/commodity-rfp
pnpm examples:verify
```

如果 `inspect` 打印出模型名称与对象计数且 `examples:verify` 全部绿色通过，就可以进入 [五分钟快速体验](./quickstart)。若遇到环境或依赖问题，请参阅 [常见问题与排错](../how-to/troubleshooting)。
