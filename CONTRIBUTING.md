# 贡献指南

[English](CONTRIBUTING.en.md) · [在线文档](https://evidence-modeling.github.io/Evidence/) · [行为准则](CODE_OF_CONDUCT.md) · [安全策略](SECURITY.md)

欢迎参与 Evidence 的开发、文档完善、案例补充与模型评测。如果只是想体验现有模型或学习建模，请先阅读 [五分钟快速开始](https://evidence-modeling.github.io/Evidence/guide/quickstart)。

## 从 Issue 到 PR

**进度统一记在 GitHub Issue。** 在对应任务下更新已完成的验收项、验证结果、阻塞原因和下一步，关联提交或 PR。父项汇总跨任务决策与发布结论，看板展示当前阶段。路线图保留产品目标、优先级和 Issue 链接，无需另建本地进度清单。

1. 在[产品路线图](ROADMAP.md)和[跟踪 Issue](https://github.com/evidence-modeling/Evidence/issues?q=is%3Aissue+label%3Aroadmap)中查找已有方向。补充可复现的场景和预期结果。新需求用[功能建议](https://github.com/evidence-modeling/Evidence/issues/new?template=feature_request.yml)提交，安全问题请按[安全策略](SECURITY.md)私下报告。
2. 维护者用[路线图模板](.github/ISSUE_TEMPLATE/roadmap_item.yml)记录一个用户可感知的目标、范围、待决问题和验收标准。用 `priority:P0` 至 `priority:P2` 标明优先级，用 `area:*` 标明影响范围。将父项和子任务加入 [Evidence Roadmap](https://github.com/users/JayClock/projects/2)，用 Status 记录阶段，确认发布范围后再分配 Milestone。
3. 认领前先在 Issue 留言说明方案。需要分工时，用[任务模板](.github/ISSUE_TEMPLATE/task.yml)拆出可单独验证的工作，在父 Issue 下通过 **Add existing issue** 建立子任务关系。记录前置条件和验证方法。
4. 面向 `main` 的 PR 用 `Closes #123` 关闭已完成的子任务，用 `Refs #100` 引用父 Issue，替换为实际编号。附上验证命令、结果和未覆盖范围。单个 PR 只完成部分工作时，用 `Refs` 保留未完成的任务。
5. 维护者核对父 Issue 的整体验收标准。发布后，附上版本和变更记录链接，将状态更新为 Shipped，关闭父 Issue 并同步中英文路线图。暂停时记录原因和恢复条件。

---

## 1. 搭建本地开发环境

### 环境要求

- **Node.js**：`22.22.2` 或更新的 `22.x`
- **pnpm**：`12.16.1`（仓库通过 `packageManager` 固定版本）
- **操作系统**：macOS（Apple Silicon / Intel）、Linux x64 或 Windows x64（桌面打包与视觉烟雾测试需要图形显示环境；Linux CI 下使用 Xvfb）

### 初始化工作区

```sh
git clone https://github.com/evidence-modeling/Evidence.git
cd Evidence
pnpm install --frozen-lockfile
pnpm examples:fetch
pnpm api:setup          # 可选：从源码直接运行 API 兼容性对比时需要
pnpm nx build cli       # 构建统一 CLI（pnpm evidence ...）
pnpm docs:dev           # 本地预览中英双语文档站
```

> [!NOTE]
>
> - 仓库使用 `pnpm-workspace.yaml` 中的 `nodeLinker: hoisted` 以确保 Electron Forge 正确收集依赖。
> - 运行时依赖声明在直接导入它的子包 `package.json` 中；工作区内部包引用使用 `workspace:*`。
> - 内部包通过 `@evidence/source` 条件导出直接解析 `src/`；如配置自定义打包器或测试器，请确保保留该解析条件，否则会悄然回退到 `dist/`。
> - 删除 `node_modules` 会清除缓存的 `oasdiff`，之后须重新执行 `pnpm install` 与 `pnpm api:setup`。更多细节见 [ENVIRONMENT.md](ENVIRONMENT.md)。

---

## 2. 定位代码与架构（以 C4 单模型源为准）

全部 32 个 Nx 项目（`apps/`、`libs/evidence-*`、`libs/desktop/*`）的层级边界、依赖方向与核心流水线均以 **LikeC4 单模型源** 为唯一权威来源，不再在多处文档重复维护包清单：

- **全景架构图与分模块原理**：[系统架构总览（C4 Model）](https://evidence-modeling.github.io/Evidence/architecture/)（涵盖 Schema & IO → 模型构建与 CEL → OpenAPI 3.1 投影 → 黑盒验收全链路）。
- **C4 源码模型**：[docs/architecture/](docs/architecture/likec4.config.json)（运行 `npx likec4 start docs/architecture` 可本地交互式浏览）。
- **细粒度规范与源码索引**：[工作区布局与导入规则](docs/workspace-layout.md)、[API 投影规范](docs/api-projection.md)、[桌面交互与数据流](apps/desktop/README.md)、[Agent 评测指南](libs/evidence-evals/README.md) 与 [源码 Wiki 导航](openwiki/quickstart.md)（代码与单测始终是行为的最终依据）。

---

## 3. 开发与验证命令

请优先运行覆盖当前改动的窄范围测试（如 `pnpm nx test cli`），提交前按受影响范围运行对应门禁：

| 命令                                                   | 验证范围                                                | 说明                                                       |
| ------------------------------------------------------ | ------------------------------------------------------- | ---------------------------------------------------------- |
| `pnpm check`                                           | 全工作区 `lint` + `typecheck`                           | 修改任何 TS/TSX 文件后必跑                                 |
| `pnpm test`                                            | 全工作区单元与集成测试                                  | Nx 自动准备 `oasdiff`                                      |
| `pnpm boundaries:drill`                                | 模块跨层边界与受禁导入校验                              | 验证架构依赖边界未被破坏                                   |
| `pnpm c4:check && pnpm c4:test`                        | LikeC4 模型、官方双语交互站、PNG 导出与 Nx 依赖图一致性 | 新增/删除包或调整依赖后先运行 `pnpm exec nx sync` 刷新视图 |
| `pnpm examples:verify`                                 | 全部示例的模型、命名规范、动作与导出产物                | 修改 DSL、故事投影、API 投影或示例文档后必跑               |
| `pnpm docs:build`                                      | VitePress 双语文档构建与内部死链检查                    | 修改 `apps/docs/` 后必跑；`pnpm docs:preview` 可本地预览   |
| `pnpm desktop:package && pnpm desktop:verify-packaged` | 打包后的桌面应用、ACP 与 MCP 冒烟验证                   | 需图形显示环境；制作安装包前执行                           |

> [!TIP]
> 桌面发版前可用 `pnpm release:desktop:dry-run` 预览下一个版本号、SemVer 标签（`vX.Y.Z`）及自动生成的变更条目。详见 [桌面发版指南](.agents/skills/desktop-release/SKILL.md)。

---

## 4. 修改提示词、模型或 Pi 运行时

涉及 `libs/evidence-agent` 提示词、默认模型配置或 Pi 运行时版本变更时，须完成对应评测（详见 [libs/evidence-evals/README.md](libs/evidence-evals/README.md)）：

- **回归与能力评测**：`pnpm evals:regression` 检查确定性断言与业务裁判基线；探索新能力运行 `pnpm evals:capability`，保留通过率、失败轮次与工具轨迹。
- **指令消融**：删减或重写系统指令段落时运行 `pnpm evals:ablation`，同一模型下核对权限红线、通过率变化与 token 开销。
- **三轮矩阵对比**：切换默认模型或升级 Pi 时运行 `pnpm evals:matrix`，在 Promptfoo 查看三轮稳定性、注入防护与执行错误；也可在 Langfuse Experiments 对比运行。
- **真实轨迹回流**：在 Langfuse 打开零分或带 `eval-candidate` 标签的轨迹，用 **Add to Dataset** 收集候选。人工脱敏并补写业务断言后，先加入 `capability` 验证。详见 [docs/observability-langfuse.md](docs/observability-langfuse.md)。

---

## 5. 提交规范与文档同步

开发环境中，`pnpm install` 会自动安装本地 Git Hooks。已有工作区若安装时跳过了生命周期脚本，可运行 `pnpm prepare` 补装。提交时，`pre-commit` 会只读检查未提交改动的格式，并运行受影响项目的 Lint（包括未暂存的改动）；`commit-msg` 校验提交信息。格式检查未通过时，运行 `pnpm format`，确认改动后重新暂存；`pnpm format:check` 可检查全仓格式。

推送前会按 `origin/main` 运行增量 Lint 和类型检查，并验证模块边界和 C4 架构。可提前运行 `pnpm affected:check --base=origin/main`，或用 `NX_BASE` 指定其他基线。WIP 分支需要临时跳过推送检查时，可用 `SKIP_PRE_PUSH=1 git push`；PR 的 CI 仍会校验格式、提交信息、全局一致性以及受影响项目的静态任务。

1. **Commit 信息规范**：遵循 [Conventional Commits](https://www.conventionalcommits.org/)（如 `feat(story): ...`、`fix(cli): ...`、`docs(site): ...`、`ci(docs): ...`）。Nx 发版流程依赖提交类型生成 `apps/desktop/CHANGELOG.md`。
2. **文档同步义务**：
   - CLI 参数、DSL 字段、桌面快捷键、AI/MCP 接入或观测配置有用户可见变化时，在同一 PR 中同步更新 [apps/docs/](apps/docs/index.md) 的中英文页面与 `README*.md`。
   - 如需修改[案例](docs/examples.md)，在对应示例仓库创建分支。从 Evidence 根目录运行 `pnpm evidence export` 与 `pnpm evidence story --export`，用 `--workspace <目录>` 指定案例并刷新受影响的产物。在示例仓库提交 PR。合并后，在 Evidence 的 PR 中将 [examples.lock.json](examples.lock.json) 对应条目更新为完整提交 SHA，再运行 `pnpm examples:fetch`、`pnpm examples:fetch --check` 和 `pnpm examples:verify`。
   - 不要手动编辑 `openwiki/` 下的自动生成页面；如需刷新源码 Wiki，请运行 `openwiki code --update --print` 或手动触发 [OpenWiki Update 工作流](.github/workflows/openwiki-update.yml)。
3. **Pull Request 流程**：Fork 仓库并从 `main` 拉取特性分支，在提交前确保所有检查通过，并如实填写 [PR 模板](.github/PULL_REQUEST_TEMPLATE.md) 中的验证命令与输出范围。

---

## 6. 文档站部署机制

`apps/docs/` 在 PR 阶段通过 [Docs 工作流](.github/workflows/docs.yml) 自动执行 `pnpm examples:verify` 与 `pnpm docs:build` 死链校验；合并到 `main` 后自动发布至 GitHub Pages。仓库首次启用 Pages 部署时，请在 GitHub **Settings → Pages → Build and deployment → Source** 中选择 **GitHub Actions**。
