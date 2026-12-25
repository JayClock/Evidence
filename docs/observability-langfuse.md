# 桌面建模轨迹与评测回流

内置 Pi 每次 `session/prompt` 产生一条 trace，`invoke_agent evidence-pi` 是根 agent observation。每次模型请求生成独立的 `generate-model-response` generation，每次 MCP 调用生成并列的 `execute_tool <工具名>` tool observation。按 `gen_ai.conversation.id` 或 Langfuse 的 Sessions 查看整场访谈，按 `evidence.turn.id` 定位轮次。故事硬化的模型请求单独记录为 `generate-story-hardening-patch`，标签为 `evidence-hardening`。外部 ACP 助手使用各自的观测配置。

## 本地查看首次建模体验

桌面端在当前窗口的 `sessionStorage` 中保留最近 100 个从空画布开始、实际写入过模型的对话轮次。只记录数值和完成状态，不存原文、实体、路径或标识，不向外发送这份统计。窗口关闭后不再保留。未写入、只读、审阅、演练和中途切换项目的未结算轮次不计入。可在渲染进程开发者工具查看或清空。

```js
const storageKey = 'evidence.modelingPerformance.v1';
const observations = JSON.parse(sessionStorage.getItem(storageKey) ?? '{}');
console.table(observations.distribution);
console.table(observations.samples);
// sessionStorage.removeItem(storageKey);
```

- `durationMs` 从编辑器收到请求起，计到本轮响应和补丁重放结束。`completed` 表示请求成功返回。写入后取消或报错也保留样本。`inputChars` 是发给编辑器的文本长度，按 UTF-16 码元计，可能含系统添加的材料前缀。
- `firstVisibleMs` 从同一起点计到首次观测到本轮实体节点与可见画布视口相交。写入后每 100 毫秒采样，结算后最多再等 2 秒，因此可能大于 `durationMs`。窗口隐藏、布局未完成或视口外的节点不计，未观测到记为 `null`。这是可见性的近似测量，无法判断遮挡或用户是否注意到节点。
- `progressUpdates` 统计模型编辑器成功应用补丁的批数。`maxProgressGapMs` 是相邻批次之间的最大间隔，含开始到第一批和最后一批到结算。合并重放只算一批。聊天文本和工具请求不计为模型进展。
- `llmTurns`、`inputTokens`、`outputTokens`、`cacheReadTokens`、`cacheWriteTokens` 和 `costUsd` 取自内置 Pi 的单轮用量。输入不含缓存，美元费用可能是模型目录估算。缺少用量或价格时对应项留空。外部 ACP 助手的用量不纳入统计。

`distribution` 分字段列出有效样本数、P50 和 P95，忽略空值。可用 `samples` 按输入长度和完成状态分组检查。固定 HP01 的回归比较仅适用于相同评测条件，详见[评测说明](../libs/evidence-evals/README.md)。真实输入没有统一的耗时门槛。

## 开启采集

默认关闭。要使用支持 Langfuse v4 写入的自托管实例或云端项目，在启动桌面应用的同一环境中设置 `LANGFUSE_PUBLIC_KEY`、`LANGFUSE_SECRET_KEY` 和 `LANGFUSE_BASE_URL`。后者是实例根地址，省略时使用 `https://cloud.langfuse.com`。应用通过 Langfuse SDK 向 `/api/public/otel/v1/traces` 发送带 Basic 认证的 OTLP/HTTP 请求。使用对应区域的项目密钥和地址。可用 `LANGFUSE_TRACING_ENVIRONMENT=development` 区分开发轨迹。

在仓库根目录复制模板，按需取消注释并填写 `.env.local` 中的配置。Git 会忽略 `.env.local`。

```sh
cp .env.example .env.local
```

使用 Bash 或 Zsh 加载配置并启动桌面端。

```sh
(set -a && source .env.local && set +a && pnpm desktop)
```

使用本地 collector 时，在 `.env.local` 中设置 `EVIDENCE_OTEL_ENDPOINT` 为完整的 OTLP traces URL，例如 `http://127.0.0.1:4318/v1/traces`。

显式端点优先，认证来自 `EVIDENCE_OTEL_HEADERS`。多个请求头用逗号分隔，值中的逗号和百分号需进行百分号编码。根 span 记录系统提示的 SHA-256 和轮次结束原因。每次 generation 记录实际模型、提供商、结束原因和 token 用量，分别计量缓存读写、可用的推理 token 与其他输入输出。Langfuse 使用模型费率估算成本，提供商返回账单金额时直接记录该金额。每次工具调用记录耗时、调用 ID 和错误标志。`run_sensors` 提取 `block` 的机器错误码，同一轮相邻两次体检有相同阻塞码时，根 span 带 `evidence.sensor_loop=true`。ACP 进程退出时会刷新待发送的 span。

默认只上报元数据。仅在接受将业务内容发给该观测平台时设置 `EVIDENCE_OTEL_CAPTURE_CONTENT=1`。启用后附带用户输入、助手可见回复、最近八条非系统消息的片段、模型可见推理、工具参数及成功结果。每段原文最多保留 2,048 个字符，并屏蔽常见凭据、邮箱及长号码。系统提示和原始异常消息只在本地处理。自由文本仍可能包含合同条款、姓名或其他业务标识，将轨迹加入评测数据集之前仍需人工复核。[Langfuse 的 OTLP 接入与字段映射](https://langfuse.com/integrations/native/opentelemetry)

## 反馈归属

桌面主进程按编辑器保存最近 100 个已采集轮次的 W3C trace context。操作完成后，`evidence.feedback` 以事件型子 span 写入原轮次。直连 Langfuse 时，也会以信号名写入数值 `0` 的 trace score，可在 Scores 中筛选评测候选。

| 操作         | 信号                 | 触发时机                                                 |
| ------------ | -------------------- | -------------------------------------------------------- |
| 撤销 AI 修改 | `undo_ai_write`      | 从该轮最后一次实际写入起 60 秒内，撤销了该轮已保留的事务 |
| 审阅中撤回   | `reject_patch`       | 成功撤回该轮待复核的补丁                                 |
| 手动覆盖     | `overwrite_ai_write` | 60 秒内，紧随保留之后的手动编辑重新替换了同一个字段      |
| 重新生成     | `retry_turn`         | 用户实际重新提交某条历史消息，反馈指向被重试的原轮次     |

同一轮每种信号只记一次。可用本地 collector 验证：在桌面请求一次明确写入，点击「保留修改」，在画布按 Cmd+Z（Windows/Linux 为 Ctrl+Z）。工具和 `undo_ai_write` 应与原轮具有相同的 trace ID 和父 span ID。

## 追踪一次建模任务

按 `evidence.task.id` 关联原轮次和重新提交的轮次。每个轮次有独立的 `evidence.turn.id`。`evidence.request.attempt` 从 1 开始，`evidence.request.retries` 单独统计模型请求的自动重试。桌面端使用最近 100 个已采集轮次关联重试，找不到更早的记录时从直接重试的轮次开始关联。

工具节点记录操作标识摘要 `evidence.operation.id`、工具调用 ID、同轮同操作同工具的尝试序号 `evidence.tool.attempt`，以及工具实际返回的目标类型、修订、错误分类、纠正动作和保存、检查、回放状态。没有操作编号时，仅在该轮的调用范围内关联。按执行节点统计，避免把后续模型输入中重复出现的历史结果算作新调用。中断后可按操作摘要关联单笔查证结果。工具执行完成仍需核对实际变更、业务事实和回放证据。

## 自动失败信号

内置 Pi 根据 MCP 的 `readOnlyHint` 识别写工具。直连 Langfuse 时，下列信号在根 observation 上附加 `eval-candidate`，并按 `traceId` 和信号名写入幂等的数值 0 分。导出到自定义 OTLP collector 时可以读取 `evidence.auto_failures`。

| 信号                    | 触发条件                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `sensor_loop`           | 同一轮相邻两次 `run_sensors` 返回相同的阻塞码                                                                                  |
| `turn_error`            | 建模轮次报错、已结束的工具调用失败，或后台 L2 模型请求报错                                                                     |
| `write_without_sensors` | 发起过写调用，轮次结束时仍有写调用未完成，或最后一次写调用既无有效内联检查，也无后续成功的 `run_sensors`。失败的写调用仍需体检 |

一次工具报错后即使恢复并完成任务，仍会保留该信号，供排查失败原因。用户主动取消本身不会产生 `turn_error`。已发生的写入仍参与写后体检检查。

## 从 trace 到回归用例

1. 在 Langfuse 筛选零分或带 `eval-candidate` 标签的轨迹，打开完整调用树。按 session 查看上下文；没有采集或已被截断的内容无法还原。
2. 在相关 observation 上选择 [**Add to → Dataset**](https://langfuse.com/docs/evaluation/experiments/datasets#create-items-from-production-data)，例如加入 `eval-candidates`。脱敏并复核预填字段。历史输出和工具调用只是诊断证据，不是预期结果。
3. 审定的样本可留在 Langfuse Dataset 供其支持的实验任务使用。要纳入 Evidence 回归门禁，手写最小可复现的 Promptfoo 用例：为 `criterion` 补写可判 0/1 的业务标准，用 `checks` 明确所需工具、模型结果和预算。建模用例先加入 `capability.yaml` 引用的用例集。
4. 用 `pnpm evals:capability --filter-pattern '^W01' --repeat 3 --no-cache` 回放。经参考模型和实际裁判稳定通过后，再推广到回归、消融和模型矩阵。

## 查看和比较评测运行

在评测终端设置与上述相同的项目密钥和地址，用 `--no-cache` 运行套件。每条新 trial 对应一条 Langfuse trace，包含各轮模型请求和 MCP 调用。Promptfoo 按套件、用例、变体和重试序号关联实验项，并打印可在 [Experiments](https://langfuse.com/docs/evaluation/experiments/compare-experiments) 对比的运行链接。候选数据集不会自动加入门禁。

默认仅上报元数据和断言分数。设置 `EVIDENCE_OTEL_CAPTURE_CONTENT=1` 后才附带脱敏的试验内容和断言原因。没有密钥时可用 `pnpm evals:view` 查看本地结果。用 `pnpm nx run evidence-evals:eval-modeling-local` 可在离线环境重放八组结构化操作。自然语言理解能力需单独评测。详见[建模 Agent 评测说明](../libs/evidence-evals/README.md)。
