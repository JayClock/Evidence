# 客户端交互

[研发任务](tasks.md) · [客户端验收](../../acceptance/interaction-acceptance.json) · [客户端绑定模板](../../acceptance/client-binding.example.json)

<a id="cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb"></a>

## 读取资源集合

能力卡 [`cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb`](slices/cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb.json)

<a id="cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb--interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13"></a>

### ledgerRequestQuarterlyTarget

读取资源集合

- **交互** `interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-5bba80b419ddd0a963e4091332350513769a198afcb2896ae269f87a8e9ec956`](tasks.md#implementation-task-5bba80b419ddd0a963e4091332350513769a198afcb2896ae269f87a8e9ec956) · [`implementation-task-6e8bd0d3e55f64411da0542aa44137a2287b55039b6873bd40dd2115f304a278`](tasks.md#implementation-task-6e8bd0d3e55f64411da0542aa44137a2287b55039b6873bd40dd2115f304a278) · [`implementation-task-97015b5afe39b57ceb019a1593d235709b1ddb2e9281ddc2ff42b20f85be4b5f`](tasks.md#implementation-task-97015b5afe39b57ceb019a1593d235709b1ddb2e9281ddc2ff42b20f85be4b5f)
- **关联操作** `ledgerRequestQuarterlyTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/2` · `implementation` `route.ledger.1b3d9a74-e6a5-5817-bc97-ea16691e706b` `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarterly-targets/get`
- **任务缺口** `missing-source` No authored client observation for ledgerRequestQuarterlyTarget.（`cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb`、`interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-3"]`、`["interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-3"]`） · `missing-source` No authored client observation for ledgerRequestQuarterlyTarget.（`cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb`、`interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-4"]`、`["interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-4"]`）
- **任务缺口** `missing-source` No authored client observation for ledgerRequestQuarterlyTarget.（`cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb`、`interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-3"]`、`["interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-3"]`） · `missing-source` No authored client observation for ledgerRequestQuarterlyTarget.（`cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb`、`interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-4"]`、`["interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-4"]`）
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.id` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.started_at` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.expired_at` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.quarter` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.required_count` · 来源 `service`

<a id="cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb--interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13--579a84d6f80f4bdae1a06e79d24d5f9548c9ed09915929353f4fd7bb1066c639"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-3`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-3`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `ledgerRequestQuarterlyTarget` · `GET /performance-agreements/{contractId}/quarterly-targets` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarterly-targets/get`
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.quarterly-target-completed`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-3/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-3/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb--interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535"></a>

### ledgerRequestQuarterlyTarget

读取资源集合

- **交互** `interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-5bba80b419ddd0a963e4091332350513769a198afcb2896ae269f87a8e9ec956`](tasks.md#implementation-task-5bba80b419ddd0a963e4091332350513769a198afcb2896ae269f87a8e9ec956) · [`implementation-task-6e8bd0d3e55f64411da0542aa44137a2287b55039b6873bd40dd2115f304a278`](tasks.md#implementation-task-6e8bd0d3e55f64411da0542aa44137a2287b55039b6873bd40dd2115f304a278) · [`implementation-task-97015b5afe39b57ceb019a1593d235709b1ddb2e9281ddc2ff42b20f85be4b5f`](tasks.md#implementation-task-97015b5afe39b57ceb019a1593d235709b1ddb2e9281ddc2ff42b20f85be4b5f)
- **关联操作** `ledgerRequestQuarterlyTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/3` · `implementation` `route.ledger.1b3d9a74-e6a5-5817-bc97-ea16691e706b` `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarterly-targets/get`
- **任务缺口** `missing-source` No authored client observation for ledgerRequestQuarterlyTarget.（`cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb`、`interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-3"]`、`["interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-3"]`） · `missing-source` No authored client observation for ledgerRequestQuarterlyTarget.（`cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb`、`interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-4"]`、`["interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-4"]`）
- **任务缺口** `missing-source` No authored client observation for ledgerRequestQuarterlyTarget.（`cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb`、`interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-3"]`、`["interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-3"]`） · `missing-source` No authored client observation for ledgerRequestQuarterlyTarget.（`cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb`、`interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-4"]`、`["interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-4"]`）
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.id` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.started_at` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.expired_at` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.quarter` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.required_count` · 来源 `service`

<a id="cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb--interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535--da16bc8a9a1940cc5333ef050d8491e190a817b2c4820ce62b04ab266e6e1384"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-4`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-4`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `ledgerRequestQuarterlyTarget` · `GET /performance-agreements/{contractId}/quarterly-targets` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarterly-targets/get`
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.quarterly-target-completed`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-4/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-4/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c"></a>

## 读取资源集合

能力卡 [`cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c`](slices/cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c.json)

<a id="cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c--interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97"></a>

### ledgerRequestQuarterReview

读取资源集合

- **交互** `interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-01959736cd95f23365b9ef67120c314ef11085dec045b08a20d655e3158c6c7b`](tasks.md#implementation-task-01959736cd95f23365b9ef67120c314ef11085dec045b08a20d655e3158c6c7b) · [`implementation-task-26137ffba75826169a9d2546adc2246ac86f5da51bc8d15383cfdf68d5945602`](tasks.md#implementation-task-26137ffba75826169a9d2546adc2246ac86f5da51bc8d15383cfdf68d5945602) · [`implementation-task-b6318a0c5b6f564eaaeeae377816ac957efd131852b90ce0a3b96d3130e17c14`](tasks.md#implementation-task-b6318a0c5b6f564eaaeeae377816ac957efd131852b90ce0a3b96d3130e17c14)
- **关联操作** `ledgerRequestQuarterReview`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/1` · `implementation` `route.ledger.29d20be9-ac57-5da7-a5e7-c76a4b1879fd` `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarter-reviews/get`
- **任务缺口** `missing-source` No authored client observation for ledgerRequestQuarterReview.（`cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c`、`interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-2"]`、`["interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-2"]`） · `missing-source` No authored client observation for ledgerRequestQuarterReview.（`cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c`、`interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-1"]`、`["interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-1"]`）
- **任务缺口** `missing-source` No authored client observation for ledgerRequestQuarterReview.（`cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c`、`interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-2"]`、`["interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-2"]`） · `missing-source` No authored client observation for ledgerRequestQuarterReview.（`cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c`、`interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-1"]`、`["interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-1"]`）
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.id` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.started_at` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.expired_at` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.quarter_id` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.achievement_id` · 来源 `service`

<a id="cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c--interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97--bcc95ebd38c4bbed78cab7670070fc46050a9e39efb3bf03d6e28dd6ae2493cd"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-2`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-2`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `ledgerRequestQuarterReview` · `GET /performance-agreements/{contractId}/quarter-reviews` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarter-reviews/get`
- **场景前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-2/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-2/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c--interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1"></a>

### ledgerRequestQuarterReview

读取资源集合

- **交互** `interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-01959736cd95f23365b9ef67120c314ef11085dec045b08a20d655e3158c6c7b`](tasks.md#implementation-task-01959736cd95f23365b9ef67120c314ef11085dec045b08a20d655e3158c6c7b) · [`implementation-task-26137ffba75826169a9d2546adc2246ac86f5da51bc8d15383cfdf68d5945602`](tasks.md#implementation-task-26137ffba75826169a9d2546adc2246ac86f5da51bc8d15383cfdf68d5945602) · [`implementation-task-b6318a0c5b6f564eaaeeae377816ac957efd131852b90ce0a3b96d3130e17c14`](tasks.md#implementation-task-b6318a0c5b6f564eaaeeae377816ac957efd131852b90ce0a3b96d3130e17c14)
- **关联操作** `ledgerRequestQuarterReview`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/0` · `implementation` `route.ledger.29d20be9-ac57-5da7-a5e7-c76a4b1879fd` `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarter-reviews/get`
- **任务缺口** `missing-source` No authored client observation for ledgerRequestQuarterReview.（`cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c`、`interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-2"]`、`["interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-2"]`） · `missing-source` No authored client observation for ledgerRequestQuarterReview.（`cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c`、`interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-1"]`、`["interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-1"]`）
- **任务缺口** `missing-source` No authored client observation for ledgerRequestQuarterReview.（`cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c`、`interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-2"]`、`["interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-2"]`） · `missing-source` No authored client observation for ledgerRequestQuarterReview.（`cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c`、`interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-1"]`、`["interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-1"]`）
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.id` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.started_at` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.expired_at` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.quarter_id` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.achievement_id` · 来源 `service`

<a id="cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c--interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1--0a31a82dd136f8c013ddf7fd2b41ad2aa0e8e0657c2cce7a638cb2031ce28f25"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-1`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-1`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `ledgerRequestQuarterReview` · `GET /performance-agreements/{contractId}/quarter-reviews` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarter-reviews/get`
- **场景前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-1/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-1/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9"></a>

## 年度销售绩效承诺书列表

能力卡 [`cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9`](slices/cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9.json)

<a id="cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9--interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626"></a>

### listContractPerformanceAgreement

年度销售绩效承诺书列表

- **交互** `interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-976056993be80547c8f3f1ffb985eac158bf97fdece9eec32e522140ee5341ff`](tasks.md#implementation-task-976056993be80547c8f3f1ffb985eac158bf97fdece9eec32e522140ee5341ff) · [`implementation-task-0fb2bf9391d0f21c0a838f2fd4b0e00e450ccce1b90cb5e988e56e89bc92eca9`](tasks.md#implementation-task-0fb2bf9391d0f21c0a838f2fd4b0e00e450ccce1b90cb5e988e56e89bc92eca9) · [`implementation-task-d742aa8879d7850488962c4c1b0aa669f6a0fc6ccbd5172a37615a0b6681b741`](tasks.md#implementation-task-d742aa8879d7850488962c4c1b0aa669f6a0fc6ccbd5172a37615a0b6681b741)
- **关联操作** `listContractPerformanceAgreement`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/5` · `implementation` `route.list.67bea59c-949a-5a85-bdf3-ec99da750795` `#/paths/~1performance-agreements/get`
- **任务缺口** `missing-source` No authored client observation for listContractPerformanceAgreement.（`cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9`、`interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-6"]`、`["interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-6"]`） · `missing-source` No authored client observation for listContractPerformanceAgreement.（`cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9`、`interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-5"]`、`["interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-5"]`）
- **任务缺口** `missing-source` No authored client observation for listContractPerformanceAgreement.（`cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9`、`interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-6"]`、`["interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-6"]`） · `missing-source` No authored client observation for listContractPerformanceAgreement.（`cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9`、`interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-5"]`、`["interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-5"]`）
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.id` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.signed_at` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.fiscal_year` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.annual_deadline` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.quarter_deadlines` · 来源 `service`

<a id="cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9--interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626--5cf2c0fc7a247c1ea0f9b170d0d3d8f9c1be92491845ac75a116c0b3e9b35660"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-6`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-6`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `listContractPerformanceAgreement` · `GET /performance-agreements` · `#/paths/~1performance-agreements/get`
- **场景前置** `credit-quarter-and-year#agree`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-6/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-6/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9--interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412"></a>

### listContractPerformanceAgreement

年度销售绩效承诺书列表

- **交互** `interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-976056993be80547c8f3f1ffb985eac158bf97fdece9eec32e522140ee5341ff`](tasks.md#implementation-task-976056993be80547c8f3f1ffb985eac158bf97fdece9eec32e522140ee5341ff) · [`implementation-task-0fb2bf9391d0f21c0a838f2fd4b0e00e450ccce1b90cb5e988e56e89bc92eca9`](tasks.md#implementation-task-0fb2bf9391d0f21c0a838f2fd4b0e00e450ccce1b90cb5e988e56e89bc92eca9) · [`implementation-task-d742aa8879d7850488962c4c1b0aa669f6a0fc6ccbd5172a37615a0b6681b741`](tasks.md#implementation-task-d742aa8879d7850488962c4c1b0aa669f6a0fc6ccbd5172a37615a0b6681b741)
- **关联操作** `listContractPerformanceAgreement`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/4` · `implementation` `route.list.67bea59c-949a-5a85-bdf3-ec99da750795` `#/paths/~1performance-agreements/get`
- **任务缺口** `missing-source` No authored client observation for listContractPerformanceAgreement.（`cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9`、`interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-6"]`、`["interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-6"]`） · `missing-source` No authored client observation for listContractPerformanceAgreement.（`cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9`、`interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-5"]`、`["interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-5"]`）
- **任务缺口** `missing-source` No authored client observation for listContractPerformanceAgreement.（`cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9`、`interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-6"]`、`["interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-6"]`） · `missing-source` No authored client observation for listContractPerformanceAgreement.（`cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9`、`interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-5"]`、`["interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-5"]`）
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.id` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.signed_at` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.fiscal_year` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.annual_deadline` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.quarter_deadlines` · 来源 `service`

<a id="cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9--interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412--7fe0296b422126867b53e70c04774aca5c2f104f9414a18d90e03b7209bec4b8"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-5`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-5`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `listContractPerformanceAgreement` · `GET /performance-agreements` · `#/paths/~1performance-agreements/get`
- **场景前置** `credit-quarter-and-year#agree`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-5/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-5/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6`](slices/cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6.json)

<a id="cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6--interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0"></a>

### readRequestQuarterlyTarget

读取资源详情

- **交互** `interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#quarter`
- **关联任务** [`implementation-task-48c7933b7b236239824ceff0b9dc95f0b671a3ff750b3adf2e36471792ecd1b7`](tasks.md#implementation-task-48c7933b7b236239824ceff0b9dc95f0b671a3ff750b3adf2e36471792ecd1b7) · [`implementation-task-74a34db521328197c3aee55e33dca24132d166966c648acd0085663f252cc496`](tasks.md#implementation-task-74a34db521328197c3aee55e33dca24132d166966c648acd0085663f252cc496) · [`implementation-task-0258f362eda10c29f3e74ca83e00b2fc338668a5c109878ea09a16c746b623c6`](tasks.md#implementation-task-0258f362eda10c29f3e74ca83e00b2fc338668a5c109878ea09a16c746b623c6)
- **关联操作** `readRequestQuarterlyTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/32` · `implementation` `route.read.1b3d9a74-e6a5-5817-bc97-ea16691e706b` `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestQuarterlyTarget.（`cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6`、`interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-33"]`、`["interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-33"]`） · `missing-source` No authored client observation for readRequestQuarterlyTarget.（`cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6`、`interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-34"]`、`["interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-34"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestQuarterlyTarget.（`cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6`、`interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-33"]`、`["interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-33"]`） · `missing-source` No authored client observation for readRequestQuarterlyTarget.（`cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6`、`interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-34"]`、`["interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-34"]`）
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.id` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.started_at` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.expired_at` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.quarter` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.required_count` · 来源 `service`

<a id="cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6--interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0--e2c8189e6ab38b8722437b0ae568e3825c28f85c05594b6b35548a15e3daa5d3"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-33`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-33`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readRequestQuarterlyTarget` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}` · `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D/get`
- **场景前置** `credit-quarter-and-year#quarter`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.quarterly-target-completed`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-33/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-33/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-33/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6--interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e"></a>

### readRequestQuarterlyTarget

读取资源详情

- **交互** `interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter`
- **关联任务** [`implementation-task-48c7933b7b236239824ceff0b9dc95f0b671a3ff750b3adf2e36471792ecd1b7`](tasks.md#implementation-task-48c7933b7b236239824ceff0b9dc95f0b671a3ff750b3adf2e36471792ecd1b7) · [`implementation-task-74a34db521328197c3aee55e33dca24132d166966c648acd0085663f252cc496`](tasks.md#implementation-task-74a34db521328197c3aee55e33dca24132d166966c648acd0085663f252cc496) · [`implementation-task-0258f362eda10c29f3e74ca83e00b2fc338668a5c109878ea09a16c746b623c6`](tasks.md#implementation-task-0258f362eda10c29f3e74ca83e00b2fc338668a5c109878ea09a16c746b623c6)
- **关联操作** `readRequestQuarterlyTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/33` · `implementation` `route.read.1b3d9a74-e6a5-5817-bc97-ea16691e706b` `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestQuarterlyTarget.（`cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6`、`interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-33"]`、`["interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-33"]`） · `missing-source` No authored client observation for readRequestQuarterlyTarget.（`cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6`、`interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-34"]`、`["interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-34"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestQuarterlyTarget.（`cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6`、`interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-33"]`、`["interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-33"]`） · `missing-source` No authored client observation for readRequestQuarterlyTarget.（`cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6`、`interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-34"]`、`["interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-34"]`）
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.id` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.started_at` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.expired_at` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.quarter` · 来源 `service`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.required_count` · 来源 `service`

<a id="cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6--interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e--5737cae6ffb94eb4e8f7211a67974b31b89e46d445baad3ba439607577f69c93"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-34`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-34`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readRequestQuarterlyTarget` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}` · `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D/get`
- **场景前置** `credit-quarter-and-year#quarter`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.quarterly-target-completed`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-34/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-34/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-34/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc`](slices/cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc.json)

<a id="cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc--interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3"></a>

### readRequestQuarterReview

读取资源详情

- **交互** `interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#review`
- **关联任务** [`implementation-task-fd68b6adf538d75bc34509dd7a805e7a87151c8af1f930142de0a220f02df167`](tasks.md#implementation-task-fd68b6adf538d75bc34509dd7a805e7a87151c8af1f930142de0a220f02df167) · [`implementation-task-d087629328ecba3194f46f424203c7d028de593026ea21ed41b196ff8d8e2a87`](tasks.md#implementation-task-d087629328ecba3194f46f424203c7d028de593026ea21ed41b196ff8d8e2a87) · [`implementation-task-27510c6e24e2eabb7b0cdff9e42df03cda108822ee52df4789626809c4b14a77`](tasks.md#implementation-task-27510c6e24e2eabb7b0cdff9e42df03cda108822ee52df4789626809c4b14a77)
- **关联操作** `readRequestQuarterReview`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/31` · `implementation` `route.read.29d20be9-ac57-5da7-a5e7-c76a4b1879fd` `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestQuarterReview.（`cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc`、`interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-32"]`、`["interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-32"]`） · `missing-source` No authored client observation for readRequestQuarterReview.（`cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc`、`interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-31"]`、`["interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-31"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestQuarterReview.（`cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc`、`interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-32"]`、`["interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-32"]`） · `missing-source` No authored client observation for readRequestQuarterReview.（`cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc`、`interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-31"]`、`["interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-31"]`）
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.id` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.started_at` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.expired_at` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.quarter_id` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.achievement_id` · 来源 `service`

<a id="cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc--interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3--109c334f6c74d4ca6723e736e3849f1f1e584a86bb47503320a6dc682fe664e6"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-32`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-32`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readRequestQuarterReview` · `GET /quarter-review-requests/{quarterReviewRequestId}` · `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D/get`
- **场景前置** `credit-quarter-and-year#review`
- **资源绑定** `quarterReviewRequestId` 来自 `credit-quarter-and-year_capture_10_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-32/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-32/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-32/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc--interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44"></a>

### readRequestQuarterReview

读取资源详情

- **交互** `interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#review`
- **关联任务** [`implementation-task-fd68b6adf538d75bc34509dd7a805e7a87151c8af1f930142de0a220f02df167`](tasks.md#implementation-task-fd68b6adf538d75bc34509dd7a805e7a87151c8af1f930142de0a220f02df167) · [`implementation-task-d087629328ecba3194f46f424203c7d028de593026ea21ed41b196ff8d8e2a87`](tasks.md#implementation-task-d087629328ecba3194f46f424203c7d028de593026ea21ed41b196ff8d8e2a87) · [`implementation-task-27510c6e24e2eabb7b0cdff9e42df03cda108822ee52df4789626809c4b14a77`](tasks.md#implementation-task-27510c6e24e2eabb7b0cdff9e42df03cda108822ee52df4789626809c4b14a77)
- **关联操作** `readRequestQuarterReview`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/30` · `implementation` `route.read.29d20be9-ac57-5da7-a5e7-c76a4b1879fd` `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestQuarterReview.（`cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc`、`interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-32"]`、`["interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-32"]`） · `missing-source` No authored client observation for readRequestQuarterReview.（`cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc`、`interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-31"]`、`["interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-31"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestQuarterReview.（`cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc`、`interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-32"]`、`["interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-32"]`） · `missing-source` No authored client observation for readRequestQuarterReview.（`cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc`、`interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-31"]`、`["interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-31"]`）
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.id` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.started_at` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.expired_at` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.quarter_id` · 来源 `service`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.achievement_id` · 来源 `service`

<a id="cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc--interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44--8ab37141776c69bed172ac8ac4d2faec6a1f207b21f5608a27973b1dd50eb296"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-31`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-31`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readRequestQuarterReview` · `GET /quarter-review-requests/{quarterReviewRequestId}` · `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D/get`
- **场景前置** `credit-quarter-and-year#review`
- **资源绑定** `quarterReviewRequestId` 来自 `credit-quarter-and-year_capture_10_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-31/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-31/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-31/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab`](slices/cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab.json)

<a id="cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab--interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5"></a>

### readConfirmationQuarterlyTarget

读取资源详情

- **交互** `interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#quarter-confirmed`
- **关联任务** [`implementation-task-cd14a707e3412427743731e61beb584c92faf35705b20baf4f2517e4b67098d2`](tasks.md#implementation-task-cd14a707e3412427743731e61beb584c92faf35705b20baf4f2517e4b67098d2) · [`implementation-task-0a71f96e0ac8ab0cd28d1bd323b468ebd4a3e772d8f06ed2f94f402100ade579`](tasks.md#implementation-task-0a71f96e0ac8ab0cd28d1bd323b468ebd4a3e772d8f06ed2f94f402100ade579) · [`implementation-task-9512a727fbf95977c00a9016855d52e6d5822c2b3adc4db963ac6d9f44615839`](tasks.md#implementation-task-9512a727fbf95977c00a9016855d52e6d5822c2b3adc4db963ac6d9f44615839)
- **关联操作** `readConfirmationQuarterlyTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/24` · `implementation` `route.read.60166131-ac92-54a2-a968-47d514c7fdd8` `#/paths/~1quarterly-target-confirmations~1%7BquarterlyTargetConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationQuarterlyTarget.（`cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab`、`interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-25"]`、`["interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-25"]`） · `missing-source` No authored client observation for readConfirmationQuarterlyTarget.（`cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab`、`interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-26"]`、`["interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-26"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationQuarterlyTarget.（`cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab`、`interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-25"]`、`["interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-25"]`） · `missing-source` No authored client observation for readConfirmationQuarterlyTarget.（`cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab`、`interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-26"]`、`["interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-26"]`）
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8` · 来源 `service`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.id` · 来源 `service`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.confirmed_at` · 来源 `service`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.request_id` · 来源 `service`

<a id="cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab--interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5--7ec9ef2a59a4ad94770736bd377301fe06b5ac0125292c94c3fecc1080dec365"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-25`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-25`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readConfirmationQuarterlyTarget` · `GET /quarterly-target-confirmations/{quarterlyTargetConfirmationId}` · `#/paths/~1quarterly-target-confirmations~1%7BquarterlyTargetConfirmationId%7D/get`
- **场景前置** `credit-quarter-and-year#quarter-confirmed`
- **资源绑定** `quarterlyTargetConfirmationId` 来自 `read_6_quarterlyTargetConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-25/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-25/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-25/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab--interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee"></a>

### readConfirmationQuarterlyTarget

读取资源详情

- **交互** `interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter-confirmed`
- **关联任务** [`implementation-task-cd14a707e3412427743731e61beb584c92faf35705b20baf4f2517e4b67098d2`](tasks.md#implementation-task-cd14a707e3412427743731e61beb584c92faf35705b20baf4f2517e4b67098d2) · [`implementation-task-0a71f96e0ac8ab0cd28d1bd323b468ebd4a3e772d8f06ed2f94f402100ade579`](tasks.md#implementation-task-0a71f96e0ac8ab0cd28d1bd323b468ebd4a3e772d8f06ed2f94f402100ade579) · [`implementation-task-9512a727fbf95977c00a9016855d52e6d5822c2b3adc4db963ac6d9f44615839`](tasks.md#implementation-task-9512a727fbf95977c00a9016855d52e6d5822c2b3adc4db963ac6d9f44615839)
- **关联操作** `readConfirmationQuarterlyTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/25` · `implementation` `route.read.60166131-ac92-54a2-a968-47d514c7fdd8` `#/paths/~1quarterly-target-confirmations~1%7BquarterlyTargetConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationQuarterlyTarget.（`cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab`、`interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-25"]`、`["interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-25"]`） · `missing-source` No authored client observation for readConfirmationQuarterlyTarget.（`cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab`、`interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-26"]`、`["interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-26"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationQuarterlyTarget.（`cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab`、`interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-25"]`、`["interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-25"]`） · `missing-source` No authored client observation for readConfirmationQuarterlyTarget.（`cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab`、`interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-26"]`、`["interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-26"]`）
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8` · 来源 `service`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.id` · 来源 `service`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.confirmed_at` · 来源 `service`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.request_id` · 来源 `service`

<a id="cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab--interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee--356b6991377afa2d6d58664ee3ad2c0439a1d1bc27f81d9d906662e995e7eb6a"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-26`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-26`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readConfirmationQuarterlyTarget` · `GET /quarterly-target-confirmations/{quarterlyTargetConfirmationId}` · `#/paths/~1quarterly-target-confirmations~1%7BquarterlyTargetConfirmationId%7D/get`
- **场景前置** `credit-quarter-and-year#quarter-confirmed`
- **资源绑定** `quarterlyTargetConfirmationId` 来自 `read_6_quarterlyTargetConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-26/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-26/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-26/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f`](slices/cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f.json)

<a id="cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f--interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312"></a>

### readContractPerformanceAgreement

读取资源详情

- **交互** `interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-5132cdc017ae87bacece387708c3ef2f123e9f171a1ac3c6511a01b4a4bf545d`](tasks.md#implementation-task-5132cdc017ae87bacece387708c3ef2f123e9f171a1ac3c6511a01b4a4bf545d) · [`implementation-task-9ae335bcde883d9b86606ddc9d4a16aab9100d85b8625c1a931976e364ab4f2e`](tasks.md#implementation-task-9ae335bcde883d9b86606ddc9d4a16aab9100d85b8625c1a931976e364ab4f2e) · [`implementation-task-32704dc8c013eb792fa4fd0384df882b3368457819a0c31f5ee525ff58d1266b`](tasks.md#implementation-task-32704dc8c013eb792fa4fd0384df882b3368457819a0c31f5ee525ff58d1266b)
- **关联操作** `readContractPerformanceAgreement`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/26` · `implementation` `route.read.67bea59c-949a-5a85-bdf3-ec99da750795` `#/paths/~1performance-agreements~1%7BcontractId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readContractPerformanceAgreement.（`cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f`、`interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-27"]`、`["interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-27"]`） · `missing-source` No authored client observation for readContractPerformanceAgreement.（`cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f`、`interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-28"]`、`["interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-28"]`）
- **任务缺口** `missing-source` No authored client observation for readContractPerformanceAgreement.（`cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f`、`interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-27"]`、`["interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-27"]`） · `missing-source` No authored client observation for readContractPerformanceAgreement.（`cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f`、`interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-28"]`、`["interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-28"]`）
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.id` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.signed_at` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.fiscal_year` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.annual_deadline` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.quarter_deadlines` · 来源 `service`

<a id="cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f--interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312--eef7ef1a4ecbc51cdc837a642260f7cba8819c4c5789902d5c65912f7471f270"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-27`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-27`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readContractPerformanceAgreement` · `GET /performance-agreements/{contractId}` · `#/paths/~1performance-agreements~1%7BcontractId%7D/get`
- **场景前置** `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-27/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-27/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-27/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f--interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020"></a>

### readContractPerformanceAgreement

读取资源详情

- **交互** `interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-5132cdc017ae87bacece387708c3ef2f123e9f171a1ac3c6511a01b4a4bf545d`](tasks.md#implementation-task-5132cdc017ae87bacece387708c3ef2f123e9f171a1ac3c6511a01b4a4bf545d) · [`implementation-task-9ae335bcde883d9b86606ddc9d4a16aab9100d85b8625c1a931976e364ab4f2e`](tasks.md#implementation-task-9ae335bcde883d9b86606ddc9d4a16aab9100d85b8625c1a931976e364ab4f2e) · [`implementation-task-32704dc8c013eb792fa4fd0384df882b3368457819a0c31f5ee525ff58d1266b`](tasks.md#implementation-task-32704dc8c013eb792fa4fd0384df882b3368457819a0c31f5ee525ff58d1266b)
- **关联操作** `readContractPerformanceAgreement`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/27` · `implementation` `route.read.67bea59c-949a-5a85-bdf3-ec99da750795` `#/paths/~1performance-agreements~1%7BcontractId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readContractPerformanceAgreement.（`cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f`、`interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-27"]`、`["interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-27"]`） · `missing-source` No authored client observation for readContractPerformanceAgreement.（`cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f`、`interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-28"]`、`["interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-28"]`）
- **任务缺口** `missing-source` No authored client observation for readContractPerformanceAgreement.（`cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f`、`interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-27"]`、`["interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-27"]`） · `missing-source` No authored client observation for readContractPerformanceAgreement.（`cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f`、`interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-28"]`、`["interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-28"]`）
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.id` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.signed_at` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.fiscal_year` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.annual_deadline` · 来源 `service`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.quarter_deadlines` · 来源 `service`

<a id="cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f--interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020--0a371e84794d3a83321f65e33827f0bbd52e7122b3afbe41f7ba4530787ce415"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-28`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-28`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readContractPerformanceAgreement` · `GET /performance-agreements/{contractId}` · `#/paths/~1performance-agreements~1%7BcontractId%7D/get`
- **场景前置** `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-28/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-28/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-28/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf`](slices/cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf.json)

<a id="cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf--interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9"></a>

### readRequestAnnualTarget

读取资源详情

- **交互** `interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#annual`
- **关联任务** [`implementation-task-f67f272c2674a8ec49f4a204fe90994851a865e4779907e20c9fbcfdc2815f10`](tasks.md#implementation-task-f67f272c2674a8ec49f4a204fe90994851a865e4779907e20c9fbcfdc2815f10) · [`implementation-task-ee1f6afbe37e5df0989f5db2d590764d0812067d1570ac985ee2128107c15a6e`](tasks.md#implementation-task-ee1f6afbe37e5df0989f5db2d590764d0812067d1570ac985ee2128107c15a6e) · [`implementation-task-ffa9e6f27107dab8378423bfad427da7a0f3dd4fbb7c2cfe22db28eecf896bae`](tasks.md#implementation-task-ffa9e6f27107dab8378423bfad427da7a0f3dd4fbb7c2cfe22db28eecf896bae)
- **关联操作** `readRequestAnnualTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/29` · `implementation` `route.read.6d76d7fb-564c-5308-98fe-ebb78073a92a` `#/paths/~1annual-target-requests~1%7BannualTargetRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestAnnualTarget.（`cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf`、`interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-30"]`、`["interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-30"]`） · `missing-source` No authored client observation for readRequestAnnualTarget.（`cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf`、`interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-29"]`、`["interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-29"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestAnnualTarget.（`cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf`、`interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-30"]`、`["interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-30"]`） · `missing-source` No authored client observation for readRequestAnnualTarget.（`cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf`、`interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-29"]`、`["interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-29"]`）
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.id` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.started_at` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.expired_at` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.required_count` · 来源 `service`

<a id="cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf--interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9--ba3ae6fccd29b5c52ee7c1259d5e7f529931024bd38393f024c6f79b7612a9c2"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-30`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-30`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readRequestAnnualTarget` · `GET /annual-target-requests/{annualTargetRequestId}` · `#/paths/~1annual-target-requests~1%7BannualTargetRequestId%7D/get`
- **场景前置** `credit-quarter-and-year#annual`
- **资源绑定** `annualTargetRequestId` 来自 `credit-quarter-and-year_capture_2_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.annual-target-completed`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-30/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-30/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-30/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf--interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80"></a>

### readRequestAnnualTarget

读取资源详情

- **交互** `interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#annual`
- **关联任务** [`implementation-task-f67f272c2674a8ec49f4a204fe90994851a865e4779907e20c9fbcfdc2815f10`](tasks.md#implementation-task-f67f272c2674a8ec49f4a204fe90994851a865e4779907e20c9fbcfdc2815f10) · [`implementation-task-ee1f6afbe37e5df0989f5db2d590764d0812067d1570ac985ee2128107c15a6e`](tasks.md#implementation-task-ee1f6afbe37e5df0989f5db2d590764d0812067d1570ac985ee2128107c15a6e) · [`implementation-task-ffa9e6f27107dab8378423bfad427da7a0f3dd4fbb7c2cfe22db28eecf896bae`](tasks.md#implementation-task-ffa9e6f27107dab8378423bfad427da7a0f3dd4fbb7c2cfe22db28eecf896bae)
- **关联操作** `readRequestAnnualTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/28` · `implementation` `route.read.6d76d7fb-564c-5308-98fe-ebb78073a92a` `#/paths/~1annual-target-requests~1%7BannualTargetRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestAnnualTarget.（`cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf`、`interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-30"]`、`["interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-30"]`） · `missing-source` No authored client observation for readRequestAnnualTarget.（`cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf`、`interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-29"]`、`["interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-29"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestAnnualTarget.（`cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf`、`interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-30"]`、`["interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-30"]`） · `missing-source` No authored client observation for readRequestAnnualTarget.（`cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf`、`interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-29"]`、`["interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-29"]`）
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.id` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.started_at` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.expired_at` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.required_count` · 来源 `service`

<a id="cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf--interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80--eab1ba9b5785473cea95367011b6bd4f54792bffdf627122188ac17badec2b9e"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-29`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-29`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readRequestAnnualTarget` · `GET /annual-target-requests/{annualTargetRequestId}` · `#/paths/~1annual-target-requests~1%7BannualTargetRequestId%7D/get`
- **场景前置** `credit-quarter-and-year#annual`
- **资源绑定** `annualTargetRequestId` 来自 `credit-quarter-and-year_capture_2_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.annual-target-completed`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-29/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-29/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-29/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30`](slices/cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30.json)

<a id="cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30--interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf"></a>

### readConfirmationAchievement

读取资源详情

- **交互** `interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#achieved`
- **关联任务** [`implementation-task-e603a0cb7be13909e32d0659bc6c533325ef9f382162ea850e9e731f8c2c2dea`](tasks.md#implementation-task-e603a0cb7be13909e32d0659bc6c533325ef9f382162ea850e9e731f8c2c2dea) · [`implementation-task-200fa3fa354fccf4b196de671de32db593533ccac1593dc2bfcb2801b7d9d8fc`](tasks.md#implementation-task-200fa3fa354fccf4b196de671de32db593533ccac1593dc2bfcb2801b7d9d8fc) · [`implementation-task-6b3d116d82eb77115ac8f0c471a462e07d37429c83b99ffe4b13ca93d95fc653`](tasks.md#implementation-task-6b3d116d82eb77115ac8f0c471a462e07d37429c83b99ffe4b13ca93d95fc653)
- **关联操作** `readConfirmationAchievement`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/17` · `implementation` `route.read.9c9ffc88-9178-535c-8a57-455e218ad34b` `#/paths/~1achievements~1%7BachievementId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationAchievement.（`cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30`、`interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-18"]`、`["interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-18"]`） · `missing-source` No authored client observation for readConfirmationAchievement.（`cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30`、`interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-17"]`、`["interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-17"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationAchievement.（`cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30`、`interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-18"]`、`["interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-18"]`） · `missing-source` No authored client observation for readConfirmationAchievement.（`cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30`、`interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-17"]`、`["interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-17"]`）
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b` · 来源 `service`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.id` · 来源 `service`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.confirmed_at` · 来源 `service`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.outcome_id` · 来源 `service`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.request_ids` · 来源 `service`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.annual_confirmation_id` · 来源 `service`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.quarter_confirmation_id` · 来源 `service`

<a id="cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30--interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf--071155478bd825c6e2bda343c162852996b944f4bc43c592b9d2007815a1bbfa"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-18`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-18`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readConfirmationAchievement` · `GET /achievements/{achievementId}` · `#/paths/~1achievements~1%7BachievementId%7D/get`
- **场景前置** `credit-quarter-and-year#achieved`
- **资源绑定** `achievementId` 来自 `read_7_achievementId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-18/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-18/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-18/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30--interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3"></a>

### readConfirmationAchievement

读取资源详情

- **交互** `interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#achieved`
- **关联任务** [`implementation-task-e603a0cb7be13909e32d0659bc6c533325ef9f382162ea850e9e731f8c2c2dea`](tasks.md#implementation-task-e603a0cb7be13909e32d0659bc6c533325ef9f382162ea850e9e731f8c2c2dea) · [`implementation-task-200fa3fa354fccf4b196de671de32db593533ccac1593dc2bfcb2801b7d9d8fc`](tasks.md#implementation-task-200fa3fa354fccf4b196de671de32db593533ccac1593dc2bfcb2801b7d9d8fc) · [`implementation-task-6b3d116d82eb77115ac8f0c471a462e07d37429c83b99ffe4b13ca93d95fc653`](tasks.md#implementation-task-6b3d116d82eb77115ac8f0c471a462e07d37429c83b99ffe4b13ca93d95fc653)
- **关联操作** `readConfirmationAchievement`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/16` · `implementation` `route.read.9c9ffc88-9178-535c-8a57-455e218ad34b` `#/paths/~1achievements~1%7BachievementId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationAchievement.（`cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30`、`interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-18"]`、`["interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-18"]`） · `missing-source` No authored client observation for readConfirmationAchievement.（`cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30`、`interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-17"]`、`["interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-17"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationAchievement.（`cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30`、`interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-18"]`、`["interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-18"]`） · `missing-source` No authored client observation for readConfirmationAchievement.（`cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30`、`interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-17"]`、`["interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-17"]`）
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b` · 来源 `service`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.id` · 来源 `service`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.confirmed_at` · 来源 `service`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.outcome_id` · 来源 `service`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.request_ids` · 来源 `service`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.annual_confirmation_id` · 来源 `service`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.quarter_confirmation_id` · 来源 `service`

<a id="cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30--interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3--531eee2f6b40a4be4c2ab03f606c3a03a1de8407b2f0f4bfee85b7efc2b2baf2"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-17`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-17`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readConfirmationAchievement` · `GET /achievements/{achievementId}` · `#/paths/~1achievements~1%7BachievementId%7D/get`
- **场景前置** `credit-quarter-and-year#achieved`
- **资源绑定** `achievementId` 来自 `read_7_achievementId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-17/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-17/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-17/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708`](slices/cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708.json)

<a id="cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708--interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893"></a>

### readConfirmationQuarterReview

读取资源详情

- **交互** `interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#reviewed`
- **关联任务** [`implementation-task-1c56ad735331e5912a13b24f26de5fe4e2e8bcaeaf5a1ea7f64d43d29a3ce441`](tasks.md#implementation-task-1c56ad735331e5912a13b24f26de5fe4e2e8bcaeaf5a1ea7f64d43d29a3ce441) · [`implementation-task-1f34dbc00fc42053396cea577404bb7ecfa05633c44a84142b337a7321b523c6`](tasks.md#implementation-task-1f34dbc00fc42053396cea577404bb7ecfa05633c44a84142b337a7321b523c6) · [`implementation-task-271a9db2adc2bb54c521ac7cf6a4a8d3570b77bb49555f6867c8e36988da4c0f`](tasks.md#implementation-task-271a9db2adc2bb54c521ac7cf6a4a8d3570b77bb49555f6867c8e36988da4c0f)
- **关联操作** `readConfirmationQuarterReview`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/22` · `implementation` `route.read.b0d1975e-f7b6-5b37-8029-887fda4d2ea3` `#/paths/~1quarter-review-confirmations~1%7BquarterReviewConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationQuarterReview.（`cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708`、`interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-23"]`、`["interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-23"]`） · `missing-source` No authored client observation for readConfirmationQuarterReview.（`cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708`、`interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-24"]`、`["interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-24"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationQuarterReview.（`cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708`、`interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-23"]`、`["interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-23"]`） · `missing-source` No authored client observation for readConfirmationQuarterReview.（`cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708`、`interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-24"]`、`["interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-24"]`）
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3` · 来源 `service`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.id` · 来源 `service`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.confirmed_at` · 来源 `service`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.achievement_id` · 来源 `service`

<a id="cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708--interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893--378bb877936c8da965a0261ff1c561bdc3a44ebe6c2216fb52e618cdcd5d9335"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-23`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-23`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readConfirmationQuarterReview` · `GET /quarter-review-confirmations/{quarterReviewConfirmationId}` · `#/paths/~1quarter-review-confirmations~1%7BquarterReviewConfirmationId%7D/get`
- **场景前置** `credit-quarter-and-year#reviewed`
- **资源绑定** `quarterReviewConfirmationId` 来自 `read_11_quarterReviewConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-23/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-23/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-23/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708--interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6"></a>

### readConfirmationQuarterReview

读取资源详情

- **交互** `interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#reviewed`
- **关联任务** [`implementation-task-1c56ad735331e5912a13b24f26de5fe4e2e8bcaeaf5a1ea7f64d43d29a3ce441`](tasks.md#implementation-task-1c56ad735331e5912a13b24f26de5fe4e2e8bcaeaf5a1ea7f64d43d29a3ce441) · [`implementation-task-1f34dbc00fc42053396cea577404bb7ecfa05633c44a84142b337a7321b523c6`](tasks.md#implementation-task-1f34dbc00fc42053396cea577404bb7ecfa05633c44a84142b337a7321b523c6) · [`implementation-task-271a9db2adc2bb54c521ac7cf6a4a8d3570b77bb49555f6867c8e36988da4c0f`](tasks.md#implementation-task-271a9db2adc2bb54c521ac7cf6a4a8d3570b77bb49555f6867c8e36988da4c0f)
- **关联操作** `readConfirmationQuarterReview`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/23` · `implementation` `route.read.b0d1975e-f7b6-5b37-8029-887fda4d2ea3` `#/paths/~1quarter-review-confirmations~1%7BquarterReviewConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationQuarterReview.（`cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708`、`interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-23"]`、`["interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-23"]`） · `missing-source` No authored client observation for readConfirmationQuarterReview.（`cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708`、`interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-24"]`、`["interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-24"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationQuarterReview.（`cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708`、`interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-23"]`、`["interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-23"]`） · `missing-source` No authored client observation for readConfirmationQuarterReview.（`cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708`、`interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-24"]`、`["interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-24"]`）
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3` · 来源 `service`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.id` · 来源 `service`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.confirmed_at` · 来源 `service`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.achievement_id` · 来源 `service`

<a id="cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708--interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6--3e809306fae957a5a93002d127316f20a0cedf6379db9154f80f46e88e082542"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-24`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-24`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readConfirmationQuarterReview` · `GET /quarter-review-confirmations/{quarterReviewConfirmationId}` · `#/paths/~1quarter-review-confirmations~1%7BquarterReviewConfirmationId%7D/get`
- **场景前置** `credit-quarter-and-year#reviewed`
- **资源绑定** `quarterReviewConfirmationId` 来自 `read_11_quarterReviewConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-24/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-24/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-24/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2`](slices/cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2.json)

<a id="cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2--interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562"></a>

### readConfirmationQuarterLock

读取资源详情

- **交互** `interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#lock`
- **关联任务** [`implementation-task-9bdd54c3313bd549bb041c68d7eadffb84125abacddd2094201585b25bfcb20e`](tasks.md#implementation-task-9bdd54c3313bd549bb041c68d7eadffb84125abacddd2094201585b25bfcb20e) · [`implementation-task-526ad63295a1a4478c7c833812c67ffb440294109fac6fd8829062d06c4e0f6e`](tasks.md#implementation-task-526ad63295a1a4478c7c833812c67ffb440294109fac6fd8829062d06c4e0f6e) · [`implementation-task-990d3e8a188ac3fa7f75eb77c2346ca80b0c3c12a89fa5f806dd10b93fc77921`](tasks.md#implementation-task-990d3e8a188ac3fa7f75eb77c2346ca80b0c3c12a89fa5f806dd10b93fc77921)
- **关联操作** `readConfirmationQuarterLock`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/20` · `implementation` `route.read.b1d8609e-b088-5f32-b71c-17d8cdb739bf` `#/paths/~1quarter-locks~1%7BquarterLockId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationQuarterLock.（`cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2`、`interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-21"]`、`["interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-21"]`） · `missing-source` No authored client observation for readConfirmationQuarterLock.（`cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2`、`interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-22"]`、`["interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-22"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationQuarterLock.（`cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2`、`interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-21"]`、`["interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-21"]`） · `missing-source` No authored client observation for readConfirmationQuarterLock.（`cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2`、`interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-22"]`、`["interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-22"]`）
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf` · 来源 `service`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.id` · 来源 `service`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.confirmed_at` · 来源 `service`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.review_id` · 来源 `service`

<a id="cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2--interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562--b7590d1051d7d54d12749ec4cdc6b9ea22eefe1f95c5eebee3ccedb4bc1beeff"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-21`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-21`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readConfirmationQuarterLock` · `GET /quarter-locks/{quarterLockId}` · `#/paths/~1quarter-locks~1%7BquarterLockId%7D/get`
- **场景前置** `credit-quarter-and-year#lock`
- **资源绑定** `quarterLockId` 来自 `read_13_quarterLockId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-21/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-21/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-21/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2--interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b"></a>

### readConfirmationQuarterLock

读取资源详情

- **交互** `interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#lock`
- **关联任务** [`implementation-task-9bdd54c3313bd549bb041c68d7eadffb84125abacddd2094201585b25bfcb20e`](tasks.md#implementation-task-9bdd54c3313bd549bb041c68d7eadffb84125abacddd2094201585b25bfcb20e) · [`implementation-task-526ad63295a1a4478c7c833812c67ffb440294109fac6fd8829062d06c4e0f6e`](tasks.md#implementation-task-526ad63295a1a4478c7c833812c67ffb440294109fac6fd8829062d06c4e0f6e) · [`implementation-task-990d3e8a188ac3fa7f75eb77c2346ca80b0c3c12a89fa5f806dd10b93fc77921`](tasks.md#implementation-task-990d3e8a188ac3fa7f75eb77c2346ca80b0c3c12a89fa5f806dd10b93fc77921)
- **关联操作** `readConfirmationQuarterLock`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/21` · `implementation` `route.read.b1d8609e-b088-5f32-b71c-17d8cdb739bf` `#/paths/~1quarter-locks~1%7BquarterLockId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationQuarterLock.（`cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2`、`interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-21"]`、`["interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-21"]`） · `missing-source` No authored client observation for readConfirmationQuarterLock.（`cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2`、`interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-22"]`、`["interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-22"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationQuarterLock.（`cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2`、`interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-21"]`、`["interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-21"]`） · `missing-source` No authored client observation for readConfirmationQuarterLock.（`cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2`、`interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-22"]`、`["interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-22"]`）
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf` · 来源 `service`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.id` · 来源 `service`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.confirmed_at` · 来源 `service`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.review_id` · 来源 `service`

<a id="cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2--interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b--6ef96d00325c88ce0389c8c9ae168f02ad0adfb95ad1adabe828ee46c84b48bd"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-22`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-22`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readConfirmationQuarterLock` · `GET /quarter-locks/{quarterLockId}` · `#/paths/~1quarter-locks~1%7BquarterLockId%7D/get`
- **场景前置** `credit-quarter-and-year#lock`
- **资源绑定** `quarterLockId` 来自 `read_13_quarterLockId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-22/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-22/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-22/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921`](slices/cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921.json)

<a id="cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921--interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79"></a>

### readConfirmationAnnualTarget

读取资源详情

- **交互** `interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#annual-confirmed`
- **关联任务** [`implementation-task-759311d6ce8c1dc0042efca604e0647c179cd2554597385d77c74f44b590a281`](tasks.md#implementation-task-759311d6ce8c1dc0042efca604e0647c179cd2554597385d77c74f44b590a281) · [`implementation-task-e47c2d9d059eccefed4a4635ff75789dc5ad87f009edb8e6452c8b054b39e046`](tasks.md#implementation-task-e47c2d9d059eccefed4a4635ff75789dc5ad87f009edb8e6452c8b054b39e046) · [`implementation-task-a0ecbe9fe8251a3c90c094f90ec6fdf607cb81b6f0352050a43d3e337cd9879c`](tasks.md#implementation-task-a0ecbe9fe8251a3c90c094f90ec6fdf607cb81b6f0352050a43d3e337cd9879c)
- **关联操作** `readConfirmationAnnualTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/19` · `implementation` `route.read.fed64d3b-b48c-5e9c-8b95-7383e0981360` `#/paths/~1annual-target-confirmations~1%7BannualTargetConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationAnnualTarget.（`cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921`、`interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-20"]`、`["interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-20"]`） · `missing-source` No authored client observation for readConfirmationAnnualTarget.（`cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921`、`interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-19"]`、`["interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-19"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationAnnualTarget.（`cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921`、`interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-20"]`、`["interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-20"]`） · `missing-source` No authored client observation for readConfirmationAnnualTarget.（`cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921`、`interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-19"]`、`["interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-19"]`）
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360` · 来源 `service`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.id` · 来源 `service`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.confirmed_at` · 来源 `service`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.request_id` · 来源 `service`

<a id="cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921--interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79--7f46c1e39cc0e088fb66ed4c32768a42f92e228293c98341aebd34d516be1a11"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-20`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-20`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `readConfirmationAnnualTarget` · `GET /annual-target-confirmations/{annualTargetConfirmationId}` · `#/paths/~1annual-target-confirmations~1%7BannualTargetConfirmationId%7D/get`
- **场景前置** `credit-quarter-and-year#annual-confirmed`
- **资源绑定** `annualTargetConfirmationId` 来自 `read_4_annualTargetConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-20/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-20/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-20/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921--interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db"></a>

### readConfirmationAnnualTarget

读取资源详情

- **交互** `interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#annual-confirmed`
- **关联任务** [`implementation-task-759311d6ce8c1dc0042efca604e0647c179cd2554597385d77c74f44b590a281`](tasks.md#implementation-task-759311d6ce8c1dc0042efca604e0647c179cd2554597385d77c74f44b590a281) · [`implementation-task-e47c2d9d059eccefed4a4635ff75789dc5ad87f009edb8e6452c8b054b39e046`](tasks.md#implementation-task-e47c2d9d059eccefed4a4635ff75789dc5ad87f009edb8e6452c8b054b39e046) · [`implementation-task-a0ecbe9fe8251a3c90c094f90ec6fdf607cb81b6f0352050a43d3e337cd9879c`](tasks.md#implementation-task-a0ecbe9fe8251a3c90c094f90ec6fdf607cb81b6f0352050a43d3e337cd9879c)
- **关联操作** `readConfirmationAnnualTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/18` · `implementation` `route.read.fed64d3b-b48c-5e9c-8b95-7383e0981360` `#/paths/~1annual-target-confirmations~1%7BannualTargetConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationAnnualTarget.（`cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921`、`interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-20"]`、`["interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-20"]`） · `missing-source` No authored client observation for readConfirmationAnnualTarget.（`cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921`、`interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-19"]`、`["interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-19"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationAnnualTarget.（`cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921`、`interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-20"]`、`["interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-20"]`） · `missing-source` No authored client observation for readConfirmationAnnualTarget.（`cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921`、`interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-19"]`、`["interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-19"]`）
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360` · 来源 `service`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.id` · 来源 `service`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.confirmed_at` · 来源 `service`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.request_id` · 来源 `service`

<a id="cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921--interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db--41e4cfd659630da0e1c7290765eb7e82b1b48ec0991c238a91940ac63f07788f"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-19`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-19`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `readConfirmationAnnualTarget` · `GET /annual-target-confirmations/{annualTargetConfirmationId}` · `#/paths/~1annual-target-confirmations~1%7BannualTargetConfirmationId%7D/get`
- **场景前置** `credit-quarter-and-year#annual-confirmed`
- **资源绑定** `annualTargetConfirmationId` 来自 `read_4_annualTargetConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-19/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-19/schema` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-19/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6`](slices/cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6.json)

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6--interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca"></a>

### read-from-request.quarterly-targetConfirmationQuarterLock

读取资源详情

- **交互** `interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#lock` · `credit-quarter-and-year#quarter`
- **关联任务** [`implementation-task-78886feaff8fc31aedcdae6b6123e20bee7be8bca15eae57722978597c598c30`](tasks.md#implementation-task-78886feaff8fc31aedcdae6b6123e20bee7be8bca15eae57722978597c598c30) · [`implementation-task-e5bf5d6b42568a80c84e54f2bb8abfeb3271334ac7bc7c3f0ffc04af4651732e`](tasks.md#implementation-task-e5bf5d6b42568a80c84e54f2bb8abfeb3271334ac7bc7c3f0ffc04af4651732e) · [`implementation-task-4971c659b4e17bfe364d09b17fdf5802cba024e2d4004ff8059781a6fcd3e289`](tasks.md#implementation-task-4971c659b4e17bfe364d09b17fdf5802cba024e2d4004ff8059781a6fcd3e289)
- **关联操作** `read-from-request.quarterly-targetConfirmationQuarterLock`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/12` · `implementation` `route.read-from-1b3d9a74-e6a5-5817-bc97-ea16691e706b.b1d8609e-b088-5f32-b71c-17d8cdb739bf` `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarter-lock/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterLock.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6`、`interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-13"]`、`["interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-13"]`） · `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterLock.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6`、`interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-14"]`、`["interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-14"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterLock.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6`、`interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-13"]`、`["interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-13"]`） · `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterLock.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6`、`interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-14"]`、`["interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-14"]`）
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf` · 来源 `service`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.id` · 来源 `service`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.confirmed_at` · 来源 `service`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.review_id` · 来源 `service`

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6--interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca--b6d48f7938d9930df017e056aa4aba759c98b664c413797b349ac1a03ca3e0c6"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-13`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-13`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `read-from-request.quarterly-targetConfirmationQuarterLock` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarter-lock` · `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarter-lock/get`
- **场景前置** `credit-quarter-and-year#lock` · `credit-quarter-and-year#quarter`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-13/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-13/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6--interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357"></a>

### read-from-request.quarterly-targetConfirmationQuarterLock

读取资源详情

- **交互** `interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#lock` · `credit-quarter-and-year#quarter`
- **关联任务** [`implementation-task-78886feaff8fc31aedcdae6b6123e20bee7be8bca15eae57722978597c598c30`](tasks.md#implementation-task-78886feaff8fc31aedcdae6b6123e20bee7be8bca15eae57722978597c598c30) · [`implementation-task-e5bf5d6b42568a80c84e54f2bb8abfeb3271334ac7bc7c3f0ffc04af4651732e`](tasks.md#implementation-task-e5bf5d6b42568a80c84e54f2bb8abfeb3271334ac7bc7c3f0ffc04af4651732e) · [`implementation-task-4971c659b4e17bfe364d09b17fdf5802cba024e2d4004ff8059781a6fcd3e289`](tasks.md#implementation-task-4971c659b4e17bfe364d09b17fdf5802cba024e2d4004ff8059781a6fcd3e289)
- **关联操作** `read-from-request.quarterly-targetConfirmationQuarterLock`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/13` · `implementation` `route.read-from-1b3d9a74-e6a5-5817-bc97-ea16691e706b.b1d8609e-b088-5f32-b71c-17d8cdb739bf` `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarter-lock/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterLock.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6`、`interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-13"]`、`["interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-13"]`） · `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterLock.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6`、`interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-14"]`、`["interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-14"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterLock.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6`、`interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-13"]`、`["interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-13"]`） · `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterLock.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6`、`interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-14"]`、`["interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-14"]`）
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf` · 来源 `service`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.id` · 来源 `service`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.confirmed_at` · 来源 `service`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.review_id` · 来源 `service`

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6--interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357--c4d35fc920dc0a8b6acec11bbeeedd30a4500f846cf1f1aae65e1000a5543d67"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-14`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-14`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `read-from-request.quarterly-targetConfirmationQuarterLock` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarter-lock` · `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarter-lock/get`
- **场景前置** `credit-quarter-and-year#lock` · `credit-quarter-and-year#quarter`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-14/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-14/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7`](slices/cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7.json)

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7--interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3"></a>

### read-from-request.quarterly-targetConfirmationQuarterlyTarget

读取资源详情

- **交互** `interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#quarter`
- **关联任务** [`implementation-task-d5ad6e5e38585221a90611b7e16c500962a224efe1b13988c86d702f8adf36d2`](tasks.md#implementation-task-d5ad6e5e38585221a90611b7e16c500962a224efe1b13988c86d702f8adf36d2) · [`implementation-task-b16515c5f37bf484c4448013e78e1a21b0c1e22e50319e3b34391b3c73f40071`](tasks.md#implementation-task-b16515c5f37bf484c4448013e78e1a21b0c1e22e50319e3b34391b3c73f40071) · [`implementation-task-868f62fe9713ae2cd37a2af35b3d41bab27a20cf5d2d05347e92ae5f75d88e2d`](tasks.md#implementation-task-868f62fe9713ae2cd37a2af35b3d41bab27a20cf5d2d05347e92ae5f75d88e2d)
- **关联操作** `read-from-request.quarterly-targetConfirmationQuarterlyTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/15` · `implementation` `route.read-from-1b3d9a74-e6a5-5817-bc97-ea16691e706b.60166131-ac92-54a2-a968-47d514c7fdd8` `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarterly-target/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterlyTarget.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7`、`interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-16"]`、`["interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-16"]`） · `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterlyTarget.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7`、`interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-15"]`、`["interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-15"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterlyTarget.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7`、`interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-16"]`、`["interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-16"]`） · `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterlyTarget.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7`、`interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-15"]`、`["interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-15"]`）
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8` · 来源 `service`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.id` · 来源 `service`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.confirmed_at` · 来源 `service`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.request_id` · 来源 `service`

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7--interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3--cb268de7d9ad934a5baf6213552c47008392d7f24bedfcac90e5857269f45f32"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-16`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-16`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `read-from-request.quarterly-targetConfirmationQuarterlyTarget` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarterly-target` · `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarterly-target/get`
- **场景前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#quarter`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-16/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-16/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7--interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563"></a>

### read-from-request.quarterly-targetConfirmationQuarterlyTarget

读取资源详情

- **交互** `interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#quarter`
- **关联任务** [`implementation-task-d5ad6e5e38585221a90611b7e16c500962a224efe1b13988c86d702f8adf36d2`](tasks.md#implementation-task-d5ad6e5e38585221a90611b7e16c500962a224efe1b13988c86d702f8adf36d2) · [`implementation-task-b16515c5f37bf484c4448013e78e1a21b0c1e22e50319e3b34391b3c73f40071`](tasks.md#implementation-task-b16515c5f37bf484c4448013e78e1a21b0c1e22e50319e3b34391b3c73f40071) · [`implementation-task-868f62fe9713ae2cd37a2af35b3d41bab27a20cf5d2d05347e92ae5f75d88e2d`](tasks.md#implementation-task-868f62fe9713ae2cd37a2af35b3d41bab27a20cf5d2d05347e92ae5f75d88e2d)
- **关联操作** `read-from-request.quarterly-targetConfirmationQuarterlyTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/14` · `implementation` `route.read-from-1b3d9a74-e6a5-5817-bc97-ea16691e706b.60166131-ac92-54a2-a968-47d514c7fdd8` `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarterly-target/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterlyTarget.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7`、`interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-16"]`、`["interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-16"]`） · `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterlyTarget.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7`、`interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-15"]`、`["interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-15"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterlyTarget.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7`、`interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-16"]`、`["interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-16"]`） · `missing-source` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterlyTarget.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7`、`interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-15"]`、`["interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-15"]`）
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8` · 来源 `service`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.id` · 来源 `service`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.confirmed_at` · 来源 `service`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.request_id` · 来源 `service`

<a id="cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7--interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563--b66a841471527464f78e279fb294e5860cd391b3ddee538ab36fd92c68bf168c"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-15`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-15`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `read-from-request.quarterly-targetConfirmationQuarterlyTarget` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarterly-target` · `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarterly-target/get`
- **场景前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#quarter`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-15/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-15/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f`](slices/cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f.json)

<a id="cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f--interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161"></a>

### read-from-request.quarter-reviewConfirmationQuarterReview

读取资源详情

- **交互** `interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#review`
- **关联任务** [`implementation-task-d7c08617f31eeb243dc3f98c19e75cd0cbcd49fcfe70ba0d78b9910a6ef0a2bd`](tasks.md#implementation-task-d7c08617f31eeb243dc3f98c19e75cd0cbcd49fcfe70ba0d78b9910a6ef0a2bd) · [`implementation-task-6573dd83259ea73295aba6711f05f06c99bfad4673d0ef2412b2767cfc640f1d`](tasks.md#implementation-task-6573dd83259ea73295aba6711f05f06c99bfad4673d0ef2412b2767cfc640f1d) · [`implementation-task-918a22ce3563829d537731fa3df320703d6dc967a41649ca8e477488071d8aa8`](tasks.md#implementation-task-918a22ce3563829d537731fa3df320703d6dc967a41649ca8e477488071d8aa8)
- **关联操作** `read-from-request.quarter-reviewConfirmationQuarterReview`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/11` · `implementation` `route.read-from-29d20be9-ac57-5da7-a5e7-c76a4b1879fd.b0d1975e-f7b6-5b37-8029-887fda4d2ea3` `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.quarter-reviewConfirmationQuarterReview.（`cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f`、`interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-12"]`、`["interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-12"]`） · `missing-source` No authored client observation for read-from-request.quarter-reviewConfirmationQuarterReview.（`cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f`、`interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-11"]`、`["interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-11"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.quarter-reviewConfirmationQuarterReview.（`cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f`、`interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-12"]`、`["interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-12"]`） · `missing-source` No authored client observation for read-from-request.quarter-reviewConfirmationQuarterReview.（`cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f`、`interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-11"]`、`["interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-11"]`）
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3` · 来源 `service`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.id` · 来源 `service`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.confirmed_at` · 来源 `service`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.achievement_id` · 来源 `service`

<a id="cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f--interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161--75b237b230a49162ac517c900735135640e0ee509cf980735ee7755dbff00502"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-12`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-12`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `read-from-request.quarter-reviewConfirmationQuarterReview` · `GET /quarter-review-requests/{quarterReviewRequestId}/confirmation` · `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D~1confirmation/get`
- **场景前置** `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#review`
- **资源绑定** `quarterReviewRequestId` 来自 `credit-quarter-and-year_capture_10_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-12/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-12/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f--interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5"></a>

### read-from-request.quarter-reviewConfirmationQuarterReview

读取资源详情

- **交互** `interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#review`
- **关联任务** [`implementation-task-d7c08617f31eeb243dc3f98c19e75cd0cbcd49fcfe70ba0d78b9910a6ef0a2bd`](tasks.md#implementation-task-d7c08617f31eeb243dc3f98c19e75cd0cbcd49fcfe70ba0d78b9910a6ef0a2bd) · [`implementation-task-6573dd83259ea73295aba6711f05f06c99bfad4673d0ef2412b2767cfc640f1d`](tasks.md#implementation-task-6573dd83259ea73295aba6711f05f06c99bfad4673d0ef2412b2767cfc640f1d) · [`implementation-task-918a22ce3563829d537731fa3df320703d6dc967a41649ca8e477488071d8aa8`](tasks.md#implementation-task-918a22ce3563829d537731fa3df320703d6dc967a41649ca8e477488071d8aa8)
- **关联操作** `read-from-request.quarter-reviewConfirmationQuarterReview`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/10` · `implementation` `route.read-from-29d20be9-ac57-5da7-a5e7-c76a4b1879fd.b0d1975e-f7b6-5b37-8029-887fda4d2ea3` `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.quarter-reviewConfirmationQuarterReview.（`cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f`、`interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-12"]`、`["interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-12"]`） · `missing-source` No authored client observation for read-from-request.quarter-reviewConfirmationQuarterReview.（`cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f`、`interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-11"]`、`["interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-11"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.quarter-reviewConfirmationQuarterReview.（`cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f`、`interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-12"]`、`["interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-12"]`） · `missing-source` No authored client observation for read-from-request.quarter-reviewConfirmationQuarterReview.（`cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f`、`interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-11"]`、`["interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-11"]`）
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3` · 来源 `service`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.id` · 来源 `service`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.confirmed_at` · 来源 `service`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.achievement_id` · 来源 `service`

<a id="cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f--interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5--296b48f092878698c82b2e5ea7f3d6977e62203d37d5ec458f8f6a5923ec474d"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-11`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-11`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `read-from-request.quarter-reviewConfirmationQuarterReview` · `GET /quarter-review-requests/{quarterReviewRequestId}/confirmation` · `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D~1confirmation/get`
- **场景前置** `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#review`
- **资源绑定** `quarterReviewRequestId` 来自 `credit-quarter-and-year_capture_10_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-11/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-11/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee`](slices/cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee.json)

<a id="cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee--interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839"></a>

### read-from-contract.performance-agreementRequestAnnualTarget

读取资源详情

- **交互** `interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-f005c4ecce314db2f5beb6c25f391294168b067919e5e3b3d37c998388d536bf`](tasks.md#implementation-task-f005c4ecce314db2f5beb6c25f391294168b067919e5e3b3d37c998388d536bf) · [`implementation-task-49082914fd04500e2b1aa9669b7d06e68d6469ac553efa0178249aab09b750af`](tasks.md#implementation-task-49082914fd04500e2b1aa9669b7d06e68d6469ac553efa0178249aab09b750af) · [`implementation-task-f48640a7c7670590acbeb92e0e3e55a0f6e1bcfdf3c068f54bcc3126d5cefe82`](tasks.md#implementation-task-f48640a7c7670590acbeb92e0e3e55a0f6e1bcfdf3c068f54bcc3126d5cefe82)
- **关联操作** `read-from-contract.performance-agreementRequestAnnualTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/7` · `implementation` `route.read-from-67bea59c-949a-5a85-bdf3-ec99da750795.6d76d7fb-564c-5308-98fe-ebb78073a92a` `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.performance-agreementRequestAnnualTarget.（`cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee`、`interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-8"]`、`["interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-8"]`） · `missing-source` No authored client observation for read-from-contract.performance-agreementRequestAnnualTarget.（`cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee`、`interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-7"]`、`["interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-7"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.performance-agreementRequestAnnualTarget.（`cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee`、`interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-8"]`、`["interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-8"]`） · `missing-source` No authored client observation for read-from-contract.performance-agreementRequestAnnualTarget.（`cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee`、`interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-7"]`、`["interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-7"]`）
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.id` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.started_at` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.expired_at` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.required_count` · 来源 `service`

<a id="cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee--interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839--e5856e33a29e653d7ed5cff1215c350f010e9a2cdccab69fdb2f10643ea9fa70"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-8`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-8`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `read-from-contract.performance-agreementRequestAnnualTarget` · `GET /performance-agreements/{contractId}/annual-target` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target/get`
- **场景前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.annual-target-completed`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-8/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-8/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee--interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f"></a>

### read-from-contract.performance-agreementRequestAnnualTarget

读取资源详情

- **交互** `interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-f005c4ecce314db2f5beb6c25f391294168b067919e5e3b3d37c998388d536bf`](tasks.md#implementation-task-f005c4ecce314db2f5beb6c25f391294168b067919e5e3b3d37c998388d536bf) · [`implementation-task-49082914fd04500e2b1aa9669b7d06e68d6469ac553efa0178249aab09b750af`](tasks.md#implementation-task-49082914fd04500e2b1aa9669b7d06e68d6469ac553efa0178249aab09b750af) · [`implementation-task-f48640a7c7670590acbeb92e0e3e55a0f6e1bcfdf3c068f54bcc3126d5cefe82`](tasks.md#implementation-task-f48640a7c7670590acbeb92e0e3e55a0f6e1bcfdf3c068f54bcc3126d5cefe82)
- **关联操作** `read-from-contract.performance-agreementRequestAnnualTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/6` · `implementation` `route.read-from-67bea59c-949a-5a85-bdf3-ec99da750795.6d76d7fb-564c-5308-98fe-ebb78073a92a` `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.performance-agreementRequestAnnualTarget.（`cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee`、`interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-8"]`、`["interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-8"]`） · `missing-source` No authored client observation for read-from-contract.performance-agreementRequestAnnualTarget.（`cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee`、`interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-7"]`、`["interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-7"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.performance-agreementRequestAnnualTarget.（`cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee`、`interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-8"]`、`["interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-8"]`） · `missing-source` No authored client observation for read-from-contract.performance-agreementRequestAnnualTarget.（`cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee`、`interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-7"]`、`["interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-7"]`）
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.id` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.started_at` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.expired_at` · 来源 `service`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.required_count` · 来源 `service`

<a id="cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee--interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f--b7912e14a6fbf4d470d688678c7f5c26392adfd98c77dbbbb9ef0894c9d57d15"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-7`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-7`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `read-from-contract.performance-agreementRequestAnnualTarget` · `GET /performance-agreements/{contractId}/annual-target` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target/get`
- **场景前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.annual-target-completed`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-7/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-7/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6`](slices/cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6.json)

<a id="cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6--interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667"></a>

### read-from-request.annual-targetConfirmationAnnualTarget

读取资源详情

- **交互** `interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#annual-confirmed` · `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-631f47128ff2e2cc642713f027e0064bc3d856e351fe2c3a084aec82eecf80c9`](tasks.md#implementation-task-631f47128ff2e2cc642713f027e0064bc3d856e351fe2c3a084aec82eecf80c9) · [`implementation-task-abad1011c9ef6096365224f71cc920303f2a01ac7b701bc2113dc00f12bbe27d`](tasks.md#implementation-task-abad1011c9ef6096365224f71cc920303f2a01ac7b701bc2113dc00f12bbe27d) · [`implementation-task-8ee09621fce4c1fc01ba15dac6b72ecc08a9ce6a09590bb8e4b94edbdb5c9107`](tasks.md#implementation-task-8ee09621fce4c1fc01ba15dac6b72ecc08a9ce6a09590bb8e4b94edbdb5c9107)
- **关联操作** `read-from-request.annual-targetConfirmationAnnualTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/9` · `implementation` `route.read-from-6d76d7fb-564c-5308-98fe-ebb78073a92a.fed64d3b-b48c-5e9c-8b95-7383e0981360` `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.annual-targetConfirmationAnnualTarget.（`cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6`、`interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-10"]`、`["interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-10"]`） · `missing-source` No authored client observation for read-from-request.annual-targetConfirmationAnnualTarget.（`cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6`、`interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-9"]`、`["interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-9"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.annual-targetConfirmationAnnualTarget.（`cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6`、`interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-10"]`、`["interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-10"]`） · `missing-source` No authored client observation for read-from-request.annual-targetConfirmationAnnualTarget.（`cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6`、`interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-9"]`、`["interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-9"]`）
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360` · 来源 `service`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.id` · 来源 `service`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.confirmed_at` · 来源 `service`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.request_id` · 来源 `service`

<a id="cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6--interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667--88b46a6d165ba4d8235791014ebc43a2f39ca7be24ff25c20ed918d10001012f"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-10`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-10`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `read-from-request.annual-targetConfirmationAnnualTarget` · `GET /performance-agreements/{contractId}/annual-target/confirmation` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target~1confirmation/get`
- **场景前置** `credit-quarter-and-year#annual-confirmed` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-10/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-10/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6--interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e"></a>

### read-from-request.annual-targetConfirmationAnnualTarget

读取资源详情

- **交互** `interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#annual-confirmed` · `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-631f47128ff2e2cc642713f027e0064bc3d856e351fe2c3a084aec82eecf80c9`](tasks.md#implementation-task-631f47128ff2e2cc642713f027e0064bc3d856e351fe2c3a084aec82eecf80c9) · [`implementation-task-abad1011c9ef6096365224f71cc920303f2a01ac7b701bc2113dc00f12bbe27d`](tasks.md#implementation-task-abad1011c9ef6096365224f71cc920303f2a01ac7b701bc2113dc00f12bbe27d) · [`implementation-task-8ee09621fce4c1fc01ba15dac6b72ecc08a9ce6a09590bb8e4b94edbdb5c9107`](tasks.md#implementation-task-8ee09621fce4c1fc01ba15dac6b72ecc08a9ce6a09590bb8e4b94edbdb5c9107)
- **关联操作** `read-from-request.annual-targetConfirmationAnnualTarget`
- **来源** `story` `read.context-performance-contract-94682fe362f4` `#/steps/8` · `implementation` `route.read-from-6d76d7fb-564c-5308-98fe-ebb78073a92a.fed64d3b-b48c-5e9c-8b95-7383e0981360` `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.annual-targetConfirmationAnnualTarget.（`cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6`、`interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-10"]`、`["interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-10"]`） · `missing-source` No authored client observation for read-from-request.annual-targetConfirmationAnnualTarget.（`cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6`、`interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-9"]`、`["interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-9"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.annual-targetConfirmationAnnualTarget.（`cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6`、`interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-10"]`、`["interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-10"]`） · `missing-source` No authored client observation for read-from-request.annual-targetConfirmationAnnualTarget.（`cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6`、`interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-9"]`、`["interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-9"]`）
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360` · 来源 `service`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.id` · 来源 `service`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.confirmed_at` · 来源 `service`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.request_id` · 来源 `service`

<a id="cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6--interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e--0ec16f89fa340eb6d95d79d5592681d093d902daaf327a7b7a9be360ed54a0b4"></a>

#### `read.context-performance-contract-94682fe362f4` / `read.context-performance-contract-94682fe362f4#get-9`

- **故事步骤** `read.context-performance-contract-94682fe362f4` · `get-9`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `read-from-request.annual-targetConfirmationAnnualTarget` · `GET /performance-agreements/{contractId}/annual-target/confirmation` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target~1confirmation/get`
- **场景前置** `credit-quarter-and-year#annual-confirmed` · `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-9/link/self` · `read.context-performance-contract-94682fe362f4/read.context-performance-contract-94682fe362f4%23get-9/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-write-route-confirm-60166131-ac92-54a2-a-96c8950033478b5cd5437663669bb762e81bbc3e85628046e62944ffa810ca9a"></a>

## 登记季度指标确认

能力卡 [`cap-write-route-confirm-60166131-ac92-54a2-a-96c8950033478b5cd5437663669bb762e81bbc3e85628046e62944ffa810ca9a`](slices/cap-write-route-confirm-60166131-ac92-54a2-a-96c8950033478b5cd5437663669bb762e81bbc3e85628046e62944ffa810ca9a.json)

<a id="cap-write-route-confirm-60166131-ac92-54a2-a-96c8950033478b5cd5437663669bb762e81bbc3e85628046e62944ffa810ca9a--interaction-cc1c6d750d810d47feb7c2434392d5f20f261df94382e11f3671867b5c4dbf56"></a>

### confirmConfirmationQuarterlyTarget

一线销售签发《季度指标确认》，向销售经理确认领下首季签约目标，同时记下对应的申请编号。

- **交互** `interaction-cc1c6d750d810d47feb7c2434392d5f20f261df94382e11f3671867b5c4dbf56`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#quarter-confirmed#discover`
- **关联任务** [`implementation-task-728fa375ffad330bdd0811cc58d9a804607b43cbe85aa77cbe6815907a75d522`](tasks.md#implementation-task-728fa375ffad330bdd0811cc58d9a804607b43cbe85aa77cbe6815907a75d522) · [`implementation-task-47f7d64223bd5516e8f1d01ce06006b03b4da0e9fc67cb83cfed4821a5f1dccb`](tasks.md#implementation-task-47f7d64223bd5516e8f1d01ce06006b03b4da0e9fc67cb83cfed4821a5f1dccb) · [`implementation-task-1449574265490f8cb411504b983fbb2fcbe61597684bdab3a6537c77a4d9beef`](tasks.md#implementation-task-1449574265490f8cb411504b983fbb2fcbe61597684bdab3a6537c77a4d9beef)
- **关联操作** `confirmConfirmationQuarterlyTarget`
- **来源** `story` `credit-quarter-and-year` `#/steps/4` · `implementation` `route.confirm.60166131-ac92-54a2-a968-47d514c7fdd8` `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarterly-target/post` · `acceptance` `["credit-quarter-and-year__http__quarter-confirmed__route.confirm.60166131-ac92-54a2-a968-47d514c7fdd8__auth-unauthenticated","credit-quarter-and-year__http__quarter-confirmed__route.confirm.60166131-ac92-54a2-a968-47d514c7fdd8__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__quarter-confirmed__state-duplicate-singleton","credit-quarter-and-year__neg__quarter-confirmed__state-duplicate-singleton#reject"]`
- **输入责任** `request_id` · `service` · `id` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8` · 来源 `service` · 详情读取 `route.read.60166131-ac92-54a2-a968-47d514c7fdd8`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.id` · 来源 `service` · 详情读取 `route.read.60166131-ac92-54a2-a968-47d514c7fdd8`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.confirmed_at` · 来源 `service` · 详情读取 `route.read.60166131-ac92-54a2-a968-47d514c7fdd8`
- **结果** `accepted` · `60166131-ac92-54a2-a968-47d514c7fdd8.request_id` · 来源 `service` · 详情读取 `route.read.60166131-ac92-54a2-a968-47d514c7fdd8`
- **失败与恢复** `authorization` · `["credit-quarter-and-year__http__quarter-confirmed__route.confirm.60166131-ac92-54a2-a968-47d514c7fdd8__auth-unauthenticated","credit-quarter-and-year__http__quarter-confirmed__route.confirm.60166131-ac92-54a2-a968-47d514c7fdd8__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["credit-quarter-and-year__neg__quarter-confirmed__state-duplicate-singleton","credit-quarter-and-year__neg__quarter-confirmed__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-60166131-ac92-54a2-a-96c8950033478b5cd5437663669bb762e81bbc3e85628046e62944ffa810ca9a--interaction-cc1c6d750d810d47feb7c2434392d5f20f261df94382e11f3671867b5c4dbf56--cfd1fbac987526f273d0496b9fea395844272e98be6b40394c3b7465e35046f4"></a>

#### `credit-quarter-and-year` / `credit-quarter-and-year#quarter-confirmed`

- **故事步骤** `credit-quarter-and-year` · `quarter-confirmed`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationQuarterlyTarget` · `POST /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarterly-target` · `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarterly-target/post`
- **入口资格** 从 `credit-quarter-and-year#quarter-confirmed#discover` 提供的当前关系 `ev:confirm-quarterly-target` 进入
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#quarter-confirmed#discover`
- **资源绑定** `quarterlyTargetRequestId` 来自 `capture_3_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:confirm-achievement`
- **详情读取** `readConfirmationQuarterlyTarget` · `GET /quarterly-target-confirmations/{quarterlyTargetConfirmationId}` · `#/paths/~1quarterly-target-confirmations~1%7BquarterlyTargetConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-01-02T09:00:00Z"` · `service-time` · `$["id"]` = `"credit-quarter-and-year-quarter-confirmed"` · `service-id` · `$["request_id"]` = `"credit-quarter-and-year-quarter"` · `derived`
- **HTTP 义务** `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/identity` · `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/json-equal/%24%5B%22confirmed_at%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/json-equal/%24%5B%22id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/json-equal/%24%5B%22request_id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/link/curies` · `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/link/ev%3Aconfirm-achievement` · `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/link/ev%3Acontract` · `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/link/ev%3Arequest` · `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/link/self` · `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/location` · `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/schema` · `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/status`
- **客户端验收场景** `["interaction-cc1c6d750d810d47feb7c2434392d5f20f261df94382e11f3671867b5c4dbf56","credit-quarter-and-year","credit-quarter-and-year#quarter-confirmed"]` · `story` `credit-quarter-and-year` `#/steps/4` · `implementation` `route.confirm.60166131-ac92-54a2-a968-47d514c7fdd8` `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarterly-target/post` · `acceptance` `["credit-quarter-and-year__http__quarter-confirmed__route.confirm.60166131-ac92-54a2-a968-47d514c7fdd8__auth-unauthenticated","credit-quarter-and-year__http__quarter-confirmed__route.confirm.60166131-ac92-54a2-a968-47d514c7fdd8__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__quarter-confirmed__state-duplicate-singleton","credit-quarter-and-year__neg__quarter-confirmed__state-duplicate-singleton#reject"]` · `acceptance` `["credit-quarter-and-year","credit-quarter-and-year#quarter-confirmed"]`
- **验收步骤** 执行 `confirmConfirmationQuarterlyTarget` → 观察 `client-obligation-49b55186b59aceed8ebc57fc4a60d61c3eaf1648b7f190547ef7911e2591071b`
- **停止条件** `60166131-ac92-54a2-a968-47d514c7fdd8`
- **客户端义务** `client-obligation-49b55186b59aceed8ebc57fc4a60d61c3eaf1648b7f190547ef7911e2591071b` · `f3d051e1-89c9-5d27-929c-aa59a7d6b877` · `after-action` · `request` · `confirmConfirmationQuarterlyTarget` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","request_id"]}` · 来源 HTTP 义务 `credit-quarter-and-year/credit-quarter-and-year%23quarter-confirmed/status`
- **待确认** `confirmed_at`、`id`、`request_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-60166131-ac92-54a2-a-96c8950033478b5cd5437663669bb762e81bbc3e85628046e62944ffa810ca9a--interaction-cc1c6d750d810d47feb7c2434392d5f20f261df94382e11f3671867b5c4dbf56--c1dd0947538a2d09d62e6fba92888e435feb33933495dfa4f1bad95219eed754"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#quarter-confirmed`

- **故事步骤** `credit-quarter-and-year` · `quarter-confirmed`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationQuarterlyTarget` · `POST /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarterly-target` · `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarterly-target/post`
- **入口资格** 从 `credit-quarter-and-year#quarter-confirmed#discover` 提供的当前关系 `ev:confirm-quarterly-target` 进入
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#quarter-confirmed#discover`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:confirm-achievement`
- **详情读取** `readConfirmationQuarterlyTarget` · `GET /quarterly-target-confirmations/{quarterlyTargetConfirmationId}` · `#/paths/~1quarterly-target-confirmations~1%7BquarterlyTargetConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-01-02T09:00:00Z"` · `service-time` · `$["id"]` = `"credit-quarter-and-year-quarter-confirmed"` · `service-id` · `$["request_id"]` = `"credit-quarter-and-year-quarter"` · `derived`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/identity` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/json-equal/%24%5B%22id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/json-equal/%24%5B%22request_id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/link/curies` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/link/ev%3Aconfirm-achievement` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/link/ev%3Acontract` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/link/ev%3Arequest` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/link/self` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/location` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/schema` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/status`
- **客户端验收场景** `["interaction-cc1c6d750d810d47feb7c2434392d5f20f261df94382e11f3671867b5c4dbf56","read.context-performance-contract-94682fe362f4","credit-quarter-and-year#quarter-confirmed"]` · `story` `credit-quarter-and-year` `#/steps/4` · `implementation` `route.confirm.60166131-ac92-54a2-a968-47d514c7fdd8` `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarterly-target/post` · `acceptance` `["credit-quarter-and-year__http__quarter-confirmed__route.confirm.60166131-ac92-54a2-a968-47d514c7fdd8__auth-unauthenticated","credit-quarter-and-year__http__quarter-confirmed__route.confirm.60166131-ac92-54a2-a968-47d514c7fdd8__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__quarter-confirmed__state-duplicate-singleton","credit-quarter-and-year__neg__quarter-confirmed__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-performance-contract-94682fe362f4","credit-quarter-and-year#quarter-confirmed"]`
- **验收步骤** 执行 `confirmConfirmationQuarterlyTarget` → 观察 `client-obligation-311f5bfbceae28e7b62c0b5d65bcad6e94cb006735a85acaa50292cd3f7fda8c`
- **停止条件** `60166131-ac92-54a2-a968-47d514c7fdd8`
- **客户端义务** `client-obligation-311f5bfbceae28e7b62c0b5d65bcad6e94cb006735a85acaa50292cd3f7fda8c` · `f3d051e1-89c9-5d27-929c-aa59a7d6b877` · `after-action` · `request` · `confirmConfirmationQuarterlyTarget` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","request_id"]}` · 来源 HTTP 义务 `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter-confirmed/status`
- **待确认** `confirmed_at`、`id`、`request_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-9c9ffc88-9178-535c-8-0336a9ea961263b089177fce5f6b1d62475c69d7db83833d1b0fdb9c9a4a82a8"></a>

## 登记大客户签约凭证

能力卡 [`cap-write-route-confirm-9c9ffc88-9178-535c-8-0336a9ea961263b089177fce5f6b1d62475c69d7db83833d1b0fdb9c9a4a82a8`](slices/cap-write-route-confirm-9c9ffc88-9178-535c-8-0336a9ea961263b089177fce5f6b1d62475c69d7db83833d1b0fdb9c9a4a82a8.json)

<a id="cap-write-route-confirm-9c9ffc88-9178-535c-8-0336a9ea961263b089177fce5f6b1d62475c69d7db83833d1b0fdb9c9a4a82a8--interaction-972c6003266bc9bba1f68b3f92b26a2471f40ec77bb3f7b7f8601f7271767610"></a>

### confirmConfirmationAchievement

一线销售跟进客户拜访中发现的商机，促成签约后向销售经理登记《大客户签约凭证》。凭证关联首季与年度两份指标申请，并归档对应的确认编号。

- **交互** `interaction-972c6003266bc9bba1f68b3f92b26a2471f40ec77bb3f7b7f8601f7271767610`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#annual-confirmed`
- **关联任务** [`implementation-task-b246ba5315646a4f18808eac760b7256533b9df1fcbb41aa861a2ef343405bb9`](tasks.md#implementation-task-b246ba5315646a4f18808eac760b7256533b9df1fcbb41aa861a2ef343405bb9) · [`implementation-task-eae658087fba3513a38f30980d1086e433efb7dee7c57cacd7dbf444990983b1`](tasks.md#implementation-task-eae658087fba3513a38f30980d1086e433efb7dee7c57cacd7dbf444990983b1) · [`implementation-task-f1e0c04f2db67c65ff64bcee08f63749a69d1392e7fb0891a59edb12919a05f2`](tasks.md#implementation-task-f1e0c04f2db67c65ff64bcee08f63749a69d1392e7fb0891a59edb12919a05f2)
- **关联操作** `confirmConfirmationAchievement`
- **来源** `story` `credit-quarter-and-year` `#/steps/5` · `implementation` `route.confirm.9c9ffc88-9178-535c-8a57-455e218ad34b` `#/paths/~1performance-agreements~1%7BcontractId%7D~1confirmations~1achievements/post` · `acceptance` `["credit-quarter-and-year__http__achieved__route.confirm.9c9ffc88-9178-535c-8a57-455e218ad34b__auth-unauthenticated","credit-quarter-and-year__http__achieved__route.confirm.9c9ffc88-9178-535c-8a57-455e218ad34b__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__achieved__input-missing-required-outcome_id","credit-quarter-and-year__neg__achieved__input-missing-required-outcome_id#reject"]`
- **输入责任** `outcome_id` · `user` · `id` · 可写 · 必填
- **输入责任** `request_ids` · `user` · `list` · 可写 · 必填
- **输入责任** `annual_confirmation_id` · `service` · `id` · 禁填 · 选填 · derived
- **输入责任** `quarter_confirmation_id` · `service` · `id` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b` · 来源 `service` · 详情读取 `route.read.9c9ffc88-9178-535c-8a57-455e218ad34b`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.id` · 来源 `service` · 详情读取 `route.read.9c9ffc88-9178-535c-8a57-455e218ad34b`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.confirmed_at` · 来源 `service` · 详情读取 `route.read.9c9ffc88-9178-535c-8a57-455e218ad34b`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.outcome_id` · 来源 `service` · 详情读取 `route.read.9c9ffc88-9178-535c-8a57-455e218ad34b`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.request_ids` · 来源 `service` · 详情读取 `route.read.9c9ffc88-9178-535c-8a57-455e218ad34b`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.annual_confirmation_id` · 来源 `service` · 详情读取 `route.read.9c9ffc88-9178-535c-8a57-455e218ad34b`
- **结果** `accepted` · `9c9ffc88-9178-535c-8a57-455e218ad34b.quarter_confirmation_id` · 来源 `service` · 详情读取 `route.read.9c9ffc88-9178-535c-8a57-455e218ad34b`
- **失败与恢复** `authorization` · `["credit-quarter-and-year__http__achieved__route.confirm.9c9ffc88-9178-535c-8a57-455e218ad34b__auth-unauthenticated","credit-quarter-and-year__http__achieved__route.confirm.9c9ffc88-9178-535c-8a57-455e218ad34b__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["credit-quarter-and-year__neg__achieved__input-missing-required-outcome_id","credit-quarter-and-year__neg__achieved__input-missing-required-outcome_id#reject"]` · input.missing\_required · 字段 `/outcome_id` · 停止当前操作

<a id="cap-write-route-confirm-9c9ffc88-9178-535c-8-0336a9ea961263b089177fce5f6b1d62475c69d7db83833d1b0fdb9c9a4a82a8--interaction-972c6003266bc9bba1f68b3f92b26a2471f40ec77bb3f7b7f8601f7271767610--f45208de7300e0bdf120dd9a3519d14c9527977088417ecd701d784976bd5c6f"></a>

#### `credit-quarter-and-year` / `credit-quarter-and-year#achieved`

- **故事步骤** `credit-quarter-and-year` · `achieved`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationAchievement` · `POST /performance-agreements/{contractId}/confirmations/achievements` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1confirmations~1achievements/post`
- **入口资格** 从 `credit-quarter-and-year#quarter-confirmed` 提供的当前关系 `ev:confirm-achievement` 进入
- **场景前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#annual-confirmed`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **用例请求值** `outcome_id` = `"key-account-opportunity-001"` · `request_ids` = `["credit-quarter-and-year-quarter","credit-quarter-and-year-annual"]`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream` · `ev:request-quarter-review`
- **详情读取** `readConfirmationAchievement` · `GET /achievements/{achievementId}` · `#/paths/~1achievements~1%7BachievementId%7D/get`
- **可读取的响应事实** `$["annual_confirmation_id"]` = `"credit-quarter-and-year-annual-confirmed"` · `derived` · `$["confirmed_at"]` = `"2026-03-25T09:00:00Z"` · `service-time` · `$["id"]` = `"credit-quarter-and-year-achieved"` · `service-id` · `$["outcome_id"]` = `"key-account-opportunity-001"` · `caller` · `$["quarter_confirmation_id"]` = `"credit-quarter-and-year-quarter-confirmed"` · `derived` · `$["request_ids"]` = `["credit-quarter-and-year-quarter","credit-quarter-and-year-annual"]` · `caller`
- **HTTP 义务** `credit-quarter-and-year/credit-quarter-and-year%23achieved/identity` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/json-equal/%24%5B%22annual_confirmation_id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/json-equal/%24%5B%22confirmed_at%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/json-equal/%24%5B%22id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/json-equal/%24%5B%22outcome_id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/json-equal/%24%5B%22quarter_confirmation_id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/json-equal/%24%5B%22request_ids%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/link/curies` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/link/ev%3Acontract` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/link/ev%3Arequest` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/link/ev%3Arequest-quarter-review` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/link/ev%3Aupstream` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/link/self` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/location` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/schema` · `credit-quarter-and-year/credit-quarter-and-year%23achieved/status`
- **客户端验收场景** `["interaction-972c6003266bc9bba1f68b3f92b26a2471f40ec77bb3f7b7f8601f7271767610","credit-quarter-and-year","credit-quarter-and-year#achieved"]` · `story` `credit-quarter-and-year` `#/steps/5` · `implementation` `route.confirm.9c9ffc88-9178-535c-8a57-455e218ad34b` `#/paths/~1performance-agreements~1%7BcontractId%7D~1confirmations~1achievements/post` · `acceptance` `["credit-quarter-and-year__http__achieved__route.confirm.9c9ffc88-9178-535c-8a57-455e218ad34b__auth-unauthenticated","credit-quarter-and-year__http__achieved__route.confirm.9c9ffc88-9178-535c-8a57-455e218ad34b__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__achieved__input-missing-required-outcome_id","credit-quarter-and-year__neg__achieved__input-missing-required-outcome_id#reject"]` · `acceptance` `["credit-quarter-and-year","credit-quarter-and-year#achieved"]`
- **验收步骤** 提供 `outcome_id` → 提供 `request_ids` → 执行 `confirmConfirmationAchievement` → 观察 `client-obligation-ce3d11aa7c74531da84657a159ae6b587be8d16d4f81df241ebce6fb9384781a`
- **停止条件** `9c9ffc88-9178-535c-8a57-455e218ad34b`
- **客户端义务** `client-obligation-ce3d11aa7c74531da84657a159ae6b587be8d16d4f81df241ebce6fb9384781a` · `f3d051e1-89c9-5d27-929c-aa59a7d6b877` · `after-action` · `request` · `confirmConfirmationAchievement` · `real-client` · 预期 `{"fields":{"outcome_id":"key-account-opportunity-001","request_ids":["credit-quarter-and-year-quarter","credit-quarter-and-year-annual"]},"forbidden":["annual_confirmation_id","confirmed_at","id","quarter_confirmation_id"]}` · 来源 HTTP 义务 `credit-quarter-and-year/credit-quarter-and-year%23achieved/status`
- **待确认** `annual_confirmation_id`、`confirmed_at`、`id`、`outcome_id`、`quarter_confirmation_id`、`request_ids` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-9c9ffc88-9178-535c-8-0336a9ea961263b089177fce5f6b1d62475c69d7db83833d1b0fdb9c9a4a82a8--interaction-972c6003266bc9bba1f68b3f92b26a2471f40ec77bb3f7b7f8601f7271767610--5419655225de8d330fe118644daf42e248191bcdc3bb8bbf355edcbe9a5a366e"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#achieved`

- **故事步骤** `credit-quarter-and-year` · `achieved`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationAchievement` · `POST /performance-agreements/{contractId}/confirmations/achievements` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1confirmations~1achievements/post`
- **入口资格** 从 `credit-quarter-and-year#quarter-confirmed` 提供的当前关系 `ev:confirm-achievement` 进入
- **场景前置** `credit-quarter-and-year#quarter-confirmed` · `credit-quarter-and-year#annual-confirmed`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **用例请求值** `outcome_id` = `"key-account-opportunity-001"` · `request_ids` = `["credit-quarter-and-year-quarter","credit-quarter-and-year-annual"]`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream` · `ev:request-quarter-review`
- **详情读取** `readConfirmationAchievement` · `GET /achievements/{achievementId}` · `#/paths/~1achievements~1%7BachievementId%7D/get`
- **可读取的响应事实** `$["annual_confirmation_id"]` = `"credit-quarter-and-year-annual-confirmed"` · `derived` · `$["confirmed_at"]` = `"2026-03-25T09:00:00Z"` · `service-time` · `$["id"]` = `"credit-quarter-and-year-achieved"` · `service-id` · `$["outcome_id"]` = `"key-account-opportunity-001"` · `caller` · `$["quarter_confirmation_id"]` = `"credit-quarter-and-year-quarter-confirmed"` · `derived` · `$["request_ids"]` = `["credit-quarter-and-year-quarter","credit-quarter-and-year-annual"]` · `caller`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/identity` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/json-equal/%24%5B%22annual_confirmation_id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/json-equal/%24%5B%22id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/json-equal/%24%5B%22outcome_id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/json-equal/%24%5B%22quarter_confirmation_id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/json-equal/%24%5B%22request_ids%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/link/curies` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/link/ev%3Acontract` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/link/ev%3Arequest` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/link/ev%3Arequest-quarter-review` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/link/ev%3Aupstream` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/link/self` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/location` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/schema` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/status`
- **客户端验收场景** `["interaction-972c6003266bc9bba1f68b3f92b26a2471f40ec77bb3f7b7f8601f7271767610","read.context-performance-contract-94682fe362f4","credit-quarter-and-year#achieved"]` · `story` `credit-quarter-and-year` `#/steps/5` · `implementation` `route.confirm.9c9ffc88-9178-535c-8a57-455e218ad34b` `#/paths/~1performance-agreements~1%7BcontractId%7D~1confirmations~1achievements/post` · `acceptance` `["credit-quarter-and-year__http__achieved__route.confirm.9c9ffc88-9178-535c-8a57-455e218ad34b__auth-unauthenticated","credit-quarter-and-year__http__achieved__route.confirm.9c9ffc88-9178-535c-8a57-455e218ad34b__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__achieved__input-missing-required-outcome_id","credit-quarter-and-year__neg__achieved__input-missing-required-outcome_id#reject"]` · `acceptance` `["read.context-performance-contract-94682fe362f4","credit-quarter-and-year#achieved"]`
- **验收步骤** 提供 `outcome_id` → 提供 `request_ids` → 执行 `confirmConfirmationAchievement` → 观察 `client-obligation-fb4971aaafdfd37fdcb75b63e7a3fe3d322ddcfb58dd0ee43c81729d35a7ffa3`
- **停止条件** `9c9ffc88-9178-535c-8a57-455e218ad34b`
- **客户端义务** `client-obligation-fb4971aaafdfd37fdcb75b63e7a3fe3d322ddcfb58dd0ee43c81729d35a7ffa3` · `f3d051e1-89c9-5d27-929c-aa59a7d6b877` · `after-action` · `request` · `confirmConfirmationAchievement` · `real-client` · 预期 `{"fields":{"outcome_id":"key-account-opportunity-001","request_ids":["credit-quarter-and-year-quarter","credit-quarter-and-year-annual"]},"forbidden":["annual_confirmation_id","confirmed_at","id","quarter_confirmation_id"]}` · 来源 HTTP 义务 `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23achieved/status`
- **待确认** `annual_confirmation_id`、`confirmed_at`、`id`、`outcome_id`、`quarter_confirmation_id`、`request_ids` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-b0d1975e-f7b6-5b37-8-b91b946a7d46d528bf619bafa57217db4784b909910ff7824e07d63cdaca6eb5"></a>

## 登记季度复核回执

能力卡 [`cap-write-route-confirm-b0d1975e-f7b6-5b37-8-b91b946a7d46d528bf619bafa57217db4784b909910ff7824e07d63cdaca6eb5`](slices/cap-write-route-confirm-b0d1975e-f7b6-5b37-8-b91b946a7d46d528bf619bafa57217db4784b909910ff7824e07d63cdaca6eb5.json)

<a id="cap-write-route-confirm-b0d1975e-f7b6-5b37-8-b91b946a7d46d528bf619bafa57217db4784b909910ff7824e07d63cdaca6eb5--interaction-aa747686ddc25a38a544763d38b74b8489b9031ab6614b28df0dca06aa9dc19f"></a>

### confirmConfirmationQuarterReview

销售经理核验签约凭证的商机编号和季度归属，向一线销售签发《季度复核回执》。回执记载本次核验的签约凭证编号。

- **交互** `interaction-aa747686ddc25a38a544763d38b74b8489b9031ab6614b28df0dca06aa9dc19f`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#reviewed#discover`
- **关联任务** [`implementation-task-534d4612f3628e70064c77bace9f46b05ec889b0c98c367256b42762600f09cc`](tasks.md#implementation-task-534d4612f3628e70064c77bace9f46b05ec889b0c98c367256b42762600f09cc) · [`implementation-task-f10f62e050ba1d882fb66859a1323482a65aa3440442fb70e20c850d8e4640ff`](tasks.md#implementation-task-f10f62e050ba1d882fb66859a1323482a65aa3440442fb70e20c850d8e4640ff) · [`implementation-task-f6c1518e97706f7287802feb25ad109ecbefcb9c4eb0114b033f28afba3a83f5`](tasks.md#implementation-task-f6c1518e97706f7287802feb25ad109ecbefcb9c4eb0114b033f28afba3a83f5)
- **关联操作** `confirmConfirmationQuarterReview`
- **来源** `story` `credit-quarter-and-year` `#/steps/7` · `implementation` `route.confirm.b0d1975e-f7b6-5b37-8029-887fda4d2ea3` `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D~1confirmation/post` · `acceptance` `["credit-quarter-and-year__http__reviewed__route.confirm.b0d1975e-f7b6-5b37-8029-887fda4d2ea3__auth-unauthenticated","credit-quarter-and-year__http__reviewed__route.confirm.b0d1975e-f7b6-5b37-8029-887fda4d2ea3__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__reviewed__state-duplicate-singleton","credit-quarter-and-year__neg__reviewed__state-duplicate-singleton#reject"]`
- **输入责任** `achievement_id` · `service` · `id` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3` · 来源 `service` · 详情读取 `route.read.b0d1975e-f7b6-5b37-8029-887fda4d2ea3`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.id` · 来源 `service` · 详情读取 `route.read.b0d1975e-f7b6-5b37-8029-887fda4d2ea3`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.confirmed_at` · 来源 `service` · 详情读取 `route.read.b0d1975e-f7b6-5b37-8029-887fda4d2ea3`
- **结果** `accepted` · `b0d1975e-f7b6-5b37-8029-887fda4d2ea3.achievement_id` · 来源 `service` · 详情读取 `route.read.b0d1975e-f7b6-5b37-8029-887fda4d2ea3`
- **失败与恢复** `authorization` · `["credit-quarter-and-year__http__reviewed__route.confirm.b0d1975e-f7b6-5b37-8029-887fda4d2ea3__auth-unauthenticated","credit-quarter-and-year__http__reviewed__route.confirm.b0d1975e-f7b6-5b37-8029-887fda4d2ea3__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["credit-quarter-and-year__neg__reviewed__state-duplicate-singleton","credit-quarter-and-year__neg__reviewed__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-b0d1975e-f7b6-5b37-8-b91b946a7d46d528bf619bafa57217db4784b909910ff7824e07d63cdaca6eb5--interaction-aa747686ddc25a38a544763d38b74b8489b9031ab6614b28df0dca06aa9dc19f--c18397bdfd7f515476bbd621e3168b5ee60e42e35e63bebe207358fac965cbcc"></a>

#### `credit-quarter-and-year` / `credit-quarter-and-year#reviewed`

- **故事步骤** `credit-quarter-and-year` · `reviewed`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `confirmConfirmationQuarterReview` · `POST /quarter-review-requests/{quarterReviewRequestId}/confirmation` · `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D~1confirmation/post`
- **入口资格** 从 `credit-quarter-and-year#reviewed#discover` 提供的当前关系 `ev:confirm-quarter-review` 进入
- **场景前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#reviewed#discover`
- **资源绑定** `quarterReviewRequestId` 来自 `capture_10_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:confirm-quarter-lock`
- **详情读取** `readConfirmationQuarterReview` · `GET /quarter-review-confirmations/{quarterReviewConfirmationId}` · `#/paths/~1quarter-review-confirmations~1%7BquarterReviewConfirmationId%7D/get`
- **可读取的响应事实** `$["achievement_id"]` = `"credit-quarter-and-year-achieved"` · `derived` · `$["confirmed_at"]` = `"2026-03-29T09:00:00Z"` · `service-time` · `$["id"]` = `"credit-quarter-and-year-reviewed"` · `service-id`
- **HTTP 义务** `credit-quarter-and-year/credit-quarter-and-year%23reviewed/identity` · `credit-quarter-and-year/credit-quarter-and-year%23reviewed/json-equal/%24%5B%22achievement_id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23reviewed/json-equal/%24%5B%22confirmed_at%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23reviewed/json-equal/%24%5B%22id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23reviewed/link/curies` · `credit-quarter-and-year/credit-quarter-and-year%23reviewed/link/ev%3Aconfirm-quarter-lock` · `credit-quarter-and-year/credit-quarter-and-year%23reviewed/link/ev%3Acontract` · `credit-quarter-and-year/credit-quarter-and-year%23reviewed/link/ev%3Arequest` · `credit-quarter-and-year/credit-quarter-and-year%23reviewed/link/self` · `credit-quarter-and-year/credit-quarter-and-year%23reviewed/location` · `credit-quarter-and-year/credit-quarter-and-year%23reviewed/schema` · `credit-quarter-and-year/credit-quarter-and-year%23reviewed/status`
- **客户端验收场景** `["interaction-aa747686ddc25a38a544763d38b74b8489b9031ab6614b28df0dca06aa9dc19f","credit-quarter-and-year","credit-quarter-and-year#reviewed"]` · `story` `credit-quarter-and-year` `#/steps/7` · `implementation` `route.confirm.b0d1975e-f7b6-5b37-8029-887fda4d2ea3` `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D~1confirmation/post` · `acceptance` `["credit-quarter-and-year__http__reviewed__route.confirm.b0d1975e-f7b6-5b37-8029-887fda4d2ea3__auth-unauthenticated","credit-quarter-and-year__http__reviewed__route.confirm.b0d1975e-f7b6-5b37-8029-887fda4d2ea3__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__reviewed__state-duplicate-singleton","credit-quarter-and-year__neg__reviewed__state-duplicate-singleton#reject"]` · `acceptance` `["credit-quarter-and-year","credit-quarter-and-year#reviewed"]`
- **验收步骤** 执行 `confirmConfirmationQuarterReview` → 观察 `client-obligation-03664c164901292bcb1d01c96536f774df7c1ea9d801c08153e114b9f8b20b46`
- **停止条件** `b0d1975e-f7b6-5b37-8029-887fda4d2ea3`
- **客户端义务** `client-obligation-03664c164901292bcb1d01c96536f774df7c1ea9d801c08153e114b9f8b20b46` · `f5cc0474-23e9-582d-92ba-5c00167d61ef` · `after-action` · `request` · `confirmConfirmationQuarterReview` · `real-client` · 预期 `{"fields":{},"forbidden":["achievement_id","confirmed_at","id"]}` · 来源 HTTP 义务 `credit-quarter-and-year/credit-quarter-and-year%23reviewed/status`
- **待确认** `achievement_id`、`confirmed_at`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-b0d1975e-f7b6-5b37-8-b91b946a7d46d528bf619bafa57217db4784b909910ff7824e07d63cdaca6eb5--interaction-aa747686ddc25a38a544763d38b74b8489b9031ab6614b28df0dca06aa9dc19f--b3f61a649f913e419b8c36119bd96494deaeb52622dd6f96181964113263de45"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#reviewed`

- **故事步骤** `credit-quarter-and-year` · `reviewed`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `confirmConfirmationQuarterReview` · `POST /quarter-review-requests/{quarterReviewRequestId}/confirmation` · `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D~1confirmation/post`
- **入口资格** 从 `credit-quarter-and-year#reviewed#discover` 提供的当前关系 `ev:confirm-quarter-review` 进入
- **场景前置** `credit-quarter-and-year#review` · `credit-quarter-and-year#reviewed#discover`
- **资源绑定** `quarterReviewRequestId` 来自 `credit-quarter-and-year_capture_10_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:confirm-quarter-lock`
- **详情读取** `readConfirmationQuarterReview` · `GET /quarter-review-confirmations/{quarterReviewConfirmationId}` · `#/paths/~1quarter-review-confirmations~1%7BquarterReviewConfirmationId%7D/get`
- **可读取的响应事实** `$["achievement_id"]` = `"credit-quarter-and-year-achieved"` · `derived` · `$["confirmed_at"]` = `"2026-03-29T09:00:00Z"` · `service-time` · `$["id"]` = `"credit-quarter-and-year-reviewed"` · `service-id`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/identity` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/json-equal/%24%5B%22achievement_id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/json-equal/%24%5B%22id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/link/curies` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/link/ev%3Aconfirm-quarter-lock` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/link/ev%3Acontract` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/link/ev%3Arequest` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/link/self` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/location` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/schema` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/status`
- **客户端验收场景** `["interaction-aa747686ddc25a38a544763d38b74b8489b9031ab6614b28df0dca06aa9dc19f","read.context-performance-contract-94682fe362f4","credit-quarter-and-year#reviewed"]` · `story` `credit-quarter-and-year` `#/steps/7` · `implementation` `route.confirm.b0d1975e-f7b6-5b37-8029-887fda4d2ea3` `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D~1confirmation/post` · `acceptance` `["credit-quarter-and-year__http__reviewed__route.confirm.b0d1975e-f7b6-5b37-8029-887fda4d2ea3__auth-unauthenticated","credit-quarter-and-year__http__reviewed__route.confirm.b0d1975e-f7b6-5b37-8029-887fda4d2ea3__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__reviewed__state-duplicate-singleton","credit-quarter-and-year__neg__reviewed__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-performance-contract-94682fe362f4","credit-quarter-and-year#reviewed"]`
- **验收步骤** 执行 `confirmConfirmationQuarterReview` → 观察 `client-obligation-3910460784154fad6ad3b7afd2318317e98e4ded90a029c510645ac87b2a6e31`
- **停止条件** `b0d1975e-f7b6-5b37-8029-887fda4d2ea3`
- **客户端义务** `client-obligation-3910460784154fad6ad3b7afd2318317e98e4ded90a029c510645ac87b2a6e31` · `f5cc0474-23e9-582d-92ba-5c00167d61ef` · `after-action` · `request` · `confirmConfirmationQuarterReview` · `real-client` · 预期 `{"fields":{},"forbidden":["achievement_id","confirmed_at","id"]}` · 来源 HTTP 义务 `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23reviewed/status`
- **待确认** `achievement_id`、`confirmed_at`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-b1d8609e-b088-5f32-b-782ba208a47fed2c9cc1361b50fffe98ea130e53b8194edd67c79d2d963cc41e"></a>

## 登记季度锁账回执

能力卡 [`cap-write-route-confirm-b1d8609e-b088-5f32-b-782ba208a47fed2c9cc1361b50fffe98ea130e53b8194edd67c79d2d963cc41e`](slices/cap-write-route-confirm-b1d8609e-b088-5f32-b-782ba208a47fed2c9cc1361b50fffe98ea130e53b8194edd67c79d2d963cc41e.json)

<a id="cap-write-route-confirm-b1d8609e-b088-5f32-b-782ba208a47fed2c9cc1361b50fffe98ea130e53b8194edd67c79d2d963cc41e--interaction-754676d7005e766693efabc004ea8c4e5ae25378d95ceba6eaed11424243ff93"></a>

### confirmConfirmationQuarterLock

一线销售凭首季《季度指标申请》和经理签发的《季度复核回执》确认锁账。《季度锁账回执》记载所依据的复核编号；年度指标仍可追溯这笔签约。

- **交互** `interaction-754676d7005e766693efabc004ea8c4e5ae25378d95ceba6eaed11424243ff93`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#lock#discover`
- **关联任务** [`implementation-task-50f463e7cfaf477756a16780e0d5aea26d7dd2ced472a52eec5be3cf8bafcc5b`](tasks.md#implementation-task-50f463e7cfaf477756a16780e0d5aea26d7dd2ced472a52eec5be3cf8bafcc5b) · [`implementation-task-09c6a0653e8d00791c3dedea9884a78fdbf28ba44ed86dbaf228983b1e8c066d`](tasks.md#implementation-task-09c6a0653e8d00791c3dedea9884a78fdbf28ba44ed86dbaf228983b1e8c066d) · [`implementation-task-f3f3095a20695582a2a528c75dc1e9c0f57b1ff1a7c0d13ee209b8971a14d19d`](tasks.md#implementation-task-f3f3095a20695582a2a528c75dc1e9c0f57b1ff1a7c0d13ee209b8971a14d19d)
- **关联操作** `confirmConfirmationQuarterLock`
- **来源** `story` `credit-quarter-and-year` `#/steps/8` · `implementation` `route.confirm.b1d8609e-b088-5f32-b71c-17d8cdb739bf` `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarter-lock/post` · `acceptance` `["rule__rule.review-before-lock__unreviewed-lock","rule__rule.review-before-lock__unreviewed-lock#reject"]` · `acceptance` `["credit-quarter-and-year__http__lock__route.confirm.b1d8609e-b088-5f32-b71c-17d8cdb739bf__auth-unauthenticated","credit-quarter-and-year__http__lock__route.confirm.b1d8609e-b088-5f32-b71c-17d8cdb739bf__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__lock__state-duplicate-singleton","credit-quarter-and-year__neg__lock__state-duplicate-singleton#reject"]`
- **输入责任** `review_id` · `service` · `id` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf` · 来源 `service` · 详情读取 `route.read.b1d8609e-b088-5f32-b71c-17d8cdb739bf`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.id` · 来源 `service` · 详情读取 `route.read.b1d8609e-b088-5f32-b71c-17d8cdb739bf`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.confirmed_at` · 来源 `service` · 详情读取 `route.read.b1d8609e-b088-5f32-b71c-17d8cdb739bf`
- **结果** `accepted` · `b1d8609e-b088-5f32-b71c-17d8cdb739bf.review_id` · 来源 `service` · 详情读取 `route.read.b1d8609e-b088-5f32-b71c-17d8cdb739bf`
- **失败与恢复** `conflict` · `["rule__rule.review-before-lock__unreviewed-lock","rule__rule.review-before-lock__unreviewed-lock#reject"]` · rule.review-before-lock · 停止当前操作
- **失败与恢复** `authorization` · `["credit-quarter-and-year__http__lock__route.confirm.b1d8609e-b088-5f32-b71c-17d8cdb739bf__auth-unauthenticated","credit-quarter-and-year__http__lock__route.confirm.b1d8609e-b088-5f32-b71c-17d8cdb739bf__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["credit-quarter-and-year__neg__lock__state-duplicate-singleton","credit-quarter-and-year__neg__lock__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-b1d8609e-b088-5f32-b-782ba208a47fed2c9cc1361b50fffe98ea130e53b8194edd67c79d2d963cc41e--interaction-754676d7005e766693efabc004ea8c4e5ae25378d95ceba6eaed11424243ff93--bd0ce94b23ac94d5c34ee4cf887057427e1e736079fa694977b62826e1be93bd"></a>

#### `credit-quarter-and-year` / `credit-quarter-and-year#lock`

- **故事步骤** `credit-quarter-and-year` · `lock`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationQuarterLock` · `POST /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarter-lock` · `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarter-lock/post`
- **入口资格** 从 `credit-quarter-and-year#lock#discover` 提供的当前关系 `ev:confirm-quarter-lock` 进入
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#lock#discover`
- **资源绑定** `quarterlyTargetRequestId` 来自 `capture_3_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream`
- **详情读取** `readConfirmationQuarterLock` · `GET /quarter-locks/{quarterLockId}` · `#/paths/~1quarter-locks~1%7BquarterLockId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-03-30T09:00:00Z"` · `service-time` · `$["id"]` = `"credit-quarter-and-year-lock"` · `service-id` · `$["review_id"]` = `"credit-quarter-and-year-reviewed"` · `derived`
- **HTTP 义务** `credit-quarter-and-year/credit-quarter-and-year%23lock/identity` · `credit-quarter-and-year/credit-quarter-and-year%23lock/json-equal/%24%5B%22confirmed_at%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23lock/json-equal/%24%5B%22id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23lock/json-equal/%24%5B%22review_id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23lock/link/curies` · `credit-quarter-and-year/credit-quarter-and-year%23lock/link/ev%3Acontract` · `credit-quarter-and-year/credit-quarter-and-year%23lock/link/ev%3Arequest` · `credit-quarter-and-year/credit-quarter-and-year%23lock/link/ev%3Aupstream` · `credit-quarter-and-year/credit-quarter-and-year%23lock/link/self` · `credit-quarter-and-year/credit-quarter-and-year%23lock/location` · `credit-quarter-and-year/credit-quarter-and-year%23lock/schema` · `credit-quarter-and-year/credit-quarter-and-year%23lock/status`
- **客户端验收场景** `["interaction-754676d7005e766693efabc004ea8c4e5ae25378d95ceba6eaed11424243ff93","credit-quarter-and-year","credit-quarter-and-year#lock"]` · `story` `credit-quarter-and-year` `#/steps/8` · `implementation` `route.confirm.b1d8609e-b088-5f32-b71c-17d8cdb739bf` `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarter-lock/post` · `acceptance` `["rule__rule.review-before-lock__unreviewed-lock","rule__rule.review-before-lock__unreviewed-lock#reject"]` · `acceptance` `["credit-quarter-and-year__http__lock__route.confirm.b1d8609e-b088-5f32-b71c-17d8cdb739bf__auth-unauthenticated","credit-quarter-and-year__http__lock__route.confirm.b1d8609e-b088-5f32-b71c-17d8cdb739bf__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__lock__state-duplicate-singleton","credit-quarter-and-year__neg__lock__state-duplicate-singleton#reject"]` · `acceptance` `["credit-quarter-and-year","credit-quarter-and-year#lock"]`
- **验收步骤** 执行 `confirmConfirmationQuarterLock` → 观察 `client-obligation-756b4442162eef6670d9e4b6cd38e52dc3cbcdffc8aa7f3fae874408a5b8a3ad`
- **停止条件** `b1d8609e-b088-5f32-b71c-17d8cdb739bf`
- **客户端义务** `client-obligation-756b4442162eef6670d9e4b6cd38e52dc3cbcdffc8aa7f3fae874408a5b8a3ad` · `f3d051e1-89c9-5d27-929c-aa59a7d6b877` · `after-action` · `request` · `confirmConfirmationQuarterLock` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","review_id"]}` · 来源 HTTP 义务 `credit-quarter-and-year/credit-quarter-and-year%23lock/status`
- **待确认** `confirmed_at`、`id`、`review_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-b1d8609e-b088-5f32-b-782ba208a47fed2c9cc1361b50fffe98ea130e53b8194edd67c79d2d963cc41e--interaction-754676d7005e766693efabc004ea8c4e5ae25378d95ceba6eaed11424243ff93--656cb8b8b61fcb4229d25150b2bd578addc5a47cfba3c7fd331659f626594a41"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#lock`

- **故事步骤** `credit-quarter-and-year` · `lock`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationQuarterLock` · `POST /quarterly-target-requests/{quarterlyTargetRequestId}/confirmation/quarter-lock` · `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarter-lock/post`
- **入口资格** 从 `credit-quarter-and-year#lock#discover` 提供的当前关系 `ev:confirm-quarter-lock` 进入
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#reviewed` · `credit-quarter-and-year#lock#discover`
- **资源绑定** `quarterlyTargetRequestId` 来自 `credit-quarter-and-year_capture_3_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream`
- **详情读取** `readConfirmationQuarterLock` · `GET /quarter-locks/{quarterLockId}` · `#/paths/~1quarter-locks~1%7BquarterLockId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-03-30T09:00:00Z"` · `service-time` · `$["id"]` = `"credit-quarter-and-year-lock"` · `service-id` · `$["review_id"]` = `"credit-quarter-and-year-reviewed"` · `derived`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/identity` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/json-equal/%24%5B%22id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/json-equal/%24%5B%22review_id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/link/curies` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/link/ev%3Acontract` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/link/ev%3Arequest` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/link/ev%3Aupstream` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/link/self` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/location` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/schema` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/status`
- **客户端验收场景** `["interaction-754676d7005e766693efabc004ea8c4e5ae25378d95ceba6eaed11424243ff93","read.context-performance-contract-94682fe362f4","credit-quarter-and-year#lock"]` · `story` `credit-quarter-and-year` `#/steps/8` · `implementation` `route.confirm.b1d8609e-b088-5f32-b71c-17d8cdb739bf` `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D~1confirmation~1quarter-lock/post` · `acceptance` `["rule__rule.review-before-lock__unreviewed-lock","rule__rule.review-before-lock__unreviewed-lock#reject"]` · `acceptance` `["credit-quarter-and-year__http__lock__route.confirm.b1d8609e-b088-5f32-b71c-17d8cdb739bf__auth-unauthenticated","credit-quarter-and-year__http__lock__route.confirm.b1d8609e-b088-5f32-b71c-17d8cdb739bf__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__lock__state-duplicate-singleton","credit-quarter-and-year__neg__lock__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-performance-contract-94682fe362f4","credit-quarter-and-year#lock"]`
- **验收步骤** 执行 `confirmConfirmationQuarterLock` → 观察 `client-obligation-177b3c8e8eec4abe50660f113f2e723d7126c2dbc05077b0d4b151f1edb7cf53`
- **停止条件** `b1d8609e-b088-5f32-b71c-17d8cdb739bf`
- **客户端义务** `client-obligation-177b3c8e8eec4abe50660f113f2e723d7126c2dbc05077b0d4b151f1edb7cf53` · `f3d051e1-89c9-5d27-929c-aa59a7d6b877` · `after-action` · `request` · `confirmConfirmationQuarterLock` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","review_id"]}` · 来源 HTTP 义务 `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23lock/status`
- **待确认** `confirmed_at`、`id`、`review_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-fed64d3b-b48c-5e9c-8-453fca19527cc616b846236db40150244f0680609c76b29f15adeee1499f9a7a"></a>

## 登记年度指标确认

能力卡 [`cap-write-route-confirm-fed64d3b-b48c-5e9c-8-453fca19527cc616b846236db40150244f0680609c76b29f15adeee1499f9a7a`](slices/cap-write-route-confirm-fed64d3b-b48c-5e9c-8-453fca19527cc616b846236db40150244f0680609c76b29f15adeee1499f9a7a.json)

<a id="cap-write-route-confirm-fed64d3b-b48c-5e9c-8-453fca19527cc616b846236db40150244f0680609c76b29f15adeee1499f9a7a--interaction-9cb383e7811a9dd5a4d71534218bfa8bd0206d6da4bd82904c83eb9f20bddc39"></a>

### confirmConfirmationAnnualTarget

一线销售签发《年度指标确认》，向销售经理确认领下全年签约目标，同时记下对应的申请编号。

- **交互** `interaction-9cb383e7811a9dd5a4d71534218bfa8bd0206d6da4bd82904c83eb9f20bddc39`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#annual-confirmed#discover`
- **关联任务** [`implementation-task-60fdeebca17373ca1438267a228900338cf3ff608999077df6ee913209fca605`](tasks.md#implementation-task-60fdeebca17373ca1438267a228900338cf3ff608999077df6ee913209fca605) · [`implementation-task-c047f43b1c64dcf7b9f151b477c5b3322d0c15822e2c4d57d4bb180379ddf3bf`](tasks.md#implementation-task-c047f43b1c64dcf7b9f151b477c5b3322d0c15822e2c4d57d4bb180379ddf3bf) · [`implementation-task-b00ebc8ef4c00267aa3aae4c688be10db81685c2dc544226928300b79d248685`](tasks.md#implementation-task-b00ebc8ef4c00267aa3aae4c688be10db81685c2dc544226928300b79d248685)
- **关联操作** `confirmConfirmationAnnualTarget`
- **来源** `story` `credit-quarter-and-year` `#/steps/3` · `implementation` `route.confirm.fed64d3b-b48c-5e9c-8b95-7383e0981360` `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target~1confirmation/post` · `acceptance` `["credit-quarter-and-year__http__annual-confirmed__route.confirm.fed64d3b-b48c-5e9c-8b95-7383e0981360__auth-unauthenticated","credit-quarter-and-year__http__annual-confirmed__route.confirm.fed64d3b-b48c-5e9c-8b95-7383e0981360__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__annual-confirmed__state-duplicate-singleton","credit-quarter-and-year__neg__annual-confirmed__state-duplicate-singleton#reject"]`
- **输入责任** `request_id` · `service` · `id` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360` · 来源 `service` · 详情读取 `route.read.fed64d3b-b48c-5e9c-8b95-7383e0981360`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.id` · 来源 `service` · 详情读取 `route.read.fed64d3b-b48c-5e9c-8b95-7383e0981360`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.confirmed_at` · 来源 `service` · 详情读取 `route.read.fed64d3b-b48c-5e9c-8b95-7383e0981360`
- **结果** `accepted` · `fed64d3b-b48c-5e9c-8b95-7383e0981360.request_id` · 来源 `service` · 详情读取 `route.read.fed64d3b-b48c-5e9c-8b95-7383e0981360`
- **失败与恢复** `authorization` · `["credit-quarter-and-year__http__annual-confirmed__route.confirm.fed64d3b-b48c-5e9c-8b95-7383e0981360__auth-unauthenticated","credit-quarter-and-year__http__annual-confirmed__route.confirm.fed64d3b-b48c-5e9c-8b95-7383e0981360__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["credit-quarter-and-year__neg__annual-confirmed__state-duplicate-singleton","credit-quarter-and-year__neg__annual-confirmed__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-fed64d3b-b48c-5e9c-8-453fca19527cc616b846236db40150244f0680609c76b29f15adeee1499f9a7a--interaction-9cb383e7811a9dd5a4d71534218bfa8bd0206d6da4bd82904c83eb9f20bddc39--7b3abbacb2b439a5890eabe4b6db94ec82d5c0badee21092934fbd848d9202a9"></a>

#### `credit-quarter-and-year` / `credit-quarter-and-year#annual-confirmed`

- **故事步骤** `credit-quarter-and-year` · `annual-confirmed`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationAnnualTarget` · `POST /performance-agreements/{contractId}/annual-target/confirmation` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target~1confirmation/post`
- **入口资格** 从 `credit-quarter-and-year#annual-confirmed#discover` 提供的当前关系 `ev:confirm-annual-target` 进入
- **场景前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#annual-confirmed#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:confirm-achievement`
- **详情读取** `readConfirmationAnnualTarget` · `GET /annual-target-confirmations/{annualTargetConfirmationId}` · `#/paths/~1annual-target-confirmations~1%7BannualTargetConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-01-02T09:00:00Z"` · `service-time` · `$["id"]` = `"credit-quarter-and-year-annual-confirmed"` · `service-id` · `$["request_id"]` = `"credit-quarter-and-year-annual"` · `derived`
- **HTTP 义务** `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/identity` · `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/json-equal/%24%5B%22confirmed_at%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/json-equal/%24%5B%22id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/json-equal/%24%5B%22request_id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/link/curies` · `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/link/ev%3Aconfirm-achievement` · `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/link/ev%3Acontract` · `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/link/ev%3Arequest` · `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/link/self` · `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/location` · `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/schema` · `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/status`
- **客户端验收场景** `["interaction-9cb383e7811a9dd5a4d71534218bfa8bd0206d6da4bd82904c83eb9f20bddc39","credit-quarter-and-year","credit-quarter-and-year#annual-confirmed"]` · `story` `credit-quarter-and-year` `#/steps/3` · `implementation` `route.confirm.fed64d3b-b48c-5e9c-8b95-7383e0981360` `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target~1confirmation/post` · `acceptance` `["credit-quarter-and-year__http__annual-confirmed__route.confirm.fed64d3b-b48c-5e9c-8b95-7383e0981360__auth-unauthenticated","credit-quarter-and-year__http__annual-confirmed__route.confirm.fed64d3b-b48c-5e9c-8b95-7383e0981360__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__annual-confirmed__state-duplicate-singleton","credit-quarter-and-year__neg__annual-confirmed__state-duplicate-singleton#reject"]` · `acceptance` `["credit-quarter-and-year","credit-quarter-and-year#annual-confirmed"]`
- **验收步骤** 执行 `confirmConfirmationAnnualTarget` → 观察 `client-obligation-abbf6f01bd8ece040ffbfba0b4f6a90484cac7605899c7337fff8e2790b801bf`
- **停止条件** `fed64d3b-b48c-5e9c-8b95-7383e0981360`
- **客户端义务** `client-obligation-abbf6f01bd8ece040ffbfba0b4f6a90484cac7605899c7337fff8e2790b801bf` · `f3d051e1-89c9-5d27-929c-aa59a7d6b877` · `after-action` · `request` · `confirmConfirmationAnnualTarget` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","request_id"]}` · 来源 HTTP 义务 `credit-quarter-and-year/credit-quarter-and-year%23annual-confirmed/status`
- **待确认** `confirmed_at`、`id`、`request_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-fed64d3b-b48c-5e9c-8-453fca19527cc616b846236db40150244f0680609c76b29f15adeee1499f9a7a--interaction-9cb383e7811a9dd5a4d71534218bfa8bd0206d6da4bd82904c83eb9f20bddc39--d6765fa81897598113e83902863591ef53b935a3a765847caf288ba40163efca"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#annual-confirmed`

- **故事步骤** `credit-quarter-and-year` · `annual-confirmed`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `confirmConfirmationAnnualTarget` · `POST /performance-agreements/{contractId}/annual-target/confirmation` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target~1confirmation/post`
- **入口资格** 从 `credit-quarter-and-year#annual-confirmed#discover` 提供的当前关系 `ev:confirm-annual-target` 进入
- **场景前置** `credit-quarter-and-year#annual` · `credit-quarter-and-year#annual-confirmed#discover`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:confirm-achievement`
- **详情读取** `readConfirmationAnnualTarget` · `GET /annual-target-confirmations/{annualTargetConfirmationId}` · `#/paths/~1annual-target-confirmations~1%7BannualTargetConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-01-02T09:00:00Z"` · `service-time` · `$["id"]` = `"credit-quarter-and-year-annual-confirmed"` · `service-id` · `$["request_id"]` = `"credit-quarter-and-year-annual"` · `derived`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/identity` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/json-equal/%24%5B%22id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/json-equal/%24%5B%22request_id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/link/curies` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/link/ev%3Aconfirm-achievement` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/link/ev%3Acontract` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/link/ev%3Arequest` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/link/self` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/location` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/schema` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/status`
- **客户端验收场景** `["interaction-9cb383e7811a9dd5a4d71534218bfa8bd0206d6da4bd82904c83eb9f20bddc39","read.context-performance-contract-94682fe362f4","credit-quarter-and-year#annual-confirmed"]` · `story` `credit-quarter-and-year` `#/steps/3` · `implementation` `route.confirm.fed64d3b-b48c-5e9c-8b95-7383e0981360` `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target~1confirmation/post` · `acceptance` `["credit-quarter-and-year__http__annual-confirmed__route.confirm.fed64d3b-b48c-5e9c-8b95-7383e0981360__auth-unauthenticated","credit-quarter-and-year__http__annual-confirmed__route.confirm.fed64d3b-b48c-5e9c-8b95-7383e0981360__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__annual-confirmed__state-duplicate-singleton","credit-quarter-and-year__neg__annual-confirmed__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-performance-contract-94682fe362f4","credit-quarter-and-year#annual-confirmed"]`
- **验收步骤** 执行 `confirmConfirmationAnnualTarget` → 观察 `client-obligation-6ef20582294cb6786d44efa56f75e1c9ccf021380d4d9a6249053fe407c107dd`
- **停止条件** `fed64d3b-b48c-5e9c-8b95-7383e0981360`
- **客户端义务** `client-obligation-6ef20582294cb6786d44efa56f75e1c9ccf021380d4d9a6249053fe407c107dd` · `f3d051e1-89c9-5d27-929c-aa59a7d6b877` · `after-action` · `request` · `confirmConfirmationAnnualTarget` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","request_id"]}` · 来源 HTTP 义务 `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual-confirmed/status`
- **待确认** `confirmed_at`、`id`、`request_id` 的界面展示要求尚未声明。

<a id="cap-write-route-request-1b3d9a74-e6a5-5817-b-d665236606dc8acf203799b3d4d0895c9c137baebf246674d4835e2c9eb6ab8b"></a>

## 发起季度指标申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-1b3d9a74-e6a5-5817-b-d665236606dc8acf203799b3d4d0895c9c137baebf246674d4835e2c9eb6ab8b`](slices/cap-write-route-request-1b3d9a74-e6a5-5817-b-d665236606dc8acf203799b3d4d0895c9c137baebf246674d4835e2c9eb6ab8b.json)

<a id="cap-write-route-request-1b3d9a74-e6a5-5817-b-d665236606dc8acf203799b3d4d0895c9c137baebf246674d4835e2c9eb6ab8b--interaction-a11a9feb2db9c6ea0f749215934ea96fb3c3cb55f2cafaff594444449d6eea78"></a>

### requestRequestQuarterlyTarget

销售经理向一线销售下达《季度指标申请》：首季至少完成并登记一笔大客户签约，截止时间为 3 月 31 日 23:59（UTC）。

- **交互** `interaction-a11a9feb2db9c6ea0f749215934ea96fb3c3cb55f2cafaff594444449d6eea78`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-a38efad5a5558b666c8d85fa5a64d03e5289c7c9020d6eabe524ffc30d22044e`](tasks.md#implementation-task-a38efad5a5558b666c8d85fa5a64d03e5289c7c9020d6eabe524ffc30d22044e) · [`implementation-task-b301894a8886394fbbb1dc9157d1d43bc447bbf705c08fe6b6846216df3255f4`](tasks.md#implementation-task-b301894a8886394fbbb1dc9157d1d43bc447bbf705c08fe6b6846216df3255f4) · [`implementation-task-610f3a6f88696be82c59fedb7589835140c9c94f4c7bc31d36bf44ce6ca8f882`](tasks.md#implementation-task-610f3a6f88696be82c59fedb7589835140c9c94f4c7bc31d36bf44ce6ca8f882)
- **关联操作** `requestRequestQuarterlyTarget`
- **来源** `story` `credit-quarter-and-year` `#/steps/2` · `implementation` `route.request.1b3d9a74-e6a5-5817-bc97-ea16691e706b` `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarterly-targets/post` · `acceptance` `["credit-quarter-and-year__http__quarter__route.request.1b3d9a74-e6a5-5817-bc97-ea16691e706b__auth-unauthenticated","credit-quarter-and-year__http__quarter__route.request.1b3d9a74-e6a5-5817-bc97-ea16691e706b__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__quarter__input-missing-required-quarter","credit-quarter-and-year__neg__quarter__input-missing-required-quarter#reject"]`
- **输入责任** `quarter` · `user` · `int` · 可写 · 必填
- **输入责任** `required_count` · `user` · `int` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b` · 来源 `service` · 详情读取 `route.read.1b3d9a74-e6a5-5817-bc97-ea16691e706b`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.id` · 来源 `service` · 详情读取 `route.read.1b3d9a74-e6a5-5817-bc97-ea16691e706b`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.started_at` · 来源 `service` · 详情读取 `route.read.1b3d9a74-e6a5-5817-bc97-ea16691e706b`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.expired_at` · 来源 `service` · 详情读取 `route.read.1b3d9a74-e6a5-5817-bc97-ea16691e706b`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.quarter` · 来源 `service` · 详情读取 `route.read.1b3d9a74-e6a5-5817-bc97-ea16691e706b`
- **结果** `accepted` · `1b3d9a74-e6a5-5817-bc97-ea16691e706b.required_count` · 来源 `service` · 详情读取 `route.read.1b3d9a74-e6a5-5817-bc97-ea16691e706b`
- **失败与恢复** `authorization` · `["credit-quarter-and-year__http__quarter__route.request.1b3d9a74-e6a5-5817-bc97-ea16691e706b__auth-unauthenticated","credit-quarter-and-year__http__quarter__route.request.1b3d9a74-e6a5-5817-bc97-ea16691e706b__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["credit-quarter-and-year__neg__quarter__input-missing-required-quarter","credit-quarter-and-year__neg__quarter__input-missing-required-quarter#reject"]` · input.missing\_required · 字段 `/quarter` · 停止当前操作

<a id="cap-write-route-request-1b3d9a74-e6a5-5817-b-d665236606dc8acf203799b3d4d0895c9c137baebf246674d4835e2c9eb6ab8b--interaction-a11a9feb2db9c6ea0f749215934ea96fb3c3cb55f2cafaff594444449d6eea78--9874e31a4f9eb2c8eaa853aebef21a6ac52fe7e70d97581be600c2935640be5d"></a>

#### `credit-quarter-and-year` / `credit-quarter-and-year#quarter`

- **故事步骤** `credit-quarter-and-year` · `quarter`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `requestRequestQuarterlyTarget` · `POST /performance-agreements/{contractId}/quarterly-targets` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarterly-targets/post`
- **入口资格** 从 `credit-quarter-and-year#agree` 提供的当前关系 `ev:request-quarterly-target` 进入
- **场景前置** `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **用例请求值** `quarter` = `1` · `required_count` = `1`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-quarter-lock` · `ev:confirm-quarterly-target` · `ev:request-quarter-review`
- **详情读取** `readRequestQuarterlyTarget` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}` · `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.quarterly-target-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-03-31T23:59:00Z"` · `derived` · `$["id"]` = `"credit-quarter-and-year-quarter"` · `service-id` · `$["quarter"]` = `1` · `caller` · `$["required_count"]` = `1` · `caller` · `$["started_at"]` = `"2026-01-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `credit-quarter-and-year/credit-quarter-and-year%23quarter/identity` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/json-equal/%24%5B%22expired_at%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/json-equal/%24%5B%22id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/json-equal/%24%5B%22quarter%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/json-equal/%24%5B%22required_count%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/json-equal/%24%5B%22started_at%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/link/curies` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/link/ev%3Aconfirm-quarter-lock` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/link/ev%3Aconfirm-quarterly-target` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/link/ev%3Acontract` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/link/ev%3Arequest-quarter-review` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/link/self` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/location` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/schema` · `credit-quarter-and-year/credit-quarter-and-year%23quarter/status`
- **客户端验收场景** `["interaction-a11a9feb2db9c6ea0f749215934ea96fb3c3cb55f2cafaff594444449d6eea78","credit-quarter-and-year","credit-quarter-and-year#quarter"]` · `story` `credit-quarter-and-year` `#/steps/2` · `implementation` `route.request.1b3d9a74-e6a5-5817-bc97-ea16691e706b` `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarterly-targets/post` · `acceptance` `["credit-quarter-and-year__http__quarter__route.request.1b3d9a74-e6a5-5817-bc97-ea16691e706b__auth-unauthenticated","credit-quarter-and-year__http__quarter__route.request.1b3d9a74-e6a5-5817-bc97-ea16691e706b__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__quarter__input-missing-required-quarter","credit-quarter-and-year__neg__quarter__input-missing-required-quarter#reject"]` · `acceptance` `["credit-quarter-and-year","credit-quarter-and-year#quarter"]`
- **验收步骤** 提供 `quarter` → 提供 `required_count` → 执行 `requestRequestQuarterlyTarget` → 观察 `client-obligation-ab12cf008848a35134a7a5a92aae61612429107ba25f433c32a1b5dae3946575`
- **停止条件** `1b3d9a74-e6a5-5817-bc97-ea16691e706b`
- **客户端义务** `client-obligation-ab12cf008848a35134a7a5a92aae61612429107ba25f433c32a1b5dae3946575` · `f5cc0474-23e9-582d-92ba-5c00167d61ef` · `after-action` · `request` · `requestRequestQuarterlyTarget` · `real-client` · 预期 `{"fields":{"quarter":1,"required_count":1},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `credit-quarter-and-year/credit-quarter-and-year%23quarter/status`
- **待确认** `expired_at`、`id`、`quarter`、`required_count`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-1b3d9a74-e6a5-5817-b-d665236606dc8acf203799b3d4d0895c9c137baebf246674d4835e2c9eb6ab8b--interaction-a11a9feb2db9c6ea0f749215934ea96fb3c3cb55f2cafaff594444449d6eea78--6c1ce7583535a864293f5351c89c742d017248ed4847e00dcf191b3f9ccf3fb8"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#quarter`

- **故事步骤** `credit-quarter-and-year` · `quarter`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `requestRequestQuarterlyTarget` · `POST /performance-agreements/{contractId}/quarterly-targets` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarterly-targets/post`
- **入口资格** 从 `credit-quarter-and-year#agree` 提供的当前关系 `ev:request-quarterly-target` 进入
- **场景前置** `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **用例请求值** `quarter` = `1` · `required_count` = `1`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-quarter-lock` · `ev:confirm-quarterly-target` · `ev:request-quarter-review`
- **详情读取** `readRequestQuarterlyTarget` · `GET /quarterly-target-requests/{quarterlyTargetRequestId}` · `#/paths/~1quarterly-target-requests~1%7BquarterlyTargetRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.quarterly-target-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-03-31T23:59:00Z"` · `derived` · `$["id"]` = `"credit-quarter-and-year-quarter"` · `service-id` · `$["quarter"]` = `1` · `caller` · `$["required_count"]` = `1` · `caller` · `$["started_at"]` = `"2026-01-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/identity` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/json-equal/%24%5B%22expired_at%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/json-equal/%24%5B%22id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/json-equal/%24%5B%22quarter%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/json-equal/%24%5B%22required_count%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/json-equal/%24%5B%22started_at%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/link/curies` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/link/ev%3Aconfirm-quarter-lock` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/link/ev%3Aconfirm-quarterly-target` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/link/ev%3Acontract` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/link/ev%3Arequest-quarter-review` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/link/self` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/location` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/schema` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/status`
- **客户端验收场景** `["interaction-a11a9feb2db9c6ea0f749215934ea96fb3c3cb55f2cafaff594444449d6eea78","read.context-performance-contract-94682fe362f4","credit-quarter-and-year#quarter"]` · `story` `credit-quarter-and-year` `#/steps/2` · `implementation` `route.request.1b3d9a74-e6a5-5817-bc97-ea16691e706b` `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarterly-targets/post` · `acceptance` `["credit-quarter-and-year__http__quarter__route.request.1b3d9a74-e6a5-5817-bc97-ea16691e706b__auth-unauthenticated","credit-quarter-and-year__http__quarter__route.request.1b3d9a74-e6a5-5817-bc97-ea16691e706b__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__quarter__input-missing-required-quarter","credit-quarter-and-year__neg__quarter__input-missing-required-quarter#reject"]` · `acceptance` `["read.context-performance-contract-94682fe362f4","credit-quarter-and-year#quarter"]`
- **验收步骤** 提供 `quarter` → 提供 `required_count` → 执行 `requestRequestQuarterlyTarget` → 观察 `client-obligation-bb7b702858fafa2bea211dfcbd8f95c9d51645353c388f30c9de74efefe40f74`
- **停止条件** `1b3d9a74-e6a5-5817-bc97-ea16691e706b`
- **客户端义务** `client-obligation-bb7b702858fafa2bea211dfcbd8f95c9d51645353c388f30c9de74efefe40f74` · `f5cc0474-23e9-582d-92ba-5c00167d61ef` · `after-action` · `request` · `requestRequestQuarterlyTarget` · `real-client` · 预期 `{"fields":{"quarter":1,"required_count":1},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23quarter/status`
- **待确认** `expired_at`、`id`、`quarter`、`required_count`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-29d20be9-ac57-5da7-a-4ea40daa390d4bc1c146335cd2839fccc5632dcc148c5ba4b6cc274a03f9ae23"></a>

## 发起季度复核申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-29d20be9-ac57-5da7-a-4ea40daa390d4bc1c146335cd2839fccc5632dcc148c5ba4b6cc274a03f9ae23`](slices/cap-write-route-request-29d20be9-ac57-5da7-a-4ea40daa390d4bc1c146335cd2839fccc5632dcc148c5ba4b6cc274a03f9ae23.json)

<a id="cap-write-route-request-29d20be9-ac57-5da7-a-4ea40daa390d4bc1c146335cd2839fccc5632dcc148c5ba4b6cc274a03f9ae23--interaction-ef1e99b4b13aac4c5bd6d67af106e9dd048d5b4049336a6f8157dc579f8bc1d1"></a>

### requestRequestQuarterReview

一线销售向销售经理提交《季度复核申请》，附上首季《季度指标申请》和《大客户签约凭证》，请经理核对这笔签约能否计入首季。复核截止时间为 3 月 31 日 23:59（UTC）。

- **交互** `interaction-ef1e99b4b13aac4c5bd6d67af106e9dd048d5b4049336a6f8157dc579f8bc1d1`
- **角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **业务前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#achieved`
- **关联任务** [`implementation-task-6da51c8cc82f0ecc8c66b8559d3f9be6345ca2714ffd6e00e9959b3a84194e68`](tasks.md#implementation-task-6da51c8cc82f0ecc8c66b8559d3f9be6345ca2714ffd6e00e9959b3a84194e68) · [`implementation-task-6e212a60c72a5d2fd36504a5ffe746b6f7672e900d35f8862452e675ab23a09b`](tasks.md#implementation-task-6e212a60c72a5d2fd36504a5ffe746b6f7672e900d35f8862452e675ab23a09b) · [`implementation-task-6c92517e9e7df34a7544db6657b630d132e058cc1e3187427b6abb980263882a`](tasks.md#implementation-task-6c92517e9e7df34a7544db6657b630d132e058cc1e3187427b6abb980263882a)
- **关联操作** `requestRequestQuarterReview`
- **来源** `story` `credit-quarter-and-year` `#/steps/6` · `implementation` `route.request.29d20be9-ac57-5da7-a5e7-c76a4b1879fd` `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarter-reviews/post` · `acceptance` `["credit-quarter-and-year__http__review__route.request.29d20be9-ac57-5da7-a5e7-c76a4b1879fd__auth-unauthenticated","credit-quarter-and-year__http__review__route.request.29d20be9-ac57-5da7-a5e7-c76a4b1879fd__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__review__input-missing-required-achievement_id","credit-quarter-and-year__neg__review__input-missing-required-achievement_id#reject"]`
- **输入责任** `quarter_id` · `user` · `id` · 可写 · 必填
- **输入责任** `achievement_id` · `user` · `id` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd` · 来源 `service` · 详情读取 `route.read.29d20be9-ac57-5da7-a5e7-c76a4b1879fd`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.id` · 来源 `service` · 详情读取 `route.read.29d20be9-ac57-5da7-a5e7-c76a4b1879fd`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.started_at` · 来源 `service` · 详情读取 `route.read.29d20be9-ac57-5da7-a5e7-c76a4b1879fd`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.expired_at` · 来源 `service` · 详情读取 `route.read.29d20be9-ac57-5da7-a5e7-c76a4b1879fd`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.quarter_id` · 来源 `service` · 详情读取 `route.read.29d20be9-ac57-5da7-a5e7-c76a4b1879fd`
- **结果** `accepted` · `29d20be9-ac57-5da7-a5e7-c76a4b1879fd.achievement_id` · 来源 `service` · 详情读取 `route.read.29d20be9-ac57-5da7-a5e7-c76a4b1879fd`
- **失败与恢复** `authorization` · `["credit-quarter-and-year__http__review__route.request.29d20be9-ac57-5da7-a5e7-c76a4b1879fd__auth-unauthenticated","credit-quarter-and-year__http__review__route.request.29d20be9-ac57-5da7-a5e7-c76a4b1879fd__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["credit-quarter-and-year__neg__review__input-missing-required-achievement_id","credit-quarter-and-year__neg__review__input-missing-required-achievement_id#reject"]` · input.missing\_required · 字段 `/achievement_id` · 停止当前操作

<a id="cap-write-route-request-29d20be9-ac57-5da7-a-4ea40daa390d4bc1c146335cd2839fccc5632dcc148c5ba4b6cc274a03f9ae23--interaction-ef1e99b4b13aac4c5bd6d67af106e9dd048d5b4049336a6f8157dc579f8bc1d1--a1aabbad68155547bc1ca4f471712fe746f48bed6f32bdc663049ff1402c7a6b"></a>

#### `credit-quarter-and-year` / `credit-quarter-and-year#review`

- **故事步骤** `credit-quarter-and-year` · `review`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `requestRequestQuarterReview` · `POST /performance-agreements/{contractId}/quarter-reviews` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarter-reviews/post`
- **入口资格** 从 `credit-quarter-and-year#achieved` 提供的当前关系 `ev:request-quarter-review` 进入
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#achieved`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **用例请求值** `achievement_id` = `"credit-quarter-and-year-achieved"` · `quarter_id` = `"credit-quarter-and-year-quarter"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-quarter-review`
- **详情读取** `readRequestQuarterReview` · `GET /quarter-review-requests/{quarterReviewRequestId}` · `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["achievement_id"]` = `"credit-quarter-and-year-achieved"` · `caller` · `$["expired_at"]` = `"2026-03-31T23:59:00Z"` · `derived` · `$["id"]` = `"credit-quarter-and-year-review"` · `service-id` · `$["quarter_id"]` = `"credit-quarter-and-year-quarter"` · `caller` · `$["started_at"]` = `"2026-03-28T09:00:00Z"` · `service-time`
- **HTTP 义务** `credit-quarter-and-year/credit-quarter-and-year%23review/identity` · `credit-quarter-and-year/credit-quarter-and-year%23review/json-equal/%24%5B%22achievement_id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23review/json-equal/%24%5B%22expired_at%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23review/json-equal/%24%5B%22id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23review/json-equal/%24%5B%22quarter_id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23review/json-equal/%24%5B%22started_at%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23review/link/curies` · `credit-quarter-and-year/credit-quarter-and-year%23review/link/ev%3Aconfirm-quarter-review` · `credit-quarter-and-year/credit-quarter-and-year%23review/link/ev%3Acontract` · `credit-quarter-and-year/credit-quarter-and-year%23review/link/self` · `credit-quarter-and-year/credit-quarter-and-year%23review/location` · `credit-quarter-and-year/credit-quarter-and-year%23review/schema` · `credit-quarter-and-year/credit-quarter-and-year%23review/status`
- **客户端验收场景** `["interaction-ef1e99b4b13aac4c5bd6d67af106e9dd048d5b4049336a6f8157dc579f8bc1d1","credit-quarter-and-year","credit-quarter-and-year#review"]` · `story` `credit-quarter-and-year` `#/steps/6` · `implementation` `route.request.29d20be9-ac57-5da7-a5e7-c76a4b1879fd` `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarter-reviews/post` · `acceptance` `["credit-quarter-and-year__http__review__route.request.29d20be9-ac57-5da7-a5e7-c76a4b1879fd__auth-unauthenticated","credit-quarter-and-year__http__review__route.request.29d20be9-ac57-5da7-a5e7-c76a4b1879fd__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__review__input-missing-required-achievement_id","credit-quarter-and-year__neg__review__input-missing-required-achievement_id#reject"]` · `acceptance` `["credit-quarter-and-year","credit-quarter-and-year#review"]`
- **验收步骤** 提供 `achievement_id` → 提供 `quarter_id` → 执行 `requestRequestQuarterReview` → 观察 `client-obligation-9c04f7b410111d470f36b4bd198ae6c431202607563dc533dc292a5a9761f209`
- **停止条件** `29d20be9-ac57-5da7-a5e7-c76a4b1879fd`
- **客户端义务** `client-obligation-9c04f7b410111d470f36b4bd198ae6c431202607563dc533dc292a5a9761f209` · `f3d051e1-89c9-5d27-929c-aa59a7d6b877` · `after-action` · `request` · `requestRequestQuarterReview` · `real-client` · 预期 `{"fields":{"achievement_id":"credit-quarter-and-year-achieved","quarter_id":"credit-quarter-and-year-quarter"},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `credit-quarter-and-year/credit-quarter-and-year%23review/status`
- **待确认** `achievement_id`、`expired_at`、`id`、`quarter_id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-29d20be9-ac57-5da7-a-4ea40daa390d4bc1c146335cd2839fccc5632dcc148c5ba4b6cc274a03f9ae23--interaction-ef1e99b4b13aac4c5bd6d67af106e9dd048d5b4049336a6f8157dc579f8bc1d1--239f778fb92f7b57a75ad8f8b5befb690bba604795740197f0105365541a6d71"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#review`

- **故事步骤** `credit-quarter-and-year` · `review`
- **执行角色** `f3d051e1-89c9-5d27-929c-aa59a7d6b877`
- **入口操作** `requestRequestQuarterReview` · `POST /performance-agreements/{contractId}/quarter-reviews` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarter-reviews/post`
- **入口资格** 从 `credit-quarter-and-year#achieved` 提供的当前关系 `ev:request-quarter-review` 进入
- **场景前置** `credit-quarter-and-year#quarter` · `credit-quarter-and-year#achieved`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **用例请求值** `achievement_id` = `"credit-quarter-and-year-achieved"` · `quarter_id` = `"credit-quarter-and-year-quarter"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-quarter-review`
- **详情读取** `readRequestQuarterReview` · `GET /quarter-review-requests/{quarterReviewRequestId}` · `#/paths/~1quarter-review-requests~1%7BquarterReviewRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["achievement_id"]` = `"credit-quarter-and-year-achieved"` · `caller` · `$["expired_at"]` = `"2026-03-31T23:59:00Z"` · `derived` · `$["id"]` = `"credit-quarter-and-year-review"` · `service-id` · `$["quarter_id"]` = `"credit-quarter-and-year-quarter"` · `caller` · `$["started_at"]` = `"2026-03-28T09:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/identity` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/json-equal/%24%5B%22achievement_id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/json-equal/%24%5B%22expired_at%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/json-equal/%24%5B%22id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/json-equal/%24%5B%22quarter_id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/json-equal/%24%5B%22started_at%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/link/curies` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/link/ev%3Aconfirm-quarter-review` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/link/ev%3Acontract` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/link/self` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/location` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/schema` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/status`
- **客户端验收场景** `["interaction-ef1e99b4b13aac4c5bd6d67af106e9dd048d5b4049336a6f8157dc579f8bc1d1","read.context-performance-contract-94682fe362f4","credit-quarter-and-year#review"]` · `story` `credit-quarter-and-year` `#/steps/6` · `implementation` `route.request.29d20be9-ac57-5da7-a5e7-c76a4b1879fd` `#/paths/~1performance-agreements~1%7BcontractId%7D~1quarter-reviews/post` · `acceptance` `["credit-quarter-and-year__http__review__route.request.29d20be9-ac57-5da7-a5e7-c76a4b1879fd__auth-unauthenticated","credit-quarter-and-year__http__review__route.request.29d20be9-ac57-5da7-a5e7-c76a4b1879fd__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__review__input-missing-required-achievement_id","credit-quarter-and-year__neg__review__input-missing-required-achievement_id#reject"]` · `acceptance` `["read.context-performance-contract-94682fe362f4","credit-quarter-and-year#review"]`
- **验收步骤** 提供 `achievement_id` → 提供 `quarter_id` → 执行 `requestRequestQuarterReview` → 观察 `client-obligation-76de46a94280b19741744a27c5ada28666b051e53f27e40f7338dcf4e4267655`
- **停止条件** `29d20be9-ac57-5da7-a5e7-c76a4b1879fd`
- **客户端义务** `client-obligation-76de46a94280b19741744a27c5ada28666b051e53f27e40f7338dcf4e4267655` · `f3d051e1-89c9-5d27-929c-aa59a7d6b877` · `after-action` · `request` · `requestRequestQuarterReview` · `real-client` · 预期 `{"fields":{"achievement_id":"credit-quarter-and-year-achieved","quarter_id":"credit-quarter-and-year-quarter"},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23review/status`
- **待确认** `achievement_id`、`expired_at`、`id`、`quarter_id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-6d76d7fb-564c-5308-9-0c566a9b175271ecd60da1ec82c0294dff4a019d8c4614cf7a1a8ca68430dbbf"></a>

## 发起年度指标申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-6d76d7fb-564c-5308-9-0c566a9b175271ecd60da1ec82c0294dff4a019d8c4614cf7a1a8ca68430dbbf`](slices/cap-write-route-request-6d76d7fb-564c-5308-9-0c566a9b175271ecd60da1ec82c0294dff4a019d8c4614cf7a1a8ca68430dbbf.json)

<a id="cap-write-route-request-6d76d7fb-564c-5308-9-0c566a9b175271ecd60da1ec82c0294dff4a019d8c4614cf7a1a8ca68430dbbf--interaction-9af296a08ee5c680d6154bcd4d50751e908b782555ebb7dc07b6c49ca7c37ecc"></a>

### requestRequestAnnualTarget

销售经理依据《年度销售绩效承诺书》向一线销售下达《年度指标申请》：年内至少完成并登记一笔大客户签约，截止时间为 12 月 31 日 23:59（UTC）。

- **交互** `interaction-9af296a08ee5c680d6154bcd4d50751e908b782555ebb7dc07b6c49ca7c37ecc`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **业务前置** `credit-quarter-and-year#agree`
- **关联任务** [`implementation-task-c25a488612bbd58523a9fe5e398a81b8969592691beab451b46c7c33c8dbc5d4`](tasks.md#implementation-task-c25a488612bbd58523a9fe5e398a81b8969592691beab451b46c7c33c8dbc5d4) · [`implementation-task-6f428e8870a045f3597e5dd6f61a01de789efc85bff199f734429fa9e22ec028`](tasks.md#implementation-task-6f428e8870a045f3597e5dd6f61a01de789efc85bff199f734429fa9e22ec028) · [`implementation-task-ef2ad776bfdd9c25bc00373805988ba8e7a37e68a6944fd3e07f55f909ac715d`](tasks.md#implementation-task-ef2ad776bfdd9c25bc00373805988ba8e7a37e68a6944fd3e07f55f909ac715d)
- **关联操作** `requestRequestAnnualTarget`
- **来源** `story` `credit-quarter-and-year` `#/steps/1` · `implementation` `route.request.6d76d7fb-564c-5308-98fe-ebb78073a92a` `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target/post` · `acceptance` `["credit-quarter-and-year__http__annual__route.request.6d76d7fb-564c-5308-98fe-ebb78073a92a__auth-unauthenticated","credit-quarter-and-year__http__annual__route.request.6d76d7fb-564c-5308-98fe-ebb78073a92a__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__annual__input-missing-required-required_count","credit-quarter-and-year__neg__annual__input-missing-required-required_count#reject"]` · `acceptance` `["credit-quarter-and-year__neg__annual__state-duplicate-singleton","credit-quarter-and-year__neg__annual__state-duplicate-singleton#reject"]`
- **输入责任** `required_count` · `user` · `int` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a` · 来源 `service` · 详情读取 `route.read.6d76d7fb-564c-5308-98fe-ebb78073a92a`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.id` · 来源 `service` · 详情读取 `route.read.6d76d7fb-564c-5308-98fe-ebb78073a92a`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.started_at` · 来源 `service` · 详情读取 `route.read.6d76d7fb-564c-5308-98fe-ebb78073a92a`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.expired_at` · 来源 `service` · 详情读取 `route.read.6d76d7fb-564c-5308-98fe-ebb78073a92a`
- **结果** `accepted` · `6d76d7fb-564c-5308-98fe-ebb78073a92a.required_count` · 来源 `service` · 详情读取 `route.read.6d76d7fb-564c-5308-98fe-ebb78073a92a`
- **失败与恢复** `authorization` · `["credit-quarter-and-year__http__annual__route.request.6d76d7fb-564c-5308-98fe-ebb78073a92a__auth-unauthenticated","credit-quarter-and-year__http__annual__route.request.6d76d7fb-564c-5308-98fe-ebb78073a92a__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["credit-quarter-and-year__neg__annual__input-missing-required-required_count","credit-quarter-and-year__neg__annual__input-missing-required-required_count#reject"]` · input.missing\_required · 字段 `/required_count` · 停止当前操作
- **失败与恢复** `conflict` · `["credit-quarter-and-year__neg__annual__state-duplicate-singleton","credit-quarter-and-year__neg__annual__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-6d76d7fb-564c-5308-9-0c566a9b175271ecd60da1ec82c0294dff4a019d8c4614cf7a1a8ca68430dbbf--interaction-9af296a08ee5c680d6154bcd4d50751e908b782555ebb7dc07b6c49ca7c37ecc--7a1bb3b4c723e5d180dba3b2fedb62f4c781a1dda1916a76257f6427ab7aa591"></a>

#### `credit-quarter-and-year` / `credit-quarter-and-year#annual`

- **故事步骤** `credit-quarter-and-year` · `annual`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `requestRequestAnnualTarget` · `POST /performance-agreements/{contractId}/annual-target` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target/post`
- **入口资格** 从 `credit-quarter-and-year#agree` 提供的当前关系 `ev:request-annual-target` 进入
- **场景前置** `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **用例请求值** `required_count` = `1`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-annual-target`
- **详情读取** `readRequestAnnualTarget` · `GET /annual-target-requests/{annualTargetRequestId}` · `#/paths/~1annual-target-requests~1%7BannualTargetRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.annual-target-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-31T23:59:00Z"` · `derived` · `$["id"]` = `"credit-quarter-and-year-annual"` · `service-id` · `$["required_count"]` = `1` · `caller` · `$["started_at"]` = `"2026-01-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `credit-quarter-and-year/credit-quarter-and-year%23annual/identity` · `credit-quarter-and-year/credit-quarter-and-year%23annual/json-equal/%24%5B%22expired_at%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23annual/json-equal/%24%5B%22id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23annual/json-equal/%24%5B%22required_count%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23annual/json-equal/%24%5B%22started_at%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23annual/link/curies` · `credit-quarter-and-year/credit-quarter-and-year%23annual/link/ev%3Aconfirm-annual-target` · `credit-quarter-and-year/credit-quarter-and-year%23annual/link/ev%3Acontract` · `credit-quarter-and-year/credit-quarter-and-year%23annual/link/self` · `credit-quarter-and-year/credit-quarter-and-year%23annual/location` · `credit-quarter-and-year/credit-quarter-and-year%23annual/schema` · `credit-quarter-and-year/credit-quarter-and-year%23annual/status`
- **客户端验收场景** `["interaction-9af296a08ee5c680d6154bcd4d50751e908b782555ebb7dc07b6c49ca7c37ecc","credit-quarter-and-year","credit-quarter-and-year#annual"]` · `story` `credit-quarter-and-year` `#/steps/1` · `implementation` `route.request.6d76d7fb-564c-5308-98fe-ebb78073a92a` `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target/post` · `acceptance` `["credit-quarter-and-year__http__annual__route.request.6d76d7fb-564c-5308-98fe-ebb78073a92a__auth-unauthenticated","credit-quarter-and-year__http__annual__route.request.6d76d7fb-564c-5308-98fe-ebb78073a92a__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__annual__input-missing-required-required_count","credit-quarter-and-year__neg__annual__input-missing-required-required_count#reject"]` · `acceptance` `["credit-quarter-and-year__neg__annual__state-duplicate-singleton","credit-quarter-and-year__neg__annual__state-duplicate-singleton#reject"]` · `acceptance` `["credit-quarter-and-year","credit-quarter-and-year#annual"]`
- **验收步骤** 提供 `required_count` → 执行 `requestRequestAnnualTarget` → 观察 `client-obligation-2f862d40590034093d03def0b69d63c598c1b0fa9ccb00cc14301737412ee8c1`
- **停止条件** `6d76d7fb-564c-5308-98fe-ebb78073a92a`
- **客户端义务** `client-obligation-2f862d40590034093d03def0b69d63c598c1b0fa9ccb00cc14301737412ee8c1` · `f5cc0474-23e9-582d-92ba-5c00167d61ef` · `after-action` · `request` · `requestRequestAnnualTarget` · `real-client` · 预期 `{"fields":{"required_count":1},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `credit-quarter-and-year/credit-quarter-and-year%23annual/status`
- **待确认** `expired_at`、`id`、`required_count`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-6d76d7fb-564c-5308-9-0c566a9b175271ecd60da1ec82c0294dff4a019d8c4614cf7a1a8ca68430dbbf--interaction-9af296a08ee5c680d6154bcd4d50751e908b782555ebb7dc07b6c49ca7c37ecc--fb1400ea88ce9e648c4e90452a52286cb7c53a7ca70d5698aee3f73385f87f90"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#annual`

- **故事步骤** `credit-quarter-and-year` · `annual`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `requestRequestAnnualTarget` · `POST /performance-agreements/{contractId}/annual-target` · `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target/post`
- **入口资格** 从 `credit-quarter-and-year#agree` 提供的当前关系 `ev:request-annual-target` 进入
- **场景前置** `credit-quarter-and-year#agree`
- **资源绑定** `contractId` 来自 `credit-quarter-and-year_capture_1_0`
- **用例请求值** `required_count` = `1`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-annual-target`
- **详情读取** `readRequestAnnualTarget` · `GET /annual-target-requests/{annualTargetRequestId}` · `#/paths/~1annual-target-requests~1%7BannualTargetRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.request.annual-target-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-12-31T23:59:00Z"` · `derived` · `$["id"]` = `"credit-quarter-and-year-annual"` · `service-id` · `$["required_count"]` = `1` · `caller` · `$["started_at"]` = `"2026-01-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/identity` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/json-equal/%24%5B%22expired_at%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/json-equal/%24%5B%22id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/json-equal/%24%5B%22required_count%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/json-equal/%24%5B%22started_at%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/link/curies` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/link/ev%3Aconfirm-annual-target` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/link/ev%3Acontract` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/link/self` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/location` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/schema` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/status`
- **客户端验收场景** `["interaction-9af296a08ee5c680d6154bcd4d50751e908b782555ebb7dc07b6c49ca7c37ecc","read.context-performance-contract-94682fe362f4","credit-quarter-and-year#annual"]` · `story` `credit-quarter-and-year` `#/steps/1` · `implementation` `route.request.6d76d7fb-564c-5308-98fe-ebb78073a92a` `#/paths/~1performance-agreements~1%7BcontractId%7D~1annual-target/post` · `acceptance` `["credit-quarter-and-year__http__annual__route.request.6d76d7fb-564c-5308-98fe-ebb78073a92a__auth-unauthenticated","credit-quarter-and-year__http__annual__route.request.6d76d7fb-564c-5308-98fe-ebb78073a92a__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__annual__input-missing-required-required_count","credit-quarter-and-year__neg__annual__input-missing-required-required_count#reject"]` · `acceptance` `["credit-quarter-and-year__neg__annual__state-duplicate-singleton","credit-quarter-and-year__neg__annual__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-performance-contract-94682fe362f4","credit-quarter-and-year#annual"]`
- **验收步骤** 提供 `required_count` → 执行 `requestRequestAnnualTarget` → 观察 `client-obligation-9ed4e321c928915cde8930f4388d4130e35ea5f2d584b52c6fc63d8ac2e739d0`
- **停止条件** `6d76d7fb-564c-5308-98fe-ebb78073a92a`
- **客户端义务** `client-obligation-9ed4e321c928915cde8930f4388d4130e35ea5f2d584b52c6fc63d8ac2e739d0` · `f5cc0474-23e9-582d-92ba-5c00167d61ef` · `after-action` · `request` · `requestRequestAnnualTarget` · `real-client` · 预期 `{"fields":{"required_count":1},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23annual/status`
- **待确认** `expired_at`、`id`、`required_count`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-sign-67bea59c-949a-5a85-bdf3-ec99d-0e7096b5d9c496a365624a8e3b60af779de507a007b42bf97ebc0fba16adbe29"></a>

## 签署年度销售绩效承诺书，双方权责自此成立

能力卡 [`cap-write-sign-67bea59c-949a-5a85-bdf3-ec99d-0e7096b5d9c496a365624a8e3b60af779de507a007b42bf97ebc0fba16adbe29`](slices/cap-write-sign-67bea59c-949a-5a85-bdf3-ec99d-0e7096b5d9c496a365624a8e3b60af779de507a007b42bf97ebc0fba16adbe29.json)

<a id="cap-write-sign-67bea59c-949a-5a85-bdf3-ec99d-0e7096b5d9c496a365624a8e3b60af779de507a007b42bf97ebc0fba16adbe29--interaction-db940a3bd4896c603c8d13f538aa9f38e39f75fa6377e8f8eb215117e89de617"></a>

### signContractPerformanceAgreement

销售经理（销售管理组）与一线销售（大客户销售组）签署《年度销售绩效承诺书》，约定 2026 年的考核时间。季度考核分别截止于 3 月、6 月、9 月和 12 月的最后一天 23:59（UTC），年度考核截止于 12 月 31 日 23:59（UTC）。

- **交互** `interaction-db940a3bd4896c603c8d13f538aa9f38e39f75fa6377e8f8eb215117e89de617`
- **角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **关联任务** [`implementation-task-84c9c64c57fb6a9fd14b5eafe04753f3fe73530d1c4ed6f2cb0434f67a7985f1`](tasks.md#implementation-task-84c9c64c57fb6a9fd14b5eafe04753f3fe73530d1c4ed6f2cb0434f67a7985f1) · [`implementation-task-863aef735eda5988a5c4557d5d1c6e4a5af8f45df6bf3c0a0806e8aeb00631a3`](tasks.md#implementation-task-863aef735eda5988a5c4557d5d1c6e4a5af8f45df6bf3c0a0806e8aeb00631a3) · [`implementation-task-d46b71b1d78f3da62bed0ebfa323a4f295d97d2664ec83218eca32d88cd28f24`](tasks.md#implementation-task-d46b71b1d78f3da62bed0ebfa323a4f295d97d2664ec83218eca32d88cd28f24)
- **关联操作** `signContractPerformanceAgreement`
- **来源** `story` `credit-quarter-and-year` `#/steps/0` · `implementation` `route.sign.67bea59c-949a-5a85-bdf3-ec99da750795` `#/paths/~1performance-agreements/post` · `acceptance` `["credit-quarter-and-year__http__agree__route.sign.67bea59c-949a-5a85-bdf3-ec99da750795__auth-unauthenticated","credit-quarter-and-year__http__agree__route.sign.67bea59c-949a-5a85-bdf3-ec99da750795__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__agree__input-missing-required-annual_deadline","credit-quarter-and-year__neg__agree__input-missing-required-annual_deadline#reject"]`
- **输入责任** `fiscal_year` · `user` · `int` · 可写 · 必填
- **输入责任** `annual_deadline` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `quarter_deadlines` · `user` · `list` · 可写 · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795` · 来源 `service` · 详情读取 `route.read.67bea59c-949a-5a85-bdf3-ec99da750795`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.id` · 来源 `service` · 详情读取 `route.read.67bea59c-949a-5a85-bdf3-ec99da750795`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.signed_at` · 来源 `service` · 详情读取 `route.read.67bea59c-949a-5a85-bdf3-ec99da750795`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.fiscal_year` · 来源 `service` · 详情读取 `route.read.67bea59c-949a-5a85-bdf3-ec99da750795`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.annual_deadline` · 来源 `service` · 详情读取 `route.read.67bea59c-949a-5a85-bdf3-ec99da750795`
- **结果** `accepted` · `67bea59c-949a-5a85-bdf3-ec99da750795.quarter_deadlines` · 来源 `service` · 详情读取 `route.read.67bea59c-949a-5a85-bdf3-ec99da750795`
- **失败与恢复** `authorization` · `["credit-quarter-and-year__http__agree__route.sign.67bea59c-949a-5a85-bdf3-ec99da750795__auth-unauthenticated","credit-quarter-and-year__http__agree__route.sign.67bea59c-949a-5a85-bdf3-ec99da750795__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["credit-quarter-and-year__neg__agree__input-missing-required-annual_deadline","credit-quarter-and-year__neg__agree__input-missing-required-annual_deadline#reject"]` · input.missing\_required · 字段 `/annual_deadline` · 停止当前操作

<a id="cap-write-sign-67bea59c-949a-5a85-bdf3-ec99d-0e7096b5d9c496a365624a8e3b60af779de507a007b42bf97ebc0fba16adbe29--interaction-db940a3bd4896c603c8d13f538aa9f38e39f75fa6377e8f8eb215117e89de617--12d88a0f1b8f829e9c9be0135c47b041f7ef8b11b35deb0c8499b1cb3c7f4803"></a>

#### `credit-quarter-and-year` / `credit-quarter-and-year#agree`

- **故事步骤** `credit-quarter-and-year` · `agree`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `signContractPerformanceAgreement` · `POST /performance-agreements` · `#/paths/~1performance-agreements/post`
- **用例请求值** `annual_deadline` = `"2026-12-31T23:59:00Z"` · `fiscal_year` = `2026` · `quarter_deadlines` = `["2026-03-31T23:59:00Z","2026-06-30T23:59:00Z","2026-09-30T23:59:00Z","2026-12-31T23:59:00Z"]`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:child-quarter-reviews` · `ev:child-quarterly-targets` · `ev:request-annual-target` · `ev:request-quarterly-target`
- **响应中不可用的关系** `ev:request-quarter-review`
- **详情读取** `readContractPerformanceAgreement` · `GET /performance-agreements/{contractId}` · `#/paths/~1performance-agreements~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["annual_deadline"]` = `"2026-12-31T23:59:00Z"` · `caller` · `$["fiscal_year"]` = `2026` · `caller` · `$["id"]` = `"credit-quarter-and-year-agree"` · `service-id` · `$["quarter_deadlines"]` = `["2026-03-31T23:59:00Z","2026-06-30T23:59:00Z","2026-09-30T23:59:00Z","2026-12-31T23:59:00Z"]` · `caller` · `$["signed_at"]` = `"2026-01-01T09:00:00Z"` · `service-time`
- **HTTP 义务** `credit-quarter-and-year/credit-quarter-and-year%23agree/identity` · `credit-quarter-and-year/credit-quarter-and-year%23agree/json-equal/%24%5B%22annual_deadline%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23agree/json-equal/%24%5B%22fiscal_year%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23agree/json-equal/%24%5B%22id%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23agree/json-equal/%24%5B%22quarter_deadlines%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23agree/json-equal/%24%5B%22signed_at%22%5D` · `credit-quarter-and-year/credit-quarter-and-year%23agree/link/collection` · `credit-quarter-and-year/credit-quarter-and-year%23agree/link/curies` · `credit-quarter-and-year/credit-quarter-and-year%23agree/link/ev%3Achild-quarter-reviews` · `credit-quarter-and-year/credit-quarter-and-year%23agree/link/ev%3Achild-quarterly-targets` · `credit-quarter-and-year/credit-quarter-and-year%23agree/link/ev%3Arequest-annual-target` · `credit-quarter-and-year/credit-quarter-and-year%23agree/link/ev%3Arequest-quarter-review` · `credit-quarter-and-year/credit-quarter-and-year%23agree/link/ev%3Arequest-quarterly-target` · `credit-quarter-and-year/credit-quarter-and-year%23agree/link/self` · `credit-quarter-and-year/credit-quarter-and-year%23agree/location` · `credit-quarter-and-year/credit-quarter-and-year%23agree/schema` · `credit-quarter-and-year/credit-quarter-and-year%23agree/status`
- **客户端验收场景** `["interaction-db940a3bd4896c603c8d13f538aa9f38e39f75fa6377e8f8eb215117e89de617","credit-quarter-and-year","credit-quarter-and-year#agree"]` · `story` `credit-quarter-and-year` `#/steps/0` · `implementation` `route.sign.67bea59c-949a-5a85-bdf3-ec99da750795` `#/paths/~1performance-agreements/post` · `acceptance` `["credit-quarter-and-year__http__agree__route.sign.67bea59c-949a-5a85-bdf3-ec99da750795__auth-unauthenticated","credit-quarter-and-year__http__agree__route.sign.67bea59c-949a-5a85-bdf3-ec99da750795__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__agree__input-missing-required-annual_deadline","credit-quarter-and-year__neg__agree__input-missing-required-annual_deadline#reject"]` · `acceptance` `["credit-quarter-and-year","credit-quarter-and-year#agree"]`
- **验收步骤** 提供 `annual_deadline` → 提供 `fiscal_year` → 提供 `quarter_deadlines` → 执行 `signContractPerformanceAgreement` → 观察 `client-obligation-3d445c260827565ee5d2f41d0ef8dd2c7fefee977c62cb439fb7370666b299cb`
- **停止条件** `67bea59c-949a-5a85-bdf3-ec99da750795`
- **客户端义务** `client-obligation-3d445c260827565ee5d2f41d0ef8dd2c7fefee977c62cb439fb7370666b299cb` · `f5cc0474-23e9-582d-92ba-5c00167d61ef` · `after-action` · `request` · `signContractPerformanceAgreement` · `real-client` · 预期 `{"fields":{"annual_deadline":"2026-12-31T23:59:00Z","fiscal_year":2026,"quarter_deadlines":["2026-03-31T23:59:00Z","2026-06-30T23:59:00Z","2026-09-30T23:59:00Z","2026-12-31T23:59:00Z"]},"forbidden":["id","signed_at"]}` · 来源 HTTP 义务 `credit-quarter-and-year/credit-quarter-and-year%23agree/status`
- **待确认** `annual_deadline`、`fiscal_year`、`id`、`quarter_deadlines`、`signed_at` 的界面展示要求尚未声明。

<a id="cap-write-sign-67bea59c-949a-5a85-bdf3-ec99d-0e7096b5d9c496a365624a8e3b60af779de507a007b42bf97ebc0fba16adbe29--interaction-db940a3bd4896c603c8d13f538aa9f38e39f75fa6377e8f8eb215117e89de617--832501ef41a1ba686dae0fb8b695170f8e60a0e3b066deb7346dc34f5aee545b"></a>

#### `read.context-performance-contract-94682fe362f4` / `credit-quarter-and-year#agree`

- **故事步骤** `credit-quarter-and-year` · `agree`
- **执行角色** `f5cc0474-23e9-582d-92ba-5c00167d61ef`
- **入口操作** `signContractPerformanceAgreement` · `POST /performance-agreements` · `#/paths/~1performance-agreements/post`
- **用例请求值** `annual_deadline` = `"2026-12-31T23:59:00Z"` · `fiscal_year` = `2026` · `quarter_deadlines` = `["2026-03-31T23:59:00Z","2026-06-30T23:59:00Z","2026-09-30T23:59:00Z","2026-12-31T23:59:00Z"]`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:child-quarter-reviews` · `ev:child-quarterly-targets` · `ev:request-annual-target` · `ev:request-quarterly-target`
- **响应中不可用的关系** `ev:request-quarter-review`
- **详情读取** `readContractPerformanceAgreement` · `GET /performance-agreements/{contractId}` · `#/paths/~1performance-agreements~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["annual_deadline"]` = `"2026-12-31T23:59:00Z"` · `caller` · `$["fiscal_year"]` = `2026` · `caller` · `$["id"]` = `"credit-quarter-and-year-agree"` · `service-id` · `$["quarter_deadlines"]` = `["2026-03-31T23:59:00Z","2026-06-30T23:59:00Z","2026-09-30T23:59:00Z","2026-12-31T23:59:00Z"]` · `caller` · `$["signed_at"]` = `"2026-01-01T09:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/identity` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/json-equal/%24%5B%22annual_deadline%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/json-equal/%24%5B%22fiscal_year%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/json-equal/%24%5B%22id%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/json-equal/%24%5B%22quarter_deadlines%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/json-equal/%24%5B%22signed_at%22%5D` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/link/collection` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/link/curies` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/link/ev%3Achild-quarter-reviews` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/link/ev%3Achild-quarterly-targets` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/link/ev%3Arequest-annual-target` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/link/ev%3Arequest-quarter-review` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/link/ev%3Arequest-quarterly-target` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/link/self` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/location` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/schema` · `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/status`
- **客户端验收场景** `["interaction-db940a3bd4896c603c8d13f538aa9f38e39f75fa6377e8f8eb215117e89de617","read.context-performance-contract-94682fe362f4","credit-quarter-and-year#agree"]` · `story` `credit-quarter-and-year` `#/steps/0` · `implementation` `route.sign.67bea59c-949a-5a85-bdf3-ec99da750795` `#/paths/~1performance-agreements/post` · `acceptance` `["credit-quarter-and-year__http__agree__route.sign.67bea59c-949a-5a85-bdf3-ec99da750795__auth-unauthenticated","credit-quarter-and-year__http__agree__route.sign.67bea59c-949a-5a85-bdf3-ec99da750795__auth-unauthenticated#check"]` · `acceptance` `["credit-quarter-and-year__neg__agree__input-missing-required-annual_deadline","credit-quarter-and-year__neg__agree__input-missing-required-annual_deadline#reject"]` · `acceptance` `["read.context-performance-contract-94682fe362f4","credit-quarter-and-year#agree"]`
- **验收步骤** 提供 `annual_deadline` → 提供 `fiscal_year` → 提供 `quarter_deadlines` → 执行 `signContractPerformanceAgreement` → 观察 `client-obligation-3b57149b502c07f828aaba6ff3c0c29e1be0f4c73625680513c9bbbacba2d8e8`
- **停止条件** `67bea59c-949a-5a85-bdf3-ec99da750795`
- **客户端义务** `client-obligation-3b57149b502c07f828aaba6ff3c0c29e1be0f4c73625680513c9bbbacba2d8e8` · `f5cc0474-23e9-582d-92ba-5c00167d61ef` · `after-action` · `request` · `signContractPerformanceAgreement` · `real-client` · 预期 `{"fields":{"annual_deadline":"2026-12-31T23:59:00Z","fiscal_year":2026,"quarter_deadlines":["2026-03-31T23:59:00Z","2026-06-30T23:59:00Z","2026-09-30T23:59:00Z","2026-12-31T23:59:00Z"]},"forbidden":["id","signed_at"]}` · 来源 HTTP 义务 `read.context-performance-contract-94682fe362f4/credit-quarter-and-year%23agree/status`
- **待确认** `annual_deadline`、`fiscal_year`、`id`、`quarter_deadlines`、`signed_at` 的界面展示要求尚未声明。

## 待确认与未编译

- `unsupported` Service discovery has no separate domain implementation.（`api.root`、`getApiRoot`）
- `missing-observation` No authored client observation for ledgerRequestQuarterlyTarget.（`cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb`、`interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-3"]`、`["interaction-5853079e17cd7f2cacd1a5dd6018f01d34b57589aefbe490c7381135bc807e13","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-3"]`）
- `missing-observation` No authored client observation for ledgerRequestQuarterlyTarget.（`cap-read-route-ledger-1b3d9a74-e6a5-5817-bc9-1d523053537de88b5d4e1683d0c4dd4a615393d31b1b82e2e12e9e0fb4ae98bb`、`interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-4"]`、`["interaction-a5143fcf28f37312d6a76520721ec391f4a3addac8ba7872e0f8e0e392077535","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-4"]`）
- `missing-observation` No authored client observation for ledgerRequestQuarterReview.（`cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c`、`interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-2"]`、`["interaction-08df3d2973bba529ca376bf85a2fcd2737771b64c011b48b40ed106c7807cf97","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-2"]`）
- `missing-observation` No authored client observation for ledgerRequestQuarterReview.（`cap-read-route-ledger-29d20be9-ac57-5da7-a5e-ad19c14d878bb0bb2dfe0d3e329ad262c668add8adc721897b8f930a6318dd7c`、`interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-1"]`、`["interaction-2b69cc6935935a296b94a97119fffb3d9d0cb822365172dddbaca50dcd76abf1","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-1"]`）
- `missing-observation` No authored client observation for listContractPerformanceAgreement.（`cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9`、`interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-6"]`、`["interaction-1c7289a6b4737aea057500edaf99cc800d8c681dc1ec7ed1672fe4a7105ac626","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-6"]`）
- `missing-observation` No authored client observation for listContractPerformanceAgreement.（`cap-read-route-list-67bea59c-949a-5a85-bdf3--5ed46641d6eadaddbf53cecb04e1271b941d6a5bff1bf962089f09658735b7e9`、`interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-5"]`、`["interaction-7cf7ba0fc32042c772d5ac0e5cc75f47fb6c3903c9fecd7bbfc3daeacbc4c412","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-5"]`）
- `missing-observation` No authored client observation for readRequestQuarterlyTarget.（`cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6`、`interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-33"]`、`["interaction-775959ecbf47cb0efafbbb1ff76a4865102aa70f9a55166038dd88e42dff48f0","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-33"]`）
- `missing-observation` No authored client observation for readRequestQuarterlyTarget.（`cap-read-route-read-1b3d9a74-e6a5-5817-bc97--32f1ee0051d3f27caa6202731832cd63a1c634c7e5bd2be3e66c14bc7f11c8a6`、`interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-34"]`、`["interaction-ec409789154a9c75a114fa0d7798fdd9accd86cf5e798bc709abbda61f078f5e","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-34"]`）
- `missing-observation` No authored client observation for readRequestQuarterReview.（`cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc`、`interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-32"]`、`["interaction-17d33431508d63ba8d8e42041fc3f1d65c764d004405718dcf49e5c86e4606a3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-32"]`）
- `missing-observation` No authored client observation for readRequestQuarterReview.（`cap-read-route-read-29d20be9-ac57-5da7-a5e7--e5e4ae049ceb92b6b238c91fb5fbe880181eb06f1c24d0e4e376990fef9130dc`、`interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-31"]`、`["interaction-636b1ac43c5ae3702e80c42ef5e917f0b5aebb4f9673dc8eb35e87cb4e569c44","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-31"]`）
- `missing-observation` No authored client observation for readConfirmationQuarterlyTarget.（`cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab`、`interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-25"]`、`["interaction-16dc4b1827502138c0f8dc4167f24c5192efdf4a545921d7c852a293c1ed03a5","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-25"]`）
- `missing-observation` No authored client observation for readConfirmationQuarterlyTarget.（`cap-read-route-read-60166131-ac92-54a2-a968--03ed27b450dc5617731a11622d5ae115b0f273bd4999d4e1e70f70a2bf4eb4ab`、`interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-26"]`、`["interaction-2bb2f65dab5e7e1bae4afe0ae812db4bdfc7c0ff37144d9b2b3a3ec9c2b591ee","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-26"]`）
- `missing-observation` No authored client observation for readContractPerformanceAgreement.（`cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f`、`interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-27"]`、`["interaction-75f93024be0247c58c7f572e21663ec2fcd3511cdf756318f2adc0925b5ed312","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-27"]`）
- `missing-observation` No authored client observation for readContractPerformanceAgreement.（`cap-read-route-read-67bea59c-949a-5a85-bdf3--a3f28f8d50cd070d5830a468974d5d02210b70e8a67e9ea12482f45baff45b7f`、`interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-28"]`、`["interaction-b21d5e6be9aab20d97304d6dd69bd739c7a9afc37c1169f22dfe178be1ad6020","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-28"]`）
- `missing-observation` No authored client observation for readRequestAnnualTarget.（`cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf`、`interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-30"]`、`["interaction-5b7eac96b75b571261519c9b188a515fcb679484c8269d0c7ecac1279255a8e9","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-30"]`）
- `missing-observation` No authored client observation for readRequestAnnualTarget.（`cap-read-route-read-6d76d7fb-564c-5308-98fe--7a418616655305e3e15bcc3c5f99d68148a071aef5648aedf53c7ca368f7a0cf`、`interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-29"]`、`["interaction-c7ce8d31e3e94a3addfbaba477367a296e7c820fea82bdf06aa187167b384a80","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-29"]`）
- `missing-observation` No authored client observation for readConfirmationAchievement.（`cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30`、`interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-18"]`、`["interaction-240e1f3c034f7a2fb1fe9e465eceb0317ac83a49b5aaad23f7b0b80b58ecfdaf","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-18"]`）
- `missing-observation` No authored client observation for readConfirmationAchievement.（`cap-read-route-read-9c9ffc88-9178-535c-8a57--fe08210ba245d3e028193a090edfc39ffa511a143407bd838e103a3b53c21f30`、`interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-17"]`、`["interaction-fef31ece2a1bb1fb73a6d249ac0d3d02a0560b5687dd0de903f4711d04e38da3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-17"]`）
- `missing-observation` No authored client observation for readConfirmationQuarterReview.（`cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708`、`interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-23"]`、`["interaction-41a6da7d28dcb7c37a0e26d137409257df1100d06de11b7b332a043289b10893","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-23"]`）
- `missing-observation` No authored client observation for readConfirmationQuarterReview.（`cap-read-route-read-b0d1975e-f7b6-5b37-8029--b1957cb0760230184f1bedd93f1efc26fe291a72056c7799f97321735a964708`、`interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-24"]`、`["interaction-aff88f87ab05e71fb2b1a4c29e72deabfe1e36d6e34ebc36433dd88b12fa10b6","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-24"]`）
- `missing-observation` No authored client observation for readConfirmationQuarterLock.（`cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2`、`interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-21"]`、`["interaction-60acc07575f646ea5cae943f47a611fbd85b6240e77e77c795055e704c251562","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-21"]`）
- `missing-observation` No authored client observation for readConfirmationQuarterLock.（`cap-read-route-read-b1d8609e-b088-5f32-b71c--2c77b34e25a6553354926101fdb4f7f550db52b47bc52c68e5d62987a4aecfa2`、`interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-22"]`、`["interaction-caf144081bfabb7a69d65b363c5912b7b0a57408b14bedd582c99a7bb8c9a94b","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-22"]`）
- `missing-observation` No authored client observation for readConfirmationAnnualTarget.（`cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921`、`interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-20"]`、`["interaction-1a31c1c1d7e4616be3fdfa530b04cada3b39173bcc7be4dfe97606f5c7841b79","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-20"]`）
- `missing-observation` No authored client observation for readConfirmationAnnualTarget.（`cap-read-route-read-fed64d3b-b48c-5e9c-8b95--2c4c7f891e318957b8acda402d2a64662d8ecd354d37fbfaabb2381c023a4921`、`interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-19"]`、`["interaction-1b23fbd17916dfc3bffea79a3dbe9ec4fa9bafe9a4e3dd60fbc5cd296f04e2db","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-19"]`）
- `missing-observation` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterLock.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6`、`interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-13"]`、`["interaction-43036ac73e4b8364e9d0b1c1d0caf43527fafee4ffb589ad63c485e1430840ca","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-13"]`）
- `missing-observation` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterLock.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--43680766cff4efd6923518b44e9e8f79f51e8dc705e98905060a059e215f3eb6`、`interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-14"]`、`["interaction-6fa10fd023c248b45eb9912682822d4ffdfc56c2ec9574bc7d993ffdb5e0b357","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-14"]`）
- `missing-observation` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterlyTarget.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7`、`interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-16"]`、`["interaction-2f7acbdbe5d2af2a2f71d5dea785160808dedbbe1a5d4b5a2b79b932b90bd5c3","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-16"]`）
- `missing-observation` No authored client observation for read-from-request.quarterly-targetConfirmationQuarterlyTarget.（`cap-read-route-read-from-1b3d9a74-e6a5-5817--6abc5a9457e07506d45522d01c25707560212df79a83b07dad4991d702337cb7`、`interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-15"]`、`["interaction-d7430931f6ee16ec8e90a57fbf81581d793ba30f012ad6c44ea47c3888495563","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-15"]`）
- `missing-observation` No authored client observation for read-from-request.quarter-reviewConfirmationQuarterReview.（`cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f`、`interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-12"]`、`["interaction-ed3c798f08121bee490baf96935120a1f1c7d9118b887bd0ec7c9480487b1161","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-12"]`）
- `missing-observation` No authored client observation for read-from-request.quarter-reviewConfirmationQuarterReview.（`cap-read-route-read-from-29d20be9-ac57-5da7--10bf904a9ddadee598c4b00d0b79bcc187c7c73d0053165929be5e00f540009f`、`interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-11"]`、`["interaction-ef40b557668cb271630e28f4b6700332589496daf568e14387bf384e110f37e5","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-11"]`）
- `missing-observation` No authored client observation for read-from-contract.performance-agreementRequestAnnualTarget.（`cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee`、`interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-8"]`、`["interaction-6281c63df9ff3f678a891f7d654f58e840b67cfd98dead7e1af99de42bd64839","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-8"]`）
- `missing-observation` No authored client observation for read-from-contract.performance-agreementRequestAnnualTarget.（`cap-read-route-read-from-67bea59c-949a-5a85--b8b63264945ad2a2c31b0505b590f2f2a45cc3bee14a3820d491995d99042eee`、`interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-7"]`、`["interaction-9ce2dbed0fa6927bc1b02ffb9bb83e5e05b31017b798c0e955bbe4934a98c68f","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-7"]`）
- `missing-observation` No authored client observation for read-from-request.annual-targetConfirmationAnnualTarget.（`cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6`、`interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-10"]`、`["interaction-c12e4546e3d6eb006872c30e08d02f2b9af4c20fb89d12e9c16e45a618c19667","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-10"]`）
- `missing-observation` No authored client observation for read-from-request.annual-targetConfirmationAnnualTarget.（`cap-read-route-read-from-6d76d7fb-564c-5308--b95cacb354d059eb6a2f75c90bd07e37dbc6b1d013a3c44770902569bcb5e7b6`、`interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e`、`["read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-9"]`、`["interaction-d05277c74377aee00e9296ebcb86b646a83f755438a32b2ba8fb5726702bb30e","read.context-performance-contract-94682fe362f4","read.context-performance-contract-94682fe362f4#get-9"]`）
