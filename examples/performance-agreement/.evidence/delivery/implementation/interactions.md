# 业务调用说明

[研发任务](tasks.md) · [实现计划](plan.json) · [HTTP 验收计划](../../acceptance/evidence-acceptance.json)

<a id="cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb"></a>

## [读取资源集合](slices/cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb.json)

<a id="cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb--interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13"></a>

### 读取资源集合

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-5bba80b419ddd0a963e4091332350513769a198afcb2896ae269f87a8e9ec956) · [前端对接](tasks.md#implementation-task-6e8bd0d3e55f64411da0542aa44137a2287b55039b6873bd40dd2115f304a278) · [HTTP 验收](tasks.md#implementation-task-97015b5afe39b57ceb019a1593d235709b1ddb2e9281ddc2ff42b20f85be4b5f)
- **成功结果** `1b3d9a74-e6a5-5817-bc97-ea16691e706b` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.id` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.started_at` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.expired_at` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.quarter` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.required_count`

<a id="cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb--interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13--579a84d6f80f4bdae1a06e79d24d5f9548c9ed09915929353f4fd7bb1066c639"></a>

#### `read.context-performance-contract-94682fe362f4#get-3`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `ledgerRequestQuarterlyTarget` · `GET /performance-agreements/{contractId}/quarterly-targets`
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.quarterly-target-completed`

<a id="cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb--interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535"></a>

### 读取资源集合

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-5bba80b419ddd0a963e4091332350513769a198afcb2896ae269f87a8e9ec956) · [前端对接](tasks.md#implementation-task-6e8bd0d3e55f64411da0542aa44137a2287b55039b6873bd40dd2115f304a278) · [HTTP 验收](tasks.md#implementation-task-97015b5afe39b57ceb019a1593d235709b1ddb2e9281ddc2ff42b20f85be4b5f)
- **成功结果** `1b3d9a74-e6a5-5817-bc97-ea16691e706b` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.id` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.started_at` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.expired_at` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.quarter` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.required_count`

<a id="cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb--interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535--da16bc8a9a1940cc5333ef050d8491e190a817b2c4820ce62b04ab266e6e1384"></a>

#### `read.context-performance-contract-94682fe362f4#get-4`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `ledgerRequestQuarterlyTarget` · `GET /performance-agreements/{contractId}/quarterly-targets`
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.quarterly-target-completed`

<a id="cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c"></a>

## [读取资源集合](slices/cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c.json)

<a id="cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c--interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97"></a>

### 读取资源集合

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-01959736cd95f23365b9ef67120c314ef11085dec045b08a20d655e3158c6c7b) · [前端对接](tasks.md#implementation-task-26137ffba75826169a9d2546adc2246ac86f5da51bc8d15383cfdf68d5945602) · [HTTP 验收](tasks.md#implementation-task-b6318a0c5b6f564eaaeeae377816ac957efd131852b90ce0a3b96d3130e17c14)
- **成功结果** `29d20be9-ac57-5da7-a5e7-c76a4b1879fd` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.id` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.started_at` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.expired_at` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.quarter_id` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.achievement_id`

<a id="cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c--interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97--bcc95ebd38c4bbed78cab7670070fc46050a9e39efb3bf03d6e28dd6ae2493cd"></a>

#### `read.context-performance-contract-94682fe362f4#get-2`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `ledgerRequestQuarterReview` · `GET /performance-agreements/{contractId}/quarter-reviews`
- **场景前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c--interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1"></a>

### 读取资源集合

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-01959736cd95f23365b9ef67120c314ef11085dec045b08a20d655e3158c6c7b) · [前端对接](tasks.md#implementation-task-26137ffba75826169a9d2546adc2246ac86f5da51bc8d15383cfdf68d5945602) · [HTTP 验收](tasks.md#implementation-task-b6318a0c5b6f564eaaeeae377816ac957efd131852b90ce0a3b96d3130e17c14)
- **成功结果** `29d20be9-ac57-5da7-a5e7-c76a4b1879fd` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.id` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.started_at` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.expired_at` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.quarter_id` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.achievement_id`

<a id="cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c--interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1--0a31a82dd136f8c013ddf7fd2b41ad2aa0e8e0657c2cce7a638cb2031ce28f25"></a>

#### `read.context-performance-contract-94682fe362f4#get-1`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `ledgerRequestQuarterReview` · `GET /performance-agreements/{contractId}/quarter-reviews`
- **场景前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9"></a>

## [年度销售绩效承诺书列表](slices/cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9.json)

<a id="cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9--interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626"></a>

### 年度销售绩效承诺书列表

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-976056993be80547c8f3f1ffb985eac158bf97fdece9eec32e522140ee5341ff) · [前端对接](tasks.md#implementation-task-0fb2bf9391d0f21c0a838f2fd4b0e00e450ccce1b90cb5e988e56e89bc92eca9) · [HTTP 验收](tasks.md#implementation-task-d742aa8879d7850488962c4c1b0aa669f6a0fc6ccbd5172a37615a0b6681b741)
- **成功结果** `67bea59c-949a-5a85-bdf3-ec99da750795` · `67bea59c-949a-5a85-bdf3-ec99da750795.id` · `67bea59c-949a-5a85-bdf3-ec99da750795.signed_at` · `67bea59c-949a-5a85-bdf3-ec99da750795.fiscal_year` · `67bea59c-949a-5a85-bdf3-ec99da750795.annual_deadline` · `67bea59c-949a-5a85-bdf3-ec99da750795.quarter_deadlines`

<a id="cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9--interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626--5cf2c0fc7a247c1ea0f9b170d0d3d8f9c1be92491845ac75a116c0b3e9b35660"></a>

#### `read.context-performance-contract-94682fe362f4#get-6`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `listContractPerformanceAgreement` · `GET /performance-agreements`
- **场景前置** `credit-quarter-and-year#agree`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9--interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412"></a>

### 年度销售绩效承诺书列表

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-976056993be80547c8f3f1ffb985eac158bf97fdece9eec32e522140ee5341ff) · [前端对接](tasks.md#implementation-task-0fb2bf9391d0f21c0a838f2fd4b0e00e450ccce1b90cb5e988e56e89bc92eca9) · [HTTP 验收](tasks.md#implementation-task-d742aa8879d7850488962c4c1b0aa669f6a0fc6ccbd5172a37615a0b6681b741)
- **成功结果** `67bea59c-949a-5a85-bdf3-ec99da750795` · `67bea59c-949a-5a85-bdf3-ec99da750795.id` · `67bea59c-949a-5a85-bdf3-ec99da750795.signed_at` · `67bea59c-949a-5a85-bdf3-ec99da750795.fiscal_year` · `67bea59c-949a-5a85-bdf3-ec99da750795.annual_deadline` · `67bea59c-949a-5a85-bdf3-ec99da750795.quarter_deadlines`

<a id="cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9--interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412--7fe0296b422126867b53e70c04774aca5c2f104f9414a18d90e03b7209bec4b8"></a>

#### `read.context-performance-contract-94682fe362f4#get-5`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `listContractPerformanceAgreement` · `GET /performance-agreements`
- **场景前置** `credit-quarter-and-year#agree`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6"></a>

## [读取资源详情](slices/cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6.json)

<a id="cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6--interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#quarter`
- **关联任务** [服务端](tasks.md#implementation-task-48c7933b7b236239824ceff0b9dc95f0b671a3ff750b3adf2e36471792ecd1b7) · [前端对接](tasks.md#implementation-task-74a34db521328197c3aee55e33dca24132d166966c648acd0085663f252cc496) · [HTTP 验收](tasks.md#implementation-task-0258f362eda10c29f3e74ca83e00b2fc338668a5c109878ea09a16c746b623c6)
- **成功结果** `1b3d9a74-e6a5-5817-bc97-ea16691e706b` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.id` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.started_at` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.expired_at` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.quarter` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.required_count`

<a id="cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6--interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0--e2c8189e6ab38b8722437b0ae568e3825c28f85c05594b6b35548a15e3daa5d3"></a>

#### `read.context-performance-contract-94682fe362f4#get-33`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readRequestQuarterlyTarget` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}`
- **场景前置** `credit-quarter-and-year#quarter`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.quarterly-target-completed`

<a id="cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6--interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter`
- **关联任务** [服务端](tasks.md#implementation-task-48c7933b7b236239824ceff0b9dc95f0b671a3ff750b3adf2e36471792ecd1b7) · [前端对接](tasks.md#implementation-task-74a34db521328197c3aee55e33dca24132d166966c648acd0085663f252cc496) · [HTTP 验收](tasks.md#implementation-task-0258f362eda10c29f3e74ca83e00b2fc338668a5c109878ea09a16c746b623c6)
- **成功结果** `1b3d9a74-e6a5-5817-bc97-ea16691e706b` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.id` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.started_at` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.expired_at` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.quarter` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.required_count`

<a id="cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6--interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e--5737cae6ffb94eb4e8f7211a67974b31b89e46d445baad3ba439607577f69c93"></a>

#### `read.context-performance-contract-94682fe362f4#get-34`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readRequestQuarterlyTarget` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}`
- **场景前置** `credit-quarter-and-year#quarter`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.quarterly-target-completed`

<a id="cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc"></a>

## [读取资源详情](slices/cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc.json)

<a id="cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc--interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#review`
- **关联任务** [服务端](tasks.md#implementation-task-fd68b6adf538d75bc34509dd7a805e7a87151c8af1f930142de0a220f02df167) · [前端对接](tasks.md#implementation-task-d087629328ecba3194f46f424203c7d028de593026ea21ed41b196ff8d8e2a87) · [HTTP 验收](tasks.md#implementation-task-27510c6e24e2eabb7b0cdff9e42df03cda108822ee52df4789626809c4b14a77)
- **成功结果** `29d20be9-ac57-5da7-a5e7-c76a4b1879fd` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.id` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.started_at` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.expired_at` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.quarter_id` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.achievement_id`

<a id="cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc--interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3--109c334f6c74d4ca6723e736e3849f1f1e584a86bb47503320a6dc682fe664e6"></a>

#### `read.context-performance-contract-94682fe362f4#get-32`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readRequestQuarterReview` · `GET /quarter-review-requests/{quarterReviewRequestId}`
- **场景前置** `credit-quarter-and-year#review`
- **资源绑定** `quarterReviewRequestId` 来自 `credit-quarter-and-year_capture_10_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc--interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#review`
- **关联任务** [服务端](tasks.md#implementation-task-fd68b6adf538d75bc34509dd7a805e7a87151c8af1f930142de0a220f02df167) · [前端对接](tasks.md#implementation-task-d087629328ecba3194f46f424203c7d028de593026ea21ed41b196ff8d8e2a87) · [HTTP 验收](tasks.md#implementation-task-27510c6e24e2eabb7b0cdff9e42df03cda108822ee52df4789626809c4b14a77)
- **成功结果** `29d20be9-ac57-5da7-a5e7-c76a4b1879fd` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.id` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.started_at` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.expired_at` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.quarter_id` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.achievement_id`

<a id="cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc--interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44--8ab37141776c69bed172ac8ac4d2faec6a1f207b21f5608a27973b1dd50eb296"></a>

#### `read.context-performance-contract-94682fe362f4#get-31`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readRequestQuarterReview` · `GET /quarter-review-requests/{quarterReviewRequestId}`
- **场景前置** `credit-quarter-and-year#review`
- **资源绑定** `quarterReviewRequestId` 来自 `credit-quarter-and-year_capture_10_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab"></a>

## [读取资源详情](slices/cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab.json)

<a id="cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab--interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#quarter-confirmed`
- **关联任务** [服务端](tasks.md#implementation-task-cd14a707e3412427743731e61beb584c92faf35705b20baf4f2517e4b67098d2) · [前端对接](tasks.md#implementation-task-0a71f96e0ac8ab0cd28d1bd323b468ebd4a3e772d8f06ed2f94f402100ade579) · [HTTP 验收](tasks.md#implementation-task-9512a727fbf95977c00a9016855d52e6d5822c2b3adc4db963ac6d9f44615839)
- **成功结果** `60166131-ac92-54a2-a968-47d514c7fdd8` · `60166131-ac92-54a2-a968-47d514c7fdd8.id` · `60166131-ac92-54a2-a968-47d514c7fdd8.confirmed_at` · `60166131-ac92-54a2-a968-47d514c7fdd8.request_id`

<a id="cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab--interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5--7ec9ef2a59a4ad94770736bd377301fe06b5ac0125292c94c3fecc1080dec365"></a>

#### `read.context-performance-contract-94682fe362f4#get-25`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readConfirmationQuarterlyTarget` · `GET /quarterly-target-confirmations/{quarterlyTargetConfirmationId}`
- **场景前置** `credit-quarter-and-year#quarter-confirmed`
- **资源绑定** `quarterlyTargetConfirmationId` 来自 `read_6_quarterlyTargetConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab--interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter-confirmed`
- **关联任务** [服务端](tasks.md#implementation-task-cd14a707e3412427743731e61beb584c92faf35705b20baf4f2517e4b67098d2) · [前端对接](tasks.md#implementation-task-0a71f96e0ac8ab0cd28d1bd323b468ebd4a3e772d8f06ed2f94f402100ade579) · [HTTP 验收](tasks.md#implementation-task-9512a727fbf95977c00a9016855d52e6d5822c2b3adc4db963ac6d9f44615839)
- **成功结果** `60166131-ac92-54a2-a968-47d514c7fdd8` · `60166131-ac92-54a2-a968-47d514c7fdd8.id` · `60166131-ac92-54a2-a968-47d514c7fdd8.confirmed_at` · `60166131-ac92-54a2-a968-47d514c7fdd8.request_id`

<a id="cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab--interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee--356b6991377afa2d6d58664ee3ad2c0439a1d1bc27f81d9d906662e995e7eb6a"></a>

#### `read.context-performance-contract-94682fe362f4#get-26`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readConfirmationQuarterlyTarget` · `GET /quarterly-target-confirmations/{quarterlyTargetConfirmationId}`
- **场景前置** `credit-quarter-and-year#quarter-confirmed`
- **资源绑定** `quarterlyTargetConfirmationId` 来自 `read_6_quarterlyTargetConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f"></a>

## [读取资源详情](slices/cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f.json)

<a id="cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f--interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-5132cdc017ae87bacece387708c3ef2f123e9f171a1ac3c6511a01b4a4bf545d) · [前端对接](tasks.md#implementation-task-9ae335bcde883d9b86606ddc9d4a16aab9100d85b8625c1a931976e364ab4f2e) · [HTTP 验收](tasks.md#implementation-task-32704dc8c013eb792fa4fd0384df882b3368457819a0c31f5ee525ff58d1266b)
- **成功结果** `67bea59c-949a-5a85-bdf3-ec99da750795` · `67bea59c-949a-5a85-bdf3-ec99da750795.id` · `67bea59c-949a-5a85-bdf3-ec99da750795.signed_at` · `67bea59c-949a-5a85-bdf3-ec99da750795.fiscal_year` · `67bea59c-949a-5a85-bdf3-ec99da750795.annual_deadline` · `67bea59c-949a-5a85-bdf3-ec99da750795.quarter_deadlines`

<a id="cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f--interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312--eef7ef1a4ecbc51cdc837a642260f7cba8819c4c5789902d5c65912f7471f270"></a>

#### `read.context-performance-contract-94682fe362f4#get-27`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readContractPerformanceAgreement` · `GET /performance-agreements/{contractId}`
- **场景前置** `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f--interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-5132cdc017ae87bacece387708c3ef2f123e9f171a1ac3c6511a01b4a4bf545d) · [前端对接](tasks.md#implementation-task-9ae335bcde883d9b86606ddc9d4a16aab9100d85b8625c1a931976e364ab4f2e) · [HTTP 验收](tasks.md#implementation-task-32704dc8c013eb792fa4fd0384df882b3368457819a0c31f5ee525ff58d1266b)
- **成功结果** `67bea59c-949a-5a85-bdf3-ec99da750795` · `67bea59c-949a-5a85-bdf3-ec99da750795.id` · `67bea59c-949a-5a85-bdf3-ec99da750795.signed_at` · `67bea59c-949a-5a85-bdf3-ec99da750795.fiscal_year` · `67bea59c-949a-5a85-bdf3-ec99da750795.annual_deadline` · `67bea59c-949a-5a85-bdf3-ec99da750795.quarter_deadlines`

<a id="cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f--interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020--0a371e84794d3a83321f65e33827f0bbd52e7122b3afbe41f7ba4530787ce415"></a>

#### `read.context-performance-contract-94682fe362f4#get-28`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readContractPerformanceAgreement` · `GET /performance-agreements/{contractId}`
- **场景前置** `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf"></a>

## [读取资源详情](slices/cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf.json)

<a id="cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf--interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#annual`
- **关联任务** [服务端](tasks.md#implementation-task-f67f272c2674a8ec49f4a204fe90994851a865e4779907e20c9fbcfdc2815f10) · [前端对接](tasks.md#implementation-task-ee1f6afbe37e5df0989f5db2d590764d0812067d1570ac985ee2128107c15a6e) · [HTTP 验收](tasks.md#implementation-task-ffa9e6f27107dab8378423bfad427da7a0f3dd4fbb7c2cfe22db28eecf896bae)
- **成功结果** `6d76d7fb-564c-5308-98fe-ebb78073a92a` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.id` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.started_at` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.expired_at` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.required_count`

<a id="cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf--interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9--ba3ae6fccd29b5c52ee7c1259d5e7f529931024bd38393f024c6f79b7612a9c2"></a>

#### `read.context-performance-contract-94682fe362f4#get-30`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readRequestAnnualTarget` · `GET /annual-target-requests/{annualTargetRequestId}`
- **场景前置** `credit-quarter-and-year#annual`
- **资源绑定** `annualTargetRequestId` 来自 `credit-quarter-and-year_capture_2_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.annual-target-completed`

<a id="cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf--interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#annual`
- **关联任务** [服务端](tasks.md#implementation-task-f67f272c2674a8ec49f4a204fe90994851a865e4779907e20c9fbcfdc2815f10) · [前端对接](tasks.md#implementation-task-ee1f6afbe37e5df0989f5db2d590764d0812067d1570ac985ee2128107c15a6e) · [HTTP 验收](tasks.md#implementation-task-ffa9e6f27107dab8378423bfad427da7a0f3dd4fbb7c2cfe22db28eecf896bae)
- **成功结果** `6d76d7fb-564c-5308-98fe-ebb78073a92a` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.id` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.started_at` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.expired_at` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.required_count`

<a id="cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf--interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80--eab1ba9b5785473cea95367011b6bd4f54792bffdf627122188ac17badec2b9e"></a>

#### `read.context-performance-contract-94682fe362f4#get-29`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readRequestAnnualTarget` · `GET /annual-target-requests/{annualTargetRequestId}`
- **场景前置** `credit-quarter-and-year#annual`
- **资源绑定** `annualTargetRequestId` 来自 `credit-quarter-and-year_capture_2_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.annual-target-completed`

<a id="cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30"></a>

## [读取资源详情](slices/cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30.json)

<a id="cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30--interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#achieved`
- **关联任务** [服务端](tasks.md#implementation-task-e603a0cb7be13909e32d0659bc6c533325ef9f382162ea850e9e731f8c2c2dea) · [前端对接](tasks.md#implementation-task-200fa3fa354fccf4b196de671de32db593533ccac1593dc2bfcb2801b7d9d8fc) · [HTTP 验收](tasks.md#implementation-task-6b3d116d82eb77115ac8f0c471a462e07d37429c83b99ffe4b13ca93d95fc653)
- **成功结果** `9c9ffc88-9178-535c-8a57-455e218ad34b` · `9c9ffc88-9178-535c-8a57-455e218ad34b.id` · `9c9ffc88-9178-535c-8a57-455e218ad34b.confirmed_at` · `9c9ffc88-9178-535c-8a57-455e218ad34b.outcome_id` · `9c9ffc88-9178-535c-8a57-455e218ad34b.request_ids` · `9c9ffc88-9178-535c-8a57-455e218ad34b.annual_confirmation_id` · `9c9ffc88-9178-535c-8a57-455e218ad34b.quarter_confirmation_id`

<a id="cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30--interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf--071155478bd825c6e2bda343c162852996b944f4bc43c592b9d2007815a1bbfa"></a>

#### `read.context-performance-contract-94682fe362f4#get-18`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readConfirmationAchievement` · `GET /achievements/{achievementId}`
- **场景前置** `credit-quarter-and-year#achieved`
- **资源绑定** `achievementId` 来自 `read_7_achievementId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30--interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#achieved`
- **关联任务** [服务端](tasks.md#implementation-task-e603a0cb7be13909e32d0659bc6c533325ef9f382162ea850e9e731f8c2c2dea) · [前端对接](tasks.md#implementation-task-200fa3fa354fccf4b196de671de32db593533ccac1593dc2bfcb2801b7d9d8fc) · [HTTP 验收](tasks.md#implementation-task-6b3d116d82eb77115ac8f0c471a462e07d37429c83b99ffe4b13ca93d95fc653)
- **成功结果** `9c9ffc88-9178-535c-8a57-455e218ad34b` · `9c9ffc88-9178-535c-8a57-455e218ad34b.id` · `9c9ffc88-9178-535c-8a57-455e218ad34b.confirmed_at` · `9c9ffc88-9178-535c-8a57-455e218ad34b.outcome_id` · `9c9ffc88-9178-535c-8a57-455e218ad34b.request_ids` · `9c9ffc88-9178-535c-8a57-455e218ad34b.annual_confirmation_id` · `9c9ffc88-9178-535c-8a57-455e218ad34b.quarter_confirmation_id`

<a id="cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30--interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3--531eee2f6b40a4be4c2ab03f606c3a03a1de8407b2f0f4bfee85b7efc2b2baf2"></a>

#### `read.context-performance-contract-94682fe362f4#get-17`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readConfirmationAchievement` · `GET /achievements/{achievementId}`
- **场景前置** `credit-quarter-and-year#achieved`
- **资源绑定** `achievementId` 来自 `read_7_achievementId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708"></a>

## [读取资源详情](slices/cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708.json)

<a id="cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708--interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#reviewed`
- **关联任务** [服务端](tasks.md#implementation-task-1c56ad735331e5912a13b24f26de5fe4e2e8bcaeaf5a1ea7f64d43d29a3ce441) · [前端对接](tasks.md#implementation-task-1f34dbc00fc42053396cea577404bb7ecfa05633c44a84142b337a7321b523c6) · [HTTP 验收](tasks.md#implementation-task-271a9db2adc2bb54c521ac7cf6a4a8d3570b77bb49555f6867c8e36988da4c0f)
- **成功结果** `b0d1975e-f7b6-5b37-8029-887fda4d2ea3` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.id` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.confirmed_at` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.achievement_id`

<a id="cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708--interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893--378bb877936c8da965a0261ff1c561bdc3a44ebe6c2216fb52e618cdcd5d9335"></a>

#### `read.context-performance-contract-94682fe362f4#get-23`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readConfirmationQuarterReview` · `GET /quarter-review-confirmations/{quarterReviewConfirmationId}`
- **场景前置** `credit-quarter-and-year#reviewed`
- **资源绑定** `quarterReviewConfirmationId` 来自 `read_11_quarterReviewConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708--interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#reviewed`
- **关联任务** [服务端](tasks.md#implementation-task-1c56ad735331e5912a13b24f26de5fe4e2e8bcaeaf5a1ea7f64d43d29a3ce441) · [前端对接](tasks.md#implementation-task-1f34dbc00fc42053396cea577404bb7ecfa05633c44a84142b337a7321b523c6) · [HTTP 验收](tasks.md#implementation-task-271a9db2adc2bb54c521ac7cf6a4a8d3570b77bb49555f6867c8e36988da4c0f)
- **成功结果** `b0d1975e-f7b6-5b37-8029-887fda4d2ea3` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.id` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.confirmed_at` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.achievement_id`

<a id="cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708--interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6--3e809306fae957a5a93002d127316f20a0cedf6379db9154f80f46e88e082542"></a>

#### `read.context-performance-contract-94682fe362f4#get-24`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readConfirmationQuarterReview` · `GET /quarter-review-confirmations/{quarterReviewConfirmationId}`
- **场景前置** `credit-quarter-and-year#reviewed`
- **资源绑定** `quarterReviewConfirmationId` 来自 `read_11_quarterReviewConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2"></a>

## [读取资源详情](slices/cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2.json)

<a id="cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2--interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#lock`
- **关联任务** [服务端](tasks.md#implementation-task-9bdd54c3313bd549bb041c68d7eadffb84125abacddd2094201585b25bfcb20e) · [前端对接](tasks.md#implementation-task-526ad63295a1a4478c7c833812c67ffb440294109fac6fd8829062d06c4e0f6e) · [HTTP 验收](tasks.md#implementation-task-990d3e8a188ac3fa7f75eb77c2346ca80b0c3c12a89fa5f806dd10b93fc77921)
- **成功结果** `b1d8609e-b088-5f32-b71c-17d8cdb739bf` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.id` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.confirmed_at` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.review_id`

<a id="cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2--interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562--b7590d1051d7d54d12749ec4cdc6b9ea22eefe1f95c5eebee3ccedb4bc1beeff"></a>

#### `read.context-performance-contract-94682fe362f4#get-21`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readConfirmationQuarterLock` · `GET /quarter-locks/{quarterLockId}`
- **场景前置** `credit-quarter-and-year#lock`
- **资源绑定** `quarterLockId` 来自 `read_13_quarterLockId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2--interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#lock`
- **关联任务** [服务端](tasks.md#implementation-task-9bdd54c3313bd549bb041c68d7eadffb84125abacddd2094201585b25bfcb20e) · [前端对接](tasks.md#implementation-task-526ad63295a1a4478c7c833812c67ffb440294109fac6fd8829062d06c4e0f6e) · [HTTP 验收](tasks.md#implementation-task-990d3e8a188ac3fa7f75eb77c2346ca80b0c3c12a89fa5f806dd10b93fc77921)
- **成功结果** `b1d8609e-b088-5f32-b71c-17d8cdb739bf` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.id` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.confirmed_at` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.review_id`

<a id="cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2--interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b--6ef96d00325c88ce0389c8c9ae168f02ad0adfb95ad1adabe828ee46c84b48bd"></a>

#### `read.context-performance-contract-94682fe362f4#get-22`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readConfirmationQuarterLock` · `GET /quarter-locks/{quarterLockId}`
- **场景前置** `credit-quarter-and-year#lock`
- **资源绑定** `quarterLockId` 来自 `read_13_quarterLockId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921"></a>

## [读取资源详情](slices/cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921.json)

<a id="cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921--interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#annual-confirmed`
- **关联任务** [服务端](tasks.md#implementation-task-759311d6ce8c1dc0042efca604e0647c179cd2554597385d77c74f44b590a281) · [前端对接](tasks.md#implementation-task-e47c2d9d059eccefed4a4635ff75789dc5ad87f009edb8e6452c8b054b39e046) · [HTTP 验收](tasks.md#implementation-task-a0ecbe9fe8251a3c90c094f90ec6fdf607cb81b6f0352050a43d3e337cd9879c)
- **成功结果** `fed64d3b-b48c-5e9c-8b95-7383e0981360` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.id` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.confirmed_at` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.request_id`

<a id="cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921--interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79--7f46c1e39cc0e088fb66ed4c32768a42f92e228293c98341aebd34d516be1a11"></a>

#### `read.context-performance-contract-94682fe362f4#get-20`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readConfirmationAnnualTarget` · `GET /annual-target-confirmations/{annualTargetConfirmationId}`
- **场景前置** `credit-quarter-and-year#annual-confirmed`
- **资源绑定** `annualTargetConfirmationId` 来自 `read_4_annualTargetConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921--interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#annual-confirmed`
- **关联任务** [服务端](tasks.md#implementation-task-759311d6ce8c1dc0042efca604e0647c179cd2554597385d77c74f44b590a281) · [前端对接](tasks.md#implementation-task-e47c2d9d059eccefed4a4635ff75789dc5ad87f009edb8e6452c8b054b39e046) · [HTTP 验收](tasks.md#implementation-task-a0ecbe9fe8251a3c90c094f90ec6fdf607cb81b6f0352050a43d3e337cd9879c)
- **成功结果** `fed64d3b-b48c-5e9c-8b95-7383e0981360` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.id` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.confirmed_at` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.request_id`

<a id="cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921--interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db--41e4cfd659630da0e1c7290765eb7e82b1b48ec0991c238a91940ac63f07788f"></a>

#### `read.context-performance-contract-94682fe362f4#get-19`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readConfirmationAnnualTarget` · `GET /annual-target-confirmations/{annualTargetConfirmationId}`
- **场景前置** `credit-quarter-and-year#annual-confirmed`
- **资源绑定** `annualTargetConfirmationId` 来自 `read_4_annualTargetConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6"></a>

## [读取资源详情](slices/cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6.json)

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6--interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#lock` · `credit-quarter-and-year#quarter`
- **关联任务** [服务端](tasks.md#implementation-task-78886feaff8fc31aedcdae6b6123e20bee7be8bca15eae57722978597c598c30) · [前端对接](tasks.md#implementation-task-e5bf5d6b42568a80c84e54f2bb8abfeb3271334ac7bc7c3f0ffc04af4651732e) · [HTTP 验收](tasks.md#implementation-task-4971c659b4e17bfe364d09b17fdf5802cba024e2d4004ff8059781a6fcd3e289)
- **成功结果** `b1d8609e-b088-5f32-b71c-17d8cdb739bf` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.id` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.confirmed_at` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.review_id`

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6--interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca--b6d48f7938d9930df017e056aa4aba759c98b664c413797b349ac1a03ca3e0c6"></a>

#### `read.context-performance-contract-94682fe362f4#get-13`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `read-from-request.quarterly-targetConfirmationQuarterLock` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarter-lock`
- **场景前置** `credit-quarter-and-year#lock` · `credit-quarter-and-year#quarter`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6--interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#lock` · `credit-quarter-and-year#quarter`
- **关联任务** [服务端](tasks.md#implementation-task-78886feaff8fc31aedcdae6b6123e20bee7be8bca15eae57722978597c598c30) · [前端对接](tasks.md#implementation-task-e5bf5d6b42568a80c84e54f2bb8abfeb3271334ac7bc7c3f0ffc04af4651732e) · [HTTP 验收](tasks.md#implementation-task-4971c659b4e17bfe364d09b17fdf5802cba024e2d4004ff8059781a6fcd3e289)
- **成功结果** `b1d8609e-b088-5f32-b71c-17d8cdb739bf` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.id` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.confirmed_at` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.review_id`

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6--interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357--c4d35fc920dc0a8b6acec11bbeeedd30a4500f846cf1f1aae65e1000a5543d67"></a>

#### `read.context-performance-contract-94682fe362f4#get-14`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `read-from-request.quarterly-targetConfirmationQuarterLock` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarter-lock`
- **场景前置** `credit-quarter-and-year#lock` · `credit-quarter-and-year#quarter`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7"></a>

## [读取资源详情](slices/cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7.json)

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7--interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#quarter`
- **关联任务** [服务端](tasks.md#implementation-task-d5ad6e5e38585221a90611b7e16c500962a224efe1b13988c86d702f8adf36d2) · [前端对接](tasks.md#implementation-task-b16515c5f37bf484c4448013e78e1a21b0c1e22e50319e3b34391b3c73f40071) · [HTTP 验收](tasks.md#implementation-task-868f62fe9713ae2cd37a2af35b3d41bab27a20cf5d2d05347e92ae5f75d88e2d)
- **成功结果** `60166131-ac92-54a2-a968-47d514c7fdd8` · `60166131-ac92-54a2-a968-47d514c7fdd8.id` · `60166131-ac92-54a2-a968-47d514c7fdd8.confirmed_at` · `60166131-ac92-54a2-a968-47d514c7fdd8.request_id`

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7--interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3--cb268de7d9ad934a5baf6213552c47008392d7f24bedfcac90e5857269f45f32"></a>

#### `read.context-performance-contract-94682fe362f4#get-16`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `read-from-request.quarterly-targetConfirmationQuarterlyTarget` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarterly-target`
- **场景前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#quarter`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7--interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#quarter`
- **关联任务** [服务端](tasks.md#implementation-task-d5ad6e5e38585221a90611b7e16c500962a224efe1b13988c86d702f8adf36d2) · [前端对接](tasks.md#implementation-task-b16515c5f37bf484c4448013e78e1a21b0c1e22e50319e3b34391b3c73f40071) · [HTTP 验收](tasks.md#implementation-task-868f62fe9713ae2cd37a2af35b3d41bab27a20cf5d2d05347e92ae5f75d88e2d)
- **成功结果** `60166131-ac92-54a2-a968-47d514c7fdd8` · `60166131-ac92-54a2-a968-47d514c7fdd8.id` · `60166131-ac92-54a2-a968-47d514c7fdd8.confirmed_at` · `60166131-ac92-54a2-a968-47d514c7fdd8.request_id`

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7--interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563--b66a841471527464f78e279fb294e5860cd391b3ddee538ab36fd92c68bf168c"></a>

#### `read.context-performance-contract-94682fe362f4#get-15`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `read-from-request.quarterly-targetConfirmationQuarterlyTarget` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarterly-target`
- **场景前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#quarter`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f"></a>

## [读取资源详情](slices/cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f.json)

<a id="cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f--interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#review`
- **关联任务** [服务端](tasks.md#implementation-task-d7c08617f31eeb243dc3f98c19e75cd0cbcd49fcfe70ba0d78b9910a6ef0a2bd) · [前端对接](tasks.md#implementation-task-6573dd83259ea73295aba6711f05f06c99bfad4673d0ef2412b2767cfc640f1d) · [HTTP 验收](tasks.md#implementation-task-918a22ce3563829d537731fa3df320703d6dc967a41649ca8e477488071d8aa8)
- **成功结果** `b0d1975e-f7b6-5b37-8029-887fda4d2ea3` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.id` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.confirmed_at` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.achievement_id`

<a id="cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f--interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161--75b237b230a49162ac517c900735135640e0ee509cf980735ee7755dbff00502"></a>

#### `read.context-performance-contract-94682fe362f4#get-12`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `read-from-request.quarter-reviewConfirmationQuarterReview` · `GET /quarter-review-requests/{quarterReviewRequestId}/confirmation`
- **场景前置** `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#review`
- **资源绑定** `quarterReviewRequestId` 来自 `credit-quarter-and-year_capture_10_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f--interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#review`
- **关联任务** [服务端](tasks.md#implementation-task-d7c08617f31eeb243dc3f98c19e75cd0cbcd49fcfe70ba0d78b9910a6ef0a2bd) · [前端对接](tasks.md#implementation-task-6573dd83259ea73295aba6711f05f06c99bfad4673d0ef2412b2767cfc640f1d) · [HTTP 验收](tasks.md#implementation-task-918a22ce3563829d537731fa3df320703d6dc967a41649ca8e477488071d8aa8)
- **成功结果** `b0d1975e-f7b6-5b37-8029-887fda4d2ea3` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.id` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.confirmed_at` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.achievement_id`

<a id="cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f--interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5--296b48f092878698c82b2e5ea7f3d6977e62203d37d5ec458f8f6a5923ec474d"></a>

#### `read.context-performance-contract-94682fe362f4#get-11`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `read-from-request.quarter-reviewConfirmationQuarterReview` · `GET /quarter-review-requests/{quarterReviewRequestId}/confirmation`
- **场景前置** `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#review`
- **资源绑定** `quarterReviewRequestId` 来自 `credit-quarter-and-year_capture_10_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee"></a>

## [读取资源详情](slices/cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee.json)

<a id="cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee--interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-f005c4ecce314db2f5beb6c25f391294168b067919e5e3b3d37c998388d536bf) · [前端对接](tasks.md#implementation-task-49082914fd04500e2b1aa9669b7d06e68d6469ac553efa0178249aab09b750af) · [HTTP 验收](tasks.md#implementation-task-f48640a7c7670590acbeb92e0e3e55a0f6e1bcfdf3c068f54bcc3126d5cefe82)
- **成功结果** `6d76d7fb-564c-5308-98fe-ebb78073a92a` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.id` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.started_at` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.expired_at` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.required_count`

<a id="cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee--interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839--e5856e33a29e653d7ed5cff1215c350f010e9a2cdccab69fdb2f10643ea9fa70"></a>

#### `read.context-performance-contract-94682fe362f4#get-8`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `read-from-contract.performance-agreementRequestAnnualTarget` · `GET /performance-agreements/{contractId}/annual-target`
- **场景前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.annual-target-completed`

<a id="cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee--interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-f005c4ecce314db2f5beb6c25f391294168b067919e5e3b3d37c998388d536bf) · [前端对接](tasks.md#implementation-task-49082914fd04500e2b1aa9669b7d06e68d6469ac553efa0178249aab09b750af) · [HTTP 验收](tasks.md#implementation-task-f48640a7c7670590acbeb92e0e3e55a0f6e1bcfdf3c068f54bcc3126d5cefe82)
- **成功结果** `6d76d7fb-564c-5308-98fe-ebb78073a92a` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.id` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.started_at` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.expired_at` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.required_count`

<a id="cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee--interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f--b7912e14a6fbf4d470d688678c7f5c26392adfd98c77dbbbb9ef0894c9d57d15"></a>

#### `read.context-performance-contract-94682fe362f4#get-7`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `read-from-contract.performance-agreementRequestAnnualTarget` · `GET /performance-agreements/{contractId}/annual-target`
- **场景前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.annual-target-completed`

<a id="cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6"></a>

## [读取资源详情](slices/cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6.json)

<a id="cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6--interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667"></a>

### 读取资源详情

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#annual-confirmed` · `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-631f47128ff2e2cc642713f027e0064bc3d856e351fe2c3a084aec82eecf80c9) · [前端对接](tasks.md#implementation-task-abad1011c9ef6096365224f71cc920303f2a01ac7b701bc2113dc00f12bbe27d) · [HTTP 验收](tasks.md#implementation-task-8ee09621fce4c1fc01ba15dac6b72ecc08a9ce6a09590bb8e4b94edbdb5c9107)
- **成功结果** `fed64d3b-b48c-5e9c-8b95-7383e0981360` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.id` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.confirmed_at` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.request_id`

<a id="cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6--interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667--88b46a6d165ba4d8235791014ebc43a2f39ca7be24ff25c20ed918d10001012f"></a>

#### `read.context-performance-contract-94682fe362f4#get-10`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `read-from-request.annual-targetConfirmationAnnualTarget` · `GET /performance-agreements/{contractId}/annual-target/confirmation`
- **场景前置** `credit-quarter-and-year#annual-confirmed` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6--interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e"></a>

### 读取资源详情

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#annual-confirmed` · `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-631f47128ff2e2cc642713f027e0064bc3d856e351fe2c3a084aec82eecf80c9) · [前端对接](tasks.md#implementation-task-abad1011c9ef6096365224f71cc920303f2a01ac7b701bc2113dc00f12bbe27d) · [HTTP 验收](tasks.md#implementation-task-8ee09621fce4c1fc01ba15dac6b72ecc08a9ce6a09590bb8e4b94edbdb5c9107)
- **成功结果** `fed64d3b-b48c-5e9c-8b95-7383e0981360` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.id` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.confirmed_at` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.request_id`

<a id="cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6--interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e--0ec16f89fa340eb6d95d79d5592681d093d902daaf327a7b7a9be360ed54a0b4"></a>

#### `read.context-performance-contract-94682fe362f4#get-9`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `read-from-request.annual-targetConfirmationAnnualTarget` · `GET /performance-agreements/{contractId}/annual-target/confirmation`
- **场景前置** `credit-quarter-and-year#annual-confirmed` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-write-route-confirm-60166131-ac92-54a2-a-96c8950033478b5cd5437663669bb762e81bbc3e85628046e62944ffa810ca9a"></a>

## [登记季度指标确认](slices/cap-write-route-confirm-60166131-ac92-54a2-a-96c8950033478b5cd5437663669bb762e81bbc3e85628046e62944ffa810ca9a.json)

<a id="cap-write-route-confirm-60166131-ac92-54a2-a-96c8950033478b5cd5437663669bb762e81bbc3e85628046e62944ffa810ca9a--interaction-cc1c6d750d810d47feb7c2434392d5f20f261df94382e11f3671867b5c4dbf56"></a>

### 一线销售签发《季度指标确认》，向销售经理确认领下首季签约目标，同时记下对应的申请编号。

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#quarter-confirmed#discover`
- **关联任务** [服务端](tasks.md#implementation-task-728fa375ffad330bdd0811cc58d9a804607b43cbe85aa77cbe6815907a75d522) · [前端对接](tasks.md#implementation-task-47f7d64223bd5516e8f1d01ce06006b03b4da0e9fc67cb83cfed4821a5f1dccb) · [HTTP 验收](tasks.md#implementation-task-1449574265490f8cb411504b983fbb2fcbe61597684bdab3a6537c77a4d9beef)
- **输入责任** `request_id` · `service` · `id` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `60166131-ac92-54a2-a968-47d514c7fdd8` · `60166131-ac92-54a2-a968-47d514c7fdd8.id` · `60166131-ac92-54a2-a968-47d514c7fdd8.confirmed_at` · `60166131-ac92-54a2-a968-47d514c7fdd8.request_id`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-60166131-ac92-54a2-a-96c8950033478b5cd5437663669bb762e81bbc3e85628046e62944ffa810ca9a--interaction-cc1c6d750d810d47feb7c2434392d5f20f261df94382e11f3671867b5c4dbf56--cfd1fbac987526f273d0496b9fea395844272e98be6b40394c3b7465e35046f4"></a>

#### `credit-quarter-and-year#quarter-confirmed`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationQuarterlyTarget` · `POST /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarterly-target`
- **入口资格** 从 `credit-quarter-and-year#quarter-confirmed#discover` 提供的当前关系 `ev:confirm-quarterly-target` 进入
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#quarter-confirmed#discover`
- **资源绑定** `quarterlyTargetRequestId` 来自 `capture_3_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:confirm-achievement`
- **详情读取** `GET /quarterly-target-confirmations/{quarterlyTargetConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-01-02T09:00:00Z"` · `$["id"]` = `"credit-quarter-and-year-quarter-confirmed"` · `$["request_id"]` = `"credit-quarter-and-year-quarter"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/request_id` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-60166131-ac92-54a2-a-96c8950033478b5cd5437663669bb762e81bbc3e85628046e62944ffa810ca9a--interaction-cc1c6d750d810d47feb7c2434392d5f20f261df94382e11f3671867b5c4dbf56--c1dd0947538a2d09d62e6fba92888e435feb33933495dfa4f1bad95219eed754"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#quarter-confirmed`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationQuarterlyTarget` · `POST /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarterly-target`
- **入口资格** 从 `credit-quarter-and-year#quarter-confirmed#discover` 提供的当前关系 `ev:confirm-quarterly-target` 进入
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#quarter-confirmed#discover`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:confirm-achievement`
- **详情读取** `GET /quarterly-target-confirmations/{quarterlyTargetConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-01-02T09:00:00Z"` · `$["id"]` = `"credit-quarter-and-year-quarter-confirmed"` · `$["request_id"]` = `"credit-quarter-and-year-quarter"`

<a id="cap-write-route-confirm-9c9ffc88-9178-535c-8-0336a9ea961263b089177fce5f6b1d62475c69d7db83833d1b0fdb9c9a4a82a8"></a>

## [登记大客户签约凭证](slices/cap-write-route-confirm-9c9ffc88-9178-535c-8-0336a9ea961263b089177fce5f6b1d62475c69d7db83833d1b0fdb9c9a4a82a8.json)

<a id="cap-write-route-confirm-9c9ffc88-9178-535c-8-0336a9ea961263b089177fce5f6b1d62475c69d7db83833d1b0fdb9c9a4a82a8--interaction-972c6003266bc9bba1f68b3f92b26a2471f40ec77bb3f7b7f8601f7271767610"></a>

### 一线销售跟进客户拜访中发现的商机，促成签约后向销售经理登记《大客户签约凭证》。凭证关联首季与年度两份指标申请，并归档对应的确认编号。

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#annual-confirmed`
- **关联任务** [服务端](tasks.md#implementation-task-b246ba5315646a4f18808eac760b7256533b9df1fcbb41aa861a2ef343405bb9) · [前端对接](tasks.md#implementation-task-eae658087fba3513a38f30980d1086e433efb7dee7c57cacd7dbf444990983b1) · [HTTP 验收](tasks.md#implementation-task-f1e0c04f2db67c65ff64bcee08f63749a69d1392e7fb0891a59edb12919a05f2)
- **输入责任** `outcome_id` · `user` · `id` · 必填
- **输入责任** `request_ids` · `user` · `list` · 必填
- **输入责任** `annual_confirmation_id` · `service` · `id` · 禁填 · derived
- **输入责任** `quarter_confirmation_id` · `service` · `id` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `9c9ffc88-9178-535c-8a57-455e218ad34b` · `9c9ffc88-9178-535c-8a57-455e218ad34b.id` · `9c9ffc88-9178-535c-8a57-455e218ad34b.confirmed_at` · `9c9ffc88-9178-535c-8a57-455e218ad34b.outcome_id` · `9c9ffc88-9178-535c-8a57-455e218ad34b.request_ids` · `9c9ffc88-9178-535c-8a57-455e218ad34b.annual_confirmation_id` · `9c9ffc88-9178-535c-8a57-455e218ad34b.quarter_confirmation_id`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/outcome_id` · 停止当前操作

<a id="cap-write-route-confirm-9c9ffc88-9178-535c-8-0336a9ea961263b089177fce5f6b1d62475c69d7db83833d1b0fdb9c9a4a82a8--interaction-972c6003266bc9bba1f68b3f92b26a2471f40ec77bb3f7b7f8601f7271767610--f45208de7300e0bdf120dd9a3519d14c9527977088417ecd701d784976bd5c6f"></a>

#### `credit-quarter-and-year#achieved`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationAchievement` · `POST /performance-agreements/{contractId}/confirmations/achievements`
- **入口资格** 从 `credit-quarter-and-year#quarter-confirmed` 提供的当前关系 `ev:confirm-achievement` 进入
- **场景前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#annual-confirmed`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `outcome_id` = `"key-account-opportunity-001"` · `request_ids` = `["credit-quarter-and-year-quarter","credit-quarter-and-year-annual"]`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream` · `ev:request-quarter-review`
- **详情读取** `GET /achievements/{achievementId}`
- **可读取的响应事实** `$["annual_confirmation_id"]` = `"credit-quarter-and-year-annual-confirmed"` · `$["confirmed_at"]` = `"2026-03-25T09:00:00Z"` · `$["id"]` = `"credit-quarter-and-year-achieved"` · `$["outcome_id"]` = `"key-account-opportunity-001"` · `$["quarter_confirmation_id"]` = `"credit-quarter-and-year-quarter-confirmed"` · `$["request_ids"]` = `["credit-quarter-and-year-quarter","credit-quarter-and-year-annual"]`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/annual_confirmation_id` · `HTTP 422` `input.invalid` `/outcome_id`

<a id="cap-write-route-confirm-9c9ffc88-9178-535c-8-0336a9ea961263b089177fce5f6b1d62475c69d7db83833d1b0fdb9c9a4a82a8--interaction-972c6003266bc9bba1f68b3f92b26a2471f40ec77bb3f7b7f8601f7271767610--5419655225de8d330fe118644daf42e248191bcdc3bb8bbf355edcbe9a5a366e"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#achieved`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationAchievement` · `POST /performance-agreements/{contractId}/confirmations/achievements`
- **入口资格** 从 `credit-quarter-and-year#quarter-confirmed` 提供的当前关系 `ev:confirm-achievement` 进入
- **场景前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#annual-confirmed`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **请求示例** `outcome_id` = `"key-account-opportunity-001"` · `request_ids` = `["credit-quarter-and-year-quarter","credit-quarter-and-year-annual"]`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream` · `ev:request-quarter-review`
- **详情读取** `GET /achievements/{achievementId}`
- **可读取的响应事实** `$["annual_confirmation_id"]` = `"credit-quarter-and-year-annual-confirmed"` · `$["confirmed_at"]` = `"2026-03-25T09:00:00Z"` · `$["id"]` = `"credit-quarter-and-year-achieved"` · `$["outcome_id"]` = `"key-account-opportunity-001"` · `$["quarter_confirmation_id"]` = `"credit-quarter-and-year-quarter-confirmed"` · `$["request_ids"]` = `["credit-quarter-and-year-quarter","credit-quarter-and-year-annual"]`

<a id="cap-write-route-confirm-b0d1975e-f7b6-5b37-8-b91b946a7d46d528bf619bafa57217db4784b909910ff7824e07d63cdaca6eb5"></a>

## [登记季度复核回执](slices/cap-write-route-confirm-b0d1975e-f7b6-5b37-8-b91b946a7d46d528bf619bafa57217db4784b909910ff7824e07d63cdaca6eb5.json)

<a id="cap-write-route-confirm-b0d1975e-f7b6-5b37-8-b91b946a7d46d528bf619bafa57217db4784b909910ff7824e07d63cdaca6eb5--interaction-aa747686ddc25a38a544763d38b74b8489b9031ab6614b28df0dca06aa9dc19f"></a>

### 销售经理核验签约凭证的商机编号和季度归属，向一线销售签发《季度复核回执》。回执记载本次核验的签约凭证编号。

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#reviewed#discover`
- **关联任务** [服务端](tasks.md#implementation-task-534d4612f3628e70064c77bace9f46b05ec889b0c98c367256b42762600f09cc) · [前端对接](tasks.md#implementation-task-f10f62e050ba1d882fb66859a1323482a65aa3440442fb70e20c850d8e4640ff) · [HTTP 验收](tasks.md#implementation-task-f6c1518e97706f7287802feb25ad109ecbefcb9c4eb0114b033f28afba3a83f5)
- **输入责任** `achievement_id` · `service` · `id` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `b0d1975e-f7b6-5b37-8029-887fda4d2ea3` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.id` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.confirmed_at` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.achievement_id`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-b0d1975e-f7b6-5b37-8-b91b946a7d46d528bf619bafa57217db4784b909910ff7824e07d63cdaca6eb5--interaction-aa747686ddc25a38a544763d38b74b8489b9031ab6614b28df0dca06aa9dc19f--c18397bdfd7f515476bbd621e3168b5ee60e42e35e63bebe207358fac965cbcc"></a>

#### `credit-quarter-and-year#reviewed`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `confirmConfirmationQuarterReview` · `POST /quarter-review-requests/{quarterReviewRequestId}/confirmation`
- **入口资格** 从 `credit-quarter-and-year#reviewed#discover` 提供的当前关系 `ev:confirm-quarter-review` 进入
- **场景前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#reviewed#discover`
- **资源绑定** `quarterReviewRequestId` 来自 `capture_10_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:confirm-quarter-lock`
- **详情读取** `GET /quarter-review-confirmations/{quarterReviewConfirmationId}`
- **可读取的响应事实** `$["achievement_id"]` = `"credit-quarter-and-year-achieved"` · `$["confirmed_at"]` = `"2026-03-29T09:00:00Z"` · `$["id"]` = `"credit-quarter-and-year-reviewed"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/achievement_id` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-b0d1975e-f7b6-5b37-8-b91b946a7d46d528bf619bafa57217db4784b909910ff7824e07d63cdaca6eb5--interaction-aa747686ddc25a38a544763d38b74b8489b9031ab6614b28df0dca06aa9dc19f--b3f61a649f913e419b8c36119bd96494deaeb52622dd6f96181964113263de45"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#reviewed`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `confirmConfirmationQuarterReview` · `POST /quarter-review-requests/{quarterReviewRequestId}/confirmation`
- **入口资格** 从 `credit-quarter-and-year#reviewed#discover` 提供的当前关系 `ev:confirm-quarter-review` 进入
- **场景前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#reviewed#discover`
- **资源绑定** `quarterReviewRequestId` 来自 `credit-quarter-and-year_capture_10_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:confirm-quarter-lock`
- **详情读取** `GET /quarter-review-confirmations/{quarterReviewConfirmationId}`
- **可读取的响应事实** `$["achievement_id"]` = `"credit-quarter-and-year-achieved"` · `$["confirmed_at"]` = `"2026-03-29T09:00:00Z"` · `$["id"]` = `"credit-quarter-and-year-reviewed"`

<a id="cap-write-route-confirm-b1d8609e-b088-5f32-b-782ba208a47fed2c9cc1361b50fffe98ea130e53b8194edd67c79d2d963cc41e"></a>

## [登记季度锁账回执](slices/cap-write-route-confirm-b1d8609e-b088-5f32-b-782ba208a47fed2c9cc1361b50fffe98ea130e53b8194edd67c79d2d963cc41e.json)

<a id="cap-write-route-confirm-b1d8609e-b088-5f32-b-782ba208a47fed2c9cc1361b50fffe98ea130e53b8194edd67c79d2d963cc41e--interaction-754676d7005e766693efabc004ea8c4e5ae25378d95ceba6eaed11424243ff93"></a>

### 一线销售凭首季《季度指标申请》和经理签发的《季度复核回执》确认锁账。《季度锁账回执》记载所依据的复核编号；年度指标仍可追溯这笔签约。

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#lock#discover`
- **关联任务** [服务端](tasks.md#implementation-task-50f463e7cfaf477756a16780e0d5aea26d7dd2ced472a52eec5be3cf8bafcc5b) · [前端对接](tasks.md#implementation-task-09c6a0653e8d00791c3dedea9884a78fdbf28ba44ed86dbaf228983b1e8c066d) · [HTTP 验收](tasks.md#implementation-task-f3f3095a20695582a2a528c75dc1e9c0f57b1ff1a7c0d13ee209b8971a14d19d)
- **输入责任** `review_id` · `service` · `id` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `b1d8609e-b088-5f32-b71c-17d8cdb739bf` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.id` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.confirmed_at` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.review_id`
- **失败与恢复** rule.review-before-lock · 停止当前操作
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-b1d8609e-b088-5f32-b-782ba208a47fed2c9cc1361b50fffe98ea130e53b8194edd67c79d2d963cc41e--interaction-754676d7005e766693efabc004ea8c4e5ae25378d95ceba6eaed11424243ff93--bd0ce94b23ac94d5c34ee4cf887057427e1e736079fa694977b62826e1be93bd"></a>

#### `credit-quarter-and-year#lock`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationQuarterLock` · `POST /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarter-lock`
- **入口资格** 从 `credit-quarter-and-year#lock#discover` 提供的当前关系 `ev:confirm-quarter-lock` 进入
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#lock#discover`
- **资源绑定** `quarterlyTargetRequestId` 来自 `capture_3_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream`
- **详情读取** `GET /quarter-locks/{quarterLockId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-03-30T09:00:00Z"` · `$["id"]` = `"credit-quarter-and-year-lock"` · `$["review_id"]` = `"credit-quarter-and-year-reviewed"`
- **拒绝条件** `HTTP 409` `guard.rejected` · `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/review_id` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-b1d8609e-b088-5f32-b-782ba208a47fed2c9cc1361b50fffe98ea130e53b8194edd67c79d2d963cc41e--interaction-754676d7005e766693efabc004ea8c4e5ae25378d95ceba6eaed11424243ff93--656cb8b8b61fcb4229d25150b2bd578addc5a47cfba3c7fd331659f626594a41"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#lock`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationQuarterLock` · `POST /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarter-lock`
- **入口资格** 从 `credit-quarter-and-year#lock#discover` 提供的当前关系 `ev:confirm-quarter-lock` 进入
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#lock#discover`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream`
- **详情读取** `GET /quarter-locks/{quarterLockId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-03-30T09:00:00Z"` · `$["id"]` = `"credit-quarter-and-year-lock"` · `$["review_id"]` = `"credit-quarter-and-year-reviewed"`

<a id="cap-write-route-confirm-fed64d3b-b48c-5e9c-8-453fca19527cc616b846236db40150244f0680609c76b29f15adeee1499f9a7a"></a>

## [登记年度指标确认](slices/cap-write-route-confirm-fed64d3b-b48c-5e9c-8-453fca19527cc616b846236db40150244f0680609c76b29f15adeee1499f9a7a.json)

<a id="cap-write-route-confirm-fed64d3b-b48c-5e9c-8-453fca19527cc616b846236db40150244f0680609c76b29f15adeee1499f9a7a--interaction-9cb383e7811a9dd5a4d71534218bfa8bd0206d6da4bd82904c83eb9f20bddc39"></a>

### 一线销售签发《年度指标确认》，向销售经理确认领下全年签约目标，同时记下对应的申请编号。

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#annual-confirmed#discover`
- **关联任务** [服务端](tasks.md#implementation-task-60fdeebca17373ca1438267a228900338cf3ff608999077df6ee913209fca605) · [前端对接](tasks.md#implementation-task-c047f43b1c64dcf7b9f151b477c5b3322d0c15822e2c4d57d4bb180379ddf3bf) · [HTTP 验收](tasks.md#implementation-task-b00ebc8ef4c00267aa3aae4c688be10db81685c2dc544226928300b79d248685)
- **输入责任** `request_id` · `service` · `id` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `fed64d3b-b48c-5e9c-8b95-7383e0981360` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.id` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.confirmed_at` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.request_id`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-fed64d3b-b48c-5e9c-8-453fca19527cc616b846236db40150244f0680609c76b29f15adeee1499f9a7a--interaction-9cb383e7811a9dd5a4d71534218bfa8bd0206d6da4bd82904c83eb9f20bddc39--7b3abbacb2b439a5890eabe4b6db94ec82d5c0badee21092934fbd848d9202a9"></a>

#### `credit-quarter-and-year#annual-confirmed`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationAnnualTarget` · `POST /performance-agreements/{contractId}/annual-target/confirmation`
- **入口资格** 从 `credit-quarter-and-year#annual-confirmed#discover` 提供的当前关系 `ev:confirm-annual-target` 进入
- **场景前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#annual-confirmed#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:confirm-achievement`
- **详情读取** `GET /annual-target-confirmations/{annualTargetConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-01-02T09:00:00Z"` · `$["id"]` = `"credit-quarter-and-year-annual-confirmed"` · `$["request_id"]` = `"credit-quarter-and-year-annual"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/request_id` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-fed64d3b-b48c-5e9c-8-453fca19527cc616b846236db40150244f0680609c76b29f15adeee1499f9a7a--interaction-9cb383e7811a9dd5a4d71534218bfa8bd0206d6da4bd82904c83eb9f20bddc39--d6765fa81897598113e83902863591ef53b935a3a765847caf288ba40163efca"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#annual-confirmed`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationAnnualTarget` · `POST /performance-agreements/{contractId}/annual-target/confirmation`
- **入口资格** 从 `credit-quarter-and-year#annual-confirmed#discover` 提供的当前关系 `ev:confirm-annual-target` 进入
- **场景前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#annual-confirmed#discover`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:confirm-achievement`
- **详情读取** `GET /annual-target-confirmations/{annualTargetConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-01-02T09:00:00Z"` · `$["id"]` = `"credit-quarter-and-year-annual-confirmed"` · `$["request_id"]` = `"credit-quarter-and-year-annual"`

<a id="cap-write-route-request-1b3d9a74-e6a5-5817-b-d665236606dc8acf203799b3d4d0895c9c137baebf246674d4835e2c9eb6ab8b"></a>

## [发起季度指标申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-1b3d9a74-e6a5-5817-b-d665236606dc8acf203799b3d4d0895c9c137baebf246674d4835e2c9eb6ab8b.json)

<a id="cap-write-route-request-1b3d9a74-e6a5-5817-b-d665236606dc8acf203799b3d4d0895c9c137baebf246674d4835e2c9eb6ab8b--interaction-a11a9feb2db9c6ea0f749215934ea96fb3c3cb55f2cafaff594444449d6eea78"></a>

### 销售经理向一线销售下达《季度指标申请》：首季至少完成并登记一笔大客户签约，截止时间为 3 月 31 日 23:59（UTC）。

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-a38efad5a5558b666c8d85fa5a64d03e5289c7c9020d6eabe524ffc30d22044e) · [前端对接](tasks.md#implementation-task-b301894a8886394fbbb1dc9157d1d43bc447bbf705c08fe6b6846216df3255f4) · [HTTP 验收](tasks.md#implementation-task-610f3a6f88696be82c59fedb7589835140c9c94f4c7bc31d36bf44ce6ca8f882)
- **输入责任** `quarter` · `user` · `int` · 必填
- **输入责任** `required_count` · `user` · `int` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `1b3d9a74-e6a5-5817-bc97-ea16691e706b` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.id` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.started_at` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.expired_at` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.quarter` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.required_count`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/quarter` · 停止当前操作

<a id="cap-write-route-request-1b3d9a74-e6a5-5817-b-d665236606dc8acf203799b3d4d0895c9c137baebf246674d4835e2c9eb6ab8b--interaction-a11a9feb2db9c6ea0f749215934ea96fb3c3cb55f2cafaff594444449d6eea78--9874e31a4f9eb2c8eaa853aebef21a6ac52fe7e70d97581be600c2935640be5d"></a>

#### `credit-quarter-and-year#quarter`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `requestRequestQuarterlyTarget` · `POST /performance-agreements/{contractId}/quarterly-targets`
- **入口资格** 从 `credit-quarter-and-year#agree` 提供的当前关系 `ev:request-quarterly-target` 进入
- **场景前置** `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `quarter` = `1` · `required_count` = `1`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-quarter-lock` · `ev:confirm-quarterly-target` · `ev:request-quarter-review`
- **详情读取** `GET /quarterly-target-requests/{quarterlyTargetRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.quarterly-target-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-03-31T23:59:00Z"` · `$["id"]` = `"credit-quarter-and-year-quarter"` · `$["quarter"]` = `1` · `$["required_count"]` = `1` · `$["started_at"]` = `"2026-01-01T10:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/quarter`

<a id="cap-write-route-request-1b3d9a74-e6a5-5817-b-d665236606dc8acf203799b3d4d0895c9c137baebf246674d4835e2c9eb6ab8b--interaction-a11a9feb2db9c6ea0f749215934ea96fb3c3cb55f2cafaff594444449d6eea78--6c1ce7583535a864293f5351c89c742d017248ed4847e00dcf191b3f9ccf3fb8"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#quarter`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `requestRequestQuarterlyTarget` · `POST /performance-agreements/{contractId}/quarterly-targets`
- **入口资格** 从 `credit-quarter-and-year#agree` 提供的当前关系 `ev:request-quarterly-target` 进入
- **场景前置** `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **请求示例** `quarter` = `1` · `required_count` = `1`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-quarter-lock` · `ev:confirm-quarterly-target` · `ev:request-quarter-review`
- **详情读取** `GET /quarterly-target-requests/{quarterlyTargetRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.quarterly-target-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-03-31T23:59:00Z"` · `$["id"]` = `"credit-quarter-and-year-quarter"` · `$["quarter"]` = `1` · `$["required_count"]` = `1` · `$["started_at"]` = `"2026-01-01T10:00:00Z"`

<a id="cap-write-route-request-29d20be9-ac57-5da7-a-4ea40daa390d4bc1c146335cd2839fccc5632dcc148c5ba4b6cc274a03f9ae23"></a>

## [发起季度复核申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-29d20be9-ac57-5da7-a-4ea40daa390d4bc1c146335cd2839fccc5632dcc148c5ba4b6cc274a03f9ae23.json)

<a id="cap-write-route-request-29d20be9-ac57-5da7-a-4ea40daa390d4bc1c146335cd2839fccc5632dcc148c5ba4b6cc274a03f9ae23--interaction-ef1e99b4b13aac4c5bd6d67af106e9dd048d5b4049336a6f8157dc579f8bc1d1"></a>

### 一线销售向销售经理提交《季度复核申请》，附上首季《季度指标申请》和《大客户签约凭证》，请经理核对这笔签约能否计入首季。复核截止时间为 3 月 31 日 23:59（UTC）。

- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#achieved`
- **关联任务** [服务端](tasks.md#implementation-task-6da51c8cc82f0ecc8c66b8559d3f9be6345ca2714ffd6e00e9959b3a84194e68) · [前端对接](tasks.md#implementation-task-6e212a60c72a5d2fd36504a5ffe746b6f7672e900d35f8862452e675ab23a09b) · [HTTP 验收](tasks.md#implementation-task-6c92517e9e7df34a7544db6657b630d132e058cc1e3187427b6abb980263882a)
- **输入责任** `quarter_id` · `user` · `id` · 必填
- **输入责任** `achievement_id` · `user` · `id` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `29d20be9-ac57-5da7-a5e7-c76a4b1879fd` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.id` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.started_at` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.expired_at` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.quarter_id` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.achievement_id`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/achievement_id` · 停止当前操作

<a id="cap-write-route-request-29d20be9-ac57-5da7-a-4ea40daa390d4bc1c146335cd2839fccc5632dcc148c5ba4b6cc274a03f9ae23--interaction-ef1e99b4b13aac4c5bd6d67af106e9dd048d5b4049336a6f8157dc579f8bc1d1--a1aabbad68155547bc1ca4f471712fe746f48bed6f32bdc663049ff1402c7a6b"></a>

#### `credit-quarter-and-year#review`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `requestRequestQuarterReview` · `POST /performance-agreements/{contractId}/quarter-reviews`
- **入口资格** 从 `credit-quarter-and-year#achieved` 提供的当前关系 `ev:request-quarter-review` 进入
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#achieved`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `achievement_id` = `"credit-quarter-and-year-achieved"` · `quarter_id` = `"credit-quarter-and-year-quarter"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-quarter-review`
- **详情读取** `GET /quarter-review-requests/{quarterReviewRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["achievement_id"]` = `"credit-quarter-and-year-achieved"` · `$["expired_at"]` = `"2026-03-31T23:59:00Z"` · `$["id"]` = `"credit-quarter-and-year-review"` · `$["quarter_id"]` = `"credit-quarter-and-year-quarter"` · `$["started_at"]` = `"2026-03-28T09:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/achievement_id`

<a id="cap-write-route-request-29d20be9-ac57-5da7-a-4ea40daa390d4bc1c146335cd2839fccc5632dcc148c5ba4b6cc274a03f9ae23--interaction-ef1e99b4b13aac4c5bd6d67af106e9dd048d5b4049336a6f8157dc579f8bc1d1--239f778fb92f7b57a75ad8f8b5befb690bba604795740197f0105365541a6d71"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#review`

- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `requestRequestQuarterReview` · `POST /performance-agreements/{contractId}/quarter-reviews`
- **入口资格** 从 `credit-quarter-and-year#achieved` 提供的当前关系 `ev:request-quarter-review` 进入
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#achieved`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **请求示例** `achievement_id` = `"credit-quarter-and-year-achieved"` · `quarter_id` = `"credit-quarter-and-year-quarter"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-quarter-review`
- **详情读取** `GET /quarter-review-requests/{quarterReviewRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["achievement_id"]` = `"credit-quarter-and-year-achieved"` · `$["expired_at"]` = `"2026-03-31T23:59:00Z"` · `$["id"]` = `"credit-quarter-and-year-review"` · `$["quarter_id"]` = `"credit-quarter-and-year-quarter"` · `$["started_at"]` = `"2026-03-28T09:00:00Z"`

<a id="cap-write-route-request-6d76d7fb-564c-5308-9-0c566a9b175271ecd60da1ec82c0294dff4a019d8c4614cf7a1a8ca68430dbbf"></a>

## [发起年度指标申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-6d76d7fb-564c-5308-9-0c566a9b175271ecd60da1ec82c0294dff4a019d8c4614cf7a1a8ca68430dbbf.json)

<a id="cap-write-route-request-6d76d7fb-564c-5308-9-0c566a9b175271ecd60da1ec82c0294dff4a019d8c4614cf7a1a8ca68430dbbf--interaction-9af296a08ee5c680d6154bcd4d50751e908b782555ebb7dc07b6c49ca7c37ecc"></a>

### 销售经理依据《年度销售绩效承诺书》向一线销售下达《年度指标申请》：年内至少完成并登记一笔大客户签约，截止时间为 12 月 31 日 23:59（UTC）。

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#agree`
- **关联任务** [服务端](tasks.md#implementation-task-c25a488612bbd58523a9fe5e398a81b8969592691beab451b46c7c33c8dbc5d4) · [前端对接](tasks.md#implementation-task-6f428e8870a045f3597e5dd6f61a01de789efc85bff199f734429fa9e22ec028) · [HTTP 验收](tasks.md#implementation-task-ef2ad776bfdd9c25bc00373805988ba8e7a37e68a6944fd3e07f55f909ac715d)
- **输入责任** `required_count` · `user` · `int` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `6d76d7fb-564c-5308-98fe-ebb78073a92a` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.id` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.started_at` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.expired_at` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.required_count`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/required_count` · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-6d76d7fb-564c-5308-9-0c566a9b175271ecd60da1ec82c0294dff4a019d8c4614cf7a1a8ca68430dbbf--interaction-9af296a08ee5c680d6154bcd4d50751e908b782555ebb7dc07b6c49ca7c37ecc--7a1bb3b4c723e5d180dba3b2fedb62f4c781a1dda1916a76257f6427ab7aa591"></a>

#### `credit-quarter-and-year#annual`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `requestRequestAnnualTarget` · `POST /performance-agreements/{contractId}/annual-target`
- **入口资格** 从 `credit-quarter-and-year#agree` 提供的当前关系 `ev:request-annual-target` 进入
- **场景前置** `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `required_count` = `1`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-annual-target`
- **详情读取** `GET /annual-target-requests/{annualTargetRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.annual-target-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-31T23:59:00Z"` · `$["id"]` = `"credit-quarter-and-year-annual"` · `$["required_count"]` = `1` · `$["started_at"]` = `"2026-01-01T10:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/required_count` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-6d76d7fb-564c-5308-9-0c566a9b175271ecd60da1ec82c0294dff4a019d8c4614cf7a1a8ca68430dbbf--interaction-9af296a08ee5c680d6154bcd4d50751e908b782555ebb7dc07b6c49ca7c37ecc--fb1400ea88ce9e648c4e90452a52286cb7c53a7ca70d5698aee3f73385f87f90"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#annual`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `requestRequestAnnualTarget` · `POST /performance-agreements/{contractId}/annual-target`
- **入口资格** 从 `credit-quarter-and-year#agree` 提供的当前关系 `ev:request-annual-target` 进入
- **场景前置** `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **请求示例** `required_count` = `1`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-annual-target`
- **详情读取** `GET /annual-target-requests/{annualTargetRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.annual-target-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-31T23:59:00Z"` · `$["id"]` = `"credit-quarter-and-year-annual"` · `$["required_count"]` = `1` · `$["started_at"]` = `"2026-01-01T10:00:00Z"`

<a id="cap-write-sign-67bea59c-949a-5a85-bdf3-ec99d-0e7096b5d9c496a365624a8e3b60af779de507a007b42bf97ebc0fba16adbe29"></a>

## [签署年度销售绩效承诺书，双方权责自此成立](slices/cap-write-sign-67bea59c-949a-5a85-bdf3-ec99d-0e7096b5d9c496a365624a8e3b60af779de507a007b42bf97ebc0fba16adbe29.json)

<a id="cap-write-sign-67bea59c-949a-5a85-bdf3-ec99d-0e7096b5d9c496a365624a8e3b60af779de507a007b42bf97ebc0fba16adbe29--interaction-db940a3bd4896c603c8d13f538aa9f38e39f75fa6377e8f8eb215117e89de617"></a>

### 销售经理（销售管理组）与一线销售（大客户销售组）签署《年度销售绩效承诺书》，约定 2026 年的考核时间。季度考核分别截止于 3 月、6 月、9 月和 12 月的最后一天 23:59（UTC），年度考核截止于 12 月 31 日 23:59（UTC）。

- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **关联任务** [服务端](tasks.md#implementation-task-84c9c64c57fb6a9fd14b5eafe04753f3fe73530d1c4ed6f2cb0434f67a7985f1) · [前端对接](tasks.md#implementation-task-863aef735eda5988a5c4557d5d1c6e4a5af8f45df6bf3c0a0806e8aeb00631a3) · [HTTP 验收](tasks.md#implementation-task-d46b71b1d78f3da62bed0ebfa323a4f295d97d2664ec83218eca32d88cd28f24)
- **输入责任** `fiscal_year` · `user` · `int` · 必填
- **输入责任** `annual_deadline` · `user` · `timestamp` · 必填
- **输入责任** `quarter_deadlines` · `user` · `list` · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `67bea59c-949a-5a85-bdf3-ec99da750795` · `67bea59c-949a-5a85-bdf3-ec99da750795.id` · `67bea59c-949a-5a85-bdf3-ec99da750795.signed_at` · `67bea59c-949a-5a85-bdf3-ec99da750795.fiscal_year` · `67bea59c-949a-5a85-bdf3-ec99da750795.annual_deadline` · `67bea59c-949a-5a85-bdf3-ec99da750795.quarter_deadlines`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/annual_deadline` · 停止当前操作

<a id="cap-write-sign-67bea59c-949a-5a85-bdf3-ec99d-0e7096b5d9c496a365624a8e3b60af779de507a007b42bf97ebc0fba16adbe29--interaction-db940a3bd4896c603c8d13f538aa9f38e39f75fa6377e8f8eb215117e89de617--12d88a0f1b8f829e9c9be0135c47b041f7ef8b11b35deb0c8499b1cb3c7f4803"></a>

#### `credit-quarter-and-year#agree`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `signContractPerformanceAgreement` · `POST /performance-agreements`
- **请求示例** `annual_deadline` = `"2026-12-31T23:59:00Z"` · `fiscal_year` = `2026` · `quarter_deadlines` = `["2026-03-31T23:59:00Z","2026-06-30T23:59:00Z","2026-09-30T23:59:00Z","2026-12-31T23:59:00Z"]`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:child-quarter-reviews` · `ev:child-quarterly-targets` · `ev:request-annual-target` · `ev:request-quarterly-target`
- **响应中不可用的关系** `ev:request-quarter-review`
- **详情读取** `GET /performance-agreements/{contractId}`
- **可读取的响应事实** `$["annual_deadline"]` = `"2026-12-31T23:59:00Z"` · `$["fiscal_year"]` = `2026` · `$["id"]` = `"credit-quarter-and-year-agree"` · `$["quarter_deadlines"]` = `["2026-03-31T23:59:00Z","2026-06-30T23:59:00Z","2026-09-30T23:59:00Z","2026-12-31T23:59:00Z"]` · `$["signed_at"]` = `"2026-01-01T09:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/signed_at` · `HTTP 422` `input.invalid` `/annual_deadline`

<a id="cap-write-sign-67bea59c-949a-5a85-bdf3-ec99d-0e7096b5d9c496a365624a8e3b60af779de507a007b42bf97ebc0fba16adbe29--interaction-db940a3bd4896c603c8d13f538aa9f38e39f75fa6377e8f8eb215117e89de617--832501ef41a1ba686dae0fb8b695170f8e60a0e3b066deb7346dc34f5aee545b"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#agree`

- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `signContractPerformanceAgreement` · `POST /performance-agreements`
- **请求示例** `annual_deadline` = `"2026-12-31T23:59:00Z"` · `fiscal_year` = `2026` · `quarter_deadlines` = `["2026-03-31T23:59:00Z","2026-06-30T23:59:00Z","2026-09-30T23:59:00Z","2026-12-31T23:59:00Z"]`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:child-quarter-reviews` · `ev:child-quarterly-targets` · `ev:request-annual-target` · `ev:request-quarterly-target`
- **响应中不可用的关系** `ev:request-quarter-review`
- **详情读取** `GET /performance-agreements/{contractId}`
- **可读取的响应事实** `$["annual_deadline"]` = `"2026-12-31T23:59:00Z"` · `$["fiscal_year"]` = `2026` · `$["id"]` = `"credit-quarter-and-year-agree"` · `$["quarter_deadlines"]` = `["2026-03-31T23:59:00Z","2026-06-30T23:59:00Z","2026-09-30T23:59:00Z","2026-12-31T23:59:00Z"]` · `$["signed_at"]` = `"2026-01-01T09:00:00Z"`

## 计划缺口

- Service discovery has no separate domain implementation.
