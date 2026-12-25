---
title: 配置 AI 建模助手与外部 MCP 客户端
description: 配置桌面内置 Pi（云端模型或本地 Ollama）、挂载本地 ACP CLI 助手，以及通过 MCP 桥 接入 Cursor / Claude Desktop。
docType: how-to
nxProjects:
  - evidence-mcp
  - evidence-agent
nxTargets:
  - evidence-mcp:test
  - evidence-agent:test
covers:
  - libs/evidence-mcp/src/server/mcpServer.ts
---

# 配置 AI 建模助手与外部 MCP 客户端

Evidence 支持三种协作接入模式：在桌面工作台内使用 **内置 Pi**、挂载本机 **ACP CLI 助手**，或让 **Cursor / Claude Desktop** 等外部工具通过授权的 MCP 桥 连接当前打开的模型画布。

## 模式一：内置 Pi（云端厂商与本地 Ollama）

1. 点击桌面顶栏的 AI 状态徽标，直接打开「设置」中的「AI 模型服务」。也可以按 `Cmd/Ctrl+,` 打开设置，再选中该页。
2. **使用远端模型服务**：选择供应商（如 OpenAI、Anthropic 等）、目标模型以及该模型支持的思考级别；可输入 API Key，也可在启动环境变量中配置对应 Key。
3. **使用本地 Ollama / OpenAI 兼容端点**：
   - 先在本机启动 Ollama，并拉取支持工具调用（Tool Calling）的模型。
   - 在配置界面点击「添加自定义端点」，填写：
     - **显示名称**：如 `Local Ollama`
     - **提供商 ID**：未被占用的标识（如 `local-ollama`）
     - **协议**：`openai-completions`
     - **接口地址**：`http://127.0.0.1:11434/v1`
     - **模型 ID**：本机已拉取的实际模型名
   - 本地端点允许将 API Key 留空。
4. 点击 **「测试连接」**：工作台会用当前草稿执行一次真实的流式工具调用。测试通过后选中默认模型并点击「保存并应用」。
5. 回到画布确认输入框旁的模型标识，即可选中任意节点提问或起草模型。

::: info 凭据与配置存储位置
Pi 的配置保存在应用数据目录下的 `pi-agent/`。已保存的 API Key 通过 Electron `safeStorage` 存入系统密钥环；若系统密钥环不可用，密钥仅保留在本次进程内存中直到退出应用。
:::

## 模式二：挂载本地 ACP CLI 助手

如果你本机已经安装并登录了外部编码助手，可通过 ACP（Agent Client Protocol）v1 stdio 通道接入桌面工作台：

| 预设名称        | 可执行文件         | 启动参数 |
| --------------- | ------------------ | -------- |
| **Claude Code** | `claude-agent-acp` | 无       |
| **Codex CLI**   | `codex-acp`        | 无       |
| **OpenCode**    | `opencode`         | `acp`    |

1. 先在系统终端安装对应 CLI 并完成账号登录，确保终端可直接调用该命令。
2. 在配置弹窗切换到 **「本地 CLI 助手」**，确认目录条目显示的 `npx` 或 `uvx` 启动方式。点击 **「测试连接」** 验证 ACP 握手，或在自定义命令区域手动填写已存在的可执行文件路径与参数。
3. 握手成功后点击该行 **「启用」** 即可切换引擎。首次使用 `npx` 或 `uvx` 时，Evidence 只调用系统运行时，不下载、解压、更新或卸载 ACP 程序。

Evidence 不会读取历史托管安装记录，也不会自动使用同名助手。旧配置只有助手 ID 时，请在目录中重新确认 `npx` 或 `uvx`，或者手动配置本地命令。目录中的 binary 条目只提供官方安装说明和本地命令配置入口。

### 历史托管文件

ACP 配置和目录缓存位于 Electron `userData` 下的 `pi-agent/`。对应默认目录是 macOS 的 `~/Library/Application Support/Evidence Modeling/pi-agent/`，Windows 的 `%APPDATA%\\Evidence Modeling\\pi-agent\\`，以及 Linux 的 `~/.config/Evidence Modeling/pi-agent/`。目录名称以系统实际的 Electron `app.getPath('userData')` 为准。

Evidence 不访问 `pi-agent/acp-agents/` 或其中的 `installed.json`。如果你确认不再需要旧托管文件，请退出 Evidence 后自行删除 `acp-agents/`。Evidence 不会迁移、删除或后台清理这些文件，也不会删除该目录下的其他用户文件。保留旧安装文件时，它们仍由你自行管理。

::: warning 引擎切换行为
在对话运行期间切换助手引擎会取消当前轮次。「测试连接」只验证 ACP 握手，不会创建工作区会话，也不会验证 CLI 登录。进入工作区后，助手会尝试恢复上次的会话；如果历史会话已找不到，工作台会尝试打开新会话，不会改动工作区模型。
:::

## 模式三：让 Cursor 或 Claude Desktop 连接当前画布（MCP）

外部编辑器或桌面 AI 客户端可通过 `evidence-desktop` MCP Server 读取当前画布选区、截图和模型状态，或调用受控模型算子：

1. 先启动一次目标客户端，再在 Evidence 中打开项目。选择 **文件 → 注册或更新 MCP 客户端…**，核对目标路径，逐项确认。Evidence 只更新以下文件的 `mcpServers.evidence-desktop` 条目。
   - **Cursor**：`~/.cursor/mcp.json`
   - **Claude Desktop（macOS）**：`~/Library/Application Support/Claude/claude_desktop_config.json`
   - **Claude Desktop（Windows）**：`%APPDATA%\Claude\claude_desktop_config.json`
2. **重启或重载客户端 MCP**：确认 `evidence-desktop` 状态就绪，列出可用工具后，用 `get_focus_context` 获取画布上下文；仅在工作区不明确时调用 `get_app_state`。找实体 UUID 时用 `search_model_entities`，查看故事或试算时分别用 `inspect_story` 和 `evaluate_rule_or_scenario`。
3. Cursor 通过 Streamable HTTP 和 Bearer 令牌直连。Claude Desktop 用 Electron 的 Node 模式启动随包 CLI，参数为 `mcp --stdio --bridge`。自定义客户端可运行 `evidence mcp --stdio --bridge`，通过环境变量 `EVIDENCE_MCP_HTTP_URL` 和 `EVIDENCE_MCP_BEARER_TOKEN` 传入本次授权的地址和令牌。桌面每次重启都会轮换端口和令牌，请重新确认注册并重载客户端。客户端配置和 `userData/mcp-backups` 中的私有备份可能包含凭据，请勿提交、记录或截图分享。

演练中若规则无法唯一绑定凭证，查看失败步骤的 `bindingDiagnostic`。用 `binding` 核对规则别名，再看 `candidates` 中的实例 ID、来源步骤和引用路径。同一凭证经多条路径传递仍是同一实例；金额和时间相同的两笔回款不能合并。按业务事实从 `allowedBasedOn` 和 `allowedPathParameters` 中选择引用，修改后重新演练。

### 迁移已有客户端

旧的 `headless.js --mcp-stdio` 和 `--acp-builtin` 启动器已移除。自定义命令请手动迁至 `evidence mcp --stdio --bridge` 或 `evidence acp --stdio`。MCP 注册文件由注册菜单逐项预览并确认，配置已被修改时请先核对差异。回退应用时，桌面与随包 CLI 要一起回退。

独立建模时，先关闭该项目的编辑窗口，在项目根目录运行 `evidence mcp --stdio --workspace .`。进程退出后会释放写锁。截图等依赖画布的工具需连接已打开的编辑器。

首轮起草先通过 `get_modeling_bootstrap_context` 的 `businessBrief` 传入材料。写入前复用已有对象并核对规则，只采纳有材料和已确认事实支持的候选。标出待审阅的冲突，把尚无依据的条款记为假设。合同业务用 `grow_contract` 和 `grow_fulfillment` 补齐缺项，再用 `trace_evidence` 追溯已知来源，用 `upsert_stories` 保存故事。领域生命周期用 `grow_domain` 补齐领域对象，再用 `upsert_stories` 保存故事。生长时在下游凭证或标的上用 `tracesTo` 指向上游，在角色上用 `playedBy` 指明扮演方。用 `trace_evidence` 同批提交支撑凭证、边界能力、字段来源与派生规则，再查看 `sensorBlockers`。回看指定对象、关系或审阅请求时使用 `get_focus_context`。[匹配业务材料](../reference/mcp-tools#business-pattern-matching)

所有通过 MCP 提交的模型写入都会在 CLI 运行时经过版本校验，并与画布共用同一套逐轮审阅或撤销栈。完整工具清单见 [MCP 工具清单与边界](../reference/mcp-tools)。
