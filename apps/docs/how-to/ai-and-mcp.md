---
title: 配置 AI 建模助手与外部 MCP 客户端
description: 为桌面内置 Pi 配置云端模型或本地端点，并通过 MCP 接入 Cursor 或 Claude Desktop。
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

**Pi** 是桌面工作台内置的建模助手。**Cursor** 和 **Claude Desktop** 等外部工具可通过授权的 MCP 桥接查询和修改当前打开的模型，但不会替换工作台内的助手。

## 配置内置 Pi（云端模型与本地 Ollama）

1. 点击桌面顶栏的 AI 状态徽标，直接打开「设置」中的「AI 模型服务」。也可以按 `Cmd/Ctrl+,` 打开设置，再选中该页。
2. **使用远端模型服务**：选择提供商和认证方式，再选模型与思考级别。
   - **订阅登录**：选择 OpenAI（ChatGPT）、GitHub Copilot（github.com）或 Kimi Code，在系统浏览器中授权。若出现设备码，按页面提示输入；若 ChatGPT 授权后没有自动返回，复制浏览器地址栏里的完整回调地址，在设置中提交。可用模型和额度以提供商的账户权限为准。
   - **API Key**：输入密钥，或使用启动环境中的对应变量。订阅与 API Key 分开计费。登录失效时请重新登录；退出登录只移除本机授权，不会取消订阅，也不会自动改用 API Key。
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
Pi 的配置保存在应用数据目录下的 `pi-agent/`。桌面端使用 Electron `safeStorage` 加密保存 API Key 和订阅凭据；若系统密钥环不可用，凭据只保留在内存中，退出应用后需重新配置。
:::

## 通过 MCP 连接 Cursor 或 Claude Desktop

外部编辑器或桌面 AI 客户端可通过 `evidence-desktop` MCP Server 读取当前画布选区、截图和模型状态，或调用受控模型算子：

1. 先启动一次目标客户端，再在 Evidence 中打开项目。选择 **文件 → 注册或更新 MCP 客户端…**，核对目标路径，逐项确认。Evidence 只更新以下文件的 `mcpServers.evidence-desktop` 条目。
   - **Cursor**：`~/.cursor/mcp.json`
   - **Claude Desktop（macOS）**：`~/Library/Application Support/Claude/claude_desktop_config.json`
   - **Claude Desktop（Windows）**：`%APPDATA%\Claude\claude_desktop_config.json`
2. **重启或重载客户端 MCP**：确认 `evidence-desktop` 状态就绪，列出可用工具后，用 `get_focus_context` 获取画布上下文；仅在工作区不明确时调用 `get_app_state`。找实体 UUID 时用 `search_model_entities`，查看故事或试算时分别用 `inspect_story` 和 `evaluate_rule_or_scenario`。
3. Cursor 通过 Streamable HTTP 和 Bearer 令牌直连。Claude Desktop 用 Electron 的 Node 模式启动随包 CLI，参数为 `mcp --stdio --bridge`。自定义客户端可运行 `evidence mcp --stdio --bridge`，通过环境变量 `EVIDENCE_MCP_HTTP_URL` 和 `EVIDENCE_MCP_BEARER_TOKEN` 传入本次授权的地址和令牌。桌面每次重启都会轮换端口和令牌，请重新确认注册并重载客户端。客户端配置和 `userData/mcp-backups` 中的私有备份可能包含凭据，请勿提交、记录或截图分享。

演练中若规则无法唯一绑定凭证，查看失败步骤的 `bindingDiagnostic`。用 `binding` 核对规则别名，再看 `candidates` 中的实例 ID、来源步骤和引用路径。同一凭证经多条路径传递仍是同一实例；金额和时间相同的两笔回款不能合并。按业务事实从 `allowedBasedOn` 和 `allowedPathParameters` 中选择引用，修改后重新演练。

### 迁移已有客户端

如果自定义 MCP 配置仍使用 `headless.js --mcp-stdio`，请改用 `evidence mcp --stdio --bridge`。注册菜单会逐项预览文件变更，确认后才写入。如果配置已被修改，请先核对差异再重试。回退应用时，桌面与随包 CLI 要一起回退。

独立建模时，先关闭该项目的编辑窗口，在项目根目录运行 `evidence mcp --stdio --workspace .`。进程退出后会释放写锁。截图等依赖画布的工具需连接已打开的编辑器。

首轮起草先通过 `get_modeling_bootstrap_context` 的 `businessBrief` 传入材料。写入前复用已有对象并核对规则，只采纳有材料和已确认事实支持的候选。标出待审阅的冲突，把尚无依据的条款记为假设。合同业务用 `grow_contract` 和 `grow_fulfillment` 补齐缺项，再用 `trace_evidence` 追溯已知来源，用 `upsert_stories` 保存故事。领域生命周期用 `grow_domain` 补齐领域对象，再用 `upsert_stories` 保存故事。生长时在下游凭证或标的上用 `tracesTo` 指向上游，在角色上用 `playedBy` 指明扮演方。用 `trace_evidence` 同批提交支撑凭证、边界能力、字段来源与派生规则，再查看 `sensorBlockers`。回看指定对象、关系或审阅请求时使用 `get_focus_context`。[匹配业务材料](../reference/mcp-tools#business-pattern-matching)

所有通过 MCP 提交的模型写入都会在 CLI 运行时经过版本校验，并与画布共用同一套逐轮审阅或撤销栈。完整工具清单见 [MCP 工具清单与边界](../reference/mcp-tools)。
