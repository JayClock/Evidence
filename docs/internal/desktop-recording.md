# 桌面剧本预演

在有图形会话的机器上运行。先从仓库根目录执行 `pnpm install --frozen-lockfile`、`pnpm desktop:check`、`pnpm nx build cli`。每次使用检查包副本、空白用户目录和独立参考示例。验证和预演无需编码器，录制需要 PATH 中的 FFmpeg（libx264）和 FFprobe。

    pnpm demo:doctor
    pnpm demo:verify --scene purchase-probe
    pnpm demo:record --scene purchase-probe --preview
    pnpm demo:record --scene purchase-probe
    node --test apps/desktop/scripts/recording/tests/*.test.mjs

`doctor` 分别报告 verify 和 record 是否可用。缺编码器时仍可单独验证。退出码 1 表示操作或业务检查失败，2 表示参数或环境问题，3 表示采集或编码失败。诊断先查 `dist/recording/<run-id>/manifest.json` 的 failure、assertions 和 shots。修复后用相同场景重新运行，每次生成独立目录。仅保留本机必要的脱敏诊断，禁止将诊断截图、帧、运行清单或原始报告上传或加入站点。

采购试片先核对直接签约的 3 件商品，在交付申请处打开少交假设。十秒片段保留开头三秒、选择动作及受影响列表，片段外检查恢复、重载后的交付件数与模型摘要。试片保存在 clips 中，CDP 只采集编辑窗口，不含系统鼠标。人工检查首尾帧、细字和数字后再决定是否重录。布局、字体、桌面行为或示例改变后重新运行检查和相关剧本。

常规录制不执行外部 AI 请求。未批准的离线原片可在本机单独检查取景，但不能进入配音合成。合成只生成内部审片包，不发布。

## 可单独验证的剧本

将下列名称传给 `pnpm demo:verify --scene`。`purchase-probe` 和 `http-acceptance` 在临时目录中用内部模型生成交付物。专栏和货运剧本需要显式设置 `EVIDENCE_DEMO_WORKSPACE`，指向已核验发布物的案例根目录。货运另需设置两个本机回环地址 `EVIDENCE_DEMO_UPSTREAM_URL` 和 `EVIDENCE_DEMO_SETTLEMENT_URL`。缺少输入时命令报告未执行并以非零状态退出。

| 参考示例 | 剧本                                                                                                                                             | 检查范围                                                             |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| 远山制造 | `enterprise-` 加 `overview`、`financing`、`procurement`、`production`、`sales`、`accounting`、`whatif`、`recovery`、`distribution` 或 `delivery` | 真实桌面、离线推演、案例账簿与本机 HTTP 分开核验                     |
| 专栏订阅 | `subscription-proof`、`story-whatif`                                                                                                             | 两种支付路径、第三方迟到确认与恢复。预付账户超时仅核对导出清单       |
| 专栏订阅 | `royalty`、`discontinued-refund`                                                                                                                 | 两笔不同到账、版税抵扣、断更后的退款与索赔                           |
| 付款验收 | `http-acceptance`                                                                                                                                | 导出同步、工程视角、内置 Stub、桌面直连与 CLI 付款确认、禁止覆盖总额 |
| 三方货运 | `freight`                                                                                                                                        | 按期与延迟两份结算单、分服务 HTTP 验收。运单与撮合上下文使用上游替身 |

远山制造需要已取回 Git LFS 原件并通过固定 CLI 核验的干净案例检出。设置 `EVIDENCE_DEMO_WORKSPACE` 为案例根目录。会计与交付录制另需 Chrome，并由操作员按案例 README 启动本机服务，把服务打印的 `EVIDENCE_DEMO_ACCOUNTING_URL` 和 `EVIDENCE_DEMO_HTTP_URL` 导入录制终端。页面提交及验收计划摘要必须和案例一致。只访问指定回环服务，不自动下载案例或启动外部脚本。

依次运行 `pnpm demo:verify --scene enterprise-sales`、`pnpm demo:record --scene enterprise-sales --preview` 和去掉 `--preview` 的实录。多个企业场景可以用逗号分隔，一次调用共用已验证的临时副本，逐场重载并核对交付同步，失败即停。预检用主仓构建的 CLI 逐字节验证，最多 6 分钟；桌面阶段另按每场 7 分钟累计计时。录后核对源与副本摘要。独立重录请只指定一场。

用 `pnpm demo:assemble --run <run-id>` 和 `pnpm demo:check --run <run-id>` 生成并核对每场审片文件，再用 `node apps/desktop/scripts/recording/screening.mjs <run-id> ...` 打开本机审片目录中的 `index.html` 或 `en.html`。`shots[].actions` 以首帧为时间零点，坐标单位为视口 CSS 像素，键盘操作没有虚构指针。录制不合成指针或高亮。

### 离线编排

审片目录不是批准记录。只有人工完成隐私、业务、字幕与播放复核后，才在相应运行目录另存 `timeline-review.json`：`run`、`scene`、`review: "approved"`、`reviewer`、`reviewedAt`（UTC）、原始清单 `manifestSha256`、四项 `checks`（`privacy`、`business`、`captions`、`playback`）和逐镜 `shots`（`type`、`sha256`）。图解另需可追溯到已审原片的 `basis`，真实起草另验回执与重开摘要。不要修改原始清单或提交这些本机文件。

剪辑文件单独记录 `review`（`status`、`reviewer`、`reviewedAt`）、`sources[镜头]`（`run`、`sha256`）和 `films[片名][剪辑点]`（`narration.text`、`captions.zh`、`captions.en`、可选 `annotations`）。音频只引用本地已审文件和摘要。字幕和标注区间按 30 fps 计帧，含起点不含终点。短片独立填写字幕。下面两条命令只输出帧清单与引用，不渲染或发行影片：

    node apps/desktop/scripts/recording/production/timeline.mjs assemble --runs dist/recording --edit <edit.json>
    node apps/desktop/scripts/recording/production/timeline.mjs references --runs dist/recording --edit <edit.json> --shot <shot-id>

### 先看特写，再决定是否选用

用已通过录制断言的离线原片检查指针、点击圈、字段描边和回到全景的时机。按播放顺序传入一个或多个 `运行号:镜头号`，可加 `:标记序号` 指定原片中从零起算的某个焦点。没有真实点击就不画点击圈。加 `--no-overlays` 对照等比全景。命令不读取案例目录，不适用于未审 AI 实录。

    node apps/desktop/scripts/recording/production/preview.mjs <run>:<shot> [<run>:<shot>:<mark> ...]

`dist/recording/motion/` 下的 `pending.mp4` 是静音试片；同目录有两种 WebVTT 字幕。逐帧检查点击位置、滚动后的目标、金额与错误指针，再分别用桌面和手机查看。试片不产生批准记录。正式剪辑的每个剪辑点可用 `focus: false` 关闭运镜和指针，或用 `focus: { "mark": 0, "zoom": 1.5 }` 选取标记；倍率范围 1–1.8，放不下完整目标时自动收窄。

### 配音与内部审片包

仅使用本机已审录音。剪辑点的 `narration.audio` 填 `file`（相对于素材目录的文件名）和 `sha256`，`narration.text` 保留审定文案。人工录音或预先生成并审过的语音都可以导入；不调用在线合成。录音从剪辑点首帧开始，按 48 kHz 实际解码样本数核对，不够长时留出静读时间；超时、声音重叠、缺失或静音会拒绝合成。请先听读日期、万元与分、正负号，再调整文案和切点，不能截音赶时长。

    pnpm demo:produce --film enterprise --lang zh --version cut-01 --edit <edit.json>
    pnpm demo:produce --film enterprise-short --lang zh --version cut-01 --edit <edit.json>

也可选剪辑文件里 `standalone` 定义的独立片段。`--runs` 默认为 `dist/recording`，`--assets` 默认为剪辑文件所在目录。支持 `--poster-frame`（从 0 起）、`--no-overlays` 和 `--no-transitions`；关闭叠加或叠化不改变时码，不会移除审定的图解与来源说明。上下两端都有目标时，镜头会等比缩小，在下方留出字幕带；相互叠化的镜头保持相同构图比例。更换录音、字幕、镜头或封面时使用新 `--version`，未改的音源和画面可从本地缓存复用。源文件与审批仍逐次核对。

可用 `annotations` 逐段标注公式或单位。图解仅用于有已审 `basis` 的 `graphic` 镜头，不与 `annotations` 叠用。标题卡填 `graphic.type: "title"`、`title`、`sourceLabel`，可加 `kicker` 与 `subtitle`。双列比较用 `type: "comparison"`、`title` 和两个 `columns`；每列填 `label`、`sourceLabel`、`basisIndex`（从零起算）、同一 `baseline`、`asOf`、`paymentBasis` 和逐行的 `values`（`measure`、`unit`、带正负号的十进制文本 `amount`）。不要把预计缺口写成实际负余额。中文图解需本机中文字体，例如思源黑体或 Noto Sans CJK SC。

`dist/recording/production/<片名>/zh/<版本>/review/` 只含 1920 × 1080、30 fps 的 H.264/AAC 视频、中英文 WebVTT 和 JPG 封面。上级的 `internal.json` 记录来源、审核摘要和待审状态，不能对外分发。机器检查解码、时码和音轨；人工另查转场、字幕遮挡、来源口径、画面隐私和旁白语义。缺少原片审批、真实生成回执或配音时不能据此宣称已完成主片或短片。

### 其他案例

付款剧本在本机回环服务上核对实际请求。正常确认返回 201，按数量和单价计算 `total_amount=500`。提交只读总额时，服务返回 422，指向 `/total_amount`。分服务回放另核对调用顺序和上游凭证编号。

订阅和货运剧本从当前发布物读取交接步骤，记录接手角色、关联动作和导航方式。货运只演示货主签收后的按期与延迟结算。每份结算单的签收编号必须与上游回执一致。

## 剧本维护

剧本准备完成后记录模型和验收目录的 SHA-256 摘要，预演结束再比对。若有差异，检查来源和导出一致性并保留失败记录。普通测试无需 GUI、编码器或模型密钥。已装 FFmpeg、FFprobe 和 libx264 时，可用 `EVIDENCE_TEST_MEDIA=1 node --test apps/desktop/scripts/recording/tests/quality.test.mjs` 实测编码与解码。另设 `EVIDENCE_TEST_AUDIO` 指向本机可用、短于两秒的非静音测试录音，运行 `node --test apps/desktop/scripts/recording/tests/timeline.test.mjs` 检查实际合成、叠化与版本隔离。图形会话中运行 `node --test apps/desktop/scripts/recording/tests/locator.desktop.mjs` 可复现失效定位器，核对恢复及真实付款请求。

| 变更                           | 最小复验与重录范围                              |
| ------------------------------ | ----------------------------------------------- |
| 全局布局、字体、主题、动效     | 试片与所有受影响的实录                          |
| 起草、选区、批注、回执、Agent  | 01–04 相关真实片段、查阅补拍与引用它们的 00     |
| 订阅支付凭证、期限、角色或渠道 | 02–04 与 00、查阅边界，到账依据变化时复核 05–06 |
| 版税、退款或违约               | 相应的 05、06 和图注                            |
| 采购、工程视角或验收解析       | 试片与 01、07，复核共用交付画面的 00、03        |
| 货运或结算服务                 | 08 和图注                                       |
| 仅字幕或封面                   | 从已批准片段重新生成，检查时码和摘要            |
