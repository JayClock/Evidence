---
title: 业务工作区文件结构与 Git 管理
description: .evidence/ 目录树结构、共享配置 config.json、Git 提交与忽略边界以及外部编辑冲突检测说明。
docType: reference
nxProjects:
  - evidence-model-io
  - cli
nxTargets:
  - evidence-model-io:test
covers:
  - libs/evidence-model-io/src/workspace.ts
  - libs/evidence-model-io/src/workspaceConfig.ts
---

# 业务工作区文件结构与 Git 管理

每个 Evidence 业务工作区在项目根目录下维护一个 `.evidence/` 目录。对已有目录可执行 `pnpm evidence init --workspace <dir> --name <名称>` 初始化（不会覆盖已存在的 `.evidence/`）。

## 目录结构

```text
my-business-project/
├── AGENTS.md                           # 受管 Evidence 区块；CLAUDE.md 仅在已有时同步
├── .evidence/
│   ├── INDEX.md                        # 生成的工作区导航
│   ├── config.json                     # 工作区配置
│   ├── model/                          # 领域模型唯一真相源（Git 必提交）
│   │   ├── model.json                  # 清单、entryContextRefs 与来源文本
│   │   ├── entities/*.json             # 上下文、参与方、角色与业务凭证
│   │   ├── relationships/*.json        # references 与 plays_role 关系
│   │   ├── rules/*.json                # CEL 派生、前置、完成与违约规则
│   │   ├── stories/*.json              # 主流程、违约分支与负向场景
│   │   ├── read-stories/*.json         # 查阅故事、角色和前置步骤
│   │   ├── domain-stories/*.json       # 领域聚合的建档、读写和删除步骤
│   │   └── journeys/*.json             # 旅程起点、前置替换与角色绑定
│   ├── delivery/
│   │   ├── release/                    # openapi.json、topology.json、interaction-map.json、delivery-status.json
│   │   ├── docs/                       # index.html 与本地 Scalar 资源
│   │   └── implementation/             # manifest.json、slices/、共用协议和排查依据
│   │       ├── plan.json               # 任务、批次与场景前置
│   │       ├── tasks.md                # 分派任务
│   │       └── interactions.md         # 客户端交互说明
│   ├── acceptance/
│   │   ├── evidence-acceptance.json     # HTTP 验收计划
│   │   ├── interaction-acceptance.json # 客户端验收计划
│   │   ├── client-binding.example.json # 受管客户端绑定模板
│   │   ├── evidence-output-digests.json # 受管验收产物摘要
│   │   ├── bruno-tool-binding.json      # 流程、调用实例和义务映射
│   │   └── bruno.json / *.bru           # Bruno 集合和生成的 README.md
│   ├── stories/                        # 生成的 story.md 与 journeys.md
│   ├── derived/                        # compile / lineage 生成的快照与溯源图
│   ├── reports/                        # verify 与 test --write-reports 写出的运行报告
│   └── cache/                          # 本地缓存与内置会话日志（应由 .gitignore 忽略）
└── .github/workflows/
    ├── evidence-contract-gate.yml      # 受管静态检查与 oasdiff 门禁
    ├── evidence-acceptance.yml         # 受管 HTTP 与授权部署的客户端验收工作流
    └── evidence-contract-fuzz.yml      # 受管 OpenAPI 契约模糊测试工作流
```

## 迁移已有工作区

升级前备份当前模型、发布版本与本地编辑过的文件。若 `.evidence/config.json` 还含有退役的 `delivery.bruno` 或 `delivery.hypermediaFormat`，先移除这些字段。关闭桌面工作区或停止监听，执行完整的 `evidence export`，再运行 `evidence export --verify`。若文件归属检查阻止导出，先审阅冲突文件，将其移到受管目录之外的备份位置再重试，保留用户改动。若发布基线仍采用拆分 OpenAPI，先在独立工作区用该版本保存的模型重建基线，再运行 `evidence diff`。

将读者切换到自包含的 `release/openapi.json`、`acceptance/evidence-acceptance.json` 的 `data.flows[].steps` 和 `data.execution`，以及 `delivery/implementation/manifest.json` 索引的能力卡。从 `.evidence/INDEX.md` 进入 `tasks.md`，用 `plan.json` 查任务批次。Bruno 映射统一从 `acceptance/bruno-tool-binding.json` 读取。由客户端项目保管实际绑定，按导出的模板和当前规格摘要更新。旧报告作为历史证据保留，旧工具回退时使用配套产物和模型快照。范围与命令见 [CLI 参考](./cli#export)，分派与取证见 [AI 编码工作流](../how-to/ai-coding-workflow)。

只升级工作流时，运行 `evidence export --github-only` 并审阅 YAML。受管文件按生成内容摘要检查归属，可识别且未经编辑的旧工作流也可升级。遇到 `WORKFLOW_NOT_MANAGED` 时，先备份并移开改动过的文件。部署前同步升级 CI 使用的 CLI 版本。详见 [CI 门禁](../how-to/ci-gates)。

## 共享设置

在桌面端打开工作区后，按 `Cmd/Ctrl+,` 进入「项目与交付」。保存后会把完整设置写入 `.evidence/config.json`，请将这个文件随模型提交。CLI 与 GitHub Actions 从同一文件读取默认值。下面是一个采用内置默认值的配置。

```json
{
  "delivery": {
    "agentsMd": true,
    "githubWorkflows": true
  },
  "acceptance": {
    "timeoutMs": 5000,
    "concurrency": 4,
    "allowDrift": false,
    "allowPending": false
  }
}
```

`timeoutMs` 必须为 500–120000 的整数，`concurrency` 必须为 1–32 的整数。`allowPending` 仅作用于 `dod` 门禁。成功响应使用固定媒体类型 `application/hal+json`，操作方法和输入 Schema 由 OpenAPI 3.1 声明。

发布目录中的 `openapi.json` 是自包含文档，所有引用均指向文件内部。`topology.json` 记录业务上下文、异步缝隙与变化点，`interaction-map.json` 列出角色、入口关系、状态迁移和错误分类。`stories/journeys.md` 的每个步骤链接到对应操作。保留同目录资源，打开 `.evidence/delivery/docs/index.html` 即可用 Scalar 离线浏览发布契约。

CLI 显式参数优先于共享设置。配置中的未知字段会导致校验失败；未指定的字段采用内置默认值，不从发布产物推断。`evidence init --no-github` 会写入工作流关闭设置。

将 `delivery.agentsMd` 设为 `false` 可关闭 CLI 对根目录 Agent 文件中 Evidence 区块的同步和校验；仍会生成工作区索引。

关闭 GitHub Actions 工作流会停止该类文件的同步与校验；GitHub 会继续识别已提交的工作流。桌面端及 `evidence export --watch` 在已保存模型通过校验后刷新发布契约和全部验收产物。模型校验阻断或验收目录存在外部修改时保留上一版契约与验收套件。待确认假设只记入 `release/delivery-status.json`，不会截断编译。CI 通过 `evidence verify contract` 严格检查。

## Git 提交与忽略边界

| 路径                                           | 职责与提交建议                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `.evidence/config.json`                        | 桌面端、CLI 与 CI 共同读取的交付和验收设置，随模型提交。                                 |
| `.evidence/model/`                             | 业务真相源，每次模型修改后随 PR 一并提交与评审。                                         |
| `.evidence/delivery/`、`.evidence/acceptance/` | 发布契约、离线参考、实现切片与验收产物。提交前用 `export --verify` 核验。                |
| `.github/workflows/evidence-*.yml`             | `export` 托管的 CI 工作流，置于业务仓库根目录（跳过可传 `--no-github`）。                |
| `.evidence/stories/`                           | `export` 生成 `story.md` 与 `journeys.md`。随发布契约提交，使用 `export --verify` 校验。 |
| `.evidence/cache/`、`.evidence/reports/`       | 运行时本地会话与单次测试报告，建议保留在 `.gitignore` 中。                               |

## 持久化与冲突检测

- 桌面工作台在轮次自动生效或手动编辑后会自动异步落盘（`Cmd/Ctrl+S` 可立即刷盘并触发交付产物同步），采用临时文件与单文件原子替换。
- 当外部（如 `git checkout` 或其他编辑器）改写磁盘上的 `.evidence/model/` 时，CLI 运行时通过摘要对比检测到外部变动并在状态栏提示。此时本地写入暂停，点击 **「重新加载」** 会以磁盘最新内容为准并放弃当前窗口尚未写出的局部改动。
