# 业务调用说明

[研发任务](tasks.md) · [实现计划](plan.json) · [HTTP 验收计划](../../acceptance/evidence-acceptance.json)

<a id="cap-read-route-ledger-015ffaec-53a5-4150-912-647ba3d5a6234f4cdd8b8bfae9dce933257b2360a4ec11efe536b29b10477abe"></a>

## [读取资源集合](slices/cap-read-route-ledger-015ffaec-53a5-4150-912-647ba3d5a6234f4cdd8b8bfae9dce933257b2360a4ec11efe536b29b10477abe.json)

<a id="cap-read-route-ledger-015ffaec-53a5-4150-912-647ba3d5a6234f4cdd8b8bfae9dce933257b2360a4ec11efe536b29b10477abe--interaction-a639476c5a0d21c0cdfc84238071a801878be912416f9b9b988729d627ac59b3"></a>

### 读取资源集合

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-a0f34189a029c19f2260344a2689efff3cba859738255eade90ddc2140867c65) · [前端对接](tasks.md#implementation-task-6ef71c152d50e2fb27a1f46f2e71ac4f35859efe239ac62f6152c63bef09492b) · [HTTP 验收](tasks.md#implementation-task-2faa0f00bc95036a1a4eee11a1a3486dcf460c70df2e85f89c5fdc6f062c90a1)
- **成功结果** `015ffaec-53a5-4150-9122-ed4f2a1853ca` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.id` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.started_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.expired_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.deposit_due_fen` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.payment_window`

<a id="cap-read-route-ledger-015ffaec-53a5-4150-912-647ba3d5a6234f4cdd8b8bfae9dce933257b2360a4ec11efe536b29b10477abe--interaction-a639476c5a0d21c0cdfc84238071a801878be912416f9b9b988729d627ac59b3--bcd9bed015718d77f8fbd818d8c83537a2b517861d0f3acc036df8eb5209f44f"></a>

#### `read.context-website-redesign-c3ebd96ba7f1#get-2`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `ledgerRequestDeposit` · `GET /website-redesigns/{contractId}/deposits`
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `story.redesign-deposit_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`

<a id="cap-read-route-ledger-015ffaec-53a5-4150-912-647ba3d5a6234f4cdd8b8bfae9dce933257b2360a4ec11efe536b29b10477abe--interaction-d8fd6921165b4076a68d9ed9e4a2fa407cdc6f3bba0ed15f87e16d25d6daae4b"></a>

### 读取资源集合

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-a0f34189a029c19f2260344a2689efff3cba859738255eade90ddc2140867c65) · [前端对接](tasks.md#implementation-task-6ef71c152d50e2fb27a1f46f2e71ac4f35859efe239ac62f6152c63bef09492b) · [HTTP 验收](tasks.md#implementation-task-2faa0f00bc95036a1a4eee11a1a3486dcf460c70df2e85f89c5fdc6f062c90a1)
- **成功结果** `015ffaec-53a5-4150-9122-ed4f2a1853ca` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.id` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.started_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.expired_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.deposit_due_fen` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.payment_window`

<a id="cap-read-route-ledger-015ffaec-53a5-4150-912-647ba3d5a6234f4cdd8b8bfae9dce933257b2360a4ec11efe536b29b10477abe--interaction-d8fd6921165b4076a68d9ed9e4a2fa407cdc6f3bba0ed15f87e16d25d6daae4b--c33820f88edd01544027827e52a94a11c557f9f006632ed7b34484a9ee08089c"></a>

#### `read.context-website-redesign-c3ebd96ba7f1#get-1`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `ledgerRequestDeposit` · `GET /website-redesigns/{contractId}/deposits`
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `story.redesign-deposit_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`

<a id="cap-read-route-ledger-2e16441a-2643-43d6-b14-f75cf63401dd345635bdbe60f83227a4cf2a8ee1b9e6716c6800a0f000265590"></a>

## [读取资源集合](slices/cap-read-route-ledger-2e16441a-2643-43d6-b14-f75cf63401dd345635bdbe60f83227a4cf2a8ee1b9e6716c6800a0f000265590.json)

<a id="cap-read-route-ledger-2e16441a-2643-43d6-b14-f75cf63401dd345635bdbe60f83227a4cf2a8ee1b9e6716c6800a0f000265590--interaction-04b8e12fd1db56b10367e8faaead26d09dd912b640ffd42b13f9411432d4d067"></a>

### 读取资源集合

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-draft#draft-request` · `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-bb2946455688a9b7bef58b4ad35a4e3037d431161821b919b76d3f1a3a270e17) · [前端对接](tasks.md#implementation-task-7bddb7c6bf9c4ff103acf097b369687153952fe050f61bc22702c704bd87babf) · [HTTP 验收](tasks.md#implementation-task-ba74ea404bc0ac5cb88c93e7f89833fd651926d60c19d02755927434b6d6674e)
- **成功结果** `2e16441a-2643-43d6-b146-ddd658c2030c` · `2e16441a-2643-43d6-b146-ddd658c2030c.id` · `2e16441a-2643-43d6-b146-ddd658c2030c.started_at` · `2e16441a-2643-43d6-b146-ddd658c2030c.expired_at`

<a id="cap-read-route-ledger-2e16441a-2643-43d6-b14-f75cf63401dd345635bdbe60f83227a4cf2a8ee1b9e6716c6800a0f000265590--interaction-04b8e12fd1db56b10367e8faaead26d09dd912b640ffd42b13f9411432d4d067--52311ae1a4d0d5f8169c04417c44b34f0d38d29cf34015e8acdf85f610024c75"></a>

#### `read.context-website-redesign-298b5e3cb1cf#get-1`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `ledgerRequestDesignDraft` · `GET /website-redesigns/{contractId}/design-drafts`
- **场景前置** `story.redesign-draft#draft-request` · `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `story.redesign-draft_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`

<a id="cap-read-route-ledger-2e16441a-2643-43d6-b14-f75cf63401dd345635bdbe60f83227a4cf2a8ee1b9e6716c6800a0f000265590--interaction-58b6510db81f328ab3821d732fd0628787d97ff37c850c3d79fda38d58cd195a"></a>

### 读取资源集合

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-draft#draft-request` · `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-bb2946455688a9b7bef58b4ad35a4e3037d431161821b919b76d3f1a3a270e17) · [前端对接](tasks.md#implementation-task-7bddb7c6bf9c4ff103acf097b369687153952fe050f61bc22702c704bd87babf) · [HTTP 验收](tasks.md#implementation-task-ba74ea404bc0ac5cb88c93e7f89833fd651926d60c19d02755927434b6d6674e)
- **成功结果** `2e16441a-2643-43d6-b146-ddd658c2030c` · `2e16441a-2643-43d6-b146-ddd658c2030c.id` · `2e16441a-2643-43d6-b146-ddd658c2030c.started_at` · `2e16441a-2643-43d6-b146-ddd658c2030c.expired_at`

<a id="cap-read-route-ledger-2e16441a-2643-43d6-b14-f75cf63401dd345635bdbe60f83227a4cf2a8ee1b9e6716c6800a0f000265590--interaction-58b6510db81f328ab3821d732fd0628787d97ff37c850c3d79fda38d58cd195a--d90fe3b403ee7f5e4eed6277b2d4ccedc46e0df8ae6f3d9db85d3f493fa973c9"></a>

#### `read.context-website-redesign-298b5e3cb1cf#get-2`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `ledgerRequestDesignDraft` · `GET /website-redesigns/{contractId}/design-drafts`
- **场景前置** `story.redesign-draft#draft-request` · `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `story.redesign-draft_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`

<a id="cap-read-route-ledger-8bb5ab6e-7e27-4c42-8ca-d1c123bdd179acd804a55ad82e5d0c96ddbb7870945df3bc72c42725011d2f1a"></a>

## [读取资源集合](slices/cap-read-route-ledger-8bb5ab6e-7e27-4c42-8ca-d1c123bdd179acd804a55ad82e5d0c96ddbb7870945df3bc72c42725011d2f1a.json)

<a id="cap-read-route-ledger-8bb5ab6e-7e27-4c42-8ca-d1c123bdd179acd804a55ad82e5d0c96ddbb7870945df3bc72c42725011d2f1a--interaction-4918f30a4e8b16668cd64fb3712b76ba38eb68326297f9549b7cde72100f1daf"></a>

### 读取资源集合

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-711c246b26a4ed09464e053f53534e3c7bc5f20f4a10fe865799ae2022b417dc) · [前端对接](tasks.md#implementation-task-8c3693efb1c98871e56c9f7eda431ab29af15808f088d3e10c70a517dd820674) · [HTTP 验收](tasks.md#implementation-task-771593a0436bd31e4b269c93728be0799efc91f3104e980810149683f9310447)
- **成功结果** `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.id` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.started_at` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.expired_at` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.handover_window`

<a id="cap-read-route-ledger-8bb5ab6e-7e27-4c42-8ca-d1c123bdd179acd804a55ad82e5d0c96ddbb7870945df3bc72c42725011d2f1a--interaction-4918f30a4e8b16668cd64fb3712b76ba38eb68326297f9549b7cde72100f1daf--a158af2227f89df7460a09a7361a86fa36282d225b51e7f2ab166d83fceb0460"></a>

#### `read.context-website-redesign-bd0a24793ecc#get-2`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `ledgerRequestSourceFile` · `GET /website-redesigns/{contractId}/source-files`
- **场景前置** `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `journey.redesign_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.source-file-complete`

<a id="cap-read-route-ledger-8bb5ab6e-7e27-4c42-8ca-d1c123bdd179acd804a55ad82e5d0c96ddbb7870945df3bc72c42725011d2f1a--interaction-7029ba90fa1260602c4d6364bec67a1ca08d52522f7d44be0b5db384aaf14a45"></a>

### 读取资源集合

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-711c246b26a4ed09464e053f53534e3c7bc5f20f4a10fe865799ae2022b417dc) · [前端对接](tasks.md#implementation-task-8c3693efb1c98871e56c9f7eda431ab29af15808f088d3e10c70a517dd820674) · [HTTP 验收](tasks.md#implementation-task-771593a0436bd31e4b269c93728be0799efc91f3104e980810149683f9310447)
- **成功结果** `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.id` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.started_at` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.expired_at` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.handover_window`

<a id="cap-read-route-ledger-8bb5ab6e-7e27-4c42-8ca-d1c123bdd179acd804a55ad82e5d0c96ddbb7870945df3bc72c42725011d2f1a--interaction-7029ba90fa1260602c4d6364bec67a1ca08d52522f7d44be0b5db384aaf14a45--943defe788c593308bfce1211c96e4761227cfe05a378e3493522fa6cc7e310c"></a>

#### `read.context-website-redesign-bd0a24793ecc#get-1`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `ledgerRequestSourceFile` · `GET /website-redesigns/{contractId}/source-files`
- **场景前置** `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `journey.redesign_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.source-file-complete`

<a id="cap-read-route-ledger-9aa7dfbb-e1cc-4f0c-9d8-3bd3bb7e60d7fc72fcbe069489e8a30be718a34111f35f163b3e3572f1386154"></a>

## [读取资源集合](slices/cap-read-route-ledger-9aa7dfbb-e1cc-4f0c-9d8-3bd3bb7e60d7fc72fcbe069489e8a30be718a34111f35f163b3e3572f1386154.json)

<a id="cap-read-route-ledger-9aa7dfbb-e1cc-4f0c-9d8-3bd3bb7e60d7fc72fcbe069489e8a30be718a34111f35f163b3e3572f1386154--interaction-108ac6cb46215c1cb59d4c9f9b95d46dba5a2281d28bfe4b7836f365efd25c5f"></a>

### 读取资源集合

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-balance#balance-request` · `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-bdfbf2ad91317065578f0e71b7d514ed2aa2d894bd42098bc0d21fcbb379560c) · [前端对接](tasks.md#implementation-task-c142e6eb2814f0227c507838d92fcc9d775f1810b621ed6faed054d8910e4e3a) · [HTTP 验收](tasks.md#implementation-task-f23a280e990e9ef14ae701584404222d7fbc2f97c6f084559b00b4d330f1f63b)
- **成功结果** `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.id` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.started_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.expired_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.deduction_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.balance_due_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.payment_window`

<a id="cap-read-route-ledger-9aa7dfbb-e1cc-4f0c-9d8-3bd3bb7e60d7fc72fcbe069489e8a30be718a34111f35f163b3e3572f1386154--interaction-108ac6cb46215c1cb59d4c9f9b95d46dba5a2281d28bfe4b7836f365efd25c5f--a8cb70d45f040a3e62372e936ee2aebb828b9afce1daf5bcc2d1fee9be1eef86"></a>

#### `read.context-website-redesign-e8687f000606#get-1`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `ledgerRequestBalance` · `GET /website-redesigns/{contractId}/balances`
- **场景前置** `story.redesign-balance#balance-request` · `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `story.redesign-balance_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.balance-complete`

<a id="cap-read-route-ledger-9aa7dfbb-e1cc-4f0c-9d8-3bd3bb7e60d7fc72fcbe069489e8a30be718a34111f35f163b3e3572f1386154--interaction-8cd367b8c9058a6a72ad57d0d232bffbc825960d028892960bedd7fc058ccd53"></a>

### 读取资源集合

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-balance#balance-request` · `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-bdfbf2ad91317065578f0e71b7d514ed2aa2d894bd42098bc0d21fcbb379560c) · [前端对接](tasks.md#implementation-task-c142e6eb2814f0227c507838d92fcc9d775f1810b621ed6faed054d8910e4e3a) · [HTTP 验收](tasks.md#implementation-task-f23a280e990e9ef14ae701584404222d7fbc2f97c6f084559b00b4d330f1f63b)
- **成功结果** `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.id` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.started_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.expired_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.deduction_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.balance_due_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.payment_window`

<a id="cap-read-route-ledger-9aa7dfbb-e1cc-4f0c-9d8-3bd3bb7e60d7fc72fcbe069489e8a30be718a34111f35f163b3e3572f1386154--interaction-8cd367b8c9058a6a72ad57d0d232bffbc825960d028892960bedd7fc058ccd53--561cf511e7371399943cb46e16700832dc46584ea44239ef3da9c5fc4766ffac"></a>

#### `read.context-website-redesign-e8687f000606#get-2`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `ledgerRequestBalance` · `GET /website-redesigns/{contractId}/balances`
- **场景前置** `story.redesign-balance#balance-request` · `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `story.redesign-balance_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.balance-complete`

<a id="cap-read-route-ledger-b5379e74-9f74-438c-8f1-9ebe225097ec879788042c9a733517ed5706caed9580407321cddd2d9ce20834"></a>

## [读取资源集合](slices/cap-read-route-ledger-b5379e74-9f74-438c-8f1-9ebe225097ec879788042c9a733517ed5706caed9580407321cddd2d9ce20834.json)

<a id="cap-read-route-ledger-b5379e74-9f74-438c-8f1-9ebe225097ec879788042c9a733517ed5706caed9580407321cddd2d9ce20834--interaction-85a5a5a661d2514741d8c74cec57f838622f282b37936a2d2a081c908edae076"></a>

### 读取资源集合

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#approval-request` · `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-dee16dd790c0156fd9c6dec9c4ea534fe1bfc0ea7f87895043355a3dde95274f) · [前端对接](tasks.md#implementation-task-786fa28cf24dc9cd1fe26f1d82ac9c8a94c50ba394eb75ee879637731a549403) · [HTTP 验收](tasks.md#implementation-task-689dbb8d0d20925469350097f1f8370bc871c0f445f364f696388b23bcc2cb58)
- **成功结果** `b5379e74-9f74-438c-8f1b-7956281b0b77` · `b5379e74-9f74-438c-8f1b-7956281b0b77.id` · `b5379e74-9f74-438c-8f1b-7956281b0b77.started_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.expired_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.submitted_version` · `b5379e74-9f74-438c-8f1b-7956281b0b77.review_window`

<a id="cap-read-route-ledger-b5379e74-9f74-438c-8f1-9ebe225097ec879788042c9a733517ed5706caed9580407321cddd2d9ce20834--interaction-85a5a5a661d2514741d8c74cec57f838622f282b37936a2d2a081c908edae076--facd52f27c4d40e8ebc78efa1e45ed8c822e92da7fd570ab7496b5032540476a"></a>

#### `read.context-website-redesign-f126108a8079#get-1`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `ledgerRequestFinalApproval` · `GET /website-redesigns/{contractId}/final-approvals`
- **场景前置** `story.redesign-review#approval-request` · `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `story.redesign-review_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.final-approval-complete`

<a id="cap-read-route-ledger-b5379e74-9f74-438c-8f1-9ebe225097ec879788042c9a733517ed5706caed9580407321cddd2d9ce20834--interaction-94eb8b6a6517e858e38412fcd24391d25cceb3c9be86e45b14813eba6c859730"></a>

### 读取资源集合

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#approval-request` · `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-dee16dd790c0156fd9c6dec9c4ea534fe1bfc0ea7f87895043355a3dde95274f) · [前端对接](tasks.md#implementation-task-786fa28cf24dc9cd1fe26f1d82ac9c8a94c50ba394eb75ee879637731a549403) · [HTTP 验收](tasks.md#implementation-task-689dbb8d0d20925469350097f1f8370bc871c0f445f364f696388b23bcc2cb58)
- **成功结果** `b5379e74-9f74-438c-8f1b-7956281b0b77` · `b5379e74-9f74-438c-8f1b-7956281b0b77.id` · `b5379e74-9f74-438c-8f1b-7956281b0b77.started_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.expired_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.submitted_version` · `b5379e74-9f74-438c-8f1b-7956281b0b77.review_window`

<a id="cap-read-route-ledger-b5379e74-9f74-438c-8f1-9ebe225097ec879788042c9a733517ed5706caed9580407321cddd2d9ce20834--interaction-94eb8b6a6517e858e38412fcd24391d25cceb3c9be86e45b14813eba6c859730--6424e7648d54fa98a309f5a9b2b6d634edb12ac55b76a10b2549232e49f8c65f"></a>

#### `read.context-website-redesign-f126108a8079#get-2`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `ledgerRequestFinalApproval` · `GET /website-redesigns/{contractId}/final-approvals`
- **场景前置** `story.redesign-review#approval-request` · `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `story.redesign-review_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.final-approval-complete`

<a id="cap-read-route-ledger-efe436a5-b650-43c5-8e3-282f5d5ec19ffc57e71536da6aefc28689a922fb51ae9c3e47dc9c1b3cb4cd88"></a>

## [读取资源集合](slices/cap-read-route-ledger-efe436a5-b650-43c5-8e3-282f5d5ec19ffc57e71536da6aefc28689a922fb51ae9c3e47dc9c1b3cb4cd88.json)

<a id="cap-read-route-ledger-efe436a5-b650-43c5-8e3-282f5d5ec19ffc57e71536da6aefc28689a922fb51ae9c3e47dc9c1b3cb4cd88--interaction-03b5e5e15385ab1dc93791790e117ea11990f69f117b2d9ed3cd93f46f7b73d4"></a>

### 读取资源集合

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#first-revision` · `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-dc064dc264b3be8d62769404f81ae98cd06fb0e78d8a88e887f3ce0e73034671) · [前端对接](tasks.md#implementation-task-e63a4851fc556c2421dcf29a9d5f26f3c1e1dfc36f025b4076dce28627761da8) · [HTTP 验收](tasks.md#implementation-task-a1c53a301966a94ad8a64df42167652ffd7be741ff5f36b536377f0c6d8b4917)
- **成功结果** `efe436a5-b650-43c5-8e3d-deb64f267a2c` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.id` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.started_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.expired_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_round` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.feedback` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_window`

<a id="cap-read-route-ledger-efe436a5-b650-43c5-8e3-282f5d5ec19ffc57e71536da6aefc28689a922fb51ae9c3e47dc9c1b3cb4cd88--interaction-03b5e5e15385ab1dc93791790e117ea11990f69f117b2d9ed3cd93f46f7b73d4--5cdf988411f3ce31b1590c23f6446ddf05a4d76643d3b89eab27b44f871e8bc4"></a>

#### `read.context-website-redesign-f126108a8079#get-3`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `ledgerRequestMajorRevision` · `GET /website-redesigns/{contractId}/major-revisions`
- **场景前置** `story.redesign-review#first-revision` · `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `story.redesign-review_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`

<a id="cap-read-route-ledger-efe436a5-b650-43c5-8e3-282f5d5ec19ffc57e71536da6aefc28689a922fb51ae9c3e47dc9c1b3cb4cd88--interaction-21694e2a8542a0d52e04c85fe83492aaa4df65c2d05d7dd9302bc532b93d9efa"></a>

### 读取资源集合

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#first-revision` · `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-dc064dc264b3be8d62769404f81ae98cd06fb0e78d8a88e887f3ce0e73034671) · [前端对接](tasks.md#implementation-task-e63a4851fc556c2421dcf29a9d5f26f3c1e1dfc36f025b4076dce28627761da8) · [HTTP 验收](tasks.md#implementation-task-a1c53a301966a94ad8a64df42167652ffd7be741ff5f36b536377f0c6d8b4917)
- **成功结果** `efe436a5-b650-43c5-8e3d-deb64f267a2c` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.id` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.started_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.expired_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_round` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.feedback` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_window`

<a id="cap-read-route-ledger-efe436a5-b650-43c5-8e3-282f5d5ec19ffc57e71536da6aefc28689a922fb51ae9c3e47dc9c1b3cb4cd88--interaction-21694e2a8542a0d52e04c85fe83492aaa4df65c2d05d7dd9302bc532b93d9efa--eb0c036c6cef713da71da366c33b8cbeb9f300164ebdd94ba043ab4d5e58a948"></a>

#### `read.context-website-redesign-f126108a8079#get-4`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `ledgerRequestMajorRevision` · `GET /website-redesigns/{contractId}/major-revisions`
- **场景前置** `story.redesign-review#first-revision` · `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `story.redesign-review_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`

<a id="cap-read-route-list-3fd031c4-b0aa-4b9f-836c--42006f7b71f19f97b66b38421c233b24ffd37ae30b2ee399c27d5785dcc4104c"></a>

## [官网改版需求单列表](slices/cap-read-route-list-3fd031c4-b0aa-4b9f-836c--42006f7b71f19f97b66b38421c233b24ffd37ae30b2ee399c27d5785dcc4104c.json)

<a id="cap-read-route-list-3fd031c4-b0aa-4b9f-836c--42006f7b71f19f97b66b38421c233b24ffd37ae30b2ee399c27d5785dcc4104c--interaction-a6470f56e1336df68b6e4b3355489f935500d25cab01d9c627e11ee59afff42d"></a>

### 官网改版需求单列表

- **角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **业务前置** `story.redesign-quote#brief`
- **关联任务** [服务端](tasks.md#implementation-task-310e0528b96061c8f66cb97cec7f554dabfe6794aa7755ddb173aaf2d9b261d6) · [前端对接](tasks.md#implementation-task-b45c65ae2de9ec4b048e87657f6d6c5e54691b8ec2f5e6f20627141cc6963241) · [HTTP 验收](tasks.md#implementation-task-5943912b5e066d3afbbc0684ff54933c4efcf98550fd4b9a638b6f0d2ff72d51)
- **成功结果** `3fd031c4-b0aa-4b9f-836c-ec56275fafca` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.id` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.started_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.expired_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.scope` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.reply_window`

<a id="cap-read-route-list-3fd031c4-b0aa-4b9f-836c--42006f7b71f19f97b66b38421c233b24ffd37ae30b2ee399c27d5785dcc4104c--interaction-a6470f56e1336df68b6e4b3355489f935500d25cab01d9c627e11ee59afff42d--f4a4d4ac5c97857dc5e22c8e04e5d70d41e3c76252c72aacfd32e6d035fdd670"></a>

#### `read.context-redesign-quote-be83b84a7d0a#get-3`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `listRfpRedesignBrief` · `GET /redesign-briefs`
- **场景前置** `story.redesign-quote#brief`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-3fd031c4-b0aa-4b9f-836c--42006f7b71f19f97b66b38421c233b24ffd37ae30b2ee399c27d5785dcc4104c--interaction-e86b92b45fa8e0cdebafb29b4da2019c7e69af9059db2a28e2cd22e63e94e04d"></a>

### 官网改版需求单列表

- **角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **业务前置** `story.redesign-quote#brief`
- **关联任务** [服务端](tasks.md#implementation-task-310e0528b96061c8f66cb97cec7f554dabfe6794aa7755ddb173aaf2d9b261d6) · [前端对接](tasks.md#implementation-task-b45c65ae2de9ec4b048e87657f6d6c5e54691b8ec2f5e6f20627141cc6963241) · [HTTP 验收](tasks.md#implementation-task-5943912b5e066d3afbbc0684ff54933c4efcf98550fd4b9a638b6f0d2ff72d51)
- **成功结果** `3fd031c4-b0aa-4b9f-836c-ec56275fafca` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.id` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.started_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.expired_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.scope` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.reply_window`

<a id="cap-read-route-list-3fd031c4-b0aa-4b9f-836c--42006f7b71f19f97b66b38421c233b24ffd37ae30b2ee399c27d5785dcc4104c--interaction-e86b92b45fa8e0cdebafb29b4da2019c7e69af9059db2a28e2cd22e63e94e04d--d3d37a9482143369e4cfc9df60b2493b73fc67bc1b985d57ae603619f7265eda"></a>

#### `read.context-redesign-quote-be83b84a7d0a#get-4`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `listRfpRedesignBrief` · `GET /redesign-briefs`
- **场景前置** `story.redesign-quote#brief`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-5331453d-6bc6-57ab-8537--cbd49551fa4f58468105ce63b01772a51df73eb33d0bb46c63611da5ef3daeb6"></a>

## [读取资源集合](slices/cap-read-route-list-5331453d-6bc6-57ab-8537--cbd49551fa4f58468105ce63b01772a51df73eb33d0bb46c63611da5ef3daeb6.json)

<a id="cap-read-route-list-5331453d-6bc6-57ab-8537--cbd49551fa4f58468105ce63b01772a51df73eb33d0bb46c63611da5ef3daeb6--interaction-66cc87cd7d16b8fa8a42f02edb87c0eb3608119ad4a9ec9e96ecd5e4b6f0f859"></a>

### 读取资源集合

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-draft#draft-delivered` · `story.redesign-draft#draft-request`
- **关联任务** [服务端](tasks.md#implementation-task-a83e1f243370f4a6482de73e6d4f1bc6ebde1a0e62cd38ff1434565529a9b419) · [前端对接](tasks.md#implementation-task-9abefb23d8b4ae3bee26ec95e63c4773e770bbd22e906f5da596c11eea2c5259) · [HTTP 验收](tasks.md#implementation-task-f415d01c75e8a4f182c0908cf1d28ebd3d3e16a7be7fb641002502a5e056c3fc)
- **成功结果** `5331453d-6bc6-57ab-8537-f954580e57a5` · `5331453d-6bc6-57ab-8537-f954580e57a5.id` · `5331453d-6bc6-57ab-8537-f954580e57a5.confirmed_at` · `5331453d-6bc6-57ab-8537-f954580e57a5.version`

<a id="cap-read-route-list-5331453d-6bc6-57ab-8537--cbd49551fa4f58468105ce63b01772a51df73eb33d0bb46c63611da5ef3daeb6--interaction-66cc87cd7d16b8fa8a42f02edb87c0eb3608119ad4a9ec9e96ecd5e4b6f0f859--bc1d8e2f3d4b9ade1e4d9be203c8d2445ed7c081b8468e9a3c65b3b979e8e36f"></a>

#### `read.context-website-redesign-298b5e3cb1cf#get-3`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `listConfirmationDesignDraft` · `GET /design-draft-requests/{designDraftRequestId}/design-drafts`
- **场景前置** `story.redesign-draft#draft-delivered` · `story.redesign-draft#draft-request`
- **资源绑定** `designDraftRequestId` 来自 `story.redesign-draft_capture_11_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-5331453d-6bc6-57ab-8537--cbd49551fa4f58468105ce63b01772a51df73eb33d0bb46c63611da5ef3daeb6--interaction-9d122e54578f7772597697e0a0962855a4849e9acd577572b39dbc12600f3ff5"></a>

### 读取资源集合

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-draft#draft-delivered` · `story.redesign-draft#draft-request`
- **关联任务** [服务端](tasks.md#implementation-task-a83e1f243370f4a6482de73e6d4f1bc6ebde1a0e62cd38ff1434565529a9b419) · [前端对接](tasks.md#implementation-task-9abefb23d8b4ae3bee26ec95e63c4773e770bbd22e906f5da596c11eea2c5259) · [HTTP 验收](tasks.md#implementation-task-f415d01c75e8a4f182c0908cf1d28ebd3d3e16a7be7fb641002502a5e056c3fc)
- **成功结果** `5331453d-6bc6-57ab-8537-f954580e57a5` · `5331453d-6bc6-57ab-8537-f954580e57a5.id` · `5331453d-6bc6-57ab-8537-f954580e57a5.confirmed_at` · `5331453d-6bc6-57ab-8537-f954580e57a5.version`

<a id="cap-read-route-list-5331453d-6bc6-57ab-8537--cbd49551fa4f58468105ce63b01772a51df73eb33d0bb46c63611da5ef3daeb6--interaction-9d122e54578f7772597697e0a0962855a4849e9acd577572b39dbc12600f3ff5--9b2e07bd96934c9aa7899de75a322ace02aff198dbd21585df09e86ed3f215cd"></a>

#### `read.context-website-redesign-298b5e3cb1cf#get-4`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `listConfirmationDesignDraft` · `GET /design-draft-requests/{designDraftRequestId}/design-drafts`
- **场景前置** `story.redesign-draft#draft-delivered` · `story.redesign-draft#draft-request`
- **资源绑定** `designDraftRequestId` 来自 `story.redesign-draft_capture_11_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-6a5ca6d2-e693-56a2-a9be--8333b9e882cf6fb48e9c0719c31acf70a8e8db7a2fd5ba779b0419efd1e186e5"></a>

## [读取资源集合](slices/cap-read-route-list-6a5ca6d2-e693-56a2-a9be--8333b9e882cf6fb48e9c0719c31acf70a8e8db7a2fd5ba779b0419efd1e186e5.json)

<a id="cap-read-route-list-6a5ca6d2-e693-56a2-a9be--8333b9e882cf6fb48e9c0719c31acf70a8e8db7a2fd5ba779b0419efd1e186e5--interaction-ca649b0b1b0915f6ddc7d9f26c280a626335f340dd75a95cbd07382d71188149"></a>

### 读取资源集合

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-files#files-request`
- **关联任务** [服务端](tasks.md#implementation-task-55167f86c80f7a47158bc8adc619ad3dfaa5e309d5410bd529027308bae28ea7) · [前端对接](tasks.md#implementation-task-fae2d1aa1d79c5c9b48073aff0f02fe9a1270e312ea67824a7d863f4c8df40e4) · [HTTP 验收](tasks.md#implementation-task-4056e308cd602ed48feaa29bb504944ceaa92e9d9e06f4a3eb91a939fff2d124)
- **成功结果** `6a5ca6d2-e693-56a2-a9be-3be872055036` · `6a5ca6d2-e693-56a2-a9be-3be872055036.id` · `6a5ca6d2-e693-56a2-a9be-3be872055036.confirmed_at` · `6a5ca6d2-e693-56a2-a9be-3be872055036.file_manifest`

<a id="cap-read-route-list-6a5ca6d2-e693-56a2-a9be--8333b9e882cf6fb48e9c0719c31acf70a8e8db7a2fd5ba779b0419efd1e186e5--interaction-ca649b0b1b0915f6ddc7d9f26c280a626335f340dd75a95cbd07382d71188149--4da3d56bba1dac9471116b66eb18a13fd293deadb30f0212930af4284f21d6a3"></a>

#### `read.context-website-redesign-bd0a24793ecc#get-4`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `listConfirmationSourceFile` · `GET /source-file-requests/{sourceFileRequestId}/source-files`
- **场景前置** `story.redesign-files#files-request`
- **资源绑定** `sourceFileRequestId` 来自 `journey.redesign_capture_33_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-6a5ca6d2-e693-56a2-a9be--8333b9e882cf6fb48e9c0719c31acf70a8e8db7a2fd5ba779b0419efd1e186e5--interaction-ec9378bb71e60bbaa0646d9995fdf188735bf0e73b4438f01b968ca2f5d09194"></a>

### 读取资源集合

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-files#files-request`
- **关联任务** [服务端](tasks.md#implementation-task-55167f86c80f7a47158bc8adc619ad3dfaa5e309d5410bd529027308bae28ea7) · [前端对接](tasks.md#implementation-task-fae2d1aa1d79c5c9b48073aff0f02fe9a1270e312ea67824a7d863f4c8df40e4) · [HTTP 验收](tasks.md#implementation-task-4056e308cd602ed48feaa29bb504944ceaa92e9d9e06f4a3eb91a939fff2d124)
- **成功结果** `6a5ca6d2-e693-56a2-a9be-3be872055036` · `6a5ca6d2-e693-56a2-a9be-3be872055036.id` · `6a5ca6d2-e693-56a2-a9be-3be872055036.confirmed_at` · `6a5ca6d2-e693-56a2-a9be-3be872055036.file_manifest`

<a id="cap-read-route-list-6a5ca6d2-e693-56a2-a9be--8333b9e882cf6fb48e9c0719c31acf70a8e8db7a2fd5ba779b0419efd1e186e5--interaction-ec9378bb71e60bbaa0646d9995fdf188735bf0e73b4438f01b968ca2f5d09194--9ca19ecdb504a092a352bd26dae6a8b863bf110478afc567e3f2297b3cb71e5f"></a>

#### `read.context-website-redesign-bd0a24793ecc#get-3`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `listConfirmationSourceFile` · `GET /source-file-requests/{sourceFileRequestId}/source-files`
- **场景前置** `story.redesign-files#files-request`
- **资源绑定** `sourceFileRequestId` 来自 `journey.redesign_capture_33_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-841a22bc-b3ee-5da9-b32c--d6ae4fe3c88ed514b5ebd30df87081a1ddd0fedd4ad29e61ac5f4d1517df29ab"></a>

## [读取资源集合](slices/cap-read-route-list-841a22bc-b3ee-5da9-b32c--d6ae4fe3c88ed514b5ebd30df87081a1ddd0fedd4ad29e61ac5f4d1517df29ab.json)

<a id="cap-read-route-list-841a22bc-b3ee-5da9-b32c--d6ae4fe3c88ed514b5ebd30df87081a1ddd0fedd4ad29e61ac5f4d1517df29ab--interaction-31bfd2c1ca523d8da82ed62516c63cfad37bbd123c8a8911257a2ec2b16921ef"></a>

### 读取资源集合

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-balance#balance-received` · `story.redesign-balance#balance-request`
- **关联任务** [服务端](tasks.md#implementation-task-9cc48a78183bcf587ed1b57952344232ffa66d803a4ffb725c99aad34f66bc03) · [前端对接](tasks.md#implementation-task-7616230658f44893da5fb01afadf89675ca150b4a75b50ec7d973e7fbbeccef5) · [HTTP 验收](tasks.md#implementation-task-72e9065a6736375679a736c437357dde37fa062264a4f06bf2a04e31af48f581)
- **成功结果** `841a22bc-b3ee-5da9-b32c-095652d5f3f3` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.id` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.confirmed_at` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.received_fen`

<a id="cap-read-route-list-841a22bc-b3ee-5da9-b32c--d6ae4fe3c88ed514b5ebd30df87081a1ddd0fedd4ad29e61ac5f4d1517df29ab--interaction-31bfd2c1ca523d8da82ed62516c63cfad37bbd123c8a8911257a2ec2b16921ef--5e291be7d0a444317f723755c05d3e7d8f5fafe1c67fcfb6fcffe83a0a44577e"></a>

#### `read.context-website-redesign-e8687f000606#get-4`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `listConfirmationBalance` · `GET /balance-requests/{balanceRequestId}/balances`
- **场景前置** `story.redesign-balance#balance-received` · `story.redesign-balance#balance-request`
- **资源绑定** `balanceRequestId` 来自 `story.redesign-balance_capture_29_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-841a22bc-b3ee-5da9-b32c--d6ae4fe3c88ed514b5ebd30df87081a1ddd0fedd4ad29e61ac5f4d1517df29ab--interaction-92aeb22d27bef00650285913024416ef198716f9167e309b1eba5df80b258c6d"></a>

### 读取资源集合

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-balance#balance-received` · `story.redesign-balance#balance-request`
- **关联任务** [服务端](tasks.md#implementation-task-9cc48a78183bcf587ed1b57952344232ffa66d803a4ffb725c99aad34f66bc03) · [前端对接](tasks.md#implementation-task-7616230658f44893da5fb01afadf89675ca150b4a75b50ec7d973e7fbbeccef5) · [HTTP 验收](tasks.md#implementation-task-72e9065a6736375679a736c437357dde37fa062264a4f06bf2a04e31af48f581)
- **成功结果** `841a22bc-b3ee-5da9-b32c-095652d5f3f3` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.id` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.confirmed_at` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.received_fen`

<a id="cap-read-route-list-841a22bc-b3ee-5da9-b32c--d6ae4fe3c88ed514b5ebd30df87081a1ddd0fedd4ad29e61ac5f4d1517df29ab--interaction-92aeb22d27bef00650285913024416ef198716f9167e309b1eba5df80b258c6d--4e4b18881d3c313c8d5410d644194f657606ab057743e12e81e730f9a71e596a"></a>

#### `read.context-website-redesign-e8687f000606#get-3`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `listConfirmationBalance` · `GET /balance-requests/{balanceRequestId}/balances`
- **场景前置** `story.redesign-balance#balance-received` · `story.redesign-balance#balance-request`
- **资源绑定** `balanceRequestId` 来自 `story.redesign-balance_capture_29_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-932ffdf1-f46d-5a8a-9664--201513ffd66c64e70e8e810d1341ebc1b39dbed8bfd698f5860583c3dc186c3b"></a>

## [读取资源集合](slices/cap-read-route-list-932ffdf1-f46d-5a8a-9664--201513ffd66c64e70e8e810d1341ebc1b39dbed8bfd698f5860583c3dc186c3b.json)

<a id="cap-read-route-list-932ffdf1-f46d-5a8a-9664--201513ffd66c64e70e8e810d1341ebc1b39dbed8bfd698f5860583c3dc186c3b--interaction-42684f41db76286c41568ef02e6373586d7e38c7b8946e6fa503bed516750675"></a>

### 读取资源集合

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-deposit#deposit-received` · `story.redesign-deposit#deposit-request`
- **关联任务** [服务端](tasks.md#implementation-task-0dfb3e7ecba819568c29373f7e02c5c9572f76fe35aa7cca2d7b4105eea60564) · [前端对接](tasks.md#implementation-task-6b759e015c1ada5390bf964d5edba5dde1b84c743840cd4c95c12daa6bc22c70) · [HTTP 验收](tasks.md#implementation-task-a4c987cd8ebae19095532be0448a638ad8cd5f094244c3173260cfd880f5d4bf)
- **成功结果** `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.id` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.confirmed_at` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.received_fen`

<a id="cap-read-route-list-932ffdf1-f46d-5a8a-9664--201513ffd66c64e70e8e810d1341ebc1b39dbed8bfd698f5860583c3dc186c3b--interaction-42684f41db76286c41568ef02e6373586d7e38c7b8946e6fa503bed516750675--8eda6069ece1d0aef6964ac60f4c46b375bd8ac4127a9ce65e0da794f805817b"></a>

#### `read.context-website-redesign-c3ebd96ba7f1#get-3`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `listConfirmationDeposit` · `GET /deposit-requests/{depositRequestId}/deposits`
- **场景前置** `story.redesign-deposit#deposit-received` · `story.redesign-deposit#deposit-request`
- **资源绑定** `depositRequestId` 来自 `story.redesign-deposit_capture_7_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-932ffdf1-f46d-5a8a-9664--201513ffd66c64e70e8e810d1341ebc1b39dbed8bfd698f5860583c3dc186c3b--interaction-7b6994c5c8d8d0ee7745e71dcee1e27e4c924a78ce7c4e5fb80b0bffb16c57fb"></a>

### 读取资源集合

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-deposit#deposit-received` · `story.redesign-deposit#deposit-request`
- **关联任务** [服务端](tasks.md#implementation-task-0dfb3e7ecba819568c29373f7e02c5c9572f76fe35aa7cca2d7b4105eea60564) · [前端对接](tasks.md#implementation-task-6b759e015c1ada5390bf964d5edba5dde1b84c743840cd4c95c12daa6bc22c70) · [HTTP 验收](tasks.md#implementation-task-a4c987cd8ebae19095532be0448a638ad8cd5f094244c3173260cfd880f5d4bf)
- **成功结果** `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.id` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.confirmed_at` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.received_fen`

<a id="cap-read-route-list-932ffdf1-f46d-5a8a-9664--201513ffd66c64e70e8e810d1341ebc1b39dbed8bfd698f5860583c3dc186c3b--interaction-7b6994c5c8d8d0ee7745e71dcee1e27e4c924a78ce7c4e5fb80b0bffb16c57fb--3fc1821d3a8decbde174debd6ee85ed0e01177e2e73561d67397eb5dd36aaa32"></a>

#### `read.context-website-redesign-c3ebd96ba7f1#get-4`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `listConfirmationDeposit` · `GET /deposit-requests/{depositRequestId}/deposits`
- **场景前置** `story.redesign-deposit#deposit-received` · `story.redesign-deposit#deposit-request`
- **资源绑定** `depositRequestId` 来自 `story.redesign-deposit_capture_7_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-a1444efa-c567-5cf8-928a--8c1ac31f350ad3e1167a1a6eabcf3580f20b08d7162b2c6e8d99619ab8e33e83"></a>

## [读取资源集合](slices/cap-read-route-list-a1444efa-c567-5cf8-928a--8c1ac31f350ad3e1167a1a6eabcf3580f20b08d7162b2c6e8d99619ab8e33e83.json)

<a id="cap-read-route-list-a1444efa-c567-5cf8-928a--8c1ac31f350ad3e1167a1a6eabcf3580f20b08d7162b2c6e8d99619ab8e33e83--interaction-da88d277d3311cf8ecd6200181c35659b18b77474b42cfcd6b728d3b38824176"></a>

### 读取资源集合

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#approved` · `story.redesign-review#approval-request`
- **关联任务** [服务端](tasks.md#implementation-task-c8373b6a89b265cf7b8059a1981d3fdbf93d1a46df64501ae16a76823afdda37) · [前端对接](tasks.md#implementation-task-28528a6f6506cb25146401ca99cd6ffb9f1b5f44f87af8e4bf6ab3fc475317c8) · [HTTP 验收](tasks.md#implementation-task-7eddcf73316e875aa24aeef10fef4f49f978dce91b4d09640cd4a0faf03c66d6)
- **成功结果** `a1444efa-c567-5cf8-928a-0c8629491685` · `a1444efa-c567-5cf8-928a-0c8629491685.id` · `a1444efa-c567-5cf8-928a-0c8629491685.confirmed_at` · `a1444efa-c567-5cf8-928a-0c8629491685.approved_version`

<a id="cap-read-route-list-a1444efa-c567-5cf8-928a--8c1ac31f350ad3e1167a1a6eabcf3580f20b08d7162b2c6e8d99619ab8e33e83--interaction-da88d277d3311cf8ecd6200181c35659b18b77474b42cfcd6b728d3b38824176--cbfb3cde2c9372dddfea3a64bb00df5a4f12500fb6bb5876d778b4b8b80d6bdd"></a>

#### `read.context-website-redesign-f126108a8079#get-6`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `listConfirmationFinalApproval` · `GET /final-approval-requests/{finalApprovalRequestId}/final-approvals`
- **场景前置** `story.redesign-review#approved` · `story.redesign-review#approval-request`
- **资源绑定** `finalApprovalRequestId` 来自 `story.redesign-review_capture_24_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-a1444efa-c567-5cf8-928a--8c1ac31f350ad3e1167a1a6eabcf3580f20b08d7162b2c6e8d99619ab8e33e83--interaction-e3dc4b38c087b826795d153dd03f1d82095a2714c6fffea14bf88b589000123e"></a>

### 读取资源集合

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#approved` · `story.redesign-review#approval-request`
- **关联任务** [服务端](tasks.md#implementation-task-c8373b6a89b265cf7b8059a1981d3fdbf93d1a46df64501ae16a76823afdda37) · [前端对接](tasks.md#implementation-task-28528a6f6506cb25146401ca99cd6ffb9f1b5f44f87af8e4bf6ab3fc475317c8) · [HTTP 验收](tasks.md#implementation-task-7eddcf73316e875aa24aeef10fef4f49f978dce91b4d09640cd4a0faf03c66d6)
- **成功结果** `a1444efa-c567-5cf8-928a-0c8629491685` · `a1444efa-c567-5cf8-928a-0c8629491685.id` · `a1444efa-c567-5cf8-928a-0c8629491685.confirmed_at` · `a1444efa-c567-5cf8-928a-0c8629491685.approved_version`

<a id="cap-read-route-list-a1444efa-c567-5cf8-928a--8c1ac31f350ad3e1167a1a6eabcf3580f20b08d7162b2c6e8d99619ab8e33e83--interaction-e3dc4b38c087b826795d153dd03f1d82095a2714c6fffea14bf88b589000123e--0abdabbf81bba2e307261a26744ebed65b140f03b0978548ef69b1929ca4ddb7"></a>

#### `read.context-website-redesign-f126108a8079#get-5`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `listConfirmationFinalApproval` · `GET /final-approval-requests/{finalApprovalRequestId}/final-approvals`
- **场景前置** `story.redesign-review#approved` · `story.redesign-review#approval-request`
- **资源绑定** `finalApprovalRequestId` 来自 `story.redesign-review_capture_24_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-c5f536e7-7004-4800-a2c5--54b6324743b7f92d7907f52162f046fe8d087d6eef2c97643e8ace35e17f8931"></a>

## [读取资源集合](slices/cap-read-route-list-c5f536e7-7004-4800-a2c5--54b6324743b7f92d7907f52162f046fe8d087d6eef2c97643e8ace35e17f8931.json)

<a id="cap-read-route-list-c5f536e7-7004-4800-a2c5--54b6324743b7f92d7907f52162f046fe8d087d6eef2c97643e8ace35e17f8931--interaction-190c87cff595d017c9081b3f1dd566d22838e577efbdfa589f16174a12477960"></a>

### 读取资源集合

- **角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **业务前置** `story.redesign-quote#quote` · `story.redesign-quote#brief`
- **关联任务** [服务端](tasks.md#implementation-task-e1a3bd2274630be093f4a1665e491ef3dd42d5f8b6de8d875a44696ffae9fac6) · [前端对接](tasks.md#implementation-task-0ac82a44d6aa9ccc1e5c7b5ae3016cc4243970998515c22517ed0f2c0bc3c29d) · [HTTP 验收](tasks.md#implementation-task-19f72d00ebfa2a5a0289cd0e9158ab8bacad489dbc84440ceb09926f73e311a8)
- **成功结果** `c5f536e7-7004-4800-a2c5-2f4702d2c921` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.id` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.started_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.expired_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.quoted_fen` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.planned_delivery_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.valid_for`

<a id="cap-read-route-list-c5f536e7-7004-4800-a2c5--54b6324743b7f92d7907f52162f046fe8d087d6eef2c97643e8ace35e17f8931--interaction-190c87cff595d017c9081b3f1dd566d22838e577efbdfa589f16174a12477960--a42d02f26a3ad3081c3250d1a31046ced3dea51e17ddc00941dd8a86e35d42cc"></a>

#### `read.context-redesign-quote-be83b84a7d0a#get-1`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `listProposalRedesignQuote` · `GET /redesign-briefs/{briefId}/redesign-quotes`
- **场景前置** `story.redesign-quote#quote` · `story.redesign-quote#brief`
- **资源绑定** `briefId` 来自 `story.redesign-quote_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-c5f536e7-7004-4800-a2c5--54b6324743b7f92d7907f52162f046fe8d087d6eef2c97643e8ace35e17f8931--interaction-2a0cf32aa1480785906f190c5b4b6ac0ecced36d5ecde2460ba3fbf084356480"></a>

### 读取资源集合

- **角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **业务前置** `story.redesign-quote#quote` · `story.redesign-quote#brief`
- **关联任务** [服务端](tasks.md#implementation-task-e1a3bd2274630be093f4a1665e491ef3dd42d5f8b6de8d875a44696ffae9fac6) · [前端对接](tasks.md#implementation-task-0ac82a44d6aa9ccc1e5c7b5ae3016cc4243970998515c22517ed0f2c0bc3c29d) · [HTTP 验收](tasks.md#implementation-task-19f72d00ebfa2a5a0289cd0e9158ab8bacad489dbc84440ceb09926f73e311a8)
- **成功结果** `c5f536e7-7004-4800-a2c5-2f4702d2c921` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.id` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.started_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.expired_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.quoted_fen` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.planned_delivery_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.valid_for`

<a id="cap-read-route-list-c5f536e7-7004-4800-a2c5--54b6324743b7f92d7907f52162f046fe8d087d6eef2c97643e8ace35e17f8931--interaction-2a0cf32aa1480785906f190c5b4b6ac0ecced36d5ecde2460ba3fbf084356480--46e4397cf7c6653212b79c0f54a79daab5847b0429cf9ee22dcf93cb44b6dc85"></a>

#### `read.context-redesign-quote-be83b84a7d0a#get-2`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `listProposalRedesignQuote` · `GET /redesign-briefs/{briefId}/redesign-quotes`
- **场景前置** `story.redesign-quote#quote` · `story.redesign-quote#brief`
- **资源绑定** `briefId` 来自 `story.redesign-quote_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-d20e54fb-d9e5-587b-ac1d--d37186b2d6448869b5119ccf212691dd96053c380a24d4859b967abaaebc5ddd"></a>

## [读取资源集合](slices/cap-read-route-list-d20e54fb-d9e5-587b-ac1d--d37186b2d6448869b5119ccf212691dd96053c380a24d4859b967abaaebc5ddd.json)

<a id="cap-read-route-list-d20e54fb-d9e5-587b-ac1d--d37186b2d6448869b5119ccf212691dd96053c380a24d4859b967abaaebc5ddd--interaction-61279ee83a764374967a568593a4d6687a7fc35b255f4742cd823dd0fef3ba61"></a>

### 读取资源集合

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision`
- **关联任务** [服务端](tasks.md#implementation-task-428fed63dbd059c46868c70f066220b22f2bdf50672aae571a8e5475cd54ff27) · [前端对接](tasks.md#implementation-task-0ded9d6ee7e50b8d5d1eaf49e7f04fa18c812669272d020155ad2351183efbc6) · [HTTP 验收](tasks.md#implementation-task-a0d9e0e693a2bf98e7d747dd36874ee18869aa387d1370e1975c3fcfa0ad0a50)
- **成功结果** `d20e54fb-d9e5-587b-ac1d-41e95bf97922` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.id` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.confirmed_at` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.version`

<a id="cap-read-route-list-d20e54fb-d9e5-587b-ac1d--d37186b2d6448869b5119ccf212691dd96053c380a24d4859b967abaaebc5ddd--interaction-61279ee83a764374967a568593a4d6687a7fc35b255f4742cd823dd0fef3ba61--159ddd940172c7a30ead406fd42dee06c341d45fde7dc685fd649d0031f3ce4d"></a>

#### `read.context-website-redesign-f126108a8079#get-8`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `listConfirmationMajorRevision` · `GET /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **场景前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision`
- **资源绑定** `majorRevisionRequestId` 来自 `story.redesign-review_capture_21_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-d20e54fb-d9e5-587b-ac1d--d37186b2d6448869b5119ccf212691dd96053c380a24d4859b967abaaebc5ddd--interaction-cbe411d66e94ae0281bea83646cf9bf9dc9eef05307c3be3addcbc798c4476e6"></a>

### 读取资源集合

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision`
- **关联任务** [服务端](tasks.md#implementation-task-428fed63dbd059c46868c70f066220b22f2bdf50672aae571a8e5475cd54ff27) · [前端对接](tasks.md#implementation-task-0ded9d6ee7e50b8d5d1eaf49e7f04fa18c812669272d020155ad2351183efbc6) · [HTTP 验收](tasks.md#implementation-task-a0d9e0e693a2bf98e7d747dd36874ee18869aa387d1370e1975c3fcfa0ad0a50)
- **成功结果** `d20e54fb-d9e5-587b-ac1d-41e95bf97922` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.id` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.confirmed_at` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.version`

<a id="cap-read-route-list-d20e54fb-d9e5-587b-ac1d--d37186b2d6448869b5119ccf212691dd96053c380a24d4859b967abaaebc5ddd--interaction-cbe411d66e94ae0281bea83646cf9bf9dc9eef05307c3be3addcbc798c4476e6--00c7cd7fa02444c2aa10a7523d1721a52c06a667b52076b93544f25557946e99"></a>

#### `read.context-website-redesign-f126108a8079#get-7`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `listConfirmationMajorRevision` · `GET /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **场景前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision`
- **资源绑定** `majorRevisionRequestId` 来自 `story.redesign-review_capture_21_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-from-c5f536e7-7004-4800--d14c73d8b628a6227bbeb5ac3d992f606cbac064a48e94d5967402b71dc92b4e"></a>

## [读取资源集合](slices/cap-read-route-list-from-c5f536e7-7004-4800--d14c73d8b628a6227bbeb5ac3d992f606cbac064a48e94d5967402b71dc92b4e.json)

<a id="cap-read-route-list-from-c5f536e7-7004-4800--d14c73d8b628a6227bbeb5ac3d992f606cbac064a48e94d5967402b71dc92b4e--interaction-5dd4ef9d20aa0b0126e7ac7ae19a2de6d5a9b501b43b5d552a4b90b20757e213"></a>

### 读取资源集合

- **角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **业务前置** `story.redesign-deposit#sign` · `story.redesign-quote#quote`
- **关联任务** [服务端](tasks.md#implementation-task-0b30393af3a2407dc837bba75468b1422a695021c90d06388e45b2912945f86e) · [前端对接](tasks.md#implementation-task-4b0588e30bc3acd5c23efd6af4cb457a6b7f55f3ebe9def8f982f4074fc4e469) · [HTTP 验收](tasks.md#implementation-task-776228acc9937a47c71bf62b4334dc627cd95ed1e90e28145a28fa0fe6f97290)
- **成功结果** `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.id` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.signed_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.price_fen` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.draft_due_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.scope`

<a id="cap-read-route-list-from-c5f536e7-7004-4800--d14c73d8b628a6227bbeb5ac3d992f606cbac064a48e94d5967402b71dc92b4e--interaction-5dd4ef9d20aa0b0126e7ac7ae19a2de6d5a9b501b43b5d552a4b90b20757e213--96a73c3f2aff41f387f73b1077bd5804648c0a90061400c59f4efaa875468b8d"></a>

#### `read.context-redesign-quote-c3ebd96ba7f1#get-1`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `list-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `GET /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-quote#quote`
- **资源绑定** `redesignQuoteId` 来自 `story.redesign-deposit_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-from-c5f536e7-7004-4800--d14c73d8b628a6227bbeb5ac3d992f606cbac064a48e94d5967402b71dc92b4e--interaction-b52ff4c427456b56b786b6ce32fcfce401f5c5f19d3a13ef61bb61d16c1d707f"></a>

### 读取资源集合

- **角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **业务前置** `story.redesign-deposit#sign` · `story.redesign-quote#quote`
- **关联任务** [服务端](tasks.md#implementation-task-0b30393af3a2407dc837bba75468b1422a695021c90d06388e45b2912945f86e) · [前端对接](tasks.md#implementation-task-4b0588e30bc3acd5c23efd6af4cb457a6b7f55f3ebe9def8f982f4074fc4e469) · [HTTP 验收](tasks.md#implementation-task-776228acc9937a47c71bf62b4334dc627cd95ed1e90e28145a28fa0fe6f97290)
- **成功结果** `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.id` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.signed_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.price_fen` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.draft_due_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.scope`

<a id="cap-read-route-list-from-c5f536e7-7004-4800--d14c73d8b628a6227bbeb5ac3d992f606cbac064a48e94d5967402b71dc92b4e--interaction-b52ff4c427456b56b786b6ce32fcfce401f5c5f19d3a13ef61bb61d16c1d707f--2b77e9ac086a112523097058c5ec24f304770eb136e4e24d22682a4346c4fee2"></a>

#### `read.context-redesign-quote-c3ebd96ba7f1#get-2`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `list-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `GET /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-quote#quote`
- **资源绑定** `redesignQuoteId` 来自 `story.redesign-deposit_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-015ffaec-53a5-4150-9122--3806b6191c96652c905282041a89b8c8c3e43666a76c7bbf615017c056e3a42b"></a>

## [读取资源详情](slices/cap-read-route-read-015ffaec-53a5-4150-9122--3806b6191c96652c905282041a89b8c8c3e43666a76c7bbf615017c056e3a42b.json)

<a id="cap-read-route-read-015ffaec-53a5-4150-9122--3806b6191c96652c905282041a89b8c8c3e43666a76c7bbf615017c056e3a42b--interaction-baff0b299429dc386f7a5489b010b3e9100cbe9814ca88118b1693fd2b800442"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-deposit#deposit-request`
- **关联任务** [服务端](tasks.md#implementation-task-01aaab2cfb86bdf9c60312d43a548c34a5df769ba0eba90705302cd9acc49281) · [前端对接](tasks.md#implementation-task-729609ef3aaef6591df2c1d4e573682da6d82b8049827724c4b0c9f9f54ea3a7) · [HTTP 验收](tasks.md#implementation-task-21a1792d363ad3613dff36b6d89a52bdcccbef9cf4e5716a2e0fc08bd1ff2001)
- **成功结果** `015ffaec-53a5-4150-9122-ed4f2a1853ca` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.id` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.started_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.expired_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.deposit_due_fen` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.payment_window`

<a id="cap-read-route-read-015ffaec-53a5-4150-9122--3806b6191c96652c905282041a89b8c8c3e43666a76c7bbf615017c056e3a42b--interaction-baff0b299429dc386f7a5489b010b3e9100cbe9814ca88118b1693fd2b800442--ee20cab852fc9d803ed6d8f5b043f7e9782d68c1d84334cc95bd653f8084e4b0"></a>

#### `read.context-website-redesign-c3ebd96ba7f1#get-10`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}`
- **场景前置** `story.redesign-deposit#deposit-request`
- **资源绑定** `depositRequestId` 来自 `story.redesign-deposit_capture_7_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`

<a id="cap-read-route-read-015ffaec-53a5-4150-9122--3806b6191c96652c905282041a89b8c8c3e43666a76c7bbf615017c056e3a42b--interaction-f2a6b97490df2d994163a10713cb427adf7792d0e7ade4773866469d4f48ffc7"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-deposit#deposit-request`
- **关联任务** [服务端](tasks.md#implementation-task-01aaab2cfb86bdf9c60312d43a548c34a5df769ba0eba90705302cd9acc49281) · [前端对接](tasks.md#implementation-task-729609ef3aaef6591df2c1d4e573682da6d82b8049827724c4b0c9f9f54ea3a7) · [HTTP 验收](tasks.md#implementation-task-21a1792d363ad3613dff36b6d89a52bdcccbef9cf4e5716a2e0fc08bd1ff2001)
- **成功结果** `015ffaec-53a5-4150-9122-ed4f2a1853ca` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.id` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.started_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.expired_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.deposit_due_fen` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.payment_window`

<a id="cap-read-route-read-015ffaec-53a5-4150-9122--3806b6191c96652c905282041a89b8c8c3e43666a76c7bbf615017c056e3a42b--interaction-f2a6b97490df2d994163a10713cb427adf7792d0e7ade4773866469d4f48ffc7--44cb9a973972028e53415eafded7b04dd36bfb312f98df4ec56d47dd5df4ad15"></a>

#### `read.context-website-redesign-c3ebd96ba7f1#get-9`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}`
- **场景前置** `story.redesign-deposit#deposit-request`
- **资源绑定** `depositRequestId` 来自 `story.redesign-deposit_capture_7_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`

<a id="cap-read-route-read-2e16441a-2643-43d6-b146--d02b3ef627f22af1684474e618be01bab1c20db18beadde53129f33ddec19890"></a>

## [读取资源详情](slices/cap-read-route-read-2e16441a-2643-43d6-b146--d02b3ef627f22af1684474e618be01bab1c20db18beadde53129f33ddec19890.json)

<a id="cap-read-route-read-2e16441a-2643-43d6-b146--d02b3ef627f22af1684474e618be01bab1c20db18beadde53129f33ddec19890--interaction-2afda2df93b3e889504e153408eddf3708a54f3a37fb9ac78ac5647d7a716dbd"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-draft#draft-request`
- **关联任务** [服务端](tasks.md#implementation-task-81bf3a3a13d16bf6a3bf93608b39c6110c85217e88a466509da829023118467a) · [前端对接](tasks.md#implementation-task-29fb8467eb7412deb26fcebac9240c1a545e43b747e6cb7fbf0e873d973229e1) · [HTTP 验收](tasks.md#implementation-task-cb1d8dd5ab960c38dd334391ebc8587115d8df890e65e48c08c3866d6b7e52ed)
- **成功结果** `2e16441a-2643-43d6-b146-ddd658c2030c` · `2e16441a-2643-43d6-b146-ddd658c2030c.id` · `2e16441a-2643-43d6-b146-ddd658c2030c.started_at` · `2e16441a-2643-43d6-b146-ddd658c2030c.expired_at`

<a id="cap-read-route-read-2e16441a-2643-43d6-b146--d02b3ef627f22af1684474e618be01bab1c20db18beadde53129f33ddec19890--interaction-2afda2df93b3e889504e153408eddf3708a54f3a37fb9ac78ac5647d7a716dbd--f62f7aacd57b19b55039e92b69e0145e3609fa5c896e85370bc8b276d84e4ca4"></a>

#### `read.context-website-redesign-298b5e3cb1cf#get-7`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readRequestDesignDraft` · `GET /design-draft-requests/{designDraftRequestId}`
- **场景前置** `story.redesign-draft#draft-request`
- **资源绑定** `designDraftRequestId` 来自 `story.redesign-draft_capture_11_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`

<a id="cap-read-route-read-2e16441a-2643-43d6-b146--d02b3ef627f22af1684474e618be01bab1c20db18beadde53129f33ddec19890--interaction-f58c9d8f7777e0874695a76bf91084b179cd95c6b7489098a38344259517810a"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-draft#draft-request`
- **关联任务** [服务端](tasks.md#implementation-task-81bf3a3a13d16bf6a3bf93608b39c6110c85217e88a466509da829023118467a) · [前端对接](tasks.md#implementation-task-29fb8467eb7412deb26fcebac9240c1a545e43b747e6cb7fbf0e873d973229e1) · [HTTP 验收](tasks.md#implementation-task-cb1d8dd5ab960c38dd334391ebc8587115d8df890e65e48c08c3866d6b7e52ed)
- **成功结果** `2e16441a-2643-43d6-b146-ddd658c2030c` · `2e16441a-2643-43d6-b146-ddd658c2030c.id` · `2e16441a-2643-43d6-b146-ddd658c2030c.started_at` · `2e16441a-2643-43d6-b146-ddd658c2030c.expired_at`

<a id="cap-read-route-read-2e16441a-2643-43d6-b146--d02b3ef627f22af1684474e618be01bab1c20db18beadde53129f33ddec19890--interaction-f58c9d8f7777e0874695a76bf91084b179cd95c6b7489098a38344259517810a--acece32ec4578f0e3ca60890229dea0ba26956fed17f9827410e95f2480e605a"></a>

#### `read.context-website-redesign-298b5e3cb1cf#get-8`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readRequestDesignDraft` · `GET /design-draft-requests/{designDraftRequestId}`
- **场景前置** `story.redesign-draft#draft-request`
- **资源绑定** `designDraftRequestId` 来自 `story.redesign-draft_capture_11_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`

<a id="cap-read-route-read-3fd031c4-b0aa-4b9f-836c--09a37b30210948f3a836488a74dc7731ded2b4ca9f4969d70c52a0536755a464"></a>

## [读取资源详情](slices/cap-read-route-read-3fd031c4-b0aa-4b9f-836c--09a37b30210948f3a836488a74dc7731ded2b4ca9f4969d70c52a0536755a464.json)

<a id="cap-read-route-read-3fd031c4-b0aa-4b9f-836c--09a37b30210948f3a836488a74dc7731ded2b4ca9f4969d70c52a0536755a464--interaction-68ab60668e946833ce13ac27d6d469ad8ef066490b30c91774c8204fc0d5fe1a"></a>

### 读取资源详情

- **角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **业务前置** `story.redesign-quote#brief`
- **关联任务** [服务端](tasks.md#implementation-task-d8477f692b7ef5c2f4715b22d5e4e159e1bf415c05a053c43cdd9ae224332d88) · [前端对接](tasks.md#implementation-task-d7aa99b4d2e587642ab8d8470c16f7d360252f695d518b51f9a12456df0a657b) · [HTTP 验收](tasks.md#implementation-task-6ebf2da4472cd8a5767e9e96c3aae52473ae2abf4a3360f241ebcfceec600ce3)
- **成功结果** `3fd031c4-b0aa-4b9f-836c-ec56275fafca` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.id` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.started_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.expired_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.scope` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.reply_window`

<a id="cap-read-route-read-3fd031c4-b0aa-4b9f-836c--09a37b30210948f3a836488a74dc7731ded2b4ca9f4969d70c52a0536755a464--interaction-68ab60668e946833ce13ac27d6d469ad8ef066490b30c91774c8204fc0d5fe1a--586738d1a3dae58d20eac539ff99c7041d4d969db93b52b3b7389e0d6b8dba7e"></a>

#### `read.context-redesign-quote-be83b84a7d0a#get-7`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `readRfpRedesignBrief` · `GET /redesign-briefs/{briefId}`
- **场景前置** `story.redesign-quote#brief`
- **资源绑定** `briefId` 来自 `story.redesign-quote_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-3fd031c4-b0aa-4b9f-836c--09a37b30210948f3a836488a74dc7731ded2b4ca9f4969d70c52a0536755a464--interaction-d458f3f0935074b1abff597244ecc56f62e6728a657a21ea84e371bb2e41c9e4"></a>

### 读取资源详情

- **角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **业务前置** `story.redesign-quote#brief`
- **关联任务** [服务端](tasks.md#implementation-task-d8477f692b7ef5c2f4715b22d5e4e159e1bf415c05a053c43cdd9ae224332d88) · [前端对接](tasks.md#implementation-task-d7aa99b4d2e587642ab8d8470c16f7d360252f695d518b51f9a12456df0a657b) · [HTTP 验收](tasks.md#implementation-task-6ebf2da4472cd8a5767e9e96c3aae52473ae2abf4a3360f241ebcfceec600ce3)
- **成功结果** `3fd031c4-b0aa-4b9f-836c-ec56275fafca` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.id` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.started_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.expired_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.scope` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.reply_window`

<a id="cap-read-route-read-3fd031c4-b0aa-4b9f-836c--09a37b30210948f3a836488a74dc7731ded2b4ca9f4969d70c52a0536755a464--interaction-d458f3f0935074b1abff597244ecc56f62e6728a657a21ea84e371bb2e41c9e4--4439551c9d55d05c54597701fdeb28d2c8a518db0cb39aaf2ffd6fdb82d4241f"></a>

#### `read.context-redesign-quote-be83b84a7d0a#get-8`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `readRfpRedesignBrief` · `GET /redesign-briefs/{briefId}`
- **场景前置** `story.redesign-quote#brief`
- **资源绑定** `briefId` 来自 `story.redesign-quote_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-5331453d-6bc6-57ab-8537--70d51d66f7b6c85736644717c9fc3678b0788211e72f9e94dfa929f6c74bda6d"></a>

## [读取资源详情](slices/cap-read-route-read-5331453d-6bc6-57ab-8537--70d51d66f7b6c85736644717c9fc3678b0788211e72f9e94dfa929f6c74bda6d.json)

<a id="cap-read-route-read-5331453d-6bc6-57ab-8537--70d51d66f7b6c85736644717c9fc3678b0788211e72f9e94dfa929f6c74bda6d--interaction-4027750709670b906a94a024becced1082760d83fd725859e23d15f37b5d75c1"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-draft#draft-delivered`
- **关联任务** [服务端](tasks.md#implementation-task-9e49be10568ea35f3b3bae64d3528869315860ccd425be1c7f59cfc7c0829781) · [前端对接](tasks.md#implementation-task-58726dc5d6283fbed1c1cbeaf5f2829cde57c3fe18355b32f09a5dd949158521) · [HTTP 验收](tasks.md#implementation-task-53adc4d5174a3cc84cb5b100fb2dea5ca74bb62d970fbed79b20efa8a8ed0c08)
- **成功结果** `5331453d-6bc6-57ab-8537-f954580e57a5` · `5331453d-6bc6-57ab-8537-f954580e57a5.id` · `5331453d-6bc6-57ab-8537-f954580e57a5.confirmed_at` · `5331453d-6bc6-57ab-8537-f954580e57a5.version`

<a id="cap-read-route-read-5331453d-6bc6-57ab-8537--70d51d66f7b6c85736644717c9fc3678b0788211e72f9e94dfa929f6c74bda6d--interaction-4027750709670b906a94a024becced1082760d83fd725859e23d15f37b5d75c1--e609f1182f7d50cfe4e9539dc88a75e873b13bd8fda59f7a0d82f70aad565ea9"></a>

#### `read.context-website-redesign-298b5e3cb1cf#get-5`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readConfirmationDesignDraft` · `GET /design-draft-confirmations/{designDraftConfirmationId}`
- **场景前置** `story.redesign-draft#draft-delivered`
- **资源绑定** `designDraftConfirmationId` 来自 `read_12_designDraftConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-5331453d-6bc6-57ab-8537--70d51d66f7b6c85736644717c9fc3678b0788211e72f9e94dfa929f6c74bda6d--interaction-75e49b94e0b228bc0ced4c2f0f046f9bb226c5f5e74f2ae38057d575c58257ea"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-draft#draft-delivered`
- **关联任务** [服务端](tasks.md#implementation-task-9e49be10568ea35f3b3bae64d3528869315860ccd425be1c7f59cfc7c0829781) · [前端对接](tasks.md#implementation-task-58726dc5d6283fbed1c1cbeaf5f2829cde57c3fe18355b32f09a5dd949158521) · [HTTP 验收](tasks.md#implementation-task-53adc4d5174a3cc84cb5b100fb2dea5ca74bb62d970fbed79b20efa8a8ed0c08)
- **成功结果** `5331453d-6bc6-57ab-8537-f954580e57a5` · `5331453d-6bc6-57ab-8537-f954580e57a5.id` · `5331453d-6bc6-57ab-8537-f954580e57a5.confirmed_at` · `5331453d-6bc6-57ab-8537-f954580e57a5.version`

<a id="cap-read-route-read-5331453d-6bc6-57ab-8537--70d51d66f7b6c85736644717c9fc3678b0788211e72f9e94dfa929f6c74bda6d--interaction-75e49b94e0b228bc0ced4c2f0f046f9bb226c5f5e74f2ae38057d575c58257ea--24952fa6731b785bec1396ce57ad23e2ab99903fe5eb1b8d422bb66a91981450"></a>

#### `read.context-website-redesign-298b5e3cb1cf#get-6`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readConfirmationDesignDraft` · `GET /design-draft-confirmations/{designDraftConfirmationId}`
- **场景前置** `story.redesign-draft#draft-delivered`
- **资源绑定** `designDraftConfirmationId` 来自 `read_12_designDraftConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-6a5ca6d2-e693-56a2-a9be--c9222cbcae3ec6ecfc0b3c1b412f08a22d3ffc08164e2d47e8d2928fe846b9df"></a>

## [读取资源详情](slices/cap-read-route-read-6a5ca6d2-e693-56a2-a9be--c9222cbcae3ec6ecfc0b3c1b412f08a22d3ffc08164e2d47e8d2928fe846b9df.json)

<a id="cap-read-route-read-6a5ca6d2-e693-56a2-a9be--c9222cbcae3ec6ecfc0b3c1b412f08a22d3ffc08164e2d47e8d2928fe846b9df--interaction-0382f77c12d96533ae5d0fbf392b9bf6ca1a335efe89d0df11d14a8efbe3c905"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-files#files-delivered`
- **关联任务** [服务端](tasks.md#implementation-task-9594f0d358a94f0e195c52d1fc51974d84405c4ccde4a121eac6a78fcd67ab70) · [前端对接](tasks.md#implementation-task-50af3d2b4293ee5e5fd760f0a0b5709b219c0d13d758c9768a2bd093a813812a) · [HTTP 验收](tasks.md#implementation-task-4f5dbd2b141b8274adb7caf3f695e2491067574e101f2c376f79b4efe3d8451e)
- **成功结果** `6a5ca6d2-e693-56a2-a9be-3be872055036` · `6a5ca6d2-e693-56a2-a9be-3be872055036.id` · `6a5ca6d2-e693-56a2-a9be-3be872055036.confirmed_at` · `6a5ca6d2-e693-56a2-a9be-3be872055036.file_manifest`

<a id="cap-read-route-read-6a5ca6d2-e693-56a2-a9be--c9222cbcae3ec6ecfc0b3c1b412f08a22d3ffc08164e2d47e8d2928fe846b9df--interaction-0382f77c12d96533ae5d0fbf392b9bf6ca1a335efe89d0df11d14a8efbe3c905--37ffceb14b130217e6c768d4f511a9bdae5bae08e60e03a11ad83b3317a98bd5"></a>

#### `read.context-website-redesign-bd0a24793ecc#get-5`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readConfirmationSourceFile` · `GET /source-file-confirmations/{sourceFileConfirmationId}`
- **场景前置** `story.redesign-files#files-delivered`
- **资源绑定** `sourceFileConfirmationId` 来自 `read_34_sourceFileConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-6a5ca6d2-e693-56a2-a9be--c9222cbcae3ec6ecfc0b3c1b412f08a22d3ffc08164e2d47e8d2928fe846b9df--interaction-e8e7916253b0bf551a2bb840a21d0e4601763ac285f3f62aaaa759c4a4d9e1c9"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-files#files-delivered`
- **关联任务** [服务端](tasks.md#implementation-task-9594f0d358a94f0e195c52d1fc51974d84405c4ccde4a121eac6a78fcd67ab70) · [前端对接](tasks.md#implementation-task-50af3d2b4293ee5e5fd760f0a0b5709b219c0d13d758c9768a2bd093a813812a) · [HTTP 验收](tasks.md#implementation-task-4f5dbd2b141b8274adb7caf3f695e2491067574e101f2c376f79b4efe3d8451e)
- **成功结果** `6a5ca6d2-e693-56a2-a9be-3be872055036` · `6a5ca6d2-e693-56a2-a9be-3be872055036.id` · `6a5ca6d2-e693-56a2-a9be-3be872055036.confirmed_at` · `6a5ca6d2-e693-56a2-a9be-3be872055036.file_manifest`

<a id="cap-read-route-read-6a5ca6d2-e693-56a2-a9be--c9222cbcae3ec6ecfc0b3c1b412f08a22d3ffc08164e2d47e8d2928fe846b9df--interaction-e8e7916253b0bf551a2bb840a21d0e4601763ac285f3f62aaaa759c4a4d9e1c9--d8fb07c3814515c4916d87d63de6a20aaef7a989740bf6c13fd9d5014814da97"></a>

#### `read.context-website-redesign-bd0a24793ecc#get-6`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readConfirmationSourceFile` · `GET /source-file-confirmations/{sourceFileConfirmationId}`
- **场景前置** `story.redesign-files#files-delivered`
- **资源绑定** `sourceFileConfirmationId` 来自 `read_34_sourceFileConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-841a22bc-b3ee-5da9-b32c--7debad85ef0ac7e3247163af81f69781aacad4592a2db3c4f149a1a543bc8cc7"></a>

## [读取资源详情](slices/cap-read-route-read-841a22bc-b3ee-5da9-b32c--7debad85ef0ac7e3247163af81f69781aacad4592a2db3c4f149a1a543bc8cc7.json)

<a id="cap-read-route-read-841a22bc-b3ee-5da9-b32c--7debad85ef0ac7e3247163af81f69781aacad4592a2db3c4f149a1a543bc8cc7--interaction-39f5c92e0a0091f2271e0fc3c93cfb977e81723c17f7b3b1cb1b618f49677974"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-balance#balance-received`
- **关联任务** [服务端](tasks.md#implementation-task-388b95940cd44032964b40458bfcfd02be124139f2097c82ab74bf6f576a7b32) · [前端对接](tasks.md#implementation-task-f44058513da413129ddd3a311876813f061efdf0be78a9ce2bf8c6a827ad3113) · [HTTP 验收](tasks.md#implementation-task-06207b360ca9131e9cc4f7a42e5acf61d7dee1208d6764764f19dda25de4ee36)
- **成功结果** `841a22bc-b3ee-5da9-b32c-095652d5f3f3` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.id` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.confirmed_at` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.received_fen`

<a id="cap-read-route-read-841a22bc-b3ee-5da9-b32c--7debad85ef0ac7e3247163af81f69781aacad4592a2db3c4f149a1a543bc8cc7--interaction-39f5c92e0a0091f2271e0fc3c93cfb977e81723c17f7b3b1cb1b618f49677974--3d4a324da79643100c83630a13b0318c94ae2f27de46c4428d98d9012749ea0e"></a>

#### `read.context-website-redesign-e8687f000606#get-6`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readConfirmationBalance` · `GET /balance-confirmations/{balanceConfirmationId}`
- **场景前置** `story.redesign-balance#balance-received`
- **资源绑定** `balanceConfirmationId` 来自 `read_30_balanceConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-841a22bc-b3ee-5da9-b32c--7debad85ef0ac7e3247163af81f69781aacad4592a2db3c4f149a1a543bc8cc7--interaction-e3399fba5e464acbd2da75b7971caaae847a87c0b86299eac7d428d001641935"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-balance#balance-received`
- **关联任务** [服务端](tasks.md#implementation-task-388b95940cd44032964b40458bfcfd02be124139f2097c82ab74bf6f576a7b32) · [前端对接](tasks.md#implementation-task-f44058513da413129ddd3a311876813f061efdf0be78a9ce2bf8c6a827ad3113) · [HTTP 验收](tasks.md#implementation-task-06207b360ca9131e9cc4f7a42e5acf61d7dee1208d6764764f19dda25de4ee36)
- **成功结果** `841a22bc-b3ee-5da9-b32c-095652d5f3f3` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.id` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.confirmed_at` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.received_fen`

<a id="cap-read-route-read-841a22bc-b3ee-5da9-b32c--7debad85ef0ac7e3247163af81f69781aacad4592a2db3c4f149a1a543bc8cc7--interaction-e3399fba5e464acbd2da75b7971caaae847a87c0b86299eac7d428d001641935--b3ae96abb53ad7a36596438a0a6594c177d8e2e4d321dc441fa7bc3ac5c6d557"></a>

#### `read.context-website-redesign-e8687f000606#get-5`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readConfirmationBalance` · `GET /balance-confirmations/{balanceConfirmationId}`
- **场景前置** `story.redesign-balance#balance-received`
- **资源绑定** `balanceConfirmationId` 来自 `read_30_balanceConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-8bb5ab6e-7e27-4c42-8ca2--dfeb8db4138e9b192f3c5db2f43af774c31caac26ede1b900825ae6b333b7e30"></a>

## [读取资源详情](slices/cap-read-route-read-8bb5ab6e-7e27-4c42-8ca2--dfeb8db4138e9b192f3c5db2f43af774c31caac26ede1b900825ae6b333b7e30.json)

<a id="cap-read-route-read-8bb5ab6e-7e27-4c42-8ca2--dfeb8db4138e9b192f3c5db2f43af774c31caac26ede1b900825ae6b333b7e30--interaction-6f6771a9e8388a72f670c1f06329d8da7fbd1742cfb79b178af62b54687d5c40"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-files#files-request`
- **关联任务** [服务端](tasks.md#implementation-task-155891241d9cd666d28efb356ee401abb2af04d98301cd6b3f41a09d85634a11) · [前端对接](tasks.md#implementation-task-24944287fb759feb03b426dd551238e8f9d29c2a5b2200d33fdd6e5aeab3f5da) · [HTTP 验收](tasks.md#implementation-task-18694d0ab0b61303ef4fe8f0024653bece8f84d212ecdf066964ea460d461757)
- **成功结果** `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.id` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.started_at` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.expired_at` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.handover_window`

<a id="cap-read-route-read-8bb5ab6e-7e27-4c42-8ca2--dfeb8db4138e9b192f3c5db2f43af774c31caac26ede1b900825ae6b333b7e30--interaction-6f6771a9e8388a72f670c1f06329d8da7fbd1742cfb79b178af62b54687d5c40--7919bc109b19c51e40e645d12b7f2af322db9b606ab94fd7d36c4f09bb962942"></a>

#### `read.context-website-redesign-bd0a24793ecc#get-8`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readRequestSourceFile` · `GET /source-file-requests/{sourceFileRequestId}`
- **场景前置** `story.redesign-files#files-request`
- **资源绑定** `sourceFileRequestId` 来自 `journey.redesign_capture_33_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.source-file-complete`

<a id="cap-read-route-read-8bb5ab6e-7e27-4c42-8ca2--dfeb8db4138e9b192f3c5db2f43af774c31caac26ede1b900825ae6b333b7e30--interaction-eed8022f5b4668d6a9ea82f873ebe5cbe5b39e6956a828d33ecd1b1fad761c57"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-files#files-request`
- **关联任务** [服务端](tasks.md#implementation-task-155891241d9cd666d28efb356ee401abb2af04d98301cd6b3f41a09d85634a11) · [前端对接](tasks.md#implementation-task-24944287fb759feb03b426dd551238e8f9d29c2a5b2200d33fdd6e5aeab3f5da) · [HTTP 验收](tasks.md#implementation-task-18694d0ab0b61303ef4fe8f0024653bece8f84d212ecdf066964ea460d461757)
- **成功结果** `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.id` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.started_at` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.expired_at` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.handover_window`

<a id="cap-read-route-read-8bb5ab6e-7e27-4c42-8ca2--dfeb8db4138e9b192f3c5db2f43af774c31caac26ede1b900825ae6b333b7e30--interaction-eed8022f5b4668d6a9ea82f873ebe5cbe5b39e6956a828d33ecd1b1fad761c57--3f82502db517dc628d92282486a26d7f4ce8468527b5fce400f4f367805c2ea3"></a>

#### `read.context-website-redesign-bd0a24793ecc#get-7`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readRequestSourceFile` · `GET /source-file-requests/{sourceFileRequestId}`
- **场景前置** `story.redesign-files#files-request`
- **资源绑定** `sourceFileRequestId` 来自 `journey.redesign_capture_33_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.source-file-complete`

<a id="cap-read-route-read-932ffdf1-f46d-5a8a-9664--91b776eff5011b65b50bcd175dbf122966bc394c56553c18eefa1eb6da1c5d5e"></a>

## [读取资源详情](slices/cap-read-route-read-932ffdf1-f46d-5a8a-9664--91b776eff5011b65b50bcd175dbf122966bc394c56553c18eefa1eb6da1c5d5e.json)

<a id="cap-read-route-read-932ffdf1-f46d-5a8a-9664--91b776eff5011b65b50bcd175dbf122966bc394c56553c18eefa1eb6da1c5d5e--interaction-c162cc942864286b33d42dbadcd793f2c3607fa49776cbd5e422d7ea20814251"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-deposit#deposit-received`
- **关联任务** [服务端](tasks.md#implementation-task-17d626ad15a8e6122ab4960321d1256ec841c3fd951d28da0b586af2aba62505) · [前端对接](tasks.md#implementation-task-5184daca86b2c439103bc4a2a5af9051aeb0b1c3816b5f381cc3745217907640) · [HTTP 验收](tasks.md#implementation-task-574b918404fb63b9195ff907a71bb74f5f3907d79d48e0954c955a5c8367c4e7)
- **成功结果** `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.id` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.confirmed_at` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.received_fen`

<a id="cap-read-route-read-932ffdf1-f46d-5a8a-9664--91b776eff5011b65b50bcd175dbf122966bc394c56553c18eefa1eb6da1c5d5e--interaction-c162cc942864286b33d42dbadcd793f2c3607fa49776cbd5e422d7ea20814251--7329f37f767320faedb3d25db5619cd2359df0352718fad16001104d570eea5a"></a>

#### `read.context-website-redesign-c3ebd96ba7f1#get-7`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}`
- **场景前置** `story.redesign-deposit#deposit-received`
- **资源绑定** `depositConfirmationId` 来自 `read_8_depositConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-932ffdf1-f46d-5a8a-9664--91b776eff5011b65b50bcd175dbf122966bc394c56553c18eefa1eb6da1c5d5e--interaction-eb1bcead4057d3b5ec0eb2ec321ce51317eea6b6ab774778a27320d20491b703"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-deposit#deposit-received`
- **关联任务** [服务端](tasks.md#implementation-task-17d626ad15a8e6122ab4960321d1256ec841c3fd951d28da0b586af2aba62505) · [前端对接](tasks.md#implementation-task-5184daca86b2c439103bc4a2a5af9051aeb0b1c3816b5f381cc3745217907640) · [HTTP 验收](tasks.md#implementation-task-574b918404fb63b9195ff907a71bb74f5f3907d79d48e0954c955a5c8367c4e7)
- **成功结果** `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.id` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.confirmed_at` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.received_fen`

<a id="cap-read-route-read-932ffdf1-f46d-5a8a-9664--91b776eff5011b65b50bcd175dbf122966bc394c56553c18eefa1eb6da1c5d5e--interaction-eb1bcead4057d3b5ec0eb2ec321ce51317eea6b6ab774778a27320d20491b703--acbbfa344a13b868a8a496255ec092fe67af49cc41c5f0bbe12592fb971ff76c"></a>

#### `read.context-website-redesign-c3ebd96ba7f1#get-8`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}`
- **场景前置** `story.redesign-deposit#deposit-received`
- **资源绑定** `depositConfirmationId` 来自 `read_8_depositConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-9aa7dfbb-e1cc-4f0c-9d85--df24bd50147810c8dac162e66075a445640e9d4493026162defbffcae474db2b"></a>

## [读取资源详情](slices/cap-read-route-read-9aa7dfbb-e1cc-4f0c-9d85--df24bd50147810c8dac162e66075a445640e9d4493026162defbffcae474db2b.json)

<a id="cap-read-route-read-9aa7dfbb-e1cc-4f0c-9d85--df24bd50147810c8dac162e66075a445640e9d4493026162defbffcae474db2b--interaction-b099bf427d22d087514d13efaa529b9195f5e528209452d4feb4614fbde010b8"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-balance#balance-request`
- **关联任务** [服务端](tasks.md#implementation-task-1b11fd99e897a177b1c11d51c0998b5a5118c45fb4680aac83f99a2628af6191) · [前端对接](tasks.md#implementation-task-2e92f5fe7a4e62eeb993fe88b5eb392b951b445dca359e16052fa9a4aaf2a230) · [HTTP 验收](tasks.md#implementation-task-fecc72add22f63ba9201491619fd021c22802a97393ce21bc9d70f7668bafef6)
- **成功结果** `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.id` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.started_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.expired_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.deduction_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.balance_due_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.payment_window`

<a id="cap-read-route-read-9aa7dfbb-e1cc-4f0c-9d85--df24bd50147810c8dac162e66075a445640e9d4493026162defbffcae474db2b--interaction-b099bf427d22d087514d13efaa529b9195f5e528209452d4feb4614fbde010b8--e549c6bc44857be05147d92a9e670a0699d8ea50594a3f2a9e5669fc3f43c12c"></a>

#### `read.context-website-redesign-e8687f000606#get-7`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readRequestBalance` · `GET /balance-requests/{balanceRequestId}`
- **场景前置** `story.redesign-balance#balance-request`
- **资源绑定** `balanceRequestId` 来自 `story.redesign-balance_capture_29_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.balance-complete`

<a id="cap-read-route-read-9aa7dfbb-e1cc-4f0c-9d85--df24bd50147810c8dac162e66075a445640e9d4493026162defbffcae474db2b--interaction-fc6c4df17b9f78e0ef186116ac2f3366596a7baf214b85b219945d0f5b088a2a"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-balance#balance-request`
- **关联任务** [服务端](tasks.md#implementation-task-1b11fd99e897a177b1c11d51c0998b5a5118c45fb4680aac83f99a2628af6191) · [前端对接](tasks.md#implementation-task-2e92f5fe7a4e62eeb993fe88b5eb392b951b445dca359e16052fa9a4aaf2a230) · [HTTP 验收](tasks.md#implementation-task-fecc72add22f63ba9201491619fd021c22802a97393ce21bc9d70f7668bafef6)
- **成功结果** `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.id` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.started_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.expired_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.deduction_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.balance_due_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.payment_window`

<a id="cap-read-route-read-9aa7dfbb-e1cc-4f0c-9d85--df24bd50147810c8dac162e66075a445640e9d4493026162defbffcae474db2b--interaction-fc6c4df17b9f78e0ef186116ac2f3366596a7baf214b85b219945d0f5b088a2a--abfc078edf157cf75f69ce4479ea9406b3dbbeb1b695ee6d77a5bf3ca88cb7b5"></a>

#### `read.context-website-redesign-e8687f000606#get-8`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readRequestBalance` · `GET /balance-requests/{balanceRequestId}`
- **场景前置** `story.redesign-balance#balance-request`
- **资源绑定** `balanceRequestId` 来自 `story.redesign-balance_capture_29_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.balance-complete`

<a id="cap-read-route-read-a1444efa-c567-5cf8-928a--e3330d27b63de32d12aae1567ed772130fa5d0c3dc20ccc0fdcddb1e0d10e5c0"></a>

## [读取资源详情](slices/cap-read-route-read-a1444efa-c567-5cf8-928a--e3330d27b63de32d12aae1567ed772130fa5d0c3dc20ccc0fdcddb1e0d10e5c0.json)

<a id="cap-read-route-read-a1444efa-c567-5cf8-928a--e3330d27b63de32d12aae1567ed772130fa5d0c3dc20ccc0fdcddb1e0d10e5c0--interaction-2467273f12d36203e5d6da19114a899d72c5fa654b969a4602ce639293b490c8"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#approved`
- **关联任务** [服务端](tasks.md#implementation-task-3439d9a5995db64d86882981604d5a0327a028b3f92dd4380997582c12867928) · [前端对接](tasks.md#implementation-task-763f187695427b83d32a3abdfcbbfb39fbc346255b10021d42d592f1fe7f38f7) · [HTTP 验收](tasks.md#implementation-task-8eebc587c8f78bb59c427a7761c6e01309a0e11067805834393774d0b98c786e)
- **成功结果** `a1444efa-c567-5cf8-928a-0c8629491685` · `a1444efa-c567-5cf8-928a-0c8629491685.id` · `a1444efa-c567-5cf8-928a-0c8629491685.confirmed_at` · `a1444efa-c567-5cf8-928a-0c8629491685.approved_version`

<a id="cap-read-route-read-a1444efa-c567-5cf8-928a--e3330d27b63de32d12aae1567ed772130fa5d0c3dc20ccc0fdcddb1e0d10e5c0--interaction-2467273f12d36203e5d6da19114a899d72c5fa654b969a4602ce639293b490c8--3f4e317356901e11f02ec77420aa4dc59fdc5beba1cf59f31ec8500ff147844a"></a>

#### `read.context-website-redesign-f126108a8079#get-9`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readConfirmationFinalApproval` · `GET /final-approval-confirmations/{finalApprovalConfirmationId}`
- **场景前置** `story.redesign-review#approved`
- **资源绑定** `finalApprovalConfirmationId` 来自 `read_25_finalApprovalConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-a1444efa-c567-5cf8-928a--e3330d27b63de32d12aae1567ed772130fa5d0c3dc20ccc0fdcddb1e0d10e5c0--interaction-6ffec6fdea00cd42c3d06d1c4ff534fe45547f41106c298f0be03f1deb3c13f4"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#approved`
- **关联任务** [服务端](tasks.md#implementation-task-3439d9a5995db64d86882981604d5a0327a028b3f92dd4380997582c12867928) · [前端对接](tasks.md#implementation-task-763f187695427b83d32a3abdfcbbfb39fbc346255b10021d42d592f1fe7f38f7) · [HTTP 验收](tasks.md#implementation-task-8eebc587c8f78bb59c427a7761c6e01309a0e11067805834393774d0b98c786e)
- **成功结果** `a1444efa-c567-5cf8-928a-0c8629491685` · `a1444efa-c567-5cf8-928a-0c8629491685.id` · `a1444efa-c567-5cf8-928a-0c8629491685.confirmed_at` · `a1444efa-c567-5cf8-928a-0c8629491685.approved_version`

<a id="cap-read-route-read-a1444efa-c567-5cf8-928a--e3330d27b63de32d12aae1567ed772130fa5d0c3dc20ccc0fdcddb1e0d10e5c0--interaction-6ffec6fdea00cd42c3d06d1c4ff534fe45547f41106c298f0be03f1deb3c13f4--9d4d636564cc4c9ad2cec8f6f59901c087302b27872f208c255dd3985b7ba013"></a>

#### `read.context-website-redesign-f126108a8079#get-10`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readConfirmationFinalApproval` · `GET /final-approval-confirmations/{finalApprovalConfirmationId}`
- **场景前置** `story.redesign-review#approved`
- **资源绑定** `finalApprovalConfirmationId` 来自 `read_25_finalApprovalConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-b5379e74-9f74-438c-8f1b--c69c4b403734c55299ac8d13fd8eabe640530d921783f74148e5488643f955d7"></a>

## [读取资源详情](slices/cap-read-route-read-b5379e74-9f74-438c-8f1b--c69c4b403734c55299ac8d13fd8eabe640530d921783f74148e5488643f955d7.json)

<a id="cap-read-route-read-b5379e74-9f74-438c-8f1b--c69c4b403734c55299ac8d13fd8eabe640530d921783f74148e5488643f955d7--interaction-1c1f1782c1e1a7f77f8d22e22b3a3d39716b410aaf9b69f72ac49da54a6c5ef6"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#approval-request`
- **关联任务** [服务端](tasks.md#implementation-task-71513d3b10b815fd293c492e4a66c1495da66b7b41ee0257eeeac27840819012) · [前端对接](tasks.md#implementation-task-a909ae2b9a474da7105fa29aae9da913d4e2318e67de51f391b808de208da844) · [HTTP 验收](tasks.md#implementation-task-288a684f9c36030d2f9523a70658b3d8ed3fdf1b9df4c3c9ee457a4650083820)
- **成功结果** `b5379e74-9f74-438c-8f1b-7956281b0b77` · `b5379e74-9f74-438c-8f1b-7956281b0b77.id` · `b5379e74-9f74-438c-8f1b-7956281b0b77.started_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.expired_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.submitted_version` · `b5379e74-9f74-438c-8f1b-7956281b0b77.review_window`

<a id="cap-read-route-read-b5379e74-9f74-438c-8f1b--c69c4b403734c55299ac8d13fd8eabe640530d921783f74148e5488643f955d7--interaction-1c1f1782c1e1a7f77f8d22e22b3a3d39716b410aaf9b69f72ac49da54a6c5ef6--02bb31851302204ed03cde025bff1a63c9d60d859893619d789d6d7b51266b81"></a>

#### `read.context-website-redesign-f126108a8079#get-14`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readRequestFinalApproval` · `GET /final-approval-requests/{finalApprovalRequestId}`
- **场景前置** `story.redesign-review#approval-request`
- **资源绑定** `finalApprovalRequestId` 来自 `story.redesign-review_capture_24_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.final-approval-complete`

<a id="cap-read-route-read-b5379e74-9f74-438c-8f1b--c69c4b403734c55299ac8d13fd8eabe640530d921783f74148e5488643f955d7--interaction-313ae368f80020a8a44b215d5f44a6beb1cc6bb558502fcd9d45069799e466ec"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#approval-request`
- **关联任务** [服务端](tasks.md#implementation-task-71513d3b10b815fd293c492e4a66c1495da66b7b41ee0257eeeac27840819012) · [前端对接](tasks.md#implementation-task-a909ae2b9a474da7105fa29aae9da913d4e2318e67de51f391b808de208da844) · [HTTP 验收](tasks.md#implementation-task-288a684f9c36030d2f9523a70658b3d8ed3fdf1b9df4c3c9ee457a4650083820)
- **成功结果** `b5379e74-9f74-438c-8f1b-7956281b0b77` · `b5379e74-9f74-438c-8f1b-7956281b0b77.id` · `b5379e74-9f74-438c-8f1b-7956281b0b77.started_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.expired_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.submitted_version` · `b5379e74-9f74-438c-8f1b-7956281b0b77.review_window`

<a id="cap-read-route-read-b5379e74-9f74-438c-8f1b--c69c4b403734c55299ac8d13fd8eabe640530d921783f74148e5488643f955d7--interaction-313ae368f80020a8a44b215d5f44a6beb1cc6bb558502fcd9d45069799e466ec--da9b191c2d6f9e84fff3153cad8a251b618e430db9feb3d31a3edbd58508e821"></a>

#### `read.context-website-redesign-f126108a8079#get-13`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readRequestFinalApproval` · `GET /final-approval-requests/{finalApprovalRequestId}`
- **场景前置** `story.redesign-review#approval-request`
- **资源绑定** `finalApprovalRequestId` 来自 `story.redesign-review_capture_24_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.final-approval-complete`

<a id="cap-read-route-read-c5f536e7-7004-4800-a2c5--2c7dd57b197c1d95f3a7c2bec34ae50bfd467f6c1356f2b7456c8de396dbe591"></a>

## [读取资源详情](slices/cap-read-route-read-c5f536e7-7004-4800-a2c5--2c7dd57b197c1d95f3a7c2bec34ae50bfd467f6c1356f2b7456c8de396dbe591.json)

<a id="cap-read-route-read-c5f536e7-7004-4800-a2c5--2c7dd57b197c1d95f3a7c2bec34ae50bfd467f6c1356f2b7456c8de396dbe591--interaction-44f6a5af2895116874e0e6c78e957da8d685787fd50f757e2e07da387e66c244"></a>

### 读取资源详情

- **角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **业务前置** `story.redesign-quote#quote`
- **关联任务** [服务端](tasks.md#implementation-task-c9695e9e56f68712277b850e916d53d7631cfa515f207db1f19c08544f12fe62) · [前端对接](tasks.md#implementation-task-c4f89cc954c5382647caf10c073b9ee7fcc18e639bb95e664e0c54caeb69eee6) · [HTTP 验收](tasks.md#implementation-task-a24617b0029c066f7eb80edd3235b1dfe6296ed8dc65c62c9f89c6eee572b7e6)
- **成功结果** `c5f536e7-7004-4800-a2c5-2f4702d2c921` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.id` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.started_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.expired_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.quoted_fen` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.planned_delivery_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.valid_for`

<a id="cap-read-route-read-c5f536e7-7004-4800-a2c5--2c7dd57b197c1d95f3a7c2bec34ae50bfd467f6c1356f2b7456c8de396dbe591--interaction-44f6a5af2895116874e0e6c78e957da8d685787fd50f757e2e07da387e66c244--1756006111a3fe0cad269aecf97375fa106cbe9c3e62cc87c35f378cd7f322f4"></a>

#### `read.context-redesign-quote-be83b84a7d0a#get-5`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `readProposalRedesignQuote` · `GET /redesign-quotes/{redesignQuoteId}`
- **场景前置** `story.redesign-quote#quote`
- **资源绑定** `redesignQuoteId` 来自 `read_2_redesignQuoteId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-c5f536e7-7004-4800-a2c5--2c7dd57b197c1d95f3a7c2bec34ae50bfd467f6c1356f2b7456c8de396dbe591--interaction-9ab8159069fea030ea793201c5ee636a02be1cb34724bb6b88e1890fd66b8466"></a>

### 读取资源详情

- **角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **业务前置** `story.redesign-quote#quote`
- **关联任务** [服务端](tasks.md#implementation-task-c9695e9e56f68712277b850e916d53d7631cfa515f207db1f19c08544f12fe62) · [前端对接](tasks.md#implementation-task-c4f89cc954c5382647caf10c073b9ee7fcc18e639bb95e664e0c54caeb69eee6) · [HTTP 验收](tasks.md#implementation-task-a24617b0029c066f7eb80edd3235b1dfe6296ed8dc65c62c9f89c6eee572b7e6)
- **成功结果** `c5f536e7-7004-4800-a2c5-2f4702d2c921` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.id` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.started_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.expired_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.quoted_fen` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.planned_delivery_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.valid_for`

<a id="cap-read-route-read-c5f536e7-7004-4800-a2c5--2c7dd57b197c1d95f3a7c2bec34ae50bfd467f6c1356f2b7456c8de396dbe591--interaction-9ab8159069fea030ea793201c5ee636a02be1cb34724bb6b88e1890fd66b8466--6f3a755676ba8b5f52840d65ac43a61fe7950d79248c2e8b98b773c92a556006"></a>

#### `read.context-redesign-quote-be83b84a7d0a#get-6`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `readProposalRedesignQuote` · `GET /redesign-quotes/{redesignQuoteId}`
- **场景前置** `story.redesign-quote#quote`
- **资源绑定** `redesignQuoteId` 来自 `read_2_redesignQuoteId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-d20e54fb-d9e5-587b-ac1d--3f447e15f106cf9bd2752dd5bfd2f2625a1ee7ad5ca109ccb78cc69e82fa0b4d"></a>

## [读取资源详情](slices/cap-read-route-read-d20e54fb-d9e5-587b-ac1d--3f447e15f106cf9bd2752dd5bfd2f2625a1ee7ad5ca109ccb78cc69e82fa0b4d.json)

<a id="cap-read-route-read-d20e54fb-d9e5-587b-ac1d--3f447e15f106cf9bd2752dd5bfd2f2625a1ee7ad5ca109ccb78cc69e82fa0b4d--interaction-3f6686f94218e2cf23463c8daf198ffb3e759456ec82632ae10bb4b906c71e88"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#first-revised`
- **关联任务** [服务端](tasks.md#implementation-task-429cb1d98ce84020b52a5551bd612ed551714b38034e16c439bc9d1fabb37c00) · [前端对接](tasks.md#implementation-task-0e48a2e1e55ae7b5efccc2e4e3c1b465727e63c4d75b5c91e6ee4e12f1e4bbc3) · [HTTP 验收](tasks.md#implementation-task-bfd892039abc2166452f6cb334da4148a9453612e38a0a068f695684e51ffd34)
- **成功结果** `d20e54fb-d9e5-587b-ac1d-41e95bf97922` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.id` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.confirmed_at` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.version`

<a id="cap-read-route-read-d20e54fb-d9e5-587b-ac1d--3f447e15f106cf9bd2752dd5bfd2f2625a1ee7ad5ca109ccb78cc69e82fa0b4d--interaction-3f6686f94218e2cf23463c8daf198ffb3e759456ec82632ae10bb4b906c71e88--e624555f194273cbdfa7b884076755b1c942b4c0ab2af02fd5b1aca45881c280"></a>

#### `read.context-website-redesign-f126108a8079#get-12`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readConfirmationMajorRevision` · `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **场景前置** `story.redesign-review#first-revised`
- **资源绑定** `majorRevisionConfirmationId` 来自 `read_17_majorRevisionConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-d20e54fb-d9e5-587b-ac1d--3f447e15f106cf9bd2752dd5bfd2f2625a1ee7ad5ca109ccb78cc69e82fa0b4d--interaction-dd6dbb5c8a37e56d98d0efc2824adc85b1600532326b39c574e875f330d381d7"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#first-revised`
- **关联任务** [服务端](tasks.md#implementation-task-429cb1d98ce84020b52a5551bd612ed551714b38034e16c439bc9d1fabb37c00) · [前端对接](tasks.md#implementation-task-0e48a2e1e55ae7b5efccc2e4e3c1b465727e63c4d75b5c91e6ee4e12f1e4bbc3) · [HTTP 验收](tasks.md#implementation-task-bfd892039abc2166452f6cb334da4148a9453612e38a0a068f695684e51ffd34)
- **成功结果** `d20e54fb-d9e5-587b-ac1d-41e95bf97922` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.id` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.confirmed_at` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.version`

<a id="cap-read-route-read-d20e54fb-d9e5-587b-ac1d--3f447e15f106cf9bd2752dd5bfd2f2625a1ee7ad5ca109ccb78cc69e82fa0b4d--interaction-dd6dbb5c8a37e56d98d0efc2824adc85b1600532326b39c574e875f330d381d7--caa1b217c73af891734f89facf301dbed86518c8da2a1ca9561477a4f7b3bfde"></a>

#### `read.context-website-redesign-f126108a8079#get-11`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readConfirmationMajorRevision` · `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **场景前置** `story.redesign-review#first-revised`
- **资源绑定** `majorRevisionConfirmationId` 来自 `read_17_majorRevisionConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-d5e7b78b-39e4-4f5d-8e25--6dbb3c0176de35b0846e82292f20549135263495d6228fc99477131d45a1568d"></a>

## [读取资源详情](slices/cap-read-route-read-d5e7b78b-39e4-4f5d-8e25--6dbb3c0176de35b0846e82292f20549135263495d6228fc99477131d45a1568d.json)

<a id="cap-read-route-read-d5e7b78b-39e4-4f5d-8e25--6dbb3c0176de35b0846e82292f20549135263495d6228fc99477131d45a1568d--interaction-b2d2358a1de97e4e194f5eeed984c18a8a048af9ee302ea4bf618f6f5b5da5c7"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-97c81751c220f7430fe3f38ef665d516ca7e8a76d337af9892fa4e0932b76723) · [前端对接](tasks.md#implementation-task-3e09f40c2c560610266039a75480fb6187c9a9cc273bf7f59e0e04856c09223e) · [HTTP 验收](tasks.md#implementation-task-3cf7a1e71077b0860d49763bd9bc2c6d79801a74f15e0a708f35e78133d5464b)
- **成功结果** `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.id` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.signed_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.price_fen` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.draft_due_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.scope`

<a id="cap-read-route-read-d5e7b78b-39e4-4f5d-8e25--6dbb3c0176de35b0846e82292f20549135263495d6228fc99477131d45a1568d--interaction-b2d2358a1de97e4e194f5eeed984c18a8a048af9ee302ea4bf618f6f5b5da5c7--c2fb69995e7d215d42008fb70f25d8973e25982e8b0d56847344698fec4ffa6d"></a>

#### `read.context-website-redesign-c3ebd96ba7f1#get-5`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readAgreementWebsiteRedesign` · `GET /website-redesigns/{contractId}`
- **场景前置** `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `story.redesign-deposit_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-d5e7b78b-39e4-4f5d-8e25--6dbb3c0176de35b0846e82292f20549135263495d6228fc99477131d45a1568d--interaction-bc79855d5c3b70e44339e79ae168b6658ac13fbb3d6f365a8297b02a10c1245a"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-deposit#sign`
- **关联任务** [服务端](tasks.md#implementation-task-97c81751c220f7430fe3f38ef665d516ca7e8a76d337af9892fa4e0932b76723) · [前端对接](tasks.md#implementation-task-3e09f40c2c560610266039a75480fb6187c9a9cc273bf7f59e0e04856c09223e) · [HTTP 验收](tasks.md#implementation-task-3cf7a1e71077b0860d49763bd9bc2c6d79801a74f15e0a708f35e78133d5464b)
- **成功结果** `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.id` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.signed_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.price_fen` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.draft_due_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.scope`

<a id="cap-read-route-read-d5e7b78b-39e4-4f5d-8e25--6dbb3c0176de35b0846e82292f20549135263495d6228fc99477131d45a1568d--interaction-bc79855d5c3b70e44339e79ae168b6658ac13fbb3d6f365a8297b02a10c1245a--4854dcb5915cb0b71da0597a4dd7adca64f7d173ccc70b018d8644e0e7985925"></a>

#### `read.context-website-redesign-c3ebd96ba7f1#get-6`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readAgreementWebsiteRedesign` · `GET /website-redesigns/{contractId}`
- **场景前置** `story.redesign-deposit#sign`
- **资源绑定** `contractId` 来自 `story.redesign-deposit_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-efe436a5-b650-43c5-8e3d--3d635826d22332521f07db2aa09d5c5e25b82186ed457c3ee2af473ff21afdc1"></a>

## [读取资源详情](slices/cap-read-route-read-efe436a5-b650-43c5-8e3d--3d635826d22332521f07db2aa09d5c5e25b82186ed457c3ee2af473ff21afdc1.json)

<a id="cap-read-route-read-efe436a5-b650-43c5-8e3d--3d635826d22332521f07db2aa09d5c5e25b82186ed457c3ee2af473ff21afdc1--interaction-856433760e03049bdb70272005404bb9f5d2dfaa9923ee8bc0cef48217b5cfcd"></a>

### 读取资源详情

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#first-revision`
- **关联任务** [服务端](tasks.md#implementation-task-47cbd59cd1b4a4c83015e081f3eb704d4593d7e06aac5f3abb8134ec201dcd7a) · [前端对接](tasks.md#implementation-task-8b9bcac7560c95142b800a871edd50c5ab0ad00777798c4be3babf61771554ae) · [HTTP 验收](tasks.md#implementation-task-06d8c2e5eb1d4c25d5ea8182cbcdb951c3f252252dbf60362cafcb1f4326530b)
- **成功结果** `efe436a5-b650-43c5-8e3d-deb64f267a2c` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.id` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.started_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.expired_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_round` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.feedback` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_window`

<a id="cap-read-route-read-efe436a5-b650-43c5-8e3d--3d635826d22332521f07db2aa09d5c5e25b82186ed457c3ee2af473ff21afdc1--interaction-856433760e03049bdb70272005404bb9f5d2dfaa9923ee8bc0cef48217b5cfcd--9a42466a514e3e0c96c6a61b78e3269df0371e49110bb90d31fbe1569cdf15a3"></a>

#### `read.context-website-redesign-f126108a8079#get-16`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `readRequestMajorRevision` · `GET /major-revision-requests/{majorRevisionRequestId}`
- **场景前置** `story.redesign-review#first-revision`
- **资源绑定** `majorRevisionRequestId` 来自 `story.redesign-review_capture_16_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`

<a id="cap-read-route-read-efe436a5-b650-43c5-8e3d--3d635826d22332521f07db2aa09d5c5e25b82186ed457c3ee2af473ff21afdc1--interaction-c2bddabc67bb94c10f98ee0d0ac2e86b97819816b2d7536f1c85dc1b68697c32"></a>

### 读取资源详情

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#first-revision`
- **关联任务** [服务端](tasks.md#implementation-task-47cbd59cd1b4a4c83015e081f3eb704d4593d7e06aac5f3abb8134ec201dcd7a) · [前端对接](tasks.md#implementation-task-8b9bcac7560c95142b800a871edd50c5ab0ad00777798c4be3babf61771554ae) · [HTTP 验收](tasks.md#implementation-task-06d8c2e5eb1d4c25d5ea8182cbcdb951c3f252252dbf60362cafcb1f4326530b)
- **成功结果** `efe436a5-b650-43c5-8e3d-deb64f267a2c` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.id` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.started_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.expired_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_round` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.feedback` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_window`

<a id="cap-read-route-read-efe436a5-b650-43c5-8e3d--3d635826d22332521f07db2aa09d5c5e25b82186ed457c3ee2af473ff21afdc1--interaction-c2bddabc67bb94c10f98ee0d0ac2e86b97819816b2d7536f1c85dc1b68697c32--850d7bba5777b06b5026f11835d9080ad06662969a9b2afd8b00c63aa4f47890"></a>

#### `read.context-website-redesign-f126108a8079#get-15`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `readRequestMajorRevision` · `GET /major-revision-requests/{majorRevisionRequestId}`
- **场景前置** `story.redesign-review#first-revision`
- **资源绑定** `majorRevisionRequestId` 来自 `story.redesign-review_capture_16_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2"></a>

## [登记设计稿送审记录](slices/cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2.json)

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2--interaction-af3e09c090eb8083ca00a8db9c561f94f4af2263ffdf1f23b42ba4f672c43326"></a>

### 12 月 10 日，设计方按《设计稿交付要求》将首页和产品页的首稿交给委托客户。双方在《设计稿送审记录》中把这份稿件记为 V1。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-draft#draft-request` · `story.redesign-draft#draft-delivered#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ca4b33202c22763e06c7653ca513dd4e89315a87e578e6d3dcb3bf489e0f4f0c) · [前端对接](tasks.md#implementation-task-e26e349496b4eb2c3e3aa3359c31139329dccbc6bf321c4b013c96ea383b638a) · [HTTP 验收](tasks.md#implementation-task-aa74643b7ccd928fec0dcf8cc4e17386a05d0238a01b0ab4eb23cef500b3b0bd)
- **输入责任** `version` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `5331453d-6bc6-57ab-8537-f954580e57a5` · `5331453d-6bc6-57ab-8537-f954580e57a5.id` · `5331453d-6bc6-57ab-8537-f954580e57a5.confirmed_at` · `5331453d-6bc6-57ab-8537-f954580e57a5.version`

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2--interaction-af3e09c090eb8083ca00a8db9c561f94f4af2263ffdf1f23b42ba4f672c43326--d91b0ee3115313914bf4759f6059798156f3821237a3d6fb20c24e524d7eacf5"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-draft#draft-delivered`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationDesignDraft` · `POST /design-draft-requests/{designDraftRequestId}/design-drafts`
- **入口资格** 从 `story.redesign-draft#draft-delivered#discover` 提供的当前关系 `ev:confirm-design-draft` 进入
- **场景前置** `story.redesign-draft#draft-request` · `story.redesign-draft#draft-delivered#discover`
- **资源绑定** `designDraftRequestId` 来自 `story.redesign-balance_capture_11_0`
- **请求示例** `version` = `"V1"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-major-revision`
- **详情读取** `GET /design-draft-confirmations/{designDraftConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-10T15:00:00+08:00"` · `$["id"]` = `"redesign-draft-delivered"` · `$["version"]` = `"V1"`

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2--interaction-af3e09c090eb8083ca00a8db9c561f94f4af2263ffdf1f23b42ba4f672c43326--4f3dbc28abc4b5d5636e9026659d5cd13c237b4a059f5b905e2ccddf9c182258"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-draft#draft-delivered`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationDesignDraft` · `POST /design-draft-requests/{designDraftRequestId}/design-drafts`
- **入口资格** 从 `story.redesign-draft#draft-delivered#discover` 提供的当前关系 `ev:confirm-design-draft` 进入
- **场景前置** `story.redesign-draft#draft-request` · `story.redesign-draft#draft-delivered#discover`
- **资源绑定** `designDraftRequestId` 来自 `story.redesign-review_capture_11_0`
- **请求示例** `version` = `"V1"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-major-revision`
- **详情读取** `GET /design-draft-confirmations/{designDraftConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-10T15:00:00+08:00"` · `$["id"]` = `"redesign-draft-delivered"` · `$["version"]` = `"V1"`

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2--interaction-af3e09c090eb8083ca00a8db9c561f94f4af2263ffdf1f23b42ba4f672c43326--a27d2493d0eac9939c803fbf3df31e7d593976218efb3bb95427dde762db451c"></a>

#### `story.redesign-balance` / `story.redesign-draft#draft-delivered`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationDesignDraft` · `POST /design-draft-requests/{designDraftRequestId}/design-drafts`
- **入口资格** 从 `story.redesign-draft#draft-delivered#discover` 提供的当前关系 `ev:confirm-design-draft` 进入
- **场景前置** `story.redesign-draft#draft-request` · `story.redesign-draft#draft-delivered#discover`
- **资源绑定** `designDraftRequestId` 来自 `capture_11_0`
- **请求示例** `version` = `"V1"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-major-revision`
- **详情读取** `GET /design-draft-confirmations/{designDraftConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-10T15:00:00+08:00"` · `$["id"]` = `"redesign-draft-delivered"` · `$["version"]` = `"V1"`

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2--interaction-af3e09c090eb8083ca00a8db9c561f94f4af2263ffdf1f23b42ba4f672c43326--763de44942e7d280ed18ed26e214071d83017721073e2099f419ec6ea5d3267a"></a>

#### `story.redesign-files` / `story.redesign-draft#draft-delivered`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationDesignDraft` · `POST /design-draft-requests/{designDraftRequestId}/design-drafts`
- **入口资格** 从 `story.redesign-draft#draft-delivered#discover` 提供的当前关系 `ev:confirm-design-draft` 进入
- **场景前置** `story.redesign-draft#draft-request` · `story.redesign-draft#draft-delivered#discover`
- **资源绑定** `designDraftRequestId` 来自 `capture_11_0`
- **请求示例** `version` = `"V1"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-major-revision`
- **详情读取** `GET /design-draft-confirmations/{designDraftConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-10T15:00:00+08:00"` · `$["id"]` = `"redesign-draft-delivered"` · `$["version"]` = `"V1"`

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2--interaction-af3e09c090eb8083ca00a8db9c561f94f4af2263ffdf1f23b42ba4f672c43326--d9913c16a4ac004f5104cb8db94c22183d2cf45f188401e8f7f2a082f84455cf"></a>

#### `story.redesign-review` / `story.redesign-draft#draft-delivered`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationDesignDraft` · `POST /design-draft-requests/{designDraftRequestId}/design-drafts`
- **入口资格** 从 `story.redesign-draft#draft-delivered#discover` 提供的当前关系 `ev:confirm-design-draft` 进入
- **场景前置** `story.redesign-draft#draft-request` · `story.redesign-draft#draft-delivered#discover`
- **资源绑定** `designDraftRequestId` 来自 `capture_11_0`
- **请求示例** `version` = `"V1"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-major-revision`
- **详情读取** `GET /design-draft-confirmations/{designDraftConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-10T15:00:00+08:00"` · `$["id"]` = `"redesign-draft-delivered"` · `$["version"]` = `"V1"`

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2--interaction-d07011b8591a4db65d61230f5aa8f132349afd2e3d256ec2794861c7e8ee5622"></a>

### 12 月 10 日，设计方按《设计稿交付要求》将首页和产品页的首稿交给委托客户。双方在《设计稿送审记录》中把这份稿件记为 V1。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-draft#draft-request` · `story.redesign-draft#draft-delivered#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ca4b33202c22763e06c7653ca513dd4e89315a87e578e6d3dcb3bf489e0f4f0c) · [前端对接](tasks.md#implementation-task-e26e349496b4eb2c3e3aa3359c31139329dccbc6bf321c4b013c96ea383b638a) · [HTTP 验收](tasks.md#implementation-task-aa74643b7ccd928fec0dcf8cc4e17386a05d0238a01b0ab4eb23cef500b3b0bd)
- **输入责任** `version` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `5331453d-6bc6-57ab-8537-f954580e57a5` · `5331453d-6bc6-57ab-8537-f954580e57a5.id` · `5331453d-6bc6-57ab-8537-f954580e57a5.confirmed_at` · `5331453d-6bc6-57ab-8537-f954580e57a5.version`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/version` · 停止当前操作

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2--interaction-d07011b8591a4db65d61230f5aa8f132349afd2e3d256ec2794861c7e8ee5622--14a9c2032c9bb963de236ebb7ea6674a82cc4e796500c4bd66995ce22be400a8"></a>

#### `read.context-website-redesign-298b5e3cb1cf` / `story.redesign-draft#draft-delivered`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationDesignDraft` · `POST /design-draft-requests/{designDraftRequestId}/design-drafts`
- **入口资格** 从 `story.redesign-draft#draft-delivered#discover` 提供的当前关系 `ev:confirm-design-draft` 进入
- **场景前置** `story.redesign-draft#draft-request` · `story.redesign-draft#draft-delivered#discover`
- **资源绑定** `designDraftRequestId` 来自 `story.redesign-draft_capture_11_0`
- **请求示例** `version` = `"V1"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-major-revision`
- **详情读取** `GET /design-draft-confirmations/{designDraftConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-10T15:00:00+08:00"` · `$["id"]` = `"redesign-draft-delivered"` · `$["version"]` = `"V1"`

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2--interaction-d07011b8591a4db65d61230f5aa8f132349afd2e3d256ec2794861c7e8ee5622--7181e3e4cc33f60ebe7b30720f652de370b737c931d5d92c546353dfee8c769d"></a>

#### `story.redesign-draft#draft-delivered`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationDesignDraft` · `POST /design-draft-requests/{designDraftRequestId}/design-drafts`
- **入口资格** 从 `story.redesign-draft#draft-delivered#discover` 提供的当前关系 `ev:confirm-design-draft` 进入
- **场景前置** `story.redesign-draft#draft-request` · `story.redesign-draft#draft-delivered#discover`
- **资源绑定** `designDraftRequestId` 来自 `capture_11_0`
- **请求示例** `version` = `"V1"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-major-revision`
- **详情读取** `GET /design-draft-confirmations/{designDraftConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-10T15:00:00+08:00"` · `$["id"]` = `"redesign-draft-delivered"` · `$["version"]` = `"V1"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 422` `input.invalid` `/version`

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2--interaction-d51e7f455c8c491408a019e66bd2dccf2e8d8ceeb18b1299b889dc8ba4a469d1"></a>

### 12 月 10 日，设计方按《设计稿交付要求》将首页和产品页的首稿交给委托客户。双方在《设计稿送审记录》中把这份稿件记为 V1。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-draft#draft-request` · `story.redesign-draft#draft-delivered#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ca4b33202c22763e06c7653ca513dd4e89315a87e578e6d3dcb3bf489e0f4f0c) · [前端对接](tasks.md#implementation-task-e26e349496b4eb2c3e3aa3359c31139329dccbc6bf321c4b013c96ea383b638a) · [HTTP 验收](tasks.md#implementation-task-aa74643b7ccd928fec0dcf8cc4e17386a05d0238a01b0ab4eb23cef500b3b0bd)
- **输入责任** `version` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `5331453d-6bc6-57ab-8537-f954580e57a5` · `5331453d-6bc6-57ab-8537-f954580e57a5.id` · `5331453d-6bc6-57ab-8537-f954580e57a5.confirmed_at` · `5331453d-6bc6-57ab-8537-f954580e57a5.version`

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2--interaction-d51e7f455c8c491408a019e66bd2dccf2e8d8ceeb18b1299b889dc8ba4a469d1--b26db6a4ccf0a7cca395f4b95316f66183c08485717e699e44e20ef0b02ada9d"></a>

#### `journey.redesign` / `story.redesign-draft#draft-delivered`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationDesignDraft` · `POST /design-draft-requests/{designDraftRequestId}/design-drafts`
- **入口资格** 从 `story.redesign-draft#draft-delivered#discover` 提供的当前关系 `ev:confirm-design-draft` 进入
- **场景前置** `story.redesign-draft#draft-request` · `story.redesign-draft#draft-delivered#discover`
- **资源绑定** `designDraftRequestId` 来自 `capture_11_0`
- **请求示例** `version` = `"V1"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-major-revision`
- **详情读取** `GET /design-draft-confirmations/{designDraftConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-10T15:00:00+08:00"` · `$["id"]` = `"redesign-draft-delivered"` · `$["version"]` = `"V1"`

<a id="cap-write-route-confirm-5331453d-6bc6-57ab-8-3b87c79d5917809c9eb6d048d8f63b7d6b773f49555b4472d6146c3488d9b7d2--interaction-d51e7f455c8c491408a019e66bd2dccf2e8d8ceeb18b1299b889dc8ba4a469d1--be1459c9036958b92f5640a1a2d07834c0db6ce5bd5a29e3fd3eb0fc0742d6f0"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-draft#draft-delivered`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationDesignDraft` · `POST /design-draft-requests/{designDraftRequestId}/design-drafts`
- **入口资格** 从 `story.redesign-draft#draft-delivered#discover` 提供的当前关系 `ev:confirm-design-draft` 进入
- **场景前置** `story.redesign-draft#draft-request` · `story.redesign-draft#draft-delivered#discover`
- **资源绑定** `designDraftRequestId` 来自 `journey.redesign_capture_11_0`
- **请求示例** `version` = `"V1"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-major-revision`
- **详情读取** `GET /design-draft-confirmations/{designDraftConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-10T15:00:00+08:00"` · `$["id"]` = `"redesign-draft-delivered"` · `$["version"]` = `"V1"`

<a id="cap-write-route-confirm-6a5ca6d2-e693-56a2-a-8dcb2c709183312036c0f084b32d5aee52a1bca3b85283c84f89e43b5582cdcc"></a>

## [登记源文件交付记录](slices/cap-write-route-confirm-6a5ca6d2-e693-56a2-a-8dcb2c709183312036c0f084b32d5aee52a1bca3b85283c84f89e43b5582cdcc.json)

<a id="cap-write-route-confirm-6a5ca6d2-e693-56a2-a-8dcb2c709183312036c0f084b32d5aee52a1bca3b85283c84f89e43b5582cdcc--interaction-5d7baf73c8cde82d66f59f6da7686d6f6c1c6149efcb47c2db4734162040bb4b"></a>

### 设计方按《源文件交付要求》交付可编辑的首页和产品页设计文件。双方核对《源文件交付记录》，清单包含首页和产品页的 V3 文件各一份。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-files#files-request` · `story.redesign-files#files-delivered#discover`
- **关联任务** [服务端](tasks.md#implementation-task-cca2edaa276057c705068c01ebec27cec21dc205247b54ac199e7fd48b554a22) · [前端对接](tasks.md#implementation-task-f14e3155ac23e1e81f8861fd1bc541b9552c283153c6993b53047f4ecf7946cc) · [HTTP 验收](tasks.md#implementation-task-09b41a4775f705d9eb7e84af15f500774b0d0ea16acb9cc32512840024fdaec9)
- **输入责任** `file_manifest` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `6a5ca6d2-e693-56a2-a9be-3be872055036` · `6a5ca6d2-e693-56a2-a9be-3be872055036.id` · `6a5ca6d2-e693-56a2-a9be-3be872055036.confirmed_at` · `6a5ca6d2-e693-56a2-a9be-3be872055036.file_manifest`

<a id="cap-write-route-confirm-6a5ca6d2-e693-56a2-a-8dcb2c709183312036c0f084b32d5aee52a1bca3b85283c84f89e43b5582cdcc--interaction-5d7baf73c8cde82d66f59f6da7686d6f6c1c6149efcb47c2db4734162040bb4b--e4890e84819adffb3dab804c5770cd3e1ecd0ff62d473e9fe78f7c4cf4a6cf97"></a>

#### `journey.redesign` / `story.redesign-files#files-delivered`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationSourceFile` · `POST /source-file-requests/{sourceFileRequestId}/source-files`
- **入口资格** 从 `story.redesign-files#files-delivered#discover` 提供的当前关系 `ev:confirm-source-file` 进入
- **场景前置** `story.redesign-files#files-request` · `story.redesign-files#files-delivered#discover`
- **资源绑定** `sourceFileRequestId` 来自 `capture_33_0`
- **请求示例** `file_manifest` = `"首页-V3.fig、产品页-V3.fig"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /source-file-confirmations/{sourceFileConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-14T09:00:00+08:00"` · `$["file_manifest"]` = `"首页-V3.fig、产品页-V3.fig"` · `$["id"]` = `"redesign-files-delivered"`

<a id="cap-write-route-confirm-6a5ca6d2-e693-56a2-a-8dcb2c709183312036c0f084b32d5aee52a1bca3b85283c84f89e43b5582cdcc--interaction-5d7baf73c8cde82d66f59f6da7686d6f6c1c6149efcb47c2db4734162040bb4b--262e8fa0b80dc98d10f4a2990ced387d58c932e1ebdca9033cc9ff0ed94bb198"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-files#files-delivered`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationSourceFile` · `POST /source-file-requests/{sourceFileRequestId}/source-files`
- **入口资格** 从 `story.redesign-files#files-delivered#discover` 提供的当前关系 `ev:confirm-source-file` 进入
- **场景前置** `story.redesign-files#files-request` · `story.redesign-files#files-delivered#discover`
- **资源绑定** `sourceFileRequestId` 来自 `journey.redesign_capture_33_0`
- **请求示例** `file_manifest` = `"首页-V3.fig、产品页-V3.fig"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /source-file-confirmations/{sourceFileConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-14T09:00:00+08:00"` · `$["file_manifest"]` = `"首页-V3.fig、产品页-V3.fig"` · `$["id"]` = `"redesign-files-delivered"`

<a id="cap-write-route-confirm-6a5ca6d2-e693-56a2-a-8dcb2c709183312036c0f084b32d5aee52a1bca3b85283c84f89e43b5582cdcc--interaction-8de059188dc0502a0f6b65cd724c10e8106eda54d6b5619fdaf4ed6b803e199d"></a>

### 设计方按《源文件交付要求》交付可编辑的首页和产品页设计文件。双方核对《源文件交付记录》，清单包含首页和产品页的 V3 文件各一份。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-files#files-request` · `story.redesign-files#files-delivered#discover`
- **关联任务** [服务端](tasks.md#implementation-task-cca2edaa276057c705068c01ebec27cec21dc205247b54ac199e7fd48b554a22) · [前端对接](tasks.md#implementation-task-f14e3155ac23e1e81f8861fd1bc541b9552c283153c6993b53047f4ecf7946cc) · [HTTP 验收](tasks.md#implementation-task-09b41a4775f705d9eb7e84af15f500774b0d0ea16acb9cc32512840024fdaec9)
- **输入责任** `file_manifest` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `6a5ca6d2-e693-56a2-a9be-3be872055036` · `6a5ca6d2-e693-56a2-a9be-3be872055036.id` · `6a5ca6d2-e693-56a2-a9be-3be872055036.confirmed_at` · `6a5ca6d2-e693-56a2-a9be-3be872055036.file_manifest`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/file_manifest` · 停止当前操作

<a id="cap-write-route-confirm-6a5ca6d2-e693-56a2-a-8dcb2c709183312036c0f084b32d5aee52a1bca3b85283c84f89e43b5582cdcc--interaction-8de059188dc0502a0f6b65cd724c10e8106eda54d6b5619fdaf4ed6b803e199d--9f77f44bf07b71ff6b57b9f2b87d6bea8474950c0860642a1c7ec4294d450202"></a>

#### `story.redesign-files#files-delivered`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationSourceFile` · `POST /source-file-requests/{sourceFileRequestId}/source-files`
- **入口资格** 从 `story.redesign-files#files-delivered#discover` 提供的当前关系 `ev:confirm-source-file` 进入
- **场景前置** `story.redesign-files#files-request` · `story.redesign-files#files-delivered#discover`
- **资源绑定** `sourceFileRequestId` 来自 `capture_33_0`
- **请求示例** `file_manifest` = `"首页-V3.fig、产品页-V3.fig"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /source-file-confirmations/{sourceFileConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-14T09:00:00+08:00"` · `$["file_manifest"]` = `"首页-V3.fig、产品页-V3.fig"` · `$["id"]` = `"redesign-files-delivered"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 422` `input.invalid` `/file_manifest`

<a id="cap-write-route-confirm-841a22bc-b3ee-5da9-b-ff20f3e68e54e16b5330f7c6524fdc41d3a1751b96ca5f81557e5c3f7a503158"></a>

## [登记尾款到账凭证](slices/cap-write-route-confirm-841a22bc-b3ee-5da9-b-ff20f3e68e54e16b5330f7c6524fdc41d3a1751b96ca5f81557e5c3f7a503158.json)

<a id="cap-write-route-confirm-841a22bc-b3ee-5da9-b-ff20f3e68e54e16b5330f7c6524fdc41d3a1751b96ca5f81557e5c3f7a503158--interaction-0979b0c4e37760243f6f28676136f43d45c1f351f6200bd151f35b6d6a8cd0f8"></a>

### 委托客户按《尾款结算单》付清余款。设计方核对《尾款到账凭证》，12 月 13 日 12 时实收 1 万元。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-balance#balance-request` · `story.redesign-balance#balance-received#discover`
- **关联任务** [服务端](tasks.md#implementation-task-914125ebfa4078f526aaabcd3268a8a4d30c38d6e8dd680bc47300fe8f4da938) · [前端对接](tasks.md#implementation-task-a5dae3fe8c959a6a749f05bc4f064a613f639405b64eb62a07b14d5de5591651) · [HTTP 验收](tasks.md#implementation-task-0ccf4fb44b35bf1dcfd372ee93bdb2d93e5dcd666807a03c9d8f0e7d6ad79ebb)
- **输入责任** `received_fen` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `841a22bc-b3ee-5da9-b32c-095652d5f3f3` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.id` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.confirmed_at` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.received_fen`

<a id="cap-write-route-confirm-841a22bc-b3ee-5da9-b-ff20f3e68e54e16b5330f7c6524fdc41d3a1751b96ca5f81557e5c3f7a503158--interaction-0979b0c4e37760243f6f28676136f43d45c1f351f6200bd151f35b6d6a8cd0f8--9e6fbdff6dd592537f557e9bdf3bddee4e677176d78e0f15554a0ee050cad99a"></a>

#### `journey.redesign` / `story.redesign-balance#balance-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationBalance` · `POST /balance-requests/{balanceRequestId}/balances`
- **入口资格** 从 `story.redesign-balance#balance-received#discover` 提供的当前关系 `ev:confirm-balance` 进入
- **场景前置** `story.redesign-balance#balance-request` · `story.redesign-balance#balance-received#discover`
- **资源绑定** `balanceRequestId` 来自 `capture_29_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-source-file`
- **详情读取** `GET /balance-confirmations/{balanceConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-13T12:00:00+08:00"` · `$["id"]` = `"redesign-balance-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-841a22bc-b3ee-5da9-b-ff20f3e68e54e16b5330f7c6524fdc41d3a1751b96ca5f81557e5c3f7a503158--interaction-0979b0c4e37760243f6f28676136f43d45c1f351f6200bd151f35b6d6a8cd0f8--9433103390be90e951c00e9c2ba9b78562d0b4786f64859cdfe8db467580ef49"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-balance#balance-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationBalance` · `POST /balance-requests/{balanceRequestId}/balances`
- **入口资格** 从 `story.redesign-balance#balance-received#discover` 提供的当前关系 `ev:confirm-balance` 进入
- **场景前置** `story.redesign-balance#balance-request` · `story.redesign-balance#balance-received#discover`
- **资源绑定** `balanceRequestId` 来自 `journey.redesign_capture_29_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-source-file`
- **详情读取** `GET /balance-confirmations/{balanceConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-13T12:00:00+08:00"` · `$["id"]` = `"redesign-balance-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-841a22bc-b3ee-5da9-b-ff20f3e68e54e16b5330f7c6524fdc41d3a1751b96ca5f81557e5c3f7a503158--interaction-7892826a5f69bde032f864f6b028f14c758a7dc331d2e2c35d498f2f372e6479"></a>

### 委托客户按《尾款结算单》付清余款。设计方核对《尾款到账凭证》，12 月 13 日 12 时实收 1 万元。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-balance#balance-request` · `story.redesign-balance#balance-received#discover`
- **关联任务** [服务端](tasks.md#implementation-task-914125ebfa4078f526aaabcd3268a8a4d30c38d6e8dd680bc47300fe8f4da938) · [前端对接](tasks.md#implementation-task-a5dae3fe8c959a6a749f05bc4f064a613f639405b64eb62a07b14d5de5591651) · [HTTP 验收](tasks.md#implementation-task-0ccf4fb44b35bf1dcfd372ee93bdb2d93e5dcd666807a03c9d8f0e7d6ad79ebb)
- **输入责任** `received_fen` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `841a22bc-b3ee-5da9-b32c-095652d5f3f3` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.id` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.confirmed_at` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.received_fen`

<a id="cap-write-route-confirm-841a22bc-b3ee-5da9-b-ff20f3e68e54e16b5330f7c6524fdc41d3a1751b96ca5f81557e5c3f7a503158--interaction-7892826a5f69bde032f864f6b028f14c758a7dc331d2e2c35d498f2f372e6479--2b739ab308585d551ed1910081975410703ad5c8e0128e7f29cb36ccc383514e"></a>

#### `story.redesign-files` / `story.redesign-balance#balance-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationBalance` · `POST /balance-requests/{balanceRequestId}/balances`
- **入口资格** 从 `story.redesign-balance#balance-received#discover` 提供的当前关系 `ev:confirm-balance` 进入
- **场景前置** `story.redesign-balance#balance-request` · `story.redesign-balance#balance-received#discover`
- **资源绑定** `balanceRequestId` 来自 `capture_29_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-source-file`
- **详情读取** `GET /balance-confirmations/{balanceConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-13T12:00:00+08:00"` · `$["id"]` = `"redesign-balance-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-841a22bc-b3ee-5da9-b-ff20f3e68e54e16b5330f7c6524fdc41d3a1751b96ca5f81557e5c3f7a503158--interaction-dea12f9ec380fbcc880fcbbb7005bcb3c52add2e137132cf72f4b5f975691e0b"></a>

### 委托客户按《尾款结算单》付清余款。设计方核对《尾款到账凭证》，12 月 13 日 12 时实收 1 万元。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-balance#balance-request` · `story.redesign-balance#balance-received#discover`
- **关联任务** [服务端](tasks.md#implementation-task-914125ebfa4078f526aaabcd3268a8a4d30c38d6e8dd680bc47300fe8f4da938) · [前端对接](tasks.md#implementation-task-a5dae3fe8c959a6a749f05bc4f064a613f639405b64eb62a07b14d5de5591651) · [HTTP 验收](tasks.md#implementation-task-0ccf4fb44b35bf1dcfd372ee93bdb2d93e5dcd666807a03c9d8f0e7d6ad79ebb)
- **输入责任** `received_fen` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `841a22bc-b3ee-5da9-b32c-095652d5f3f3` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.id` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.confirmed_at` · `841a22bc-b3ee-5da9-b32c-095652d5f3f3.received_fen`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/received_fen` · 停止当前操作

<a id="cap-write-route-confirm-841a22bc-b3ee-5da9-b-ff20f3e68e54e16b5330f7c6524fdc41d3a1751b96ca5f81557e5c3f7a503158--interaction-dea12f9ec380fbcc880fcbbb7005bcb3c52add2e137132cf72f4b5f975691e0b--d8081957f07480364b8df10d86115a4a876982105e15273c7330d11e86c7b93f"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-balance#balance-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationBalance` · `POST /balance-requests/{balanceRequestId}/balances`
- **入口资格** 从 `story.redesign-balance#balance-received#discover` 提供的当前关系 `ev:confirm-balance` 进入
- **场景前置** `story.redesign-balance#balance-request` · `story.redesign-balance#balance-received#discover`
- **资源绑定** `balanceRequestId` 来自 `story.redesign-balance_capture_29_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-source-file`
- **详情读取** `GET /balance-confirmations/{balanceConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-13T12:00:00+08:00"` · `$["id"]` = `"redesign-balance-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-841a22bc-b3ee-5da9-b-ff20f3e68e54e16b5330f7c6524fdc41d3a1751b96ca5f81557e5c3f7a503158--interaction-dea12f9ec380fbcc880fcbbb7005bcb3c52add2e137132cf72f4b5f975691e0b--fd0fb35a93a110a602cd2976452c115f326b94a47d90c17c5789b31599dd9738"></a>

#### `story.redesign-balance#balance-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationBalance` · `POST /balance-requests/{balanceRequestId}/balances`
- **入口资格** 从 `story.redesign-balance#balance-received#discover` 提供的当前关系 `ev:confirm-balance` 进入
- **场景前置** `story.redesign-balance#balance-request` · `story.redesign-balance#balance-received#discover`
- **资源绑定** `balanceRequestId` 来自 `capture_29_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-source-file`
- **详情读取** `GET /balance-confirmations/{balanceConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-13T12:00:00+08:00"` · `$["id"]` = `"redesign-balance-received"` · `$["received_fen"]` = `1000000`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 422` `input.invalid` `/received_fen`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf"></a>

## [登记定金到账凭证](slices/cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf.json)

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-436128be1f276cdb66ad26645c483be0e3c0547c0c976cc7b8cb4bee8cce43ba"></a>

### 模拟演练中，委托客户按照《定金付款通知》向设计方支付定金，并提供《定金到账凭证》。12月3日11时，设计方核对入账记录，实收10,000元，定金已付清。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **关联任务** [服务端](tasks.md#implementation-task-7f7670aefeffc187ea25bb635d4b3712bac1b10c6c0e9d42598403ee1ee566d4) · [前端对接](tasks.md#implementation-task-3419516046446470730c55fd4697b8bf3538bb22f9128dca5448b597c2868ba9) · [HTTP 验收](tasks.md#implementation-task-d2292039d0a5ed26f9dacefced87d757ac89c5f8a4799688adc8a9e3840c91f2)
- **输入责任** `received_fen` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.id` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.confirmed_at` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.received_fen`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-436128be1f276cdb66ad26645c483be0e3c0547c0c976cc7b8cb4bee8cce43ba--a1606815830ae77391667ac04978a59a01a377e0976e66552b72843db02f2bb1"></a>

#### `journey.redesign` / `story.redesign-deposit#deposit-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationDeposit` · `POST /deposit-requests/{depositRequestId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-received#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **资源绑定** `depositRequestId` 来自 `capture_7_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-design-draft`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /deposit-confirmations/{depositConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-03T11:00:00+08:00"` · `$["id"]` = `"redesign-deposit-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-436128be1f276cdb66ad26645c483be0e3c0547c0c976cc7b8cb4bee8cce43ba--cae0a39f06f681c52f65c4944a8c0cde17f9e2226342e273a921b0ba74e9f34f"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-deposit#deposit-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationDeposit` · `POST /deposit-requests/{depositRequestId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-received#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **资源绑定** `depositRequestId` 来自 `journey.redesign_capture_7_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-design-draft`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /deposit-confirmations/{depositConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-03T11:00:00+08:00"` · `$["id"]` = `"redesign-deposit-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-85690501e5d7de7958f1aa64ccc61d3a98d7517f281a7b8bdac061cd350faff3"></a>

### 模拟演练中，委托客户按照《定金付款通知》向设计方支付定金，并提供《定金到账凭证》。12月3日11时，设计方核对入账记录，实收10,000元，定金已付清。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **关联任务** [服务端](tasks.md#implementation-task-7f7670aefeffc187ea25bb635d4b3712bac1b10c6c0e9d42598403ee1ee566d4) · [前端对接](tasks.md#implementation-task-3419516046446470730c55fd4697b8bf3538bb22f9128dca5448b597c2868ba9) · [HTTP 验收](tasks.md#implementation-task-d2292039d0a5ed26f9dacefced87d757ac89c5f8a4799688adc8a9e3840c91f2)
- **输入责任** `received_fen` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.id` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.confirmed_at` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.received_fen`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/received_fen` · 停止当前操作

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-85690501e5d7de7958f1aa64ccc61d3a98d7517f281a7b8bdac061cd350faff3--723e9d95334850b829172e2de1fc092bb697bf120503eb5de63c18afa6641a6f"></a>

#### `read.context-redesign-quote-c3ebd96ba7f1` / `story.redesign-deposit#deposit-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationDeposit` · `POST /deposit-requests/{depositRequestId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-received#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **资源绑定** `depositRequestId` 来自 `story.redesign-deposit_capture_7_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-design-draft`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /deposit-confirmations/{depositConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-03T11:00:00+08:00"` · `$["id"]` = `"redesign-deposit-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-85690501e5d7de7958f1aa64ccc61d3a98d7517f281a7b8bdac061cd350faff3--ae5c9da65848a7d5a6d4ac67f446dacac204ac02da31b879c92975742b5455b2"></a>

#### `read.context-website-redesign-c3ebd96ba7f1` / `story.redesign-deposit#deposit-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationDeposit` · `POST /deposit-requests/{depositRequestId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-received#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **资源绑定** `depositRequestId` 来自 `story.redesign-deposit_capture_7_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-design-draft`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /deposit-confirmations/{depositConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-03T11:00:00+08:00"` · `$["id"]` = `"redesign-deposit-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-85690501e5d7de7958f1aa64ccc61d3a98d7517f281a7b8bdac061cd350faff3--8e3c744143099fded6b76c94812ec722d75ed8e6a35f119c483a0d3f9f6a1079"></a>

#### `story.redesign-deposit#deposit-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationDeposit` · `POST /deposit-requests/{depositRequestId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-received#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **资源绑定** `depositRequestId` 来自 `capture_7_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-design-draft`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /deposit-confirmations/{depositConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-03T11:00:00+08:00"` · `$["id"]` = `"redesign-deposit-received"` · `$["received_fen"]` = `1000000`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 422` `input.invalid` `/received_fen`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-8a734dda2b62d474abb8044c3fe81bd811a763f544d4bdb386758d8c6587cc51"></a>

### 模拟演练中，委托客户按照《定金付款通知》向设计方支付定金，并提供《定金到账凭证》。12月3日11时，设计方核对入账记录，实收10,000元，定金已付清。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **关联任务** [服务端](tasks.md#implementation-task-7f7670aefeffc187ea25bb635d4b3712bac1b10c6c0e9d42598403ee1ee566d4) · [前端对接](tasks.md#implementation-task-3419516046446470730c55fd4697b8bf3538bb22f9128dca5448b597c2868ba9) · [HTTP 验收](tasks.md#implementation-task-d2292039d0a5ed26f9dacefced87d757ac89c5f8a4799688adc8a9e3840c91f2)
- **输入责任** `received_fen` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.id` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.confirmed_at` · `932ffdf1-f46d-5a8a-9664-c0aed7d5e4eb.received_fen`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-8a734dda2b62d474abb8044c3fe81bd811a763f544d4bdb386758d8c6587cc51--fa8e51414d03b0adbc4f9b509b3886644135915176197563ae43a756c6b43935"></a>

#### `read.context-website-redesign-298b5e3cb1cf` / `story.redesign-deposit#deposit-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationDeposit` · `POST /deposit-requests/{depositRequestId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-received#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **资源绑定** `depositRequestId` 来自 `story.redesign-draft_capture_7_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-design-draft`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /deposit-confirmations/{depositConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-03T11:00:00+08:00"` · `$["id"]` = `"redesign-deposit-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-8a734dda2b62d474abb8044c3fe81bd811a763f544d4bdb386758d8c6587cc51--bbdb9815c15e4bab4c7ddcb851fac3a02da50d28bcc17e713bb16303c2f831b3"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-deposit#deposit-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationDeposit` · `POST /deposit-requests/{depositRequestId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-received#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **资源绑定** `depositRequestId` 来自 `story.redesign-balance_capture_7_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-design-draft`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /deposit-confirmations/{depositConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-03T11:00:00+08:00"` · `$["id"]` = `"redesign-deposit-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-8a734dda2b62d474abb8044c3fe81bd811a763f544d4bdb386758d8c6587cc51--f4553654449e814207256a60c61b975324a0b8b6af112bda03d6d0b1dfbf06a3"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-deposit#deposit-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationDeposit` · `POST /deposit-requests/{depositRequestId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-received#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **资源绑定** `depositRequestId` 来自 `story.redesign-review_capture_7_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-design-draft`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /deposit-confirmations/{depositConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-03T11:00:00+08:00"` · `$["id"]` = `"redesign-deposit-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-8a734dda2b62d474abb8044c3fe81bd811a763f544d4bdb386758d8c6587cc51--61b19289d01ba02a335ff671f79c6c9b64fc9006571e7f5c5138c4cbb3f7c056"></a>

#### `story.redesign-balance` / `story.redesign-deposit#deposit-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationDeposit` · `POST /deposit-requests/{depositRequestId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-received#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **资源绑定** `depositRequestId` 来自 `capture_7_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-design-draft`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /deposit-confirmations/{depositConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-03T11:00:00+08:00"` · `$["id"]` = `"redesign-deposit-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-8a734dda2b62d474abb8044c3fe81bd811a763f544d4bdb386758d8c6587cc51--408cdbbc4ca5949feea3f83d17b704aef2d848e8910f05c5688ee1b180f8e0b1"></a>

#### `story.redesign-draft` / `story.redesign-deposit#deposit-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationDeposit` · `POST /deposit-requests/{depositRequestId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-received#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **资源绑定** `depositRequestId` 来自 `capture_7_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-design-draft`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /deposit-confirmations/{depositConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-03T11:00:00+08:00"` · `$["id"]` = `"redesign-deposit-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-8a734dda2b62d474abb8044c3fe81bd811a763f544d4bdb386758d8c6587cc51--7b2dc4cc64ed6e8ea9b012a9549a7ccbfdd9b62c1c98d86c4f7f20b3079ff1d7"></a>

#### `story.redesign-files` / `story.redesign-deposit#deposit-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationDeposit` · `POST /deposit-requests/{depositRequestId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-received#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **资源绑定** `depositRequestId` 来自 `capture_7_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-design-draft`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /deposit-confirmations/{depositConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-03T11:00:00+08:00"` · `$["id"]` = `"redesign-deposit-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-932ffdf1-f46d-5a8a-9-bcef123ba3364ee52e8ff2bff9481b6e3f54d25a4b35ea03c3e2b721ebdfdccf--interaction-8a734dda2b62d474abb8044c3fe81bd811a763f544d4bdb386758d8c6587cc51--58baccd16cef183d78eac0e29237f4848d19b1216fbfac6ba1d47001845fb865"></a>

#### `story.redesign-review` / `story.redesign-deposit#deposit-received`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationDeposit` · `POST /deposit-requests/{depositRequestId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-received#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `story.redesign-deposit#deposit-request` · `story.redesign-deposit#deposit-received#discover`
- **资源绑定** `depositRequestId` 来自 `capture_7_0`
- **请求示例** `received_fen` = `1000000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-design-draft`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /deposit-confirmations/{depositConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-03T11:00:00+08:00"` · `$["id"]` = `"redesign-deposit-received"` · `$["received_fen"]` = `1000000`

<a id="cap-write-route-confirm-a1444efa-c567-5cf8-9-b466f6372e16f6b01b961fcc9098e13e792d62a6543a9df0791d8fa374ff5f1a"></a>

## [登记客户定稿确认单](slices/cap-write-route-confirm-a1444efa-c567-5cf8-9-b466f6372e16f6b01b961fcc9098e13e792d62a6543a9df0791d8fa374ff5f1a.json)

<a id="cap-write-route-confirm-a1444efa-c567-5cf8-9-b466f6372e16f6b01b961fcc9098e13e792d62a6543a9df0791d8fa374ff5f1a--interaction-166c305bb3f4d953f123336a3b9bd2d48087d3b6c852b7e908078a9e125b9870"></a>

### 委托客户核对《定稿确认请求》中的首页和产品页，确认 V3 可以定稿。12 月 12 日 17 时，客户向设计方出具《客户定稿确认单》。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#approval-request` · `story.redesign-review#approved#discover`
- **关联任务** [服务端](tasks.md#implementation-task-e1b944c18ae5475baafe1dd847e3af60d3acd0f904bee633f45dc2495f0f5679) · [前端对接](tasks.md#implementation-task-b18baea851af8d473bcd2519738097468ae2ff4f8e9570e7b572ac4279f1b5f0) · [HTTP 验收](tasks.md#implementation-task-40002b4f039da44030909108ee9bf1007ed9b1c20d84aab98510c76f635a51cf)
- **输入责任** `approved_version` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `a1444efa-c567-5cf8-928a-0c8629491685` · `a1444efa-c567-5cf8-928a-0c8629491685.id` · `a1444efa-c567-5cf8-928a-0c8629491685.confirmed_at` · `a1444efa-c567-5cf8-928a-0c8629491685.approved_version`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/approved_version` · 停止当前操作

<a id="cap-write-route-confirm-a1444efa-c567-5cf8-9-b466f6372e16f6b01b961fcc9098e13e792d62a6543a9df0791d8fa374ff5f1a--interaction-166c305bb3f4d953f123336a3b9bd2d48087d3b6c852b7e908078a9e125b9870--ae1306ff265eac4810c54d58b0f575bbdfef4b2f0d8f0537ee1cc9ad188b7092"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-review#approved`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationFinalApproval` · `POST /final-approval-requests/{finalApprovalRequestId}/final-approvals`
- **入口资格** 从 `story.redesign-review#approved#discover` 提供的当前关系 `ev:confirm-final-approval` 进入
- **场景前置** `story.redesign-review#approval-request` · `story.redesign-review#approved#discover`
- **资源绑定** `finalApprovalRequestId` 来自 `story.redesign-review_capture_24_0`
- **请求示例** `approved_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /final-approval-confirmations/{finalApprovalConfirmationId}`
- **可读取的响应事实** `$["approved_version"]` = `"V3"` · `$["confirmed_at"]` = `"2026-12-12T17:00:00+08:00"` · `$["id"]` = `"redesign-approved"`

<a id="cap-write-route-confirm-a1444efa-c567-5cf8-9-b466f6372e16f6b01b961fcc9098e13e792d62a6543a9df0791d8fa374ff5f1a--interaction-166c305bb3f4d953f123336a3b9bd2d48087d3b6c852b7e908078a9e125b9870--8517dec07bc96cc86e05b8352da714134e6ae7605b48867bb051243908b87a27"></a>

#### `story.redesign-review#approved`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationFinalApproval` · `POST /final-approval-requests/{finalApprovalRequestId}/final-approvals`
- **入口资格** 从 `story.redesign-review#approved#discover` 提供的当前关系 `ev:confirm-final-approval` 进入
- **场景前置** `story.redesign-review#approval-request` · `story.redesign-review#approved#discover`
- **资源绑定** `finalApprovalRequestId` 来自 `capture_24_0`
- **请求示例** `approved_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /final-approval-confirmations/{finalApprovalConfirmationId}`
- **可读取的响应事实** `$["approved_version"]` = `"V3"` · `$["confirmed_at"]` = `"2026-12-12T17:00:00+08:00"` · `$["id"]` = `"redesign-approved"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 422` `input.invalid` `/approved_version`

<a id="cap-write-route-confirm-a1444efa-c567-5cf8-9-b466f6372e16f6b01b961fcc9098e13e792d62a6543a9df0791d8fa374ff5f1a--interaction-1d5ef6223443c8720ec4f9b489f50797b5816d5161ca46c3049285633ecd32ce"></a>

### 委托客户核对《定稿确认请求》中的首页和产品页，确认 V3 可以定稿。12 月 12 日 17 时，客户向设计方出具《客户定稿确认单》。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#approval-request` · `story.redesign-review#approved#discover`
- **关联任务** [服务端](tasks.md#implementation-task-e1b944c18ae5475baafe1dd847e3af60d3acd0f904bee633f45dc2495f0f5679) · [前端对接](tasks.md#implementation-task-b18baea851af8d473bcd2519738097468ae2ff4f8e9570e7b572ac4279f1b5f0) · [HTTP 验收](tasks.md#implementation-task-40002b4f039da44030909108ee9bf1007ed9b1c20d84aab98510c76f635a51cf)
- **输入责任** `approved_version` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `a1444efa-c567-5cf8-928a-0c8629491685` · `a1444efa-c567-5cf8-928a-0c8629491685.id` · `a1444efa-c567-5cf8-928a-0c8629491685.confirmed_at` · `a1444efa-c567-5cf8-928a-0c8629491685.approved_version`

<a id="cap-write-route-confirm-a1444efa-c567-5cf8-9-b466f6372e16f6b01b961fcc9098e13e792d62a6543a9df0791d8fa374ff5f1a--interaction-1d5ef6223443c8720ec4f9b489f50797b5816d5161ca46c3049285633ecd32ce--c6043b1e9779476a58f6e956b8ad6cc83b012f4115ea669190d8d7d4c1024bf7"></a>

#### `journey.redesign` / `story.redesign-review#approved`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationFinalApproval` · `POST /final-approval-requests/{finalApprovalRequestId}/final-approvals`
- **入口资格** 从 `story.redesign-review#approved#discover` 提供的当前关系 `ev:confirm-final-approval` 进入
- **场景前置** `story.redesign-review#approval-request` · `story.redesign-review#approved#discover`
- **资源绑定** `finalApprovalRequestId` 来自 `capture_24_0`
- **请求示例** `approved_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /final-approval-confirmations/{finalApprovalConfirmationId}`
- **可读取的响应事实** `$["approved_version"]` = `"V3"` · `$["confirmed_at"]` = `"2026-12-12T17:00:00+08:00"` · `$["id"]` = `"redesign-approved"`

<a id="cap-write-route-confirm-a1444efa-c567-5cf8-9-b466f6372e16f6b01b961fcc9098e13e792d62a6543a9df0791d8fa374ff5f1a--interaction-1d5ef6223443c8720ec4f9b489f50797b5816d5161ca46c3049285633ecd32ce--b27f57dc6cbac3dbaf59af8d47e3911078f01c4d34504683891255af07845d8b"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-review#approved`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationFinalApproval` · `POST /final-approval-requests/{finalApprovalRequestId}/final-approvals`
- **入口资格** 从 `story.redesign-review#approved#discover` 提供的当前关系 `ev:confirm-final-approval` 进入
- **场景前置** `story.redesign-review#approval-request` · `story.redesign-review#approved#discover`
- **资源绑定** `finalApprovalRequestId` 来自 `journey.redesign_capture_24_0`
- **请求示例** `approved_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /final-approval-confirmations/{finalApprovalConfirmationId}`
- **可读取的响应事实** `$["approved_version"]` = `"V3"` · `$["confirmed_at"]` = `"2026-12-12T17:00:00+08:00"` · `$["id"]` = `"redesign-approved"`

<a id="cap-write-route-confirm-a1444efa-c567-5cf8-9-b466f6372e16f6b01b961fcc9098e13e792d62a6543a9df0791d8fa374ff5f1a--interaction-9d49b48cd2887b65b227e0abf9da7f9359aed3ac8080f914126742bd4ca0b20e"></a>

### 委托客户核对《定稿确认请求》中的首页和产品页，确认 V3 可以定稿。12 月 12 日 17 时，客户向设计方出具《客户定稿确认单》。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#approval-request` · `story.redesign-review#approved#discover`
- **关联任务** [服务端](tasks.md#implementation-task-e1b944c18ae5475baafe1dd847e3af60d3acd0f904bee633f45dc2495f0f5679) · [前端对接](tasks.md#implementation-task-b18baea851af8d473bcd2519738097468ae2ff4f8e9570e7b572ac4279f1b5f0) · [HTTP 验收](tasks.md#implementation-task-40002b4f039da44030909108ee9bf1007ed9b1c20d84aab98510c76f635a51cf)
- **输入责任** `approved_version` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `a1444efa-c567-5cf8-928a-0c8629491685` · `a1444efa-c567-5cf8-928a-0c8629491685.id` · `a1444efa-c567-5cf8-928a-0c8629491685.confirmed_at` · `a1444efa-c567-5cf8-928a-0c8629491685.approved_version`

<a id="cap-write-route-confirm-a1444efa-c567-5cf8-9-b466f6372e16f6b01b961fcc9098e13e792d62a6543a9df0791d8fa374ff5f1a--interaction-9d49b48cd2887b65b227e0abf9da7f9359aed3ac8080f914126742bd4ca0b20e--40d6edbee8c8b5caafa8b25afb409eafee4a34c0f90f9e8d4e188ac7de1ffe2e"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-review#approved`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationFinalApproval` · `POST /final-approval-requests/{finalApprovalRequestId}/final-approvals`
- **入口资格** 从 `story.redesign-review#approved#discover` 提供的当前关系 `ev:confirm-final-approval` 进入
- **场景前置** `story.redesign-review#approval-request` · `story.redesign-review#approved#discover`
- **资源绑定** `finalApprovalRequestId` 来自 `story.redesign-balance_capture_24_0`
- **请求示例** `approved_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /final-approval-confirmations/{finalApprovalConfirmationId}`
- **可读取的响应事实** `$["approved_version"]` = `"V3"` · `$["confirmed_at"]` = `"2026-12-12T17:00:00+08:00"` · `$["id"]` = `"redesign-approved"`

<a id="cap-write-route-confirm-a1444efa-c567-5cf8-9-b466f6372e16f6b01b961fcc9098e13e792d62a6543a9df0791d8fa374ff5f1a--interaction-9d49b48cd2887b65b227e0abf9da7f9359aed3ac8080f914126742bd4ca0b20e--1ee9719bdaf87d3879721b34fa9e7290ebac2a0bd65e591365470b8598aef325"></a>

#### `story.redesign-balance` / `story.redesign-review#approved`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationFinalApproval` · `POST /final-approval-requests/{finalApprovalRequestId}/final-approvals`
- **入口资格** 从 `story.redesign-review#approved#discover` 提供的当前关系 `ev:confirm-final-approval` 进入
- **场景前置** `story.redesign-review#approval-request` · `story.redesign-review#approved#discover`
- **资源绑定** `finalApprovalRequestId` 来自 `capture_24_0`
- **请求示例** `approved_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /final-approval-confirmations/{finalApprovalConfirmationId}`
- **可读取的响应事实** `$["approved_version"]` = `"V3"` · `$["confirmed_at"]` = `"2026-12-12T17:00:00+08:00"` · `$["id"]` = `"redesign-approved"`

<a id="cap-write-route-confirm-a1444efa-c567-5cf8-9-b466f6372e16f6b01b961fcc9098e13e792d62a6543a9df0791d8fa374ff5f1a--interaction-9d49b48cd2887b65b227e0abf9da7f9359aed3ac8080f914126742bd4ca0b20e--3df55a744ca0a709a89e9440b17edc4fbb20a846369f981c042cab4e992ea664"></a>

#### `story.redesign-files` / `story.redesign-review#approved`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `confirmConfirmationFinalApproval` · `POST /final-approval-requests/{finalApprovalRequestId}/final-approvals`
- **入口资格** 从 `story.redesign-review#approved#discover` 提供的当前关系 `ev:confirm-final-approval` 进入
- **场景前置** `story.redesign-review#approval-request` · `story.redesign-review#approved#discover`
- **资源绑定** `finalApprovalRequestId` 来自 `capture_24_0`
- **请求示例** `approved_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-balance`
- **详情读取** `GET /final-approval-confirmations/{finalApprovalConfirmationId}`
- **可读取的响应事实** `$["approved_version"]` = `"V3"` · `$["confirmed_at"]` = `"2026-12-12T17:00:00+08:00"` · `$["id"]` = `"redesign-approved"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52"></a>

## [登记修订稿送审记录](slices/cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52.json)

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-148449dcd7f6a80a46213d9ef045b206f5ff199034f1e463a42d557167282fce"></a>

### 设计方根据第二轮《免费大改要求》补上规格对比区，向委托客户提交 V3。《修订稿送审记录》载明交付时间为 12 月 12 日 10 时。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#second-revision` · `story.redesign-review#second-revised#discover`
- **关联任务** [服务端](tasks.md#implementation-task-08759506a465036d962afed5aebfbf038498d14a766ad14b6fc4e02399f0ac1d) · [前端对接](tasks.md#implementation-task-b801861b0f8bc7f4c75aeff991d17c93218db7153e4c971d339e85c14ec392ce) · [HTTP 验收](tasks.md#implementation-task-c8067c349ce3f63e7c88c5d90ba116f4b075e167db4fc99f73299c50ce8646fb)
- **输入责任** `version` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `d20e54fb-d9e5-587b-ac1d-41e95bf97922` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.id` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.confirmed_at` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.version`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-148449dcd7f6a80a46213d9ef045b206f5ff199034f1e463a42d557167282fce--de6ba884d18575a002d2f26a088d649f626f1cfc6777423597c777884f3531f8"></a>

#### `journey.redesign` / `story.redesign-review#second-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#second-revision` · `story.redesign-review#second-revised#discover`
- **请求示例** `version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-12T10:00:00+08:00"` · `$["id"]` = `"redesign-second-revised"` · `$["version"]` = `"V3"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-148449dcd7f6a80a46213d9ef045b206f5ff199034f1e463a42d557167282fce--4a9b6418bf08cc48f055f1cf7a56d17c23268dcf4b731468dc525c6b561ff4c6"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-review#second-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#second-revision` · `story.redesign-review#second-revised#discover`
- **请求示例** `version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-12T10:00:00+08:00"` · `$["id"]` = `"redesign-second-revised"` · `$["version"]` = `"V3"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-4c5f171ad94093eb89ffecf63a56ab7dcb7a51fe4e30ff7ffc66795a9dea2753"></a>

### 设计方根据第二轮《免费大改要求》补上规格对比区，向委托客户提交 V3。《修订稿送审记录》载明交付时间为 12 月 12 日 10 时。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#second-revision` · `story.redesign-review#second-revised#discover`
- **关联任务** [服务端](tasks.md#implementation-task-08759506a465036d962afed5aebfbf038498d14a766ad14b6fc4e02399f0ac1d) · [前端对接](tasks.md#implementation-task-b801861b0f8bc7f4c75aeff991d17c93218db7153e4c971d339e85c14ec392ce) · [HTTP 验收](tasks.md#implementation-task-c8067c349ce3f63e7c88c5d90ba116f4b075e167db4fc99f73299c50ce8646fb)
- **输入责任** `version` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `d20e54fb-d9e5-587b-ac1d-41e95bf97922` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.id` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.confirmed_at` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.version`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-4c5f171ad94093eb89ffecf63a56ab7dcb7a51fe4e30ff7ffc66795a9dea2753--39ca9b4e8689fe6de7ca1bffb6cee8b9cc0ac7921f414885268a63ce89ce9546"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-review#second-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#second-revision` · `story.redesign-review#second-revised#discover`
- **请求示例** `version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-12T10:00:00+08:00"` · `$["id"]` = `"redesign-second-revised"` · `$["version"]` = `"V3"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-4c5f171ad94093eb89ffecf63a56ab7dcb7a51fe4e30ff7ffc66795a9dea2753--505eec700cb1581ff2e7cc9fa082e3a975f25adcca31f6933b9ce2f5ce2aab6d"></a>

#### `story.redesign-review#second-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#second-revision` · `story.redesign-review#second-revised#discover`
- **请求示例** `version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-12T10:00:00+08:00"` · `$["id"]` = `"redesign-second-revised"` · `$["version"]` = `"V3"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-b19a4eee6f67e2609dcc9c15cdbb3f42c14b37d49531e766b2a953d50514977c"></a>

### 设计方按照第一轮《免费大改要求》调整首页，12 月 11 日 14 时提交 V2。委托客户收到这版《修订稿送审记录》。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#first-revision` · `story.redesign-review#first-revised#discover`
- **关联任务** [服务端](tasks.md#implementation-task-08759506a465036d962afed5aebfbf038498d14a766ad14b6fc4e02399f0ac1d) · [前端对接](tasks.md#implementation-task-b801861b0f8bc7f4c75aeff991d17c93218db7153e4c971d339e85c14ec392ce) · [HTTP 验收](tasks.md#implementation-task-c8067c349ce3f63e7c88c5d90ba116f4b075e167db4fc99f73299c50ce8646fb)
- **输入责任** `version` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `d20e54fb-d9e5-587b-ac1d-41e95bf97922` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.id` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.confirmed_at` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.version`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-b19a4eee6f67e2609dcc9c15cdbb3f42c14b37d49531e766b2a953d50514977c--0e2738ada4349e40f8b9c79d059e6e3aabc51b3cb59834188c5424bc07b0817f"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-review#first-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#first-revision` · `story.redesign-review#first-revised#discover`
- **资源绑定** `majorRevisionRequestId` 来自 `story.redesign-balance_capture_16_0`
- **请求示例** `version` = `"V2"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-11T14:00:00+08:00"` · `$["id"]` = `"redesign-first-revised"` · `$["version"]` = `"V2"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-b19a4eee6f67e2609dcc9c15cdbb3f42c14b37d49531e766b2a953d50514977c--7a8dc0b726db75743c9158d8f2a92840205627564c3e551a954efb53b6c8a8a4"></a>

#### `story.redesign-balance` / `story.redesign-review#first-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#first-revision` · `story.redesign-review#first-revised#discover`
- **资源绑定** `majorRevisionRequestId` 来自 `capture_16_0`
- **请求示例** `version` = `"V2"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-11T14:00:00+08:00"` · `$["id"]` = `"redesign-first-revised"` · `$["version"]` = `"V2"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-b19a4eee6f67e2609dcc9c15cdbb3f42c14b37d49531e766b2a953d50514977c--8d88ed6520850b40b859b7f7730a2969b86ed418f33cd21a9f4704eff652ef20"></a>

#### `story.redesign-files` / `story.redesign-review#first-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#first-revision` · `story.redesign-review#first-revised#discover`
- **资源绑定** `majorRevisionRequestId` 来自 `capture_16_0`
- **请求示例** `version` = `"V2"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-11T14:00:00+08:00"` · `$["id"]` = `"redesign-first-revised"` · `$["version"]` = `"V2"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-c50a4f8f4e30c509e8ded200a49df27f19b28631348f565164e0f0ad20a6d92d"></a>

### 设计方根据第二轮《免费大改要求》补上规格对比区，向委托客户提交 V3。《修订稿送审记录》载明交付时间为 12 月 12 日 10 时。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#second-revision` · `story.redesign-review#second-revised#discover`
- **关联任务** [服务端](tasks.md#implementation-task-08759506a465036d962afed5aebfbf038498d14a766ad14b6fc4e02399f0ac1d) · [前端对接](tasks.md#implementation-task-b801861b0f8bc7f4c75aeff991d17c93218db7153e4c971d339e85c14ec392ce) · [HTTP 验收](tasks.md#implementation-task-c8067c349ce3f63e7c88c5d90ba116f4b075e167db4fc99f73299c50ce8646fb)
- **输入责任** `version` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `d20e54fb-d9e5-587b-ac1d-41e95bf97922` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.id` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.confirmed_at` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.version`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-c50a4f8f4e30c509e8ded200a49df27f19b28631348f565164e0f0ad20a6d92d--855a0360321218b714bffaeb37437050a051bd8e87eb7e3a4a788735cd083d4e"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-review#second-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#second-revision` · `story.redesign-review#second-revised#discover`
- **请求示例** `version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-12T10:00:00+08:00"` · `$["id"]` = `"redesign-second-revised"` · `$["version"]` = `"V3"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-c50a4f8f4e30c509e8ded200a49df27f19b28631348f565164e0f0ad20a6d92d--f9c30daf58d39ad4d16c43b2be4b627e36fbd47b98391b7973791fa3b9ef4cd6"></a>

#### `story.redesign-balance` / `story.redesign-review#second-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#second-revision` · `story.redesign-review#second-revised#discover`
- **请求示例** `version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-12T10:00:00+08:00"` · `$["id"]` = `"redesign-second-revised"` · `$["version"]` = `"V3"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-c50a4f8f4e30c509e8ded200a49df27f19b28631348f565164e0f0ad20a6d92d--b9497013468f95bf4ad4c81864694dca0b262ffe6478e1b69c3e2e327e32ad3a"></a>

#### `story.redesign-files` / `story.redesign-review#second-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#second-revision` · `story.redesign-review#second-revised#discover`
- **请求示例** `version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-12T10:00:00+08:00"` · `$["id"]` = `"redesign-second-revised"` · `$["version"]` = `"V3"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-c92a00d53289d03b6663d5b1fe65f4dfc22325e316f56caec0384b325b9b09de"></a>

### 设计方按照第一轮《免费大改要求》调整首页，12 月 11 日 14 时提交 V2。委托客户收到这版《修订稿送审记录》。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#first-revision` · `story.redesign-review#first-revised#discover`
- **关联任务** [服务端](tasks.md#implementation-task-08759506a465036d962afed5aebfbf038498d14a766ad14b6fc4e02399f0ac1d) · [前端对接](tasks.md#implementation-task-b801861b0f8bc7f4c75aeff991d17c93218db7153e4c971d339e85c14ec392ce) · [HTTP 验收](tasks.md#implementation-task-c8067c349ce3f63e7c88c5d90ba116f4b075e167db4fc99f73299c50ce8646fb)
- **输入责任** `version` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `d20e54fb-d9e5-587b-ac1d-41e95bf97922` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.id` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.confirmed_at` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.version`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/version` · 停止当前操作

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-c92a00d53289d03b6663d5b1fe65f4dfc22325e316f56caec0384b325b9b09de--ff520e9f510ac9580116044b42f38d91ccfa8482ff1599bf46b4e2baf0b108d9"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-review#first-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#first-revision` · `story.redesign-review#first-revised#discover`
- **资源绑定** `majorRevisionRequestId` 来自 `story.redesign-review_capture_16_0`
- **请求示例** `version` = `"V2"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-11T14:00:00+08:00"` · `$["id"]` = `"redesign-first-revised"` · `$["version"]` = `"V2"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-c92a00d53289d03b6663d5b1fe65f4dfc22325e316f56caec0384b325b9b09de--f50d360bb734fa1d8ac1efc29849bb185e80de55a05d67d2f2b91b31a4297372"></a>

#### `story.redesign-review#first-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#first-revision` · `story.redesign-review#first-revised#discover`
- **资源绑定** `majorRevisionRequestId` 来自 `capture_16_0`
- **请求示例** `version` = `"V2"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-11T14:00:00+08:00"` · `$["id"]` = `"redesign-first-revised"` · `$["version"]` = `"V2"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 422` `input.invalid` `/version`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-fe66282da5ca5644151e27f7b24e8b84da154e282d2aedb25d1ea820a39463fc"></a>

### 设计方按照第一轮《免费大改要求》调整首页，12 月 11 日 14 时提交 V2。委托客户收到这版《修订稿送审记录》。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#first-revision` · `story.redesign-review#first-revised#discover`
- **关联任务** [服务端](tasks.md#implementation-task-08759506a465036d962afed5aebfbf038498d14a766ad14b6fc4e02399f0ac1d) · [前端对接](tasks.md#implementation-task-b801861b0f8bc7f4c75aeff991d17c93218db7153e4c971d339e85c14ec392ce) · [HTTP 验收](tasks.md#implementation-task-c8067c349ce3f63e7c88c5d90ba116f4b075e167db4fc99f73299c50ce8646fb)
- **输入责任** `version` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `d20e54fb-d9e5-587b-ac1d-41e95bf97922` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.id` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.confirmed_at` · `d20e54fb-d9e5-587b-ac1d-41e95bf97922.version`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-fe66282da5ca5644151e27f7b24e8b84da154e282d2aedb25d1ea820a39463fc--72cd721858fb7a9563ba210bcdd3bfab2a8031890904847cdf799c13eae881ff"></a>

#### `journey.redesign` / `story.redesign-review#first-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#first-revision` · `story.redesign-review#first-revised#discover`
- **资源绑定** `majorRevisionRequestId` 来自 `capture_16_0`
- **请求示例** `version` = `"V2"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-11T14:00:00+08:00"` · `$["id"]` = `"redesign-first-revised"` · `$["version"]` = `"V2"`

<a id="cap-write-route-confirm-d20e54fb-d9e5-587b-a-8e87567255614e49f21e9b1f8ea7ca6dab80ac971640e0a743cc6c624895bc52--interaction-fe66282da5ca5644151e27f7b24e8b84da154e282d2aedb25d1ea820a39463fc--d18173166c7833b969517f0f3667a8aa70361274407f1c9225cdf95c44d4bf8c"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-review#first-revised`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `confirmConfirmationMajorRevision` · `POST /major-revision-requests/{majorRevisionRequestId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revised#discover` 提供的当前关系 `ev:confirm-major-revision` 进入
- **场景前置** `story.redesign-review#first-revision` · `story.redesign-review#first-revised#discover`
- **资源绑定** `majorRevisionRequestId` 来自 `journey.redesign_capture_16_0`
- **请求示例** `version` = `"V2"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-final-approval`
- **详情读取** `GET /major-revision-confirmations/{majorRevisionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-12-11T14:00:00+08:00"` · `$["id"]` = `"redesign-first-revised"` · `$["version"]` = `"V2"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f"></a>

## [发起官网改版需求单](slices/cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f.json)

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-24445fbe92973c643b427f9257c027c63897b8fef6a08221799928891bb22390"></a>

### 模拟演练中，12月1日9时，询价客户向报价设计方提交《官网改版需求单》，希望重新设计官网首页和产品页，取得可编辑源文件。客户希望33小时内收到报价和排期，最晚到12月2日18时。

- **角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **关联任务** [服务端](tasks.md#implementation-task-ccdc8faf206d1c303b3d0498d3d8602c8dddfe2ad32f573634cc63f5203ac6ff) · [前端对接](tasks.md#implementation-task-6def51ec21cd4976edf4477ef7ff377a8224a83de4d3a83b177b774fb0e6f3dc) · [HTTP 验收](tasks.md#implementation-task-831633c808a6a708eaa0f6bb1ba0232f7a80c997d15ba1036c2765ee6e32f55e)
- **输入责任** `scope` · `user` · `string` · 必填
- **输入责任** `reply_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `3fd031c4-b0aa-4b9f-836c-ec56275fafca` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.id` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.started_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.expired_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.scope` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.reply_window`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-24445fbe92973c643b427f9257c027c63897b8fef6a08221799928891bb22390--fac793adfc20626418733f79b9396e17430eed2e44cd18571dbf9e17b977fb12"></a>

#### `read.context-redesign-quote-c3ebd96ba7f1` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-24445fbe92973c643b427f9257c027c63897b8fef6a08221799928891bb22390--d34e8e6b54b0ad9ce48da314e01e864eff326040426609a29808555e865e8e7e"></a>

#### `read.context-website-redesign-298b5e3cb1cf` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-24445fbe92973c643b427f9257c027c63897b8fef6a08221799928891bb22390--1ad943a460880f832c1432ed946feaea4f5f9524881ef00f0c7fe5f9b15ed386"></a>

#### `read.context-website-redesign-c3ebd96ba7f1` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-24445fbe92973c643b427f9257c027c63897b8fef6a08221799928891bb22390--c481f8ca7c6ff6c0371eb86e5b9952fa9cdee046619ec5db836acab16e8cce1a"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-24445fbe92973c643b427f9257c027c63897b8fef6a08221799928891bb22390--4ec03c5d0ae33ac3b9ecff139587f851084e0e0801122d5b4d33c9ee2a4e15e5"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-24445fbe92973c643b427f9257c027c63897b8fef6a08221799928891bb22390--31be924f11eb9c5ddcd59d350827e00b17cb63fdd5d17bc39a3589853c9bfba6"></a>

#### `story.redesign-balance` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-24445fbe92973c643b427f9257c027c63897b8fef6a08221799928891bb22390--656798fb6bb828a846d48f9e6c92a46aa9657161c168447bffca156518cbc27c"></a>

#### `story.redesign-deposit` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-24445fbe92973c643b427f9257c027c63897b8fef6a08221799928891bb22390--c5cdcc98c94f8ce3c607e93c21783ed4cbb152145405f2cdd2d74274ca8c7b1b"></a>

#### `story.redesign-draft` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-24445fbe92973c643b427f9257c027c63897b8fef6a08221799928891bb22390--cc73f354678dba4350f7ab5f9c6d16307bc2619196fb2bb48abd9349619cf869"></a>

#### `story.redesign-files` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-24445fbe92973c643b427f9257c027c63897b8fef6a08221799928891bb22390--326254226f3c7777bef0fbef84045dee5838cce6e11501d18cb6bd180d3fde80"></a>

#### `story.redesign-review` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-a577db94af55bf4993189819e49bd821918bcf2f261f33eef5561572c1fa2dc3"></a>

### 模拟演练中，12月1日9时，询价客户向报价设计方提交《官网改版需求单》，希望重新设计官网首页和产品页，取得可编辑源文件。客户希望33小时内收到报价和排期，最晚到12月2日18时。

- **角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **关联任务** [服务端](tasks.md#implementation-task-ccdc8faf206d1c303b3d0498d3d8602c8dddfe2ad32f573634cc63f5203ac6ff) · [前端对接](tasks.md#implementation-task-6def51ec21cd4976edf4477ef7ff377a8224a83de4d3a83b177b774fb0e6f3dc) · [HTTP 验收](tasks.md#implementation-task-831633c808a6a708eaa0f6bb1ba0232f7a80c997d15ba1036c2765ee6e32f55e)
- **输入责任** `scope` · `user` · `string` · 必填
- **输入责任** `reply_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `3fd031c4-b0aa-4b9f-836c-ec56275fafca` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.id` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.started_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.expired_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.scope` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.reply_window`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/reply_window` · 停止当前操作

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-a577db94af55bf4993189819e49bd821918bcf2f261f33eef5561572c1fa2dc3--c38c727bd2bb6b3e4d96f91d5e87842a569a6d1b1b94008232972b7dfa2d5d64"></a>

#### `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/reply_window`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-a577db94af55bf4993189819e49bd821918bcf2f261f33eef5561572c1fa2dc3--53cd7bbd92b70d8f69f4ea1ea7721ad9b992ccbb110a9b9b329296e4198455ae"></a>

#### `read.context-redesign-quote-be83b84a7d0a` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-b62ee352c694304f52065ad57df76e93445a2a5ad4ee359ea1b6c0c7a868c26e"></a>

### 模拟演练中，12月1日9时，询价客户向报价设计方提交《官网改版需求单》，希望重新设计官网首页和产品页，取得可编辑源文件。客户希望33小时内收到报价和排期，最晚到12月2日18时。

- **角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **关联任务** [服务端](tasks.md#implementation-task-ccdc8faf206d1c303b3d0498d3d8602c8dddfe2ad32f573634cc63f5203ac6ff) · [前端对接](tasks.md#implementation-task-6def51ec21cd4976edf4477ef7ff377a8224a83de4d3a83b177b774fb0e6f3dc) · [HTTP 验收](tasks.md#implementation-task-831633c808a6a708eaa0f6bb1ba0232f7a80c997d15ba1036c2765ee6e32f55e)
- **输入责任** `scope` · `user` · `string` · 必填
- **输入责任** `reply_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `3fd031c4-b0aa-4b9f-836c-ec56275fafca` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.id` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.started_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.expired_at` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.scope` · `3fd031c4-b0aa-4b9f-836c-ec56275fafca.reply_window`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-b62ee352c694304f52065ad57df76e93445a2a5ad4ee359ea1b6c0c7a868c26e--2e58ce265748c578f4c7afcc955fe491a3b0b32ae901de831698538b23ffc872"></a>

#### `journey.redesign` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-open-3fd031c4-b0aa-4b9f-836c-c6e4bfea3bad874e460b7938ec9b44497548a1dcaa2da00aa00a2c2ee8899d2f--interaction-b62ee352c694304f52065ad57df76e93445a2a5ad4ee359ea1b6c0c7a868c26e--bdd538c7dfdb2c3925eeca7979893f4f076d6d07573de130ea1dabbcd243f633"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-quote#brief`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `openRfpRedesignBrief` · `POST /redesign-briefs`
- **请求示例** `reply_window` = `"33h"` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:proposals`
- **响应中不可用的关系** `ev:propose-redesign-quote`
- **详情读取** `GET /redesign-briefs/{briefId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-02T10:00:00Z"` · `$["id"]` = `"redesign-brief"` · `$["reply_window"]` = `"33h"` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["started_at"]` = `"2026-12-01T09:00:00+08:00"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0"></a>

## [提交改版报价与排期单，回应官网改版需求单](slices/cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0.json)

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-106dcc7dc02f026ebc64f15553df56c631bb14ba0b48b7d82918f70f327e7b9e"></a>

### 模拟演练中，12月2日10时，报价设计方依据《官网改版需求单》向询价客户发出《改版报价与排期单》。两个页面合计报价20,000元，拟于12月11日18时前交稿，本次报价有效56小时，截止到12月4日18时。

- **角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **业务前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **关联任务** [服务端](tasks.md#implementation-task-849849574b077c52c7eec81f74fae3ded2e5d833e68585ea00fb79d521c165a5) · [前端对接](tasks.md#implementation-task-859476061ffe4dca0ce5f125639860b2a2e366a0c70d129f984d50a45dec816d) · [HTTP 验收](tasks.md#implementation-task-78c75af9a2c40a87074186da0fb934479e2c92516cc2b39149e1baf7d91b7f64)
- **输入责任** `quoted_fen` · `user` · `int` · 必填
- **输入责任** `planned_delivery_at` · `user` · `timestamp` · 必填
- **输入责任** `valid_for` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `c5f536e7-7004-4800-a2c5-2f4702d2c921` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.id` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.started_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.expired_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.quoted_fen` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.planned_delivery_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.valid_for`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-106dcc7dc02f026ebc64f15553df56c631bb14ba0b48b7d82918f70f327e7b9e--8aad7d3e0f126f4e14b7b1f6edb30ececb770c2add7bd8297e6983ec9db0a4fb"></a>

#### `journey.redesign` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-106dcc7dc02f026ebc64f15553df56c631bb14ba0b48b7d82918f70f327e7b9e--a0d8a1571e97fa931668f385bd3b2277154cc38ca84c825a062246b83d1f9f17"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `journey.redesign_capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-2007c6498eb4657bfdebf680e2db419969d0d500e3f651d6162317617181f68e"></a>

### 模拟演练中，12月2日10时，报价设计方依据《官网改版需求单》向询价客户发出《改版报价与排期单》。两个页面合计报价20,000元，拟于12月11日18时前交稿，本次报价有效56小时，截止到12月4日18时。

- **角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **业务前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **关联任务** [服务端](tasks.md#implementation-task-849849574b077c52c7eec81f74fae3ded2e5d833e68585ea00fb79d521c165a5) · [前端对接](tasks.md#implementation-task-859476061ffe4dca0ce5f125639860b2a2e366a0c70d129f984d50a45dec816d) · [HTTP 验收](tasks.md#implementation-task-78c75af9a2c40a87074186da0fb934479e2c92516cc2b39149e1baf7d91b7f64)
- **输入责任** `quoted_fen` · `user` · `int` · 必填
- **输入责任** `planned_delivery_at` · `user` · `timestamp` · 必填
- **输入责任** `valid_for` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `c5f536e7-7004-4800-a2c5-2f4702d2c921` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.id` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.started_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.expired_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.quoted_fen` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.planned_delivery_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.valid_for`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/planned_delivery_at` · 停止当前操作

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-2007c6498eb4657bfdebf680e2db419969d0d500e3f651d6162317617181f68e--d440ee13233581cba63204cd70b78e31e207bb36fee18b9027e6e8a80490ef60"></a>

#### `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/planned_delivery_at`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-2007c6498eb4657bfdebf680e2db419969d0d500e3f651d6162317617181f68e--c7d798e836a305f6d4a4499c4d89445e7d14ecd75b882156495deb7362872c64"></a>

#### `read.context-redesign-quote-be83b84a7d0a` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `story.redesign-quote_capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-28445ee8452dad6035e184cb774066b8f9c59d50165b99f05bb9ae8d4d5e1518"></a>

### 模拟演练中，12月2日10时，报价设计方依据《官网改版需求单》向询价客户发出《改版报价与排期单》。两个页面合计报价20,000元，拟于12月11日18时前交稿，本次报价有效56小时，截止到12月4日18时。

- **角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **业务前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **关联任务** [服务端](tasks.md#implementation-task-849849574b077c52c7eec81f74fae3ded2e5d833e68585ea00fb79d521c165a5) · [前端对接](tasks.md#implementation-task-859476061ffe4dca0ce5f125639860b2a2e366a0c70d129f984d50a45dec816d) · [HTTP 验收](tasks.md#implementation-task-78c75af9a2c40a87074186da0fb934479e2c92516cc2b39149e1baf7d91b7f64)
- **输入责任** `quoted_fen` · `user` · `int` · 必填
- **输入责任** `planned_delivery_at` · `user` · `timestamp` · 必填
- **输入责任** `valid_for` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `c5f536e7-7004-4800-a2c5-2f4702d2c921` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.id` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.started_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.expired_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.quoted_fen` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.planned_delivery_at` · `c5f536e7-7004-4800-a2c5-2f4702d2c921.valid_for`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-28445ee8452dad6035e184cb774066b8f9c59d50165b99f05bb9ae8d4d5e1518--de4e443ea09bdd8436ceb9b297091a302a97780ab5efde45b9967e37a8909206"></a>

#### `read.context-redesign-quote-c3ebd96ba7f1` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `story.redesign-deposit_capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-28445ee8452dad6035e184cb774066b8f9c59d50165b99f05bb9ae8d4d5e1518--64d898170e52c2f52c806536f47b0e92266f754f6fe0caa9d957cd3674b1b39d"></a>

#### `read.context-website-redesign-298b5e3cb1cf` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `story.redesign-draft_capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-28445ee8452dad6035e184cb774066b8f9c59d50165b99f05bb9ae8d4d5e1518--ee3a7ef578f3c8a1fa69f46e244c1f0a766ddd6af4a30383e1bc8181fe118854"></a>

#### `read.context-website-redesign-c3ebd96ba7f1` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `story.redesign-deposit_capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-28445ee8452dad6035e184cb774066b8f9c59d50165b99f05bb9ae8d4d5e1518--e6466fa516763d2e4a37270d7041a4c23796a5a1aa69c01fc77cf7522897d7fe"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `story.redesign-balance_capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-28445ee8452dad6035e184cb774066b8f9c59d50165b99f05bb9ae8d4d5e1518--dfefa1339c1686ed6550d8a379715734d3e96ed42c4bf993d2f62da69caf8c01"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `story.redesign-review_capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-28445ee8452dad6035e184cb774066b8f9c59d50165b99f05bb9ae8d4d5e1518--c879288555a02209e3719953680e55b9e80e85ac6085b5fd2b01cdc17ffddcba"></a>

#### `story.redesign-balance` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-28445ee8452dad6035e184cb774066b8f9c59d50165b99f05bb9ae8d4d5e1518--9b885e154804d7b19b5fa5350ec412e1a6438185adcd6e56cf86db3bf865ff0c"></a>

#### `story.redesign-deposit` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-28445ee8452dad6035e184cb774066b8f9c59d50165b99f05bb9ae8d4d5e1518--c192e27c3912d5cff16485e20c8cfdce95ff7850b79f965c3c4626fbfbef8325"></a>

#### `story.redesign-draft` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-28445ee8452dad6035e184cb774066b8f9c59d50165b99f05bb9ae8d4d5e1518--96116709c6fa86f7cb6c6af7e282c12c7aeb376bca878b76ba977ad098ee4807"></a>

#### `story.redesign-files` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-propose-c5f536e7-7004-4800-a-c9cf3b5da1f3ebe8d5d8efe8b711d0537df458375a76cb71b13d8e462b6783d0--interaction-28445ee8452dad6035e184cb774066b8f9c59d50165b99f05bb9ae8d4d5e1518--b526dc48af98961c9a8ba70b5c43a1fa624697b853f9597347bc6548978fa259"></a>

#### `story.redesign-review` / `story.redesign-quote#quote`

- **执行角色** `a97d9d1e-f83f-58a6-8f20-7914442bd097`
- **入口操作** `proposeProposalRedesignQuote` · `POST /redesign-briefs/{briefId}/redesign-quotes`
- **入口资格** 从 `story.redesign-quote#quote#discover` 提供的当前关系 `ev:propose-redesign-quote` 进入
- **场景前置** `story.redesign-quote#brief` · `story.redesign-quote#quote#discover`
- **资源绑定** `briefId` 来自 `capture_1_0`
- **请求示例** `planned_delivery_at` = `"2026-12-11T18:00:00+08:00"` · `quoted_fen` = `2000000` · `valid_for` = `"56h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-website-redesign`
- **详情读取** `GET /redesign-quotes/{redesignQuoteId}`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-quote"` · `$["planned_delivery_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["quoted_fen"]` = `2000000` · `$["started_at"]` = `"2026-12-02T10:00:00+08:00"` · `$["valid_for"]` = `"56h"`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457"></a>

## [发起定金付款通知，开启一个有截止时间的履约窗口](slices/cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457.json)

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-47c1f581870ec4965e6d180291241d15c3331d3b15ea47e2a54dda4348cec826"></a>

### 模拟演练中，12月3日9时30分，设计方依据《官网改版合同》向委托客户发出《定金付款通知》。定金为总价的一半，即10,000元，本次通知给出32小时30分钟的付款时间，截止到12月4日18时。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ee54fad0b93b68bff398e1f304888585cb06122833b60ea37e3c86b9e50c793b) · [前端对接](tasks.md#implementation-task-33a0fca89831cc5817977d4e2a6298222f5b33d95e5e0af3bb106612b5819d11) · [HTTP 验收](tasks.md#implementation-task-03712699f93df73cf7f5df6afdd9d5c2336e118b47340e73515996aba5b5c76f)
- **输入责任** `payment_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `deposit_due_fen` · `service` · `int` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `015ffaec-53a5-4150-9122-ed4f2a1853ca` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.id` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.started_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.expired_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.deposit_due_fen` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.payment_window`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-47c1f581870ec4965e6d180291241d15c3331d3b15ea47e2a54dda4348cec826--3d22751226690336883466c3799b2a4e6fbb3ce97c32dff7b15983877e151d53"></a>

#### `journey.redesign` / `story.redesign-deposit#deposit-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestDeposit` · `POST /website-redesigns/{contractId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-request#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `payment_window` = `"32h30m"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `GET /deposit-requests/{depositRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`
- **可读取的响应事实** `$["deposit_due_fen"]` = `1000000` · `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-deposit-request"` · `$["payment_window"]` = `"32h30m"` · `$["started_at"]` = `"2026-12-03T09:30:00+08:00"`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-47c1f581870ec4965e6d180291241d15c3331d3b15ea47e2a54dda4348cec826--1cb398b09b26a922e9aa219c6ff144fdc855bcad9d513c16d4d0327690363b2e"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-deposit#deposit-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestDeposit` · `POST /website-redesigns/{contractId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-request#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **资源绑定** `contractId` 来自 `journey.redesign_capture_5_0`
- **请求示例** `payment_window` = `"32h30m"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `GET /deposit-requests/{depositRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`
- **可读取的响应事实** `$["deposit_due_fen"]` = `1000000` · `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-deposit-request"` · `$["payment_window"]` = `"32h30m"` · `$["started_at"]` = `"2026-12-03T09:30:00+08:00"`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-a245d28ebbba4c81519d90baf571c02bcbcf6d41a082ccd00e7511f094ad0c7a"></a>

### 模拟演练中，12月3日9时30分，设计方依据《官网改版合同》向委托客户发出《定金付款通知》。定金为总价的一半，即10,000元，本次通知给出32小时30分钟的付款时间，截止到12月4日18时。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ee54fad0b93b68bff398e1f304888585cb06122833b60ea37e3c86b9e50c793b) · [前端对接](tasks.md#implementation-task-33a0fca89831cc5817977d4e2a6298222f5b33d95e5e0af3bb106612b5819d11) · [HTTP 验收](tasks.md#implementation-task-03712699f93df73cf7f5df6afdd9d5c2336e118b47340e73515996aba5b5c76f)
- **输入责任** `payment_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `deposit_due_fen` · `service` · `int` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `015ffaec-53a5-4150-9122-ed4f2a1853ca` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.id` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.started_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.expired_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.deposit_due_fen` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.payment_window`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-a245d28ebbba4c81519d90baf571c02bcbcf6d41a082ccd00e7511f094ad0c7a--19ef87f83834f4afe7cd9fe2c0db948668e091b0ad6f6b9ca81917acc651a4f5"></a>

#### `read.context-website-redesign-298b5e3cb1cf` / `story.redesign-deposit#deposit-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestDeposit` · `POST /website-redesigns/{contractId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-request#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **资源绑定** `contractId` 来自 `story.redesign-draft_capture_5_0`
- **请求示例** `payment_window` = `"32h30m"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `GET /deposit-requests/{depositRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`
- **可读取的响应事实** `$["deposit_due_fen"]` = `1000000` · `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-deposit-request"` · `$["payment_window"]` = `"32h30m"` · `$["started_at"]` = `"2026-12-03T09:30:00+08:00"`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-a245d28ebbba4c81519d90baf571c02bcbcf6d41a082ccd00e7511f094ad0c7a--7ed0f37f9093c7eb8e8de716b05ef5424d54c758beab12c82fc55298da454a0f"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-deposit#deposit-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestDeposit` · `POST /website-redesigns/{contractId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-request#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **资源绑定** `contractId` 来自 `story.redesign-balance_capture_5_0`
- **请求示例** `payment_window` = `"32h30m"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `GET /deposit-requests/{depositRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`
- **可读取的响应事实** `$["deposit_due_fen"]` = `1000000` · `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-deposit-request"` · `$["payment_window"]` = `"32h30m"` · `$["started_at"]` = `"2026-12-03T09:30:00+08:00"`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-a245d28ebbba4c81519d90baf571c02bcbcf6d41a082ccd00e7511f094ad0c7a--c3f980942da4e8d52e6204a51288a9e34b6bfea291528848e02d7c1ae13c0d9b"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-deposit#deposit-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestDeposit` · `POST /website-redesigns/{contractId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-request#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **资源绑定** `contractId` 来自 `story.redesign-review_capture_5_0`
- **请求示例** `payment_window` = `"32h30m"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `GET /deposit-requests/{depositRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`
- **可读取的响应事实** `$["deposit_due_fen"]` = `1000000` · `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-deposit-request"` · `$["payment_window"]` = `"32h30m"` · `$["started_at"]` = `"2026-12-03T09:30:00+08:00"`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-a245d28ebbba4c81519d90baf571c02bcbcf6d41a082ccd00e7511f094ad0c7a--ea46db68ec677c50bab8a5f0f280efded4b451b9ba236acc064936d7b1981755"></a>

#### `story.redesign-balance` / `story.redesign-deposit#deposit-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestDeposit` · `POST /website-redesigns/{contractId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-request#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `payment_window` = `"32h30m"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `GET /deposit-requests/{depositRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`
- **可读取的响应事实** `$["deposit_due_fen"]` = `1000000` · `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-deposit-request"` · `$["payment_window"]` = `"32h30m"` · `$["started_at"]` = `"2026-12-03T09:30:00+08:00"`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-a245d28ebbba4c81519d90baf571c02bcbcf6d41a082ccd00e7511f094ad0c7a--4f27766cb8e8887b3e23c698e466b48fcb9bd3ce0cf6d810a955f283c4ad351a"></a>

#### `story.redesign-draft` / `story.redesign-deposit#deposit-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestDeposit` · `POST /website-redesigns/{contractId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-request#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `payment_window` = `"32h30m"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `GET /deposit-requests/{depositRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`
- **可读取的响应事实** `$["deposit_due_fen"]` = `1000000` · `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-deposit-request"` · `$["payment_window"]` = `"32h30m"` · `$["started_at"]` = `"2026-12-03T09:30:00+08:00"`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-a245d28ebbba4c81519d90baf571c02bcbcf6d41a082ccd00e7511f094ad0c7a--a6b80a002209d158332e8b782f875cfd7337d494d4642dfa33eac2629f7aa2f9"></a>

#### `story.redesign-files` / `story.redesign-deposit#deposit-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestDeposit` · `POST /website-redesigns/{contractId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-request#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `payment_window` = `"32h30m"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `GET /deposit-requests/{depositRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`
- **可读取的响应事实** `$["deposit_due_fen"]` = `1000000` · `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-deposit-request"` · `$["payment_window"]` = `"32h30m"` · `$["started_at"]` = `"2026-12-03T09:30:00+08:00"`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-a245d28ebbba4c81519d90baf571c02bcbcf6d41a082ccd00e7511f094ad0c7a--3a383379342c1bef5c2f14c8ef06b9a23a7ab4bc00b0720170814bfcce0147d6"></a>

#### `story.redesign-review` / `story.redesign-deposit#deposit-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestDeposit` · `POST /website-redesigns/{contractId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-request#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `payment_window` = `"32h30m"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `GET /deposit-requests/{depositRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`
- **可读取的响应事实** `$["deposit_due_fen"]` = `1000000` · `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-deposit-request"` · `$["payment_window"]` = `"32h30m"` · `$["started_at"]` = `"2026-12-03T09:30:00+08:00"`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-fc5f97375e398629ac5fbba14d80593973802af5bce6aec4529464f051c0f61c"></a>

### 模拟演练中，12月3日9时30分，设计方依据《官网改版合同》向委托客户发出《定金付款通知》。定金为总价的一半，即10,000元，本次通知给出32小时30分钟的付款时间，截止到12月4日18时。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ee54fad0b93b68bff398e1f304888585cb06122833b60ea37e3c86b9e50c793b) · [前端对接](tasks.md#implementation-task-33a0fca89831cc5817977d4e2a6298222f5b33d95e5e0af3bb106612b5819d11) · [HTTP 验收](tasks.md#implementation-task-03712699f93df73cf7f5df6afdd9d5c2336e118b47340e73515996aba5b5c76f)
- **输入责任** `payment_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `deposit_due_fen` · `service` · `int` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `015ffaec-53a5-4150-9122-ed4f2a1853ca` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.id` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.started_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.expired_at` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.deposit_due_fen` · `015ffaec-53a5-4150-9122-ed4f2a1853ca.payment_window`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/payment_window` · 停止当前操作

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-fc5f97375e398629ac5fbba14d80593973802af5bce6aec4529464f051c0f61c--0c913e94f16fa479447cb37cb80531d7129cedb9f1ff628b1f27aac2c0181037"></a>

#### `read.context-redesign-quote-c3ebd96ba7f1` / `story.redesign-deposit#deposit-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestDeposit` · `POST /website-redesigns/{contractId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-request#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **资源绑定** `contractId` 来自 `story.redesign-deposit_capture_5_0`
- **请求示例** `payment_window` = `"32h30m"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `GET /deposit-requests/{depositRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`
- **可读取的响应事实** `$["deposit_due_fen"]` = `1000000` · `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-deposit-request"` · `$["payment_window"]` = `"32h30m"` · `$["started_at"]` = `"2026-12-03T09:30:00+08:00"`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-fc5f97375e398629ac5fbba14d80593973802af5bce6aec4529464f051c0f61c--de049e64d2b44d6e92a1d85ffb61e471b9e70bd857dd0259f968117aaff6af11"></a>

#### `read.context-website-redesign-c3ebd96ba7f1` / `story.redesign-deposit#deposit-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestDeposit` · `POST /website-redesigns/{contractId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-request#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **资源绑定** `contractId` 来自 `story.redesign-deposit_capture_5_0`
- **请求示例** `payment_window` = `"32h30m"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `GET /deposit-requests/{depositRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`
- **可读取的响应事实** `$["deposit_due_fen"]` = `1000000` · `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-deposit-request"` · `$["payment_window"]` = `"32h30m"` · `$["started_at"]` = `"2026-12-03T09:30:00+08:00"`

<a id="cap-write-route-request-015ffaec-53a5-4150-9-c8c743a45c4da4baa5eb694766dc2eede2851a417b00fbf69a74d071764b4457--interaction-fc5f97375e398629ac5fbba14d80593973802af5bce6aec4529464f051c0f61c--9886b2801113bf9340b79cc12696c748deb2bd05110fcf108119e29d0281c41f"></a>

#### `story.redesign-deposit#deposit-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestDeposit` · `POST /website-redesigns/{contractId}/deposits`
- **入口资格** 从 `story.redesign-deposit#deposit-request#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `story.redesign-deposit#sign` · `story.redesign-deposit#deposit-request#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `payment_window` = `"32h30m"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `GET /deposit-requests/{depositRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-complete`
- **可读取的响应事实** `$["deposit_due_fen"]` = `1000000` · `$["expired_at"]` = `"2026-12-04T10:00:00Z"` · `$["id"]` = `"redesign-deposit-request"` · `$["payment_window"]` = `"32h30m"` · `$["started_at"]` = `"2026-12-03T09:30:00+08:00"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/payment_window`

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502"></a>

## [发起设计稿交付要求，开启一个有截止时间的履约窗口](slices/cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502.json)

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502--interaction-37617b18a6d11c61e90beba5e9d7e86fc166994b606a19cb71b0256110724a9e"></a>

### 模拟演练中，委托客户凭《定金到账凭证》向设计方发出《设计稿交付要求》。按《官网改版合同》，首页和产品页的首稿最晚应在 12 月 11 日 18 时送审。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-deposit#deposit-received`
- **关联任务** [服务端](tasks.md#implementation-task-fbeab588db75e467676d91e4a8837c76a287c935cb0779dadc468e080bfa7db3) · [前端对接](tasks.md#implementation-task-b6c287a81cdefb0e62455c38317f805390726f08c67d83b7c9194801c03493af) · [HTTP 验收](tasks.md#implementation-task-ab442e60dc5a1a8b426740f66da6551d1dc2c92e5fd2b625e496a5e5ef6b0931)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `2e16441a-2643-43d6-b146-ddd658c2030c` · `2e16441a-2643-43d6-b146-ddd658c2030c.id` · `2e16441a-2643-43d6-b146-ddd658c2030c.started_at` · `2e16441a-2643-43d6-b146-ddd658c2030c.expired_at`

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502--interaction-37617b18a6d11c61e90beba5e9d7e86fc166994b606a19cb71b0256110724a9e--edc45f3f2c0fc1b75ee3b8be74370970c288ef02c54f77a5314192ab1c3e4908"></a>

#### `journey.redesign` / `story.redesign-draft#draft-request`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestDesignDraft` · `POST /website-redesigns/{contractId}/design-drafts`
- **入口资格** 从 `story.redesign-deposit#deposit-received` 提供的当前关系 `ev:request-design-draft` 进入
- **场景前置** `story.redesign-deposit#deposit-received`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-design-draft`
- **详情读取** `GET /design-draft-requests/{designDraftRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T10:00:00Z"` · `$["id"]` = `"redesign-draft-request"` · `$["started_at"]` = `"2026-12-03T11:30:00+08:00"`

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502--interaction-37617b18a6d11c61e90beba5e9d7e86fc166994b606a19cb71b0256110724a9e--4ce6b75bb9c623c5b46617a67149d9738cc3ccee4b04f84d1420eaea85a40950"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-draft#draft-request`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestDesignDraft` · `POST /website-redesigns/{contractId}/design-drafts`
- **入口资格** 从 `story.redesign-deposit#deposit-received` 提供的当前关系 `ev:request-design-draft` 进入
- **场景前置** `story.redesign-deposit#deposit-received`
- **资源绑定** `contractId` 来自 `journey.redesign_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-design-draft`
- **详情读取** `GET /design-draft-requests/{designDraftRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T10:00:00Z"` · `$["id"]` = `"redesign-draft-request"` · `$["started_at"]` = `"2026-12-03T11:30:00+08:00"`

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502--interaction-42dc063a8ef71c24a9c3a789874f672db1695f9bc967c13af0419703aaf81a0d"></a>

### 模拟演练中，委托客户凭《定金到账凭证》向设计方发出《设计稿交付要求》。按《官网改版合同》，首页和产品页的首稿最晚应在 12 月 11 日 18 时送审。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-deposit#deposit-received`
- **关联任务** [服务端](tasks.md#implementation-task-fbeab588db75e467676d91e4a8837c76a287c935cb0779dadc468e080bfa7db3) · [前端对接](tasks.md#implementation-task-b6c287a81cdefb0e62455c38317f805390726f08c67d83b7c9194801c03493af) · [HTTP 验收](tasks.md#implementation-task-ab442e60dc5a1a8b426740f66da6551d1dc2c92e5fd2b625e496a5e5ef6b0931)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `2e16441a-2643-43d6-b146-ddd658c2030c` · `2e16441a-2643-43d6-b146-ddd658c2030c.id` · `2e16441a-2643-43d6-b146-ddd658c2030c.started_at` · `2e16441a-2643-43d6-b146-ddd658c2030c.expired_at`
- **失败与恢复** rule.require-deposit · 停止当前操作
- **失败与恢复** auth.unauthenticated · 停止当前操作

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502--interaction-42dc063a8ef71c24a9c3a789874f672db1695f9bc967c13af0419703aaf81a0d--f7f8a505f301a8d171fc6a1ec622921bb4c312d0a18c7a8ee2053b53bcb89bb9"></a>

#### `read.context-website-redesign-298b5e3cb1cf` / `story.redesign-draft#draft-request`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestDesignDraft` · `POST /website-redesigns/{contractId}/design-drafts`
- **入口资格** 从 `story.redesign-deposit#deposit-received` 提供的当前关系 `ev:request-design-draft` 进入
- **场景前置** `story.redesign-deposit#deposit-received`
- **资源绑定** `contractId` 来自 `story.redesign-draft_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-design-draft`
- **详情读取** `GET /design-draft-requests/{designDraftRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T10:00:00Z"` · `$["id"]` = `"redesign-draft-request"` · `$["started_at"]` = `"2026-12-03T11:30:00+08:00"`

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502--interaction-42dc063a8ef71c24a9c3a789874f672db1695f9bc967c13af0419703aaf81a0d--9f8863bc16934e87484b34c2860aea2646f28f6f731d65316ade533cb3c0a267"></a>

#### `story.redesign-draft#draft-request`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestDesignDraft` · `POST /website-redesigns/{contractId}/design-drafts`
- **入口资格** 从 `story.redesign-deposit#deposit-received` 提供的当前关系 `ev:request-design-draft` 进入
- **场景前置** `story.redesign-deposit#deposit-received`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-design-draft`
- **详情读取** `GET /design-draft-requests/{designDraftRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T10:00:00Z"` · `$["id"]` = `"redesign-draft-request"` · `$["started_at"]` = `"2026-12-03T11:30:00+08:00"`
- **拒绝条件** `HTTP 409` `guard.rejected` · `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at`

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502--interaction-57be6a229399bd29c17b3cdbe5eec33850d3567c6481b86cff3f59003463b9e8"></a>

### 模拟演练中，委托客户凭《定金到账凭证》向设计方发出《设计稿交付要求》。按《官网改版合同》，首页和产品页的首稿最晚应在 12 月 11 日 18 时送审。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-deposit#deposit-received`
- **关联任务** [服务端](tasks.md#implementation-task-fbeab588db75e467676d91e4a8837c76a287c935cb0779dadc468e080bfa7db3) · [前端对接](tasks.md#implementation-task-b6c287a81cdefb0e62455c38317f805390726f08c67d83b7c9194801c03493af) · [HTTP 验收](tasks.md#implementation-task-ab442e60dc5a1a8b426740f66da6551d1dc2c92e5fd2b625e496a5e5ef6b0931)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `2e16441a-2643-43d6-b146-ddd658c2030c` · `2e16441a-2643-43d6-b146-ddd658c2030c.id` · `2e16441a-2643-43d6-b146-ddd658c2030c.started_at` · `2e16441a-2643-43d6-b146-ddd658c2030c.expired_at`

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502--interaction-57be6a229399bd29c17b3cdbe5eec33850d3567c6481b86cff3f59003463b9e8--fa25ec299ebc17c48f89d025817f91e0017f151e3e9aa0935b0602aef762a50c"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-draft#draft-request`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestDesignDraft` · `POST /website-redesigns/{contractId}/design-drafts`
- **入口资格** 从 `story.redesign-deposit#deposit-received` 提供的当前关系 `ev:request-design-draft` 进入
- **场景前置** `story.redesign-deposit#deposit-received`
- **资源绑定** `contractId` 来自 `story.redesign-balance_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-design-draft`
- **详情读取** `GET /design-draft-requests/{designDraftRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T10:00:00Z"` · `$["id"]` = `"redesign-draft-request"` · `$["started_at"]` = `"2026-12-03T11:30:00+08:00"`

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502--interaction-57be6a229399bd29c17b3cdbe5eec33850d3567c6481b86cff3f59003463b9e8--9ba6fcdc571aad11b06f1a1378f2818ef1615e74d53562d2de748d1ade2dbe40"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-draft#draft-request`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestDesignDraft` · `POST /website-redesigns/{contractId}/design-drafts`
- **入口资格** 从 `story.redesign-deposit#deposit-received` 提供的当前关系 `ev:request-design-draft` 进入
- **场景前置** `story.redesign-deposit#deposit-received`
- **资源绑定** `contractId` 来自 `story.redesign-review_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-design-draft`
- **详情读取** `GET /design-draft-requests/{designDraftRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T10:00:00Z"` · `$["id"]` = `"redesign-draft-request"` · `$["started_at"]` = `"2026-12-03T11:30:00+08:00"`

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502--interaction-57be6a229399bd29c17b3cdbe5eec33850d3567c6481b86cff3f59003463b9e8--a40c306a205a4a7a894fa3fd83685850f23a9461c01ee86c6c0da34c4486dfb1"></a>

#### `story.redesign-balance` / `story.redesign-draft#draft-request`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestDesignDraft` · `POST /website-redesigns/{contractId}/design-drafts`
- **入口资格** 从 `story.redesign-deposit#deposit-received` 提供的当前关系 `ev:request-design-draft` 进入
- **场景前置** `story.redesign-deposit#deposit-received`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-design-draft`
- **详情读取** `GET /design-draft-requests/{designDraftRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T10:00:00Z"` · `$["id"]` = `"redesign-draft-request"` · `$["started_at"]` = `"2026-12-03T11:30:00+08:00"`

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502--interaction-57be6a229399bd29c17b3cdbe5eec33850d3567c6481b86cff3f59003463b9e8--7f4ca328fba877b44132d81615bd6f1334b52fdb556799ff93afc1ef399339eb"></a>

#### `story.redesign-files` / `story.redesign-draft#draft-request`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestDesignDraft` · `POST /website-redesigns/{contractId}/design-drafts`
- **入口资格** 从 `story.redesign-deposit#deposit-received` 提供的当前关系 `ev:request-design-draft` 进入
- **场景前置** `story.redesign-deposit#deposit-received`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-design-draft`
- **详情读取** `GET /design-draft-requests/{designDraftRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T10:00:00Z"` · `$["id"]` = `"redesign-draft-request"` · `$["started_at"]` = `"2026-12-03T11:30:00+08:00"`

<a id="cap-write-route-request-2e16441a-2643-43d6-b-b92f8acca271b4d99bf1f76ba6155a46fd3eac7cfc4d1534d88ed2b94c541502--interaction-57be6a229399bd29c17b3cdbe5eec33850d3567c6481b86cff3f59003463b9e8--301e51a3ed663be95d1da4ef5ad5ba34940ad72fe416fd6bdd32679a40eb3237"></a>

#### `story.redesign-review` / `story.redesign-draft#draft-request`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestDesignDraft` · `POST /website-redesigns/{contractId}/design-drafts`
- **入口资格** 从 `story.redesign-deposit#deposit-received` 提供的当前关系 `ev:request-design-draft` 进入
- **场景前置** `story.redesign-deposit#deposit-received`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-design-draft`
- **详情读取** `GET /design-draft-requests/{designDraftRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.design-draft-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T10:00:00Z"` · `$["id"]` = `"redesign-draft-request"` · `$["started_at"]` = `"2026-12-03T11:30:00+08:00"`

<a id="cap-write-route-request-8bb5ab6e-7e27-4c42-8-00bb59c1f2b5c74629c60aace23f7232d35dff28d516d28a7eccd89c27d382cf"></a>

## [发起源文件交付要求，开启一个有截止时间的履约窗口](slices/cap-write-route-request-8bb5ab6e-7e27-4c42-8-00bb59c1f2b5c74629c60aace23f7232d35dff28d516d28a7eccd89c27d382cf.json)

<a id="cap-write-route-request-8bb5ab6e-7e27-4c42-8-00bb59c1f2b5c74629c60aace23f7232d35dff28d516d28a7eccd89c27d382cf--interaction-232fc496db39283c743dff4c7059c71634346884a579a2b39cbd6bb8d48fdd8f"></a>

### 委托客户凭《尾款到账凭证》向设计方发出《源文件交付要求》。双方约定在 24 小时内交付 V3 的首页和产品页源文件。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-balance#balance-received`
- **关联任务** [服务端](tasks.md#implementation-task-d005f0a1c5425e92891a0aaf29b9f6d8d00a0b3169aedb55fd256654fc9d73a3) · [前端对接](tasks.md#implementation-task-2bef1ab89bea9cc3c03ee814137fbb8bf75fb799a1f54b202010710cceade460) · [HTTP 验收](tasks.md#implementation-task-40fdd59db5e8f8f9d736496053d3e425a6a2d801488be6e4b6b709f38853f13a)
- **输入责任** `handover_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.id` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.started_at` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.expired_at` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.handover_window`
- **失败与恢复** rule.files-after-balance · 停止当前操作
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/handover_window` · 停止当前操作

<a id="cap-write-route-request-8bb5ab6e-7e27-4c42-8-00bb59c1f2b5c74629c60aace23f7232d35dff28d516d28a7eccd89c27d382cf--interaction-232fc496db39283c743dff4c7059c71634346884a579a2b39cbd6bb8d48fdd8f--53c37ab4558dde95b39209b4f124974b0c63174e06ebfee7ced42500662ef929"></a>

#### `story.redesign-files#files-request`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestSourceFile` · `POST /website-redesigns/{contractId}/source-files`
- **入口资格** 从 `story.redesign-balance#balance-received` 提供的当前关系 `ev:request-source-file` 进入
- **场景前置** `story.redesign-balance#balance-received`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `handover_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-source-file`
- **详情读取** `GET /source-file-requests/{sourceFileRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.source-file-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-14T05:00:00Z"` · `$["handover_window"]` = `"24h"` · `$["id"]` = `"redesign-files-request"` · `$["started_at"]` = `"2026-12-13T13:00:00+08:00"`
- **拒绝条件** `HTTP 409` `guard.rejected` · `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/handover_window`

<a id="cap-write-route-request-8bb5ab6e-7e27-4c42-8-00bb59c1f2b5c74629c60aace23f7232d35dff28d516d28a7eccd89c27d382cf--interaction-425df2ba413b6d88805c5f92730bfe5b9b114e3e30265d9eb79cbf265cb8b4af"></a>

### 委托客户凭《尾款到账凭证》向设计方发出《源文件交付要求》。双方约定在 24 小时内交付 V3 的首页和产品页源文件。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-balance#balance-received`
- **关联任务** [服务端](tasks.md#implementation-task-d005f0a1c5425e92891a0aaf29b9f6d8d00a0b3169aedb55fd256654fc9d73a3) · [前端对接](tasks.md#implementation-task-2bef1ab89bea9cc3c03ee814137fbb8bf75fb799a1f54b202010710cceade460) · [HTTP 验收](tasks.md#implementation-task-40fdd59db5e8f8f9d736496053d3e425a6a2d801488be6e4b6b709f38853f13a)
- **输入责任** `handover_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.id` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.started_at` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.expired_at` · `8bb5ab6e-7e27-4c42-8ca2-772b50f9141d.handover_window`

<a id="cap-write-route-request-8bb5ab6e-7e27-4c42-8-00bb59c1f2b5c74629c60aace23f7232d35dff28d516d28a7eccd89c27d382cf--interaction-425df2ba413b6d88805c5f92730bfe5b9b114e3e30265d9eb79cbf265cb8b4af--b9b2ced5ee25316b3a9949dafa3027c633c78bd2524fa84e126a8a6d809ba1bf"></a>

#### `journey.redesign` / `story.redesign-files#files-request`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestSourceFile` · `POST /website-redesigns/{contractId}/source-files`
- **入口资格** 从 `story.redesign-balance#balance-received` 提供的当前关系 `ev:request-source-file` 进入
- **场景前置** `story.redesign-balance#balance-received`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `handover_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-source-file`
- **详情读取** `GET /source-file-requests/{sourceFileRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.source-file-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-14T05:00:00Z"` · `$["handover_window"]` = `"24h"` · `$["id"]` = `"redesign-files-request"` · `$["started_at"]` = `"2026-12-13T13:00:00+08:00"`

<a id="cap-write-route-request-8bb5ab6e-7e27-4c42-8-00bb59c1f2b5c74629c60aace23f7232d35dff28d516d28a7eccd89c27d382cf--interaction-425df2ba413b6d88805c5f92730bfe5b9b114e3e30265d9eb79cbf265cb8b4af--d520e2db274bd8c4a19086b8d584d758ee00f91e313e112f9112a12cb4dc50e4"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-files#files-request`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestSourceFile` · `POST /website-redesigns/{contractId}/source-files`
- **入口资格** 从 `story.redesign-balance#balance-received` 提供的当前关系 `ev:request-source-file` 进入
- **场景前置** `story.redesign-balance#balance-received`
- **资源绑定** `contractId` 来自 `journey.redesign_capture_5_0`
- **请求示例** `handover_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-source-file`
- **详情读取** `GET /source-file-requests/{sourceFileRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.source-file-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-14T05:00:00Z"` · `$["handover_window"]` = `"24h"` · `$["id"]` = `"redesign-files-request"` · `$["started_at"]` = `"2026-12-13T13:00:00+08:00"`

<a id="cap-write-route-request-9aa7dfbb-e1cc-4f0c-9-3bdb7b948dd45d1e0ffec815cb5273b8f1e08719ddd8050a1f8a48e8cefa415b"></a>

## [发起尾款结算单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-9aa7dfbb-e1cc-4f0c-9-3bdb7b948dd45d1e0ffec815cb5273b8f1e08719ddd8050a1f8a48e8cefa415b.json)

<a id="cap-write-route-request-9aa7dfbb-e1cc-4f0c-9-3bdb7b948dd45d1e0ffec815cb5273b8f1e08719ddd8050a1f8a48e8cefa415b--interaction-3abd4e439bb799cca5993d3a7b21d9a8a3e8baa1809bb3e955d25c0de88118df"></a>

### 设计方收到《客户定稿确认单》后核对《定金到账凭证》，合同总价 2 万元，已收定金 1 万元。本次首稿按期交付，延期扣减为零，设计方发出《尾款结算单》，请客户在 48 小时内支付余下的 1 万元。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#approved` · `story.redesign-balance#balance-request#discover`
- **关联任务** [服务端](tasks.md#implementation-task-d2258a1b229cbc8fac6d084e3b2dc23c6abcb00288f2bf22d29c25b0ef45219e) · [前端对接](tasks.md#implementation-task-37e76aa6da5483d5fc9628c84277986a5ec98caed4fb1e025a19afaf0a72f94a) · [HTTP 验收](tasks.md#implementation-task-67072d9b8b3bf261be64cd1372375644e26bd7b4f989e2f357dc0d4d4749f0de)
- **输入责任** `deduction_fen` · `user` · `int` · 必填
- **输入责任** `payment_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `balance_due_fen` · `service` · `int` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.id` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.started_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.expired_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.deduction_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.balance_due_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.payment_window`
- **失败与恢复** rule.balance-after-approval · 停止当前操作
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/deduction_fen` · 停止当前操作

<a id="cap-write-route-request-9aa7dfbb-e1cc-4f0c-9-3bdb7b948dd45d1e0ffec815cb5273b8f1e08719ddd8050a1f8a48e8cefa415b--interaction-3abd4e439bb799cca5993d3a7b21d9a8a3e8baa1809bb3e955d25c0de88118df--d24954918c104daf3a3ab13aff0fc4bcf5a961d05145d6e25ff0efd708b8b519"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-balance#balance-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestBalance` · `POST /website-redesigns/{contractId}/balances`
- **入口资格** 从 `story.redesign-balance#balance-request#discover` 提供的当前关系 `ev:request-balance` 进入
- **场景前置** `story.redesign-review#approved` · `story.redesign-balance#balance-request#discover`
- **资源绑定** `contractId` 来自 `story.redesign-balance_capture_5_0`
- **请求示例** `deduction_fen` = `0` · `payment_window` = `"48h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-balance`
- **详情读取** `GET /balance-requests/{balanceRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.balance-complete`
- **可读取的响应事实** `$["balance_due_fen"]` = `1000000` · `$["deduction_fen"]` = `0` · `$["expired_at"]` = `"2026-12-15T01:00:00Z"` · `$["id"]` = `"redesign-balance-request"` · `$["payment_window"]` = `"48h"` · `$["started_at"]` = `"2026-12-13T09:00:00+08:00"`

<a id="cap-write-route-request-9aa7dfbb-e1cc-4f0c-9-3bdb7b948dd45d1e0ffec815cb5273b8f1e08719ddd8050a1f8a48e8cefa415b--interaction-3abd4e439bb799cca5993d3a7b21d9a8a3e8baa1809bb3e955d25c0de88118df--d29e4af9f17240f60f323009b806739173cf80a76e70e58174d1c35c812e9d5f"></a>

#### `story.redesign-balance#balance-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestBalance` · `POST /website-redesigns/{contractId}/balances`
- **入口资格** 从 `story.redesign-balance#balance-request#discover` 提供的当前关系 `ev:request-balance` 进入
- **场景前置** `story.redesign-review#approved` · `story.redesign-balance#balance-request#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `deduction_fen` = `0` · `payment_window` = `"48h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-balance`
- **详情读取** `GET /balance-requests/{balanceRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.balance-complete`
- **可读取的响应事实** `$["balance_due_fen"]` = `1000000` · `$["deduction_fen"]` = `0` · `$["expired_at"]` = `"2026-12-15T01:00:00Z"` · `$["id"]` = `"redesign-balance-request"` · `$["payment_window"]` = `"48h"` · `$["started_at"]` = `"2026-12-13T09:00:00+08:00"`
- **拒绝条件** `HTTP 409` `guard.rejected` · `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/deduction_fen`

<a id="cap-write-route-request-9aa7dfbb-e1cc-4f0c-9-3bdb7b948dd45d1e0ffec815cb5273b8f1e08719ddd8050a1f8a48e8cefa415b--interaction-edfd4849a8062d1bd3232d09332c4ff6f5adff02b285d59859431e94b10e1391"></a>

### 设计方收到《客户定稿确认单》后核对《定金到账凭证》，合同总价 2 万元，已收定金 1 万元。本次首稿按期交付，延期扣减为零，设计方发出《尾款结算单》，请客户在 48 小时内支付余下的 1 万元。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#approved` · `story.redesign-balance#balance-request#discover`
- **关联任务** [服务端](tasks.md#implementation-task-d2258a1b229cbc8fac6d084e3b2dc23c6abcb00288f2bf22d29c25b0ef45219e) · [前端对接](tasks.md#implementation-task-37e76aa6da5483d5fc9628c84277986a5ec98caed4fb1e025a19afaf0a72f94a) · [HTTP 验收](tasks.md#implementation-task-67072d9b8b3bf261be64cd1372375644e26bd7b4f989e2f357dc0d4d4749f0de)
- **输入责任** `deduction_fen` · `user` · `int` · 必填
- **输入责任** `payment_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `balance_due_fen` · `service` · `int` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.id` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.started_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.expired_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.deduction_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.balance_due_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.payment_window`

<a id="cap-write-route-request-9aa7dfbb-e1cc-4f0c-9-3bdb7b948dd45d1e0ffec815cb5273b8f1e08719ddd8050a1f8a48e8cefa415b--interaction-edfd4849a8062d1bd3232d09332c4ff6f5adff02b285d59859431e94b10e1391--6cb2edce26d691bf0ffffb056b8111342aee0bb879784989eb751758fa8f65c1"></a>

#### `story.redesign-files` / `story.redesign-balance#balance-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestBalance` · `POST /website-redesigns/{contractId}/balances`
- **入口资格** 从 `story.redesign-balance#balance-request#discover` 提供的当前关系 `ev:request-balance` 进入
- **场景前置** `story.redesign-review#approved` · `story.redesign-balance#balance-request#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `deduction_fen` = `0` · `payment_window` = `"48h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-balance`
- **详情读取** `GET /balance-requests/{balanceRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.balance-complete`
- **可读取的响应事实** `$["balance_due_fen"]` = `1000000` · `$["deduction_fen"]` = `0` · `$["expired_at"]` = `"2026-12-15T01:00:00Z"` · `$["id"]` = `"redesign-balance-request"` · `$["payment_window"]` = `"48h"` · `$["started_at"]` = `"2026-12-13T09:00:00+08:00"`

<a id="cap-write-route-request-9aa7dfbb-e1cc-4f0c-9-3bdb7b948dd45d1e0ffec815cb5273b8f1e08719ddd8050a1f8a48e8cefa415b--interaction-f071dc3cd024cf5a4ef8a5570ca679cba1ffa2aefef83786ca453061703471ff"></a>

### 设计方收到《客户定稿确认单》后核对《定金到账凭证》，合同总价 2 万元，已收定金 1 万元。本次首稿按期交付，延期扣减为零，设计方发出《尾款结算单》，请客户在 48 小时内支付余下的 1 万元。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#approved` · `story.redesign-balance#balance-request#discover`
- **关联任务** [服务端](tasks.md#implementation-task-d2258a1b229cbc8fac6d084e3b2dc23c6abcb00288f2bf22d29c25b0ef45219e) · [前端对接](tasks.md#implementation-task-37e76aa6da5483d5fc9628c84277986a5ec98caed4fb1e025a19afaf0a72f94a) · [HTTP 验收](tasks.md#implementation-task-67072d9b8b3bf261be64cd1372375644e26bd7b4f989e2f357dc0d4d4749f0de)
- **输入责任** `deduction_fen` · `user` · `int` · 必填
- **输入责任** `payment_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `balance_due_fen` · `service` · `int` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.id` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.started_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.expired_at` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.deduction_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.balance_due_fen` · `9aa7dfbb-e1cc-4f0c-9d85-7e8f1da4f338.payment_window`

<a id="cap-write-route-request-9aa7dfbb-e1cc-4f0c-9-3bdb7b948dd45d1e0ffec815cb5273b8f1e08719ddd8050a1f8a48e8cefa415b--interaction-f071dc3cd024cf5a4ef8a5570ca679cba1ffa2aefef83786ca453061703471ff--240ee676fa425eec3183048ea9d4ca13036cf82a5f98c4bb6ddfb5de45b3a894"></a>

#### `journey.redesign` / `story.redesign-balance#balance-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestBalance` · `POST /website-redesigns/{contractId}/balances`
- **入口资格** 从 `story.redesign-balance#balance-request#discover` 提供的当前关系 `ev:request-balance` 进入
- **场景前置** `story.redesign-review#approved` · `story.redesign-balance#balance-request#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `deduction_fen` = `0` · `payment_window` = `"48h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-balance`
- **详情读取** `GET /balance-requests/{balanceRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.balance-complete`
- **可读取的响应事实** `$["balance_due_fen"]` = `1000000` · `$["deduction_fen"]` = `0` · `$["expired_at"]` = `"2026-12-15T01:00:00Z"` · `$["id"]` = `"redesign-balance-request"` · `$["payment_window"]` = `"48h"` · `$["started_at"]` = `"2026-12-13T09:00:00+08:00"`

<a id="cap-write-route-request-9aa7dfbb-e1cc-4f0c-9-3bdb7b948dd45d1e0ffec815cb5273b8f1e08719ddd8050a1f8a48e8cefa415b--interaction-f071dc3cd024cf5a4ef8a5570ca679cba1ffa2aefef83786ca453061703471ff--2dc59644a84d792e32c4caea87f845d91dd40158657d743f99eaec9c803a8157"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-balance#balance-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestBalance` · `POST /website-redesigns/{contractId}/balances`
- **入口资格** 从 `story.redesign-balance#balance-request#discover` 提供的当前关系 `ev:request-balance` 进入
- **场景前置** `story.redesign-review#approved` · `story.redesign-balance#balance-request#discover`
- **资源绑定** `contractId` 来自 `journey.redesign_capture_5_0`
- **请求示例** `deduction_fen` = `0` · `payment_window` = `"48h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-balance`
- **详情读取** `GET /balance-requests/{balanceRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.balance-complete`
- **可读取的响应事实** `$["balance_due_fen"]` = `1000000` · `$["deduction_fen"]` = `0` · `$["expired_at"]` = `"2026-12-15T01:00:00Z"` · `$["id"]` = `"redesign-balance-request"` · `$["payment_window"]` = `"48h"` · `$["started_at"]` = `"2026-12-13T09:00:00+08:00"`

<a id="cap-write-route-request-b5379e74-9f74-438c-8-88586df026c1d773712f10b8e38a59d56c9bf816223393357086a75394ab1218"></a>

## [发起定稿确认请求，开启一个有截止时间的履约窗口](slices/cap-write-route-request-b5379e74-9f74-438c-8-88586df026c1d773712f10b8e38a59d56c9bf816223393357086a75394ab1218.json)

<a id="cap-write-route-request-b5379e74-9f74-438c-8-88586df026c1d773712f10b8e38a59d56c9bf816223393357086a75394ab1218--interaction-0a1a1d40db4d6c27de08a2486a27886a3be946894d62196025153355cf8fc373"></a>

### 设计方依据《修订稿送审记录》向委托客户发出《定稿确认请求》。这次送审的是 V3，请客户在 48 小时内明确答复。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#second-revised`
- **关联任务** [服务端](tasks.md#implementation-task-ce79973271c5cfbf12f5829507b75cac3c82f007ae2fd466ab0d54debacec0ec) · [前端对接](tasks.md#implementation-task-72cd2555d19f65c733601777e3d5c193789e962f247ed4e598b4050d74f0d48c) · [HTTP 验收](tasks.md#implementation-task-4bee6f6600101fea2da14c37fdd3779a19b911901f6a64d7b3b018f6255b1255)
- **输入责任** `submitted_version` · `user` · `string` · 必填
- **输入责任** `review_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `b5379e74-9f74-438c-8f1b-7956281b0b77` · `b5379e74-9f74-438c-8f1b-7956281b0b77.id` · `b5379e74-9f74-438c-8f1b-7956281b0b77.started_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.expired_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.submitted_version` · `b5379e74-9f74-438c-8f1b-7956281b0b77.review_window`

<a id="cap-write-route-request-b5379e74-9f74-438c-8-88586df026c1d773712f10b8e38a59d56c9bf816223393357086a75394ab1218--interaction-0a1a1d40db4d6c27de08a2486a27886a3be946894d62196025153355cf8fc373--ccdeaae515f42232d67128f05f2ea6e41629abb043e820e74e2bc37549ace932"></a>

#### `journey.redesign` / `story.redesign-review#approval-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestFinalApproval` · `POST /website-redesigns/{contractId}/final-approvals`
- **入口资格** 从 `story.redesign-review#second-revised` 提供的当前关系 `ev:request-final-approval` 进入
- **场景前置** `story.redesign-review#second-revised`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `review_window` = `"48h"` · `submitted_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-final-approval`
- **详情读取** `GET /final-approval-requests/{finalApprovalRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.final-approval-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-14T02:30:00Z"` · `$["id"]` = `"redesign-approval-request"` · `$["review_window"]` = `"48h"` · `$["started_at"]` = `"2026-12-12T10:30:00+08:00"` · `$["submitted_version"]` = `"V3"`

<a id="cap-write-route-request-b5379e74-9f74-438c-8-88586df026c1d773712f10b8e38a59d56c9bf816223393357086a75394ab1218--interaction-0a1a1d40db4d6c27de08a2486a27886a3be946894d62196025153355cf8fc373--d84966d10c9ca253041c2022dae5e5d97f852d7cd7bf993322655a6b18430941"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-review#approval-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestFinalApproval` · `POST /website-redesigns/{contractId}/final-approvals`
- **入口资格** 从 `story.redesign-review#second-revised` 提供的当前关系 `ev:request-final-approval` 进入
- **场景前置** `story.redesign-review#second-revised`
- **资源绑定** `contractId` 来自 `journey.redesign_capture_5_0`
- **请求示例** `review_window` = `"48h"` · `submitted_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-final-approval`
- **详情读取** `GET /final-approval-requests/{finalApprovalRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.final-approval-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-14T02:30:00Z"` · `$["id"]` = `"redesign-approval-request"` · `$["review_window"]` = `"48h"` · `$["started_at"]` = `"2026-12-12T10:30:00+08:00"` · `$["submitted_version"]` = `"V3"`

<a id="cap-write-route-request-b5379e74-9f74-438c-8-88586df026c1d773712f10b8e38a59d56c9bf816223393357086a75394ab1218--interaction-5ce4eee2883a9f37325ff2716eb99d0b29572a3e3d52f735a6de2cca8f21c117"></a>

### 设计方依据《修订稿送审记录》向委托客户发出《定稿确认请求》。这次送审的是 V3，请客户在 48 小时内明确答复。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#second-revised`
- **关联任务** [服务端](tasks.md#implementation-task-ce79973271c5cfbf12f5829507b75cac3c82f007ae2fd466ab0d54debacec0ec) · [前端对接](tasks.md#implementation-task-72cd2555d19f65c733601777e3d5c193789e962f247ed4e598b4050d74f0d48c) · [HTTP 验收](tasks.md#implementation-task-4bee6f6600101fea2da14c37fdd3779a19b911901f6a64d7b3b018f6255b1255)
- **输入责任** `submitted_version` · `user` · `string` · 必填
- **输入责任** `review_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `b5379e74-9f74-438c-8f1b-7956281b0b77` · `b5379e74-9f74-438c-8f1b-7956281b0b77.id` · `b5379e74-9f74-438c-8f1b-7956281b0b77.started_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.expired_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.submitted_version` · `b5379e74-9f74-438c-8f1b-7956281b0b77.review_window`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/review_window` · 停止当前操作

<a id="cap-write-route-request-b5379e74-9f74-438c-8-88586df026c1d773712f10b8e38a59d56c9bf816223393357086a75394ab1218--interaction-5ce4eee2883a9f37325ff2716eb99d0b29572a3e3d52f735a6de2cca8f21c117--2919453b519e2d9fa6c9d386642638abd9633123fff8808fd0911f7faad717a9"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-review#approval-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestFinalApproval` · `POST /website-redesigns/{contractId}/final-approvals`
- **入口资格** 从 `story.redesign-review#second-revised` 提供的当前关系 `ev:request-final-approval` 进入
- **场景前置** `story.redesign-review#second-revised`
- **资源绑定** `contractId` 来自 `story.redesign-review_capture_5_0`
- **请求示例** `review_window` = `"48h"` · `submitted_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-final-approval`
- **详情读取** `GET /final-approval-requests/{finalApprovalRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.final-approval-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-14T02:30:00Z"` · `$["id"]` = `"redesign-approval-request"` · `$["review_window"]` = `"48h"` · `$["started_at"]` = `"2026-12-12T10:30:00+08:00"` · `$["submitted_version"]` = `"V3"`

<a id="cap-write-route-request-b5379e74-9f74-438c-8-88586df026c1d773712f10b8e38a59d56c9bf816223393357086a75394ab1218--interaction-5ce4eee2883a9f37325ff2716eb99d0b29572a3e3d52f735a6de2cca8f21c117--57a4fc443243ebff3493d5fa00d89688d59fae81e119c95c7e9c5649f6077d5d"></a>

#### `story.redesign-review#approval-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestFinalApproval` · `POST /website-redesigns/{contractId}/final-approvals`
- **入口资格** 从 `story.redesign-review#second-revised` 提供的当前关系 `ev:request-final-approval` 进入
- **场景前置** `story.redesign-review#second-revised`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `review_window` = `"48h"` · `submitted_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-final-approval`
- **详情读取** `GET /final-approval-requests/{finalApprovalRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.final-approval-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-14T02:30:00Z"` · `$["id"]` = `"redesign-approval-request"` · `$["review_window"]` = `"48h"` · `$["started_at"]` = `"2026-12-12T10:30:00+08:00"` · `$["submitted_version"]` = `"V3"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/review_window`

<a id="cap-write-route-request-b5379e74-9f74-438c-8-88586df026c1d773712f10b8e38a59d56c9bf816223393357086a75394ab1218--interaction-d99b310020308c21d1a4bd4b5ea74dcbaedac2847a3a83011b838c3e1c490598"></a>

### 设计方依据《修订稿送审记录》向委托客户发出《定稿确认请求》。这次送审的是 V3，请客户在 48 小时内明确答复。

- **角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **业务前置** `story.redesign-review#second-revised`
- **关联任务** [服务端](tasks.md#implementation-task-ce79973271c5cfbf12f5829507b75cac3c82f007ae2fd466ab0d54debacec0ec) · [前端对接](tasks.md#implementation-task-72cd2555d19f65c733601777e3d5c193789e962f247ed4e598b4050d74f0d48c) · [HTTP 验收](tasks.md#implementation-task-4bee6f6600101fea2da14c37fdd3779a19b911901f6a64d7b3b018f6255b1255)
- **输入责任** `submitted_version` · `user` · `string` · 必填
- **输入责任** `review_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `b5379e74-9f74-438c-8f1b-7956281b0b77` · `b5379e74-9f74-438c-8f1b-7956281b0b77.id` · `b5379e74-9f74-438c-8f1b-7956281b0b77.started_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.expired_at` · `b5379e74-9f74-438c-8f1b-7956281b0b77.submitted_version` · `b5379e74-9f74-438c-8f1b-7956281b0b77.review_window`

<a id="cap-write-route-request-b5379e74-9f74-438c-8-88586df026c1d773712f10b8e38a59d56c9bf816223393357086a75394ab1218--interaction-d99b310020308c21d1a4bd4b5ea74dcbaedac2847a3a83011b838c3e1c490598--733279d6cf38a76d4aee94a512fe4365767aec00a58b8ae79f9daba6c8a1acdb"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-review#approval-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestFinalApproval` · `POST /website-redesigns/{contractId}/final-approvals`
- **入口资格** 从 `story.redesign-review#second-revised` 提供的当前关系 `ev:request-final-approval` 进入
- **场景前置** `story.redesign-review#second-revised`
- **资源绑定** `contractId` 来自 `story.redesign-balance_capture_5_0`
- **请求示例** `review_window` = `"48h"` · `submitted_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-final-approval`
- **详情读取** `GET /final-approval-requests/{finalApprovalRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.final-approval-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-14T02:30:00Z"` · `$["id"]` = `"redesign-approval-request"` · `$["review_window"]` = `"48h"` · `$["started_at"]` = `"2026-12-12T10:30:00+08:00"` · `$["submitted_version"]` = `"V3"`

<a id="cap-write-route-request-b5379e74-9f74-438c-8-88586df026c1d773712f10b8e38a59d56c9bf816223393357086a75394ab1218--interaction-d99b310020308c21d1a4bd4b5ea74dcbaedac2847a3a83011b838c3e1c490598--188979b2b67af99a4a1a698f329910d3fada58978ac0d4a7a3d69b31456c1490"></a>

#### `story.redesign-balance` / `story.redesign-review#approval-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestFinalApproval` · `POST /website-redesigns/{contractId}/final-approvals`
- **入口资格** 从 `story.redesign-review#second-revised` 提供的当前关系 `ev:request-final-approval` 进入
- **场景前置** `story.redesign-review#second-revised`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `review_window` = `"48h"` · `submitted_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-final-approval`
- **详情读取** `GET /final-approval-requests/{finalApprovalRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.final-approval-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-14T02:30:00Z"` · `$["id"]` = `"redesign-approval-request"` · `$["review_window"]` = `"48h"` · `$["started_at"]` = `"2026-12-12T10:30:00+08:00"` · `$["submitted_version"]` = `"V3"`

<a id="cap-write-route-request-b5379e74-9f74-438c-8-88586df026c1d773712f10b8e38a59d56c9bf816223393357086a75394ab1218--interaction-d99b310020308c21d1a4bd4b5ea74dcbaedac2847a3a83011b838c3e1c490598--38a6a931e0848f71d08ba5964e3b71b3bf9927f247721bc1f1cbe0564b32121b"></a>

#### `story.redesign-files` / `story.redesign-review#approval-request`

- **执行角色** `54d3a865-eb0f-5b8b-9112-8266dffe9fa3`
- **入口操作** `requestRequestFinalApproval` · `POST /website-redesigns/{contractId}/final-approvals`
- **入口资格** 从 `story.redesign-review#second-revised` 提供的当前关系 `ev:request-final-approval` 进入
- **场景前置** `story.redesign-review#second-revised`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `review_window` = `"48h"` · `submitted_version` = `"V3"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-final-approval`
- **详情读取** `GET /final-approval-requests/{finalApprovalRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.final-approval-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-14T02:30:00Z"` · `$["id"]` = `"redesign-approval-request"` · `$["review_window"]` = `"48h"` · `$["started_at"]` = `"2026-12-12T10:30:00+08:00"` · `$["submitted_version"]` = `"V3"`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8"></a>

## [发起免费大改要求，开启一个有截止时间的履约窗口](slices/cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8.json)

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-08fd6efc47e36c57cebe74feafc73a1a772c464cb9fe4707bcb0d9fe66d6838a"></a>

### 委托客户审阅《设计稿送审记录》中的 V1，要求把首页的产品入口放在更醒目的位置。双方约定第一轮免费大改在 24 小时内完成。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-draft#draft-delivered` · `story.redesign-review#first-revision#discover`
- **关联任务** [服务端](tasks.md#implementation-task-0891bf2c193b0a1b4c5b6ce7f6ddc7843099b083c2daa0e5f0d9c635b2b0e9e1) · [前端对接](tasks.md#implementation-task-b09d1eb30a9f6f550e8399236b470b01fd8acf2ad9705b2625777a3702009197) · [HTTP 验收](tasks.md#implementation-task-c7e7704ba58ab23eb1b7a5089850b10ba17b79ea4432513c98f37e8feeab09e0)
- **输入责任** `revision_round` · `user` · `int` · 必填
- **输入责任** `feedback` · `user` · `string` · 必填
- **输入责任** `revision_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `efe436a5-b650-43c5-8e3d-deb64f267a2c` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.id` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.started_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.expired_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_round` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.feedback` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_window`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-08fd6efc47e36c57cebe74feafc73a1a772c464cb9fe4707bcb0d9fe66d6838a--b44ee885b632835754654dc786784f62ddf35c16b38c169c61e9189fe34bea9e"></a>

#### `journey.redesign` / `story.redesign-review#first-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-draft#draft-delivered` · `story.redesign-review#first-revision#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `feedback` = `"突出首页的产品入口"` · `revision_round` = `1` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T08:00:00Z"` · `$["feedback"]` = `"突出首页的产品入口"` · `$["id"]` = `"redesign-first-revision"` · `$["revision_round"]` = `1` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-10T16:00:00+08:00"`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-08fd6efc47e36c57cebe74feafc73a1a772c464cb9fe4707bcb0d9fe66d6838a--5702b3f646eede1efdf36dc34d47bf4122065d74873cace7a0c7e0028169662d"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-review#first-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-draft#draft-delivered` · `story.redesign-review#first-revision#discover`
- **资源绑定** `contractId` 来自 `journey.redesign_capture_5_0`
- **请求示例** `feedback` = `"突出首页的产品入口"` · `revision_round` = `1` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T08:00:00Z"` · `$["feedback"]` = `"突出首页的产品入口"` · `$["id"]` = `"redesign-first-revision"` · `$["revision_round"]` = `1` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-10T16:00:00+08:00"`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-2460a10297ee7c1bdca46da8b02f5129249968bb7548a112a351512588435356"></a>

### 委托客户审阅《设计稿送审记录》中的 V1，要求把首页的产品入口放在更醒目的位置。双方约定第一轮免费大改在 24 小时内完成。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-draft#draft-delivered` · `story.redesign-review#first-revision#discover`
- **关联任务** [服务端](tasks.md#implementation-task-0891bf2c193b0a1b4c5b6ce7f6ddc7843099b083c2daa0e5f0d9c635b2b0e9e1) · [前端对接](tasks.md#implementation-task-b09d1eb30a9f6f550e8399236b470b01fd8acf2ad9705b2625777a3702009197) · [HTTP 验收](tasks.md#implementation-task-c7e7704ba58ab23eb1b7a5089850b10ba17b79ea4432513c98f37e8feeab09e0)
- **输入责任** `revision_round` · `user` · `int` · 必填
- **输入责任** `feedback` · `user` · `string` · 必填
- **输入责任** `revision_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `efe436a5-b650-43c5-8e3d-deb64f267a2c` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.id` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.started_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.expired_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_round` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.feedback` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_window`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/feedback` · 停止当前操作

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-2460a10297ee7c1bdca46da8b02f5129249968bb7548a112a351512588435356--42a88f780229b9f38e135cbb2f6a9fe189acbc19db2059861b1c51c8368ead49"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-review#first-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-draft#draft-delivered` · `story.redesign-review#first-revision#discover`
- **资源绑定** `contractId` 来自 `story.redesign-review_capture_5_0`
- **请求示例** `feedback` = `"突出首页的产品入口"` · `revision_round` = `1` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T08:00:00Z"` · `$["feedback"]` = `"突出首页的产品入口"` · `$["id"]` = `"redesign-first-revision"` · `$["revision_round"]` = `1` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-10T16:00:00+08:00"`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-2460a10297ee7c1bdca46da8b02f5129249968bb7548a112a351512588435356--1b800f84cf287a35734e83e616fc0fd12b6ee7b835f2b67a3460efbec976c99d"></a>

#### `story.redesign-review#first-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-draft#draft-delivered` · `story.redesign-review#first-revision#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `feedback` = `"突出首页的产品入口"` · `revision_round` = `1` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T08:00:00Z"` · `$["feedback"]` = `"突出首页的产品入口"` · `$["id"]` = `"redesign-first-revision"` · `$["revision_round"]` = `1` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-10T16:00:00+08:00"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/feedback`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-56a4a073cf0788ddff7a1dbd14ca4ed502aa5703cd0c0665b606d203970ae2a0"></a>

### 委托客户核对 V2 的《修订稿送审记录》，提出在产品页增加规格对比区。双方约定第二轮免费大改也在 24 小时内完成。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision#discover`
- **关联任务** [服务端](tasks.md#implementation-task-0891bf2c193b0a1b4c5b6ce7f6ddc7843099b083c2daa0e5f0d9c635b2b0e9e1) · [前端对接](tasks.md#implementation-task-b09d1eb30a9f6f550e8399236b470b01fd8acf2ad9705b2625777a3702009197) · [HTTP 验收](tasks.md#implementation-task-c7e7704ba58ab23eb1b7a5089850b10ba17b79ea4432513c98f37e8feeab09e0)
- **输入责任** `revision_round` · `user` · `int` · 必填
- **输入责任** `feedback` · `user` · `string` · 必填
- **输入责任** `revision_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `efe436a5-b650-43c5-8e3d-deb64f267a2c` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.id` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.started_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.expired_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_round` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.feedback` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_window`
- **失败与恢复** rule.free-revision-limit · 停止当前操作

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-56a4a073cf0788ddff7a1dbd14ca4ed502aa5703cd0c0665b606d203970ae2a0--5d54d53f2ad130e0bb5725a9bd7944775d44d734727a5a3db508804eb636bc5c"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-review#second-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision#discover`
- **资源绑定** `contractId` 来自 `story.redesign-review_capture_5_0`
- **请求示例** `feedback` = `"在产品页增加规格对比区"` · `revision_round` = `2` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-12T07:00:00Z"` · `$["feedback"]` = `"在产品页增加规格对比区"` · `$["id"]` = `"redesign-second-revision"` · `$["revision_round"]` = `2` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-11T15:00:00+08:00"`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-56a4a073cf0788ddff7a1dbd14ca4ed502aa5703cd0c0665b606d203970ae2a0--470bb903c1c5b6ebde3028255af11257bf28242a1a2cd1e413aa5f26af3ad525"></a>

#### `story.redesign-review#second-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `feedback` = `"在产品页增加规格对比区"` · `revision_round` = `2` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-12T07:00:00Z"` · `$["feedback"]` = `"在产品页增加规格对比区"` · `$["id"]` = `"redesign-second-revision"` · `$["revision_round"]` = `2` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-11T15:00:00+08:00"`
- **拒绝条件** `HTTP 422` `guard.rejected`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-8581b2dd9869195b7a0d6c96e168a7ffb79b878f579a156d0495a4b31781aa41"></a>

### 委托客户核对 V2 的《修订稿送审记录》，提出在产品页增加规格对比区。双方约定第二轮免费大改也在 24 小时内完成。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision#discover`
- **关联任务** [服务端](tasks.md#implementation-task-0891bf2c193b0a1b4c5b6ce7f6ddc7843099b083c2daa0e5f0d9c635b2b0e9e1) · [前端对接](tasks.md#implementation-task-b09d1eb30a9f6f550e8399236b470b01fd8acf2ad9705b2625777a3702009197) · [HTTP 验收](tasks.md#implementation-task-c7e7704ba58ab23eb1b7a5089850b10ba17b79ea4432513c98f37e8feeab09e0)
- **输入责任** `revision_round` · `user` · `int` · 必填
- **输入责任** `feedback` · `user` · `string` · 必填
- **输入责任** `revision_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `efe436a5-b650-43c5-8e3d-deb64f267a2c` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.id` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.started_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.expired_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_round` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.feedback` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_window`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-8581b2dd9869195b7a0d6c96e168a7ffb79b878f579a156d0495a4b31781aa41--2ab664e6ae6f8f8dbc462eae2448560879d2300d0605aeeaaef2a9a31d36a1d6"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-review#second-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision#discover`
- **资源绑定** `contractId` 来自 `story.redesign-balance_capture_5_0`
- **请求示例** `feedback` = `"在产品页增加规格对比区"` · `revision_round` = `2` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-12T07:00:00Z"` · `$["feedback"]` = `"在产品页增加规格对比区"` · `$["id"]` = `"redesign-second-revision"` · `$["revision_round"]` = `2` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-11T15:00:00+08:00"`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-8581b2dd9869195b7a0d6c96e168a7ffb79b878f579a156d0495a4b31781aa41--f89ffa332d2520f57de2839778e5ece1f2267ae3badfd8923abba761ebed4b5b"></a>

#### `story.redesign-balance` / `story.redesign-review#second-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `feedback` = `"在产品页增加规格对比区"` · `revision_round` = `2` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-12T07:00:00Z"` · `$["feedback"]` = `"在产品页增加规格对比区"` · `$["id"]` = `"redesign-second-revision"` · `$["revision_round"]` = `2` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-11T15:00:00+08:00"`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-8581b2dd9869195b7a0d6c96e168a7ffb79b878f579a156d0495a4b31781aa41--ffb094c9c073009e707415f211573b1f52892ce970b31772a315b30cf64e9ed4"></a>

#### `story.redesign-files` / `story.redesign-review#second-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `feedback` = `"在产品页增加规格对比区"` · `revision_round` = `2` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-12T07:00:00Z"` · `$["feedback"]` = `"在产品页增加规格对比区"` · `$["id"]` = `"redesign-second-revision"` · `$["revision_round"]` = `2` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-11T15:00:00+08:00"`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-db03f07327ea2fd433fe8d2162c721a5b3c6c9ed5e624d4b678b09c07d7f295b"></a>

### 委托客户审阅《设计稿送审记录》中的 V1，要求把首页的产品入口放在更醒目的位置。双方约定第一轮免费大改在 24 小时内完成。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-draft#draft-delivered` · `story.redesign-review#first-revision#discover`
- **关联任务** [服务端](tasks.md#implementation-task-0891bf2c193b0a1b4c5b6ce7f6ddc7843099b083c2daa0e5f0d9c635b2b0e9e1) · [前端对接](tasks.md#implementation-task-b09d1eb30a9f6f550e8399236b470b01fd8acf2ad9705b2625777a3702009197) · [HTTP 验收](tasks.md#implementation-task-c7e7704ba58ab23eb1b7a5089850b10ba17b79ea4432513c98f37e8feeab09e0)
- **输入责任** `revision_round` · `user` · `int` · 必填
- **输入责任** `feedback` · `user` · `string` · 必填
- **输入责任** `revision_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `efe436a5-b650-43c5-8e3d-deb64f267a2c` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.id` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.started_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.expired_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_round` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.feedback` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_window`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-db03f07327ea2fd433fe8d2162c721a5b3c6c9ed5e624d4b678b09c07d7f295b--b0e17d7de01bddf68cd7b46053ea32e68713fb6166192b87f1dde86ce8f9034a"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-review#first-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-draft#draft-delivered` · `story.redesign-review#first-revision#discover`
- **资源绑定** `contractId` 来自 `story.redesign-balance_capture_5_0`
- **请求示例** `feedback` = `"突出首页的产品入口"` · `revision_round` = `1` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T08:00:00Z"` · `$["feedback"]` = `"突出首页的产品入口"` · `$["id"]` = `"redesign-first-revision"` · `$["revision_round"]` = `1` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-10T16:00:00+08:00"`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-db03f07327ea2fd433fe8d2162c721a5b3c6c9ed5e624d4b678b09c07d7f295b--ee284c26a4f57f8ea63038177ebcc3c8a08c03fe9ce8b0eb07ffdfc110f294de"></a>

#### `story.redesign-balance` / `story.redesign-review#first-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-draft#draft-delivered` · `story.redesign-review#first-revision#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `feedback` = `"突出首页的产品入口"` · `revision_round` = `1` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T08:00:00Z"` · `$["feedback"]` = `"突出首页的产品入口"` · `$["id"]` = `"redesign-first-revision"` · `$["revision_round"]` = `1` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-10T16:00:00+08:00"`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-db03f07327ea2fd433fe8d2162c721a5b3c6c9ed5e624d4b678b09c07d7f295b--05c5772374b0fa359e132a80f49269807cd01b8536a11a0fa59a457289099b29"></a>

#### `story.redesign-files` / `story.redesign-review#first-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#first-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-draft#draft-delivered` · `story.redesign-review#first-revision#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `feedback` = `"突出首页的产品入口"` · `revision_round` = `1` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-11T08:00:00Z"` · `$["feedback"]` = `"突出首页的产品入口"` · `$["id"]` = `"redesign-first-revision"` · `$["revision_round"]` = `1` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-10T16:00:00+08:00"`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-e597d7fe1593a1b71cd63957c8cc268ba1093dbc04dfd8b9d4febb5b8537cb35"></a>

### 委托客户核对 V2 的《修订稿送审记录》，提出在产品页增加规格对比区。双方约定第二轮免费大改也在 24 小时内完成。

- **角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **业务前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision#discover`
- **关联任务** [服务端](tasks.md#implementation-task-0891bf2c193b0a1b4c5b6ce7f6ddc7843099b083c2daa0e5f0d9c635b2b0e9e1) · [前端对接](tasks.md#implementation-task-b09d1eb30a9f6f550e8399236b470b01fd8acf2ad9705b2625777a3702009197) · [HTTP 验收](tasks.md#implementation-task-c7e7704ba58ab23eb1b7a5089850b10ba17b79ea4432513c98f37e8feeab09e0)
- **输入责任** `revision_round` · `user` · `int` · 必填
- **输入责任** `feedback` · `user` · `string` · 必填
- **输入责任** `revision_window` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `efe436a5-b650-43c5-8e3d-deb64f267a2c` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.id` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.started_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.expired_at` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_round` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.feedback` · `efe436a5-b650-43c5-8e3d-deb64f267a2c.revision_window`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-e597d7fe1593a1b71cd63957c8cc268ba1093dbc04dfd8b9d4febb5b8537cb35--96c79592a9ecb079364a28aacde995497929f1748fb7e7cb4d12f2b9190c7a84"></a>

#### `journey.redesign` / `story.redesign-review#second-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `feedback` = `"在产品页增加规格对比区"` · `revision_round` = `2` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-12T07:00:00Z"` · `$["feedback"]` = `"在产品页增加规格对比区"` · `$["id"]` = `"redesign-second-revision"` · `$["revision_round"]` = `2` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-11T15:00:00+08:00"`

<a id="cap-write-route-request-efe436a5-b650-43c5-8-d201169ae2650dd154ff2222a77c5795bff2cf399a55a100419950a93b1883a8--interaction-e597d7fe1593a1b71cd63957c8cc268ba1093dbc04dfd8b9d4febb5b8537cb35--605cc71cfc3fe10debc6969a9718fd1ff368736c0c0409630043397f440df41c"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-review#second-revision`

- **执行角色** `ba84f00c-06e7-5cb5-9f78-0fa25df35c1d`
- **入口操作** `requestRequestMajorRevision` · `POST /website-redesigns/{contractId}/major-revisions`
- **入口资格** 从 `story.redesign-review#second-revision#discover` 提供的当前关系 `ev:request-major-revision` 进入
- **场景前置** `story.redesign-review#first-revised` · `story.redesign-review#second-revision#discover`
- **资源绑定** `contractId` 来自 `journey.redesign_capture_5_0`
- **请求示例** `feedback` = `"在产品页增加规格对比区"` · `revision_round` = `2` · `revision_window` = `"24h"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-major-revision`
- **详情读取** `GET /major-revision-requests/{majorRevisionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.major-revision-complete`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-12T07:00:00Z"` · `$["feedback"]` = `"在产品页增加规格对比区"` · `$["id"]` = `"redesign-second-revision"` · `$["revision_round"]` = `2` · `$["revision_window"]` = `"24h"` · `$["started_at"]` = `"2026-12-11T15:00:00+08:00"`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e"></a>

## [接受改版报价与排期单并签署官网改版合同](slices/cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e.json)

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-135963a5d2c7aaf3cff949d80e27fa16d4c1fd6507c1416d75509137664ffc81"></a>

### 模拟演练中，12月3日9时，询价客户接受《改版报价与排期单》，作为委托客户与设计方签署《官网改版合同》，约定首页和产品页设计及源文件总价20,000元，12月11日18时前交稿。客户先付一半定金，设计方再开工，最多免费大改两轮，客户确认定稿并结清尾款后交源文件。客户中途取消，定金不退，设计方延期交稿则按天扣尾款。

- **角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **业务前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **关联任务** [服务端](tasks.md#implementation-task-362be72ccaed046a0d0351db8dca1a0b17731b783bb1d629f910f3f4778df09e) · [前端对接](tasks.md#implementation-task-d9e8eafb37a3e149c69cead919fa90f3d40f1ee5d8dd861e80d67a28c68e903c) · [HTTP 验收](tasks.md#implementation-task-aed4abab81d191a9a025fba4974eac8f568ee0290d99d45e9aaccf294585c78f)
- **输入责任** `price_fen` · `user` · `int` · 必填
- **输入责任** `draft_due_at` · `user` · `timestamp` · 必填
- **输入责任** `scope` · `user` · `string` · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.id` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.signed_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.price_fen` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.draft_due_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.scope`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/draft_due_at` · 停止当前操作

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-135963a5d2c7aaf3cff949d80e27fa16d4c1fd6507c1416d75509137664ffc81--8fea0772f947aa724220e6ad279a2d4ec375ec6b7bb0ab10a460bf09c231d090"></a>

#### `read.context-redesign-quote-c3ebd96ba7f1` / `story.redesign-deposit#sign`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `sign-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `POST /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **入口资格** 从 `story.redesign-deposit#sign#discover` 提供的当前关系 `ev:sign-website-redesign` 进入
- **场景前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **资源绑定** `redesignQuoteId` 来自 `story.redesign-deposit_capture_3_0`
- **请求示例** `draft_due_at` = `"2026-12-11T18:00:00+08:00"` · `price_fen` = `2000000` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:child-balances` · `ev:child-deposits` · `ev:child-design-drafts` · `ev:child-final-approvals` · `ev:child-major-revisions` · `ev:child-source-files` · `ev:proposal`
- **响应中不可用的关系** `ev:request-balance` · `ev:request-deposit` · `ev:request-design-draft` · `ev:request-final-approval` · `ev:request-major-revision` · `ev:request-source-file`
- **详情读取** `GET /website-redesigns/{contractId}`
- **可读取的响应事实** `$["draft_due_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["id"]` = `"redesign-sign"` · `$["price_fen"]` = `2000000` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["signed_at"]` = `"2026-12-03T09:00:00+08:00"`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-135963a5d2c7aaf3cff949d80e27fa16d4c1fd6507c1416d75509137664ffc81--806c7af986a2f877ca5eeeba6ac2df70123b75040a6ca7ec5993f5bc82469a62"></a>

#### `read.context-website-redesign-c3ebd96ba7f1` / `story.redesign-deposit#sign`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `sign-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `POST /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **入口资格** 从 `story.redesign-deposit#sign#discover` 提供的当前关系 `ev:sign-website-redesign` 进入
- **场景前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **资源绑定** `redesignQuoteId` 来自 `story.redesign-deposit_capture_3_0`
- **请求示例** `draft_due_at` = `"2026-12-11T18:00:00+08:00"` · `price_fen` = `2000000` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:child-balances` · `ev:child-deposits` · `ev:child-design-drafts` · `ev:child-final-approvals` · `ev:child-major-revisions` · `ev:child-source-files` · `ev:proposal`
- **响应中不可用的关系** `ev:request-balance` · `ev:request-deposit` · `ev:request-design-draft` · `ev:request-final-approval` · `ev:request-major-revision` · `ev:request-source-file`
- **详情读取** `GET /website-redesigns/{contractId}`
- **可读取的响应事实** `$["draft_due_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["id"]` = `"redesign-sign"` · `$["price_fen"]` = `2000000` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["signed_at"]` = `"2026-12-03T09:00:00+08:00"`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-135963a5d2c7aaf3cff949d80e27fa16d4c1fd6507c1416d75509137664ffc81--5c9792a4e723ad77b6c76dd6e45431b49f24324503bd1efdebf06191ebd23d3c"></a>

#### `story.redesign-deposit#sign`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `sign-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `POST /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **入口资格** 从 `story.redesign-deposit#sign#discover` 提供的当前关系 `ev:sign-website-redesign` 进入
- **场景前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **资源绑定** `redesignQuoteId` 来自 `capture_3_0`
- **请求示例** `draft_due_at` = `"2026-12-11T18:00:00+08:00"` · `price_fen` = `2000000` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:child-balances` · `ev:child-deposits` · `ev:child-design-drafts` · `ev:child-final-approvals` · `ev:child-major-revisions` · `ev:child-source-files` · `ev:proposal`
- **响应中不可用的关系** `ev:request-balance` · `ev:request-deposit` · `ev:request-design-draft` · `ev:request-final-approval` · `ev:request-major-revision` · `ev:request-source-file`
- **详情读取** `GET /website-redesigns/{contractId}`
- **可读取的响应事实** `$["draft_due_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["id"]` = `"redesign-sign"` · `$["price_fen"]` = `2000000` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["signed_at"]` = `"2026-12-03T09:00:00+08:00"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/signed_at` · `HTTP 422` `input.invalid` `/draft_due_at`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-1d299dc616e53ebf732131e20ecad69df7d96a87c7a1abe23f46ff688d105872"></a>

### 模拟演练中，12月3日9时，询价客户接受《改版报价与排期单》，作为委托客户与设计方签署《官网改版合同》，约定首页和产品页设计及源文件总价20,000元，12月11日18时前交稿。客户先付一半定金，设计方再开工，最多免费大改两轮，客户确认定稿并结清尾款后交源文件。客户中途取消，定金不退，设计方延期交稿则按天扣尾款。

- **角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **业务前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **关联任务** [服务端](tasks.md#implementation-task-362be72ccaed046a0d0351db8dca1a0b17731b783bb1d629f910f3f4778df09e) · [前端对接](tasks.md#implementation-task-d9e8eafb37a3e149c69cead919fa90f3d40f1ee5d8dd861e80d67a28c68e903c) · [HTTP 验收](tasks.md#implementation-task-aed4abab81d191a9a025fba4974eac8f568ee0290d99d45e9aaccf294585c78f)
- **输入责任** `price_fen` · `user` · `int` · 必填
- **输入责任** `draft_due_at` · `user` · `timestamp` · 必填
- **输入责任** `scope` · `user` · `string` · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.id` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.signed_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.price_fen` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.draft_due_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.scope`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-1d299dc616e53ebf732131e20ecad69df7d96a87c7a1abe23f46ff688d105872--98cf0d91d9ac525c74161014368abe8f5fa7d2da11be38cf6e8c9803763c0aaf"></a>

#### `journey.redesign` / `story.redesign-deposit#sign`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `sign-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `POST /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **入口资格** 从 `story.redesign-deposit#sign#discover` 提供的当前关系 `ev:sign-website-redesign` 进入
- **场景前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **资源绑定** `redesignQuoteId` 来自 `capture_3_0`
- **请求示例** `draft_due_at` = `"2026-12-11T18:00:00+08:00"` · `price_fen` = `2000000` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:child-balances` · `ev:child-deposits` · `ev:child-design-drafts` · `ev:child-final-approvals` · `ev:child-major-revisions` · `ev:child-source-files` · `ev:proposal`
- **响应中不可用的关系** `ev:request-balance` · `ev:request-deposit` · `ev:request-design-draft` · `ev:request-final-approval` · `ev:request-major-revision` · `ev:request-source-file`
- **详情读取** `GET /website-redesigns/{contractId}`
- **可读取的响应事实** `$["draft_due_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["id"]` = `"redesign-sign"` · `$["price_fen"]` = `2000000` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["signed_at"]` = `"2026-12-03T09:00:00+08:00"`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-1d299dc616e53ebf732131e20ecad69df7d96a87c7a1abe23f46ff688d105872--ae90b572332ce19eee2f792ede8c50399d62580bf1e7df229afa6dd1d735b7c5"></a>

#### `read.context-website-redesign-bd0a24793ecc` / `story.redesign-deposit#sign`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `sign-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `POST /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **入口资格** 从 `story.redesign-deposit#sign#discover` 提供的当前关系 `ev:sign-website-redesign` 进入
- **场景前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **资源绑定** `redesignQuoteId` 来自 `journey.redesign_capture_3_0`
- **请求示例** `draft_due_at` = `"2026-12-11T18:00:00+08:00"` · `price_fen` = `2000000` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:child-balances` · `ev:child-deposits` · `ev:child-design-drafts` · `ev:child-final-approvals` · `ev:child-major-revisions` · `ev:child-source-files` · `ev:proposal`
- **响应中不可用的关系** `ev:request-balance` · `ev:request-deposit` · `ev:request-design-draft` · `ev:request-final-approval` · `ev:request-major-revision` · `ev:request-source-file`
- **详情读取** `GET /website-redesigns/{contractId}`
- **可读取的响应事实** `$["draft_due_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["id"]` = `"redesign-sign"` · `$["price_fen"]` = `2000000` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["signed_at"]` = `"2026-12-03T09:00:00+08:00"`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-fa559b3bc41356f43c424a4cbd1223e2875937050a352d90cc4baf1c57aebc43"></a>

### 模拟演练中，12月3日9时，询价客户接受《改版报价与排期单》，作为委托客户与设计方签署《官网改版合同》，约定首页和产品页设计及源文件总价20,000元，12月11日18时前交稿。客户先付一半定金，设计方再开工，最多免费大改两轮，客户确认定稿并结清尾款后交源文件。客户中途取消，定金不退，设计方延期交稿则按天扣尾款。

- **角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **业务前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **关联任务** [服务端](tasks.md#implementation-task-362be72ccaed046a0d0351db8dca1a0b17731b783bb1d629f910f3f4778df09e) · [前端对接](tasks.md#implementation-task-d9e8eafb37a3e149c69cead919fa90f3d40f1ee5d8dd861e80d67a28c68e903c) · [HTTP 验收](tasks.md#implementation-task-aed4abab81d191a9a025fba4974eac8f568ee0290d99d45e9aaccf294585c78f)
- **输入责任** `price_fen` · `user` · `int` · 必填
- **输入责任** `draft_due_at` · `user` · `timestamp` · 必填
- **输入责任** `scope` · `user` · `string` · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.id` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.signed_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.price_fen` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.draft_due_at` · `d5e7b78b-39e4-4f5d-8e25-860ecfef67c0.scope`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-fa559b3bc41356f43c424a4cbd1223e2875937050a352d90cc4baf1c57aebc43--bc9598a839a066b23839831633e2edd0a155beda3e79853f96b63bbd8fa4140b"></a>

#### `read.context-website-redesign-298b5e3cb1cf` / `story.redesign-deposit#sign`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `sign-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `POST /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **入口资格** 从 `story.redesign-deposit#sign#discover` 提供的当前关系 `ev:sign-website-redesign` 进入
- **场景前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **资源绑定** `redesignQuoteId` 来自 `story.redesign-draft_capture_3_0`
- **请求示例** `draft_due_at` = `"2026-12-11T18:00:00+08:00"` · `price_fen` = `2000000` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:child-balances` · `ev:child-deposits` · `ev:child-design-drafts` · `ev:child-final-approvals` · `ev:child-major-revisions` · `ev:child-source-files` · `ev:proposal`
- **响应中不可用的关系** `ev:request-balance` · `ev:request-deposit` · `ev:request-design-draft` · `ev:request-final-approval` · `ev:request-major-revision` · `ev:request-source-file`
- **详情读取** `GET /website-redesigns/{contractId}`
- **可读取的响应事实** `$["draft_due_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["id"]` = `"redesign-sign"` · `$["price_fen"]` = `2000000` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["signed_at"]` = `"2026-12-03T09:00:00+08:00"`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-fa559b3bc41356f43c424a4cbd1223e2875937050a352d90cc4baf1c57aebc43--43b73c36544ce581c20c2c1ffe2dcbc9394326d39a6251fd9872cf74db10193d"></a>

#### `read.context-website-redesign-e8687f000606` / `story.redesign-deposit#sign`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `sign-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `POST /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **入口资格** 从 `story.redesign-deposit#sign#discover` 提供的当前关系 `ev:sign-website-redesign` 进入
- **场景前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **资源绑定** `redesignQuoteId` 来自 `story.redesign-balance_capture_3_0`
- **请求示例** `draft_due_at` = `"2026-12-11T18:00:00+08:00"` · `price_fen` = `2000000` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:child-balances` · `ev:child-deposits` · `ev:child-design-drafts` · `ev:child-final-approvals` · `ev:child-major-revisions` · `ev:child-source-files` · `ev:proposal`
- **响应中不可用的关系** `ev:request-balance` · `ev:request-deposit` · `ev:request-design-draft` · `ev:request-final-approval` · `ev:request-major-revision` · `ev:request-source-file`
- **详情读取** `GET /website-redesigns/{contractId}`
- **可读取的响应事实** `$["draft_due_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["id"]` = `"redesign-sign"` · `$["price_fen"]` = `2000000` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["signed_at"]` = `"2026-12-03T09:00:00+08:00"`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-fa559b3bc41356f43c424a4cbd1223e2875937050a352d90cc4baf1c57aebc43--229efe8dedddb8ba56bbb92bbeb430946b61954a130f22e15c061f0fcbf7d133"></a>

#### `read.context-website-redesign-f126108a8079` / `story.redesign-deposit#sign`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `sign-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `POST /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **入口资格** 从 `story.redesign-deposit#sign#discover` 提供的当前关系 `ev:sign-website-redesign` 进入
- **场景前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **资源绑定** `redesignQuoteId` 来自 `story.redesign-review_capture_3_0`
- **请求示例** `draft_due_at` = `"2026-12-11T18:00:00+08:00"` · `price_fen` = `2000000` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:child-balances` · `ev:child-deposits` · `ev:child-design-drafts` · `ev:child-final-approvals` · `ev:child-major-revisions` · `ev:child-source-files` · `ev:proposal`
- **响应中不可用的关系** `ev:request-balance` · `ev:request-deposit` · `ev:request-design-draft` · `ev:request-final-approval` · `ev:request-major-revision` · `ev:request-source-file`
- **详情读取** `GET /website-redesigns/{contractId}`
- **可读取的响应事实** `$["draft_due_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["id"]` = `"redesign-sign"` · `$["price_fen"]` = `2000000` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["signed_at"]` = `"2026-12-03T09:00:00+08:00"`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-fa559b3bc41356f43c424a4cbd1223e2875937050a352d90cc4baf1c57aebc43--6189b0e0de4d376983355a3d19c79f8d9795097586b5fd740dfb8f8ae64406fa"></a>

#### `story.redesign-balance` / `story.redesign-deposit#sign`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `sign-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `POST /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **入口资格** 从 `story.redesign-deposit#sign#discover` 提供的当前关系 `ev:sign-website-redesign` 进入
- **场景前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **资源绑定** `redesignQuoteId` 来自 `capture_3_0`
- **请求示例** `draft_due_at` = `"2026-12-11T18:00:00+08:00"` · `price_fen` = `2000000` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:child-balances` · `ev:child-deposits` · `ev:child-design-drafts` · `ev:child-final-approvals` · `ev:child-major-revisions` · `ev:child-source-files` · `ev:proposal`
- **响应中不可用的关系** `ev:request-balance` · `ev:request-deposit` · `ev:request-design-draft` · `ev:request-final-approval` · `ev:request-major-revision` · `ev:request-source-file`
- **详情读取** `GET /website-redesigns/{contractId}`
- **可读取的响应事实** `$["draft_due_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["id"]` = `"redesign-sign"` · `$["price_fen"]` = `2000000` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["signed_at"]` = `"2026-12-03T09:00:00+08:00"`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-fa559b3bc41356f43c424a4cbd1223e2875937050a352d90cc4baf1c57aebc43--7f780e28dc59a2324ddf2d428be9eff96044c04241b43e9ed7dc9b2325cecacf"></a>

#### `story.redesign-draft` / `story.redesign-deposit#sign`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `sign-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `POST /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **入口资格** 从 `story.redesign-deposit#sign#discover` 提供的当前关系 `ev:sign-website-redesign` 进入
- **场景前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **资源绑定** `redesignQuoteId` 来自 `capture_3_0`
- **请求示例** `draft_due_at` = `"2026-12-11T18:00:00+08:00"` · `price_fen` = `2000000` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:child-balances` · `ev:child-deposits` · `ev:child-design-drafts` · `ev:child-final-approvals` · `ev:child-major-revisions` · `ev:child-source-files` · `ev:proposal`
- **响应中不可用的关系** `ev:request-balance` · `ev:request-deposit` · `ev:request-design-draft` · `ev:request-final-approval` · `ev:request-major-revision` · `ev:request-source-file`
- **详情读取** `GET /website-redesigns/{contractId}`
- **可读取的响应事实** `$["draft_due_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["id"]` = `"redesign-sign"` · `$["price_fen"]` = `2000000` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["signed_at"]` = `"2026-12-03T09:00:00+08:00"`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-fa559b3bc41356f43c424a4cbd1223e2875937050a352d90cc4baf1c57aebc43--4b9ca12d7cbf528320210c7cd768a2b90eb7f381d0f067ede880163d132ad7e9"></a>

#### `story.redesign-files` / `story.redesign-deposit#sign`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `sign-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `POST /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **入口资格** 从 `story.redesign-deposit#sign#discover` 提供的当前关系 `ev:sign-website-redesign` 进入
- **场景前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **资源绑定** `redesignQuoteId` 来自 `capture_3_0`
- **请求示例** `draft_due_at` = `"2026-12-11T18:00:00+08:00"` · `price_fen` = `2000000` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:child-balances` · `ev:child-deposits` · `ev:child-design-drafts` · `ev:child-final-approvals` · `ev:child-major-revisions` · `ev:child-source-files` · `ev:proposal`
- **响应中不可用的关系** `ev:request-balance` · `ev:request-deposit` · `ev:request-design-draft` · `ev:request-final-approval` · `ev:request-major-revision` · `ev:request-source-file`
- **详情读取** `GET /website-redesigns/{contractId}`
- **可读取的响应事实** `$["draft_due_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["id"]` = `"redesign-sign"` · `$["price_fen"]` = `2000000` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["signed_at"]` = `"2026-12-03T09:00:00+08:00"`

<a id="cap-write-sign-d5e7b78b-39e4-4f5d-8e25-860ec-3d9abf04c0aa031c6ef85be6069a16a3755021b5a36001f624a8a125db54783e--interaction-fa559b3bc41356f43c424a4cbd1223e2875937050a352d90cc4baf1c57aebc43--1195b075826d029ecef5aa639afe3e0bf55dd1b080d5a6c59488651105e86764"></a>

#### `story.redesign-review` / `story.redesign-deposit#sign`

- **执行角色** `64259502-1923-5f4d-b939-b5fc489ccfc8`
- **入口操作** `sign-from-proposal.redesign-quoteAgreementWebsiteRedesign` · `POST /redesign-quotes/{redesignQuoteId}/website-redesigns`
- **入口资格** 从 `story.redesign-deposit#sign#discover` 提供的当前关系 `ev:sign-website-redesign` 进入
- **场景前置** `story.redesign-quote#quote` · `story.redesign-deposit#sign#discover`
- **资源绑定** `redesignQuoteId` 来自 `capture_3_0`
- **请求示例** `draft_due_at` = `"2026-12-11T18:00:00+08:00"` · `price_fen` = `2000000` · `scope` = `"官网首页和产品页改版设计，交付可编辑源文件"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:child-balances` · `ev:child-deposits` · `ev:child-design-drafts` · `ev:child-final-approvals` · `ev:child-major-revisions` · `ev:child-source-files` · `ev:proposal`
- **响应中不可用的关系** `ev:request-balance` · `ev:request-deposit` · `ev:request-design-draft` · `ev:request-final-approval` · `ev:request-major-revision` · `ev:request-source-file`
- **详情读取** `GET /website-redesigns/{contractId}`
- **可读取的响应事实** `$["draft_due_at"]` = `"2026-12-11T18:00:00+08:00"` · `$["id"]` = `"redesign-sign"` · `$["price_fen"]` = `2000000` · `$["scope"]` = `"官网首页和产品页改版设计，交付可编辑源文件"` · `$["signed_at"]` = `"2026-12-03T09:00:00+08:00"`

## 计划缺口

- Service discovery has no separate domain implementation.
