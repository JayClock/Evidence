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
│   │   ├── domain-stories/*.json       # 领域聚合的建档、读写和删除步骤
│   │   └── journeys/*.json             # 旅程起点、前置替换与角色绑定
│   ├── delivery/
│   │   ├── selection.json              # [可选] 显式选择的发布路由
│   │   ├── openapi.json、paths/、components/  # 单点草稿契约
│   │   ├── manifest.json、delivery-status.json  # 草稿摘要与诊断
│   │   └── release/                    # 发布契约、交互地图和拓扑（Git 必提交）
│   ├── acceptance/
│   │   ├── evidence-acceptance.json    # 编译后的 HTTP 黑盒验收清单（Git 必提交）
│   │   ├── evidence-output-digests.json # 完整产物字节摘要，用于保护外部修改
│   │   ├── bruno.json / *.bru          # Bruno 调试集合
│   │   └── index/                      # Bruno 契约索引
│   ├── stories/                        # 生成的 story.md 与 journeys.md
│   ├── derived/                        # compile / lineage 生成的快照与溯源图
│   ├── reports/                        # test --write-reports 写出的测试报告
│   └── cache/                          # 本地缓存与内置会话日志（应由 .gitignore 忽略）
└── .github/workflows/
    ├── evidence-contract-gate.yml      # 受管静态检查与 oasdiff 门禁
    ├── evidence-acceptance.yml         # 受管部署后 HTTP 黑盒验收工作流
    └── evidence-contract-fuzz.yml      # 受管 OpenAPI 契约模糊测试工作流
```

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

在「交付中心」勾选可选接口，选区记录于 `.evidence/delivery/selection.json`。发布使用单点 `openapi.json` 入口，相对引用 `paths/` 和 `components/` 文件；`topology.json` 记录业务上下文连接、异步缝隙与变化点。`interaction-map.json` 列出角色、入口关系、状态迁移和错误分类。`stories/journeys.md` 将旅程步骤链接到对应的发布操作。

CLI 显式参数优先于共享设置。配置中的未知字段会导致校验失败；未指定的字段采用内置默认值，不从发布产物推断。`evidence init --no-github` 会写入工作流关闭设置。

将 `delivery.agentsMd` 设为 `false` 可关闭 CLI 对根目录 Agent 文件中 Evidence 区块的同步和校验；仍会生成工作区索引。

关闭 GitHub Actions 工作流会停止该类文件的同步与校验；GitHub 会继续识别已提交的工作流。桌面端及 `evidence export --watch` 在已保存模型通过校验后刷新发布契约和全部验收产物。API 草稿阻断、验收目录存在外部修改时保留上一版发布契约与验收套件。

## Git 提交与忽略边界

| 路径                                                   | 职责与提交建议                                                                              |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `.evidence/config.json`                                | 桌面端、CLI 与 CI 共同读取的交付和验收设置，随模型提交。                                    |
| `.evidence/model/`                                     | 业务真相源，每次模型修改后随 PR 一并提交与评审。                                            |
| `.evidence/delivery/selection.json`                    | 可选路由选区，随模型提交以保证导出可复现。                                                  |
| `.evidence/delivery/release/`、`.evidence/acceptance/` | 供后端实现、CI 核对与 `oasdiff` 基线对比的正式交付物；提交前用 `export --verify` 核对一致。 |
| `.github/workflows/evidence-*.yml`                     | `export` 托管的 CI 工作流，置于业务仓库根目录（跳过可传 `--no-github`）。                   |
| `.evidence/stories/`                                   | `export` 生成 `story.md` 与 `journeys.md`。随发布契约提交，使用 `export --verify` 校验。    |
| `.evidence/delivery/` 根部草稿                         | 桌面端按已保存模型实时刷新以显示阻塞原因，无需替代 `release/` 提交。                        |
| `.evidence/cache/`、`.evidence/reports/`               | 运行时本地会话与单次测试报告，建议保留在 `.gitignore` 中。                                  |

## 持久化与冲突检测

- 桌面工作台在轮次自动生效或手动编辑后会自动异步落盘（`Cmd/Ctrl+S` 可立即刷盘并触发草稿重投影），采用临时文件与单文件原子替换。
- 当外部（如 `git checkout` 或其他编辑器）改写磁盘上的 `.evidence/model/` 时，主进程通过摘要对比检测到外部变动并在状态栏提示。此时本地写入暂停，点击 **「重新加载」** 会以磁盘最新内容为准并放弃当前窗口尚未写出的局部改动。
