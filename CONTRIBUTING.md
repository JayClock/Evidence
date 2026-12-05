# 贡献指南

[English](CONTRIBUTING.en.md) · [在线文档](https://jayclock.github.io/Evidence/) · [行为准则](CODE_OF_CONDUCT.md) · [安全策略](SECURITY.md)

欢迎参与 Evidence Framework 的开发、文档完善、案例补充与模型评测。如果只是想体验现有模型或学习建模，请先阅读 [五分钟快速开始](https://jayclock.github.io/Evidence/guide/quickstart)。

---

## 1. 搭建本地开发环境

### 环境要求

- **Node.js**：`22.22.2` 或更新的 `22.x`
- **pnpm**：`12.16.1`（仓库通过 `packageManager` 固定版本）
- **操作系统**：macOS（Apple Silicon / Intel）、Linux x64 或 Windows x64（桌面打包与视觉烟雾测试需要图形显示环境；Linux CI 下使用 Xvfb）

### 初始化工作区

```sh
git clone https://github.com/JayClock/Evidence.git
cd Evidence
pnpm install --frozen-lockfile
pnpm api:setup          # 下载、校验并缓存固定版本的原生 oasdiff（契约对比与相关单测必需）
pnpm nx build cli       # 构建统一 CLI（pnpm evidence ...）
pnpm docs:dev           # 本地预览中英双语文档站
```

> [!NOTE]
>
> - 仓库使用 `pnpm-workspace.yaml` 中的 `nodeLinker: hoisted` 以确保 Electron Forge 正确收集依赖。
> - 运行时依赖声明在直接导入它的子包 `package.json` 中；工作区内部包引用使用 `workspace:*`。
> - 内部包通过 `@evidence-poc/source` 条件导出直接解析 `src/`；如配置自定义打包器或测试器，请确保保留该解析条件，否则会悄然回退到 `dist/`。
> - 删除 `node_modules` 会清除缓存的 `oasdiff`，之后须重新执行 `pnpm install` 与 `pnpm api:setup`。更多细节见 [ENVIRONMENT.md](ENVIRONMENT.md)。

---

## 2. 定位代码与架构

| 区域                                                       | 职责与核心内容                                                                                                     | 参考入口                                                                |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `apps/cli/`                                                | `evidence` 统一命令行路由与报告输出（`init`/`check`/`story`/`test`/`export`/`diff`/`compile`/`inspect`/`lineage`） | [CLI 参考](https://jayclock.github.io/Evidence/reference/cli)           |
| `apps/desktop/`                                            | Electron 桌面宿主（`main/` 进程、`preload/`、`renderer/`）与 Forge 打包配置                                        | [桌面交互与数据流](apps/desktop/README.md)                              |
| `apps/docs/`                                               | VitePress 中英双语用户文档站（Diátaxis 结构）                                                                      | [工作区布局](docs/workspace-layout.md)                                  |
| `libs/evidence-schema/`                                    | 履约建模法 v10 AST、Zod 校验与随库发布的 JSON Schema                                                               | [JSON Schema](libs/evidence-schema/schemas)                             |
| `libs/evidence-model-core/`                                | 领域图谱、静态一致性检查、CEL 样例求值、算子注册表与溯源推导                                                       | [源码 Wiki 导航](openwiki/quickstart.md)                                |
| `libs/evidence-cel/`                                       | 服务端 CEL 求值器与表达式校验                                                                                      | —                                                                       |
| `libs/evidence-api/`                                       | OpenAPI 3.1 投影、HAL/HAL-FORMS 超媒体与部署单元划分                                                               | [API 投影规范](docs/api-projection-v6.md)                               |
| `libs/evidence-acceptance/`                                | 验收清单编译、HTTP 黑盒执行器、Regression/DoD 门禁与 `oasdiff` 封装                                                | [验收模块说明](libs/evidence-acceptance/README.md)                      |
| `libs/evidence-tools/`、`evidence-mcp/`、`evidence-agent/` | 共享类型化算子、MCP stdio 桥接、内置 Pi/ACP 运行时、提示词、故事投影与 OTLP 追踪                                   | [MCP 工具参考](https://jayclock.github.io/Evidence/reference/mcp-tools) |
| `libs/evidence-evals/`                                     | Promptfoo 回归、能力、指令消融与模型矩阵评测套件                                                                   | [评测指南](libs/evidence-evals/README.md)                               |
| `libs/desktop/*`                                           | 桌面 IPC 契约、主进程服务、画布与故事 UI 功能模块及测试夹具                                                        | —                                                                       |

查看源码架构时，可优先检索 [openwiki/quickstart.md](openwiki/quickstart.md) 沿一次保存、推演、投影或工具调用定位模块；代码与单测始终是行为的最终依据。

---

## 3. 开发与验证命令

请优先运行覆盖当前改动的窄范围测试（如 `pnpm nx test cli`），提交前按受影响范围运行对应门禁：

| 命令                                                   | 验证范围                                 | 说明                                                     |
| ------------------------------------------------------ | ---------------------------------------- | -------------------------------------------------------- |
| `pnpm check`                                           | 全工作区 `lint` + `typecheck`            | 修改任何 TS/TSX 文件后必跑                               |
| `pnpm test`                                            | 全工作区单元与集成测试                   | 需先完成 `pnpm api:setup`                                |
| `pnpm boundaries:drill`                                | 模块跨层边界与受禁导入校验               | 验证架构依赖边界未被破坏                                 |
| `pnpm nx build cli && pnpm examples:verify`            | 7 个示例的模型、命名规范、动作与导出产物 | 修改 DSL、故事投影、API 投影或示例文档后必跑             |
| `pnpm docs:build`                                      | VitePress 双语文档构建与内部死链检查     | 修改 `apps/docs/` 后必跑；`pnpm docs:preview` 可本地预览 |
| `pnpm desktop:package && pnpm desktop:verify-packaged` | 打包后的桌面应用、ACP 与 MCP 冒烟验证    | 需图形显示环境；制作安装包前执行                         |

> [!TIP]
> 桌面发版前可用 `pnpm release:desktop:dry-run` 预览下一个版本号、SemVer 标签（`vX.Y.Z`）及自动生成的变更条目。详见 [桌面发版指南](.agents/skills/desktop-release/SKILL.md)。

---

## 4. 修改提示词、模型或 Pi 运行时

涉及 `libs/evidence-agent` 提示词、默认模型配置或 Pi 运行时版本变更时，须完成对应评测（详见 [libs/evidence-evals/README.md](libs/evidence-evals/README.md)）：

- **回归与能力评测**：`pnpm evals:regression` 检查确定性断言与业务裁判基线；探索新能力运行 `pnpm evals:capability`，保留通过率、失败轮次与工具轨迹。
- **指令消融**：删减或重写系统指令段落时运行 `pnpm evals:ablation`，同一模型下核对权限红线、通过率变化与 token 开销。
- **三轮矩阵对比**：切换默认模型或升级 Pi 时运行 `pnpm evals:matrix`，核对 `pass@3`、`pass^3`、注入红线、执行错误及裁判错误。
- **真实轨迹回流**：通过 `pnpm evals:import-traces --tag eval-candidate` 将显式开启采集且带有零分反馈的轨迹转为草稿，人工脱敏并补写业务断言后先进入 `capability` 验证。详见 [docs/observability-langfuse.md](docs/observability-langfuse.md)。

---

## 5. 提交规范与文档同步

1. **Commit 信息规范**：遵循 [Conventional Commits](https://www.conventionalcommits.org/)（如 `feat(story): ...`、`fix(cli): ...`、`docs(site): ...`、`ci(docs): ...`）。Nx 发版流程依赖提交类型生成 `apps/desktop/CHANGELOG.md`。
2. **文档同步义务**：
   - CLI 参数、DSL 字段、桌面快捷键、AI/MCP 接入或观测配置有用户可见变化时，在同一 PR 中同步更新 [apps/docs/](apps/docs/index.md)（含中文与 `/en/` 英文页）、`README*.md` 与受影响的 `examples/`。
   - 若修改模型或契约投影输出，须重新运行 `pnpm evidence export` / `story --export` 刷新已提交产物并确认 `pnpm examples:verify` 通过。
   - 不要手动编辑 `openwiki/` 下的自动生成页面；如需刷新源码 Wiki，请运行 `openwiki code --update --print` 或手动触发 [OpenWiki Update 工作流](.github/workflows/openwiki-update.yml)。
3. **Pull Request 流程**：Fork 仓库并从 `main` 拉取特性分支，在提交前确保所有检查通过，并如实填写 [PR 模板](.github/PULL_REQUEST_TEMPLATE.md) 中的验证命令与输出范围。

---

## 6. 文档站部署机制

`apps/docs/` 在 PR 阶段通过 [Docs 工作流](.github/workflows/docs.yml) 自动执行 `pnpm examples:verify` 与 `pnpm docs:build` 死链校验；合并到 `main` 后自动发布至 GitHub Pages。仓库首次启用 Pages 部署时，请在 GitHub **Settings → Pages → Build and deployment → Source** 中选择 **GitHub Actions**。
