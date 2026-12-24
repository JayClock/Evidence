# 桌面剧本预演

在有图形会话的机器上运行。先从仓库根目录执行 `pnpm install --frozen-lockfile`、`pnpm desktop:check`、`pnpm nx build cli`。每次使用检查包副本、空白用户目录和独立参考示例。验证和预演无需编码器，录制需要 PATH 中的 FFmpeg（libx264）和 FFprobe。

    pnpm demo:doctor
    pnpm demo:verify --scene purchase-probe
    pnpm demo:record --scene purchase-probe --preview
    pnpm demo:record --scene purchase-probe
    node --test apps/desktop/scripts/recording/tests/*.test.mjs

`doctor` 分别报告 verify 和 record 是否可用。缺编码器时仍可单独验证。退出码 1 表示操作或业务检查失败，2 表示参数或环境问题，3 表示采集或编码失败。诊断先查 `dist/recording/<run-id>/manifest.json` 的 failure、assertions 和 shots。修复后用相同场景重新运行，每次生成独立目录。仅保留本机必要的脱敏诊断，禁止将诊断截图、帧、运行清单或原始报告上传或加入站点。

采购试片先核对直接签约的 3 件商品，在交付申请处打开少交假设。十秒片段保留开头三秒、选择动作及受影响列表，片段外检查恢复、重载后的交付件数与模型摘要。试片保存在 clips 中，CDP 只采集编辑窗口，不含系统鼠标。人工检查首尾帧、细字和数字后再决定是否重录。布局、字体、桌面行为或示例改变后重新运行检查和相关剧本。

当前剧本仅提供离线预演和内部试片，不执行外部 AI 请求。无场景的整套录制、未批准素材、主片合成和发布均不可用。

## 可单独验证的剧本

将下列名称传给 `pnpm demo:verify --scene`。`purchase-probe` 和 `http-acceptance` 在临时目录中用内部模型生成交付物。专栏和货运剧本需要显式设置 `EVIDENCE_DEMO_WORKSPACE`，指向已核验发布物的案例根目录。货运另需设置两个本机回环地址 `EVIDENCE_DEMO_UPSTREAM_URL` 和 `EVIDENCE_DEMO_SETTLEMENT_URL`。缺少输入时命令报告未执行并以非零状态退出。

| 参考示例 | 剧本                                 | 检查范围                                                             |
| -------- | ------------------------------------ | -------------------------------------------------------------------- |
| 远山制造 | `enterprise-whatif`                  | 全额回款、到期少收推演、原请款的部分回款分支、应付来源与资金缺口     |
| 专栏订阅 | `subscription-proof`、`story-whatif` | 两种支付路径、第三方迟到确认与恢复。预付账户超时仅核对导出清单       |
| 专栏订阅 | `royalty`、`discontinued-refund`     | 两笔不同到账、版税抵扣、断更后的退款与索赔                           |
| 付款验收 | `http-acceptance`                    | 导出同步、工程视角、内置 Stub、桌面直连与 CLI 付款确认、禁止覆盖总额 |
| 三方货运 | `freight`                            | 按期与延迟两份结算单、分服务 HTTP 验收。运单与撮合上下文使用上游替身 |

远山制造需要已取回 Git LFS 原件并通过固定 CLI 核验的独立案例。设置 `EVIDENCE_DEMO_WORKSPACE` 为案例根目录，依次运行 `pnpm demo:verify --scene enterprise-whatif`、`pnpm demo:record --scene enterprise-whatif --preview` 和去掉 `--preview` 的实录。先在临时副本上核验发布物，不自动更新；桌面阶段限时 180 秒。少收一分只用于推演到期能否结清，四十万元取自「查看分支」中的回单，不是试算值。片外核对分次到账、恢复正常流和重开后的金额。用 `pnpm demo:assemble --run <run-id>` 和 `pnpm demo:check --run <run-id>` 生成并核对本机审片文件。
付款剧本在本机回环服务上核对实际请求。正常确认返回 201，按数量和单价计算 `total_amount=500`。提交只读总额时，服务返回 422，指向 `/total_amount`。分服务回放另核对调用顺序和上游凭证编号。

订阅和货运剧本从当前发布物读取交接步骤，记录接手角色、关联动作和导航方式。货运只演示货主签收后的按期与延迟结算。每份结算单的签收编号必须与上游回执一致。

## 剧本维护

剧本准备完成后记录模型和验收目录的 SHA-256 摘要，预演结束再比对。若有差异，检查来源和导出一致性并保留失败记录。普通测试无需 GUI、编码器或模型密钥。图形会话中运行 `node --test apps/desktop/scripts/recording/tests/locator.desktop.mjs` 可复现失效定位器，核对恢复及真实付款请求。

| 变更                           | 最小复验与重录范围                              |
| ------------------------------ | ----------------------------------------------- |
| 全局布局、字体、主题、动效     | 试片与所有受影响的实录                          |
| 起草、选区、批注、回执、Agent  | 01–04 相关真实片段、查阅补拍与引用它们的 00     |
| 订阅支付凭证、期限、角色或渠道 | 02–04 与 00、查阅边界，到账依据变化时复核 05–06 |
| 版税、退款或违约               | 相应的 05、06 和图注                            |
| 采购、工程视角或验收解析       | 试片与 01、07，复核共用交付画面的 00、03        |
| 货运或结算服务                 | 08 和图注                                       |
| 仅字幕或封面                   | 从已批准片段重新生成，检查时码和摘要            |
