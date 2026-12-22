# 业务调用说明

[研发任务](tasks.md) · [实现计划](plan.json) · [HTTP 验收计划](../../acceptance/evidence-acceptance.json)

<a id="cap-read-route-ledger-74042a2d-123f-56fa-ae9-eb6f323b0d647ae3f9297696d872e1dae51adc5b52a5162c07cafd7a10208e5e"></a>

## [读取资源集合](slices/cap-read-route-ledger-74042a2d-123f-56fa-ae9-eb6f323b0d647ae3f9297696d872e1dae51adc5b52a5162c07cafd7a10208e5e.json)

<a id="cap-read-route-ledger-74042a2d-123f-56fa-ae9-eb6f323b0d647ae3f9297696d872e1dae51adc5b52a5162c07cafd7a10208e5e--interaction-91f6b2cedfbbef6af74d54829de8f43a19b46f0270f040826a2711aa98550f69"></a>

### 读取资源集合

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#review` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-67be938fec728f9f43cbb093e971d7f7b6bc6c42b26e9e69fa5868e39d045704) · [前端对接](tasks.md#implementation-task-373fadff9442365c489febe7bb1a390366b03b9a9945716456624dce98dbbe72) · [HTTP 验收](tasks.md#implementation-task-d8069e929a0f75a1db49f3830c1717fe6696762b07423639e33bd4afd41cfdbe)
- **成功结果** `74042a2d-123f-56fa-ae9d-69f7a1885297` · `74042a2d-123f-56fa-ae9d-69f7a1885297.id` · `74042a2d-123f-56fa-ae9d-69f7a1885297.started_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.expired_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.reconsideration`

<a id="cap-read-route-ledger-74042a2d-123f-56fa-ae9-eb6f323b0d647ae3f9297696d872e1dae51adc5b52a5162c07cafd7a10208e5e--interaction-91f6b2cedfbbef6af74d54829de8f43a19b46f0270f040826a2711aa98550f69--e8db02324ff86fe5fbb0630fd9f5c36abe2507e8e929a2ea9251b339991b26af"></a>

#### `read.context-coverage-ee32a4f41f9f#get-2`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `ledgerRequestAssessment` · `GET /coverages/{contractId}/assessments`
- **场景前置** `approved-claim-payout#review` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-ledger-74042a2d-123f-56fa-ae9-eb6f323b0d647ae3f9297696d872e1dae51adc5b52a5162c07cafd7a10208e5e--interaction-966fa4e04652a395e62eaf1c769689514479e220d293058ed7ea4d760c1fe6af"></a>

### 读取资源集合

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#review` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-67be938fec728f9f43cbb093e971d7f7b6bc6c42b26e9e69fa5868e39d045704) · [前端对接](tasks.md#implementation-task-373fadff9442365c489febe7bb1a390366b03b9a9945716456624dce98dbbe72) · [HTTP 验收](tasks.md#implementation-task-d8069e929a0f75a1db49f3830c1717fe6696762b07423639e33bd4afd41cfdbe)
- **成功结果** `74042a2d-123f-56fa-ae9d-69f7a1885297` · `74042a2d-123f-56fa-ae9d-69f7a1885297.id` · `74042a2d-123f-56fa-ae9d-69f7a1885297.started_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.expired_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.reconsideration`

<a id="cap-read-route-ledger-74042a2d-123f-56fa-ae9-eb6f323b0d647ae3f9297696d872e1dae51adc5b52a5162c07cafd7a10208e5e--interaction-966fa4e04652a395e62eaf1c769689514479e220d293058ed7ea4d760c1fe6af--058201671c8a2e0b9ad36c27ad1c54d0d626c836abd231f2c063828ba9918c61"></a>

#### `read.context-coverage-ee32a4f41f9f#get-1`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `ledgerRequestAssessment` · `GET /coverages/{contractId}/assessments`
- **场景前置** `approved-claim-payout#review` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-list-19c6f0d5-8e68-57e7-a2ea--3624760ecbf6d7ae7c50bdfef8e804866edabdcef705dc432c3d6c2979cb9362"></a>

## [单次事故财产保单列表](slices/cap-read-route-list-19c6f0d5-8e68-57e7-a2ea--3624760ecbf6d7ae7c50bdfef8e804866edabdcef705dc432c3d6c2979cb9362.json)

<a id="cap-read-route-list-19c6f0d5-8e68-57e7-a2ea--3624760ecbf6d7ae7c50bdfef8e804866edabdcef705dc432c3d6c2979cb9362--interaction-054cfc653e30538fbb396d6ea3df39e1bc5ba0388b4d462cf1cc4987fa45e478"></a>

### 单次事故财产保单列表

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-bdbc760d37270e49b2ffeb8a232d54f5cff4cd514c29607ba116974480afd132) · [前端对接](tasks.md#implementation-task-53f668aa5391a1591d829eb8d8e2cc8c6c6ebd1217c5e0e99f0ff2442f84f184) · [HTTP 验收](tasks.md#implementation-task-ae55dd174babce7f2f98557429444b812945b2c7572b4f43e5f7a24a6256866c)
- **成功结果** `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.id` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.signed_at` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.product` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.deductible_minor` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.limit_minor` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.coverage_percent`

<a id="cap-read-route-list-19c6f0d5-8e68-57e7-a2ea--3624760ecbf6d7ae7c50bdfef8e804866edabdcef705dc432c3d6c2979cb9362--interaction-054cfc653e30538fbb396d6ea3df39e1bc5ba0388b4d462cf1cc4987fa45e478--9160161700a7da3063f5a9b1a4b4cc859a772bc0a54fb03704c3e96a5a53de0e"></a>

#### `read.context-coverage-ee32a4f41f9f#get-3`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `listContractCoverage` · `GET /coverages`
- **场景前置** `approved-claim-payout#policy`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-19c6f0d5-8e68-57e7-a2ea--3624760ecbf6d7ae7c50bdfef8e804866edabdcef705dc432c3d6c2979cb9362--interaction-82073492ffdb68c2f757310f0b5d1e0ae16610de0cf0f6d3b42f3ccd0a577f25"></a>

### 单次事故财产保单列表

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-bdbc760d37270e49b2ffeb8a232d54f5cff4cd514c29607ba116974480afd132) · [前端对接](tasks.md#implementation-task-53f668aa5391a1591d829eb8d8e2cc8c6c6ebd1217c5e0e99f0ff2442f84f184) · [HTTP 验收](tasks.md#implementation-task-ae55dd174babce7f2f98557429444b812945b2c7572b4f43e5f7a24a6256866c)
- **成功结果** `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.id` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.signed_at` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.product` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.deductible_minor` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.limit_minor` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.coverage_percent`

<a id="cap-read-route-list-19c6f0d5-8e68-57e7-a2ea--3624760ecbf6d7ae7c50bdfef8e804866edabdcef705dc432c3d6c2979cb9362--interaction-82073492ffdb68c2f757310f0b5d1e0ae16610de0cf0f6d3b42f3ccd0a577f25--afd8cf0f896a32b56c146f2783d3468b82b49fbebeeb83afc11f25436a2e269b"></a>

#### `read.context-coverage-ee32a4f41f9f#get-4`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `listContractCoverage` · `GET /coverages`
- **场景前置** `approved-claim-payout#policy`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-19c6f0d5-8e68-57e7-a2ea--561c5799488c3313692956a44f90d3b8eadf988232d74669838bd276f48dc30a"></a>

## [读取资源详情](slices/cap-read-route-read-19c6f0d5-8e68-57e7-a2ea--561c5799488c3313692956a44f90d3b8eadf988232d74669838bd276f48dc30a.json)

<a id="cap-read-route-read-19c6f0d5-8e68-57e7-a2ea--561c5799488c3313692956a44f90d3b8eadf988232d74669838bd276f48dc30a--interaction-017691a8ac3632ace653334e10b5030fdae3ffcda51431fdd016d97b1c22394d"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-363ab853bee296d9cf96a23cba72d1827724c895ba6314814abe5ceb874acb34) · [前端对接](tasks.md#implementation-task-f8bbd3b786848bd1d7ee4fd3b6b9353dbabe14d9d069c4e570295399fc6b5fde) · [HTTP 验收](tasks.md#implementation-task-63ec989ec68232a7eb7133710e771725d9d6ae0a056e0ca0ee4a0b357e93d7f4)
- **成功结果** `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.id` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.signed_at` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.product` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.deductible_minor` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.limit_minor` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.coverage_percent`

<a id="cap-read-route-read-19c6f0d5-8e68-57e7-a2ea--561c5799488c3313692956a44f90d3b8eadf988232d74669838bd276f48dc30a--interaction-017691a8ac3632ace653334e10b5030fdae3ffcda51431fdd016d97b1c22394d--01eebf3f94842bf2b4d34a090095fab976e1a9168d99948e1f9f8c6f44eca8c1"></a>

#### `read.context-coverage-ee32a4f41f9f#get-40`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readContractCoverage` · `GET /coverages/{contractId}`
- **场景前置** `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-19c6f0d5-8e68-57e7-a2ea--561c5799488c3313692956a44f90d3b8eadf988232d74669838bd276f48dc30a--interaction-97b6480ebda56aa57110b0241d1584991092378915f51b13f843de0f2c6cc33b"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-363ab853bee296d9cf96a23cba72d1827724c895ba6314814abe5ceb874acb34) · [前端对接](tasks.md#implementation-task-f8bbd3b786848bd1d7ee4fd3b6b9353dbabe14d9d069c4e570295399fc6b5fde) · [HTTP 验收](tasks.md#implementation-task-63ec989ec68232a7eb7133710e771725d9d6ae0a056e0ca0ee4a0b357e93d7f4)
- **成功结果** `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.id` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.signed_at` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.product` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.deductible_minor` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.limit_minor` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.coverage_percent`

<a id="cap-read-route-read-19c6f0d5-8e68-57e7-a2ea--561c5799488c3313692956a44f90d3b8eadf988232d74669838bd276f48dc30a--interaction-97b6480ebda56aa57110b0241d1584991092378915f51b13f843de0f2c6cc33b--6089fb926e0703c03017d16e41b3100939aa69427bb97861572dd6f3178000e3"></a>

#### `read.context-coverage-ee32a4f41f9f#get-39`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readContractCoverage` · `GET /coverages/{contractId}`
- **场景前置** `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-1a1a757b-4229-564c-a018--59cc38c8ad9a2a0bb281fd013360fe5083ffcf884f51e1c5e584cb2d904685b9"></a>

## [读取资源详情](slices/cap-read-route-read-1a1a757b-4229-564c-a018--59cc38c8ad9a2a0bb281fd013360fe5083ffcf884f51e1c5e584cb2d904685b9.json)

<a id="cap-read-route-read-1a1a757b-4229-564c-a018--59cc38c8ad9a2a0bb281fd013360fe5083ffcf884f51e1c5e584cb2d904685b9--interaction-56bddb69051ad3425eb95b6dee4023ac36c7ae24c1928f730e4c0fa807e19619"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#estimate`
- **关联任务** [服务端](tasks.md#implementation-task-7e962074cf654ad07146bfdfba28d98f1891ac65c96df95b17828503a515cefc) · [前端对接](tasks.md#implementation-task-624ba37451b2db7ba1ed3a3b81f52eb0cd6d86b1a6884aebc0efac5477811cae) · [HTTP 验收](tasks.md#implementation-task-eb507b06234947878dc326c938ad4eabb8472063269730e35c594714ccc8b6b8)
- **成功结果** `1a1a757b-4229-564c-a018-42e8ca9347fd` · `1a1a757b-4229-564c-a018-42e8ca9347fd.id` · `1a1a757b-4229-564c-a018-42e8ca9347fd.confirmed_at` · `1a1a757b-4229-564c-a018-42e8ca9347fd.proof_ref` · `1a1a757b-4229-564c-a018-42e8ca9347fd.accident_code` · `1a1a757b-4229-564c-a018-42e8ca9347fd.issuer` · `1a1a757b-4229-564c-a018-42e8ca9347fd.loss_minor`

<a id="cap-read-route-read-1a1a757b-4229-564c-a018--59cc38c8ad9a2a0bb281fd013360fe5083ffcf884f51e1c5e584cb2d904685b9--interaction-56bddb69051ad3425eb95b6dee4023ac36c7ae24c1928f730e4c0fa807e19619--bb1f3312a9b9caa19063ee8d84162e9eb0940d8c42a0e2eadba4a5df65246dfa"></a>

#### `read.context-coverage-ee32a4f41f9f#get-36`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readConfirmationLossVerification` · `GET /loss-verification-confirmations/{lossVerificationConfirmationId}`
- **场景前置** `approved-claim-payout#estimate`
- **资源绑定** `lossVerificationConfirmationId` 来自 `read_9_lossVerificationConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-1a1a757b-4229-564c-a018--59cc38c8ad9a2a0bb281fd013360fe5083ffcf884f51e1c5e584cb2d904685b9--interaction-7c450a1661308e7a92b7de4f8603dc1487cc6ee6bb6d89debdeeb34bace151b1"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#estimate`
- **关联任务** [服务端](tasks.md#implementation-task-7e962074cf654ad07146bfdfba28d98f1891ac65c96df95b17828503a515cefc) · [前端对接](tasks.md#implementation-task-624ba37451b2db7ba1ed3a3b81f52eb0cd6d86b1a6884aebc0efac5477811cae) · [HTTP 验收](tasks.md#implementation-task-eb507b06234947878dc326c938ad4eabb8472063269730e35c594714ccc8b6b8)
- **成功结果** `1a1a757b-4229-564c-a018-42e8ca9347fd` · `1a1a757b-4229-564c-a018-42e8ca9347fd.id` · `1a1a757b-4229-564c-a018-42e8ca9347fd.confirmed_at` · `1a1a757b-4229-564c-a018-42e8ca9347fd.proof_ref` · `1a1a757b-4229-564c-a018-42e8ca9347fd.accident_code` · `1a1a757b-4229-564c-a018-42e8ca9347fd.issuer` · `1a1a757b-4229-564c-a018-42e8ca9347fd.loss_minor`

<a id="cap-read-route-read-1a1a757b-4229-564c-a018--59cc38c8ad9a2a0bb281fd013360fe5083ffcf884f51e1c5e584cb2d904685b9--interaction-7c450a1661308e7a92b7de4f8603dc1487cc6ee6bb6d89debdeeb34bace151b1--6bd942249bbf95559cf7b28692d2e37fb108c9a32e670ae1ea83b6d32de6e07d"></a>

#### `read.context-coverage-ee32a4f41f9f#get-35`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readConfirmationLossVerification` · `GET /loss-verification-confirmations/{lossVerificationConfirmationId}`
- **场景前置** `approved-claim-payout#estimate`
- **资源绑定** `lossVerificationConfirmationId` 来自 `read_9_lossVerificationConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-1a1d172b-ed67-5126-a09f--51c202a6463728827cb56308a54e4ec052d99123b9d9b33b91e4342a103c2831"></a>

## [读取资源详情](slices/cap-read-route-read-1a1d172b-ed67-5126-a09f--51c202a6463728827cb56308a54e4ec052d99123b9d9b33b91e4342a103c2831.json)

<a id="cap-read-route-read-1a1d172b-ed67-5126-a09f--51c202a6463728827cb56308a54e4ec052d99123b9d9b33b91e4342a103c2831--interaction-6d8057d5e78ba42dd7ddf02f4aace19e4ee51fad5c17f7e7d176f0a62044c482"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#accepted`
- **关联任务** [服务端](tasks.md#implementation-task-5a7e4de297e5a65ce70b16da94a3da6fdc2382b9ac3bbf5c610309b989c1662a) · [前端对接](tasks.md#implementation-task-ba141db3c6b5b0049bcc25207519bde5604284bb3b3894b7d7a08497c0c3063b) · [HTTP 验收](tasks.md#implementation-task-7d453d654cd1c63f5c5dee43089e0d6d1be2ddde6c46009e7f53d1612e81a399)
- **成功结果** `1a1d172b-ed67-5126-a09f-d0d0063ba266` · `1a1d172b-ed67-5126-a09f-d0d0063ba266.id` · `1a1d172b-ed67-5126-a09f-d0d0063ba266.confirmed_at`

<a id="cap-read-route-read-1a1d172b-ed67-5126-a09f--51c202a6463728827cb56308a54e4ec052d99123b9d9b33b91e4342a103c2831--interaction-6d8057d5e78ba42dd7ddf02f4aace19e4ee51fad5c17f7e7d176f0a62044c482--d0bcd34787df8240f344ab1d83ab505c36e433e34bda54b46d705d334f924298"></a>

#### `read.context-coverage-ee32a4f41f9f#get-27`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readConfirmationClaimIntake` · `GET /claim-intakes/{claimIntakeId}`
- **场景前置** `approved-claim-payout#accepted`
- **资源绑定** `claimIntakeId` 来自 `read_6_claimIntakeId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-1a1d172b-ed67-5126-a09f--51c202a6463728827cb56308a54e4ec052d99123b9d9b33b91e4342a103c2831--interaction-d0563d571a40b9cc704fd4a3eca16740b62fb1bc2f7fe2303e39f4f55d86e837"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#accepted`
- **关联任务** [服务端](tasks.md#implementation-task-5a7e4de297e5a65ce70b16da94a3da6fdc2382b9ac3bbf5c610309b989c1662a) · [前端对接](tasks.md#implementation-task-ba141db3c6b5b0049bcc25207519bde5604284bb3b3894b7d7a08497c0c3063b) · [HTTP 验收](tasks.md#implementation-task-7d453d654cd1c63f5c5dee43089e0d6d1be2ddde6c46009e7f53d1612e81a399)
- **成功结果** `1a1d172b-ed67-5126-a09f-d0d0063ba266` · `1a1d172b-ed67-5126-a09f-d0d0063ba266.id` · `1a1d172b-ed67-5126-a09f-d0d0063ba266.confirmed_at`

<a id="cap-read-route-read-1a1d172b-ed67-5126-a09f--51c202a6463728827cb56308a54e4ec052d99123b9d9b33b91e4342a103c2831--interaction-d0563d571a40b9cc704fd4a3eca16740b62fb1bc2f7fe2303e39f4f55d86e837--cc860c97670fff332fc85794049e630a4a580bfeb46e3a1780c68ba83a191a4b"></a>

#### `read.context-coverage-ee32a4f41f9f#get-28`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readConfirmationClaimIntake` · `GET /claim-intakes/{claimIntakeId}`
- **场景前置** `approved-claim-payout#accepted`
- **资源绑定** `claimIntakeId` 来自 `read_6_claimIntakeId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-1f652a3e-8944-582b-af8d--b1a8735543b0d6220c38a5add75882b7432a895a649160730f986ef4cfe17df4"></a>

## [读取资源详情](slices/cap-read-route-read-1f652a3e-8944-582b-af8d--b1a8735543b0d6220c38a5add75882b7432a895a649160730f986ef4cfe17df4.json)

<a id="cap-read-route-read-1f652a3e-8944-582b-af8d--b1a8735543b0d6220c38a5add75882b7432a895a649160730f986ef4cfe17df4--interaction-34de8647c2d27b2c3ba1d2222d9c9ccd2a26765fd11fd5d8bedc29e4d86099a8"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#invoice-request`
- **关联任务** [服务端](tasks.md#implementation-task-5f5eea64cdaabdafd7dd3b113fc8cc131fb333d28f9394e19672f1c9f1ac3b25) · [前端对接](tasks.md#implementation-task-65abf820aa8af90d18b448954840eacb6abad8c76ed31e5e74844e1da9b2712e) · [HTTP 验收](tasks.md#implementation-task-bac36e1458339b69d5237e4b47c3ddf5dbac73808d61eca101b042a587e4ee92)
- **成功结果** `1f652a3e-8944-582b-af8d-29c699ff1ad6` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.id` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.started_at` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.expired_at`

<a id="cap-read-route-read-1f652a3e-8944-582b-af8d--b1a8735543b0d6220c38a5add75882b7432a895a649160730f986ef4cfe17df4--interaction-34de8647c2d27b2c3ba1d2222d9c9ccd2a26765fd11fd5d8bedc29e4d86099a8--2f2ee02e99f0e8c2722073b7d2e2e6d838785e45db70afa551459108d8991014"></a>

#### `read.context-coverage-ee32a4f41f9f#get-48`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readRequestInvoiceVerification` · `GET /invoice-verification-requests/{invoiceVerificationRequestId}`
- **场景前置** `approved-claim-payout#invoice-request`
- **资源绑定** `invoiceVerificationRequestId` 来自 `approved-claim-payout_capture_12_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-1f652a3e-8944-582b-af8d--b1a8735543b0d6220c38a5add75882b7432a895a649160730f986ef4cfe17df4--interaction-794d08dddf969c3ac0b803d135eeb59cf51f1c329d116837bcc7f9782b595a32"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#invoice-request`
- **关联任务** [服务端](tasks.md#implementation-task-5f5eea64cdaabdafd7dd3b113fc8cc131fb333d28f9394e19672f1c9f1ac3b25) · [前端对接](tasks.md#implementation-task-65abf820aa8af90d18b448954840eacb6abad8c76ed31e5e74844e1da9b2712e) · [HTTP 验收](tasks.md#implementation-task-bac36e1458339b69d5237e4b47c3ddf5dbac73808d61eca101b042a587e4ee92)
- **成功结果** `1f652a3e-8944-582b-af8d-29c699ff1ad6` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.id` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.started_at` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.expired_at`

<a id="cap-read-route-read-1f652a3e-8944-582b-af8d--b1a8735543b0d6220c38a5add75882b7432a895a649160730f986ef4cfe17df4--interaction-794d08dddf969c3ac0b803d135eeb59cf51f1c329d116837bcc7f9782b595a32--1e5d0dbffeaf87b764ac56235bf1bd87e65e57abdcf1c88ffd696734d3b7ad28"></a>

#### `read.context-coverage-ee32a4f41f9f#get-47`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readRequestInvoiceVerification` · `GET /invoice-verification-requests/{invoiceVerificationRequestId}`
- **场景前置** `approved-claim-payout#invoice-request`
- **资源绑定** `invoiceVerificationRequestId` 来自 `approved-claim-payout_capture_12_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-533b66c0-7261-5e4c-a496--7b9adacb14c8273d5a9a998898649d980c2a1277c2e47c7d77de22bb53c67dfb"></a>

## [读取资源详情](slices/cap-read-route-read-533b66c0-7261-5e4c-a496--7b9adacb14c8273d5a9a998898649d980c2a1277c2e47c7d77de22bb53c67dfb.json)

<a id="cap-read-route-read-533b66c0-7261-5e4c-a496--7b9adacb14c8273d5a9a998898649d980c2a1277c2e47c7d77de22bb53c67dfb--interaction-9db85b5d1cf7d41e412fab6747747cc0a9415a0fb7fae52984493ec4a90949fb"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#invoice`
- **关联任务** [服务端](tasks.md#implementation-task-7457b5d2c2231f786097db63344f70edad7dc0e4567b5af7d69092dbc2893011) · [前端对接](tasks.md#implementation-task-09bd28d4433684171bd640b5c321d295ff143111d90b4ce361e86089e9f26e23) · [HTTP 验收](tasks.md#implementation-task-aecdf623130399ac20eeb85cfac11336bf9339a691ac5e580b1056e0248814a2)
- **成功结果** `533b66c0-7261-5e4c-a496-81f0e3a6fd0e` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.id` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.confirmed_at` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.proof_ref` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.accident_code` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.issuer` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.invoice_minor`

<a id="cap-read-route-read-533b66c0-7261-5e4c-a496--7b9adacb14c8273d5a9a998898649d980c2a1277c2e47c7d77de22bb53c67dfb--interaction-9db85b5d1cf7d41e412fab6747747cc0a9415a0fb7fae52984493ec4a90949fb--6641fb61325ecc9cf5ab0270c7861a7058e61e72586226a92ff90f46936f1b55"></a>

#### `read.context-coverage-ee32a4f41f9f#get-34`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readConfirmationInvoiceVerification` · `GET /invoice-verification-confirmations/{invoiceVerificationConfirmationId}`
- **场景前置** `approved-claim-payout#invoice`
- **资源绑定** `invoiceVerificationConfirmationId` 来自 `read_13_invoiceVerificationConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-533b66c0-7261-5e4c-a496--7b9adacb14c8273d5a9a998898649d980c2a1277c2e47c7d77de22bb53c67dfb--interaction-df25e51e81b0070b9a0649027f02e34322d9d6fdd53998fe534265957f6190f2"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#invoice`
- **关联任务** [服务端](tasks.md#implementation-task-7457b5d2c2231f786097db63344f70edad7dc0e4567b5af7d69092dbc2893011) · [前端对接](tasks.md#implementation-task-09bd28d4433684171bd640b5c321d295ff143111d90b4ce361e86089e9f26e23) · [HTTP 验收](tasks.md#implementation-task-aecdf623130399ac20eeb85cfac11336bf9339a691ac5e580b1056e0248814a2)
- **成功结果** `533b66c0-7261-5e4c-a496-81f0e3a6fd0e` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.id` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.confirmed_at` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.proof_ref` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.accident_code` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.issuer` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.invoice_minor`

<a id="cap-read-route-read-533b66c0-7261-5e4c-a496--7b9adacb14c8273d5a9a998898649d980c2a1277c2e47c7d77de22bb53c67dfb--interaction-df25e51e81b0070b9a0649027f02e34322d9d6fdd53998fe534265957f6190f2--7ef8057e25c41ab7d500cbd888c7462f23116f14ee55e62a4245856f39b8e527"></a>

#### `read.context-coverage-ee32a4f41f9f#get-33`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readConfirmationInvoiceVerification` · `GET /invoice-verification-confirmations/{invoiceVerificationConfirmationId}`
- **场景前置** `approved-claim-payout#invoice`
- **资源绑定** `invoiceVerificationConfirmationId` 来自 `read_13_invoiceVerificationConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-74042a2d-123f-56fa-ae9d--991d05e8e2cdea5eb0fe4e313d96df0756bbb847ea94ebdfd573184e658d1f8d"></a>

## [读取资源详情](slices/cap-read-route-read-74042a2d-123f-56fa-ae9d--991d05e8e2cdea5eb0fe4e313d96df0756bbb847ea94ebdfd573184e658d1f8d.json)

<a id="cap-read-route-read-74042a2d-123f-56fa-ae9d--991d05e8e2cdea5eb0fe4e313d96df0756bbb847ea94ebdfd573184e658d1f8d--interaction-4ea36d8f65c34b30da07446b4d5cf245c90bbe7e99771ccada0986e059bde834"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#review`
- **关联任务** [服务端](tasks.md#implementation-task-f9ecdc3f47c2276b1ef172fe94d160897b34b678a04614a26cf53e00b6934fbf) · [前端对接](tasks.md#implementation-task-f82ae438f972eb444ef0e5815526145929f699e45b2637af006fa2e5a975ce1f) · [HTTP 验收](tasks.md#implementation-task-03392e18f751337387c0884b0abba7e2511566adb6340ced3daa261ac86fd239)
- **成功结果** `74042a2d-123f-56fa-ae9d-69f7a1885297` · `74042a2d-123f-56fa-ae9d-69f7a1885297.id` · `74042a2d-123f-56fa-ae9d-69f7a1885297.started_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.expired_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.reconsideration`

<a id="cap-read-route-read-74042a2d-123f-56fa-ae9d--991d05e8e2cdea5eb0fe4e313d96df0756bbb847ea94ebdfd573184e658d1f8d--interaction-4ea36d8f65c34b30da07446b4d5cf245c90bbe7e99771ccada0986e059bde834--2aa0d922e9be96037d512d14eebd7dd7895943be4a0e0f16faa0d1aa43bd3a10"></a>

#### `read.context-coverage-ee32a4f41f9f#get-41`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readRequestAssessment` · `GET /assessments/{assessmentId}`
- **场景前置** `approved-claim-payout#review`
- **资源绑定** `assessmentId` 来自 `approved-claim-payout_capture_15_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-74042a2d-123f-56fa-ae9d--991d05e8e2cdea5eb0fe4e313d96df0756bbb847ea94ebdfd573184e658d1f8d--interaction-90c5b31fbfb17468f19369b17e19b2bd34921bbe4d099c519261d5a2793fa5d3"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#review`
- **关联任务** [服务端](tasks.md#implementation-task-f9ecdc3f47c2276b1ef172fe94d160897b34b678a04614a26cf53e00b6934fbf) · [前端对接](tasks.md#implementation-task-f82ae438f972eb444ef0e5815526145929f699e45b2637af006fa2e5a975ce1f) · [HTTP 验收](tasks.md#implementation-task-03392e18f751337387c0884b0abba7e2511566adb6340ced3daa261ac86fd239)
- **成功结果** `74042a2d-123f-56fa-ae9d-69f7a1885297` · `74042a2d-123f-56fa-ae9d-69f7a1885297.id` · `74042a2d-123f-56fa-ae9d-69f7a1885297.started_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.expired_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.reconsideration`

<a id="cap-read-route-read-74042a2d-123f-56fa-ae9d--991d05e8e2cdea5eb0fe4e313d96df0756bbb847ea94ebdfd573184e658d1f8d--interaction-90c5b31fbfb17468f19369b17e19b2bd34921bbe4d099c519261d5a2793fa5d3--b856be16f2eef2e58f03f1a965f8a72308ac995815697ba2689ecdd7869db7c8"></a>

#### `read.context-coverage-ee32a4f41f9f#get-42`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readRequestAssessment` · `GET /assessments/{assessmentId}`
- **场景前置** `approved-claim-payout#review`
- **资源绑定** `assessmentId` 来自 `approved-claim-payout_capture_15_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-a43e33a6-f5d8-5bb6-a663--2a36dd1d5f686ece339f9105bdba48ea435cf057908d73cd6c37e47dbd9c6cf7"></a>

## [读取资源详情](slices/cap-read-route-read-a43e33a6-f5d8-5bb6-a663--2a36dd1d5f686ece339f9105bdba48ea435cf057908d73cd6c37e47dbd9c6cf7.json)

<a id="cap-read-route-read-a43e33a6-f5d8-5bb6-a663--2a36dd1d5f686ece339f9105bdba48ea435cf057908d73cd6c37e47dbd9c6cf7--interaction-6449ea83393f76ab6f037cd9f6ac84b9276d5f0405d084276ccc1ea6845d7eae"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#approved`
- **关联任务** [服务端](tasks.md#implementation-task-4706c85e27857d93afd979116ad5e098cd82e0e569d394c371a0d177db0143a5) · [前端对接](tasks.md#implementation-task-97da590de49106d5bd0614e2c6d190e05ac4be112a4ab3cb4b4c494e4ffc843f) · [HTTP 验收](tasks.md#implementation-task-1a38224132c14eab1e40c800006790d71d22c4a671c00f254115cf7ae33058a5)
- **成功结果** `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.id` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.confirmed_at` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.approved` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.reason` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.amount_minor`

<a id="cap-read-route-read-a43e33a6-f5d8-5bb6-a663--2a36dd1d5f686ece339f9105bdba48ea435cf057908d73cd6c37e47dbd9c6cf7--interaction-6449ea83393f76ab6f037cd9f6ac84b9276d5f0405d084276ccc1ea6845d7eae--e3ff59d6e734402021b0d588f0d5674a1609b9e2308d686039bd822f8c848375"></a>

#### `read.context-coverage-ee32a4f41f9f#get-30`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readConfirmationDecision` · `GET /decisions/{decisionId}`
- **场景前置** `approved-claim-payout#approved`
- **资源绑定** `decisionId` 来自 `approved-claim-payout_capture_17_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-a43e33a6-f5d8-5bb6-a663--2a36dd1d5f686ece339f9105bdba48ea435cf057908d73cd6c37e47dbd9c6cf7--interaction-ad4204c25810066bf11312de3883726573e326e3e5cd619981c1ee78407bb9f8"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#approved`
- **关联任务** [服务端](tasks.md#implementation-task-4706c85e27857d93afd979116ad5e098cd82e0e569d394c371a0d177db0143a5) · [前端对接](tasks.md#implementation-task-97da590de49106d5bd0614e2c6d190e05ac4be112a4ab3cb4b4c494e4ffc843f) · [HTTP 验收](tasks.md#implementation-task-1a38224132c14eab1e40c800006790d71d22c4a671c00f254115cf7ae33058a5)
- **成功结果** `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.id` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.confirmed_at` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.approved` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.reason` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.amount_minor`

<a id="cap-read-route-read-a43e33a6-f5d8-5bb6-a663--2a36dd1d5f686ece339f9105bdba48ea435cf057908d73cd6c37e47dbd9c6cf7--interaction-ad4204c25810066bf11312de3883726573e326e3e5cd619981c1ee78407bb9f8--fc92cc6e12ae192975b13818b469b2de716b6cb3755ff73537fafa46dc86d137"></a>

#### `read.context-coverage-ee32a4f41f9f#get-29`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readConfirmationDecision` · `GET /decisions/{decisionId}`
- **场景前置** `approved-claim-payout#approved`
- **资源绑定** `decisionId` 来自 `approved-claim-payout_capture_17_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-a8f31185-3db5-5f36-af6c--416e22750ba64f663947417e55426b179830e1cc538370e0190890a2c5519a62"></a>

## [读取资源详情](slices/cap-read-route-read-a8f31185-3db5-5f36-af6c--416e22750ba64f663947417e55426b179830e1cc538370e0190890a2c5519a62.json)

<a id="cap-read-route-read-a8f31185-3db5-5f36-af6c--416e22750ba64f663947417e55426b179830e1cc538370e0190890a2c5519a62--interaction-1b85b31d2eba20bf13e98a47986ebcfc98e83fe49c8061b7c37a8db28267a68f"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#estimate-request`
- **关联任务** [服务端](tasks.md#implementation-task-22e92ceeb44ed266d82e1c146847ffcbae01305b98909f06f6e2d174b4bc9e32) · [前端对接](tasks.md#implementation-task-67a090ecc39ac14db1edb104a3911351620045e6321a2759bf2169c8a8103889) · [HTTP 验收](tasks.md#implementation-task-ff6317fedbba13f39d11f730f345959f0d3f0846a0355d9ce5ba041379b0013e)
- **成功结果** `a8f31185-3db5-5f36-af6c-9055f2ea8dac` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.id` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.started_at` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.expired_at`

<a id="cap-read-route-read-a8f31185-3db5-5f36-af6c--416e22750ba64f663947417e55426b179830e1cc538370e0190890a2c5519a62--interaction-1b85b31d2eba20bf13e98a47986ebcfc98e83fe49c8061b7c37a8db28267a68f--e5128196d3c8536575e7c58400ef3a2f25fb047327cef57ba2d8e7b0b7ac3976"></a>

#### `read.context-coverage-ee32a4f41f9f#get-50`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readRequestLossVerification` · `GET /loss-verification-requests/{lossVerificationRequestId}`
- **场景前置** `approved-claim-payout#estimate-request`
- **资源绑定** `lossVerificationRequestId` 来自 `approved-claim-payout_capture_8_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-a8f31185-3db5-5f36-af6c--416e22750ba64f663947417e55426b179830e1cc538370e0190890a2c5519a62--interaction-6b68d4b7de318d77a5567a8c5d1d38b53e01f0ed98a97c6fbed9ecb54710f5b5"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#estimate-request`
- **关联任务** [服务端](tasks.md#implementation-task-22e92ceeb44ed266d82e1c146847ffcbae01305b98909f06f6e2d174b4bc9e32) · [前端对接](tasks.md#implementation-task-67a090ecc39ac14db1edb104a3911351620045e6321a2759bf2169c8a8103889) · [HTTP 验收](tasks.md#implementation-task-ff6317fedbba13f39d11f730f345959f0d3f0846a0355d9ce5ba041379b0013e)
- **成功结果** `a8f31185-3db5-5f36-af6c-9055f2ea8dac` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.id` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.started_at` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.expired_at`

<a id="cap-read-route-read-a8f31185-3db5-5f36-af6c--416e22750ba64f663947417e55426b179830e1cc538370e0190890a2c5519a62--interaction-6b68d4b7de318d77a5567a8c5d1d38b53e01f0ed98a97c6fbed9ecb54710f5b5--6e9feaf073f7855ff6aab28eea42298ebb1308bae454ecd8e8b20d9bc420761e"></a>

#### `read.context-coverage-ee32a4f41f9f#get-49`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readRequestLossVerification` · `GET /loss-verification-requests/{lossVerificationRequestId}`
- **场景前置** `approved-claim-payout#estimate-request`
- **资源绑定** `lossVerificationRequestId` 来自 `approved-claim-payout_capture_8_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-af1ad662-65e0-53c5-a16e--d09b4397907844525cdbac5d04bf9f01d644980f20d851fc69246c6e70aae48b"></a>

## [读取资源详情](slices/cap-read-route-read-af1ad662-65e0-53c5-a16e--d09b4397907844525cdbac5d04bf9f01d644980f20d851fc69246c6e70aae48b.json)

<a id="cap-read-route-read-af1ad662-65e0-53c5-a16e--d09b4397907844525cdbac5d04bf9f01d644980f20d851fc69246c6e70aae48b--interaction-0be872115d959c872102112247bce225e231a7f42882c4f6fc290f5eff2e2a9b"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#report-request`
- **关联任务** [服务端](tasks.md#implementation-task-ea6ce535cda2daeda42254b18d2fe5a738f591541de44ef9094b3b0d016f323a) · [前端对接](tasks.md#implementation-task-431f497dfbdb6a27db3cf1f1e75903fde1086e6d0ff7ae51bca8429dca77f1d7) · [HTTP 验收](tasks.md#implementation-task-2dff57a7b33c9e8dc12b653f3163b0ebef52dabe3ddf4488914cc8a5f84040e0)
- **成功结果** `af1ad662-65e0-53c5-a16e-9ca7c0dd328d` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.id` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.started_at` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.expired_at`

<a id="cap-read-route-read-af1ad662-65e0-53c5-a16e--d09b4397907844525cdbac5d04bf9f01d644980f20d851fc69246c6e70aae48b--interaction-0be872115d959c872102112247bce225e231a7f42882c4f6fc290f5eff2e2a9b--64975a5e793ad60c15df60da63b2063e9f161be000584fd37d03e2593a623a79"></a>

#### `read.context-coverage-ee32a4f41f9f#get-45`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readRequestIncidentRegistration` · `GET /incident-registration-requests/{incidentRegistrationRequestId}`
- **场景前置** `approved-claim-payout#report-request`
- **资源绑定** `incidentRegistrationRequestId` 来自 `approved-claim-payout_capture_2_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-af1ad662-65e0-53c5-a16e--d09b4397907844525cdbac5d04bf9f01d644980f20d851fc69246c6e70aae48b--interaction-9694493006060738d21b152ba4761dc8a2fb8b6d63fad18c002bef9785345ab5"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#report-request`
- **关联任务** [服务端](tasks.md#implementation-task-ea6ce535cda2daeda42254b18d2fe5a738f591541de44ef9094b3b0d016f323a) · [前端对接](tasks.md#implementation-task-431f497dfbdb6a27db3cf1f1e75903fde1086e6d0ff7ae51bca8429dca77f1d7) · [HTTP 验收](tasks.md#implementation-task-2dff57a7b33c9e8dc12b653f3163b0ebef52dabe3ddf4488914cc8a5f84040e0)
- **成功结果** `af1ad662-65e0-53c5-a16e-9ca7c0dd328d` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.id` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.started_at` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.expired_at`

<a id="cap-read-route-read-af1ad662-65e0-53c5-a16e--d09b4397907844525cdbac5d04bf9f01d644980f20d851fc69246c6e70aae48b--interaction-9694493006060738d21b152ba4761dc8a2fb8b6d63fad18c002bef9785345ab5--a3d1cb9838f1563367c6cb885a8fd51db2b8ddf24641b32f6ed4e5b04d9f6c5b"></a>

#### `read.context-coverage-ee32a4f41f9f#get-46`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readRequestIncidentRegistration` · `GET /incident-registration-requests/{incidentRegistrationRequestId}`
- **场景前置** `approved-claim-payout#report-request`
- **资源绑定** `incidentRegistrationRequestId` 来自 `approved-claim-payout_capture_2_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-b1207570-c1f8-5a33-ad6b--9dac6c3615982db45bb0c32f120a48bfccc122f17080330a2c8cc1d49eb2afb3"></a>

## [读取资源详情](slices/cap-read-route-read-b1207570-c1f8-5a33-ad6b--9dac6c3615982db45bb0c32f120a48bfccc122f17080330a2c8cc1d49eb2afb3.json)

<a id="cap-read-route-read-b1207570-c1f8-5a33-ad6b--9dac6c3615982db45bb0c32f120a48bfccc122f17080330a2c8cc1d49eb2afb3--interaction-54ee5fb99b8e74b9d4cd3baf7c5e8710b7933fbbe7169b5937ef077205398fe5"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#paid`
- **关联任务** [服务端](tasks.md#implementation-task-937701a0ab086e1a61a8b142bcb5aabd38ff39c8c19976ba1382744403060bac) · [前端对接](tasks.md#implementation-task-f61dad19a17a9ca43320b9cc2718e6c34e2024767095863c5b179c481861c703) · [HTTP 验收](tasks.md#implementation-task-a0ba7e707db590934aa29bb0dcb8b8b22d72f644b50047f14a58b2defdca5044)
- **成功结果** `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.id` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.confirmed_at` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.transfer_ref` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.paid_minor`

<a id="cap-read-route-read-b1207570-c1f8-5a33-ad6b--9dac6c3615982db45bb0c32f120a48bfccc122f17080330a2c8cc1d49eb2afb3--interaction-54ee5fb99b8e74b9d4cd3baf7c5e8710b7933fbbe7169b5937ef077205398fe5--0af92b4587177f3d52c50c8ccf6e09903933e16740ee62f25ea4a7715136b292"></a>

#### `read.context-coverage-ee32a4f41f9f#get-38`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readConfirmationPayout` · `GET /payout-confirmations/{payoutConfirmationId}`
- **场景前置** `approved-claim-payout#paid`
- **资源绑定** `payoutConfirmationId` 来自 `read_20_payoutConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-b1207570-c1f8-5a33-ad6b--9dac6c3615982db45bb0c32f120a48bfccc122f17080330a2c8cc1d49eb2afb3--interaction-c5f634cb2ec197f0da59b42269d3f1b0bf7e534e1125d2df94bc9ab05a845abc"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#paid`
- **关联任务** [服务端](tasks.md#implementation-task-937701a0ab086e1a61a8b142bcb5aabd38ff39c8c19976ba1382744403060bac) · [前端对接](tasks.md#implementation-task-f61dad19a17a9ca43320b9cc2718e6c34e2024767095863c5b179c481861c703) · [HTTP 验收](tasks.md#implementation-task-a0ba7e707db590934aa29bb0dcb8b8b22d72f644b50047f14a58b2defdca5044)
- **成功结果** `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.id` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.confirmed_at` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.transfer_ref` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.paid_minor`

<a id="cap-read-route-read-b1207570-c1f8-5a33-ad6b--9dac6c3615982db45bb0c32f120a48bfccc122f17080330a2c8cc1d49eb2afb3--interaction-c5f634cb2ec197f0da59b42269d3f1b0bf7e534e1125d2df94bc9ab05a845abc--40cc38a84a19f62c8cff5b46f9bd9b2f95c05e2cd893b55bac192cab143ac2ca"></a>

#### `read.context-coverage-ee32a4f41f9f#get-37`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readConfirmationPayout` · `GET /payout-confirmations/{payoutConfirmationId}`
- **场景前置** `approved-claim-payout#paid`
- **资源绑定** `payoutConfirmationId` 来自 `read_20_payoutConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-ba822cb8-72ff-517e-a56e--1fc908f5567f0d1e854799270cdff7686358779af9de23c0c9383a79dd95a593"></a>

## [读取资源详情](slices/cap-read-route-read-ba822cb8-72ff-517e-a56e--1fc908f5567f0d1e854799270cdff7686358779af9de23c0c9383a79dd95a593.json)

<a id="cap-read-route-read-ba822cb8-72ff-517e-a56e--1fc908f5567f0d1e854799270cdff7686358779af9de23c0c9383a79dd95a593--interaction-6d0db12d6d38d5fb9d9a0732640037b5febe66a6cdadf9548874eedb58670e53"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#payout`
- **关联任务** [服务端](tasks.md#implementation-task-3b0f7d98214eb8d3d231df3db0c25c238d997c7afee8eb4fe02c74bee262d373) · [前端对接](tasks.md#implementation-task-2e1e8f035c3068b9edc44ef63da060789c4c57d7a1316cb59c787b0f1ffbb865) · [HTTP 验收](tasks.md#implementation-task-895b0a218d3871d9de36e655205eb366897fcddb88c45600aabf4faa9392da8c)
- **成功结果** `ba822cb8-72ff-517e-a56e-9ec23ca9ab52` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.id` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.started_at` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.expired_at`

<a id="cap-read-route-read-ba822cb8-72ff-517e-a56e--1fc908f5567f0d1e854799270cdff7686358779af9de23c0c9383a79dd95a593--interaction-6d0db12d6d38d5fb9d9a0732640037b5febe66a6cdadf9548874eedb58670e53--91f4e30aa869e45db42a6e9ef0f201b17a7622fa013557152ce4efd327d093b1"></a>

#### `read.context-coverage-ee32a4f41f9f#get-52`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readRequestPayout` · `GET /payout-requests/{payoutRequestId}`
- **场景前置** `approved-claim-payout#payout`
- **资源绑定** `payoutRequestId` 来自 `approved-claim-payout_capture_19_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.payout-in-window`

<a id="cap-read-route-read-ba822cb8-72ff-517e-a56e--1fc908f5567f0d1e854799270cdff7686358779af9de23c0c9383a79dd95a593--interaction-e6b33b107659af9a5b97fb6eb08fd8e6e2de6e238ea6919f9593393e91c41afb"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#payout`
- **关联任务** [服务端](tasks.md#implementation-task-3b0f7d98214eb8d3d231df3db0c25c238d997c7afee8eb4fe02c74bee262d373) · [前端对接](tasks.md#implementation-task-2e1e8f035c3068b9edc44ef63da060789c4c57d7a1316cb59c787b0f1ffbb865) · [HTTP 验收](tasks.md#implementation-task-895b0a218d3871d9de36e655205eb366897fcddb88c45600aabf4faa9392da8c)
- **成功结果** `ba822cb8-72ff-517e-a56e-9ec23ca9ab52` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.id` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.started_at` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.expired_at`

<a id="cap-read-route-read-ba822cb8-72ff-517e-a56e--1fc908f5567f0d1e854799270cdff7686358779af9de23c0c9383a79dd95a593--interaction-e6b33b107659af9a5b97fb6eb08fd8e6e2de6e238ea6919f9593393e91c41afb--d1da6919f11d00005975093cda2b9acca226d39f4a5a4aadb6ef5532a2c817eb"></a>

#### `read.context-coverage-ee32a4f41f9f#get-51`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readRequestPayout` · `GET /payout-requests/{payoutRequestId}`
- **场景前置** `approved-claim-payout#payout`
- **资源绑定** `payoutRequestId` 来自 `approved-claim-payout_capture_19_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.payout-in-window`

<a id="cap-read-route-read-dc3625e2-fa8c-532d-aaa6--84916100bb23cf2c7175adb15ecb83dde11e97b6dc87aab1c4b3048c1c064873"></a>

## [读取资源详情](slices/cap-read-route-read-dc3625e2-fa8c-532d-aaa6--84916100bb23cf2c7175adb15ecb83dde11e97b6dc87aab1c4b3048c1c064873.json)

<a id="cap-read-route-read-dc3625e2-fa8c-532d-aaa6--84916100bb23cf2c7175adb15ecb83dde11e97b6dc87aab1c4b3048c1c064873--interaction-abb317252741a7ebd2387d456c4b8d1f88ac8fadbda5ddedc533b443eeb8d26a"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#claim`
- **关联任务** [服务端](tasks.md#implementation-task-eea38c47c2a48d744f6f63a5110c240436bae4b10aaaa9ed666245292585020f) · [前端对接](tasks.md#implementation-task-e496ca6d3b3752a57a151bb5fd32b1662d24b3df9b85278d0285840083d62a67) · [HTTP 验收](tasks.md#implementation-task-96bb6c8bc4cb6223ddce595e2527ef57b760b6d2ecade7d054beb8dac5ac5ce7)
- **成功结果** `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.id` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.started_at` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.expired_at` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.accident_code`

<a id="cap-read-route-read-dc3625e2-fa8c-532d-aaa6--84916100bb23cf2c7175adb15ecb83dde11e97b6dc87aab1c4b3048c1c064873--interaction-abb317252741a7ebd2387d456c4b8d1f88ac8fadbda5ddedc533b443eeb8d26a--b11f190f6ff253bf5752ac3d867b6e04662fb280bb0ae166b5fd451e4f6bba64"></a>

#### `read.context-coverage-ee32a4f41f9f#get-43`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readRequestClaim` · `GET /claims/{claimId}`
- **场景前置** `approved-claim-payout#claim`
- **资源绑定** `claimId` 来自 `approved-claim-payout_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-dc3625e2-fa8c-532d-aaa6--84916100bb23cf2c7175adb15ecb83dde11e97b6dc87aab1c4b3048c1c064873--interaction-f542b07cc71af7c8d7fa7b90624fa94b6ec961936b7be26b843e15371ec208a5"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#claim`
- **关联任务** [服务端](tasks.md#implementation-task-eea38c47c2a48d744f6f63a5110c240436bae4b10aaaa9ed666245292585020f) · [前端对接](tasks.md#implementation-task-e496ca6d3b3752a57a151bb5fd32b1662d24b3df9b85278d0285840083d62a67) · [HTTP 验收](tasks.md#implementation-task-96bb6c8bc4cb6223ddce595e2527ef57b760b6d2ecade7d054beb8dac5ac5ce7)
- **成功结果** `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.id` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.started_at` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.expired_at` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.accident_code`

<a id="cap-read-route-read-dc3625e2-fa8c-532d-aaa6--84916100bb23cf2c7175adb15ecb83dde11e97b6dc87aab1c4b3048c1c064873--interaction-f542b07cc71af7c8d7fa7b90624fa94b6ec961936b7be26b843e15371ec208a5--893f4533eaf0cbe1e5f4c4f507a1f37825388c3ea79906683b01253cae6856b0"></a>

#### `read.context-coverage-ee32a4f41f9f#get-44`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readRequestClaim` · `GET /claims/{claimId}`
- **场景前置** `approved-claim-payout#claim`
- **资源绑定** `claimId` 来自 `approved-claim-payout_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-e0463168-5919-5868-a701--facf66a441c57fdf6d137eddb305dac5bcbb9efa15e0b3fcf60b46186905ab4b"></a>

## [读取资源详情](slices/cap-read-route-read-e0463168-5919-5868-a701--facf66a441c57fdf6d137eddb305dac5bcbb9efa15e0b3fcf60b46186905ab4b.json)

<a id="cap-read-route-read-e0463168-5919-5868-a701--facf66a441c57fdf6d137eddb305dac5bcbb9efa15e0b3fcf60b46186905ab4b--interaction-0817d72d3a9941c23f814c4cd8ffe9a8149aa7df99d9af19311307be8e4df055"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#report`
- **关联任务** [服务端](tasks.md#implementation-task-6736a79296400cdbf4b77b1f79d1716931df6e2c803fab9c97d6805385d897c9) · [前端对接](tasks.md#implementation-task-815bca5845bd79872f724b40366a3d06d721288c97423cdc3e221a326cb080bf) · [HTTP 验收](tasks.md#implementation-task-83dbb6a00386261d566e298490b4e978a7da19bf7a58af4cd1ad39d6878b243c)
- **成功结果** `e0463168-5919-5868-a701-a66432517da4` · `e0463168-5919-5868-a701-a66432517da4.id` · `e0463168-5919-5868-a701-a66432517da4.confirmed_at` · `e0463168-5919-5868-a701-a66432517da4.proof_ref` · `e0463168-5919-5868-a701-a66432517da4.accident_code` · `e0463168-5919-5868-a701-a66432517da4.reporter`

<a id="cap-read-route-read-e0463168-5919-5868-a701--facf66a441c57fdf6d137eddb305dac5bcbb9efa15e0b3fcf60b46186905ab4b--interaction-0817d72d3a9941c23f814c4cd8ffe9a8149aa7df99d9af19311307be8e4df055--cbe43686460c29d22d2b99aee91a289b705b7cf53cce77c47dfc5af04e0ce638"></a>

#### `read.context-coverage-ee32a4f41f9f#get-32`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `readConfirmationIncidentRegistration` · `GET /incident-registration-confirmations/{incidentRegistrationConfirmationId}`
- **场景前置** `approved-claim-payout#report`
- **资源绑定** `incidentRegistrationConfirmationId` 来自 `read_3_incidentRegistrationConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-e0463168-5919-5868-a701--facf66a441c57fdf6d137eddb305dac5bcbb9efa15e0b3fcf60b46186905ab4b--interaction-6f044a6d1852c0a6e20c1706ea25cbb3f031b33e1bda8046b79761f7b72013df"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#report`
- **关联任务** [服务端](tasks.md#implementation-task-6736a79296400cdbf4b77b1f79d1716931df6e2c803fab9c97d6805385d897c9) · [前端对接](tasks.md#implementation-task-815bca5845bd79872f724b40366a3d06d721288c97423cdc3e221a326cb080bf) · [HTTP 验收](tasks.md#implementation-task-83dbb6a00386261d566e298490b4e978a7da19bf7a58af4cd1ad39d6878b243c)
- **成功结果** `e0463168-5919-5868-a701-a66432517da4` · `e0463168-5919-5868-a701-a66432517da4.id` · `e0463168-5919-5868-a701-a66432517da4.confirmed_at` · `e0463168-5919-5868-a701-a66432517da4.proof_ref` · `e0463168-5919-5868-a701-a66432517da4.accident_code` · `e0463168-5919-5868-a701-a66432517da4.reporter`

<a id="cap-read-route-read-e0463168-5919-5868-a701--facf66a441c57fdf6d137eddb305dac5bcbb9efa15e0b3fcf60b46186905ab4b--interaction-6f044a6d1852c0a6e20c1706ea25cbb3f031b33e1bda8046b79761f7b72013df--1884df60e9af76ce25340f47722c39f3548e73b0756d32c67b7a1df42c37db7d"></a>

#### `read.context-coverage-ee32a4f41f9f#get-31`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `readConfirmationIncidentRegistration` · `GET /incident-registration-confirmations/{incidentRegistrationConfirmationId}`
- **场景前置** `approved-claim-payout#report`
- **资源绑定** `incidentRegistrationConfirmationId` 来自 `read_3_incidentRegistrationConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--505b083893e1dc11376608e411e274b6b4ceaf44e17edf7f07716b74337adee5"></a>

## [读取资源详情](slices/cap-read-route-read-from-19c6f0d5-8e68-57e7--505b083893e1dc11376608e411e274b6b4ceaf44e17edf7f07716b74337adee5.json)

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--505b083893e1dc11376608e411e274b6b4ceaf44e17edf7f07716b74337adee5--interaction-439d5d543fdc532b4a5bef90ae3e4ebeb775e17097f3e5039bdada1f2fd81993"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#payout` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-a281fa12c538180a6d2fdd5fb74de193649b3122629345e0c27a80c4901a4456) · [前端对接](tasks.md#implementation-task-0276ad840f6c4b694c36b10e71466da178e20855f7ab4bb4393e47aa4603d3d0) · [HTTP 验收](tasks.md#implementation-task-63c1a1b796ce6e160eaa8e3cf33f73cf6c43022ccec48efaa38163e0f4ae537b)
- **成功结果** `ba822cb8-72ff-517e-a56e-9ec23ca9ab52` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.id` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.started_at` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.expired_at`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--505b083893e1dc11376608e411e274b6b4ceaf44e17edf7f07716b74337adee5--interaction-439d5d543fdc532b4a5bef90ae3e4ebeb775e17097f3e5039bdada1f2fd81993--4cacb9f77364e74f6f5293789cb7afda6733b7125bec1ca1b6cd3f884f5ab7f9"></a>

#### `read.context-coverage-ee32a4f41f9f#get-13`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `read-from-contract.coverageRequestPayout` · `GET /coverages/{contractId}/payout`
- **场景前置** `approved-claim-payout#payout` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.payout-in-window`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--505b083893e1dc11376608e411e274b6b4ceaf44e17edf7f07716b74337adee5--interaction-f12d25250bfd310ddcc543a1f7a76f3455a136e808176e587568399c2e4bdbfb"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#payout` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-a281fa12c538180a6d2fdd5fb74de193649b3122629345e0c27a80c4901a4456) · [前端对接](tasks.md#implementation-task-0276ad840f6c4b694c36b10e71466da178e20855f7ab4bb4393e47aa4603d3d0) · [HTTP 验收](tasks.md#implementation-task-63c1a1b796ce6e160eaa8e3cf33f73cf6c43022ccec48efaa38163e0f4ae537b)
- **成功结果** `ba822cb8-72ff-517e-a56e-9ec23ca9ab52` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.id` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.started_at` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.expired_at`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--505b083893e1dc11376608e411e274b6b4ceaf44e17edf7f07716b74337adee5--interaction-f12d25250bfd310ddcc543a1f7a76f3455a136e808176e587568399c2e4bdbfb--f7e4a85da66fbd7899b5e994880185632f2aa06ebd92810e327a5381ec5886dd"></a>

#### `read.context-coverage-ee32a4f41f9f#get-14`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `read-from-contract.coverageRequestPayout` · `GET /coverages/{contractId}/payout`
- **场景前置** `approved-claim-payout#payout` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.payout-in-window`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--5d48fe1cb2d24c5ecc9147f531d13df5597313e2bcbdd31f09f557c17d7c9416"></a>

## [读取资源详情](slices/cap-read-route-read-from-19c6f0d5-8e68-57e7--5d48fe1cb2d24c5ecc9147f531d13df5597313e2bcbdd31f09f557c17d7c9416.json)

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--5d48fe1cb2d24c5ecc9147f531d13df5597313e2bcbdd31f09f557c17d7c9416--interaction-421a1a551b1fead7e9908356b49fb0db1891d5e8b927248ea617ac046bb87d88"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#invoice-request` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-b6374f8cd101c2bfa7628e05d72c561f3c6c8d8bdaf61db7c49361cf8e20615d) · [前端对接](tasks.md#implementation-task-cf8a8ba6b165d3db96da69a640cb8734b30e6f1ac3867a38e198c2d780f76f83) · [HTTP 验收](tasks.md#implementation-task-a06d27c37512ea3ac780e461f254d58de5854f99d7cec7f10b90130ddfa7f61b)
- **成功结果** `1f652a3e-8944-582b-af8d-29c699ff1ad6` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.id` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.started_at` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.expired_at`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--5d48fe1cb2d24c5ecc9147f531d13df5597313e2bcbdd31f09f557c17d7c9416--interaction-421a1a551b1fead7e9908356b49fb0db1891d5e8b927248ea617ac046bb87d88--17b6701429fdcf86f7249bc5f9fa21ac46ddc6d282da76d4d7dc8a4bf29c6f62"></a>

#### `read.context-coverage-ee32a4f41f9f#get-9`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `read-from-contract.coverageRequestInvoiceVerification` · `GET /coverages/{contractId}/invoice-verification`
- **场景前置** `approved-claim-payout#invoice-request` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--5d48fe1cb2d24c5ecc9147f531d13df5597313e2bcbdd31f09f557c17d7c9416--interaction-de34053f2e89a9db00cefd28798287847b1d1079aaf0768b08ab058c8fc546ce"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#invoice-request` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-b6374f8cd101c2bfa7628e05d72c561f3c6c8d8bdaf61db7c49361cf8e20615d) · [前端对接](tasks.md#implementation-task-cf8a8ba6b165d3db96da69a640cb8734b30e6f1ac3867a38e198c2d780f76f83) · [HTTP 验收](tasks.md#implementation-task-a06d27c37512ea3ac780e461f254d58de5854f99d7cec7f10b90130ddfa7f61b)
- **成功结果** `1f652a3e-8944-582b-af8d-29c699ff1ad6` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.id` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.started_at` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.expired_at`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--5d48fe1cb2d24c5ecc9147f531d13df5597313e2bcbdd31f09f557c17d7c9416--interaction-de34053f2e89a9db00cefd28798287847b1d1079aaf0768b08ab058c8fc546ce--0965ef200b3b7a929d72e8abb5b69df274828dcec8db81d8cb00ff2f47ac18bc"></a>

#### `read.context-coverage-ee32a4f41f9f#get-10`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `read-from-contract.coverageRequestInvoiceVerification` · `GET /coverages/{contractId}/invoice-verification`
- **场景前置** `approved-claim-payout#invoice-request` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--b99267b66af53af43f42afbcb27fada1bcedca534e0be2abbc4990689b7a7d4e"></a>

## [读取资源详情](slices/cap-read-route-read-from-19c6f0d5-8e68-57e7--b99267b66af53af43f42afbcb27fada1bcedca534e0be2abbc4990689b7a7d4e.json)

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--b99267b66af53af43f42afbcb27fada1bcedca534e0be2abbc4990689b7a7d4e--interaction-2a80ef948c27b1c4ca00c2619b11b57fbff7de945b7af61416081e9230b630b6"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#estimate-request` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-9277a5929031bb452df008d5651ad5a3f9509a6b4a7fab878285887fdfce7ac3) · [前端对接](tasks.md#implementation-task-068b90903d0f71dc0addd9e47e760abdea04c045f3efb068cfcf80e3d23f69c4) · [HTTP 验收](tasks.md#implementation-task-e4c39870c7265770935afb672aab8bd0776eb7bf669ee010ed7d7a1891bd20c7)
- **成功结果** `a8f31185-3db5-5f36-af6c-9055f2ea8dac` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.id` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.started_at` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.expired_at`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--b99267b66af53af43f42afbcb27fada1bcedca534e0be2abbc4990689b7a7d4e--interaction-2a80ef948c27b1c4ca00c2619b11b57fbff7de945b7af61416081e9230b630b6--4537be2d2fc13a7b971b56b89286472e801f3e7228dceeca1bb646f38679e7a5"></a>

#### `read.context-coverage-ee32a4f41f9f#get-12`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `read-from-contract.coverageRequestLossVerification` · `GET /coverages/{contractId}/loss-verification`
- **场景前置** `approved-claim-payout#estimate-request` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--b99267b66af53af43f42afbcb27fada1bcedca534e0be2abbc4990689b7a7d4e--interaction-9233324c268f75e6e6269736850750049741c04653b0d869a72e13dbf167cb5e"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#estimate-request` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-9277a5929031bb452df008d5651ad5a3f9509a6b4a7fab878285887fdfce7ac3) · [前端对接](tasks.md#implementation-task-068b90903d0f71dc0addd9e47e760abdea04c045f3efb068cfcf80e3d23f69c4) · [HTTP 验收](tasks.md#implementation-task-e4c39870c7265770935afb672aab8bd0776eb7bf669ee010ed7d7a1891bd20c7)
- **成功结果** `a8f31185-3db5-5f36-af6c-9055f2ea8dac` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.id` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.started_at` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.expired_at`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--b99267b66af53af43f42afbcb27fada1bcedca534e0be2abbc4990689b7a7d4e--interaction-9233324c268f75e6e6269736850750049741c04653b0d869a72e13dbf167cb5e--bc1c2cf3398bd77f2625900c6d07e269ca7da61c214ec7344ff64bb5f4436717"></a>

#### `read.context-coverage-ee32a4f41f9f#get-11`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `read-from-contract.coverageRequestLossVerification` · `GET /coverages/{contractId}/loss-verification`
- **场景前置** `approved-claim-payout#estimate-request` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--ba38938826bdf366f46deb5f764cc264549a2909369f9c469107e8daee51513e"></a>

## [读取资源详情](slices/cap-read-route-read-from-19c6f0d5-8e68-57e7--ba38938826bdf366f46deb5f764cc264549a2909369f9c469107e8daee51513e.json)

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--ba38938826bdf366f46deb5f764cc264549a2909369f9c469107e8daee51513e--interaction-3649383a7743c62a4edbee23cf1d2a821305724d8fa9c8788c256a02c7d0e730"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#report-request` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-3e408f335b4f3e89879eb70838a32d0360202823acd118e4f00501ec2fafd379) · [前端对接](tasks.md#implementation-task-5c82a450e7ab9dc9f25489f8a6b137e0d6f134144048020afdcee4d18c0ea9d3) · [HTTP 验收](tasks.md#implementation-task-85ad2f061c3637c54ec1f26bc9657b8423fe1d63d43218a54b578bb49ce6e98b)
- **成功结果** `af1ad662-65e0-53c5-a16e-9ca7c0dd328d` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.id` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.started_at` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.expired_at`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--ba38938826bdf366f46deb5f764cc264549a2909369f9c469107e8daee51513e--interaction-3649383a7743c62a4edbee23cf1d2a821305724d8fa9c8788c256a02c7d0e730--b639835417676da5f7d3b37b3d9cc78a46be4f21a1d13c685aea2287d95e566b"></a>

#### `read.context-coverage-ee32a4f41f9f#get-8`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `read-from-contract.coverageRequestIncidentRegistration` · `GET /coverages/{contractId}/incident-registration`
- **场景前置** `approved-claim-payout#report-request` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--ba38938826bdf366f46deb5f764cc264549a2909369f9c469107e8daee51513e--interaction-8a90f37bae6e25d9051edea377f114731ccd3a46fbb50ebb9e56ec6d7ac67528"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#report-request` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-3e408f335b4f3e89879eb70838a32d0360202823acd118e4f00501ec2fafd379) · [前端对接](tasks.md#implementation-task-5c82a450e7ab9dc9f25489f8a6b137e0d6f134144048020afdcee4d18c0ea9d3) · [HTTP 验收](tasks.md#implementation-task-85ad2f061c3637c54ec1f26bc9657b8423fe1d63d43218a54b578bb49ce6e98b)
- **成功结果** `af1ad662-65e0-53c5-a16e-9ca7c0dd328d` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.id` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.started_at` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.expired_at`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--ba38938826bdf366f46deb5f764cc264549a2909369f9c469107e8daee51513e--interaction-8a90f37bae6e25d9051edea377f114731ccd3a46fbb50ebb9e56ec6d7ac67528--9cd14f229a2707f52fce0a38654b1f2fc847ba287131b1edab1ac297e48981a2"></a>

#### `read.context-coverage-ee32a4f41f9f#get-7`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `read-from-contract.coverageRequestIncidentRegistration` · `GET /coverages/{contractId}/incident-registration`
- **场景前置** `approved-claim-payout#report-request` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--c7f0fbe56f6a8f83e20940c1891f4cd30aa5e124f50d94065037f31c418d75cb"></a>

## [读取资源详情](slices/cap-read-route-read-from-19c6f0d5-8e68-57e7--c7f0fbe56f6a8f83e20940c1891f4cd30aa5e124f50d94065037f31c418d75cb.json)

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--c7f0fbe56f6a8f83e20940c1891f4cd30aa5e124f50d94065037f31c418d75cb--interaction-62c8b9c7e7f02800c7ee8790b27e893be47f0193eef6c6f82a0efd57248d40ec"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#claim` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-f3acf95ac9c303211821106eea4165e7c7549753df4fe393a948c6732fd8d78d) · [前端对接](tasks.md#implementation-task-fb93c845d2baa30e30c6337241b7e837539925d391ccd66e1583534dea6e46f5) · [HTTP 验收](tasks.md#implementation-task-144a7e31d1e07ac9b15dbb393e7a71f09d8820cdae92d5aaa5c2963553cf2946)
- **成功结果** `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.id` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.started_at` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.expired_at` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.accident_code`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--c7f0fbe56f6a8f83e20940c1891f4cd30aa5e124f50d94065037f31c418d75cb--interaction-62c8b9c7e7f02800c7ee8790b27e893be47f0193eef6c6f82a0efd57248d40ec--c2028fbbfe9c1bfab8b3109d391e4187a868bba268050fc29a27f751c8feb9ae"></a>

#### `read.context-coverage-ee32a4f41f9f#get-6`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `read-from-contract.coverageRequestClaim` · `GET /coverages/{contractId}/claim`
- **场景前置** `approved-claim-payout#claim` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--c7f0fbe56f6a8f83e20940c1891f4cd30aa5e124f50d94065037f31c418d75cb--interaction-a4a5c061db344be65a84d681a2f0deed99352cc3e3c1817e848a1de38692baa2"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#claim` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-f3acf95ac9c303211821106eea4165e7c7549753df4fe393a948c6732fd8d78d) · [前端对接](tasks.md#implementation-task-fb93c845d2baa30e30c6337241b7e837539925d391ccd66e1583534dea6e46f5) · [HTTP 验收](tasks.md#implementation-task-144a7e31d1e07ac9b15dbb393e7a71f09d8820cdae92d5aaa5c2963553cf2946)
- **成功结果** `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.id` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.started_at` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.expired_at` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.accident_code`

<a id="cap-read-route-read-from-19c6f0d5-8e68-57e7--c7f0fbe56f6a8f83e20940c1891f4cd30aa5e124f50d94065037f31c418d75cb--interaction-a4a5c061db344be65a84d681a2f0deed99352cc3e3c1817e848a1de38692baa2--112a270077648f7ee2f27a486090dffa3070d0cc7ac8b8d9aa83908c52105da0"></a>

#### `read.context-coverage-ee32a4f41f9f#get-5`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `read-from-contract.coverageRequestClaim` · `GET /coverages/{contractId}/claim`
- **场景前置** `approved-claim-payout#claim` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-1f652a3e-8944-582b--fd88b49fdae0f02d805718850fdb98691fe07075c2fdbb3f30dd72de5854ad39"></a>

## [读取资源详情](slices/cap-read-route-read-from-1f652a3e-8944-582b--fd88b49fdae0f02d805718850fdb98691fe07075c2fdbb3f30dd72de5854ad39.json)

<a id="cap-read-route-read-from-1f652a3e-8944-582b--fd88b49fdae0f02d805718850fdb98691fe07075c2fdbb3f30dd72de5854ad39--interaction-1a5361a68d7919a0f661ee36a4140047dfdbf8ff2111896d30f19156b3d7d13c"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#invoice` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-4b9262fe31ff214fd00cd71bc8097fa3ae7008322073192eba570afa2b962931) · [前端对接](tasks.md#implementation-task-d2ade5ad6630b8a332bfbe84c0394d78aa5f9811c8a8fea1575e79cc01ac077b) · [HTTP 验收](tasks.md#implementation-task-0ff63fd054a0f3913ccd5e6e4e5d1d69e85f3ff90c892e8f268ad6e0e9025d9d)
- **成功结果** `533b66c0-7261-5e4c-a496-81f0e3a6fd0e` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.id` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.confirmed_at` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.proof_ref` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.accident_code` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.issuer` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.invoice_minor`

<a id="cap-read-route-read-from-1f652a3e-8944-582b--fd88b49fdae0f02d805718850fdb98691fe07075c2fdbb3f30dd72de5854ad39--interaction-1a5361a68d7919a0f661ee36a4140047dfdbf8ff2111896d30f19156b3d7d13c--4fb93202f0e2e8a30e3bdc244a8d3001aa4f694bd5211c20f638c15a6a7f8c2e"></a>

#### `read.context-coverage-ee32a4f41f9f#get-22`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `read-from-request.invoice-verificationConfirmationInvoiceVerification` · `GET /coverages/{contractId}/invoice-verification/confirmation`
- **场景前置** `approved-claim-payout#invoice` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-1f652a3e-8944-582b--fd88b49fdae0f02d805718850fdb98691fe07075c2fdbb3f30dd72de5854ad39--interaction-600ae9399cf107d8f66ceb53dbea5861f7317513a67dfe92bc27731f1621ea71"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#invoice` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-4b9262fe31ff214fd00cd71bc8097fa3ae7008322073192eba570afa2b962931) · [前端对接](tasks.md#implementation-task-d2ade5ad6630b8a332bfbe84c0394d78aa5f9811c8a8fea1575e79cc01ac077b) · [HTTP 验收](tasks.md#implementation-task-0ff63fd054a0f3913ccd5e6e4e5d1d69e85f3ff90c892e8f268ad6e0e9025d9d)
- **成功结果** `533b66c0-7261-5e4c-a496-81f0e3a6fd0e` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.id` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.confirmed_at` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.proof_ref` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.accident_code` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.issuer` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.invoice_minor`

<a id="cap-read-route-read-from-1f652a3e-8944-582b--fd88b49fdae0f02d805718850fdb98691fe07075c2fdbb3f30dd72de5854ad39--interaction-600ae9399cf107d8f66ceb53dbea5861f7317513a67dfe92bc27731f1621ea71--23a45ccc1e88558788a842006527ad993dee717a1b32db790367af785ef58fdf"></a>

#### `read.context-coverage-ee32a4f41f9f#get-21`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `read-from-request.invoice-verificationConfirmationInvoiceVerification` · `GET /coverages/{contractId}/invoice-verification/confirmation`
- **场景前置** `approved-claim-payout#invoice` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-74042a2d-123f-56fa--5d79d83ac65618d8e98563c0d10217886203399e904466087cddefcbd64b4eda"></a>

## [读取资源详情](slices/cap-read-route-read-from-74042a2d-123f-56fa--5d79d83ac65618d8e98563c0d10217886203399e904466087cddefcbd64b4eda.json)

<a id="cap-read-route-read-from-74042a2d-123f-56fa--5d79d83ac65618d8e98563c0d10217886203399e904466087cddefcbd64b4eda--interaction-8205291444738e69cda732c9e077cdf30798b149943ec78ac7e0b576d6cf5acf"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#approved` · `approved-claim-payout#review`
- **关联任务** [服务端](tasks.md#implementation-task-8d1f8b7c56b3e690c5711a35fd6fa2b3d7eb30c324b87f55df529f3b1da514e4) · [前端对接](tasks.md#implementation-task-9d00eeca4aafa82cd8a1ab64e25c67d8e2a946c116904a34416f268c77940ac9) · [HTTP 验收](tasks.md#implementation-task-ea57d0be0e8baeebe1ba9d1a4050ccab43cb58369cc3f0ff1c86719704b2fc3f)
- **成功结果** `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.id` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.confirmed_at` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.approved` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.reason` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.amount_minor`

<a id="cap-read-route-read-from-74042a2d-123f-56fa--5d79d83ac65618d8e98563c0d10217886203399e904466087cddefcbd64b4eda--interaction-8205291444738e69cda732c9e077cdf30798b149943ec78ac7e0b576d6cf5acf--5cad1d22c9df1390b85c81549c01170a1763f5bf05d6cf8f61a8fdb5ee92b468"></a>

#### `read.context-coverage-ee32a4f41f9f#get-15`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `read-from-request.assessmentConfirmationDecision` · `GET /assessments/{assessmentId}/confirmation`
- **场景前置** `approved-claim-payout#approved` · `approved-claim-payout#review`
- **资源绑定** `assessmentId` 来自 `approved-claim-payout_capture_15_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-74042a2d-123f-56fa--5d79d83ac65618d8e98563c0d10217886203399e904466087cddefcbd64b4eda--interaction-b521f7a24f6aafac5e4b99d2320f081a200aa60f5135e63da9c5a0af315e79e1"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#approved` · `approved-claim-payout#review`
- **关联任务** [服务端](tasks.md#implementation-task-8d1f8b7c56b3e690c5711a35fd6fa2b3d7eb30c324b87f55df529f3b1da514e4) · [前端对接](tasks.md#implementation-task-9d00eeca4aafa82cd8a1ab64e25c67d8e2a946c116904a34416f268c77940ac9) · [HTTP 验收](tasks.md#implementation-task-ea57d0be0e8baeebe1ba9d1a4050ccab43cb58369cc3f0ff1c86719704b2fc3f)
- **成功结果** `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.id` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.confirmed_at` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.approved` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.reason` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.amount_minor`

<a id="cap-read-route-read-from-74042a2d-123f-56fa--5d79d83ac65618d8e98563c0d10217886203399e904466087cddefcbd64b4eda--interaction-b521f7a24f6aafac5e4b99d2320f081a200aa60f5135e63da9c5a0af315e79e1--24499e26fb6c4871d963ce2598e68d3d6e3a50eb912770de3ff2dbfd834764ad"></a>

#### `read.context-coverage-ee32a4f41f9f#get-16`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `read-from-request.assessmentConfirmationDecision` · `GET /assessments/{assessmentId}/confirmation`
- **场景前置** `approved-claim-payout#approved` · `approved-claim-payout#review`
- **资源绑定** `assessmentId` 来自 `approved-claim-payout_capture_15_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-a8f31185-3db5-5f36--8baded6f032840983d0e248478843200a7346a661e841274eccb107e85a16071"></a>

## [读取资源详情](slices/cap-read-route-read-from-a8f31185-3db5-5f36--8baded6f032840983d0e248478843200a7346a661e841274eccb107e85a16071.json)

<a id="cap-read-route-read-from-a8f31185-3db5-5f36--8baded6f032840983d0e248478843200a7346a661e841274eccb107e85a16071--interaction-f8abdf01b3a2a346a86104a3d03efdd71366371a722d8a5438436375af077b1d"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#estimate` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-62fdcbc5ac877da2a77e0881bf26550e178cacb15bbae6783781c5d384a818ed) · [前端对接](tasks.md#implementation-task-213df0cfaac080cb9568934b289642d289603bd1ce238728ff17ad8cc63d73da) · [HTTP 验收](tasks.md#implementation-task-60641c049d1ad9b0f928e9da15ee1784625e11c30b15ee04566b895b45d1a9aa)
- **成功结果** `1a1a757b-4229-564c-a018-42e8ca9347fd` · `1a1a757b-4229-564c-a018-42e8ca9347fd.id` · `1a1a757b-4229-564c-a018-42e8ca9347fd.confirmed_at` · `1a1a757b-4229-564c-a018-42e8ca9347fd.proof_ref` · `1a1a757b-4229-564c-a018-42e8ca9347fd.accident_code` · `1a1a757b-4229-564c-a018-42e8ca9347fd.issuer` · `1a1a757b-4229-564c-a018-42e8ca9347fd.loss_minor`

<a id="cap-read-route-read-from-a8f31185-3db5-5f36--8baded6f032840983d0e248478843200a7346a661e841274eccb107e85a16071--interaction-f8abdf01b3a2a346a86104a3d03efdd71366371a722d8a5438436375af077b1d--78436e475329c1a85319a3ea765cb6d8e035d309b03e0c46b034dc56bf8b0258"></a>

#### `read.context-coverage-ee32a4f41f9f#get-24`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `read-from-request.loss-verificationConfirmationLossVerification` · `GET /coverages/{contractId}/loss-verification/confirmation`
- **场景前置** `approved-claim-payout#estimate` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-a8f31185-3db5-5f36--8baded6f032840983d0e248478843200a7346a661e841274eccb107e85a16071--interaction-fd6b20ba9fde639f054da76280fbfe89a5c98e218ab2a943b3703567e922e4e0"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#estimate` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-62fdcbc5ac877da2a77e0881bf26550e178cacb15bbae6783781c5d384a818ed) · [前端对接](tasks.md#implementation-task-213df0cfaac080cb9568934b289642d289603bd1ce238728ff17ad8cc63d73da) · [HTTP 验收](tasks.md#implementation-task-60641c049d1ad9b0f928e9da15ee1784625e11c30b15ee04566b895b45d1a9aa)
- **成功结果** `1a1a757b-4229-564c-a018-42e8ca9347fd` · `1a1a757b-4229-564c-a018-42e8ca9347fd.id` · `1a1a757b-4229-564c-a018-42e8ca9347fd.confirmed_at` · `1a1a757b-4229-564c-a018-42e8ca9347fd.proof_ref` · `1a1a757b-4229-564c-a018-42e8ca9347fd.accident_code` · `1a1a757b-4229-564c-a018-42e8ca9347fd.issuer` · `1a1a757b-4229-564c-a018-42e8ca9347fd.loss_minor`

<a id="cap-read-route-read-from-a8f31185-3db5-5f36--8baded6f032840983d0e248478843200a7346a661e841274eccb107e85a16071--interaction-fd6b20ba9fde639f054da76280fbfe89a5c98e218ab2a943b3703567e922e4e0--b4c929bdc41f84b3df151e54a581454efbdd922ac96992ac6f09ce1aaee82a57"></a>

#### `read.context-coverage-ee32a4f41f9f#get-23`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `read-from-request.loss-verificationConfirmationLossVerification` · `GET /coverages/{contractId}/loss-verification/confirmation`
- **场景前置** `approved-claim-payout#estimate` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-af1ad662-65e0-53c5--e96a43ecd6dcddd4a05ff7b5300bbc6d638868bf2e0314ee974e215d93b04d63"></a>

## [读取资源详情](slices/cap-read-route-read-from-af1ad662-65e0-53c5--e96a43ecd6dcddd4a05ff7b5300bbc6d638868bf2e0314ee974e215d93b04d63.json)

<a id="cap-read-route-read-from-af1ad662-65e0-53c5--e96a43ecd6dcddd4a05ff7b5300bbc6d638868bf2e0314ee974e215d93b04d63--interaction-0acaeca9393fc6dff103369d48c706214db5ec52ec26c1b90e96d5b1fd38b132"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#report` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-7be69b7ab696642c26012324e2c3660dcf8b42aed3d3df3229496cae35935225) · [前端对接](tasks.md#implementation-task-057c1292291a505609f7bfe44d2bc3754bfb14c2ebcd30765b9a1e3d8ed5d1ca) · [HTTP 验收](tasks.md#implementation-task-b3b67eafdd14f216f24898e05101e7ca91bc7a787b937f6f7727e5497e5f7250)
- **成功结果** `e0463168-5919-5868-a701-a66432517da4` · `e0463168-5919-5868-a701-a66432517da4.id` · `e0463168-5919-5868-a701-a66432517da4.confirmed_at` · `e0463168-5919-5868-a701-a66432517da4.proof_ref` · `e0463168-5919-5868-a701-a66432517da4.accident_code` · `e0463168-5919-5868-a701-a66432517da4.reporter`

<a id="cap-read-route-read-from-af1ad662-65e0-53c5--e96a43ecd6dcddd4a05ff7b5300bbc6d638868bf2e0314ee974e215d93b04d63--interaction-0acaeca9393fc6dff103369d48c706214db5ec52ec26c1b90e96d5b1fd38b132--d211af3d6c0e983135c597c3bfdafb1ea205fc71ea655ba2d222d81fcf1ba1c6"></a>

#### `read.context-coverage-ee32a4f41f9f#get-19`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `read-from-request.incident-registrationConfirmationIncidentRegistration` · `GET /coverages/{contractId}/incident-registration/confirmation`
- **场景前置** `approved-claim-payout#report` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-af1ad662-65e0-53c5--e96a43ecd6dcddd4a05ff7b5300bbc6d638868bf2e0314ee974e215d93b04d63--interaction-413f6bf6568f70fe3fcec0b412a14c97e3fbe09e7901126459bc02470c165ba9"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#report` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-7be69b7ab696642c26012324e2c3660dcf8b42aed3d3df3229496cae35935225) · [前端对接](tasks.md#implementation-task-057c1292291a505609f7bfe44d2bc3754bfb14c2ebcd30765b9a1e3d8ed5d1ca) · [HTTP 验收](tasks.md#implementation-task-b3b67eafdd14f216f24898e05101e7ca91bc7a787b937f6f7727e5497e5f7250)
- **成功结果** `e0463168-5919-5868-a701-a66432517da4` · `e0463168-5919-5868-a701-a66432517da4.id` · `e0463168-5919-5868-a701-a66432517da4.confirmed_at` · `e0463168-5919-5868-a701-a66432517da4.proof_ref` · `e0463168-5919-5868-a701-a66432517da4.accident_code` · `e0463168-5919-5868-a701-a66432517da4.reporter`

<a id="cap-read-route-read-from-af1ad662-65e0-53c5--e96a43ecd6dcddd4a05ff7b5300bbc6d638868bf2e0314ee974e215d93b04d63--interaction-413f6bf6568f70fe3fcec0b412a14c97e3fbe09e7901126459bc02470c165ba9--5c378ceac3e8875356c2444490c3f605b4e59f06d63c7ade5c80bf44762efc3c"></a>

#### `read.context-coverage-ee32a4f41f9f#get-20`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `read-from-request.incident-registrationConfirmationIncidentRegistration` · `GET /coverages/{contractId}/incident-registration/confirmation`
- **场景前置** `approved-claim-payout#report` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-ba822cb8-72ff-517e--4ec0e9106be5200a66435983d6f3a32d914ddafb9c7754ecf5b1ee406c3a4ddf"></a>

## [读取资源详情](slices/cap-read-route-read-from-ba822cb8-72ff-517e--4ec0e9106be5200a66435983d6f3a32d914ddafb9c7754ecf5b1ee406c3a4ddf.json)

<a id="cap-read-route-read-from-ba822cb8-72ff-517e--4ec0e9106be5200a66435983d6f3a32d914ddafb9c7754ecf5b1ee406c3a4ddf--interaction-812f6c96620ea5e18d2143ece85741b8731e7848933bbe8b66e15e8001a7298e"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#paid` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-0a015256ed4cea6569331e4748cce80bef68597d2bc4bd5d8c2634af98cacebd) · [前端对接](tasks.md#implementation-task-c74fa8704c53149fd350c59e48fff6e79e544654e7d0b026112a7ebcc835563d) · [HTTP 验收](tasks.md#implementation-task-6c6bd756c464aa6ca55bb6caf5578fd522576c2f6745eac063c68247cacb44c2)
- **成功结果** `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.id` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.confirmed_at` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.transfer_ref` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.paid_minor`

<a id="cap-read-route-read-from-ba822cb8-72ff-517e--4ec0e9106be5200a66435983d6f3a32d914ddafb9c7754ecf5b1ee406c3a4ddf--interaction-812f6c96620ea5e18d2143ece85741b8731e7848933bbe8b66e15e8001a7298e--b28c057d1d259a94a0a40ce35c7c54f32cdd1f79f2e52f7bc85dd34c3fba5d09"></a>

#### `read.context-coverage-ee32a4f41f9f#get-25`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `read-from-request.payoutConfirmationPayout` · `GET /coverages/{contractId}/payout/confirmation`
- **场景前置** `approved-claim-payout#paid` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-ba822cb8-72ff-517e--4ec0e9106be5200a66435983d6f3a32d914ddafb9c7754ecf5b1ee406c3a4ddf--interaction-eb4976ecfda575c78a0232e5fce28cad6a9ae32c58b90f6a0066dfe8f789a7a2"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#paid` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-0a015256ed4cea6569331e4748cce80bef68597d2bc4bd5d8c2634af98cacebd) · [前端对接](tasks.md#implementation-task-c74fa8704c53149fd350c59e48fff6e79e544654e7d0b026112a7ebcc835563d) · [HTTP 验收](tasks.md#implementation-task-6c6bd756c464aa6ca55bb6caf5578fd522576c2f6745eac063c68247cacb44c2)
- **成功结果** `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.id` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.confirmed_at` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.transfer_ref` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.paid_minor`

<a id="cap-read-route-read-from-ba822cb8-72ff-517e--4ec0e9106be5200a66435983d6f3a32d914ddafb9c7754ecf5b1ee406c3a4ddf--interaction-eb4976ecfda575c78a0232e5fce28cad6a9ae32c58b90f6a0066dfe8f789a7a2--91e672d1794228b7981d45c6e5e1707fac0b2ac31c1a780063740e6d843b7d0b"></a>

#### `read.context-coverage-ee32a4f41f9f#get-26`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `read-from-request.payoutConfirmationPayout` · `GET /coverages/{contractId}/payout/confirmation`
- **场景前置** `approved-claim-payout#paid` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-dc3625e2-fa8c-532d--6f2c2b7fa4d1b144022bfd98661a65553d50182a9a5352cd93a6d649325c4c47"></a>

## [读取资源详情](slices/cap-read-route-read-from-dc3625e2-fa8c-532d--6f2c2b7fa4d1b144022bfd98661a65553d50182a9a5352cd93a6d649325c4c47.json)

<a id="cap-read-route-read-from-dc3625e2-fa8c-532d--6f2c2b7fa4d1b144022bfd98661a65553d50182a9a5352cd93a6d649325c4c47--interaction-1e1ca7bf0f2c64e2cc95ecbc106a5dfc0ebd893aa3fff1c4109b5f0238632c2c"></a>

### 读取资源详情

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#accepted` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-6838fe8513b34a7667eac9e3d518936852dd01d4937fde3edca46518fb9760f4) · [前端对接](tasks.md#implementation-task-6aa91e5364b3c261f6257592943179aeaf58467e5440e7a133a4864d9b2d6246) · [HTTP 验收](tasks.md#implementation-task-54b4628d0d1515bf3c8e90e0a0abe6c962e23a3e25ef0a3c424e046da9622fea)
- **成功结果** `1a1d172b-ed67-5126-a09f-d0d0063ba266` · `1a1d172b-ed67-5126-a09f-d0d0063ba266.id` · `1a1d172b-ed67-5126-a09f-d0d0063ba266.confirmed_at`

<a id="cap-read-route-read-from-dc3625e2-fa8c-532d--6f2c2b7fa4d1b144022bfd98661a65553d50182a9a5352cd93a6d649325c4c47--interaction-1e1ca7bf0f2c64e2cc95ecbc106a5dfc0ebd893aa3fff1c4109b5f0238632c2c--5933e02663db17634c1c4a924c3bac960b84398d0a098157d4ee9457f9614733"></a>

#### `read.context-coverage-ee32a4f41f9f#get-17`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `read-from-request.claimConfirmationClaimIntake` · `GET /coverages/{contractId}/claim/confirmation`
- **场景前置** `approved-claim-payout#accepted` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-dc3625e2-fa8c-532d--6f2c2b7fa4d1b144022bfd98661a65553d50182a9a5352cd93a6d649325c4c47--interaction-d3984509169221f1cafab09fbb3554d4e021717a0ccaa098d8dd8279ea55f31f"></a>

### 读取资源详情

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#accepted` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-6838fe8513b34a7667eac9e3d518936852dd01d4937fde3edca46518fb9760f4) · [前端对接](tasks.md#implementation-task-6aa91e5364b3c261f6257592943179aeaf58467e5440e7a133a4864d9b2d6246) · [HTTP 验收](tasks.md#implementation-task-54b4628d0d1515bf3c8e90e0a0abe6c962e23a3e25ef0a3c424e046da9622fea)
- **成功结果** `1a1d172b-ed67-5126-a09f-d0d0063ba266` · `1a1d172b-ed67-5126-a09f-d0d0063ba266.id` · `1a1d172b-ed67-5126-a09f-d0d0063ba266.confirmed_at`

<a id="cap-read-route-read-from-dc3625e2-fa8c-532d--6f2c2b7fa4d1b144022bfd98661a65553d50182a9a5352cd93a6d649325c4c47--interaction-d3984509169221f1cafab09fbb3554d4e021717a0ccaa098d8dd8279ea55f31f--b58dd72bb3a24bfdfde9052cdf401b1aa53a68ffc55dcc4f070adc7a19b77cf5"></a>

#### `read.context-coverage-ee32a4f41f9f#get-18`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `read-from-request.claimConfirmationClaimIntake` · `GET /coverages/{contractId}/claim/confirmation`
- **场景前置** `approved-claim-payout#accepted` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-write-route-confirm-1a1a757b-4229-564c-a-61a495c1bbfa757fa1d30ded181e0bf86890579f3d50dbe7da38d036a60f74c7"></a>

## [登记独立定损核验回执](slices/cap-write-route-confirm-1a1a757b-4229-564c-a-61a495c1bbfa757fa1d30ded181e0bf86890579f3d50dbe7da38d036a60f74c7.json)

<a id="cap-write-route-confirm-1a1a757b-4229-564c-a-61a495c1bbfa757fa1d30ded181e0bf86890579f3d50dbe7da38d036a60f74c7--interaction-7be1d8d2e8f8c834cf6dde0a9d6e6bd21c836ce52a639bcefef523572ef12789"></a>

### 核赔员归档定损单编号，事故编号与报案一致。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `rejected-and-reconsidered-claim#estimate-request` · `rejected-and-reconsidered-claim#estimate#discover`
- **关联任务** [服务端](tasks.md#implementation-task-4b4b7fad01ac0451e5f132221d8e43509db7e2555ab6d6245e27549c373313ce) · [前端对接](tasks.md#implementation-task-17c7b1ab667a79fe0e030ec7b3e891794877c030ca247dfc67df1ee077de3b86) · [HTTP 验收](tasks.md#implementation-task-f506a2ca8bfb7474ca2bfcb68c1be2c2ed5785d77e73933a336db8e982b61c36)
- **输入责任** `proof_ref` · `user` · `id` · 必填
- **输入责任** `accident_code` · `user` · `id` · 必填
- **输入责任** `issuer` · `user` · `string` · 必填
- **输入责任** `loss_minor` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `1a1a757b-4229-564c-a018-42e8ca9347fd` · `1a1a757b-4229-564c-a018-42e8ca9347fd.id` · `1a1a757b-4229-564c-a018-42e8ca9347fd.confirmed_at` · `1a1a757b-4229-564c-a018-42e8ca9347fd.proof_ref` · `1a1a757b-4229-564c-a018-42e8ca9347fd.accident_code` · `1a1a757b-4229-564c-a018-42e8ca9347fd.issuer` · `1a1a757b-4229-564c-a018-42e8ca9347fd.loss_minor`

<a id="cap-write-route-confirm-1a1a757b-4229-564c-a-61a495c1bbfa757fa1d30ded181e0bf86890579f3d50dbe7da38d036a60f74c7--interaction-7be1d8d2e8f8c834cf6dde0a9d6e6bd21c836ce52a639bcefef523572ef12789--d67aceba378c0e2130694774c2f2d0faea9c7b4a349482ef2e3e035919efc9c2"></a>

#### `rejected-and-reconsidered-claim#estimate`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationLossVerification` · `POST /coverages/{contractId}/loss-verification/confirmation`
- **入口资格** 从 `rejected-and-reconsidered-claim#estimate#discover` 提供的当前关系 `ev:confirm-loss-verification` 进入
- **场景前置** `rejected-and-reconsidered-claim#estimate-request` · `rejected-and-reconsidered-claim#estimate#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `accident_code` = `"incident-002"` · `issuer` = `"独立定损机构"` · `loss_minor` = `820000` · `proof_ref` = `"assessment-802"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-assessment`
- **详情读取** `GET /loss-verification-confirmations/{lossVerificationConfirmationId}`
- **可读取的响应事实** `$["accident_code"]` = `"incident-002"` · `$["confirmed_at"]` = `"2026-09-03T09:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-estimate"` · `$["issuer"]` = `"独立定损机构"` · `$["loss_minor"]` = `820000` · `$["proof_ref"]` = `"assessment-802"`

<a id="cap-write-route-confirm-1a1a757b-4229-564c-a-61a495c1bbfa757fa1d30ded181e0bf86890579f3d50dbe7da38d036a60f74c7--interaction-8f5f78a21d9a3e8d67692933cf84551e1485c042847fd94f9d624cf90dc926d4"></a>

### 核赔员归档定损单编号，事故编号与报案一致。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#estimate-request` · `approved-claim-payout#estimate#discover`
- **关联任务** [服务端](tasks.md#implementation-task-4b4b7fad01ac0451e5f132221d8e43509db7e2555ab6d6245e27549c373313ce) · [前端对接](tasks.md#implementation-task-17c7b1ab667a79fe0e030ec7b3e891794877c030ca247dfc67df1ee077de3b86) · [HTTP 验收](tasks.md#implementation-task-f506a2ca8bfb7474ca2bfcb68c1be2c2ed5785d77e73933a336db8e982b61c36)
- **输入责任** `proof_ref` · `user` · `id` · 必填
- **输入责任** `accident_code` · `user` · `id` · 必填
- **输入责任** `issuer` · `user` · `string` · 必填
- **输入责任** `loss_minor` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `1a1a757b-4229-564c-a018-42e8ca9347fd` · `1a1a757b-4229-564c-a018-42e8ca9347fd.id` · `1a1a757b-4229-564c-a018-42e8ca9347fd.confirmed_at` · `1a1a757b-4229-564c-a018-42e8ca9347fd.proof_ref` · `1a1a757b-4229-564c-a018-42e8ca9347fd.accident_code` · `1a1a757b-4229-564c-a018-42e8ca9347fd.issuer` · `1a1a757b-4229-564c-a018-42e8ca9347fd.loss_minor`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/accident_code` · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-1a1a757b-4229-564c-a-61a495c1bbfa757fa1d30ded181e0bf86890579f3d50dbe7da38d036a60f74c7--interaction-8f5f78a21d9a3e8d67692933cf84551e1485c042847fd94f9d624cf90dc926d4--a0d64e4f876781e967ddcee4dd1975f76f111acca7e9976dcb256dc6100209a0"></a>

#### `approved-claim-payout#estimate`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationLossVerification` · `POST /coverages/{contractId}/loss-verification/confirmation`
- **入口资格** 从 `approved-claim-payout#estimate#discover` 提供的当前关系 `ev:confirm-loss-verification` 进入
- **场景前置** `approved-claim-payout#estimate-request` · `approved-claim-payout#estimate#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `accident_code` = `"incident-001"` · `issuer` = `"独立定损机构"` · `loss_minor` = `820000` · `proof_ref` = `"assessment-802"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-assessment`
- **详情读取** `GET /loss-verification-confirmations/{lossVerificationConfirmationId}`
- **可读取的响应事实** `$["accident_code"]` = `"incident-001"` · `$["confirmed_at"]` = `"2026-09-03T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-estimate"` · `$["issuer"]` = `"独立定损机构"` · `$["loss_minor"]` = `820000` · `$["proof_ref"]` = `"assessment-802"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 422` `input.invalid` `/accident_code` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-1a1a757b-4229-564c-a-61a495c1bbfa757fa1d30ded181e0bf86890579f3d50dbe7da38d036a60f74c7--interaction-8f5f78a21d9a3e8d67692933cf84551e1485c042847fd94f9d624cf90dc926d4--b32cff4882945794f0a5b27fdbcfc659c0345976be78b10660523e5e65888475"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#estimate`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationLossVerification` · `POST /coverages/{contractId}/loss-verification/confirmation`
- **入口资格** 从 `approved-claim-payout#estimate#discover` 提供的当前关系 `ev:confirm-loss-verification` 进入
- **场景前置** `approved-claim-payout#estimate-request` · `approved-claim-payout#estimate#discover`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **请求示例** `accident_code` = `"incident-001"` · `issuer` = `"独立定损机构"` · `loss_minor` = `820000` · `proof_ref` = `"assessment-802"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-assessment`
- **详情读取** `GET /loss-verification-confirmations/{lossVerificationConfirmationId}`
- **可读取的响应事实** `$["accident_code"]` = `"incident-001"` · `$["confirmed_at"]` = `"2026-09-03T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-estimate"` · `$["issuer"]` = `"独立定损机构"` · `$["loss_minor"]` = `820000` · `$["proof_ref"]` = `"assessment-802"`

<a id="cap-write-route-confirm-1a1d172b-ed67-5126-a-ca9540c2549c7dd1999e12e4d83c09fac5fa6ac67f8fe3258238369d70df74db"></a>

## [登记理赔受理回执](slices/cap-write-route-confirm-1a1d172b-ed67-5126-a-ca9540c2549c7dd1999e12e4d83c09fac5fa6ac67f8fe3258238369d70df74db.json)

<a id="cap-write-route-confirm-1a1d172b-ed67-5126-a-ca9540c2549c7dd1999e12e4d83c09fac5fa6ac67f8fe3258238369d70df74db--interaction-05d47d47b01db20f9174f8cb4be482c75be9d17c1f5650cd4b2b91dfc1765728"></a>

### 保险公司确认受理，同一保单只允许受理本次事故。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `rejected-and-reconsidered-claim#claim` · `rejected-and-reconsidered-claim#accepted#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ed346c5715e443e07847b28a5faa628acaa2d2667a3840ec0b4bfa79c0ebe77b) · [前端对接](tasks.md#implementation-task-e4c73164918a666810620c283fd43812bd09f38f78425172ba27ab954fa3112d) · [HTTP 验收](tasks.md#implementation-task-708b454ddead1b71086ab9958293509960bbe90ec7aa7b404772e9b4aa7e31eb)
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `1a1d172b-ed67-5126-a09f-d0d0063ba266` · `1a1d172b-ed67-5126-a09f-d0d0063ba266.id` · `1a1d172b-ed67-5126-a09f-d0d0063ba266.confirmed_at`

<a id="cap-write-route-confirm-1a1d172b-ed67-5126-a-ca9540c2549c7dd1999e12e4d83c09fac5fa6ac67f8fe3258238369d70df74db--interaction-05d47d47b01db20f9174f8cb4be482c75be9d17c1f5650cd4b2b91dfc1765728--c0804242fcc322bb3e1261909dee5d167a7c1fb3b0ae48434ebb24d6ad286081"></a>

#### `rejected-and-reconsidered-claim#accepted`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationClaimIntake` · `POST /coverages/{contractId}/claim/confirmation`
- **入口资格** 从 `rejected-and-reconsidered-claim#accepted#discover` 提供的当前关系 `ev:confirm-claim-intake` 进入
- **场景前置** `rejected-and-reconsidered-claim#claim` · `rejected-and-reconsidered-claim#accepted#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-assessment` · `ev:request-payout`
- **详情读取** `GET /claim-intakes/{claimIntakeId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-02T12:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-accepted"`

<a id="cap-write-route-confirm-1a1d172b-ed67-5126-a-ca9540c2549c7dd1999e12e4d83c09fac5fa6ac67f8fe3258238369d70df74db--interaction-371e8f9d6f7efd9baf87cdd4561b95e84022167a5f746f57ffd446695adaa7e8"></a>

### 保险公司确认受理，同一保单只允许受理本次事故。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#claim` · `approved-claim-payout#accepted#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ed346c5715e443e07847b28a5faa628acaa2d2667a3840ec0b4bfa79c0ebe77b) · [前端对接](tasks.md#implementation-task-e4c73164918a666810620c283fd43812bd09f38f78425172ba27ab954fa3112d) · [HTTP 验收](tasks.md#implementation-task-708b454ddead1b71086ab9958293509960bbe90ec7aa7b404772e9b4aa7e31eb)
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `1a1d172b-ed67-5126-a09f-d0d0063ba266` · `1a1d172b-ed67-5126-a09f-d0d0063ba266.id` · `1a1d172b-ed67-5126-a09f-d0d0063ba266.confirmed_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-1a1d172b-ed67-5126-a-ca9540c2549c7dd1999e12e4d83c09fac5fa6ac67f8fe3258238369d70df74db--interaction-371e8f9d6f7efd9baf87cdd4561b95e84022167a5f746f57ffd446695adaa7e8--69028bcfb3a7ee7bebcbb2ff1823294708470180213724c28b93e2786d3a61a4"></a>

#### `approved-claim-payout#accepted`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationClaimIntake` · `POST /coverages/{contractId}/claim/confirmation`
- **入口资格** 从 `approved-claim-payout#accepted#discover` 提供的当前关系 `ev:confirm-claim-intake` 进入
- **场景前置** `approved-claim-payout#claim` · `approved-claim-payout#accepted#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-assessment` · `ev:request-payout`
- **详情读取** `GET /claim-intakes/{claimIntakeId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-02T12:00:00Z"` · `$["id"]` = `"approved-claim-payout-accepted"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-1a1d172b-ed67-5126-a-ca9540c2549c7dd1999e12e4d83c09fac5fa6ac67f8fe3258238369d70df74db--interaction-371e8f9d6f7efd9baf87cdd4561b95e84022167a5f746f57ffd446695adaa7e8--3dd086e1be7d1826b8b57360e956843721aaf4c68341565150129bd5f1964a09"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#accepted`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationClaimIntake` · `POST /coverages/{contractId}/claim/confirmation`
- **入口资格** 从 `approved-claim-payout#accepted#discover` 提供的当前关系 `ev:confirm-claim-intake` 进入
- **场景前置** `approved-claim-payout#claim` · `approved-claim-payout#accepted#discover`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-assessment` · `ev:request-payout`
- **详情读取** `GET /claim-intakes/{claimIntakeId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-02T12:00:00Z"` · `$["id"]` = `"approved-claim-payout-accepted"`

<a id="cap-write-route-confirm-533b66c0-7261-5e4c-a-411fe5e00a35501d8a912ef6aa60fe6135c3f724d163059e354e847bfbfc0c39"></a>

## [登记维修票据核验回执](slices/cap-write-route-confirm-533b66c0-7261-5e4c-a-411fe5e00a35501d8a912ef6aa60fe6135c3f724d163059e354e847bfbfc0c39.json)

<a id="cap-write-route-confirm-533b66c0-7261-5e4c-a-411fe5e00a35501d8a912ef6aa60fe6135c3f724d163059e354e847bfbfc0c39--interaction-c22406127069596f8da871e341381333f997ed981d72e4e2d13cf548d6498d22"></a>

### 申请人提交维修方出具的同事故票据。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#invoice-request` · `approved-claim-payout#invoice#discover`
- **关联任务** [服务端](tasks.md#implementation-task-08ac1cee7867f5dda6cafacb9ae5b77aec80be5cfb7b83ccb73c3b9a26b9e9fa) · [前端对接](tasks.md#implementation-task-e46e4530738d3989ed9562022787959ffae8b069e0259418e304029ee9cd1f87) · [HTTP 验收](tasks.md#implementation-task-784047e680ee260d3c78412b36416c00c77328da5e5154528955c5734338cb02)
- **输入责任** `proof_ref` · `user` · `id` · 必填
- **输入责任** `accident_code` · `user` · `id` · 必填
- **输入责任** `issuer` · `user` · `string` · 必填
- **输入责任** `invoice_minor` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `533b66c0-7261-5e4c-a496-81f0e3a6fd0e` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.id` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.confirmed_at` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.proof_ref` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.accident_code` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.issuer` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.invoice_minor`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/accident_code` · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-533b66c0-7261-5e4c-a-411fe5e00a35501d8a912ef6aa60fe6135c3f724d163059e354e847bfbfc0c39--interaction-c22406127069596f8da871e341381333f997ed981d72e4e2d13cf548d6498d22--186a7fbd6ecbc7dd7d898ddafcb6c826022bbb574c57805fb80042324878f694"></a>

#### `approved-claim-payout#invoice`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `confirmConfirmationInvoiceVerification` · `POST /coverages/{contractId}/invoice-verification/confirmation`
- **入口资格** 从 `approved-claim-payout#invoice#discover` 提供的当前关系 `ev:confirm-invoice-verification` 进入
- **场景前置** `approved-claim-payout#invoice-request` · `approved-claim-payout#invoice#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `accident_code` = `"incident-001"` · `invoice_minor` = `800000` · `issuer` = `"设备维修商"` · `proof_ref` = `"invoice-392"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-assessment`
- **详情读取** `GET /invoice-verification-confirmations/{invoiceVerificationConfirmationId}`
- **可读取的响应事实** `$["accident_code"]` = `"incident-001"` · `$["confirmed_at"]` = `"2026-09-04T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-invoice"` · `$["invoice_minor"]` = `800000` · `$["issuer"]` = `"设备维修商"` · `$["proof_ref"]` = `"invoice-392"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 422` `input.invalid` `/accident_code` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-533b66c0-7261-5e4c-a-411fe5e00a35501d8a912ef6aa60fe6135c3f724d163059e354e847bfbfc0c39--interaction-c22406127069596f8da871e341381333f997ed981d72e4e2d13cf548d6498d22--1541d96dd4776f5c0432ea24c3a0ab746af07a077a43560a89cba540f8ef715d"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#invoice`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `confirmConfirmationInvoiceVerification` · `POST /coverages/{contractId}/invoice-verification/confirmation`
- **入口资格** 从 `approved-claim-payout#invoice#discover` 提供的当前关系 `ev:confirm-invoice-verification` 进入
- **场景前置** `approved-claim-payout#invoice-request` · `approved-claim-payout#invoice#discover`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **请求示例** `accident_code` = `"incident-001"` · `invoice_minor` = `800000` · `issuer` = `"设备维修商"` · `proof_ref` = `"invoice-392"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-assessment`
- **详情读取** `GET /invoice-verification-confirmations/{invoiceVerificationConfirmationId}`
- **可读取的响应事实** `$["accident_code"]` = `"incident-001"` · `$["confirmed_at"]` = `"2026-09-04T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-invoice"` · `$["invoice_minor"]` = `800000` · `$["issuer"]` = `"设备维修商"` · `$["proof_ref"]` = `"invoice-392"`

<a id="cap-write-route-confirm-533b66c0-7261-5e4c-a-411fe5e00a35501d8a912ef6aa60fe6135c3f724d163059e354e847bfbfc0c39--interaction-de25eba2f8d3def33ead6adef8ae00b40bb26840a1edbce9193dbe804ac3f9c6"></a>

### 申请人提交维修方出具的同事故票据。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `rejected-and-reconsidered-claim#invoice-request` · `rejected-and-reconsidered-claim#invoice#discover`
- **关联任务** [服务端](tasks.md#implementation-task-08ac1cee7867f5dda6cafacb9ae5b77aec80be5cfb7b83ccb73c3b9a26b9e9fa) · [前端对接](tasks.md#implementation-task-e46e4530738d3989ed9562022787959ffae8b069e0259418e304029ee9cd1f87) · [HTTP 验收](tasks.md#implementation-task-784047e680ee260d3c78412b36416c00c77328da5e5154528955c5734338cb02)
- **输入责任** `proof_ref` · `user` · `id` · 必填
- **输入责任** `accident_code` · `user` · `id` · 必填
- **输入责任** `issuer` · `user` · `string` · 必填
- **输入责任** `invoice_minor` · `user` · `int` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `533b66c0-7261-5e4c-a496-81f0e3a6fd0e` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.id` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.confirmed_at` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.proof_ref` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.accident_code` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.issuer` · `533b66c0-7261-5e4c-a496-81f0e3a6fd0e.invoice_minor`

<a id="cap-write-route-confirm-533b66c0-7261-5e4c-a-411fe5e00a35501d8a912ef6aa60fe6135c3f724d163059e354e847bfbfc0c39--interaction-de25eba2f8d3def33ead6adef8ae00b40bb26840a1edbce9193dbe804ac3f9c6--8ded019b4b902c504481b9b1be04d6dcceb5bb17fd49d595030c5d5ddcd86ed5"></a>

#### `rejected-and-reconsidered-claim#invoice`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `confirmConfirmationInvoiceVerification` · `POST /coverages/{contractId}/invoice-verification/confirmation`
- **入口资格** 从 `rejected-and-reconsidered-claim#invoice#discover` 提供的当前关系 `ev:confirm-invoice-verification` 进入
- **场景前置** `rejected-and-reconsidered-claim#invoice-request` · `rejected-and-reconsidered-claim#invoice#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `accident_code` = `"incident-002"` · `invoice_minor` = `400000` · `issuer` = `"设备维修商"` · `proof_ref` = `"invoice-392"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-assessment`
- **详情读取** `GET /invoice-verification-confirmations/{invoiceVerificationConfirmationId}`
- **可读取的响应事实** `$["accident_code"]` = `"incident-002"` · `$["confirmed_at"]` = `"2026-09-04T09:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-invoice"` · `$["invoice_minor"]` = `400000` · `$["issuer"]` = `"设备维修商"` · `$["proof_ref"]` = `"invoice-392"`

<a id="cap-write-route-confirm-a43e33a6-f5d8-5bb6-a-b76b433fefe4a9c724a2dfed48a95500c7e132d85d92d16d3979d69108cce4cf"></a>

## [登记核赔决定书](slices/cap-write-route-confirm-a43e33a6-f5d8-5bb6-a-b76b433fefe4a9c724a2dfed48a95500c7e132d85d92d16d3979d69108cce4cf.json)

<a id="cap-write-route-confirm-a43e33a6-f5d8-5bb6-a-b76b433fefe4a9c724a2dfed48a95500c7e132d85d92d16d3979d69108cce4cf--interaction-5580b78d6ebda2e3540f75d8a3529c94e520c3c99a764cf762bbb826d69c8034"></a>

### 核赔员按 4000 元票据、500 元免赔和 80% 的比例核准赔付 2800 元。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `rejected-and-reconsidered-claim#appeal` · `rejected-and-reconsidered-claim#approved#discover`
- **关联任务** [服务端](tasks.md#implementation-task-c8a2a4dfcb9aad6f0d50899c8648abb72ac58bbddcbd9009dab2c3f6a330ed37) · [前端对接](tasks.md#implementation-task-3bfef75ee6e8fccd4891ef2e38c3822a05442e5151e3c2e53a1a6c318fa74bbb) · [HTTP 验收](tasks.md#implementation-task-32fe67ef0db808cd4a447315f0514952d51e2883dfdb4008e021b675031f4897)
- **输入责任** `approved` · `user` · `bool` · 必填
- **输入责任** `reason` · `user` · `string` · 必填
- **输入责任** `amount_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.id` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.confirmed_at` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.approved` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.reason` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.amount_minor`

<a id="cap-write-route-confirm-a43e33a6-f5d8-5bb6-a-b76b433fefe4a9c724a2dfed48a95500c7e132d85d92d16d3979d69108cce4cf--interaction-5580b78d6ebda2e3540f75d8a3529c94e520c3c99a764cf762bbb826d69c8034--03148065948f654cb4bdd0e00afbc94977aaefc0e70f9fb8f8d7b7efcd65d3f4"></a>

#### `rejected-and-reconsidered-claim#approved`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationDecision` · `POST /assessments/{assessmentId}/confirmation`
- **入口资格** 从 `rejected-and-reconsidered-claim#approved#discover` 提供的当前关系 `ev:confirm-decision` 进入
- **场景前置** `rejected-and-reconsidered-claim#appeal` · `rejected-and-reconsidered-claim#approved#discover`
- **请求示例** `approved` = `true` · `reason` = `"补件有效"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:request-payout`
- **详情读取** `GET /decisions/{decisionId}`
- **可读取的响应事实** `$["amount_minor"]` = `280000` · `$["approved"]` = `true` · `$["confirmed_at"]` = `"2026-09-05T09:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-approved"` · `$["reason"]` = `"补件有效"`

<a id="cap-write-route-confirm-a43e33a6-f5d8-5bb6-a-b76b433fefe4a9c724a2dfed48a95500c7e132d85d92d16d3979d69108cce4cf--interaction-797d07a1adea48fd34edfdd4175809416cb21a7ab84df5b09edb1d83342c267a"></a>

### 核赔员拒赔，要求补交同事故票据。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `rejected-and-reconsidered-claim#first-review` · `rejected-and-reconsidered-claim#denied#discover`
- **关联任务** [服务端](tasks.md#implementation-task-c8a2a4dfcb9aad6f0d50899c8648abb72ac58bbddcbd9009dab2c3f6a330ed37) · [前端对接](tasks.md#implementation-task-3bfef75ee6e8fccd4891ef2e38c3822a05442e5151e3c2e53a1a6c318fa74bbb) · [HTTP 验收](tasks.md#implementation-task-32fe67ef0db808cd4a447315f0514952d51e2883dfdb4008e021b675031f4897)
- **输入责任** `approved` · `user` · `bool` · 必填
- **输入责任** `reason` · `user` · `string` · 必填
- **输入责任** `amount_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.id` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.confirmed_at` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.approved` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.reason` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.amount_minor`
- **失败与恢复** rule.approve-only-with-evidence · 停止当前操作

<a id="cap-write-route-confirm-a43e33a6-f5d8-5bb6-a-b76b433fefe4a9c724a2dfed48a95500c7e132d85d92d16d3979d69108cce4cf--interaction-797d07a1adea48fd34edfdd4175809416cb21a7ab84df5b09edb1d83342c267a--6d576a9bcf03cd7fc31fbcb60a933f495e5916af22b9d7a2adf8a5b2330566e6"></a>

#### `rejected-and-reconsidered-claim#denied`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationDecision` · `POST /assessments/{assessmentId}/confirmation`
- **入口资格** 从 `rejected-and-reconsidered-claim#denied#discover` 提供的当前关系 `ev:confirm-decision` 进入
- **场景前置** `rejected-and-reconsidered-claim#first-review` · `rejected-and-reconsidered-claim#denied#discover`
- **资源绑定** `assessmentId` 来自 `capture_11_0`
- **请求示例** `approved` = `false` · `reason` = `"缺少费用票据"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-payout`
- **详情读取** `GET /decisions/{decisionId}`
- **可读取的响应事实** `$["amount_minor"]` = `0` · `$["approved"]` = `false` · `$["confirmed_at"]` = `"2026-09-03T11:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-denied"` · `$["reason"]` = `"缺少费用票据"`
- **拒绝条件** `HTTP 409` `guard.rejected`

<a id="cap-write-route-confirm-a43e33a6-f5d8-5bb6-a-b76b433fefe4a9c724a2dfed48a95500c7e132d85d92d16d3979d69108cce4cf--interaction-eb3894a37e2ef013fb746db415c8a4496b2a4f49cc993f8d43a49f13bb080259"></a>

### 按较低的 8000 元核定，扣 500 元免赔后按 80% 计 6000 元，最终封顶 5000 元。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#review` · `approved-claim-payout#approved#discover`
- **关联任务** [服务端](tasks.md#implementation-task-c8a2a4dfcb9aad6f0d50899c8648abb72ac58bbddcbd9009dab2c3f6a330ed37) · [前端对接](tasks.md#implementation-task-3bfef75ee6e8fccd4891ef2e38c3822a05442e5151e3c2e53a1a6c318fa74bbb) · [HTTP 验收](tasks.md#implementation-task-32fe67ef0db808cd4a447315f0514952d51e2883dfdb4008e021b675031f4897)
- **输入责任** `approved` · `user` · `bool` · 必填
- **输入责任** `reason` · `user` · `string` · 必填
- **输入责任** `amount_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.id` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.confirmed_at` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.approved` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.reason` · `a43e33a6-f5d8-5bb6-a663-ed9501fb5f02.amount_minor`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/approved` · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-a43e33a6-f5d8-5bb6-a-b76b433fefe4a9c724a2dfed48a95500c7e132d85d92d16d3979d69108cce4cf--interaction-eb3894a37e2ef013fb746db415c8a4496b2a4f49cc993f8d43a49f13bb080259--c5a7c90725597bd9c9ca149bc8aa19bd7214c776e8223eb52993a83ee476d6a3"></a>

#### `approved-claim-payout#approved`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationDecision` · `POST /assessments/{assessmentId}/confirmation`
- **入口资格** 从 `approved-claim-payout#approved#discover` 提供的当前关系 `ev:confirm-decision` 进入
- **场景前置** `approved-claim-payout#review` · `approved-claim-payout#approved#discover`
- **资源绑定** `assessmentId` 来自 `capture_15_0`
- **请求示例** `approved` = `true` · `reason` = `"材料齐备，按保单限额赔付"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-payout`
- **详情读取** `GET /decisions/{decisionId}`
- **可读取的响应事实** `$["amount_minor"]` = `500000` · `$["approved"]` = `true` · `$["confirmed_at"]` = `"2026-09-05T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-approved"` · `$["reason"]` = `"材料齐备，按保单限额赔付"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/amount_minor` · `HTTP 422` `input.invalid` `/approved` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-a43e33a6-f5d8-5bb6-a-b76b433fefe4a9c724a2dfed48a95500c7e132d85d92d16d3979d69108cce4cf--interaction-eb3894a37e2ef013fb746db415c8a4496b2a4f49cc993f8d43a49f13bb080259--8e8b7d4fac4119c8dd65c2c1abbfd48742f3074af26a169bfd923b7d2f0b881f"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#approved`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationDecision` · `POST /assessments/{assessmentId}/confirmation`
- **入口资格** 从 `approved-claim-payout#approved#discover` 提供的当前关系 `ev:confirm-decision` 进入
- **场景前置** `approved-claim-payout#review` · `approved-claim-payout#approved#discover`
- **资源绑定** `assessmentId` 来自 `approved-claim-payout_capture_15_0`
- **请求示例** `approved` = `true` · `reason` = `"材料齐备，按保单限额赔付"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-payout`
- **详情读取** `GET /decisions/{decisionId}`
- **可读取的响应事实** `$["amount_minor"]` = `500000` · `$["approved"]` = `true` · `$["confirmed_at"]` = `"2026-09-05T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-approved"` · `$["reason"]` = `"材料齐备，按保单限额赔付"`

<a id="cap-write-route-confirm-b1207570-c1f8-5a33-a-9797673c17ce0c25dc4901eef9ccf910c600dd24813386b54192df3af41f2604"></a>

## [登记赔款到账回执](slices/cap-write-route-confirm-b1207570-c1f8-5a33-a-9797673c17ce0c25dc4901eef9ccf910c600dd24813386b54192df3af41f2604.json)

<a id="cap-write-route-confirm-b1207570-c1f8-5a33-a-9797673c17ce0c25dc4901eef9ccf910c600dd24813386b54192df3af41f2604--interaction-1bc47e5c230aa5129cb0ba8f5b130af08d36dda651d724ff34ebce74da6e83c7"></a>

### 核赔员记录财务打款流水，到账金额与核准赔付相符。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#payout` · `approved-claim-payout#paid#discover`
- **关联任务** [服务端](tasks.md#implementation-task-7dae64cfe30bd6a31887025af6ea08cdacd56f1490f3259ec6e2e2bc8dc95b0d) · [前端对接](tasks.md#implementation-task-3f33e4bc39baf7e13a778d7c75448d6d9eaa252838acee8869c843e7178210ee) · [HTTP 验收](tasks.md#implementation-task-d1228fab760e8901c160526dae5c05728fcfa1feaca33ee4d6fef77cf9644821)
- **输入责任** `transfer_ref` · `user` · `id` · 必填
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.id` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.confirmed_at` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.transfer_ref` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.paid_minor`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/transfer_ref` · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-b1207570-c1f8-5a33-a-9797673c17ce0c25dc4901eef9ccf910c600dd24813386b54192df3af41f2604--interaction-1bc47e5c230aa5129cb0ba8f5b130af08d36dda651d724ff34ebce74da6e83c7--ca35ce8d9a46744d2b01b8d2adc4550084b8e0e053b30207bf252b1f88bf15c5"></a>

#### `approved-claim-payout#paid`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationPayout` · `POST /coverages/{contractId}/payout/confirmation`
- **入口资格** 从 `approved-claim-payout#paid#discover` 提供的当前关系 `ev:confirm-payout` 进入
- **场景前置** `approved-claim-payout#payout` · `approved-claim-payout#paid#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `transfer_ref` = `"transfer-150"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /payout-confirmations/{payoutConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-06T10:00:00Z"` · `$["id"]` = `"approved-claim-payout-paid"` · `$["paid_minor"]` = `500000` · `$["transfer_ref"]` = `"transfer-150"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/paid_minor` · `HTTP 422` `input.invalid` `/transfer_ref` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-b1207570-c1f8-5a33-a-9797673c17ce0c25dc4901eef9ccf910c600dd24813386b54192df3af41f2604--interaction-1bc47e5c230aa5129cb0ba8f5b130af08d36dda651d724ff34ebce74da6e83c7--18a6006c7ed60d5f7e1b3c569bb763c7b3bd2dee336e5ef18919025de334686e"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#paid`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationPayout` · `POST /coverages/{contractId}/payout/confirmation`
- **入口资格** 从 `approved-claim-payout#paid#discover` 提供的当前关系 `ev:confirm-payout` 进入
- **场景前置** `approved-claim-payout#payout` · `approved-claim-payout#paid#discover`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **请求示例** `transfer_ref` = `"transfer-150"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /payout-confirmations/{payoutConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-06T10:00:00Z"` · `$["id"]` = `"approved-claim-payout-paid"` · `$["paid_minor"]` = `500000` · `$["transfer_ref"]` = `"transfer-150"`

<a id="cap-write-route-confirm-b1207570-c1f8-5a33-a-9797673c17ce0c25dc4901eef9ccf910c600dd24813386b54192df3af41f2604--interaction-550de8784de6185d6e26937bdaaf24e22306f814e7e66bc9583dfc56efd29eed"></a>

### 核赔员记录财务打款流水，到账金额与核准赔付相符。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `rejected-and-reconsidered-claim#payout` · `rejected-and-reconsidered-claim#paid#discover`
- **关联任务** [服务端](tasks.md#implementation-task-7dae64cfe30bd6a31887025af6ea08cdacd56f1490f3259ec6e2e2bc8dc95b0d) · [前端对接](tasks.md#implementation-task-3f33e4bc39baf7e13a778d7c75448d6d9eaa252838acee8869c843e7178210ee) · [HTTP 验收](tasks.md#implementation-task-d1228fab760e8901c160526dae5c05728fcfa1feaca33ee4d6fef77cf9644821)
- **输入责任** `transfer_ref` · `user` · `id` · 必填
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.id` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.confirmed_at` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.transfer_ref` · `b1207570-c1f8-5a33-ad6b-e52a1e2e46e9.paid_minor`

<a id="cap-write-route-confirm-b1207570-c1f8-5a33-a-9797673c17ce0c25dc4901eef9ccf910c600dd24813386b54192df3af41f2604--interaction-550de8784de6185d6e26937bdaaf24e22306f814e7e66bc9583dfc56efd29eed--8c11de7bfb2cf7ab593f388800120695dc0b2d9d14dd51cc49c16443c10170c1"></a>

#### `rejected-and-reconsidered-claim#paid`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationPayout` · `POST /coverages/{contractId}/payout/confirmation`
- **入口资格** 从 `rejected-and-reconsidered-claim#paid#discover` 提供的当前关系 `ev:confirm-payout` 进入
- **场景前置** `rejected-and-reconsidered-claim#payout` · `rejected-and-reconsidered-claim#paid#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `transfer_ref` = `"transfer-150"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /payout-confirmations/{payoutConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-06T10:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-paid"` · `$["paid_minor"]` = `280000` · `$["transfer_ref"]` = `"transfer-150"`

<a id="cap-write-route-confirm-e0463168-5919-5868-a-f81ab38e8afeae2c7ca48b231189571f245c1c1d9695f88977103dc4b9f0fc34"></a>

## [登记报案凭证回执](slices/cap-write-route-confirm-e0463168-5919-5868-a-f81ab38e8afeae2c7ca48b231189571f245c1c1d9695f88977103dc4b9f0fc34.json)

<a id="cap-write-route-confirm-e0463168-5919-5868-a-f81ab38e8afeae2c7ca48b231189571f245c1c1d9695f88977103dc4b9f0fc34--interaction-8ca31bb3ed51d0a814c6fe5b105f1677cf54e1109e3670c336d28d395aa3011d"></a>

### 保险公司登记报案回执，保留原件编号与出证方。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#report-request` · `approved-claim-payout#report#discover`
- **关联任务** [服务端](tasks.md#implementation-task-95b65948f6610588f6db90d204cdd5560a8ababe9af99732f1826a236dd6ce28) · [前端对接](tasks.md#implementation-task-b1ff7f5eab680bc00581f84c464c11efc9b604b7a9658b190283a0d6251c0a7f) · [HTTP 验收](tasks.md#implementation-task-761d51b9a91c222ffec8476a4672c6bb4d823644f49a5889e5cd84ae2ff2d034)
- **输入责任** `proof_ref` · `user` · `id` · 必填
- **输入责任** `accident_code` · `user` · `id` · 必填
- **输入责任** `reporter` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `e0463168-5919-5868-a701-a66432517da4` · `e0463168-5919-5868-a701-a66432517da4.id` · `e0463168-5919-5868-a701-a66432517da4.confirmed_at` · `e0463168-5919-5868-a701-a66432517da4.proof_ref` · `e0463168-5919-5868-a701-a66432517da4.accident_code` · `e0463168-5919-5868-a701-a66432517da4.reporter`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/accident_code` · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-e0463168-5919-5868-a-f81ab38e8afeae2c7ca48b231189571f245c1c1d9695f88977103dc4b9f0fc34--interaction-8ca31bb3ed51d0a814c6fe5b105f1677cf54e1109e3670c336d28d395aa3011d--14d52f33c6ab35ee8db8382716597994ad7bf955ae2b5ccbf6c549312473b0d1"></a>

#### `approved-claim-payout#report`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationIncidentRegistration` · `POST /coverages/{contractId}/incident-registration/confirmation`
- **入口资格** 从 `approved-claim-payout#report#discover` 提供的当前关系 `ev:confirm-incident-registration` 进入
- **场景前置** `approved-claim-payout#report-request` · `approved-claim-payout#report#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `accident_code` = `"incident-001"` · `proof_ref` = `"report-050"` · `reporter` = `"现场管理员"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-claim`
- **详情读取** `GET /incident-registration-confirmations/{incidentRegistrationConfirmationId}`
- **可读取的响应事实** `$["accident_code"]` = `"incident-001"` · `$["confirmed_at"]` = `"2026-09-02T10:00:00Z"` · `$["id"]` = `"approved-claim-payout-report"` · `$["proof_ref"]` = `"report-050"` · `$["reporter"]` = `"现场管理员"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 422` `input.invalid` `/accident_code` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-e0463168-5919-5868-a-f81ab38e8afeae2c7ca48b231189571f245c1c1d9695f88977103dc4b9f0fc34--interaction-8ca31bb3ed51d0a814c6fe5b105f1677cf54e1109e3670c336d28d395aa3011d--7d6f2508fa7c283e3fc5f1481aaf44bf61c778695a9d6ad34e10ff63077cd522"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#report`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationIncidentRegistration` · `POST /coverages/{contractId}/incident-registration/confirmation`
- **入口资格** 从 `approved-claim-payout#report#discover` 提供的当前关系 `ev:confirm-incident-registration` 进入
- **场景前置** `approved-claim-payout#report-request` · `approved-claim-payout#report#discover`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **请求示例** `accident_code` = `"incident-001"` · `proof_ref` = `"report-050"` · `reporter` = `"现场管理员"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-claim`
- **详情读取** `GET /incident-registration-confirmations/{incidentRegistrationConfirmationId}`
- **可读取的响应事实** `$["accident_code"]` = `"incident-001"` · `$["confirmed_at"]` = `"2026-09-02T10:00:00Z"` · `$["id"]` = `"approved-claim-payout-report"` · `$["proof_ref"]` = `"report-050"` · `$["reporter"]` = `"现场管理员"`

<a id="cap-write-route-confirm-e0463168-5919-5868-a-f81ab38e8afeae2c7ca48b231189571f245c1c1d9695f88977103dc4b9f0fc34--interaction-c6d6525105b53f71b19b4b29040cb1b13402e596e7ce67744c63898766c2e5d1"></a>

### 保险公司登记报案回执，保留原件编号与出证方。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `rejected-and-reconsidered-claim#report-request` · `rejected-and-reconsidered-claim#report#discover`
- **关联任务** [服务端](tasks.md#implementation-task-95b65948f6610588f6db90d204cdd5560a8ababe9af99732f1826a236dd6ce28) · [前端对接](tasks.md#implementation-task-b1ff7f5eab680bc00581f84c464c11efc9b604b7a9658b190283a0d6251c0a7f) · [HTTP 验收](tasks.md#implementation-task-761d51b9a91c222ffec8476a4672c6bb4d823644f49a5889e5cd84ae2ff2d034)
- **输入责任** `proof_ref` · `user` · `id` · 必填
- **输入责任** `accident_code` · `user` · `id` · 必填
- **输入责任** `reporter` · `user` · `string` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `e0463168-5919-5868-a701-a66432517da4` · `e0463168-5919-5868-a701-a66432517da4.id` · `e0463168-5919-5868-a701-a66432517da4.confirmed_at` · `e0463168-5919-5868-a701-a66432517da4.proof_ref` · `e0463168-5919-5868-a701-a66432517da4.accident_code` · `e0463168-5919-5868-a701-a66432517da4.reporter`

<a id="cap-write-route-confirm-e0463168-5919-5868-a-f81ab38e8afeae2c7ca48b231189571f245c1c1d9695f88977103dc4b9f0fc34--interaction-c6d6525105b53f71b19b4b29040cb1b13402e596e7ce67744c63898766c2e5d1--4b7298263f85b5c82ed9f5e52c2e0cc81136dc670f3682ed91211b4fb95b7a7b"></a>

#### `rejected-and-reconsidered-claim#report`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `confirmConfirmationIncidentRegistration` · `POST /coverages/{contractId}/incident-registration/confirmation`
- **入口资格** 从 `rejected-and-reconsidered-claim#report#discover` 提供的当前关系 `ev:confirm-incident-registration` 进入
- **场景前置** `rejected-and-reconsidered-claim#report-request` · `rejected-and-reconsidered-claim#report#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `accident_code` = `"incident-002"` · `proof_ref` = `"report-050"` · `reporter` = `"现场管理员"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-claim`
- **详情读取** `GET /incident-registration-confirmations/{incidentRegistrationConfirmationId}`
- **可读取的响应事实** `$["accident_code"]` = `"incident-002"` · `$["confirmed_at"]` = `"2026-09-02T10:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-report"` · `$["proof_ref"]` = `"report-050"` · `$["reporter"]` = `"现场管理员"`

<a id="cap-write-route-request-1f652a3e-8944-582b-a-66a89408b8e29b1d0d230e9abe91dd31320881090170920ec0d8945392edeb52"></a>

## [发起维修票据核验申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-1f652a3e-8944-582b-a-66a89408b8e29b1d0d230e9abe91dd31320881090170920ec0d8945392edeb52.json)

<a id="cap-write-route-request-1f652a3e-8944-582b-a-66a89408b8e29b1d0d230e9abe91dd31320881090170920ec0d8945392edeb52--interaction-1809fef177231738b94c015060eb2960c306fcc914e04995aa1c0dc3c4bd460c"></a>

### 核赔员要求提交维修票据。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `approved-claim-payout#policy` · `approved-claim-payout#invoice-request#discover`
- **关联任务** [服务端](tasks.md#implementation-task-cca01be4f3dc7ca77328a18d3f8547ab7362a251e9ff46b360319004680f413a) · [前端对接](tasks.md#implementation-task-6b5bb3eb60a3f1e579d41ba5cc0d8b01e8f36b3cc8411d9325a92bb7f1bbfd1d) · [HTTP 验收](tasks.md#implementation-task-8c5487f8a8fd8a1462178185293af6d5a9deb651604c58bb329f286c71e0e188)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `1f652a3e-8944-582b-af8d-29c699ff1ad6` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.id` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.started_at` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-1f652a3e-8944-582b-a-66a89408b8e29b1d0d230e9abe91dd31320881090170920ec0d8945392edeb52--interaction-1809fef177231738b94c015060eb2960c306fcc914e04995aa1c0dc3c4bd460c--202419acb70f5515c9ce9a4bc5a9d613d87b0a4c18d2bdc8218adf3bd47fc60f"></a>

#### `approved-claim-payout#invoice-request`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `requestRequestInvoiceVerification` · `POST /coverages/{contractId}/invoice-verification`
- **入口资格** 从 `approved-claim-payout#invoice-request#discover` 提供的当前关系 `ev:request-invoice-verification` 进入
- **场景前置** `approved-claim-payout#policy` · `approved-claim-payout#invoice-request#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-invoice-verification`
- **详情读取** `GET /invoice-verification-requests/{invoiceVerificationRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-05T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-invoice-request"` · `$["started_at"]` = `"2026-09-04T09:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-1f652a3e-8944-582b-a-66a89408b8e29b1d0d230e9abe91dd31320881090170920ec0d8945392edeb52--interaction-1809fef177231738b94c015060eb2960c306fcc914e04995aa1c0dc3c4bd460c--eb3f045c1c67d878d52845fb417eb83ea7f7ca9c18126a04cce0ebf2ef3d99c4"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#invoice-request`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `requestRequestInvoiceVerification` · `POST /coverages/{contractId}/invoice-verification`
- **入口资格** 从 `approved-claim-payout#invoice-request#discover` 提供的当前关系 `ev:request-invoice-verification` 进入
- **场景前置** `approved-claim-payout#policy` · `approved-claim-payout#invoice-request#discover`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-invoice-verification`
- **详情读取** `GET /invoice-verification-requests/{invoiceVerificationRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-05T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-invoice-request"` · `$["started_at"]` = `"2026-09-04T09:00:00Z"`

<a id="cap-write-route-request-1f652a3e-8944-582b-a-66a89408b8e29b1d0d230e9abe91dd31320881090170920ec0d8945392edeb52--interaction-74925464ddefcaa0c1df28e39259a82e3dd2d221d7a4d2b5750aca96af79bacc"></a>

### 核赔员要求提交维修票据。

- **角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **业务前置** `rejected-and-reconsidered-claim#policy` · `rejected-and-reconsidered-claim#invoice-request#discover`
- **关联任务** [服务端](tasks.md#implementation-task-cca01be4f3dc7ca77328a18d3f8547ab7362a251e9ff46b360319004680f413a) · [前端对接](tasks.md#implementation-task-6b5bb3eb60a3f1e579d41ba5cc0d8b01e8f36b3cc8411d9325a92bb7f1bbfd1d) · [HTTP 验收](tasks.md#implementation-task-8c5487f8a8fd8a1462178185293af6d5a9deb651604c58bb329f286c71e0e188)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `1f652a3e-8944-582b-af8d-29c699ff1ad6` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.id` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.started_at` · `1f652a3e-8944-582b-af8d-29c699ff1ad6.expired_at`

<a id="cap-write-route-request-1f652a3e-8944-582b-a-66a89408b8e29b1d0d230e9abe91dd31320881090170920ec0d8945392edeb52--interaction-74925464ddefcaa0c1df28e39259a82e3dd2d221d7a4d2b5750aca96af79bacc--66e8eb4f806410a40f978bf53b17ace871f0e90ba9bcaa0ca259287f5d63793d"></a>

#### `rejected-and-reconsidered-claim#invoice-request`

- **执行角色** `717fc96c-694d-5cd7-ae7a-323dfbc9049a`
- **入口操作** `requestRequestInvoiceVerification` · `POST /coverages/{contractId}/invoice-verification`
- **入口资格** 从 `rejected-and-reconsidered-claim#invoice-request#discover` 提供的当前关系 `ev:request-invoice-verification` 进入
- **场景前置** `rejected-and-reconsidered-claim#policy` · `rejected-and-reconsidered-claim#invoice-request#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-invoice-verification`
- **详情读取** `GET /invoice-verification-requests/{invoiceVerificationRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-05T09:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-invoice-request"` · `$["started_at"]` = `"2026-09-04T09:00:00Z"`

<a id="cap-write-route-request-74042a2d-123f-56fa-a-911ddf24d5a73228f5ac5ed487d598a9a6d7aa162ca2c9f4a6b5761df094ffe4"></a>

## [发起核赔审查申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-74042a2d-123f-56fa-a-911ddf24d5a73228f5ac5ed487d598a9a6d7aa162ca2c9f4a6b5761df094ffe4.json)

<a id="cap-write-route-request-74042a2d-123f-56fa-a-911ddf24d5a73228f5ac5ed487d598a9a6d7aa162ca2c9f4a6b5761df094ffe4--interaction-6fc005510a1a2fe41c28a1ad68e033036ff71d7ac11113678524b32a4639689a"></a>

### 报案和定损齐备，但维修方票据尚未收到。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `rejected-and-reconsidered-claim#accepted` · `rejected-and-reconsidered-claim#estimate` · `rejected-and-reconsidered-claim#policy`
- **关联任务** [服务端](tasks.md#implementation-task-080d815d56227718828226a0a27cefb6683ec26078bd5a6d12f1692ee208e49d) · [前端对接](tasks.md#implementation-task-22bed603442b963794be99ab7bb103fcde46c5258cc35e199cdfefd3f533b74e) · [HTTP 验收](tasks.md#implementation-task-8f82bffb54bf8ac274164c4f177382fcf1b8ee36f9696eb400e53347bbc69e3e)
- **输入责任** `reconsideration` · `user` · `bool` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `74042a2d-123f-56fa-ae9d-69f7a1885297` · `74042a2d-123f-56fa-ae9d-69f7a1885297.id` · `74042a2d-123f-56fa-ae9d-69f7a1885297.started_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.expired_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.reconsideration`

<a id="cap-write-route-request-74042a2d-123f-56fa-a-911ddf24d5a73228f5ac5ed487d598a9a6d7aa162ca2c9f4a6b5761df094ffe4--interaction-6fc005510a1a2fe41c28a1ad68e033036ff71d7ac11113678524b32a4639689a--0fce0c2632598f05afe3b5ccc24f5707d37fa48b06cac89e3c9c1af97d803cee"></a>

#### `rejected-and-reconsidered-claim#first-review`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestAssessment` · `POST /coverages/{contractId}/assessments`
- **入口资格** 从 `rejected-and-reconsidered-claim#policy` 提供的当前关系 `ev:request-assessment` 进入
- **场景前置** `rejected-and-reconsidered-claim#accepted` · `rejected-and-reconsidered-claim#estimate` · `rejected-and-reconsidered-claim#policy`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `reconsideration` = `false`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-decision`
- **详情读取** `GET /assessments/{assessmentId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-04T10:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-first-review"` · `$["reconsideration"]` = `false` · `$["started_at"]` = `"2026-09-03T10:00:00Z"`

<a id="cap-write-route-request-74042a2d-123f-56fa-a-911ddf24d5a73228f5ac5ed487d598a9a6d7aa162ca2c9f4a6b5761df094ffe4--interaction-adcca65b8fa1e9c96ee4f9f82a3819bc929426b9eff0431c43044606d7e68c25"></a>

### 申请人引用原拒赔决定，补交同事故票据并请求复议。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `rejected-and-reconsidered-claim#accepted` · `rejected-and-reconsidered-claim#estimate` · `rejected-and-reconsidered-claim#invoice` · `rejected-and-reconsidered-claim#denied`
- **关联任务** [服务端](tasks.md#implementation-task-080d815d56227718828226a0a27cefb6683ec26078bd5a6d12f1692ee208e49d) · [前端对接](tasks.md#implementation-task-22bed603442b963794be99ab7bb103fcde46c5258cc35e199cdfefd3f533b74e) · [HTTP 验收](tasks.md#implementation-task-8f82bffb54bf8ac274164c4f177382fcf1b8ee36f9696eb400e53347bbc69e3e)
- **输入责任** `reconsideration` · `user` · `bool` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `74042a2d-123f-56fa-ae9d-69f7a1885297` · `74042a2d-123f-56fa-ae9d-69f7a1885297.id` · `74042a2d-123f-56fa-ae9d-69f7a1885297.started_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.expired_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.reconsideration`

<a id="cap-write-route-request-74042a2d-123f-56fa-a-911ddf24d5a73228f5ac5ed487d598a9a6d7aa162ca2c9f4a6b5761df094ffe4--interaction-adcca65b8fa1e9c96ee4f9f82a3819bc929426b9eff0431c43044606d7e68c25--181634a4f955e04ed67ed86f9ce94407d071c3f281edfa313df956a2988c09ac"></a>

#### `rejected-and-reconsidered-claim#appeal`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestAssessment` · `POST /coverages/{contractId}/assessments`
- **入口资格** 从 `rejected-and-reconsidered-claim#invoice` 提供的当前关系 `ev:request-assessment` 进入
- **场景前置** `rejected-and-reconsidered-claim#accepted` · `rejected-and-reconsidered-claim#estimate` · `rejected-and-reconsidered-claim#invoice` · `rejected-and-reconsidered-claim#denied`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `reconsideration` = `true`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-decision`
- **详情读取** `GET /assessments/{assessmentId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-05T10:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-appeal"` · `$["reconsideration"]` = `true` · `$["started_at"]` = `"2026-09-04T10:00:00Z"`

<a id="cap-write-route-request-74042a2d-123f-56fa-a-911ddf24d5a73228f5ac5ed487d598a9a6d7aa162ca2c9f4a6b5761df094ffe4--interaction-c5b6e9c425dd18e95dc1b82de94e2283d665889da9da6792823eec9945ddc23e"></a>

### 申请审查同次事故报案、定损和票据。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#accepted` · `approved-claim-payout#estimate` · `approved-claim-payout#invoice`
- **关联任务** [服务端](tasks.md#implementation-task-080d815d56227718828226a0a27cefb6683ec26078bd5a6d12f1692ee208e49d) · [前端对接](tasks.md#implementation-task-22bed603442b963794be99ab7bb103fcde46c5258cc35e199cdfefd3f533b74e) · [HTTP 验收](tasks.md#implementation-task-8f82bffb54bf8ac274164c4f177382fcf1b8ee36f9696eb400e53347bbc69e3e)
- **输入责任** `reconsideration` · `user` · `bool` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `74042a2d-123f-56fa-ae9d-69f7a1885297` · `74042a2d-123f-56fa-ae9d-69f7a1885297.id` · `74042a2d-123f-56fa-ae9d-69f7a1885297.started_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.expired_at` · `74042a2d-123f-56fa-ae9d-69f7a1885297.reconsideration`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/reconsideration` · 停止当前操作

<a id="cap-write-route-request-74042a2d-123f-56fa-a-911ddf24d5a73228f5ac5ed487d598a9a6d7aa162ca2c9f4a6b5761df094ffe4--interaction-c5b6e9c425dd18e95dc1b82de94e2283d665889da9da6792823eec9945ddc23e--83f93b1a044cb7a118be472e7f82933344c1ded32879443fe300a57e7f12d25f"></a>

#### `approved-claim-payout#review`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestAssessment` · `POST /coverages/{contractId}/assessments`
- **入口资格** 从 `approved-claim-payout#invoice` 提供的当前关系 `ev:request-assessment` 进入
- **场景前置** `approved-claim-payout#accepted` · `approved-claim-payout#estimate` · `approved-claim-payout#invoice`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `reconsideration` = `false`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-decision`
- **详情读取** `GET /assessments/{assessmentId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-05T10:00:00Z"` · `$["id"]` = `"approved-claim-payout-review"` · `$["reconsideration"]` = `false` · `$["started_at"]` = `"2026-09-04T10:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/reconsideration`

<a id="cap-write-route-request-74042a2d-123f-56fa-a-911ddf24d5a73228f5ac5ed487d598a9a6d7aa162ca2c9f4a6b5761df094ffe4--interaction-c5b6e9c425dd18e95dc1b82de94e2283d665889da9da6792823eec9945ddc23e--ac9669b3ff818225b64e4309010c58764f567500eb2857610749cb549368527f"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#review`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestAssessment` · `POST /coverages/{contractId}/assessments`
- **入口资格** 从 `approved-claim-payout#invoice` 提供的当前关系 `ev:request-assessment` 进入
- **场景前置** `approved-claim-payout#accepted` · `approved-claim-payout#estimate` · `approved-claim-payout#invoice`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **请求示例** `reconsideration` = `false`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-decision`
- **详情读取** `GET /assessments/{assessmentId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-05T10:00:00Z"` · `$["id"]` = `"approved-claim-payout-review"` · `$["reconsideration"]` = `false` · `$["started_at"]` = `"2026-09-04T10:00:00Z"`

<a id="cap-write-route-request-a8f31185-3db5-5f36-a-b96a779c4975db8a4f3421bcf7c51fd6cd62ce5e7ddec1d1215b2cc766d4c481"></a>

## [发起定损核验申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-a8f31185-3db5-5f36-a-b96a779c4975db8a4f3421bcf7c51fd6cd62ce5e7ddec1d1215b2cc766d4c481.json)

<a id="cap-write-route-request-a8f31185-3db5-5f36-a-b96a779c4975db8a4f3421bcf7c51fd6cd62ce5e7ddec1d1215b2cc766d4c481--interaction-2591020583b6913644c8fbf80fb420561fb645766412555f9209385231b16536"></a>

### 申请核验独立机构出具的定损单。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `rejected-and-reconsidered-claim#policy`
- **关联任务** [服务端](tasks.md#implementation-task-32e6bd88b48bea209b38e82348eec6e5528e8839b8241acc45c345a0e859a907) · [前端对接](tasks.md#implementation-task-3f8695dc3b22de2adbe9c8871c08f3e627c4439a950c616f799a8c20c88d742e) · [HTTP 验收](tasks.md#implementation-task-004bd0d82aba24ac2fd4ee4c688c80db76c910ca938c4be9e70d9526c2bdbb7e)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `a8f31185-3db5-5f36-af6c-9055f2ea8dac` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.id` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.started_at` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.expired_at`

<a id="cap-write-route-request-a8f31185-3db5-5f36-a-b96a779c4975db8a4f3421bcf7c51fd6cd62ce5e7ddec1d1215b2cc766d4c481--interaction-2591020583b6913644c8fbf80fb420561fb645766412555f9209385231b16536--021a89dce6090229976b6027a354491df70c52b0e9c49377bdaeb987af6b31c0"></a>

#### `rejected-and-reconsidered-claim#estimate-request`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestLossVerification` · `POST /coverages/{contractId}/loss-verification`
- **入口资格** 从 `rejected-and-reconsidered-claim#policy` 提供的当前关系 `ev:request-loss-verification` 进入
- **场景前置** `rejected-and-reconsidered-claim#policy`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loss-verification`
- **详情读取** `GET /loss-verification-requests/{lossVerificationRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-04T09:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-estimate-request"` · `$["started_at"]` = `"2026-09-03T09:00:00Z"`

<a id="cap-write-route-request-a8f31185-3db5-5f36-a-b96a779c4975db8a4f3421bcf7c51fd6cd62ce5e7ddec1d1215b2cc766d4c481--interaction-cf1a268b4d8e46694896359b53f25330823710d91916361e80494f29f053fe32"></a>

### 申请核验独立机构出具的定损单。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-32e6bd88b48bea209b38e82348eec6e5528e8839b8241acc45c345a0e859a907) · [前端对接](tasks.md#implementation-task-3f8695dc3b22de2adbe9c8871c08f3e627c4439a950c616f799a8c20c88d742e) · [HTTP 验收](tasks.md#implementation-task-004bd0d82aba24ac2fd4ee4c688c80db76c910ca938c4be9e70d9526c2bdbb7e)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `a8f31185-3db5-5f36-af6c-9055f2ea8dac` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.id` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.started_at` · `a8f31185-3db5-5f36-af6c-9055f2ea8dac.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-a8f31185-3db5-5f36-a-b96a779c4975db8a4f3421bcf7c51fd6cd62ce5e7ddec1d1215b2cc766d4c481--interaction-cf1a268b4d8e46694896359b53f25330823710d91916361e80494f29f053fe32--e567b6d78a6278b5a4e26e05484dc920e83c24c4f9de4d97338c95f4292d58a6"></a>

#### `approved-claim-payout#estimate-request`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestLossVerification` · `POST /coverages/{contractId}/loss-verification`
- **入口资格** 从 `approved-claim-payout#policy` 提供的当前关系 `ev:request-loss-verification` 进入
- **场景前置** `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loss-verification`
- **详情读取** `GET /loss-verification-requests/{lossVerificationRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-04T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-estimate-request"` · `$["started_at"]` = `"2026-09-03T09:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-a8f31185-3db5-5f36-a-b96a779c4975db8a4f3421bcf7c51fd6cd62ce5e7ddec1d1215b2cc766d4c481--interaction-cf1a268b4d8e46694896359b53f25330823710d91916361e80494f29f053fe32--e5680a3c7a39384a2d5af8ecc989d2c6cb4801019170ca07eb72052ec333a8ff"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#estimate-request`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestLossVerification` · `POST /coverages/{contractId}/loss-verification`
- **入口资格** 从 `approved-claim-payout#policy` 提供的当前关系 `ev:request-loss-verification` 进入
- **场景前置** `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loss-verification`
- **详情读取** `GET /loss-verification-requests/{lossVerificationRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-04T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-estimate-request"` · `$["started_at"]` = `"2026-09-03T09:00:00Z"`

<a id="cap-write-route-request-af1ad662-65e0-53c5-a-60344d9130c5c85d4ca2304ab0c9181aa85ca3314e95edd91218400b865d494b"></a>

## [发起事故报案登记申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-af1ad662-65e0-53c5-a-60344d9130c5c85d4ca2304ab0c9181aa85ca3314e95edd91218400b865d494b.json)

<a id="cap-write-route-request-af1ad662-65e0-53c5-a-60344d9130c5c85d4ca2304ab0c9181aa85ca3314e95edd91218400b865d494b--interaction-4c5adda417a608b7006d7687b7d43be19741c308acfce7831d7c967ff4fed624"></a>

### 申请人提交事故报案。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-c3d9c458105d1b0c0fb01c52dde71c53ab3512b0bddc904b920d8aad90ed7a28) · [前端对接](tasks.md#implementation-task-22e3b80fabb8d5b78ba3e900500af925c075c8151ed58d07b58bc3aa0014e6ef) · [HTTP 验收](tasks.md#implementation-task-e236d2b8b65a80b3e41c60048f887cf3cf79599db25a7d38a4d2d7ba7f72344b)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `af1ad662-65e0-53c5-a16e-9ca7c0dd328d` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.id` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.started_at` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-af1ad662-65e0-53c5-a-60344d9130c5c85d4ca2304ab0c9181aa85ca3314e95edd91218400b865d494b--interaction-4c5adda417a608b7006d7687b7d43be19741c308acfce7831d7c967ff4fed624--92356fe1224e917f706c49fbc9a6f3ad6112535103614f4e020aa414bc995d72"></a>

#### `approved-claim-payout#report-request`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestIncidentRegistration` · `POST /coverages/{contractId}/incident-registration`
- **入口资格** 从 `approved-claim-payout#policy` 提供的当前关系 `ev:request-incident-registration` 进入
- **场景前置** `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-incident-registration`
- **详情读取** `GET /incident-registration-requests/{incidentRegistrationRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-03T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-report-request"` · `$["started_at"]` = `"2026-09-02T09:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-af1ad662-65e0-53c5-a-60344d9130c5c85d4ca2304ab0c9181aa85ca3314e95edd91218400b865d494b--interaction-4c5adda417a608b7006d7687b7d43be19741c308acfce7831d7c967ff4fed624--77bed42a4c1384cbfe79f54077596a72fa3b9702ce6ed7ee28b2ba5441835269"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#report-request`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestIncidentRegistration` · `POST /coverages/{contractId}/incident-registration`
- **入口资格** 从 `approved-claim-payout#policy` 提供的当前关系 `ev:request-incident-registration` 进入
- **场景前置** `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-incident-registration`
- **详情读取** `GET /incident-registration-requests/{incidentRegistrationRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-03T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-report-request"` · `$["started_at"]` = `"2026-09-02T09:00:00Z"`

<a id="cap-write-route-request-af1ad662-65e0-53c5-a-60344d9130c5c85d4ca2304ab0c9181aa85ca3314e95edd91218400b865d494b--interaction-7ff635ec361906720f2030053664ba782f512367d8e9ada651039320a123d184"></a>

### 申请人提交事故报案。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `rejected-and-reconsidered-claim#policy`
- **关联任务** [服务端](tasks.md#implementation-task-c3d9c458105d1b0c0fb01c52dde71c53ab3512b0bddc904b920d8aad90ed7a28) · [前端对接](tasks.md#implementation-task-22e3b80fabb8d5b78ba3e900500af925c075c8151ed58d07b58bc3aa0014e6ef) · [HTTP 验收](tasks.md#implementation-task-e236d2b8b65a80b3e41c60048f887cf3cf79599db25a7d38a4d2d7ba7f72344b)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `af1ad662-65e0-53c5-a16e-9ca7c0dd328d` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.id` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.started_at` · `af1ad662-65e0-53c5-a16e-9ca7c0dd328d.expired_at`

<a id="cap-write-route-request-af1ad662-65e0-53c5-a-60344d9130c5c85d4ca2304ab0c9181aa85ca3314e95edd91218400b865d494b--interaction-7ff635ec361906720f2030053664ba782f512367d8e9ada651039320a123d184--e77414653d8e54f5ab5202a6fb6dcefbe9e8564086bb67f809bc606251c5d4ab"></a>

#### `rejected-and-reconsidered-claim#report-request`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestIncidentRegistration` · `POST /coverages/{contractId}/incident-registration`
- **入口资格** 从 `rejected-and-reconsidered-claim#policy` 提供的当前关系 `ev:request-incident-registration` 进入
- **场景前置** `rejected-and-reconsidered-claim#policy`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-incident-registration`
- **详情读取** `GET /incident-registration-requests/{incidentRegistrationRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-03T09:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-report-request"` · `$["started_at"]` = `"2026-09-02T09:00:00Z"`

<a id="cap-write-route-request-ba822cb8-72ff-517e-a-c4816d31582774b444a99b0ea61dd6df2fc09988b940010f658d2116d14a83e5"></a>

## [发起理赔打款申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-ba822cb8-72ff-517e-a-c4816d31582774b444a99b0ea61dd6df2fc09988b940010f658d2116d14a83e5.json)

<a id="cap-write-route-request-ba822cb8-72ff-517e-a-c4816d31582774b444a99b0ea61dd6df2fc09988b940010f658d2116d14a83e5--interaction-297bb457d319684e04719fb78ac91f4f1ac1b47bb27a872bb5b410522844d5ce"></a>

### 申请人凭批准决定申请打款。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `rejected-and-reconsidered-claim#accepted` · `rejected-and-reconsidered-claim#approved` · `rejected-and-reconsidered-claim#payout#discover`
- **关联任务** [服务端](tasks.md#implementation-task-a9f7b837722aff676e90f70755beadc0b619666f43eba029aaaa1fdd44b1c59f) · [前端对接](tasks.md#implementation-task-ed32edb79e3c24bc3a41c70a57d4e4490e2d4d05ada95295cb21a86d715422e2) · [HTTP 验收](tasks.md#implementation-task-0cc0b23c433e101611c71b7cb28d17ebf685ffcc03b4cff5b828e244f554e369)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `ba822cb8-72ff-517e-a56e-9ec23ca9ab52` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.id` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.started_at` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.expired_at`

<a id="cap-write-route-request-ba822cb8-72ff-517e-a-c4816d31582774b444a99b0ea61dd6df2fc09988b940010f658d2116d14a83e5--interaction-297bb457d319684e04719fb78ac91f4f1ac1b47bb27a872bb5b410522844d5ce--ab4f46ce3dfa3527ae83f5c072d3ee91cfb0d9820ad0f34fdde0f268c76a3c0f"></a>

#### `rejected-and-reconsidered-claim#payout`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestPayout` · `POST /coverages/{contractId}/payout`
- **入口资格** 从 `rejected-and-reconsidered-claim#payout#discover` 提供的当前关系 `ev:request-payout` 进入
- **场景前置** `rejected-and-reconsidered-claim#accepted` · `rejected-and-reconsidered-claim#approved` · `rejected-and-reconsidered-claim#payout#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-payout`
- **详情读取** `GET /payout-requests/{payoutRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.payout-in-window`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-07T09:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-payout"` · `$["started_at"]` = `"2026-09-06T09:00:00Z"`

<a id="cap-write-route-request-ba822cb8-72ff-517e-a-c4816d31582774b444a99b0ea61dd6df2fc09988b940010f658d2116d14a83e5--interaction-e70be9d1e11eb3a704a97d17ed79ca0fec9e4e47ef42ce7cc7cd33a1af7107f1"></a>

### 申请人凭批准决定申请打款。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#accepted` · `approved-claim-payout#approved` · `approved-claim-payout#payout#discover`
- **关联任务** [服务端](tasks.md#implementation-task-a9f7b837722aff676e90f70755beadc0b619666f43eba029aaaa1fdd44b1c59f) · [前端对接](tasks.md#implementation-task-ed32edb79e3c24bc3a41c70a57d4e4490e2d4d05ada95295cb21a86d715422e2) · [HTTP 验收](tasks.md#implementation-task-0cc0b23c433e101611c71b7cb28d17ebf685ffcc03b4cff5b828e244f554e369)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `ba822cb8-72ff-517e-a56e-9ec23ca9ab52` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.id` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.started_at` · `ba822cb8-72ff-517e-a56e-9ec23ca9ab52.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-ba822cb8-72ff-517e-a-c4816d31582774b444a99b0ea61dd6df2fc09988b940010f658d2116d14a83e5--interaction-e70be9d1e11eb3a704a97d17ed79ca0fec9e4e47ef42ce7cc7cd33a1af7107f1--bbfc4c101b1ee4fb77f070be6d1d3d259e77a6740de8144f584534688250ca5d"></a>

#### `approved-claim-payout#payout`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestPayout` · `POST /coverages/{contractId}/payout`
- **入口资格** 从 `approved-claim-payout#payout#discover` 提供的当前关系 `ev:request-payout` 进入
- **场景前置** `approved-claim-payout#accepted` · `approved-claim-payout#approved` · `approved-claim-payout#payout#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-payout`
- **详情读取** `GET /payout-requests/{payoutRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.payout-in-window`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-07T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-payout"` · `$["started_at"]` = `"2026-09-06T09:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-ba822cb8-72ff-517e-a-c4816d31582774b444a99b0ea61dd6df2fc09988b940010f658d2116d14a83e5--interaction-e70be9d1e11eb3a704a97d17ed79ca0fec9e4e47ef42ce7cc7cd33a1af7107f1--ea3fd22529a899c1dc555f7451d905411bb003655b1d4397aede7fb45b118587"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#payout`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestPayout` · `POST /coverages/{contractId}/payout`
- **入口资格** 从 `approved-claim-payout#payout#discover` 提供的当前关系 `ev:request-payout` 进入
- **场景前置** `approved-claim-payout#accepted` · `approved-claim-payout#approved` · `approved-claim-payout#payout#discover`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-payout`
- **详情读取** `GET /payout-requests/{payoutRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.payout-in-window`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-07T09:00:00Z"` · `$["id"]` = `"approved-claim-payout-payout"` · `$["started_at"]` = `"2026-09-06T09:00:00Z"`

<a id="cap-write-route-request-dc3625e2-fa8c-532d-a-e261e9411b3653bcb25cdfea7c04ca487816224ad49269477ffe34f36b5a103a"></a>

## [发起理赔申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-dc3625e2-fa8c-532d-a-e261e9411b3653bcb25cdfea7c04ca487816224ad49269477ffe34f36b5a103a.json)

<a id="cap-write-route-request-dc3625e2-fa8c-532d-a-e261e9411b3653bcb25cdfea7c04ca487816224ad49269477ffe34f36b5a103a--interaction-24ec400b21e29e9d7d7d2d0dcecc4eeb926f67f09db06a85713ee2a6d3eaf1d3"></a>

### 申请人为这次事故提交理赔申请。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `approved-claim-payout#report` · `approved-claim-payout#policy`
- **关联任务** [服务端](tasks.md#implementation-task-07fc7f7e7a838ad776bc089674315f24c7649741acf3ffc78d1a15c849332338) · [前端对接](tasks.md#implementation-task-4065b37d70cdf26fd3a55668972bea99321380215a4e62949096f6aa999a46d9) · [HTTP 验收](tasks.md#implementation-task-cc9ffdc6ee580a889d92b4369eb0064ab2b2d25f6c4fbee872f67588c101fb53)
- **输入责任** `accident_code` · `user` · `id` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.id` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.started_at` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.expired_at` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.accident_code`
- **失败与恢复** rule.report-matches-claim · 停止当前操作
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/accident_code` · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-dc3625e2-fa8c-532d-a-e261e9411b3653bcb25cdfea7c04ca487816224ad49269477ffe34f36b5a103a--interaction-24ec400b21e29e9d7d7d2d0dcecc4eeb926f67f09db06a85713ee2a6d3eaf1d3--0c832740e58e40ab63a449f24008654ffe81ae5428fe4031b0d6566d808816f5"></a>

#### `approved-claim-payout#claim`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestClaim` · `POST /coverages/{contractId}/claim`
- **入口资格** 从 `approved-claim-payout#policy` 提供的当前关系 `ev:request-claim` 进入
- **场景前置** `approved-claim-payout#report` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `accident_code` = `"incident-001"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-claim-intake`
- **详情读取** `GET /claims/{claimId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["accident_code"]` = `"incident-001"` · `$["expired_at"]` = `"2026-09-03T11:00:00Z"` · `$["id"]` = `"approved-claim-payout-claim"` · `$["started_at"]` = `"2026-09-02T11:00:00Z"`
- **拒绝条件** `HTTP 409` `guard.rejected` · `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/accident_code` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-dc3625e2-fa8c-532d-a-e261e9411b3653bcb25cdfea7c04ca487816224ad49269477ffe34f36b5a103a--interaction-24ec400b21e29e9d7d7d2d0dcecc4eeb926f67f09db06a85713ee2a6d3eaf1d3--c37aeed7babf0891c139adc1dd030971b61bfabffb00aa414abcbfbe8f5f9d1d"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#claim`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestClaim` · `POST /coverages/{contractId}/claim`
- **入口资格** 从 `approved-claim-payout#policy` 提供的当前关系 `ev:request-claim` 进入
- **场景前置** `approved-claim-payout#report` · `approved-claim-payout#policy`
- **资源绑定** `contractId` 来自 `approved-claim-payout_capture_1_0`
- **请求示例** `accident_code` = `"incident-001"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-claim-intake`
- **详情读取** `GET /claims/{claimId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["accident_code"]` = `"incident-001"` · `$["expired_at"]` = `"2026-09-03T11:00:00Z"` · `$["id"]` = `"approved-claim-payout-claim"` · `$["started_at"]` = `"2026-09-02T11:00:00Z"`

<a id="cap-write-route-request-dc3625e2-fa8c-532d-a-e261e9411b3653bcb25cdfea7c04ca487816224ad49269477ffe34f36b5a103a--interaction-5d24e728d046603146ac127a7d81b252c76d9f4ff57f12fb75b09bb5338240a0"></a>

### 申请人为这次事故提交理赔申请。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **业务前置** `rejected-and-reconsidered-claim#report` · `rejected-and-reconsidered-claim#policy`
- **关联任务** [服务端](tasks.md#implementation-task-07fc7f7e7a838ad776bc089674315f24c7649741acf3ffc78d1a15c849332338) · [前端对接](tasks.md#implementation-task-4065b37d70cdf26fd3a55668972bea99321380215a4e62949096f6aa999a46d9) · [HTTP 验收](tasks.md#implementation-task-cc9ffdc6ee580a889d92b4369eb0064ab2b2d25f6c4fbee872f67588c101fb53)
- **输入责任** `accident_code` · `user` · `id` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.id` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.started_at` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.expired_at` · `dc3625e2-fa8c-532d-aaa6-2210fe2ec88d.accident_code`

<a id="cap-write-route-request-dc3625e2-fa8c-532d-a-e261e9411b3653bcb25cdfea7c04ca487816224ad49269477ffe34f36b5a103a--interaction-5d24e728d046603146ac127a7d81b252c76d9f4ff57f12fb75b09bb5338240a0--f0b5a31d5f457eef2615ba97da7b2d31b5f1c1838eced5013df135f9e90644e6"></a>

#### `rejected-and-reconsidered-claim#claim`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `requestRequestClaim` · `POST /coverages/{contractId}/claim`
- **入口资格** 从 `rejected-and-reconsidered-claim#policy` 提供的当前关系 `ev:request-claim` 进入
- **场景前置** `rejected-and-reconsidered-claim#report` · `rejected-and-reconsidered-claim#policy`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **请求示例** `accident_code` = `"incident-002"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-claim-intake`
- **详情读取** `GET /claims/{claimId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["accident_code"]` = `"incident-002"` · `$["expired_at"]` = `"2026-09-03T11:00:00Z"` · `$["id"]` = `"rejected-and-reconsidered-claim-claim"` · `$["started_at"]` = `"2026-09-02T11:00:00Z"`

<a id="cap-write-sign-19c6f0d5-8e68-57e7-a2ea-b9cfb-d611b7d8859439b71ce3d8a4787a8324cdd63acb89328c2b7cf9c81b600e96e2"></a>

## [签署单次事故财产保单，双方权责自此成立](slices/cap-write-sign-19c6f0d5-8e68-57e7-a2ea-b9cfb-d611b7d8859439b71ce3d8a4787a8324cdd63acb89328c2b7cf9c81b600e96e2.json)

<a id="cap-write-sign-19c6f0d5-8e68-57e7-a2ea-b9cfb-d611b7d8859439b71ce3d8a4787a8324cdd63acb89328c2b7cf9c81b600e96e2--interaction-7977daccd235f345dc2b4e64c505ef29d3eb8ace7b9c387f9ed4ecc299328bfd"></a>

### 签发财产保险单：免赔 500 元，赔付比例 80%，单次赔付封顶 5000 元。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **关联任务** [服务端](tasks.md#implementation-task-ad7e700a41868195577aaac209cb1a257003eadd4726e9b30052811eab3d61d3) · [前端对接](tasks.md#implementation-task-ce8df07394b6ce666f91c571c5126bccdca367f019c916402703bbd2f771bced) · [HTTP 验收](tasks.md#implementation-task-6d341bf57092515081498f3169df668d662d7c2fe4e864ea554d66d4e3228d8a)
- **输入责任** `product` · `user` · `id` · 必填
- **输入责任** `deductible_minor` · `user` · `int` · 必填
- **输入责任** `limit_minor` · `user` · `int` · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **输入责任** `coverage_percent` · `service` · `int` · 禁填 · service-value
- **成功结果** `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.id` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.signed_at` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.product` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.deductible_minor` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.limit_minor` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.coverage_percent`

<a id="cap-write-sign-19c6f0d5-8e68-57e7-a2ea-b9cfb-d611b7d8859439b71ce3d8a4787a8324cdd63acb89328c2b7cf9c81b600e96e2--interaction-7977daccd235f345dc2b4e64c505ef29d3eb8ace7b9c387f9ed4ecc299328bfd--748771e22250cf0b14d0a8f858294430b49bbdf1b8364017cfa1f6fc921cfd25"></a>

#### `rejected-and-reconsidered-claim#policy`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `signContractCoverage` · `POST /coverages`
- **请求示例** `deductible_minor` = `50000` · `limit_minor` = `500000` · `product` = `"property-standard"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:child-assessments` · `ev:request-assessment` · `ev:request-claim` · `ev:request-incident-registration` · `ev:request-loss-verification`
- **响应中不可用的关系** `ev:request-invoice-verification` · `ev:request-payout`
- **详情读取** `GET /coverages/{contractId}`
- **可读取的响应事实** `$["coverage_percent"]` = `80` · `$["deductible_minor"]` = `50000` · `$["id"]` = `"rejected-and-reconsidered-claim-policy"` · `$["limit_minor"]` = `500000` · `$["product"]` = `"property-standard"` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"`

<a id="cap-write-sign-19c6f0d5-8e68-57e7-a2ea-b9cfb-d611b7d8859439b71ce3d8a4787a8324cdd63acb89328c2b7cf9c81b600e96e2--interaction-e3c077803a09ea5e0711264113dae79448a164d92bf89ea5100dadc8c6aa6e01"></a>

### 签发财产保险单：免赔 500 元，赔付比例 80%，单次赔付封顶 5000 元。

- **角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **关联任务** [服务端](tasks.md#implementation-task-ad7e700a41868195577aaac209cb1a257003eadd4726e9b30052811eab3d61d3) · [前端对接](tasks.md#implementation-task-ce8df07394b6ce666f91c571c5126bccdca367f019c916402703bbd2f771bced) · [HTTP 验收](tasks.md#implementation-task-6d341bf57092515081498f3169df668d662d7c2fe4e864ea554d66d4e3228d8a)
- **输入责任** `product` · `user` · `id` · 必填
- **输入责任** `deductible_minor` · `user` · `int` · 必填
- **输入责任** `limit_minor` · `user` · `int` · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **输入责任** `coverage_percent` · `service` · `int` · 禁填 · service-value
- **成功结果** `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.id` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.signed_at` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.product` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.deductible_minor` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.limit_minor` · `19c6f0d5-8e68-57e7-a2ea-b9cfb26e3c0d.coverage_percent`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** capability.error · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/deductible_minor` · 停止当前操作

<a id="cap-write-sign-19c6f0d5-8e68-57e7-a2ea-b9cfb-d611b7d8859439b71ce3d8a4787a8324cdd63acb89328c2b7cf9c81b600e96e2--interaction-e3c077803a09ea5e0711264113dae79448a164d92bf89ea5100dadc8c6aa6e01--f5de1a0e97e1aa002da075e02ab98bcd9ac4e282f9f34567bb31f7954763ee54"></a>

#### `approved-claim-payout#policy`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `signContractCoverage` · `POST /coverages`
- **请求示例** `deductible_minor` = `50000` · `limit_minor` = `500000` · `product` = `"property-standard"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:child-assessments` · `ev:request-assessment` · `ev:request-claim` · `ev:request-incident-registration` · `ev:request-loss-verification`
- **响应中不可用的关系** `ev:request-invoice-verification` · `ev:request-payout`
- **详情读取** `GET /coverages/{contractId}`
- **可读取的响应事实** `$["coverage_percent"]` = `80` · `$["deductible_minor"]` = `50000` · `$["id"]` = `"approved-claim-payout-policy"` · `$["limit_minor"]` = `500000` · `$["product"]` = `"property-standard"` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 409` `capability.rejected` · `HTTP 422` `input.forbiddenField` `/signed_at` · `HTTP 422` `input.invalid` `/deductible_minor`

<a id="cap-write-sign-19c6f0d5-8e68-57e7-a2ea-b9cfb-d611b7d8859439b71ce3d8a4787a8324cdd63acb89328c2b7cf9c81b600e96e2--interaction-e3c077803a09ea5e0711264113dae79448a164d92bf89ea5100dadc8c6aa6e01--11c5a56cdbd1edd9231040cece7934272e4732e9d38818e03dd3eb139ffe4407"></a>

#### `read.context-coverage-ee32a4f41f9f` / `approved-claim-payout#policy`

- **执行角色** `71601a4b-caad-51f5-adf5-8a307f178c27`
- **入口操作** `signContractCoverage` · `POST /coverages`
- **请求示例** `deductible_minor` = `50000` · `limit_minor` = `500000` · `product` = `"property-standard"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:child-assessments` · `ev:request-assessment` · `ev:request-claim` · `ev:request-incident-registration` · `ev:request-loss-verification`
- **响应中不可用的关系** `ev:request-invoice-verification` · `ev:request-payout`
- **详情读取** `GET /coverages/{contractId}`
- **可读取的响应事实** `$["coverage_percent"]` = `80` · `$["deductible_minor"]` = `50000` · `$["id"]` = `"approved-claim-payout-policy"` · `$["limit_minor"]` = `500000` · `$["product"]` = `"property-standard"` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"`

## 计划缺口

- Service discovery has no separate domain implementation.
