# 业务调用说明

[研发任务](tasks.md) · [实现计划](plan.json) · [HTTP 验收计划](../../acceptance/evidence-acceptance.json)

<a id="cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2"></a>

## [读取资源集合](slices/cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2.json)

<a id="cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2--interaction-aa242fc4bd6bef00fb677a791e1eaf7a888051bbbb375ac796ab91749cb2eef7"></a>

### 读取资源集合

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#billing` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-87414ec71ea20cc9f54fa7cd518711e5fba19ec212e1c70228362e9b1dbaf8f9) · [前端对接](tasks.md#implementation-task-21e574d6d0778096d84593f5de5d657414face72bcc97fd91822e79cdca6b549) · [HTTP 验收](tasks.md#implementation-task-7b23777c1b236c02b3c0d48ce79bd8f46c722990596bfc59065f1c6291d07642)
- **成功结果** `2d49a039-8655-52c2-ad87-200281de8db1` · `2d49a039-8655-52c2-ad87-200281de8db1.id` · `2d49a039-8655-52c2-ad87-200281de8db1.started_at` · `2d49a039-8655-52c2-ad87-200281de8db1.expired_at` · `2d49a039-8655-52c2-ad87-200281de8db1.cycle`

<a id="cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2--interaction-aa242fc4bd6bef00fb677a791e1eaf7a888051bbbb375ac796ab91749cb2eef7--70753d2d3179f04cf1778d499e4f6ec36485e53dc68df8bde3619c01a4b20912"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-1`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `ledgerRequestBilling` · `GET /api-subscriptions/{contractId}/billings`
- **场景前置** `within-quota-and-overage-paid#billing` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2--interaction-aefff435400da2c5c111a466f3d6a36feb5736ec913d179822ab477e91a06dd7"></a>

### 读取资源集合

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#billing` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-87414ec71ea20cc9f54fa7cd518711e5fba19ec212e1c70228362e9b1dbaf8f9) · [前端对接](tasks.md#implementation-task-21e574d6d0778096d84593f5de5d657414face72bcc97fd91822e79cdca6b549) · [HTTP 验收](tasks.md#implementation-task-7b23777c1b236c02b3c0d48ce79bd8f46c722990596bfc59065f1c6291d07642)
- **成功结果** `2d49a039-8655-52c2-ad87-200281de8db1` · `2d49a039-8655-52c2-ad87-200281de8db1.id` · `2d49a039-8655-52c2-ad87-200281de8db1.started_at` · `2d49a039-8655-52c2-ad87-200281de8db1.expired_at` · `2d49a039-8655-52c2-ad87-200281de8db1.cycle`

<a id="cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2--interaction-aefff435400da2c5c111a466f3d6a36feb5736ec913d179822ab477e91a06dd7--9119df2ae2c205f9efaf4970e36f3c5962b4069afb4f6bd76999b4f3f99ab825"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-2`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `ledgerRequestBilling` · `GET /api-subscriptions/{contractId}/billings`
- **场景前置** `within-quota-and-overage-paid#billing` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120"></a>

## [读取资源集合](slices/cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120.json)

<a id="cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120--interaction-40a40c92681371a8866b31f3d3b2229cad4bb4fa2d2c9eba8764c5afe319c56e"></a>

### 读取资源集合

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#grant-base` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-1b514b5a6f2193d4649e68a04bf24806f86f0e693f5eb0abac587729e62acd16) · [前端对接](tasks.md#implementation-task-4adba72f468521ad1203308e08f1eb0a47fe87323c069c7426e8f117849bb178) · [HTTP 验收](tasks.md#implementation-task-7bcabbc3d182764ef675071a1e970b97a9305ee854996a6a2bdd9a6c043668cd)
- **成功结果** `be7764ca-6a00-5394-ae30-a34b0b7927f5` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.id` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.started_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.expired_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.cycle` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.units`

<a id="cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120--interaction-40a40c92681371a8866b31f3d3b2229cad4bb4fa2d2c9eba8764c5afe319c56e--ba8c590ad40758e662a382a91017cfc0e6798486da32d2fcd59e5cb86f30942e"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-4`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `ledgerRequestUsageGrant` · `GET /api-subscriptions/{contractId}/usage-grants`
- **场景前置** `within-quota-and-overage-paid#grant-base` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`

<a id="cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120--interaction-b05e166fa394ee5c24e55c73dffc0e6c4223f2a1c825f38c785c8be084f5388b"></a>

### 读取资源集合

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#grant-base` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-1b514b5a6f2193d4649e68a04bf24806f86f0e693f5eb0abac587729e62acd16) · [前端对接](tasks.md#implementation-task-4adba72f468521ad1203308e08f1eb0a47fe87323c069c7426e8f117849bb178) · [HTTP 验收](tasks.md#implementation-task-7bcabbc3d182764ef675071a1e970b97a9305ee854996a6a2bdd9a6c043668cd)
- **成功结果** `be7764ca-6a00-5394-ae30-a34b0b7927f5` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.id` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.started_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.expired_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.cycle` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.units`

<a id="cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120--interaction-b05e166fa394ee5c24e55c73dffc0e6c4223f2a1c825f38c785c8be084f5388b--4f58ba0f53f33b38f69a014fce6f8eb26e7cd2c4d742a3e117fcc5ff413c2015"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-3`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `ledgerRequestUsageGrant` · `GET /api-subscriptions/{contractId}/usage-grants`
- **场景前置** `within-quota-and-overage-paid#grant-base` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`

<a id="cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2"></a>

## [企业用量订阅列表](slices/cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2.json)

<a id="cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2--interaction-243c4b6cf182d92b8316e4b5a77bda26c453b5fb4fc9c6ee4b7d0eac6e97474c"></a>

### 企业用量订阅列表

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-5864125fa9a5048a42e6f6d9c907f331a73d33790fc010602170f365118c3827) · [前端对接](tasks.md#implementation-task-67f0e2f9bddbb63e8cb7b9ed96b25472c87e95c5065506df789dbda1d1bec4c2) · [HTTP 验收](tasks.md#implementation-task-f57aa7d19eaa663300c053c6e0979df596df649f03c795d2373abc970211141a)
- **成功结果** `c7596d5f-63ca-5493-ae49-26788960654d` · `c7596d5f-63ca-5493-ae49-26788960654d.id` · `c7596d5f-63ca-5493-ae49-26788960654d.signed_at` · `c7596d5f-63ca-5493-ae49-26788960654d.plan` · `c7596d5f-63ca-5493-ae49-26788960654d.included` · `c7596d5f-63ca-5493-ae49-26788960654d.limit` · `c7596d5f-63ca-5493-ae49-26788960654d.tier_one_rate` · `c7596d5f-63ca-5493-ae49-26788960654d.tier_two_rate`

<a id="cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2--interaction-243c4b6cf182d92b8316e4b5a77bda26c453b5fb4fc9c6ee4b7d0eac6e97474c--ef49342de5f1d234b2940dc28079bcd3f10ee97c154c006fedaf28cd35415e86"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-6`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `listContractApiSubscription` · `GET /api-subscriptions`
- **场景前置** `within-quota-and-overage-paid#subscribe`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2--interaction-58d237062494028c58f7f856affe8bb9cd6493d46341879d26ed24aee30c7f31"></a>

### 企业用量订阅列表

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-5864125fa9a5048a42e6f6d9c907f331a73d33790fc010602170f365118c3827) · [前端对接](tasks.md#implementation-task-67f0e2f9bddbb63e8cb7b9ed96b25472c87e95c5065506df789dbda1d1bec4c2) · [HTTP 验收](tasks.md#implementation-task-f57aa7d19eaa663300c053c6e0979df596df649f03c795d2373abc970211141a)
- **成功结果** `c7596d5f-63ca-5493-ae49-26788960654d` · `c7596d5f-63ca-5493-ae49-26788960654d.id` · `c7596d5f-63ca-5493-ae49-26788960654d.signed_at` · `c7596d5f-63ca-5493-ae49-26788960654d.plan` · `c7596d5f-63ca-5493-ae49-26788960654d.included` · `c7596d5f-63ca-5493-ae49-26788960654d.limit` · `c7596d5f-63ca-5493-ae49-26788960654d.tier_one_rate` · `c7596d5f-63ca-5493-ae49-26788960654d.tier_two_rate`

<a id="cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2--interaction-58d237062494028c58f7f856affe8bb9cd6493d46341879d26ed24aee30c7f31--d88c8bc2d8459110197cf69c2607450523624efb30c4b5dd43b8d37af78e10ec"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-5`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `listContractApiSubscription` · `GET /api-subscriptions`
- **场景前置** `within-quota-and-overage-paid#subscribe`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3"></a>

## [读取资源详情](slices/cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3.json)

<a id="cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3--interaction-95f1be104b24cd739a0aa57af3f72d2a29a5ed08dba62b53a1702eb56891491b"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#used-base`
- **关联任务** [服务端](tasks.md#implementation-task-ca3eca41f6fc3e8bd2c4e626de531245ec31796f968346120e4ffbba997c6934) · [前端对接](tasks.md#implementation-task-6ba561ddab1dbc0d9f9d6bb62947553fe31300723bc674bdd0fcbda7c0d3ee7c) · [HTTP 验收](tasks.md#implementation-task-ac32e008ede934c3d1deaf6ec6b54aebcade181873ac09f95e547ec5bbec6693)
- **成功结果** `02aef249-c4dc-5ec5-aba3-29bb08c6c800` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.id` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.confirmed_at` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.cycle` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.units`

<a id="cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3--interaction-95f1be104b24cd739a0aa57af3f72d2a29a5ed08dba62b53a1702eb56891491b--221c0267c93995a68f6795050236e93a03fa1dbe66ff04fc7367a07724abf84f"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-17`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `readConfirmationUsage` · `GET /usages/{usageId}`
- **场景前置** `within-quota-and-overage-paid#used-base`
- **资源绑定** `usageId` 来自 `read_3_usageId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3--interaction-e0671a28d80d311e84d2eede041ceeaa9a27fcafbe7b221a8bb25ab4cc63320c"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#used-base`
- **关联任务** [服务端](tasks.md#implementation-task-ca3eca41f6fc3e8bd2c4e626de531245ec31796f968346120e4ffbba997c6934) · [前端对接](tasks.md#implementation-task-6ba561ddab1dbc0d9f9d6bb62947553fe31300723bc674bdd0fcbda7c0d3ee7c) · [HTTP 验收](tasks.md#implementation-task-ac32e008ede934c3d1deaf6ec6b54aebcade181873ac09f95e547ec5bbec6693)
- **成功结果** `02aef249-c4dc-5ec5-aba3-29bb08c6c800` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.id` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.confirmed_at` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.cycle` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.units`

<a id="cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3--interaction-e0671a28d80d311e84d2eede041ceeaa9a27fcafbe7b221a8bb25ab4cc63320c--cd87fe0b6e2637b75511f7e29f7311f41420a88e5cd8515b0f67434e881a22a3"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-18`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `readConfirmationUsage` · `GET /usages/{usageId}`
- **场景前置** `within-quota-and-overage-paid#used-base`
- **资源绑定** `usageId` 来自 `read_3_usageId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df"></a>

## [读取资源详情](slices/cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df.json)

<a id="cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df--interaction-99e775f4bff9b418e3956f28c38194f04c7e65d1b7c00436c9cb2b69d4169af4"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#restore`
- **关联任务** [服务端](tasks.md#implementation-task-abdecb9fa2413eab8ebff1485457582c0fe535fb32dc81fa7f1b34d33adb91b4) · [前端对接](tasks.md#implementation-task-ac5e604a588b54692d6474894126ad75928bb289e9729d577019f42055bc4414) · [HTTP 验收](tasks.md#implementation-task-387d7893a60ef39f059520b1eabcc61955a1bb792d552a6b77f3ea0b8bac654b)
- **成功结果** `1abff0cb-95e9-5e09-a185-8eec38361063` · `1abff0cb-95e9-5e09-a185-8eec38361063.id` · `1abff0cb-95e9-5e09-a185-8eec38361063.confirmed_at`

<a id="cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df--interaction-99e775f4bff9b418e3956f28c38194f04c7e65d1b7c00436c9cb2b69d4169af4--85743f3156415416d6750bd827de37070de21058abd48964cbc85b7d2bbaadd0"></a>

#### `read.context-api-subscription-a6caed745066#get-13`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `readConfirmationRestoration` · `GET /restorations/{restorationId}`
- **场景前置** `delinquent-suspend-and-restore#restore`
- **资源绑定** `restorationId` 来自 `read_20_restorationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df--interaction-f7316107ea440eec4125d702e565c369799d1978e5ba7ee06819374ccbb39d07"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `delinquent-suspend-and-restore#restore`
- **关联任务** [服务端](tasks.md#implementation-task-abdecb9fa2413eab8ebff1485457582c0fe535fb32dc81fa7f1b34d33adb91b4) · [前端对接](tasks.md#implementation-task-ac5e604a588b54692d6474894126ad75928bb289e9729d577019f42055bc4414) · [HTTP 验收](tasks.md#implementation-task-387d7893a60ef39f059520b1eabcc61955a1bb792d552a6b77f3ea0b8bac654b)
- **成功结果** `1abff0cb-95e9-5e09-a185-8eec38361063` · `1abff0cb-95e9-5e09-a185-8eec38361063.id` · `1abff0cb-95e9-5e09-a185-8eec38361063.confirmed_at`

<a id="cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df--interaction-f7316107ea440eec4125d702e565c369799d1978e5ba7ee06819374ccbb39d07--c7c271d10c9490390d2fc601fe62fb76450f4d160825bb4d57e030beb756a419"></a>

#### `read.context-api-subscription-a6caed745066#get-14`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `readConfirmationRestoration` · `GET /restorations/{restorationId}`
- **场景前置** `delinquent-suspend-and-restore#restore`
- **资源绑定** `restorationId` 来自 `read_20_restorationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5"></a>

## [读取资源详情](slices/cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5.json)

<a id="cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5--interaction-0c260bb751f3f360a1281db39a4062593617cf550986eb7b2fefaf322c60efaa"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#billing`
- **关联任务** [服务端](tasks.md#implementation-task-b4dee58faae97cee71e3bd1574fe46ead7ac0c34a3f068e408c79354933bc9d7) · [前端对接](tasks.md#implementation-task-fc8e6d750ccf4321228a98809069881821020ebde3b5b488a43fc1e0ff7c3d4b) · [HTTP 验收](tasks.md#implementation-task-6b3bcfcb286705583a13f6c8d9c24725d03937cf11ac9d924a85dbd3900522fc)
- **成功结果** `2d49a039-8655-52c2-ad87-200281de8db1` · `2d49a039-8655-52c2-ad87-200281de8db1.id` · `2d49a039-8655-52c2-ad87-200281de8db1.started_at` · `2d49a039-8655-52c2-ad87-200281de8db1.expired_at` · `2d49a039-8655-52c2-ad87-200281de8db1.cycle`

<a id="cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5--interaction-0c260bb751f3f360a1281db39a4062593617cf550986eb7b2fefaf322c60efaa--5ec88b100e6e8eae9c5d48aa0feecd25921797edd948c0260781c2f8a636bd8d"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-24`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `readRequestBilling` · `GET /billings/{billingId}`
- **场景前置** `within-quota-and-overage-paid#billing`
- **资源绑定** `billingId` 来自 `within-quota-and-overage-paid_capture_9_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5--interaction-6a1a4f354c2046741dc40da61a117b338688a4c50f83d02d36e3df3883d9fc32"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#billing`
- **关联任务** [服务端](tasks.md#implementation-task-b4dee58faae97cee71e3bd1574fe46ead7ac0c34a3f068e408c79354933bc9d7) · [前端对接](tasks.md#implementation-task-fc8e6d750ccf4321228a98809069881821020ebde3b5b488a43fc1e0ff7c3d4b) · [HTTP 验收](tasks.md#implementation-task-6b3bcfcb286705583a13f6c8d9c24725d03937cf11ac9d924a85dbd3900522fc)
- **成功结果** `2d49a039-8655-52c2-ad87-200281de8db1` · `2d49a039-8655-52c2-ad87-200281de8db1.id` · `2d49a039-8655-52c2-ad87-200281de8db1.started_at` · `2d49a039-8655-52c2-ad87-200281de8db1.expired_at` · `2d49a039-8655-52c2-ad87-200281de8db1.cycle`

<a id="cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5--interaction-6a1a4f354c2046741dc40da61a117b338688a4c50f83d02d36e3df3883d9fc32--b6eafbd74e023736daad8c6f235321aacfc13731f13db99e03a6a0fd67deda88"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-23`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `readRequestBilling` · `GET /billings/{billingId}`
- **场景前置** `within-quota-and-overage-paid#billing`
- **资源绑定** `billingId` 来自 `within-quota-and-overage-paid_capture_9_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d"></a>

## [读取资源详情](slices/cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d.json)

<a id="cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d--interaction-461943e53ce7c2dcd5fc4fddceca00f07b69e17a725680e73311f0511d4b86d0"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#grant-base`
- **关联任务** [服务端](tasks.md#implementation-task-c9fdd0cc6900b424a9b727d69e18e302d3afd669689c418810dd780579134868) · [前端对接](tasks.md#implementation-task-79adf4dfd576be073867f349c075a5fd7978d71618726d40f06aed7fd1f1943b) · [HTTP 验收](tasks.md#implementation-task-e7ee28be60a094df8503700a14d3979414172d10ee127286fd180bc90f6df559)
- **成功结果** `be7764ca-6a00-5394-ae30-a34b0b7927f5` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.id` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.started_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.expired_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.cycle` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.units`

<a id="cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d--interaction-461943e53ce7c2dcd5fc4fddceca00f07b69e17a725680e73311f0511d4b86d0--64339eaa8edbe62f2de534676f337240be33576ad74951d8e13d28a7581d4c10"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-25`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `readRequestUsageGrant` · `GET /usage-grants/{usageGrantId}`
- **场景前置** `within-quota-and-overage-paid#grant-base`
- **资源绑定** `usageGrantId` 来自 `within-quota-and-overage-paid_capture_2_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`

<a id="cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d--interaction-d7cee3850218ac6ccf68c272d6d32b4ebf9e0f40995554bf189a7fd8da175bac"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#grant-base`
- **关联任务** [服务端](tasks.md#implementation-task-c9fdd0cc6900b424a9b727d69e18e302d3afd669689c418810dd780579134868) · [前端对接](tasks.md#implementation-task-79adf4dfd576be073867f349c075a5fd7978d71618726d40f06aed7fd1f1943b) · [HTTP 验收](tasks.md#implementation-task-e7ee28be60a094df8503700a14d3979414172d10ee127286fd180bc90f6df559)
- **成功结果** `be7764ca-6a00-5394-ae30-a34b0b7927f5` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.id` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.started_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.expired_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.cycle` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.units`

<a id="cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d--interaction-d7cee3850218ac6ccf68c272d6d32b4ebf9e0f40995554bf189a7fd8da175bac--4ee16735aa2bd190442af2ae98a13892beafa8bbd032d054a89620dc9e6735f9"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-26`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `readRequestUsageGrant` · `GET /usage-grants/{usageGrantId}`
- **场景前置** `within-quota-and-overage-paid#grant-base`
- **资源绑定** `usageGrantId` 来自 `within-quota-and-overage-paid_capture_2_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`

<a id="cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5"></a>

## [读取资源详情](slices/cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5.json)

<a id="cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5--interaction-486b70c4e1237b292d6334023e0fac0adcf3c1cca0faf0b86d5387442c0865cd"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#charge`
- **关联任务** [服务端](tasks.md#implementation-task-7ac18bfc5a063a18a9452585b257abeb1ed91c528c474a4ac9c234303179b42a) · [前端对接](tasks.md#implementation-task-f54d69bbb1efc7a8a7860bec4c9a62a217d435e9564d9a7efe72903e37aa50cd) · [HTTP 验收](tasks.md#implementation-task-badd88b72ee76468d12a3372e98c5a5cf623e4e98e3291804edb0ef9976af12a)
- **成功结果** `c65d40c2-240c-5a81-a194-c8274d64631a` · `c65d40c2-240c-5a81-a194-c8274d64631a.id` · `c65d40c2-240c-5a81-a194-c8274d64631a.started_at` · `c65d40c2-240c-5a81-a194-c8274d64631a.expired_at`

<a id="cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5--interaction-486b70c4e1237b292d6334023e0fac0adcf3c1cca0faf0b86d5387442c0865cd--5e2247766068ab22433c386df04c66d4846e21774a2d61c3d951b9f197988ad2"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-27`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `readRequestUsagePayment` · `GET /usage-payment-requests/{usagePaymentRequestId}`
- **场景前置** `within-quota-and-overage-paid#charge`
- **资源绑定** `usagePaymentRequestId` 来自 `within-quota-and-overage-paid_capture_12_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_deadline` · `rule.overdue-invoice` · `open` → `completed` · `on_emit` · `rule.paid-in-window`

<a id="cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5--interaction-7bb2b951a8dde4a86c7c712b558f14584be6021b7e9a19cc1dcae4bd89d97ead"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#charge`
- **关联任务** [服务端](tasks.md#implementation-task-7ac18bfc5a063a18a9452585b257abeb1ed91c528c474a4ac9c234303179b42a) · [前端对接](tasks.md#implementation-task-f54d69bbb1efc7a8a7860bec4c9a62a217d435e9564d9a7efe72903e37aa50cd) · [HTTP 验收](tasks.md#implementation-task-badd88b72ee76468d12a3372e98c5a5cf623e4e98e3291804edb0ef9976af12a)
- **成功结果** `c65d40c2-240c-5a81-a194-c8274d64631a` · `c65d40c2-240c-5a81-a194-c8274d64631a.id` · `c65d40c2-240c-5a81-a194-c8274d64631a.started_at` · `c65d40c2-240c-5a81-a194-c8274d64631a.expired_at`

<a id="cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5--interaction-7bb2b951a8dde4a86c7c712b558f14584be6021b7e9a19cc1dcae4bd89d97ead--092a9eb352175cb2c61d79ad7c240d9b28806e4f88d523ca8127878e777e8bbe"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-28`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `readRequestUsagePayment` · `GET /usage-payment-requests/{usagePaymentRequestId}`
- **场景前置** `within-quota-and-overage-paid#charge`
- **资源绑定** `usagePaymentRequestId` 来自 `within-quota-and-overage-paid_capture_12_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_deadline` · `rule.overdue-invoice` · `open` → `completed` · `on_emit` · `rule.paid-in-window`

<a id="cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467"></a>

## [读取资源详情](slices/cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467.json)

<a id="cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467--interaction-7ac57de85e9a1078f42e771bfc00bb477186c987e6b0c7c0b076ac80a1022633"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-c165fdf66a1c8b22ac37e489107f467218465c91e0782544be778220ffcfa914) · [前端对接](tasks.md#implementation-task-aeec22eb537ae2cfabe94794f4bb741763358a208a394e397669793469eb8ef4) · [HTTP 验收](tasks.md#implementation-task-5904ef7d6af80b1f0733ead6f4a69735b768423e56346641908e99eaf2dedf50)
- **成功结果** `c7596d5f-63ca-5493-ae49-26788960654d` · `c7596d5f-63ca-5493-ae49-26788960654d.id` · `c7596d5f-63ca-5493-ae49-26788960654d.signed_at` · `c7596d5f-63ca-5493-ae49-26788960654d.plan` · `c7596d5f-63ca-5493-ae49-26788960654d.included` · `c7596d5f-63ca-5493-ae49-26788960654d.limit` · `c7596d5f-63ca-5493-ae49-26788960654d.tier_one_rate` · `c7596d5f-63ca-5493-ae49-26788960654d.tier_two_rate`

<a id="cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467--interaction-7ac57de85e9a1078f42e771bfc00bb477186c987e6b0c7c0b076ac80a1022633--6c29c7e0e5b9a84969b53a70743211a6695e094681bfaefc3fd521612808d215"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-21`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `readContractApiSubscription` · `GET /api-subscriptions/{contractId}`
- **场景前置** `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467--interaction-f50836b8d377416f05e265df1ddc16ed35f3ba73619aaca9a0ade40617646743"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-c165fdf66a1c8b22ac37e489107f467218465c91e0782544be778220ffcfa914) · [前端对接](tasks.md#implementation-task-aeec22eb537ae2cfabe94794f4bb741763358a208a394e397669793469eb8ef4) · [HTTP 验收](tasks.md#implementation-task-5904ef7d6af80b1f0733ead6f4a69735b768423e56346641908e99eaf2dedf50)
- **成功结果** `c7596d5f-63ca-5493-ae49-26788960654d` · `c7596d5f-63ca-5493-ae49-26788960654d.id` · `c7596d5f-63ca-5493-ae49-26788960654d.signed_at` · `c7596d5f-63ca-5493-ae49-26788960654d.plan` · `c7596d5f-63ca-5493-ae49-26788960654d.included` · `c7596d5f-63ca-5493-ae49-26788960654d.limit` · `c7596d5f-63ca-5493-ae49-26788960654d.tier_one_rate` · `c7596d5f-63ca-5493-ae49-26788960654d.tier_two_rate`

<a id="cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467--interaction-f50836b8d377416f05e265df1ddc16ed35f3ba73619aaca9a0ade40617646743--5d182d2c11107793429cad57b8acb5c7db53539e16f3c1366019db3cbf4422b0"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-22`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `readContractApiSubscription` · `GET /api-subscriptions/{contractId}`
- **场景前置** `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af"></a>

## [读取资源详情](slices/cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af.json)

<a id="cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af--interaction-7a992a1dcb24f88a16c7547c41d5a27a9a4f9b8059d2ae2fdbc01828c924d9f6"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#arrears`
- **关联任务** [服务端](tasks.md#implementation-task-4ec1ca3a3deba3b400f6f6d6553a5fd7ba88b5c91220042681be71d5d40f8fb5) · [前端对接](tasks.md#implementation-task-e5ccaaa13d53d73c176e53a46d3d2fe3079adfa56a24eedaad2647a5444ee544) · [HTTP 验收](tasks.md#implementation-task-ed10fd12a556967dbdef18c87cd6ccdf9309780d3037245574e0ee7fc4cdab4d)
- **成功结果** `ccd0af2c-cfdf-540c-a2f6-21411ac613f6` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.id` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.started_at` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.expired_at`

<a id="cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af--interaction-7a992a1dcb24f88a16c7547c41d5a27a9a4f9b8059d2ae2fdbc01828c924d9f6--5cd90a88f826951e7bdc6fb4c27fdea627f52739684eea33bbbfab4d56ae5a61"></a>

#### `read.context-api-subscription-a6caed745066#get-17`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `readRequestArrears` · `GET /arrears-requests/{arrearsRequestId}`
- **场景前置** `delinquent-suspend-and-restore#arrears`
- **资源绑定** `arrearsRequestId` 来自 `delinquent-suspend-and-restore_capture_18_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af--interaction-966b52e39e94eac5476c23f3e4157b47b152dcf241fe064b72155b1b350753c0"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `delinquent-suspend-and-restore#arrears`
- **关联任务** [服务端](tasks.md#implementation-task-4ec1ca3a3deba3b400f6f6d6553a5fd7ba88b5c91220042681be71d5d40f8fb5) · [前端对接](tasks.md#implementation-task-e5ccaaa13d53d73c176e53a46d3d2fe3079adfa56a24eedaad2647a5444ee544) · [HTTP 验收](tasks.md#implementation-task-ed10fd12a556967dbdef18c87cd6ccdf9309780d3037245574e0ee7fc4cdab4d)
- **成功结果** `ccd0af2c-cfdf-540c-a2f6-21411ac613f6` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.id` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.started_at` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.expired_at`

<a id="cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af--interaction-966b52e39e94eac5476c23f3e4157b47b152dcf241fe064b72155b1b350753c0--f86249b4576abcfbcf1cf0caf821a1b569225b009b1242e6d62f0304a30e418b"></a>

#### `read.context-api-subscription-a6caed745066#get-18`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `readRequestArrears` · `GET /arrears-requests/{arrearsRequestId}`
- **场景前置** `delinquent-suspend-and-restore#arrears`
- **资源绑定** `arrearsRequestId` 来自 `delinquent-suspend-and-restore_capture_18_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e"></a>

## [读取资源详情](slices/cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e.json)

<a id="cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e--interaction-1fcd4e601084aa737a77e675edcc73ba4589faafb3ba612c0a71c50de0512861"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `delinquent-suspend-and-restore#collected`
- **关联任务** [服务端](tasks.md#implementation-task-88d27252e862bdc4be2c3de1c9a727195e207fe04aa2ac804129e15648d6ca40) · [前端对接](tasks.md#implementation-task-c7fd18ddb7936156cb63893ba4dbbf56d8a2554c96b7412df1012c0c62772e6f) · [HTTP 验收](tasks.md#implementation-task-c7f14344542831f1db5aa87948bba4a8288b1311ec2d70385cb03af0302b55d2)
- **成功结果** `dc99c48e-681c-5ffe-a0e1-d759217a63e5` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.id` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.confirmed_at` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.paid_minor`

<a id="cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e--interaction-1fcd4e601084aa737a77e675edcc73ba4589faafb3ba612c0a71c50de0512861--c48b0564b9da13ea5724dbc426b43d3be7eaa2b2ba98c9b34167e87e560eb5cc"></a>

#### `read.context-api-subscription-a6caed745066#get-12`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `readConfirmationArrears` · `GET /arrears-confirmations/{arrearsConfirmationId}`
- **场景前置** `delinquent-suspend-and-restore#collected`
- **资源绑定** `arrearsConfirmationId` 来自 `read_19_arrearsConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e--interaction-f65218e23f45878f39ec07bf74e37d7912f98ff15d5bf8a5070e8de1d9a7754e"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#collected`
- **关联任务** [服务端](tasks.md#implementation-task-88d27252e862bdc4be2c3de1c9a727195e207fe04aa2ac804129e15648d6ca40) · [前端对接](tasks.md#implementation-task-c7fd18ddb7936156cb63893ba4dbbf56d8a2554c96b7412df1012c0c62772e6f) · [HTTP 验收](tasks.md#implementation-task-c7f14344542831f1db5aa87948bba4a8288b1311ec2d70385cb03af0302b55d2)
- **成功结果** `dc99c48e-681c-5ffe-a0e1-d759217a63e5` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.id` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.confirmed_at` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.paid_minor`

<a id="cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e--interaction-f65218e23f45878f39ec07bf74e37d7912f98ff15d5bf8a5070e8de1d9a7754e--59e1808570f3e1e88b186b948b9208a5bab1d58a02f973789eab9c44f9ac5261"></a>

#### `read.context-api-subscription-a6caed745066#get-11`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `readConfirmationArrears` · `GET /arrears-confirmations/{arrearsConfirmationId}`
- **场景前置** `delinquent-suspend-and-restore#collected`
- **资源绑定** `arrearsConfirmationId` 来自 `read_19_arrearsConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768"></a>

## [读取资源详情](slices/cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768.json)

<a id="cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768--interaction-a297089ba276bc76d461375514767dcf5c156e1d36b1a8d33f3c728d654ea2f7"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#paid`
- **关联任务** [服务端](tasks.md#implementation-task-3057689e2b1d501fd743f62dece91faaffda42d193e32001fb8d41c1527678fc) · [前端对接](tasks.md#implementation-task-4023870de42bbfe0f05031a96515356c73565132fc61785dc58e3a2813fc0016) · [HTTP 验收](tasks.md#implementation-task-e7756f9c05d56b39078770b65490ad6920490bfb89797951e04c168c1548357f)
- **成功结果** `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.id` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.confirmed_at` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.paid_minor`

<a id="cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768--interaction-a297089ba276bc76d461375514767dcf5c156e1d36b1a8d33f3c728d654ea2f7--fc85e5c22086cd5681145636fe6ea3d0d29aa54b79893c0debbc7607bc1305db"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-20`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `readConfirmationUsagePayment` · `GET /usage-payment-confirmations/{usagePaymentConfirmationId}`
- **场景前置** `within-quota-and-overage-paid#paid`
- **资源绑定** `usagePaymentConfirmationId` 来自 `read_13_usagePaymentConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768--interaction-a3c55ac14c7ae7892dc6d38bcb94d45406a2924a8303c873665876c43ac0dff1"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#paid`
- **关联任务** [服务端](tasks.md#implementation-task-3057689e2b1d501fd743f62dece91faaffda42d193e32001fb8d41c1527678fc) · [前端对接](tasks.md#implementation-task-4023870de42bbfe0f05031a96515356c73565132fc61785dc58e3a2813fc0016) · [HTTP 验收](tasks.md#implementation-task-e7756f9c05d56b39078770b65490ad6920490bfb89797951e04c168c1548357f)
- **成功结果** `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.id` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.confirmed_at` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.paid_minor`

<a id="cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768--interaction-a3c55ac14c7ae7892dc6d38bcb94d45406a2924a8303c873665876c43ac0dff1--041daad9d96b2267cded6ae0e73e3d3b2c26e26375333abb198fb13037580525"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-19`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `readConfirmationUsagePayment` · `GET /usage-payment-confirmations/{usagePaymentConfirmationId}`
- **场景前置** `within-quota-and-overage-paid#paid`
- **资源绑定** `usagePaymentConfirmationId` 来自 `read_13_usagePaymentConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7"></a>

## [读取资源详情](slices/cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7.json)

<a id="cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7--interaction-5136428a5ba76192b985cd49b74419a00d8d0b8f61463a1e2ae9cda78d9d787c"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#statement`
- **关联任务** [服务端](tasks.md#implementation-task-5b8aa6dad3553b9c76c5357fd3a29d6585612b8b7f60c5865bf5f50696ad7ab9) · [前端对接](tasks.md#implementation-task-cafaed1ddc3055f16434f61c64a6852eaed7021a6b4ad9a050a04f17a65fcd7c) · [HTTP 验收](tasks.md#implementation-task-631ca4a138cdfa94c2def5b7c376ba8c71c2421e20d16f5deb9b1ace99344ef8)
- **成功结果** `e6239336-288f-59ed-a143-af258cb33303` · `e6239336-288f-59ed-a143-af258cb33303.id` · `e6239336-288f-59ed-a143-af258cb33303.confirmed_at` · `e6239336-288f-59ed-a143-af258cb33303.total_units` · `e6239336-288f-59ed-a143-af258cb33303.overage_units` · `e6239336-288f-59ed-a143-af258cb33303.amount_minor`

<a id="cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7--interaction-5136428a5ba76192b985cd49b74419a00d8d0b8f61463a1e2ae9cda78d9d787c--3c459eaf0d6e875ce83eba54db86e9c6193f5c5bc24920f9e79cfeed2540a52e"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-15`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `readConfirmationStatement` · `GET /statements/{statementId}`
- **场景前置** `within-quota-and-overage-paid#statement`
- **资源绑定** `statementId` 来自 `read_10_statementId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7--interaction-f3884737e3d69459771c994a5f99154d51309e2bdb40c29b36306f1d5644150c"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#statement`
- **关联任务** [服务端](tasks.md#implementation-task-5b8aa6dad3553b9c76c5357fd3a29d6585612b8b7f60c5865bf5f50696ad7ab9) · [前端对接](tasks.md#implementation-task-cafaed1ddc3055f16434f61c64a6852eaed7021a6b4ad9a050a04f17a65fcd7c) · [HTTP 验收](tasks.md#implementation-task-631ca4a138cdfa94c2def5b7c376ba8c71c2421e20d16f5deb9b1ace99344ef8)
- **成功结果** `e6239336-288f-59ed-a143-af258cb33303` · `e6239336-288f-59ed-a143-af258cb33303.id` · `e6239336-288f-59ed-a143-af258cb33303.confirmed_at` · `e6239336-288f-59ed-a143-af258cb33303.total_units` · `e6239336-288f-59ed-a143-af258cb33303.overage_units` · `e6239336-288f-59ed-a143-af258cb33303.amount_minor`

<a id="cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7--interaction-f3884737e3d69459771c994a5f99154d51309e2bdb40c29b36306f1d5644150c--be2b1433129a6699d96c2b4974875f6facbdcdb72aeb18effddf9ffbb0eb5d87"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-16`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `readConfirmationStatement` · `GET /statements/{statementId}`
- **场景前置** `within-quota-and-overage-paid#statement`
- **资源绑定** `statementId` 来自 `read_10_statementId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210"></a>

## [读取资源详情](slices/cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210.json)

<a id="cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210--interaction-2c3a4b02778a72a0eb0946b913296eca992ff2e2497fbdbacb3ddd6d3d10e95e"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `delinquent-suspend-and-restore#freeze`
- **关联任务** [服务端](tasks.md#implementation-task-f34508ed5e8602da70d558a6c62a2650dbd4feef1f939d3322bec2cfe9ea4b0e) · [前端对接](tasks.md#implementation-task-2bda09dd59b7f05b506d42a341147b48009c217e8cf29d896757ed3e0e458a61) · [HTTP 验收](tasks.md#implementation-task-9ca69699ce71c8edd3a7de96f6f092b55ef973df8529e067a1851b8b8ccc5ef8)
- **成功结果** `e8864ca3-4e1b-553e-ad4c-cffa96552eba` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.id` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.started_at` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.expired_at`

<a id="cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210--interaction-2c3a4b02778a72a0eb0946b913296eca992ff2e2497fbdbacb3ddd6d3d10e95e--2de5a80d88d01fe150806e5b5cdfa9d90fb35fc1ad3edb08a9e33a7606ad27ad"></a>

#### `read.context-api-subscription-a6caed745066#get-20`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `readRequestSuspension` · `GET /suspension-requests/{suspensionRequestId}`
- **场景前置** `delinquent-suspend-and-restore#freeze`
- **资源绑定** `suspensionRequestId` 来自 `delinquent-suspend-and-restore_capture_14_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210--interaction-dbcb1e0dba3f08ff8fb8f93119c455021b98617a374450d03ffeb020872a0765"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#freeze`
- **关联任务** [服务端](tasks.md#implementation-task-f34508ed5e8602da70d558a6c62a2650dbd4feef1f939d3322bec2cfe9ea4b0e) · [前端对接](tasks.md#implementation-task-2bda09dd59b7f05b506d42a341147b48009c217e8cf29d896757ed3e0e458a61) · [HTTP 验收](tasks.md#implementation-task-9ca69699ce71c8edd3a7de96f6f092b55ef973df8529e067a1851b8b8ccc5ef8)
- **成功结果** `e8864ca3-4e1b-553e-ad4c-cffa96552eba` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.id` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.started_at` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.expired_at`

<a id="cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210--interaction-dbcb1e0dba3f08ff8fb8f93119c455021b98617a374450d03ffeb020872a0765--0d8fa4003c23a73c653a14de445f96f76c4a13deab57cdaf54b853bdfeabc80d"></a>

#### `read.context-api-subscription-a6caed745066#get-19`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `readRequestSuspension` · `GET /suspension-requests/{suspensionRequestId}`
- **场景前置** `delinquent-suspend-and-restore#freeze`
- **资源绑定** `suspensionRequestId` 来自 `delinquent-suspend-and-restore_capture_14_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd"></a>

## [读取资源详情](slices/cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd.json)

<a id="cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd--interaction-4cec62bb61bd027c11285530ac56fa8c67b7e17b1dda281b10cf8f650020a1c1"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `delinquent-suspend-and-restore#suspended`
- **关联任务** [服务端](tasks.md#implementation-task-e96121dfd1fc224981f852fb663b368726328dc2a2d71de1447c77a452ef10d0) · [前端对接](tasks.md#implementation-task-10ba8a40d9111fdec8b1275839aff5378cd96ad8381c29111f916b62f2d54598) · [HTTP 验收](tasks.md#implementation-task-c8ccc4e008f53603962c3d84c3d61484ac535b7ef054a5bfb3f7d74b1799a98b)
- **成功结果** `f312049b-acde-5e0a-a961-01993ab84857` · `f312049b-acde-5e0a-a961-01993ab84857.id` · `f312049b-acde-5e0a-a961-01993ab84857.confirmed_at`

<a id="cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd--interaction-4cec62bb61bd027c11285530ac56fa8c67b7e17b1dda281b10cf8f650020a1c1--bc772e511d4f61748f09592a3a174ffcb6f753773f846911e4c35e147c506dc8"></a>

#### `read.context-api-subscription-a6caed745066#get-16`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `readConfirmationSuspension` · `GET /suspension-confirmations/{suspensionConfirmationId}`
- **场景前置** `delinquent-suspend-and-restore#suspended`
- **资源绑定** `suspensionConfirmationId` 来自 `read_16_suspensionConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd--interaction-8b4c385de70c53bc3a1dea1a73608c06eaf3948c9d9ff21a0690819f2dbd20c8"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#suspended`
- **关联任务** [服务端](tasks.md#implementation-task-e96121dfd1fc224981f852fb663b368726328dc2a2d71de1447c77a452ef10d0) · [前端对接](tasks.md#implementation-task-10ba8a40d9111fdec8b1275839aff5378cd96ad8381c29111f916b62f2d54598) · [HTTP 验收](tasks.md#implementation-task-c8ccc4e008f53603962c3d84c3d61484ac535b7ef054a5bfb3f7d74b1799a98b)
- **成功结果** `f312049b-acde-5e0a-a961-01993ab84857` · `f312049b-acde-5e0a-a961-01993ab84857.id` · `f312049b-acde-5e0a-a961-01993ab84857.confirmed_at`

<a id="cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd--interaction-8b4c385de70c53bc3a1dea1a73608c06eaf3948c9d9ff21a0690819f2dbd20c8--197c098f912aecc7fe6530ab38f154e273f35265616510dcffa20911d0216880"></a>

#### `read.context-api-subscription-a6caed745066#get-15`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `readConfirmationSuspension` · `GET /suspension-confirmations/{suspensionConfirmationId}`
- **场景前置** `delinquent-suspend-and-restore#suspended`
- **资源绑定** `suspensionConfirmationId` 来自 `read_16_suspensionConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936"></a>

## [读取资源详情](slices/cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936.json)

<a id="cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936--interaction-2197c4b201c115b376cb3e99c3a78ccd9790e218d33486a784cbc889dc9595ed"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#statement` · `within-quota-and-overage-paid#billing`
- **关联任务** [服务端](tasks.md#implementation-task-cd55200f83b9e6da238e06ac6c97bd9231be25b55782a5ab78abc3bfb7e3f6a4) · [前端对接](tasks.md#implementation-task-8359064bf1ebda582496e7b732b08a1e021aeb5517f688de119768301f9c5624) · [HTTP 验收](tasks.md#implementation-task-82474ca0cbce92524cd6f0a701c044d1bf708057ce9ef7ae37face9312ea0f92)
- **成功结果** `e6239336-288f-59ed-a143-af258cb33303` · `e6239336-288f-59ed-a143-af258cb33303.id` · `e6239336-288f-59ed-a143-af258cb33303.confirmed_at` · `e6239336-288f-59ed-a143-af258cb33303.total_units` · `e6239336-288f-59ed-a143-af258cb33303.overage_units` · `e6239336-288f-59ed-a143-af258cb33303.amount_minor`

<a id="cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936--interaction-2197c4b201c115b376cb3e99c3a78ccd9790e218d33486a784cbc889dc9595ed--e6cecdfed6e180e86d2f3cd88780b05d453b25ca793927dc0e21c69c4321c7ad"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-9`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `read-from-request.billingConfirmationStatement` · `GET /billings/{billingId}/confirmation`
- **场景前置** `within-quota-and-overage-paid#statement` · `within-quota-and-overage-paid#billing`
- **资源绑定** `billingId` 来自 `within-quota-and-overage-paid_capture_9_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936--interaction-35db4bd6dd65953850faa9b66f2a4f803ce1116b84d475ab7c1984016c7acb15"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#statement` · `within-quota-and-overage-paid#billing`
- **关联任务** [服务端](tasks.md#implementation-task-cd55200f83b9e6da238e06ac6c97bd9231be25b55782a5ab78abc3bfb7e3f6a4) · [前端对接](tasks.md#implementation-task-8359064bf1ebda582496e7b732b08a1e021aeb5517f688de119768301f9c5624) · [HTTP 验收](tasks.md#implementation-task-82474ca0cbce92524cd6f0a701c044d1bf708057ce9ef7ae37face9312ea0f92)
- **成功结果** `e6239336-288f-59ed-a143-af258cb33303` · `e6239336-288f-59ed-a143-af258cb33303.id` · `e6239336-288f-59ed-a143-af258cb33303.confirmed_at` · `e6239336-288f-59ed-a143-af258cb33303.total_units` · `e6239336-288f-59ed-a143-af258cb33303.overage_units` · `e6239336-288f-59ed-a143-af258cb33303.amount_minor`

<a id="cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936--interaction-35db4bd6dd65953850faa9b66f2a4f803ce1116b84d475ab7c1984016c7acb15--2a136ccc442b4a778106fed180ec092ced3a50d386cf759fb5ad58f45e23423b"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-10`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `read-from-request.billingConfirmationStatement` · `GET /billings/{billingId}/confirmation`
- **场景前置** `within-quota-and-overage-paid#statement` · `within-quota-and-overage-paid#billing`
- **资源绑定** `billingId` 来自 `within-quota-and-overage-paid_capture_9_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c"></a>

## [读取资源详情](slices/cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c.json)

<a id="cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c--interaction-74a766ad6a4bc8079eb1cca89dc276b135f702fa417aa06ddf1e8b02267bc97e"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#used-base` · `within-quota-and-overage-paid#grant-extra`
- **关联任务** [服务端](tasks.md#implementation-task-eb5d91db2de9293bca070add821f329f27d14c6ede575b5ca711ea3ac7003697) · [前端对接](tasks.md#implementation-task-faf9618ee7c3630dbfaefc03b2bc2195e1b9a7cc175ed81bbd4f5617e7df202a) · [HTTP 验收](tasks.md#implementation-task-300dcc03a76c3a0c9e092306c31e1775be65441e55fb781ce1d0527f6b9ff120)
- **成功结果** `02aef249-c4dc-5ec5-aba3-29bb08c6c800` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.id` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.confirmed_at` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.cycle` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.units`

<a id="cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c--interaction-74a766ad6a4bc8079eb1cca89dc276b135f702fa417aa06ddf1e8b02267bc97e--eae1b66d0a42d89d5c3e644a1f00e36f1ade00621557d8a6bf67ce267ead99e1"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-11`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `read-from-request.usage-grantConfirmationUsage` · `GET /usage-grants/{usageGrantId}/confirmation`
- **场景前置** `within-quota-and-overage-paid#used-base` · `within-quota-and-overage-paid#grant-extra`
- **资源绑定** `usageGrantId` 来自 `within-quota-and-overage-paid_capture_6_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c--interaction-7d753500b591e18855da7609d153267a3d0d6dbe1f4d9acf09cc7c517262ab08"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#used-base` · `within-quota-and-overage-paid#grant-extra`
- **关联任务** [服务端](tasks.md#implementation-task-eb5d91db2de9293bca070add821f329f27d14c6ede575b5ca711ea3ac7003697) · [前端对接](tasks.md#implementation-task-faf9618ee7c3630dbfaefc03b2bc2195e1b9a7cc175ed81bbd4f5617e7df202a) · [HTTP 验收](tasks.md#implementation-task-300dcc03a76c3a0c9e092306c31e1775be65441e55fb781ce1d0527f6b9ff120)
- **成功结果** `02aef249-c4dc-5ec5-aba3-29bb08c6c800` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.id` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.confirmed_at` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.cycle` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.units`

<a id="cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c--interaction-7d753500b591e18855da7609d153267a3d0d6dbe1f4d9acf09cc7c517262ab08--95f830298f8c9ebf688988fa65df1d5324eca836c537f90917083301cfd1eded"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-12`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `read-from-request.usage-grantConfirmationUsage` · `GET /usage-grants/{usageGrantId}/confirmation`
- **场景前置** `within-quota-and-overage-paid#used-base` · `within-quota-and-overage-paid#grant-extra`
- **资源绑定** `usageGrantId` 来自 `within-quota-and-overage-paid_capture_6_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a"></a>

## [读取资源详情](slices/cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a.json)

<a id="cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a--interaction-0e1cd4030fbea45c553d0af5b0199a37c2605a4c500a1cda8c440b20f51b1cdd"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#paid` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-bb00e214c6906aa6ca5168484f0f3962fda0bd5929838563651ef4c2ae5e1da0) · [前端对接](tasks.md#implementation-task-5238adcd08747b2e6fdd643ff8e0dcb857fe1d93f81429b914f2a1bba59bcca5) · [HTTP 验收](tasks.md#implementation-task-a9e11fd4bab13463c95ddcd888a4a4023e397a99ab6fb923885f7cb7b3ee2e50)
- **成功结果** `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.id` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.confirmed_at` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.paid_minor`

<a id="cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a--interaction-0e1cd4030fbea45c553d0af5b0199a37c2605a4c500a1cda8c440b20f51b1cdd--f87f689be536301a221d4915ae110f41c7747e7e3790e7b03d49f764789e48b9"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-13`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `read-from-request.usage-paymentConfirmationUsagePayment` · `GET /api-subscriptions/{contractId}/usage-payment/confirmation`
- **场景前置** `within-quota-and-overage-paid#paid` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a--interaction-9b01ba2034a79566c217d6ed31f7a6c52f84edf9a1a4e259f8695e0ccade2e77"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#paid` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-bb00e214c6906aa6ca5168484f0f3962fda0bd5929838563651ef4c2ae5e1da0) · [前端对接](tasks.md#implementation-task-5238adcd08747b2e6fdd643ff8e0dcb857fe1d93f81429b914f2a1bba59bcca5) · [HTTP 验收](tasks.md#implementation-task-a9e11fd4bab13463c95ddcd888a4a4023e397a99ab6fb923885f7cb7b3ee2e50)
- **成功结果** `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.id` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.confirmed_at` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.paid_minor`

<a id="cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a--interaction-9b01ba2034a79566c217d6ed31f7a6c52f84edf9a1a4e259f8695e0ccade2e77--c65b5c7fd0360936544f9bf280b400b0a7a83c3b9dd70488efefb19f41260015"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-14`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `read-from-request.usage-paymentConfirmationUsagePayment` · `GET /api-subscriptions/{contractId}/usage-payment/confirmation`
- **场景前置** `within-quota-and-overage-paid#paid` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272"></a>

## [读取资源详情](slices/cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272.json)

<a id="cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272--interaction-37627ef2ee7c748698c6661b7c8e82cde0020a0600402fc18e27f0619091328f"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `delinquent-suspend-and-restore#freeze` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-ba892d6cb0f3fce4da19fb9bb56d612e7016bcb06d4a1e0be69e1d71fe9efbd4) · [前端对接](tasks.md#implementation-task-927d6319ae23af022388a7e620121060a34331fc51a06375e0c703785a977736) · [HTTP 验收](tasks.md#implementation-task-8a148c5232f7f49538003270e7e6ae9382288665b057a050e7d26c6675ec285f)
- **成功结果** `e8864ca3-4e1b-553e-ad4c-cffa96552eba` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.id` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.started_at` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.expired_at`

<a id="cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272--interaction-37627ef2ee7c748698c6661b7c8e82cde0020a0600402fc18e27f0619091328f--2782ce485ab2e3c2462ecdd689f29d51fc3056119526da3b80c4be9922df489d"></a>

#### `read.context-api-subscription-a6caed745066#get-10`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `read-from-request.usage-payment-relation.request.suspension-request.usage-paymentRequestSuspension` · `GET /api-subscriptions/{contractId}/usage-payment/compensations/suspension`
- **场景前置** `delinquent-suspend-and-restore#freeze` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272--interaction-aa7b21cb01297be2a87b18d8f75d8b5ee25ee0c73430d34dc5947b65889d1cd4"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#freeze` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-ba892d6cb0f3fce4da19fb9bb56d612e7016bcb06d4a1e0be69e1d71fe9efbd4) · [前端对接](tasks.md#implementation-task-927d6319ae23af022388a7e620121060a34331fc51a06375e0c703785a977736) · [HTTP 验收](tasks.md#implementation-task-8a148c5232f7f49538003270e7e6ae9382288665b057a050e7d26c6675ec285f)
- **成功结果** `e8864ca3-4e1b-553e-ad4c-cffa96552eba` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.id` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.started_at` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.expired_at`

<a id="cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272--interaction-aa7b21cb01297be2a87b18d8f75d8b5ee25ee0c73430d34dc5947b65889d1cd4--f44a61a8131dc22184d49ca544a5dbb79752d31ba52f43343ec5e55f336fa137"></a>

#### `read.context-api-subscription-a6caed745066#get-9`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `read-from-request.usage-payment-relation.request.suspension-request.usage-paymentRequestSuspension` · `GET /api-subscriptions/{contractId}/usage-payment/compensations/suspension`
- **场景前置** `delinquent-suspend-and-restore#freeze` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5"></a>

## [读取资源详情](slices/cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5.json)

<a id="cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5--interaction-7ee52cfeaa1fa18c20045475cabbe693ab297f6b732ea161411e091e05348137"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `delinquent-suspend-and-restore#arrears` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-ca8645ae3aceae44478ace6d016323ce5d88444b7c8c950933d3dd01442fc984) · [前端对接](tasks.md#implementation-task-9b894158c1bf7558a51af7b318b6bf9dd73d786bb8a70ac7e63b83b45b25e79a) · [HTTP 验收](tasks.md#implementation-task-e517985cefbdd94ebe64f8d1995697f4b658a70d016caf911119004adf1a3b69)
- **成功结果** `ccd0af2c-cfdf-540c-a2f6-21411ac613f6` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.id` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.started_at` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.expired_at`

<a id="cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5--interaction-7ee52cfeaa1fa18c20045475cabbe693ab297f6b732ea161411e091e05348137--eba9dde41482ac996460e1ac27e167fd92c0822569e94c026048356865ce228f"></a>

#### `read.context-api-subscription-a6caed745066#get-2`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `read-from-contract.api-subscriptionRequestArrears` · `GET /api-subscriptions/{contractId}/arrears`
- **场景前置** `delinquent-suspend-and-restore#arrears` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5--interaction-874a0b70b37816b6c5a295084e3725fead876c16b0d375adc4a1b4bde4ed0d72"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#arrears` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-ca8645ae3aceae44478ace6d016323ce5d88444b7c8c950933d3dd01442fc984) · [前端对接](tasks.md#implementation-task-9b894158c1bf7558a51af7b318b6bf9dd73d786bb8a70ac7e63b83b45b25e79a) · [HTTP 验收](tasks.md#implementation-task-e517985cefbdd94ebe64f8d1995697f4b658a70d016caf911119004adf1a3b69)
- **成功结果** `ccd0af2c-cfdf-540c-a2f6-21411ac613f6` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.id` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.started_at` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.expired_at`

<a id="cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5--interaction-874a0b70b37816b6c5a295084e3725fead876c16b0d375adc4a1b4bde4ed0d72--f85ad5713ae5ef2a584d9ae5462b1243f22f38d3346dec3785bd694173ccf1ef"></a>

#### `read.context-api-subscription-a6caed745066#get-1`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `read-from-contract.api-subscriptionRequestArrears` · `GET /api-subscriptions/{contractId}/arrears`
- **场景前置** `delinquent-suspend-and-restore#arrears` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436"></a>

## [读取资源详情](slices/cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436.json)

<a id="cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436--interaction-6e2066cc863977261b07a12d810d0c0a04da283421aa6dcb1138894f6c9b1189"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#charge` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-c17a3c180dd58be069f2a2b812b613ba44a5c1d4ffed34f22b29e86f7acaa9fc) · [前端对接](tasks.md#implementation-task-6092d819bdac44262b5f19b49c2d3646c9df7f3f1f529300aff1fd80a22727b4) · [HTTP 验收](tasks.md#implementation-task-c6989d39a6c49b1876a1e6ef17beddcb336634345b9f9c393925c2ad87dcaee3)
- **成功结果** `c65d40c2-240c-5a81-a194-c8274d64631a` · `c65d40c2-240c-5a81-a194-c8274d64631a.id` · `c65d40c2-240c-5a81-a194-c8274d64631a.started_at` · `c65d40c2-240c-5a81-a194-c8274d64631a.expired_at`

<a id="cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436--interaction-6e2066cc863977261b07a12d810d0c0a04da283421aa6dcb1138894f6c9b1189--892441960685a522a3917d60d0fdfe634e0e37fcb16628bb4ddb3e9b15eb1be9"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-8`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `read-from-contract.api-subscriptionRequestUsagePayment` · `GET /api-subscriptions/{contractId}/usage-payment`
- **场景前置** `within-quota-and-overage-paid#charge` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_deadline` · `rule.overdue-invoice` · `open` → `completed` · `on_emit` · `rule.paid-in-window`

<a id="cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436--interaction-ced8a0eea8c211e1f754a9f06d99b69c2df94ea5e7004d76a2206e1fb42cdc3e"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#charge` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-c17a3c180dd58be069f2a2b812b613ba44a5c1d4ffed34f22b29e86f7acaa9fc) · [前端对接](tasks.md#implementation-task-6092d819bdac44262b5f19b49c2d3646c9df7f3f1f529300aff1fd80a22727b4) · [HTTP 验收](tasks.md#implementation-task-c6989d39a6c49b1876a1e6ef17beddcb336634345b9f9c393925c2ad87dcaee3)
- **成功结果** `c65d40c2-240c-5a81-a194-c8274d64631a` · `c65d40c2-240c-5a81-a194-c8274d64631a.id` · `c65d40c2-240c-5a81-a194-c8274d64631a.started_at` · `c65d40c2-240c-5a81-a194-c8274d64631a.expired_at`

<a id="cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436--interaction-ced8a0eea8c211e1f754a9f06d99b69c2df94ea5e7004d76a2206e1fb42cdc3e--6bf1dca65fb6c44dc8993366a7b4cfe1017fc7238460bfdf0119438967178b07"></a>

#### `read.context-api-subscription-1c3d4c629cda#get-7`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `read-from-contract.api-subscriptionRequestUsagePayment` · `GET /api-subscriptions/{contractId}/usage-payment`
- **场景前置** `within-quota-and-overage-paid#charge` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_deadline` · `rule.overdue-invoice` · `open` → `completed` · `on_emit` · `rule.paid-in-window`

<a id="cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d"></a>

## [读取资源详情](slices/cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d.json)

<a id="cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d--interaction-7d2118b2eac49db7e504e593b2713043d461376c4bf3256b483e641b2b00f8c0"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `delinquent-suspend-and-restore#collected` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-4e14eca1577447550fbe50abd83def1e88cb8aabbb3d81ce04ddb649281833e8) · [前端对接](tasks.md#implementation-task-c56f79fba6569bb10f2e8c4a3ebcccab7b5a98b3fe4e83a1a99530519bca8f60) · [HTTP 验收](tasks.md#implementation-task-17c047978b97154b33fd323cc54aef863457d8b504224dce1c4239d10beaba92)
- **成功结果** `dc99c48e-681c-5ffe-a0e1-d759217a63e5` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.id` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.confirmed_at` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.paid_minor`

<a id="cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d--interaction-7d2118b2eac49db7e504e593b2713043d461376c4bf3256b483e641b2b00f8c0--236b6f51c4cdc6450a9fca6510e3be1081795e866a2e412fad1b7e37b9780cd1"></a>

#### `read.context-api-subscription-a6caed745066#get-4`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `read-from-request.arrearsConfirmationArrears` · `GET /api-subscriptions/{contractId}/arrears/confirmation/arrears`
- **场景前置** `delinquent-suspend-and-restore#collected` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d--interaction-c3adfc4d96420354e3ed377bb752fea630d1bda52406df77e53a01e9b3f2c4e0"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#collected` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-4e14eca1577447550fbe50abd83def1e88cb8aabbb3d81ce04ddb649281833e8) · [前端对接](tasks.md#implementation-task-c56f79fba6569bb10f2e8c4a3ebcccab7b5a98b3fe4e83a1a99530519bca8f60) · [HTTP 验收](tasks.md#implementation-task-17c047978b97154b33fd323cc54aef863457d8b504224dce1c4239d10beaba92)
- **成功结果** `dc99c48e-681c-5ffe-a0e1-d759217a63e5` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.id` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.confirmed_at` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.paid_minor`

<a id="cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d--interaction-c3adfc4d96420354e3ed377bb752fea630d1bda52406df77e53a01e9b3f2c4e0--d0fb18b9f5f04e37c93498076a4b03c83e95378f26606a14d10f297184b31bf1"></a>

#### `read.context-api-subscription-a6caed745066#get-3`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `read-from-request.arrearsConfirmationArrears` · `GET /api-subscriptions/{contractId}/arrears/confirmation/arrears`
- **场景前置** `delinquent-suspend-and-restore#collected` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a"></a>

## [读取资源详情](slices/cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a.json)

<a id="cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a--interaction-6afc05d5c50040ed1ae3748ddaaa3cba37df6136c75662c83b9450040c8a2901"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#restore` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-f88df7ef875dfc6dd01f50b8ea38e52acb5b98ba0b1b7d2604b0f06e9d274cef) · [前端对接](tasks.md#implementation-task-3d01d865b6ba0d168a303b43936131617d1de0ff40dbd5a1400ac338197b8ee9) · [HTTP 验收](tasks.md#implementation-task-40d66bca393313bae74287aba181e671d00344aa4297e1b16f60d2d4ebd0caae)
- **成功结果** `1abff0cb-95e9-5e09-a185-8eec38361063` · `1abff0cb-95e9-5e09-a185-8eec38361063.id` · `1abff0cb-95e9-5e09-a185-8eec38361063.confirmed_at`

<a id="cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a--interaction-6afc05d5c50040ed1ae3748ddaaa3cba37df6136c75662c83b9450040c8a2901--ebce7a6959e71a96aed73b3e428a1149edeab11952e673699a11d110b9c519cd"></a>

#### `read.context-api-subscription-a6caed745066#get-5`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `read-from-request.arrearsConfirmationRestoration` · `GET /api-subscriptions/{contractId}/arrears/confirmation/restoration`
- **场景前置** `delinquent-suspend-and-restore#restore` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a--interaction-c106d494cb129fbc5c9e833213ac67ac04ae90c5bc4e65007a0bfdaead40fe1c"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `delinquent-suspend-and-restore#restore` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-f88df7ef875dfc6dd01f50b8ea38e52acb5b98ba0b1b7d2604b0f06e9d274cef) · [前端对接](tasks.md#implementation-task-3d01d865b6ba0d168a303b43936131617d1de0ff40dbd5a1400ac338197b8ee9) · [HTTP 验收](tasks.md#implementation-task-40d66bca393313bae74287aba181e671d00344aa4297e1b16f60d2d4ebd0caae)
- **成功结果** `1abff0cb-95e9-5e09-a185-8eec38361063` · `1abff0cb-95e9-5e09-a185-8eec38361063.id` · `1abff0cb-95e9-5e09-a185-8eec38361063.confirmed_at`

<a id="cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a--interaction-c106d494cb129fbc5c9e833213ac67ac04ae90c5bc4e65007a0bfdaead40fe1c--ffda95198687f70a96315a06b2e42fa8ef032a78ec6b0fd7c206b06e7ce77540"></a>

#### `read.context-api-subscription-a6caed745066#get-6`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `read-from-request.arrearsConfirmationRestoration` · `GET /api-subscriptions/{contractId}/arrears/confirmation/restoration`
- **场景前置** `delinquent-suspend-and-restore#restore` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c"></a>

## [读取资源详情](slices/cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c.json)

<a id="cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c--interaction-0f13341a2d8fe93f87f339df296c9e63f4320c976fa073c5289678b0efaf48f5"></a>

### 读取资源详情

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#suspended` · `delinquent-suspend-and-restore#freeze`
- **关联任务** [服务端](tasks.md#implementation-task-22fc3ca49eb125632762da7bea1d3f774a38210c23db834fa19fb3ee7064af5b) · [前端对接](tasks.md#implementation-task-2947b1bc96e3816bce62b3b39086f79ffce07d1900daf90f5129e7d7a94dbc1e) · [HTTP 验收](tasks.md#implementation-task-b40e5915233ad0ca320424ec8c8798a89d76b8ee3e837678d84fce9dacb55020)
- **成功结果** `f312049b-acde-5e0a-a961-01993ab84857` · `f312049b-acde-5e0a-a961-01993ab84857.id` · `f312049b-acde-5e0a-a961-01993ab84857.confirmed_at`

<a id="cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c--interaction-0f13341a2d8fe93f87f339df296c9e63f4320c976fa073c5289678b0efaf48f5--54bc6d1a86628a18868808ebf424d24de0310e3b5bd2ede4c40f39acaeafcbd5"></a>

#### `read.context-api-subscription-a6caed745066#get-7`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `read-from-request.suspensionConfirmationSuspension` · `GET /suspension-requests/{suspensionRequestId}/confirmation`
- **场景前置** `delinquent-suspend-and-restore#suspended` · `delinquent-suspend-and-restore#freeze`
- **资源绑定** `suspensionRequestId` 来自 `delinquent-suspend-and-restore_capture_14_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c--interaction-404be2632611e9223fc4c8677c0aa7055950e5b298ea846af2d097668643d370"></a>

### 读取资源详情

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `delinquent-suspend-and-restore#suspended` · `delinquent-suspend-and-restore#freeze`
- **关联任务** [服务端](tasks.md#implementation-task-22fc3ca49eb125632762da7bea1d3f774a38210c23db834fa19fb3ee7064af5b) · [前端对接](tasks.md#implementation-task-2947b1bc96e3816bce62b3b39086f79ffce07d1900daf90f5129e7d7a94dbc1e) · [HTTP 验收](tasks.md#implementation-task-b40e5915233ad0ca320424ec8c8798a89d76b8ee3e837678d84fce9dacb55020)
- **成功结果** `f312049b-acde-5e0a-a961-01993ab84857` · `f312049b-acde-5e0a-a961-01993ab84857.id` · `f312049b-acde-5e0a-a961-01993ab84857.confirmed_at`

<a id="cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c--interaction-404be2632611e9223fc4c8677c0aa7055950e5b298ea846af2d097668643d370--489a9c8e922225f679371424ad4cdaab23b12284b7bf9eb6258fd53c34e22cc8"></a>

#### `read.context-api-subscription-a6caed745066#get-8`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `read-from-request.suspensionConfirmationSuspension` · `GET /suspension-requests/{suspensionRequestId}/confirmation`
- **场景前置** `delinquent-suspend-and-restore#suspended` · `delinquent-suspend-and-restore#freeze`
- **资源绑定** `suspensionRequestId` 来自 `delinquent-suspend-and-restore_capture_14_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-write-route-branch-relation-request-susp-2954ac8e14df206c4a2e2811741544b5a9b8a9f0e7e63790680f50568846f26d"></a>

## [发起欠费冻结通知](slices/cap-write-route-branch-relation-request-susp-2954ac8e14df206c4a2e2811741544b5a9b8a9f0e7e63790680f50568846f26d.json)

<a id="cap-write-route-branch-relation-request-susp-2954ac8e14df206c4a2e2811741544b5a9b8a9f0e7e63790680f50568846f26d--interaction-799da401133b1372fbc733d0ef9a6d0d37d3a2ddd5cbb94dc7d0f8ff4e6744b5"></a>

### 付款窗口已过且未到账，进入欠费冻结。

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#charge` · `delinquent-suspend-and-restore#freeze#discover`
- **关联任务** [服务端](tasks.md#implementation-task-3ac3ad3b35644ec783e96fb780402ffdc7228c42ee96fc5e237e0e82e470e8af) · [前端对接](tasks.md#implementation-task-a4e5c316fa6c791ee2f081268a53e599dbba8c743555aac4f1c364e776d898c3) · [HTTP 验收](tasks.md#implementation-task-47c6381921e286a2193f02be4074f6a58834481d5b7417b31bd6e40e64a00173)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `e8864ca3-4e1b-553e-ad4c-cffa96552eba` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.id` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.started_at` · `e8864ca3-4e1b-553e-ad4c-cffa96552eba.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-branch-relation-request-susp-2954ac8e14df206c4a2e2811741544b5a9b8a9f0e7e63790680f50568846f26d--interaction-799da401133b1372fbc733d0ef9a6d0d37d3a2ddd5cbb94dc7d0f8ff4e6744b5--4be7d524e0c58732aed70324cc7932eef05d0b6bf37a35b8e21a1e218c9e6aef"></a>

#### `delinquent-suspend-and-restore#freeze`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `branch-relation.request.suspension-request.usage-paymentRequestSuspension` · `POST /api-subscriptions/{contractId}/usage-payment/compensations/suspension`
- **入口资格** 从 `delinquent-suspend-and-restore#freeze#discover` 提供的当前关系 `ev:compensate-suspension` 进入
- **场景前置** `within-quota-and-overage-paid#charge` · `delinquent-suspend-and-restore#freeze#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:breached-request` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-suspension` · `ev:request-arrears`
- **详情读取** `GET /suspension-requests/{suspensionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-10-02T12:00:00Z"` · `$["id"]` = `"delinquent-suspend-and-restore-freeze"` · `$["started_at"]` = `"2026-10-01T12:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-branch-relation-request-susp-2954ac8e14df206c4a2e2811741544b5a9b8a9f0e7e63790680f50568846f26d--interaction-799da401133b1372fbc733d0ef9a6d0d37d3a2ddd5cbb94dc7d0f8ff4e6744b5--9480bb2d0c563a91bb52938241728b7b950d179bac0f6ec591ba373d727e65bb"></a>

#### `read.context-api-subscription-a6caed745066` / `delinquent-suspend-and-restore#freeze`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `branch-relation.request.suspension-request.usage-paymentRequestSuspension` · `POST /api-subscriptions/{contractId}/usage-payment/compensations/suspension`
- **入口资格** 从 `delinquent-suspend-and-restore#freeze#discover` 提供的当前关系 `ev:compensate-suspension` 进入
- **场景前置** `within-quota-and-overage-paid#charge` · `delinquent-suspend-and-restore#freeze#discover`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:breached-request` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-suspension` · `ev:request-arrears`
- **详情读取** `GET /suspension-requests/{suspensionRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-10-02T12:00:00Z"` · `$["id"]` = `"delinquent-suspend-and-restore-freeze"` · `$["started_at"]` = `"2026-10-01T12:00:00Z"`

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08"></a>

## [登记用量凭证](slices/cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08.json)

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-1aa7a61e3a16a81f969a7cc2a692303e8a7cfb656b5d2dbaac92b025f3097b8e"></a>

### 登记第二笔用量，累计 250。

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#grant-extra` · `within-quota-and-overage-paid#used-extra#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ee3b79d97289a32ff09b3214425f0d012798ebd090958d12c3edec94f1707f2c) · [前端对接](tasks.md#implementation-task-46679514934e0e05f5b4617bfe1c473b39aa403c26d6382eef1ff3f3e8a97a37) · [HTTP 验收](tasks.md#implementation-task-69adec083bffd2b35214831b6677022ec2d71e8cfb7b5bd19cfc20f36f165310)
- **输入责任** `cycle` · `user` · `string` · 必填
- **输入责任** `units` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `02aef249-c4dc-5ec5-aba3-29bb08c6c800` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.id` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.confirmed_at` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.cycle` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.units`

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-1aa7a61e3a16a81f969a7cc2a692303e8a7cfb656b5d2dbaac92b025f3097b8e--d6ae9bee175dcf021653ed0fbc9c49b17b65309317ccb7fb306aa435e4476949"></a>

#### `delinquent-suspend-and-restore` / `within-quota-and-overage-paid#used-extra`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationUsage` · `POST /usage-grants/{usageGrantId}/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#used-extra#discover` 提供的当前关系 `ev:confirm-usage` 进入
- **场景前置** `within-quota-and-overage-paid#grant-extra` · `within-quota-and-overage-paid#used-extra#discover`
- **请求示例** `cycle` = `"2026-09"` · `units` = `170`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:request-billing`
- **详情读取** `GET /usages/{usageId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-04T10:00:00Z"` · `$["cycle"]` = `"2026-09"` · `$["id"]` = `"within-quota-and-overage-paid-used-extra"` · `$["units"]` = `170`

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-1aa7a61e3a16a81f969a7cc2a692303e8a7cfb656b5d2dbaac92b025f3097b8e--e742924ae72b66fa5ea0ea89ee08ccdbbdd7788824393019b612147799f431e3"></a>

#### `read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#used-extra`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationUsage` · `POST /usage-grants/{usageGrantId}/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#used-extra#discover` 提供的当前关系 `ev:confirm-usage` 进入
- **场景前置** `within-quota-and-overage-paid#grant-extra` · `within-quota-and-overage-paid#used-extra#discover`
- **请求示例** `cycle` = `"2026-09"` · `units` = `170`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:request-billing`
- **详情读取** `GET /usages/{usageId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-04T10:00:00Z"` · `$["cycle"]` = `"2026-09"` · `$["id"]` = `"within-quota-and-overage-paid-used-extra"` · `$["units"]` = `170`

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-25f4475d3e0403e6b99cb25f4249af8eeddf3131aabe0167b1f4fe54bb0715d0"></a>

### 登记第一笔 80 单位用量凭证。

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#grant-base` · `within-quota-and-overage-paid#used-base#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ee3b79d97289a32ff09b3214425f0d012798ebd090958d12c3edec94f1707f2c) · [前端对接](tasks.md#implementation-task-46679514934e0e05f5b4617bfe1c473b39aa403c26d6382eef1ff3f3e8a97a37) · [HTTP 验收](tasks.md#implementation-task-69adec083bffd2b35214831b6677022ec2d71e8cfb7b5bd19cfc20f36f165310)
- **输入责任** `cycle` · `user` · `string` · 必填
- **输入责任** `units` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `02aef249-c4dc-5ec5-aba3-29bb08c6c800` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.id` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.confirmed_at` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.cycle` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.units`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/cycle` · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-25f4475d3e0403e6b99cb25f4249af8eeddf3131aabe0167b1f4fe54bb0715d0--4c99e92a25410f6b7428ddb5a5484b4b503031784e8f6cd6c543acc656a82625"></a>

#### `within-quota-and-overage-paid#used-base`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationUsage` · `POST /usage-grants/{usageGrantId}/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#used-base#discover` 提供的当前关系 `ev:confirm-usage` 进入
- **场景前置** `within-quota-and-overage-paid#grant-base` · `within-quota-and-overage-paid#used-base#discover`
- **资源绑定** `usageGrantId` 来自 `capture_2_0`
- **请求示例** `cycle` = `"2026-09"` · `units` = `80`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-billing`
- **详情读取** `GET /usages/{usageId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-02T10:00:00Z"` · `$["cycle"]` = `"2026-09"` · `$["id"]` = `"within-quota-and-overage-paid-used-base"` · `$["units"]` = `80`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 422` `input.invalid` `/cycle` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-25f4475d3e0403e6b99cb25f4249af8eeddf3131aabe0167b1f4fe54bb0715d0--3923955624563f0fe72bacdc02e381a6493d504770e212948f2ddd154c9cf814"></a>

#### `read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#used-base`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationUsage` · `POST /usage-grants/{usageGrantId}/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#used-base#discover` 提供的当前关系 `ev:confirm-usage` 进入
- **场景前置** `within-quota-and-overage-paid#grant-base` · `within-quota-and-overage-paid#used-base#discover`
- **资源绑定** `usageGrantId` 来自 `within-quota-and-overage-paid_capture_2_0`
- **请求示例** `cycle` = `"2026-09"` · `units` = `80`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-billing`
- **详情读取** `GET /usages/{usageId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-02T10:00:00Z"` · `$["cycle"]` = `"2026-09"` · `$["id"]` = `"within-quota-and-overage-paid-used-base"` · `$["units"]` = `80`

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-9f1ca2b35805538425dd0ad2135e9183fd426ef5398c7269b78951852cbff82b"></a>

### 登记第二笔用量，累计 250。

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#grant-extra` · `within-quota-and-overage-paid#used-extra#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ee3b79d97289a32ff09b3214425f0d012798ebd090958d12c3edec94f1707f2c) · [前端对接](tasks.md#implementation-task-46679514934e0e05f5b4617bfe1c473b39aa403c26d6382eef1ff3f3e8a97a37) · [HTTP 验收](tasks.md#implementation-task-69adec083bffd2b35214831b6677022ec2d71e8cfb7b5bd19cfc20f36f165310)
- **输入责任** `cycle` · `user` · `string` · 必填
- **输入责任** `units` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `02aef249-c4dc-5ec5-aba3-29bb08c6c800` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.id` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.confirmed_at` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.cycle` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.units`

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-9f1ca2b35805538425dd0ad2135e9183fd426ef5398c7269b78951852cbff82b--b87430e6b03c938b0b5cc4b6ffe6602b4469abad685cc1ee9be4829026feb54a"></a>

#### `within-quota-and-overage-paid#used-extra`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationUsage` · `POST /usage-grants/{usageGrantId}/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#used-extra#discover` 提供的当前关系 `ev:confirm-usage` 进入
- **场景前置** `within-quota-and-overage-paid#grant-extra` · `within-quota-and-overage-paid#used-extra#discover`
- **请求示例** `cycle` = `"2026-09"` · `units` = `170`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:request-billing`
- **详情读取** `GET /usages/{usageId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-04T10:00:00Z"` · `$["cycle"]` = `"2026-09"` · `$["id"]` = `"within-quota-and-overage-paid-used-extra"` · `$["units"]` = `170`

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-9f1ca2b35805538425dd0ad2135e9183fd426ef5398c7269b78951852cbff82b--40ee87fda0ca74fe7918ffc3ffa9f0b8bb52e41eddf08d5ccb74059c0194a5fd"></a>

#### `read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#used-extra`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationUsage` · `POST /usage-grants/{usageGrantId}/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#used-extra#discover` 提供的当前关系 `ev:confirm-usage` 进入
- **场景前置** `within-quota-and-overage-paid#grant-extra` · `within-quota-and-overage-paid#used-extra#discover`
- **请求示例** `cycle` = `"2026-09"` · `units` = `170`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:request-billing`
- **详情读取** `GET /usages/{usageId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-04T10:00:00Z"` · `$["cycle"]` = `"2026-09"` · `$["id"]` = `"within-quota-and-overage-paid-used-extra"` · `$["units"]` = `170`

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-dddced03a8acae9fa7fbef8726e53bd99fea5a83271e3c8bc240c8d1f357248b"></a>

### 登记第一笔 80 单位用量凭证。

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#grant-base` · `within-quota-and-overage-paid#used-base#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ee3b79d97289a32ff09b3214425f0d012798ebd090958d12c3edec94f1707f2c) · [前端对接](tasks.md#implementation-task-46679514934e0e05f5b4617bfe1c473b39aa403c26d6382eef1ff3f3e8a97a37) · [HTTP 验收](tasks.md#implementation-task-69adec083bffd2b35214831b6677022ec2d71e8cfb7b5bd19cfc20f36f165310)
- **输入责任** `cycle` · `user` · `string` · 必填
- **输入责任** `units` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `02aef249-c4dc-5ec5-aba3-29bb08c6c800` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.id` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.confirmed_at` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.cycle` · `02aef249-c4dc-5ec5-aba3-29bb08c6c800.units`

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-dddced03a8acae9fa7fbef8726e53bd99fea5a83271e3c8bc240c8d1f357248b--5125d37aa0fe638580e7d71d53955084c783d48b112bf3deb919f6b3f7190321"></a>

#### `delinquent-suspend-and-restore` / `within-quota-and-overage-paid#used-base`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationUsage` · `POST /usage-grants/{usageGrantId}/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#used-base#discover` 提供的当前关系 `ev:confirm-usage` 进入
- **场景前置** `within-quota-and-overage-paid#grant-base` · `within-quota-and-overage-paid#used-base#discover`
- **资源绑定** `usageGrantId` 来自 `capture_2_0`
- **请求示例** `cycle` = `"2026-09"` · `units` = `80`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-billing`
- **详情读取** `GET /usages/{usageId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-02T10:00:00Z"` · `$["cycle"]` = `"2026-09"` · `$["id"]` = `"within-quota-and-overage-paid-used-base"` · `$["units"]` = `80`

<a id="cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-dddced03a8acae9fa7fbef8726e53bd99fea5a83271e3c8bc240c8d1f357248b--227b6b735d8db420fc0115e8f84646468e9af517e1eb96427d8f56e192858f60"></a>

#### `read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#used-base`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationUsage` · `POST /usage-grants/{usageGrantId}/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#used-base#discover` 提供的当前关系 `ev:confirm-usage` 进入
- **场景前置** `within-quota-and-overage-paid#grant-base` · `within-quota-and-overage-paid#used-base#discover`
- **资源绑定** `usageGrantId` 来自 `delinquent-suspend-and-restore_capture_2_0`
- **请求示例** `cycle` = `"2026-09"` · `units` = `80`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-billing`
- **详情读取** `GET /usages/{usageId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-02T10:00:00Z"` · `$["cycle"]` = `"2026-09"` · `$["id"]` = `"within-quota-and-overage-paid-used-base"` · `$["units"]` = `80`

<a id="cap-write-route-confirm-1abff0cb-95e9-5e09-a-dd6f052c967cf333068f6ac4fea25741f12250598c94dc74f8c0563e864e531f"></a>

## [登记订阅恢复回执](slices/cap-write-route-confirm-1abff0cb-95e9-5e09-a-dd6f052c967cf333068f6ac4fea25741f12250598c94dc74f8c0563e864e531f.json)

<a id="cap-write-route-confirm-1abff0cb-95e9-5e09-a-dd6f052c967cf333068f6ac4fea25741f12250598c94dc74f8c0563e864e531f--interaction-a730054e9798144b219f083b6a96b91cacbe8ff319a27a5d3d1527f9be98bb4a"></a>

### 计费服务签发恢复回执。

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `delinquent-suspend-and-restore#collected`
- **关联任务** [服务端](tasks.md#implementation-task-1bf73bde860e7cd49ed371c9c4d2604fea2dd1d583ec1b24977fe8d8a39aec3a) · [前端对接](tasks.md#implementation-task-60b94eaac79f25eec8271a2ae5c6796bc9659641e66b39ce94ec244ad1939eed) · [HTTP 验收](tasks.md#implementation-task-a168cf3853f17e60e61475527fed5164016079ac083a8a0a606653eb053f8a81)
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `1abff0cb-95e9-5e09-a185-8eec38361063` · `1abff0cb-95e9-5e09-a185-8eec38361063.id` · `1abff0cb-95e9-5e09-a185-8eec38361063.confirmed_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-1abff0cb-95e9-5e09-a-dd6f052c967cf333068f6ac4fea25741f12250598c94dc74f8c0563e864e531f--interaction-a730054e9798144b219f083b6a96b91cacbe8ff319a27a5d3d1527f9be98bb4a--e80d6635ec77053a102b8018f0826d810db8038f3569aba77bcd93acf4695878"></a>

#### `delinquent-suspend-and-restore#restore`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationRestoration` · `POST /api-subscriptions/{contractId}/arrears/confirmation/restoration`
- **入口资格** 从 `delinquent-suspend-and-restore#collected` 提供的当前关系 `ev:confirm-restoration` 进入
- **场景前置** `delinquent-suspend-and-restore#collected`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream`
- **详情读取** `GET /restorations/{restorationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-10-02T11:00:00Z"` · `$["id"]` = `"delinquent-suspend-and-restore-restore"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-1abff0cb-95e9-5e09-a-dd6f052c967cf333068f6ac4fea25741f12250598c94dc74f8c0563e864e531f--interaction-a730054e9798144b219f083b6a96b91cacbe8ff319a27a5d3d1527f9be98bb4a--46c6d3b7482932bf57f1da4a0f6d96690f0af6c89d52e5319d0e4771ab5958bf"></a>

#### `read.context-api-subscription-a6caed745066` / `delinquent-suspend-and-restore#restore`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationRestoration` · `POST /api-subscriptions/{contractId}/arrears/confirmation/restoration`
- **入口资格** 从 `delinquent-suspend-and-restore#collected` 提供的当前关系 `ev:confirm-restoration` 进入
- **场景前置** `delinquent-suspend-and-restore#collected`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream`
- **详情读取** `GET /restorations/{restorationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-10-02T11:00:00Z"` · `$["id"]` = `"delinquent-suspend-and-restore-restore"`

<a id="cap-write-route-confirm-dc99c48e-681c-5ffe-a-ad2edecb328cd4ba9322b6a6f3ebe2443d18fc9cb7b9e03039f8191e8b52e1a7"></a>

## [登记补缴到账回执](slices/cap-write-route-confirm-dc99c48e-681c-5ffe-a-ad2edecb328cd4ba9322b6a6f3ebe2443d18fc9cb7b9e03039f8191e8b52e1a7.json)

<a id="cap-write-route-confirm-dc99c48e-681c-5ffe-a-ad2edecb328cd4ba9322b6a6f3ebe2443d18fc9cb7b9e03039f8191e8b52e1a7--interaction-c2027fc4e97e7f1017300dce566fed238b455764a2944907a2783aa738684028"></a>

### 计费服务确认补缴到账。

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `delinquent-suspend-and-restore#arrears` · `delinquent-suspend-and-restore#collected#discover`
- **关联任务** [服务端](tasks.md#implementation-task-1794df12655ce9e95c8a77a5b5fd78e127029bd415229870fbf5526d90e099cd) · [前端对接](tasks.md#implementation-task-6ecea3daba53be53908baf507f471ceb9070a32aeeb351a3a50d133df8edebca) · [HTTP 验收](tasks.md#implementation-task-d5ea108d249c4713cbabd9fe8b55e74341c6c19591a79ea98d434766d859a6b5)
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `dc99c48e-681c-5ffe-a0e1-d759217a63e5` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.id` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.confirmed_at` · `dc99c48e-681c-5ffe-a0e1-d759217a63e5.paid_minor`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-dc99c48e-681c-5ffe-a-ad2edecb328cd4ba9322b6a6f3ebe2443d18fc9cb7b9e03039f8191e8b52e1a7--interaction-c2027fc4e97e7f1017300dce566fed238b455764a2944907a2783aa738684028--8933a6f9fd624cde36923a6392a166160fb4cd890badcaed1663a24730ad293c"></a>

#### `delinquent-suspend-and-restore#collected`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationArrears` · `POST /api-subscriptions/{contractId}/arrears/confirmation/arrears`
- **入口资格** 从 `delinquent-suspend-and-restore#collected#discover` 提供的当前关系 `ev:confirm-arrears` 进入
- **场景前置** `delinquent-suspend-and-restore#arrears` · `delinquent-suspend-and-restore#collected#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:confirm-restoration`
- **详情读取** `GET /arrears-confirmations/{arrearsConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-10-02T10:00:00Z"` · `$["id"]` = `"delinquent-suspend-and-restore-collected"` · `$["paid_minor"]` = `400`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/paid_minor` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-dc99c48e-681c-5ffe-a-ad2edecb328cd4ba9322b6a6f3ebe2443d18fc9cb7b9e03039f8191e8b52e1a7--interaction-c2027fc4e97e7f1017300dce566fed238b455764a2944907a2783aa738684028--2097233f640f9170c2c99623821d87925034ac63e29e0e4faed7d1f469f76c4e"></a>

#### `read.context-api-subscription-a6caed745066` / `delinquent-suspend-and-restore#collected`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationArrears` · `POST /api-subscriptions/{contractId}/arrears/confirmation/arrears`
- **入口资格** 从 `delinquent-suspend-and-restore#collected#discover` 提供的当前关系 `ev:confirm-arrears` 进入
- **场景前置** `delinquent-suspend-and-restore#arrears` · `delinquent-suspend-and-restore#collected#discover`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:confirm-restoration`
- **详情读取** `GET /arrears-confirmations/{arrearsConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-10-02T10:00:00Z"` · `$["id"]` = `"delinquent-suspend-and-restore-collected"` · `$["paid_minor"]` = `400`

<a id="cap-write-route-confirm-e3a59f9d-6245-5fe8-a-a25e2bd92c17eba6b2d0006b3d6321cb3ca94cfb3072d03e6201843c7c279f8e"></a>

## [登记超额缴费回执](slices/cap-write-route-confirm-e3a59f9d-6245-5fe8-a-a25e2bd92c17eba6b2d0006b3d6321cb3ca94cfb3072d03e6201843c7c279f8e.json)

<a id="cap-write-route-confirm-e3a59f9d-6245-5fe8-a-a25e2bd92c17eba6b2d0006b3d6321cb3ca94cfb3072d03e6201843c7c279f8e--interaction-7a7ce8fbed6c8129d4a57f5d08df550bb4f41705beec92739598cc13b79e4ec1"></a>

### 客户在期限内缴清超额费用。

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#charge` · `within-quota-and-overage-paid#paid#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ceb9188989f3baf16d90d5c9b54ad65a69bffa64e9952e50f48dee61ae018b2e) · [前端对接](tasks.md#implementation-task-c827ee60d9b90ed404fc4834e4c6c65cafcf76301bf16430b48b80c519592045) · [HTTP 验收](tasks.md#implementation-task-6d502b43b81554a4e07bb89ce81a5265c66bc75e0ce237d79833d4fcf372b9b3)
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.id` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.confirmed_at` · `e3a59f9d-6245-5fe8-a32d-b4fdc83b4b63.paid_minor`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.deadline\_expired · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-e3a59f9d-6245-5fe8-a-a25e2bd92c17eba6b2d0006b3d6321cb3ca94cfb3072d03e6201843c7c279f8e--interaction-7a7ce8fbed6c8129d4a57f5d08df550bb4f41705beec92739598cc13b79e4ec1--a78edd4efaf37da10555d7f95e317c956b0462bf835bb474c77bb9b41f2e25fe"></a>

#### `within-quota-and-overage-paid#paid`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `confirmConfirmationUsagePayment` · `POST /api-subscriptions/{contractId}/usage-payment/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#paid#discover` 提供的当前关系 `ev:confirm-usage-payment` 进入
- **场景前置** `within-quota-and-overage-paid#charge` · `within-quota-and-overage-paid#paid#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /usage-payment-confirmations/{usagePaymentConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-30T12:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-paid"` · `$["paid_minor"]` = `400`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/paid_minor` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-e3a59f9d-6245-5fe8-a-a25e2bd92c17eba6b2d0006b3d6321cb3ca94cfb3072d03e6201843c7c279f8e--interaction-7a7ce8fbed6c8129d4a57f5d08df550bb4f41705beec92739598cc13b79e4ec1--90284a5553ecf0228167920a4e38717953aee7a10b40c700eddbca738a77f4ed"></a>

#### `read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#paid`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `confirmConfirmationUsagePayment` · `POST /api-subscriptions/{contractId}/usage-payment/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#paid#discover` 提供的当前关系 `ev:confirm-usage-payment` 进入
- **场景前置** `within-quota-and-overage-paid#charge` · `within-quota-and-overage-paid#paid#discover`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /usage-payment-confirmations/{usagePaymentConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-30T12:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-paid"` · `$["paid_minor"]` = `400`

<a id="cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9"></a>

## [登记用量账单](slices/cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9.json)

<a id="cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9--interaction-5da2f189fc9a7f1365a9e09923109821ec5c9cf80a99b96220c02955764193ff"></a>

### 基础抵扣 100，超额 150；前 100 单位每单位 2 分，其余 50 单位每单位 4 分。

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#billing` · `within-quota-and-overage-paid#statement#discover`
- **关联任务** [服务端](tasks.md#implementation-task-3dd36b91e8e166c41587390cec56cac2c47466e4702f14391a712bb92d16c6f8) · [前端对接](tasks.md#implementation-task-5ee2f429309d86dab76a8192d1e9661aa5155e6d4cc62d255fae348c3c2212a8) · [HTTP 验收](tasks.md#implementation-task-117e51a648fd249f29147e8cd4f25e0372de8ffc4eef98bdf2ae3d45d1fabedc)
- **输入责任** `total_units` · `service` · `int` · 禁填 · derived
- **输入责任** `overage_units` · `service` · `int` · 禁填 · derived
- **输入责任** `amount_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `e6239336-288f-59ed-a143-af258cb33303` · `e6239336-288f-59ed-a143-af258cb33303.id` · `e6239336-288f-59ed-a143-af258cb33303.confirmed_at` · `e6239336-288f-59ed-a143-af258cb33303.total_units` · `e6239336-288f-59ed-a143-af258cb33303.overage_units` · `e6239336-288f-59ed-a143-af258cb33303.amount_minor`

<a id="cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9--interaction-5da2f189fc9a7f1365a9e09923109821ec5c9cf80a99b96220c02955764193ff--4ae8f36bf0bfefa60cbce2337804c9176b76ce75c98fc702508551fa0cdc0fca"></a>

#### `delinquent-suspend-and-restore` / `within-quota-and-overage-paid#statement`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationStatement` · `POST /billings/{billingId}/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#statement#discover` 提供的当前关系 `ev:confirm-statement` 进入
- **场景前置** `within-quota-and-overage-paid#billing` · `within-quota-and-overage-paid#statement#discover`
- **资源绑定** `billingId` 来自 `capture_9_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-usage-payment`
- **详情读取** `GET /statements/{statementId}`
- **可读取的响应事实** `$["amount_minor"]` = `400` · `$["confirmed_at"]` = `"2026-09-30T10:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-statement"` · `$["overage_units"]` = `150` · `$["total_units"]` = `250`

<a id="cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9--interaction-5da2f189fc9a7f1365a9e09923109821ec5c9cf80a99b96220c02955764193ff--27001644f3192bf92d64c397e0fbf6b09e0c54b5e3cd2514cd79cbfab149a8a3"></a>

#### `read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#statement`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationStatement` · `POST /billings/{billingId}/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#statement#discover` 提供的当前关系 `ev:confirm-statement` 进入
- **场景前置** `within-quota-and-overage-paid#billing` · `within-quota-and-overage-paid#statement#discover`
- **资源绑定** `billingId` 来自 `delinquent-suspend-and-restore_capture_9_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-usage-payment`
- **详情读取** `GET /statements/{statementId}`
- **可读取的响应事实** `$["amount_minor"]` = `400` · `$["confirmed_at"]` = `"2026-09-30T10:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-statement"` · `$["overage_units"]` = `150` · `$["total_units"]` = `250`

<a id="cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9--interaction-ddf3e74c1f9dce81ab22e8ec5b48c2d42915e38c4a31682ce3e68b1c63825f17"></a>

### 基础抵扣 100，超额 150；前 100 单位每单位 2 分，其余 50 单位每单位 4 分。

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#billing` · `within-quota-and-overage-paid#statement#discover`
- **关联任务** [服务端](tasks.md#implementation-task-3dd36b91e8e166c41587390cec56cac2c47466e4702f14391a712bb92d16c6f8) · [前端对接](tasks.md#implementation-task-5ee2f429309d86dab76a8192d1e9661aa5155e6d4cc62d255fae348c3c2212a8) · [HTTP 验收](tasks.md#implementation-task-117e51a648fd249f29147e8cd4f25e0372de8ffc4eef98bdf2ae3d45d1fabedc)
- **输入责任** `total_units` · `service` · `int` · 禁填 · derived
- **输入责任** `overage_units` · `service` · `int` · 禁填 · derived
- **输入责任** `amount_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `e6239336-288f-59ed-a143-af258cb33303` · `e6239336-288f-59ed-a143-af258cb33303.id` · `e6239336-288f-59ed-a143-af258cb33303.confirmed_at` · `e6239336-288f-59ed-a143-af258cb33303.total_units` · `e6239336-288f-59ed-a143-af258cb33303.overage_units` · `e6239336-288f-59ed-a143-af258cb33303.amount_minor`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9--interaction-ddf3e74c1f9dce81ab22e8ec5b48c2d42915e38c4a31682ce3e68b1c63825f17--378b4e90b1fc087162ae72fca594e071f7ff354e278011c4969b8536ec50b5f7"></a>

#### `within-quota-and-overage-paid#statement`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationStatement` · `POST /billings/{billingId}/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#statement#discover` 提供的当前关系 `ev:confirm-statement` 进入
- **场景前置** `within-quota-and-overage-paid#billing` · `within-quota-and-overage-paid#statement#discover`
- **资源绑定** `billingId` 来自 `capture_9_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-usage-payment`
- **详情读取** `GET /statements/{statementId}`
- **可读取的响应事实** `$["amount_minor"]` = `400` · `$["confirmed_at"]` = `"2026-09-30T10:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-statement"` · `$["overage_units"]` = `150` · `$["total_units"]` = `250`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/total_units` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9--interaction-ddf3e74c1f9dce81ab22e8ec5b48c2d42915e38c4a31682ce3e68b1c63825f17--39ba91d4f179b3e223a691afa8f5f7d41fb8b367b4618865cc07d1414b55f56f"></a>

#### `read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#statement`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `confirmConfirmationStatement` · `POST /billings/{billingId}/confirmation`
- **入口资格** 从 `within-quota-and-overage-paid#statement#discover` 提供的当前关系 `ev:confirm-statement` 进入
- **场景前置** `within-quota-and-overage-paid#billing` · `within-quota-and-overage-paid#statement#discover`
- **资源绑定** `billingId` 来自 `within-quota-and-overage-paid_capture_9_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-usage-payment`
- **详情读取** `GET /statements/{statementId}`
- **可读取的响应事实** `$["amount_minor"]` = `400` · `$["confirmed_at"]` = `"2026-09-30T10:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-statement"` · `$["overage_units"]` = `150` · `$["total_units"]` = `250`

<a id="cap-write-route-confirm-f312049b-acde-5e0a-a-6196b322e031c1e7477013da9ecd0c5366e0097b7e308efd24c0f4546d373da6"></a>

## [登记订阅冻结回执](slices/cap-write-route-confirm-f312049b-acde-5e0a-a-6196b322e031c1e7477013da9ecd0c5366e0097b7e308efd24c0f4546d373da6.json)

<a id="cap-write-route-confirm-f312049b-acde-5e0a-a-6196b322e031c1e7477013da9ecd0c5366e0097b7e308efd24c0f4546d373da6--interaction-0c784625de82db394c63b58bf773edc03d8b9872931cb959e0266e9b7be48ea2"></a>

### 登记冻结回执，此时拒绝新额度申请。

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#freeze` · `delinquent-suspend-and-restore#suspended#discover`
- **关联任务** [服务端](tasks.md#implementation-task-6e28a54123df825f6ffd12fa6b1a28778aa134503fc26aa5ce3f115083e9e10d) · [前端对接](tasks.md#implementation-task-3bfc32f1f0c7bac17673a61532dc99b682332c2bb6656a900a65673a44c12606) · [HTTP 验收](tasks.md#implementation-task-1fe117982a4774016a913c7e7301ad2c836718f6bfea7f2f11e80f4eb8ef94c9)
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `f312049b-acde-5e0a-a961-01993ab84857` · `f312049b-acde-5e0a-a961-01993ab84857.id` · `f312049b-acde-5e0a-a961-01993ab84857.confirmed_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-f312049b-acde-5e0a-a-6196b322e031c1e7477013da9ecd0c5366e0097b7e308efd24c0f4546d373da6--interaction-0c784625de82db394c63b58bf773edc03d8b9872931cb959e0266e9b7be48ea2--f0366a11a6eaf1b32bf0f1be0189253e1e442d9e1f45c707a3a7c9ef11d2c117"></a>

#### `delinquent-suspend-and-restore#suspended`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `confirmConfirmationSuspension` · `POST /suspension-requests/{suspensionRequestId}/confirmation`
- **入口资格** 从 `delinquent-suspend-and-restore#suspended#discover` 提供的当前关系 `ev:confirm-suspension` 进入
- **场景前置** `delinquent-suspend-and-restore#freeze` · `delinquent-suspend-and-restore#suspended#discover`
- **资源绑定** `suspensionRequestId` 来自 `capture_14_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /suspension-confirmations/{suspensionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-10-01T13:00:00Z"` · `$["id"]` = `"delinquent-suspend-and-restore-suspended"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-f312049b-acde-5e0a-a-6196b322e031c1e7477013da9ecd0c5366e0097b7e308efd24c0f4546d373da6--interaction-0c784625de82db394c63b58bf773edc03d8b9872931cb959e0266e9b7be48ea2--5268139bc52a811112acac1660c053d2b64673d3887960157e254bdb2f7056d5"></a>

#### `read.context-api-subscription-a6caed745066` / `delinquent-suspend-and-restore#suspended`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `confirmConfirmationSuspension` · `POST /suspension-requests/{suspensionRequestId}/confirmation`
- **入口资格** 从 `delinquent-suspend-and-restore#suspended#discover` 提供的当前关系 `ev:confirm-suspension` 进入
- **场景前置** `delinquent-suspend-and-restore#freeze` · `delinquent-suspend-and-restore#suspended#discover`
- **资源绑定** `suspensionRequestId` 来自 `delinquent-suspend-and-restore_capture_14_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /suspension-confirmations/{suspensionConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-10-01T13:00:00Z"` · `$["id"]` = `"delinquent-suspend-and-restore-suspended"`

<a id="cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247"></a>

## [发起账期结算申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247.json)

<a id="cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247--interaction-a445ee8b87079680d12783269b322b35bdf3feee697cee8f8600e63c26774255"></a>

### 归集两份同账期凭证并申请出账。

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#subscribe` · `within-quota-and-overage-paid#used-base` · `within-quota-and-overage-paid#used-extra`
- **关联任务** [服务端](tasks.md#implementation-task-1176e7e26736c00fb51102c9e2722d94158b8e450949fdc989e7f8f141b6184b) · [前端对接](tasks.md#implementation-task-060651de8155b299a42117cb18c29a64a6bfe75ba9d66e4474a87f72eb39a9ce) · [HTTP 验收](tasks.md#implementation-task-604c98b70893520c2c8f34459d7410b1edc80fb6f232f56c6f9a616cd0dc023e)
- **输入责任** `cycle` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `2d49a039-8655-52c2-ad87-200281de8db1` · `2d49a039-8655-52c2-ad87-200281de8db1.id` · `2d49a039-8655-52c2-ad87-200281de8db1.started_at` · `2d49a039-8655-52c2-ad87-200281de8db1.expired_at` · `2d49a039-8655-52c2-ad87-200281de8db1.cycle`

<a id="cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247--interaction-a445ee8b87079680d12783269b322b35bdf3feee697cee8f8600e63c26774255--1753b495c2c5149b34cd0358d860b94b10097c49c75bdf3862ee662f75f493fc"></a>

#### `delinquent-suspend-and-restore` / `within-quota-and-overage-paid#billing`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestBilling` · `POST /api-subscriptions/{contractId}/billings`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-billing` 进入
- **场景前置** `within-quota-and-overage-paid#subscribe` · `within-quota-and-overage-paid#used-base` · `within-quota-and-overage-paid#used-extra`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `cycle` = `"2026-09"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-statement`
- **详情读取** `GET /billings/{billingId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["cycle"]` = `"2026-09"` · `$["expired_at"]` = `"2026-10-01T09:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-billing"` · `$["started_at"]` = `"2026-09-30T09:00:00Z"`

<a id="cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247--interaction-a445ee8b87079680d12783269b322b35bdf3feee697cee8f8600e63c26774255--4eb54f7f62a8b14b85050f0d80a2c0bd259ef65f34a71b86063e0e2445fcaea3"></a>

#### `read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#billing`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestBilling` · `POST /api-subscriptions/{contractId}/billings`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-billing` 进入
- **场景前置** `within-quota-and-overage-paid#subscribe` · `within-quota-and-overage-paid#used-base` · `within-quota-and-overage-paid#used-extra`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **请求示例** `cycle` = `"2026-09"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-statement`
- **详情读取** `GET /billings/{billingId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["cycle"]` = `"2026-09"` · `$["expired_at"]` = `"2026-10-01T09:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-billing"` · `$["started_at"]` = `"2026-09-30T09:00:00Z"`

<a id="cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247--interaction-ceff5c1e0ff0c682b505e32b8958cb8dcc312bea2680b8e40f089208711ac075"></a>

### 归集两份同账期凭证并申请出账。

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#subscribe` · `within-quota-and-overage-paid#used-base` · `within-quota-and-overage-paid#used-extra`
- **关联任务** [服务端](tasks.md#implementation-task-1176e7e26736c00fb51102c9e2722d94158b8e450949fdc989e7f8f141b6184b) · [前端对接](tasks.md#implementation-task-060651de8155b299a42117cb18c29a64a6bfe75ba9d66e4474a87f72eb39a9ce) · [HTTP 验收](tasks.md#implementation-task-604c98b70893520c2c8f34459d7410b1edc80fb6f232f56c6f9a616cd0dc023e)
- **输入责任** `cycle` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `2d49a039-8655-52c2-ad87-200281de8db1` · `2d49a039-8655-52c2-ad87-200281de8db1.id` · `2d49a039-8655-52c2-ad87-200281de8db1.started_at` · `2d49a039-8655-52c2-ad87-200281de8db1.expired_at` · `2d49a039-8655-52c2-ad87-200281de8db1.cycle`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/cycle` · 停止当前操作

<a id="cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247--interaction-ceff5c1e0ff0c682b505e32b8958cb8dcc312bea2680b8e40f089208711ac075--a25d6907c7d41859accaf8424d28433b846efc959fbfb038cf3c9a94a44c216d"></a>

#### `within-quota-and-overage-paid#billing`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestBilling` · `POST /api-subscriptions/{contractId}/billings`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-billing` 进入
- **场景前置** `within-quota-and-overage-paid#subscribe` · `within-quota-and-overage-paid#used-base` · `within-quota-and-overage-paid#used-extra`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `cycle` = `"2026-09"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-statement`
- **详情读取** `GET /billings/{billingId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["cycle"]` = `"2026-09"` · `$["expired_at"]` = `"2026-10-01T09:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-billing"` · `$["started_at"]` = `"2026-09-30T09:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/cycle`

<a id="cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247--interaction-ceff5c1e0ff0c682b505e32b8958cb8dcc312bea2680b8e40f089208711ac075--38f153f00a28a3c1bf53df31be2194367dd3de57403fdb675eb0023048fb2206"></a>

#### `read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#billing`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestBilling` · `POST /api-subscriptions/{contractId}/billings`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-billing` 进入
- **场景前置** `within-quota-and-overage-paid#subscribe` · `within-quota-and-overage-paid#used-base` · `within-quota-and-overage-paid#used-extra`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **请求示例** `cycle` = `"2026-09"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-statement`
- **详情读取** `GET /billings/{billingId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["cycle"]` = `"2026-09"` · `$["expired_at"]` = `"2026-10-01T09:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-billing"` · `$["started_at"]` = `"2026-09-30T09:00:00Z"`

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7"></a>

## [发起额度申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7.json)

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-1f644403447989233927d7b874dc45556fd384b39c91de2d528544a337831313"></a>

### 订阅恢复后，客户可以为下一个账期申请新额度。

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#restore` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-349cd42f394223261a3f6687de39aa876a6434a5ff7799691a74c5be28aa0aae) · [前端对接](tasks.md#implementation-task-ddc9f32174e0874ffe98ef7a580ec149bfd4fede750728b32658e030b5483c30) · [HTTP 验收](tasks.md#implementation-task-e3d89d035b38f766edbcb14199a62ecf605b85e9fb07f50408024f2b6e3188a9)
- **输入责任** `cycle` · `user` · `string` · 必填
- **输入责任** `units` · `user` · `int` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `be7764ca-6a00-5394-ae30-a34b0b7927f5` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.id` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.started_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.expired_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.cycle` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.units`
- **失败与恢复** rule.no-usage-while-suspended · 停止当前操作

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-1f644403447989233927d7b874dc45556fd384b39c91de2d528544a337831313--c6ae992c379fa32be4c582a12e9b508f5e099a7a3f58a41bbfb7c8a27dafb936"></a>

#### `delinquent-suspend-and-restore#resume-use`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestUsageGrant` · `POST /api-subscriptions/{contractId}/usage-grants`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-usage-grant` 进入
- **场景前置** `delinquent-suspend-and-restore#restore` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `cycle` = `"2026-10"` · `units` = `40`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-usage`
- **详情读取** `GET /usage-grants/{usageGrantId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`
- **可读取的响应事实** `$["cycle"]` = `"2026-10"` · `$["expired_at"]` = `"2026-10-04T09:00:00Z"` · `$["id"]` = `"delinquent-suspend-and-restore-resume-use"` · `$["started_at"]` = `"2026-10-03T09:00:00Z"` · `$["units"]` = `40`
- **拒绝条件** `HTTP 409` `guard.rejected`

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-1f644403447989233927d7b874dc45556fd384b39c91de2d528544a337831313--4cc13822e28e35218db62dad9892798988859e99811bf26ec30786f0f7daf9ea"></a>

#### `read.context-api-subscription-a6caed745066` / `delinquent-suspend-and-restore#resume-use`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestUsageGrant` · `POST /api-subscriptions/{contractId}/usage-grants`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-usage-grant` 进入
- **场景前置** `delinquent-suspend-and-restore#restore` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **请求示例** `cycle` = `"2026-10"` · `units` = `40`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-usage`
- **详情读取** `GET /usage-grants/{usageGrantId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`
- **可读取的响应事实** `$["cycle"]` = `"2026-10"` · `$["expired_at"]` = `"2026-10-04T09:00:00Z"` · `$["id"]` = `"delinquent-suspend-and-restore-resume-use"` · `$["started_at"]` = `"2026-10-03T09:00:00Z"` · `$["units"]` = `40`

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-4a31e4d655aae4ccb64e6d43ddae46751495e11b21ea828ad464be4e0cb24992"></a>

### 同账期再申请 170 单位。

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#subscribe` · `within-quota-and-overage-paid#used-base`
- **关联任务** [服务端](tasks.md#implementation-task-349cd42f394223261a3f6687de39aa876a6434a5ff7799691a74c5be28aa0aae) · [前端对接](tasks.md#implementation-task-ddc9f32174e0874ffe98ef7a580ec149bfd4fede750728b32658e030b5483c30) · [HTTP 验收](tasks.md#implementation-task-e3d89d035b38f766edbcb14199a62ecf605b85e9fb07f50408024f2b6e3188a9)
- **输入责任** `cycle` · `user` · `string` · 必填
- **输入责任** `units` · `user` · `int` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `be7764ca-6a00-5394-ae30-a34b0b7927f5` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.id` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.started_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.expired_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.cycle` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.units`
- **失败与恢复** rule.quota-cap · 停止当前操作

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-4a31e4d655aae4ccb64e6d43ddae46751495e11b21ea828ad464be4e0cb24992--e5a70bf73ff470f5619726159d43416b464930befd58cfb35eacd623f14e8f77"></a>

#### `within-quota-and-overage-paid#grant-extra`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestUsageGrant` · `POST /api-subscriptions/{contractId}/usage-grants`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-usage-grant` 进入
- **场景前置** `within-quota-and-overage-paid#subscribe` · `within-quota-and-overage-paid#used-base`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `cycle` = `"2026-09"` · `units` = `170`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-usage`
- **详情读取** `GET /usage-grants/{usageGrantId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`
- **可读取的响应事实** `$["cycle"]` = `"2026-09"` · `$["expired_at"]` = `"2026-09-05T09:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-grant-extra"` · `$["started_at"]` = `"2026-09-04T09:00:00Z"` · `$["units"]` = `170`
- **拒绝条件** `HTTP 409` `guard.rejected`

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-4a31e4d655aae4ccb64e6d43ddae46751495e11b21ea828ad464be4e0cb24992--f57eb90501726d9412d407228a4f33c38b56ba4b5ed47bdb193e6b0f26049d4e"></a>

#### `read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#grant-extra`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestUsageGrant` · `POST /api-subscriptions/{contractId}/usage-grants`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-usage-grant` 进入
- **场景前置** `within-quota-and-overage-paid#subscribe` · `within-quota-and-overage-paid#used-base`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **请求示例** `cycle` = `"2026-09"` · `units` = `170`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-usage`
- **详情读取** `GET /usage-grants/{usageGrantId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`
- **可读取的响应事实** `$["cycle"]` = `"2026-09"` · `$["expired_at"]` = `"2026-09-05T09:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-grant-extra"` · `$["started_at"]` = `"2026-09-04T09:00:00Z"` · `$["units"]` = `170`

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-5df742c91865e4e992dbdcae414fb291f73e1bfc640dbe85adb1d9c388c7279a"></a>

### 同账期再申请 170 单位。

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#subscribe` · `within-quota-and-overage-paid#used-base`
- **关联任务** [服务端](tasks.md#implementation-task-349cd42f394223261a3f6687de39aa876a6434a5ff7799691a74c5be28aa0aae) · [前端对接](tasks.md#implementation-task-ddc9f32174e0874ffe98ef7a580ec149bfd4fede750728b32658e030b5483c30) · [HTTP 验收](tasks.md#implementation-task-e3d89d035b38f766edbcb14199a62ecf605b85e9fb07f50408024f2b6e3188a9)
- **输入责任** `cycle` · `user` · `string` · 必填
- **输入责任** `units` · `user` · `int` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `be7764ca-6a00-5394-ae30-a34b0b7927f5` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.id` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.started_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.expired_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.cycle` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.units`

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-5df742c91865e4e992dbdcae414fb291f73e1bfc640dbe85adb1d9c388c7279a--07366051d895c9312fd313e83b53d6fdfc1015fcfc095d5d0223f13cc9e6463c"></a>

#### `delinquent-suspend-and-restore` / `within-quota-and-overage-paid#grant-extra`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestUsageGrant` · `POST /api-subscriptions/{contractId}/usage-grants`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-usage-grant` 进入
- **场景前置** `within-quota-and-overage-paid#subscribe` · `within-quota-and-overage-paid#used-base`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `cycle` = `"2026-09"` · `units` = `170`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-usage`
- **详情读取** `GET /usage-grants/{usageGrantId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`
- **可读取的响应事实** `$["cycle"]` = `"2026-09"` · `$["expired_at"]` = `"2026-09-05T09:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-grant-extra"` · `$["started_at"]` = `"2026-09-04T09:00:00Z"` · `$["units"]` = `170`

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-5df742c91865e4e992dbdcae414fb291f73e1bfc640dbe85adb1d9c388c7279a--405bbb2e7c730afc6dd144108411db8083abf2eeae05fecb53aa887282f04ca5"></a>

#### `read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#grant-extra`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestUsageGrant` · `POST /api-subscriptions/{contractId}/usage-grants`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-usage-grant` 进入
- **场景前置** `within-quota-and-overage-paid#subscribe` · `within-quota-and-overage-paid#used-base`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **请求示例** `cycle` = `"2026-09"` · `units` = `170`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-usage`
- **详情读取** `GET /usage-grants/{usageGrantId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`
- **可读取的响应事实** `$["cycle"]` = `"2026-09"` · `$["expired_at"]` = `"2026-09-05T09:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-grant-extra"` · `$["started_at"]` = `"2026-09-04T09:00:00Z"` · `$["units"]` = `170`

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-6313a296d5dfe0839fd9430764f0f95c47649213e9f5b28f18553c4d19a78001"></a>

### 申请 80 单位，仍在基础额度内。

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-349cd42f394223261a3f6687de39aa876a6434a5ff7799691a74c5be28aa0aae) · [前端对接](tasks.md#implementation-task-ddc9f32174e0874ffe98ef7a580ec149bfd4fede750728b32658e030b5483c30) · [HTTP 验收](tasks.md#implementation-task-e3d89d035b38f766edbcb14199a62ecf605b85e9fb07f50408024f2b6e3188a9)
- **输入责任** `cycle` · `user` · `string` · 必填
- **输入责任** `units` · `user` · `int` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `be7764ca-6a00-5394-ae30-a34b0b7927f5` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.id` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.started_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.expired_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.cycle` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.units`

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-6313a296d5dfe0839fd9430764f0f95c47649213e9f5b28f18553c4d19a78001--65b3020ee6c3e3d85c4ee7155c634f754181d2699039659abfb63bcddef4a0e1"></a>

#### `delinquent-suspend-and-restore` / `within-quota-and-overage-paid#grant-base`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestUsageGrant` · `POST /api-subscriptions/{contractId}/usage-grants`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-usage-grant` 进入
- **场景前置** `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `cycle` = `"2026-09"` · `units` = `80`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-usage`
- **详情读取** `GET /usage-grants/{usageGrantId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`
- **可读取的响应事实** `$["cycle"]` = `"2026-09"` · `$["expired_at"]` = `"2026-09-03T09:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-grant-base"` · `$["started_at"]` = `"2026-09-02T09:00:00Z"` · `$["units"]` = `80`

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-6313a296d5dfe0839fd9430764f0f95c47649213e9f5b28f18553c4d19a78001--2b8a4994bd746bcb6f7081fbe9c1c36961a1cae48fe603a079865b871ca0998a"></a>

#### `read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#grant-base`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestUsageGrant` · `POST /api-subscriptions/{contractId}/usage-grants`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-usage-grant` 进入
- **场景前置** `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **请求示例** `cycle` = `"2026-09"` · `units` = `80`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-usage`
- **详情读取** `GET /usage-grants/{usageGrantId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`
- **可读取的响应事实** `$["cycle"]` = `"2026-09"` · `$["expired_at"]` = `"2026-09-03T09:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-grant-base"` · `$["started_at"]` = `"2026-09-02T09:00:00Z"` · `$["units"]` = `80`

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-887961beed029858d10454594779aba40185085162f1554b5eaa843ebde295ed"></a>

### 申请 80 单位，仍在基础额度内。

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-349cd42f394223261a3f6687de39aa876a6434a5ff7799691a74c5be28aa0aae) · [前端对接](tasks.md#implementation-task-ddc9f32174e0874ffe98ef7a580ec149bfd4fede750728b32658e030b5483c30) · [HTTP 验收](tasks.md#implementation-task-e3d89d035b38f766edbcb14199a62ecf605b85e9fb07f50408024f2b6e3188a9)
- **输入责任** `cycle` · `user` · `string` · 必填
- **输入责任** `units` · `user` · `int` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `be7764ca-6a00-5394-ae30-a34b0b7927f5` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.id` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.started_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.expired_at` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.cycle` · `be7764ca-6a00-5394-ae30-a34b0b7927f5.units`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/cycle` · 停止当前操作

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-887961beed029858d10454594779aba40185085162f1554b5eaa843ebde295ed--c3022e9ba965b6a348155925c26e491890a8e355e0ba7ca138168015ef96d139"></a>

#### `within-quota-and-overage-paid#grant-base`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestUsageGrant` · `POST /api-subscriptions/{contractId}/usage-grants`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-usage-grant` 进入
- **场景前置** `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `cycle` = `"2026-09"` · `units` = `80`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-usage`
- **详情读取** `GET /usage-grants/{usageGrantId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`
- **可读取的响应事实** `$["cycle"]` = `"2026-09"` · `$["expired_at"]` = `"2026-09-03T09:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-grant-base"` · `$["started_at"]` = `"2026-09-02T09:00:00Z"` · `$["units"]` = `80`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/cycle`

<a id="cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-887961beed029858d10454594779aba40185085162f1554b5eaa843ebde295ed--966278249c248194d3e4e17da52ffb71a6a833c4e036149ec8d9228a0d74a808"></a>

#### `read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#grant-base`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestUsageGrant` · `POST /api-subscriptions/{contractId}/usage-grants`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-usage-grant` 进入
- **场景前置** `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **请求示例** `cycle` = `"2026-09"` · `units` = `80`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-usage`
- **详情读取** `GET /usage-grants/{usageGrantId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.usage-recorded`
- **可读取的响应事实** `$["cycle"]` = `"2026-09"` · `$["expired_at"]` = `"2026-09-03T09:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-grant-base"` · `$["started_at"]` = `"2026-09-02T09:00:00Z"` · `$["units"]` = `80`

<a id="cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369"></a>

## [发起账单付款申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369.json)

<a id="cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369--interaction-2780374f413a12ab83e63d3bc85f0d280ac96f1b21b8fd9a8299f9a2abd20f17"></a>

### 计费服务方请求在一天内缴清 400 分。

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#statement`
- **关联任务** [服务端](tasks.md#implementation-task-9c9a10d43f8ac1b0430d99d41e2b5bee4bc1770cae77cdb4954f56f219839de3) · [前端对接](tasks.md#implementation-task-07d7050ff3b2dba3cb6c55130794a0a46541a2a105ec207c2b509973aa95fc7d) · [HTTP 验收](tasks.md#implementation-task-d053d0524e57e7d7fb30566d192016e820c67fea0b607201556ab4bec6193751)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `c65d40c2-240c-5a81-a194-c8274d64631a` · `c65d40c2-240c-5a81-a194-c8274d64631a.id` · `c65d40c2-240c-5a81-a194-c8274d64631a.started_at` · `c65d40c2-240c-5a81-a194-c8274d64631a.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369--interaction-2780374f413a12ab83e63d3bc85f0d280ac96f1b21b8fd9a8299f9a2abd20f17--6519f637a100ede6e0bde04f02b6b52a1c1ea3259b3bf25699bedb51dd8bc77b"></a>

#### `within-quota-and-overage-paid#charge`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `requestRequestUsagePayment` · `POST /api-subscriptions/{contractId}/usage-payment`
- **入口资格** 从 `within-quota-and-overage-paid#statement` 提供的当前关系 `ev:request-usage-payment` 进入
- **场景前置** `within-quota-and-overage-paid#statement`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:compensate-suspension` · `ev:confirm-usage-payment`
- **详情读取** `GET /usage-payment-requests/{usagePaymentRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_deadline` · `rule.overdue-invoice` · `open` → `completed` · `on_emit` · `rule.paid-in-window`
- **可读取的响应事实** `$["expired_at"]` = `"2026-10-01T11:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-charge"` · `$["started_at"]` = `"2026-09-30T11:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369--interaction-2780374f413a12ab83e63d3bc85f0d280ac96f1b21b8fd9a8299f9a2abd20f17--c72dc8e350d4c082e795c8cdc7f8114149d66df8e47830578fc1d0c0a164518e"></a>

#### `read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#charge`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `requestRequestUsagePayment` · `POST /api-subscriptions/{contractId}/usage-payment`
- **入口资格** 从 `within-quota-and-overage-paid#statement` 提供的当前关系 `ev:request-usage-payment` 进入
- **场景前置** `within-quota-and-overage-paid#statement`
- **资源绑定** `contractId` 来自 `within-quota-and-overage-paid_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:compensate-suspension` · `ev:confirm-usage-payment`
- **详情读取** `GET /usage-payment-requests/{usagePaymentRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_deadline` · `rule.overdue-invoice` · `open` → `completed` · `on_emit` · `rule.paid-in-window`
- **可读取的响应事实** `$["expired_at"]` = `"2026-10-01T11:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-charge"` · `$["started_at"]` = `"2026-09-30T11:00:00Z"`

<a id="cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369--interaction-c2651daa60a34624f36fb393d74161cc22cec66d01736465f42b66035b663001"></a>

### 计费服务方请求在一天内缴清 400 分。

- **角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **业务前置** `within-quota-and-overage-paid#statement`
- **关联任务** [服务端](tasks.md#implementation-task-9c9a10d43f8ac1b0430d99d41e2b5bee4bc1770cae77cdb4954f56f219839de3) · [前端对接](tasks.md#implementation-task-07d7050ff3b2dba3cb6c55130794a0a46541a2a105ec207c2b509973aa95fc7d) · [HTTP 验收](tasks.md#implementation-task-d053d0524e57e7d7fb30566d192016e820c67fea0b607201556ab4bec6193751)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `c65d40c2-240c-5a81-a194-c8274d64631a` · `c65d40c2-240c-5a81-a194-c8274d64631a.id` · `c65d40c2-240c-5a81-a194-c8274d64631a.started_at` · `c65d40c2-240c-5a81-a194-c8274d64631a.expired_at`

<a id="cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369--interaction-c2651daa60a34624f36fb393d74161cc22cec66d01736465f42b66035b663001--0ad4533b80c8b09951982c8a737ff97e84bb67b4404eedec7668843acab4aad1"></a>

#### `delinquent-suspend-and-restore` / `within-quota-and-overage-paid#charge`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `requestRequestUsagePayment` · `POST /api-subscriptions/{contractId}/usage-payment`
- **入口资格** 从 `within-quota-and-overage-paid#statement` 提供的当前关系 `ev:request-usage-payment` 进入
- **场景前置** `within-quota-and-overage-paid#statement`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:compensate-suspension` · `ev:confirm-usage-payment`
- **详情读取** `GET /usage-payment-requests/{usagePaymentRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_deadline` · `rule.overdue-invoice` · `open` → `completed` · `on_emit` · `rule.paid-in-window`
- **可读取的响应事实** `$["expired_at"]` = `"2026-10-01T11:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-charge"` · `$["started_at"]` = `"2026-09-30T11:00:00Z"`

<a id="cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369--interaction-c2651daa60a34624f36fb393d74161cc22cec66d01736465f42b66035b663001--2460e728c63fe9e017456a4eb8eed268c97e026acb8949a11d94e2ca47d6430d"></a>

#### `read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#charge`

- **执行角色** `5fecb0f7-e2f7-54b9-af44-e58885d4a402`
- **入口操作** `requestRequestUsagePayment` · `POST /api-subscriptions/{contractId}/usage-payment`
- **入口资格** 从 `within-quota-and-overage-paid#statement` 提供的当前关系 `ev:request-usage-payment` 进入
- **场景前置** `within-quota-and-overage-paid#statement`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:compensate-suspension` · `ev:confirm-usage-payment`
- **详情读取** `GET /usage-payment-requests/{usagePaymentRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_deadline` · `rule.overdue-invoice` · `open` → `completed` · `on_emit` · `rule.paid-in-window`
- **可读取的响应事实** `$["expired_at"]` = `"2026-10-01T11:00:00Z"` · `$["id"]` = `"within-quota-and-overage-paid-charge"` · `$["started_at"]` = `"2026-09-30T11:00:00Z"`

<a id="cap-write-route-request-ccd0af2c-cfdf-540c-a-07ab8725088cfae37ff981b81958352dcadadfd3a6ccb7048f0320e4ce9a2267"></a>

## [发起补缴申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-ccd0af2c-cfdf-540c-a-07ab8725088cfae37ff981b81958352dcadadfd3a6ccb7048f0320e4ce9a2267.json)

<a id="cap-write-route-request-ccd0af2c-cfdf-540c-a-07ab8725088cfae37ff981b81958352dcadadfd3a6ccb7048f0320e4ce9a2267--interaction-fe32d806e8be4a196d033488ea892e82e1ded2cd590449be44b3e737a837a4c1"></a>

### 客户补缴原账单未付的 400 分。

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **业务前置** `delinquent-suspend-and-restore#freeze` · `within-quota-and-overage-paid#subscribe`
- **关联任务** [服务端](tasks.md#implementation-task-590ede4e23d2e4f9fbeee0dabc600ca1dc4abb9df1ca1b8c7ab0a573c0af9a2c) · [前端对接](tasks.md#implementation-task-c454f17425dfe43fca7c4d9c8f3108720bd45d377d1f04723f9eabf197217b61) · [HTTP 验收](tasks.md#implementation-task-c1b589484878a5b7b7f025a1ebe35e5f2c1c8014fbbd313f4365980915db413b)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `ccd0af2c-cfdf-540c-a2f6-21411ac613f6` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.id` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.started_at` · `ccd0af2c-cfdf-540c-a2f6-21411ac613f6.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-ccd0af2c-cfdf-540c-a-07ab8725088cfae37ff981b81958352dcadadfd3a6ccb7048f0320e4ce9a2267--interaction-fe32d806e8be4a196d033488ea892e82e1ded2cd590449be44b3e737a837a4c1--544f63abe297240793381d97d0fdb467158a75ed74562c62dc3355a67e81b924"></a>

#### `delinquent-suspend-and-restore#arrears`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestArrears` · `POST /api-subscriptions/{contractId}/arrears`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-arrears` 进入
- **场景前置** `delinquent-suspend-and-restore#freeze` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-arrears`
- **详情读取** `GET /arrears-requests/{arrearsRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-10-03T09:00:00Z"` · `$["id"]` = `"delinquent-suspend-and-restore-arrears"` · `$["started_at"]` = `"2026-10-02T09:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-ccd0af2c-cfdf-540c-a-07ab8725088cfae37ff981b81958352dcadadfd3a6ccb7048f0320e4ce9a2267--interaction-fe32d806e8be4a196d033488ea892e82e1ded2cd590449be44b3e737a837a4c1--9e0d3a022b5cdb0af77981176cec88c6a6fe46986d8301cf2ed0fb7c3f08c256"></a>

#### `read.context-api-subscription-a6caed745066` / `delinquent-suspend-and-restore#arrears`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `requestRequestArrears` · `POST /api-subscriptions/{contractId}/arrears`
- **入口资格** 从 `within-quota-and-overage-paid#subscribe` 提供的当前关系 `ev:request-arrears` 进入
- **场景前置** `delinquent-suspend-and-restore#freeze` · `within-quota-and-overage-paid#subscribe`
- **资源绑定** `contractId` 来自 `delinquent-suspend-and-restore_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-arrears`
- **详情读取** `GET /arrears-requests/{arrearsRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-10-03T09:00:00Z"` · `$["id"]` = `"delinquent-suspend-and-restore-arrears"` · `$["started_at"]` = `"2026-10-02T09:00:00Z"`

<a id="cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df"></a>

## [签署企业用量订阅，双方权责自此成立](slices/cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df.json)

<a id="cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df--interaction-6d861d4e74a669bba0ab244d701193dfee9672da456ac76131b983841e0e1e51"></a>

### 企业客户签订 API 套餐：每期含 100 单位，可按阶梯购买超额用量，硬上限为 500。

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **关联任务** [服务端](tasks.md#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933) · [前端对接](tasks.md#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de) · [HTTP 验收](tasks.md#implementation-task-9905e8e8e4e2a51e16c8d12ef390f36e95652dc1b37bca1676b2854479283f4d)
- **输入责任** `plan` · `user` · `id` · 必填
- **输入责任** `included` · `user` · `int` · 必填
- **输入责任** `limit` · `user` · `int` · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **输入责任** `tier_one_rate` · `service` · `int` · 禁填 · service-value
- **输入责任** `tier_two_rate` · `service` · `int` · 禁填 · service-value
- **成功结果** `c7596d5f-63ca-5493-ae49-26788960654d` · `c7596d5f-63ca-5493-ae49-26788960654d.id` · `c7596d5f-63ca-5493-ae49-26788960654d.signed_at` · `c7596d5f-63ca-5493-ae49-26788960654d.plan` · `c7596d5f-63ca-5493-ae49-26788960654d.included` · `c7596d5f-63ca-5493-ae49-26788960654d.limit` · `c7596d5f-63ca-5493-ae49-26788960654d.tier_one_rate` · `c7596d5f-63ca-5493-ae49-26788960654d.tier_two_rate`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** capability.error · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/included` · 停止当前操作

<a id="cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df--interaction-6d861d4e74a669bba0ab244d701193dfee9672da456ac76131b983841e0e1e51--70c15bdfbafd9291413f6dd8e188cfe13b23005ccd15ea36b1e5f06cd7d3d0d8"></a>

#### `within-quota-and-overage-paid#subscribe`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `signContractApiSubscription` · `POST /api-subscriptions`
- **请求示例** `included` = `100` · `limit` = `500` · `plan` = `"api-standard"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:child-billings` · `ev:child-usage-grants` · `ev:request-arrears` · `ev:request-billing` · `ev:request-usage-grant`
- **响应中不可用的关系** `ev:confirm-restoration` · `ev:request-usage-payment`
- **详情读取** `GET /api-subscriptions/{contractId}`
- **可读取的响应事实** `$["id"]` = `"within-quota-and-overage-paid-subscribe"` · `$["included"]` = `100` · `$["limit"]` = `500` · `$["plan"]` = `"api-standard"` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `$["tier_one_rate"]` = `2` · `$["tier_two_rate"]` = `4`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 409` `capability.rejected` · `HTTP 422` `input.forbiddenField` `/signed_at` · `HTTP 422` `input.invalid` `/included`

<a id="cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df--interaction-6d861d4e74a669bba0ab244d701193dfee9672da456ac76131b983841e0e1e51--1b455fb9af7bc3f2ad8805377325f1da2e02c820fa94bb99b12413a3f45090b6"></a>

#### `read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#subscribe`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `signContractApiSubscription` · `POST /api-subscriptions`
- **请求示例** `included` = `100` · `limit` = `500` · `plan` = `"api-standard"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:child-billings` · `ev:child-usage-grants` · `ev:request-arrears` · `ev:request-billing` · `ev:request-usage-grant`
- **响应中不可用的关系** `ev:confirm-restoration` · `ev:request-usage-payment`
- **详情读取** `GET /api-subscriptions/{contractId}`
- **可读取的响应事实** `$["id"]` = `"within-quota-and-overage-paid-subscribe"` · `$["included"]` = `100` · `$["limit"]` = `500` · `$["plan"]` = `"api-standard"` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `$["tier_one_rate"]` = `2` · `$["tier_two_rate"]` = `4`

<a id="cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df--interaction-d561ff605bcb6a33fae4ffd0976175813dc1b7e9779c0da2a70e7330e088f066"></a>

### 企业客户签订 API 套餐：每期含 100 单位，可按阶梯购买超额用量，硬上限为 500。

- **角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **关联任务** [服务端](tasks.md#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933) · [前端对接](tasks.md#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de) · [HTTP 验收](tasks.md#implementation-task-9905e8e8e4e2a51e16c8d12ef390f36e95652dc1b37bca1676b2854479283f4d)
- **输入责任** `plan` · `user` · `id` · 必填
- **输入责任** `included` · `user` · `int` · 必填
- **输入责任** `limit` · `user` · `int` · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **输入责任** `tier_one_rate` · `service` · `int` · 禁填 · service-value
- **输入责任** `tier_two_rate` · `service` · `int` · 禁填 · service-value
- **成功结果** `c7596d5f-63ca-5493-ae49-26788960654d` · `c7596d5f-63ca-5493-ae49-26788960654d.id` · `c7596d5f-63ca-5493-ae49-26788960654d.signed_at` · `c7596d5f-63ca-5493-ae49-26788960654d.plan` · `c7596d5f-63ca-5493-ae49-26788960654d.included` · `c7596d5f-63ca-5493-ae49-26788960654d.limit` · `c7596d5f-63ca-5493-ae49-26788960654d.tier_one_rate` · `c7596d5f-63ca-5493-ae49-26788960654d.tier_two_rate`

<a id="cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df--interaction-d561ff605bcb6a33fae4ffd0976175813dc1b7e9779c0da2a70e7330e088f066--f5aec4c3db50b70f56f166ac18d7273b810bec2159c163ade3f87b259e5320de"></a>

#### `delinquent-suspend-and-restore` / `within-quota-and-overage-paid#subscribe`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `signContractApiSubscription` · `POST /api-subscriptions`
- **请求示例** `included` = `100` · `limit` = `500` · `plan` = `"api-standard"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:child-billings` · `ev:child-usage-grants` · `ev:request-arrears` · `ev:request-billing` · `ev:request-usage-grant`
- **响应中不可用的关系** `ev:confirm-restoration` · `ev:request-usage-payment`
- **详情读取** `GET /api-subscriptions/{contractId}`
- **可读取的响应事实** `$["id"]` = `"within-quota-and-overage-paid-subscribe"` · `$["included"]` = `100` · `$["limit"]` = `500` · `$["plan"]` = `"api-standard"` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `$["tier_one_rate"]` = `2` · `$["tier_two_rate"]` = `4`

<a id="cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df--interaction-d561ff605bcb6a33fae4ffd0976175813dc1b7e9779c0da2a70e7330e088f066--94439b33bad6fd53aaaf0bfe58dfd4bab168650b64ed1899f015fed0e2bc99dc"></a>

#### `read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#subscribe`

- **执行角色** `05982cea-6ecd-5ab6-aef2-0f989b6b4db8`
- **入口操作** `signContractApiSubscription` · `POST /api-subscriptions`
- **请求示例** `included` = `100` · `limit` = `500` · `plan` = `"api-standard"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:child-billings` · `ev:child-usage-grants` · `ev:request-arrears` · `ev:request-billing` · `ev:request-usage-grant`
- **响应中不可用的关系** `ev:confirm-restoration` · `ev:request-usage-payment`
- **详情读取** `GET /api-subscriptions/{contractId}`
- **可读取的响应事实** `$["id"]` = `"within-quota-and-overage-paid-subscribe"` · `$["included"]` = `100` · `$["limit"]` = `500` · `$["plan"]` = `"api-standard"` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `$["tier_one_rate"]` = `2` · `$["tier_two_rate"]` = `4`

## 计划缺口

- Service discovery has no separate domain implementation.
