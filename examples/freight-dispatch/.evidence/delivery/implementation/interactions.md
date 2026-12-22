# 业务调用说明

[研发任务](tasks.md) · [实现计划](plan.json) · [HTTP 验收计划](../../acceptance/evidence-acceptance.json)

<a id="cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1"></a>

## [货源询价单列表](slices/cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1.json)

<a id="cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1--interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957"></a>

### 货源询价单列表

- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [服务端](tasks.md#implementation-task-9eccc5983b3cb4f9644e744d049a2fce00d230890d687b52a1cc0b25b9ecbf28) · [前端对接](tasks.md#implementation-task-23d2e0d9a2ef8531b57dcc807292436c78b1d55d237d5f07deb4ba0611ae128e) · [HTTP 验收](tasks.md#implementation-task-375b9fc495e9bccae379337547543d831f37c734af4871e71883df836dc304a7)
- **成功结果** `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination`

<a id="cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1--interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957--843a21727a61b600842605c88ee7d7b78b08b78666dc56950d59bdbd669312b4"></a>

#### `read.context-freight-matching-0fab5e287552#get-1`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `listRfpLoadOffer` · `GET /load-offers`
- **场景前置** `waybill-fulfillment-freight-matching#post-load`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1--interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627"></a>

### 货源询价单列表

- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [服务端](tasks.md#implementation-task-9eccc5983b3cb4f9644e744d049a2fce00d230890d687b52a1cc0b25b9ecbf28) · [前端对接](tasks.md#implementation-task-23d2e0d9a2ef8531b57dcc807292436c78b1d55d237d5f07deb4ba0611ae128e) · [HTTP 验收](tasks.md#implementation-task-375b9fc495e9bccae379337547543d831f37c734af4871e71883df836dc304a7)
- **成功结果** `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination`

<a id="cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1--interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627--82fdbcaf769c65f3375d5db342c9c0dd6a8ebab5d8930dba70a394671eab747d"></a>

#### `read.context-freight-matching-0fab5e287552#get-2`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `listRfpLoadOffer` · `GET /load-offers`
- **场景前置** `waybill-fulfillment-freight-matching#post-load`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109"></a>

## [运费结算单列表](slices/cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109.json)

<a id="cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109--interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c"></a>

### 运费结算单列表

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **关联任务** [服务端](tasks.md#implementation-task-71f8a1d187b39cc9b49ca3d50963480c956c3f9b4f9e9266e7c00e8405717ad7) · [前端对接](tasks.md#implementation-task-798a21cf6b77c99c6904182d3139291916ef67cdc896860b412ecaa6f10adf0e) · [HTTP 验收](tasks.md#implementation-task-57796237ab5fc504863e3e6eff3e2be36dec0ceba45a9819588cdd26874216ef)
- **成功结果** `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor`

<a id="cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109--interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c--9fa169979f028ab64f698726ad4ab8a6fa56ae472b450f7d2c286d312884c9fa"></a>

#### `read.context-freight-settlement-31cda1d92021#get-2`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `listContractFreightSettlement` · `GET /freight-settlements`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109--interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770"></a>

### 运费结算单列表

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **关联任务** [服务端](tasks.md#implementation-task-71f8a1d187b39cc9b49ca3d50963480c956c3f9b4f9e9266e7c00e8405717ad7) · [前端对接](tasks.md#implementation-task-798a21cf6b77c99c6904182d3139291916ef67cdc896860b412ecaa6f10adf0e) · [HTTP 验收](tasks.md#implementation-task-57796237ab5fc504863e3e6eff3e2be36dec0ceba45a9819588cdd26874216ef)
- **成功结果** `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor`

<a id="cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109--interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770--22098138f1c899937e2465dc9cd4e1cb2bb45f2dfe76e04754f42f6a48a24e40"></a>

#### `read.context-freight-settlement-31cda1d92021#get-1`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `listContractFreightSettlement` · `GET /freight-settlements`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f"></a>

## [读取资源详情](slices/cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f.json)

<a id="cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f--interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#unload`
- **关联任务** [服务端](tasks.md#implementation-task-3acf7533aa7211c48d8a085d9a2f49079ee78647314a050d045a1f1f17304de4) · [前端对接](tasks.md#implementation-task-2087fdbcdf5761b1a904c9b3063a06d597d0a61ca988be30fcebf061e28d7da7) · [HTTP 验收](tasks.md#implementation-task-4accf8f4fdbebd3091e3ea148c2adfe429d1a754fd35fca4954877982240ffed)
- **成功结果** `00b1db17-3200-570d-b681-29c7953cbfb9` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at`

<a id="cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f--interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f--eed2d3c496242cca928da99cdca39a81c55f777c6c52eedb65460c08d3256b54"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-34`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readRequestUnloading` · `GET /unloading-requests/{unloadingRequestId}`
- **场景前置** `waybill-fulfillment#unload`
- **资源绑定** `unloadingRequestId` 来自 `late-waybill-fulfillment_capture_14_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`

<a id="cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f--interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#unload`
- **关联任务** [服务端](tasks.md#implementation-task-3acf7533aa7211c48d8a085d9a2f49079ee78647314a050d045a1f1f17304de4) · [前端对接](tasks.md#implementation-task-2087fdbcdf5761b1a904c9b3063a06d597d0a61ca988be30fcebf061e28d7da7) · [HTTP 验收](tasks.md#implementation-task-4accf8f4fdbebd3091e3ea148c2adfe429d1a754fd35fca4954877982240ffed)
- **成功结果** `00b1db17-3200-570d-b681-29c7953cbfb9` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at`

<a id="cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f--interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66--db710a7a5c435c5edad22aed131d5ed68ad2660b2894e5f02be1b2c742c0dd48"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-33`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readRequestUnloading` · `GET /unloading-requests/{unloadingRequestId}`
- **场景前置** `waybill-fulfillment#unload`
- **资源绑定** `unloadingRequestId` 来自 `late-waybill-fulfillment_capture_14_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`

<a id="cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33"></a>

## [读取资源详情](slices/cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33.json)

<a id="cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33--interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005"></a>

### 读取资源详情

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#bill`
- **关联任务** [服务端](tasks.md#implementation-task-4ebfc9fa5a4863c0c5b5e8562876d3db77c8f202dcfba1925419567d3b7b7f0e) · [前端对接](tasks.md#implementation-task-d416f0f6b2aca415a14e3c89e53ae02e6c4b5e4c2a53fd07572f3c5885289893) · [HTTP 验收](tasks.md#implementation-task-e8bca4e8f393fd3a8ec905aac56b11986aa2e3cc3ff04d07745e6fddac53c306)
- **成功结果** `107e3743-f9cc-5238-808b-121c32be78f7` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at`

<a id="cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33--interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005--6a8b416ce32904bf020ee7c7ab037dcf73af19551ab7b0e7a90841cd9d83a608"></a>

#### `read.context-freight-settlement-31cda1d92021#get-17`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `readRequestFreightPayment` · `GET /freight-payment-requests/{freightPaymentRequestId}`
- **场景前置** `late-settlement#bill`
- **资源绑定** `freightPaymentRequestId` 来自 `journey-late-delivery-settlement_capture_22_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33--interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84"></a>

### 读取资源详情

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#bill`
- **关联任务** [服务端](tasks.md#implementation-task-4ebfc9fa5a4863c0c5b5e8562876d3db77c8f202dcfba1925419567d3b7b7f0e) · [前端对接](tasks.md#implementation-task-d416f0f6b2aca415a14e3c89e53ae02e6c4b5e4c2a53fd07572f3c5885289893) · [HTTP 验收](tasks.md#implementation-task-e8bca4e8f393fd3a8ec905aac56b11986aa2e3cc3ff04d07745e6fddac53c306)
- **成功结果** `107e3743-f9cc-5238-808b-121c32be78f7` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at`

<a id="cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33--interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84--382169ceb76d69a7e4d18db55b1e02caf9ad221482f5513ab0d12a80f01d53a4"></a>

#### `read.context-freight-settlement-31cda1d92021#get-18`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `readRequestFreightPayment` · `GET /freight-payment-requests/{freightPaymentRequestId}`
- **场景前置** `late-settlement#bill`
- **资源绑定** `freightPaymentRequestId` 来自 `journey-late-delivery-settlement_capture_22_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a"></a>

## [读取资源详情](slices/cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a.json)

<a id="cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a--interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a"></a>

### 读取资源详情

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#invoice`
- **关联任务** [服务端](tasks.md#implementation-task-88c3267fcb5be7e1d9e4e3a4a5340ba276985ed6c82e0d0f28cc740208aa86be) · [前端对接](tasks.md#implementation-task-562f47647bef8182ea4c4e057bd55b58d6b946c1e9692efd77d4e65a26ad5737) · [HTTP 验收](tasks.md#implementation-task-0a37c9d61099b3ca3d8192481e09761a9b1b16119626d5732723f6d3fd443d62)
- **成功结果** `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at`

<a id="cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a--interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a--6127f55bb9ec7adeedbd74e5c44249fc98d06f2c0c3fddd36a9a2541d247b653"></a>

#### `read.context-freight-settlement-31cda1d92021#get-20`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `readRequestInvoice` · `GET /invoice-requests/{invoiceRequestId}`
- **场景前置** `late-settlement#invoice`
- **资源绑定** `invoiceRequestId` 来自 `journey-late-delivery-settlement_capture_25_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a--interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3"></a>

### 读取资源详情

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#invoice`
- **关联任务** [服务端](tasks.md#implementation-task-88c3267fcb5be7e1d9e4e3a4a5340ba276985ed6c82e0d0f28cc740208aa86be) · [前端对接](tasks.md#implementation-task-562f47647bef8182ea4c4e057bd55b58d6b946c1e9692efd77d4e65a26ad5737) · [HTTP 验收](tasks.md#implementation-task-0a37c9d61099b3ca3d8192481e09761a9b1b16119626d5732723f6d3fd443d62)
- **成功结果** `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at`

<a id="cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a--interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3--1f221dea7b1e99793ab0d5a71fb5b9a48e6c4f418811e771abc0e572e043b9c0"></a>

#### `read.context-freight-settlement-31cda1d92021#get-19`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `readRequestInvoice` · `GET /invoice-requests/{invoiceRequestId}`
- **场景前置** `late-settlement#invoice`
- **资源绑定** `invoiceRequestId` 来自 `journey-late-delivery-settlement_capture_25_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618"></a>

## [读取资源详情](slices/cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618.json)

<a id="cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618--interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#arrived`
- **关联任务** [服务端](tasks.md#implementation-task-de8b5a91c8eb710c43d0db1c531bb55519ac7249abbca06964992dd437bd5b01) · [前端对接](tasks.md#implementation-task-e8ea13477c0cb7a18cf88894f07e7f5097d4b2cce1c717cdc32975dd2658b1d6) · [HTTP 验收](tasks.md#implementation-task-5122b2f03522618d1918bc5ca14947c43752afce8625661687a32b2e633ba948)
- **成功结果** `3197146f-effb-5209-9879-6e8e738f3236` · `3197146f-effb-5209-9879-6e8e738f3236.id` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · `3197146f-effb-5209-9879-6e8e738f3236.late_days`

<a id="cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618--interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc--cfdbfbed15597b478558ac8c157b7b55a17e6b3d1b9a18dab519cef7f9bbfa2f"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-24`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readConfirmationUnloading` · `GET /unloading-confirmations/{unloadingConfirmationId}`
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `unloadingConfirmationId` 来自 `read_15_unloadingConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618--interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#arrived`
- **关联任务** [服务端](tasks.md#implementation-task-de8b5a91c8eb710c43d0db1c531bb55519ac7249abbca06964992dd437bd5b01) · [前端对接](tasks.md#implementation-task-e8ea13477c0cb7a18cf88894f07e7f5097d4b2cce1c717cdc32975dd2658b1d6) · [HTTP 验收](tasks.md#implementation-task-5122b2f03522618d1918bc5ca14947c43752afce8625661687a32b2e633ba948)
- **成功结果** `3197146f-effb-5209-9879-6e8e738f3236` · `3197146f-effb-5209-9879-6e8e738f3236.id` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · `3197146f-effb-5209-9879-6e8e738f3236.late_days`

<a id="cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618--interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075--6f4deca1fdae35f010be1c670c3e19eded5a85ba3a4c655af253640900bdd538"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-23`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readConfirmationUnloading` · `GET /unloading-confirmations/{unloadingConfirmationId}`
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `unloadingConfirmationId` 来自 `read_15_unloadingConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b"></a>

## [读取资源详情](slices/cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b.json)

<a id="cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b--interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-f9a4d0c45c66784f2db64e8eeb13d15a9231008a34ac569031faf4f6dbc42e0a) · [前端对接](tasks.md#implementation-task-120dbe1a55a78f4bf32caeab473527967dbdb3d004f4252af0637977078a45e9) · [HTTP 验收](tasks.md#implementation-task-4ae355ba6a66ed54037befe2fc394d069eed7312cc0da928ae94a69505926da0)
- **成功结果** `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor`

<a id="cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b--interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4--b77bbbb706fddca54c7f8970a578fb75c72dacb52fb011c8221b5c1c1d613c8f"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-25`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readContractWaybill` · `GET /waybills/{contractId}`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b--interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-f9a4d0c45c66784f2db64e8eeb13d15a9231008a34ac569031faf4f6dbc42e0a) · [前端对接](tasks.md#implementation-task-120dbe1a55a78f4bf32caeab473527967dbdb3d004f4252af0637977078a45e9) · [HTTP 验收](tasks.md#implementation-task-4ae355ba6a66ed54037befe2fc394d069eed7312cc0da928ae94a69505926da0)
- **成功结果** `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor`

<a id="cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b--interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9--52b9b5bf7698916085f55d457e0e19e8debb2d3cfc907fc80c84d32785ac8627"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-26`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readContractWaybill` · `GET /waybills/{contractId}`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947"></a>

## [读取资源详情](slices/cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947.json)

<a id="cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947--interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#loaded`
- **关联任务** [服务端](tasks.md#implementation-task-c084036d7b61593a5b164169c10e07fd59d7f858a2bb701fae43ea5b9554e13f) · [前端对接](tasks.md#implementation-task-bed60a722eca37fd915fa482e04fb7468ae8caca373a022acab5d909d9074025) · [HTTP 验收](tasks.md#implementation-task-bf874b3eaf6c23a231887aed40f94773f9f2014350e205aed76530c3a0c606a0)
- **成功结果** `95cd5e52-866e-57cf-8a99-44af5f80a176` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id`

<a id="cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947--interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918--32079de86e4308e019d9fe98ac0bd364407871711be3d243df9c8a9307fb92de"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-21`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readConfirmationLoading` · `GET /loading-confirmations/{loadingConfirmationId}`
- **场景前置** `waybill-fulfillment#loaded`
- **资源绑定** `loadingConfirmationId` 来自 `late-waybill-fulfillment_capture_12_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947--interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#loaded`
- **关联任务** [服务端](tasks.md#implementation-task-c084036d7b61593a5b164169c10e07fd59d7f858a2bb701fae43ea5b9554e13f) · [前端对接](tasks.md#implementation-task-bed60a722eca37fd915fa482e04fb7468ae8caca373a022acab5d909d9074025) · [HTTP 验收](tasks.md#implementation-task-bf874b3eaf6c23a231887aed40f94773f9f2014350e205aed76530c3a0c606a0)
- **成功结果** `95cd5e52-866e-57cf-8a99-44af5f80a176` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id`

<a id="cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947--interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862--7ff99d275f85c7fcb9cdac4c2c87d1a5117d9184a883ef083ebd80afb1b1df6b"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-22`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readConfirmationLoading` · `GET /loading-confirmations/{loadingConfirmationId}`
- **场景前置** `waybill-fulfillment#loaded`
- **资源绑定** `loadingConfirmationId` 来自 `late-waybill-fulfillment_capture_12_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e"></a>

## [读取资源详情](slices/cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e.json)

<a id="cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e--interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#signed`
- **关联任务** [服务端](tasks.md#implementation-task-82c3b192c61d644688d5c1195fe6952eb562e996ae1366939cade129596784aa) · [前端对接](tasks.md#implementation-task-b393ed9532b8509caa1fe4b26d9e4cd2316acf69e198239484bfff4a45aeb0f0) · [HTTP 验收](tasks.md#implementation-task-99bf9ca5a6d377889a80feedc7269a0019752078e86f450148168d456574cfab)
- **成功结果** `9e93b844-2d83-5013-92ab-08d5b1963d1b` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id`

<a id="cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e--interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744--e8c06985240dfb330010c8e5f2bfc15cd0e79899570033a834c7703eebb3c627"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-17`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readConfirmationCargoSignoff` · `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}`
- **场景前置** `late-waybill-fulfillment#signed`
- **资源绑定** `cargoSignoffConfirmationId` 来自 `read_18_cargoSignoffConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e--interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#signed`
- **关联任务** [服务端](tasks.md#implementation-task-82c3b192c61d644688d5c1195fe6952eb562e996ae1366939cade129596784aa) · [前端对接](tasks.md#implementation-task-b393ed9532b8509caa1fe4b26d9e4cd2316acf69e198239484bfff4a45aeb0f0) · [HTTP 验收](tasks.md#implementation-task-99bf9ca5a6d377889a80feedc7269a0019752078e86f450148168d456574cfab)
- **成功结果** `9e93b844-2d83-5013-92ab-08d5b1963d1b` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id`

<a id="cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e--interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4--a92893215b0578aecb690e9d92f79239f674a20f745fac76397220b35a135634"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-18`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readConfirmationCargoSignoff` · `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}`
- **场景前置** `late-waybill-fulfillment#signed`
- **资源绑定** `cargoSignoffConfirmationId` 来自 `read_18_cargoSignoffConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186"></a>

## [读取资源详情](slices/cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186.json)

<a id="cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186--interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b"></a>

### 读取资源详情

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#issued`
- **关联任务** [服务端](tasks.md#implementation-task-a5e175b9fa69247782feb92a7d2cc65a186f9ba9162b003997addd7536d69843) · [前端对接](tasks.md#implementation-task-6b4fc82ec433e9f147ee24310a11525ef44198d6fa29369a2e341591d71ebbf1) · [HTTP 验收](tasks.md#implementation-task-4d33b0ee1d0bded2f696309ad585d17379e87a1a9756eeea097f9f4cf63917a8)
- **成功结果** `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor`

<a id="cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186--interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b--fbd6a1a36fe976f6b121586ea8b0d257a3618d6c958a3741cb08994a78203ba5"></a>

#### `read.context-freight-settlement-31cda1d92021#get-14`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `readConfirmationInvoice` · `GET /invoice-confirmations/{invoiceConfirmationId}`
- **场景前置** `late-settlement#issued`
- **资源绑定** `invoiceConfirmationId` 来自 `read_26_invoiceConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186--interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f"></a>

### 读取资源详情

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#issued`
- **关联任务** [服务端](tasks.md#implementation-task-a5e175b9fa69247782feb92a7d2cc65a186f9ba9162b003997addd7536d69843) · [前端对接](tasks.md#implementation-task-6b4fc82ec433e9f147ee24310a11525ef44198d6fa29369a2e341591d71ebbf1) · [HTTP 验收](tasks.md#implementation-task-4d33b0ee1d0bded2f696309ad585d17379e87a1a9756eeea097f9f4cf63917a8)
- **成功结果** `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor`

<a id="cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186--interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f--6bfa43532fc93d6dd65fc8c15ef63169a920beb6ca00f55fb03d7ab4e50bbc91"></a>

#### `read.context-freight-settlement-31cda1d92021#get-13`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `readConfirmationInvoice` · `GET /invoice-confirmations/{invoiceConfirmationId}`
- **场景前置** `late-settlement#issued`
- **资源绑定** `invoiceConfirmationId` 来自 `read_26_invoiceConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f"></a>

## [读取资源详情](slices/cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f.json)

<a id="cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f--interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#matched`
- **关联任务** [服务端](tasks.md#implementation-task-29de2dadb8ab0534fc90a0497ef8934bebfc9de76c04bea7676f157a71abd78c) · [前端对接](tasks.md#implementation-task-4825eb21b5b862c5988d361b9d943cf351ac4b44b0bc46fa744666ab828fba60) · [HTTP 验收](tasks.md#implementation-task-1ec45b9f62465b1a270a9a43f7e039241de21ed44cd4ad025d9e474ae6d9b699)
- **成功结果** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id`

<a id="cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f--interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d--9652b86917ea30998fc909926f68df2b413b3fa73c74a56184300c185042cb2c"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-20`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readConfirmationDispatch` · `GET /dispatch-confirmations/{dispatchConfirmationId}`
- **场景前置** `waybill-fulfillment#matched`
- **资源绑定** `dispatchConfirmationId` 来自 `late-waybill-fulfillment_capture_8_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f--interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#matched`
- **关联任务** [服务端](tasks.md#implementation-task-29de2dadb8ab0534fc90a0497ef8934bebfc9de76c04bea7676f157a71abd78c) · [前端对接](tasks.md#implementation-task-4825eb21b5b862c5988d361b9d943cf351ac4b44b0bc46fa744666ab828fba60) · [HTTP 验收](tasks.md#implementation-task-1ec45b9f62465b1a270a9a43f7e039241de21ed44cd4ad025d9e474ae6d9b699)
- **成功结果** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id`

<a id="cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f--interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d--85d31f7030886007e31fc16db28cc1b89e3ee8f130cd27a93e2567c29a31df91"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-19`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readConfirmationDispatch` · `GET /dispatch-confirmations/{dispatchConfirmationId}`
- **场景前置** `waybill-fulfillment#matched`
- **资源绑定** `dispatchConfirmationId` 来自 `late-waybill-fulfillment_capture_8_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7"></a>

## [读取资源详情](slices/cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7.json)

<a id="cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7--interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#dispatch`
- **关联任务** [服务端](tasks.md#implementation-task-f4f6a993c83a4354b101837a0190408882e0fbd5f09794ed3c456da7f6278934) · [前端对接](tasks.md#implementation-task-8e5a2372fe63514f7e5a0889f9231710c9054f177f101099915da4c96ead2a9e) · [HTTP 验收](tasks.md#implementation-task-63b3d90352db9221d335e3ce90aea7469e900c7d29b7c732f7b1a9a4acc077eb)
- **成功结果** `b825defb-c148-50ee-b88f-1ecc27c0f465` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at`

<a id="cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7--interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9--b80142d1b083253d9e596e82c0f831b0a8d3247122d85d79de46d2e2edcdb1b2"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-29`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readRequestDispatch` · `GET /dispatch-requests/{dispatchRequestId}`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `dispatchRequestId` 来自 `read_6_dispatchRequestId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7--interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#dispatch`
- **关联任务** [服务端](tasks.md#implementation-task-f4f6a993c83a4354b101837a0190408882e0fbd5f09794ed3c456da7f6278934) · [前端对接](tasks.md#implementation-task-8e5a2372fe63514f7e5a0889f9231710c9054f177f101099915da4c96ead2a9e) · [HTTP 验收](tasks.md#implementation-task-63b3d90352db9221d335e3ce90aea7469e900c7d29b7c732f7b1a9a4acc077eb)
- **成功结果** `b825defb-c148-50ee-b88f-1ecc27c0f465` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at`

<a id="cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7--interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07--794660e5964aec485446374aed2d572c5b38fe5ec8ef48074add0de6e426569e"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-30`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readRequestDispatch` · `GET /dispatch-requests/{dispatchRequestId}`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `dispatchRequestId` 来自 `read_6_dispatchRequestId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365"></a>

## [读取资源详情](slices/cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365.json)

<a id="cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365--interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef"></a>

### 读取资源详情

- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [服务端](tasks.md#implementation-task-ab0782cc1cc04819493f361658aa0f651ddfc56e5a29b494a49cf246dde8ed7b) · [前端对接](tasks.md#implementation-task-ae879dbdccaa43719b945ba29de253a855c7ea8fda4cb96d451a59fedcf864e5) · [HTTP 验收](tasks.md#implementation-task-f3be6744b2364e6767267aab7581fa10b5b3ba5ca6881fd4e1a77e07b0e75263)
- **成功结果** `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination`

<a id="cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365--interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef--2e12df7f9bea9cb9c7007bfabbc67fcb84184617f6f71952973d32385de6f430"></a>

#### `read.context-freight-matching-0fab5e287552#get-7`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `readRfpLoadOffer` · `GET /load-offers/{offerId}`
- **场景前置** `waybill-fulfillment-freight-matching#post-load`
- **资源绑定** `offerId` 来自 `waybill-fulfillment-freight-matching_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365--interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354"></a>

### 读取资源详情

- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [服务端](tasks.md#implementation-task-ab0782cc1cc04819493f361658aa0f651ddfc56e5a29b494a49cf246dde8ed7b) · [前端对接](tasks.md#implementation-task-ae879dbdccaa43719b945ba29de253a855c7ea8fda4cb96d451a59fedcf864e5) · [HTTP 验收](tasks.md#implementation-task-f3be6744b2364e6767267aab7581fa10b5b3ba5ca6881fd4e1a77e07b0e75263)
- **成功结果** `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination`

<a id="cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365--interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354--856dd01dd2335dab6bdc3476e939c329459ea2becbf2d8479eeeda7abc6058c2"></a>

#### `read.context-freight-matching-0fab5e287552#get-8`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `readRfpLoadOffer` · `GET /load-offers/{offerId}`
- **场景前置** `waybill-fulfillment-freight-matching#post-load`
- **资源绑定** `offerId` 来自 `waybill-fulfillment-freight-matching_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3"></a>

## [读取资源详情](slices/cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3.json)

<a id="cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3--interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9"></a>

### 读取资源详情

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#paid`
- **关联任务** [服务端](tasks.md#implementation-task-0667172f47c8aba35965dde7af2ad3a96f6f6aff1659f427eb3ea789fbcfcef2) · [前端对接](tasks.md#implementation-task-9a317c46356ebaf251628ccd14ec460cabe76fcd8cfeb473305ea4da006a22ad) · [HTTP 验收](tasks.md#implementation-task-a4fb5ca0337ecf417a85680a848829904d5ca26c51c096f526fca58ea8f9a814)
- **成功结果** `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor`

<a id="cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3--interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9--d010aef8318ebf6d3fba75ac4726a2ff4742d48cc68f30b427b54b016a5e957c"></a>

#### `read.context-freight-settlement-31cda1d92021#get-11`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `readConfirmationFreightPayment` · `GET /freight-payment-confirmations/{freightPaymentConfirmationId}`
- **场景前置** `late-settlement#paid`
- **资源绑定** `freightPaymentConfirmationId` 来自 `read_23_freightPaymentConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3--interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04"></a>

### 读取资源详情

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#paid`
- **关联任务** [服务端](tasks.md#implementation-task-0667172f47c8aba35965dde7af2ad3a96f6f6aff1659f427eb3ea789fbcfcef2) · [前端对接](tasks.md#implementation-task-9a317c46356ebaf251628ccd14ec460cabe76fcd8cfeb473305ea4da006a22ad) · [HTTP 验收](tasks.md#implementation-task-a4fb5ca0337ecf417a85680a848829904d5ca26c51c096f526fca58ea8f9a814)
- **成功结果** `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor`

<a id="cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3--interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04--f072f2decede07864e20e2d3efa4c18e40de9741a7db5f6c94244e63e0efe96c"></a>

#### `read.context-freight-settlement-31cda1d92021#get-12`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `readConfirmationFreightPayment` · `GET /freight-payment-confirmations/{freightPaymentConfirmationId}`
- **场景前置** `late-settlement#paid`
- **资源绑定** `freightPaymentConfirmationId` 来自 `read_23_freightPaymentConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a"></a>

## [读取资源详情](slices/cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a.json)

<a id="cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a--interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0"></a>

### 读取资源详情

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#settle`
- **关联任务** [服务端](tasks.md#implementation-task-c6d67a89bd3762800ced52a7789805f40c27f634fe12857c985e3c636da60e13) · [前端对接](tasks.md#implementation-task-d2d38a562626bf83b29b917c88016fa25f7086f8b475173f3574463ecad77e99) · [HTTP 验收](tasks.md#implementation-task-9f2031bbbbf5f462774eaca4250e0421e806e507ace7279980947d66e2188aa0)
- **成功结果** `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor`

<a id="cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a--interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0--39935d31977b543af4f92520f7554693b2cd5b3bdef5eb753ed5593b47173ba0"></a>

#### `read.context-freight-settlement-31cda1d92021#get-15`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `readContractFreightSettlement` · `GET /freight-settlements/{contractId}`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a--interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896"></a>

### 读取资源详情

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle`
- **关联任务** [服务端](tasks.md#implementation-task-c6d67a89bd3762800ced52a7789805f40c27f634fe12857c985e3c636da60e13) · [前端对接](tasks.md#implementation-task-d2d38a562626bf83b29b917c88016fa25f7086f8b475173f3574463ecad77e99) · [HTTP 验收](tasks.md#implementation-task-9f2031bbbbf5f462774eaca4250e0421e806e507ace7279980947d66e2188aa0)
- **成功结果** `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor`

<a id="cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a--interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896--258244172d5296cd9161752099df53522efcd15f1015604e5e158b223aa86f6b"></a>

#### `read.context-freight-settlement-31cda1d92021#get-16`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `readContractFreightSettlement` · `GET /freight-settlements/{contractId}`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4"></a>

## [读取资源详情](slices/cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4.json)

<a id="cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4--interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#load`
- **关联任务** [服务端](tasks.md#implementation-task-7dd34c2df2adc842bb6087f22baf162810149bd0ea53e296ee2b5e26db095a6a) · [前端对接](tasks.md#implementation-task-939c0a3708bf5eb0b2a08bc1121e6c9928f564ff85dae7b3088dd0491474282d) · [HTTP 验收](tasks.md#implementation-task-33db1f860e33d308f4cf6ddcb95a53c2f6b77b9c52bfc682c34cec7cee94dc27)
- **成功结果** `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at`

<a id="cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4--interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067--bb1299f4ec2fe97dac06bb5a8f8522c51b582a18d2152a52d96cda3b76f2faad"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-31`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readRequestLoading` · `GET /loading-requests/{loadingRequestId}`
- **场景前置** `waybill-fulfillment#load`
- **资源绑定** `loadingRequestId` 来自 `late-waybill-fulfillment_capture_10_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4--interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#load`
- **关联任务** [服务端](tasks.md#implementation-task-7dd34c2df2adc842bb6087f22baf162810149bd0ea53e296ee2b5e26db095a6a) · [前端对接](tasks.md#implementation-task-939c0a3708bf5eb0b2a08bc1121e6c9928f564ff85dae7b3088dd0491474282d) · [HTTP 验收](tasks.md#implementation-task-33db1f860e33d308f4cf6ddcb95a53c2f6b77b9c52bfc682c34cec7cee94dc27)
- **成功结果** `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at`

<a id="cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4--interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66--3f0c081f0628ba1966fb53e7456c95ecccd31e14dff19729d558a62cf1c248e0"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-32`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readRequestLoading` · `GET /loading-requests/{loadingRequestId}`
- **场景前置** `waybill-fulfillment#load`
- **资源绑定** `loadingRequestId` 来自 `late-waybill-fulfillment_capture_10_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14"></a>

## [读取资源详情](slices/cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14.json)

<a id="cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14--interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#ask-signoff`
- **关联任务** [服务端](tasks.md#implementation-task-5ef4c2839e4de9ec2ac64017ec0e9491d10e74c7104efdd831677524172d4551) · [前端对接](tasks.md#implementation-task-2aeae6d59c33910eb1ac130e946ccbeba7bf765e792ad161ca76cf60e7645058) · [HTTP 验收](tasks.md#implementation-task-64eb3c4e5898a69d962bd6d5b95cf8b33c0ec156397f273212ebd2fb91b34280)
- **成功结果** `f312814a-0c0f-5f33-ba5c-c46243a90158` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at`

<a id="cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14--interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0--5e35de35d67816acc9d1adb9b0ddde5693550c9b09281a183ac951e7d4aadd09"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-28`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readRequestCargoSignoff` · `GET /cargo-signoff-requests/{cargoSignoffRequestId}`
- **场景前置** `late-waybill-fulfillment#ask-signoff`
- **资源绑定** `cargoSignoffRequestId` 来自 `late-waybill-fulfillment_capture_17_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14--interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#ask-signoff`
- **关联任务** [服务端](tasks.md#implementation-task-5ef4c2839e4de9ec2ac64017ec0e9491d10e74c7104efdd831677524172d4551) · [前端对接](tasks.md#implementation-task-2aeae6d59c33910eb1ac130e946ccbeba7bf765e792ad161ca76cf60e7645058) · [HTTP 验收](tasks.md#implementation-task-64eb3c4e5898a69d962bd6d5b95cf8b33c0ec156397f273212ebd2fb91b34280)
- **成功结果** `f312814a-0c0f-5f33-ba5c-c46243a90158` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at`

<a id="cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14--interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7--f3c5ce165065fc3d604e10f8da852a56e94367d4405c30568191dcd6ffec12b5"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-27`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readRequestCargoSignoff` · `GET /cargo-signoff-requests/{cargoSignoffRequestId}`
- **场景前置** `late-waybill-fulfillment#ask-signoff`
- **资源绑定** `cargoSignoffRequestId` 来自 `late-waybill-fulfillment_capture_17_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643"></a>

## [读取资源详情](slices/cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643.json)

<a id="cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643--interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc"></a>

### 读取资源详情

- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#quote`
- **关联任务** [服务端](tasks.md#implementation-task-a0d84f5786f2dc3ca1bc3fa566d9ceb228fcbd859dd3b018cfffce4e2ef96976) · [前端对接](tasks.md#implementation-task-8523f3f2974bb15f7eb9e7987a1fec9c5275749878b41d040da643a0c77f1a76) · [HTTP 验收](tasks.md#implementation-task-73a725c91397f2c6748d40e8f6f585ece6207e96366faf16b628d00369610e47)
- **成功结果** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by`

<a id="cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643--interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc--f8e6e7fec60f9212afe32049ae87f399fba74603a290d0d22c3243de0cd3a304"></a>

#### `read.context-freight-matching-0fab5e287552#get-5`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}`
- **场景前置** `waybill-fulfillment-freight-matching#quote`
- **资源绑定** `freightQuoteId` 来自 `read_2_freightQuoteId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643--interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f"></a>

### 读取资源详情

- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#quote`
- **关联任务** [服务端](tasks.md#implementation-task-a0d84f5786f2dc3ca1bc3fa566d9ceb228fcbd859dd3b018cfffce4e2ef96976) · [前端对接](tasks.md#implementation-task-8523f3f2974bb15f7eb9e7987a1fec9c5275749878b41d040da643a0c77f1a76) · [HTTP 验收](tasks.md#implementation-task-73a725c91397f2c6748d40e8f6f585ece6207e96366faf16b628d00369610e47)
- **成功结果** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by`

<a id="cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643--interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f--6ebacdbcaca737937dcd1606426aba35612466d626684fa5dc0f56ef03ba9c28"></a>

#### `read.context-freight-matching-0fab5e287552#get-6`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}`
- **场景前置** `waybill-fulfillment-freight-matching#quote`
- **资源绑定** `freightQuoteId` 来自 `read_2_freightQuoteId`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982"></a>

## [读取资源详情](slices/cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982.json)

<a id="cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982--interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#arrived` · `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-82e36f070ea8a3bd1eaf7bd5bee9c2e6b0fedbf2d3994eb0b137206276541458) · [前端对接](tasks.md#implementation-task-53beaa1cfe583535f28696613fd0a10079be420a670d32b9e36fde6ec0458fac) · [HTTP 验收](tasks.md#implementation-task-afb27fa2a7d890bedaf2884848f5847ca314bf6921ffb6ab95221418bf3f9f34)
- **成功结果** `3197146f-effb-5209-9879-6e8e738f3236` · `3197146f-effb-5209-9879-6e8e738f3236.id` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · `3197146f-effb-5209-9879-6e8e738f3236.late_days`

<a id="cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982--interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e--55f7bc1facc14eda24fc75cd22e18dc6fb1f8a9ed872e437c47b61efc20375d0"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-16`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-request.unloadingConfirmationUnloading` · `GET /waybills/{contractId}/unloading/confirmation`
- **场景前置** `late-waybill-fulfillment#arrived` · `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982--interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#arrived` · `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-82e36f070ea8a3bd1eaf7bd5bee9c2e6b0fedbf2d3994eb0b137206276541458) · [前端对接](tasks.md#implementation-task-53beaa1cfe583535f28696613fd0a10079be420a670d32b9e36fde6ec0458fac) · [HTTP 验收](tasks.md#implementation-task-afb27fa2a7d890bedaf2884848f5847ca314bf6921ffb6ab95221418bf3f9f34)
- **成功结果** `3197146f-effb-5209-9879-6e8e738f3236` · `3197146f-effb-5209-9879-6e8e738f3236.id` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · `3197146f-effb-5209-9879-6e8e738f3236.late_days`

<a id="cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982--interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a--b7f3e07b0f4aa7963e334a29b6d354a9f18a09d3b0dd3e15977c14ec88e16794"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-15`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-request.unloadingConfirmationUnloading` · `GET /waybills/{contractId}/unloading/confirmation`
- **场景前置** `late-waybill-fulfillment#arrived` · `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324"></a>

## [读取资源详情](slices/cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324.json)

<a id="cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324--interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed"></a>

### 读取资源详情

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle`
- **关联任务** [服务端](tasks.md#implementation-task-4137ba8817b9f8d699179d0ced7a31719df3ed40c6743dbcba6eabd465c0ef4a) · [前端对接](tasks.md#implementation-task-02ea2c63d8d894cc86f02cd31fc5ccd30a2f644958d57bfd6a21df7ab2082d16) · [HTTP 验收](tasks.md#implementation-task-63194cc08edbfe1ec26cdaf670c76293ce2e1719bdad036f52a551906bfa9750)
- **成功结果** `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor`

<a id="cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324--interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed--b90962934a338543fd923c63c5a947ab33589d7edb1353cd3145c03485d52076"></a>

#### `read.context-freight-settlement-31cda1d92021#get-8`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `read-from-request.freight-paymentConfirmationFreightPayment` · `GET /freight-settlements/{contractId}/freight-payment/confirmation`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324--interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f"></a>

### 读取资源详情

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#settle`
- **关联任务** [服务端](tasks.md#implementation-task-4137ba8817b9f8d699179d0ced7a31719df3ed40c6743dbcba6eabd465c0ef4a) · [前端对接](tasks.md#implementation-task-02ea2c63d8d894cc86f02cd31fc5ccd30a2f644958d57bfd6a21df7ab2082d16) · [HTTP 验收](tasks.md#implementation-task-63194cc08edbfe1ec26cdaf670c76293ce2e1719bdad036f52a551906bfa9750)
- **成功结果** `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor`

<a id="cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324--interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f--2f100f471938345a0652108498c27d2fe7a5d08be25f8c58c6c37d7bbe264ae1"></a>

#### `read.context-freight-settlement-31cda1d92021#get-7`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `read-from-request.freight-paymentConfirmationFreightPayment` · `GET /freight-settlements/{contractId}/freight-payment/confirmation`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5"></a>

## [读取资源详情](slices/cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5.json)

<a id="cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5--interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186"></a>

### 读取资源详情

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#settle`
- **关联任务** [服务端](tasks.md#implementation-task-cca7662c2cd268f8bd748318022d8f76f24488b06b0cf922b5bf10063d686093) · [前端对接](tasks.md#implementation-task-cf7c3561e6724491d8a241d8e830cd5947bad56c9c69844cdd5e7ef1512e215b) · [HTTP 验收](tasks.md#implementation-task-a87337a8bbe9561315d958d48291c119ba4cd5288ac25a38006e907549f77f9a)
- **成功结果** `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor`

<a id="cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5--interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186--ce045cb3b3af825e22597703b981c38b3cca103c94ddba30e7a17addd68f25fb"></a>

#### `read.context-freight-settlement-31cda1d92021#get-9`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `read-from-request.invoiceConfirmationInvoice` · `GET /freight-settlements/{contractId}/invoice/confirmation`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5--interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1"></a>

### 读取资源详情

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle`
- **关联任务** [服务端](tasks.md#implementation-task-cca7662c2cd268f8bd748318022d8f76f24488b06b0cf922b5bf10063d686093) · [前端对接](tasks.md#implementation-task-cf7c3561e6724491d8a241d8e830cd5947bad56c9c69844cdd5e7ef1512e215b) · [HTTP 验收](tasks.md#implementation-task-a87337a8bbe9561315d958d48291c119ba4cd5288ac25a38006e907549f77f9a)
- **成功结果** `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor`

<a id="cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5--interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1--ad6747cfe6ef2cbc1e5720e18bdcd199e8b6651c330a131219e2c33aadb880fc"></a>

#### `read.context-freight-settlement-31cda1d92021#get-10`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `read-from-request.invoiceConfirmationInvoice` · `GET /freight-settlements/{contractId}/invoice/confirmation`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74"></a>

## [读取资源详情](slices/cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74.json)

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74--interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-ca01ff0a1c2f4b7514e738d7245a6a3c0ddb03a312a6dfb6c9df7d2b2b25785d) · [前端对接](tasks.md#implementation-task-99fd4356bee831cdd5c8781d3d5693a1f03bc6bb43fb2dd462ffc9d22ac4a3dd) · [HTTP 验收](tasks.md#implementation-task-8ff2552f6f797071fc36bfcf531d27881af49766879ac1d41a29c3908757b118)
- **成功结果** `b825defb-c148-50ee-b88f-1ecc27c0f465` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74--interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e--62d2b6dd08cbfe86064438c5eeb70dee62d987db69068b7d2bd5f310cbd65270"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-4`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-contract.waybillRequestDispatch` · `GET /waybills/{contractId}/dispatch`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74--interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-ca01ff0a1c2f4b7514e738d7245a6a3c0ddb03a312a6dfb6c9df7d2b2b25785d) · [前端对接](tasks.md#implementation-task-99fd4356bee831cdd5c8781d3d5693a1f03bc6bb43fb2dd462ffc9d22ac4a3dd) · [HTTP 验收](tasks.md#implementation-task-8ff2552f6f797071fc36bfcf531d27881af49766879ac1d41a29c3908757b118)
- **成功结果** `b825defb-c148-50ee-b88f-1ecc27c0f465` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74--interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad--d07ddc747b1853afb8519ecee84c45d7fd9198406a312d6b753f2058465ed48f"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-3`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-contract.waybillRequestDispatch` · `GET /waybills/{contractId}/dispatch`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb"></a>

## [读取资源详情](slices/cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb.json)

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb--interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-20ff617ec385f89e985717ed65cb0ed20b3213c6a2aa210aaca9601455f2cf3f) · [前端对接](tasks.md#implementation-task-a46412670bb639b74c257403955867e877b1cb52275099016456244cce0b2c13) · [HTTP 验收](tasks.md#implementation-task-ac132a001e3c4f32437c1cdfcbd6f862d0f1702d7db1dbe92d00963f2ea69236)
- **成功结果** `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb--interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522--209e80f9060d9c2a310ccc05ffde7643c35f9d9a731435f87477e0b5236b6d26"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-5`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-contract.waybillRequestLoading` · `GET /waybills/{contractId}/loading`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb--interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-20ff617ec385f89e985717ed65cb0ed20b3213c6a2aa210aaca9601455f2cf3f) · [前端对接](tasks.md#implementation-task-a46412670bb639b74c257403955867e877b1cb52275099016456244cce0b2c13) · [HTTP 验收](tasks.md#implementation-task-ac132a001e3c4f32437c1cdfcbd6f862d0f1702d7db1dbe92d00963f2ea69236)
- **成功结果** `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb--interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc--9eb186c7c9816e76a155f3730fe40ed8696a30006cb3ccbecc72f1888ab4c9b5"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-6`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-contract.waybillRequestLoading` · `GET /waybills/{contractId}/loading`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d"></a>

## [读取资源详情](slices/cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d.json)

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d--interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-3eccbdee634f475c1782803ce203a73548e5f6f3f8b5e03439301d25e7aaa3ff) · [前端对接](tasks.md#implementation-task-0b0d7a953da9798d64c5ab97a28ea235a71fdd4fbb3727d2c13208ded477dcef) · [HTTP 验收](tasks.md#implementation-task-ab9ea3c8d1527ff8c53edd0d3f85425fdaba90d84a1b7f4eacdf0a21e57b4291)
- **成功结果** `00b1db17-3200-570d-b681-29c7953cbfb9` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d--interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10--4390233c4abc8b156e7d87bdbe4ea8c29774deda5c369648abcc907a97cf138d"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-7`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-contract.waybillRequestUnloading` · `GET /waybills/{contractId}/unloading`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d--interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-3eccbdee634f475c1782803ce203a73548e5f6f3f8b5e03439301d25e7aaa3ff) · [前端对接](tasks.md#implementation-task-0b0d7a953da9798d64c5ab97a28ea235a71fdd4fbb3727d2c13208ded477dcef) · [HTTP 验收](tasks.md#implementation-task-ab9ea3c8d1527ff8c53edd0d3f85425fdaba90d84a1b7f4eacdf0a21e57b4291)
- **成功结果** `00b1db17-3200-570d-b681-29c7953cbfb9` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d--interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a--e4c4d30e12b3cddab22754dad544f2db0d343e875a692ad4f54fa8ad3da8fca1"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-8`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-contract.waybillRequestUnloading` · `GET /waybills/{contractId}/unloading`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb"></a>

## [读取资源详情](slices/cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb.json)

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb--interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#ask-signoff` · `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-7a35b03ad54ad7a9ece82e8780eba27d91f7e406433ab8287be28e9636704a83) · [前端对接](tasks.md#implementation-task-cc6f776413674b78a9e48525de1a18cca0afe49e510e6694fc5eeb14ca308436) · [HTTP 验收](tasks.md#implementation-task-f42c724cd8b4573cfaaf03e5e4deef166fb30622ab1e6d25468b0e472e2cc63c)
- **成功结果** `f312814a-0c0f-5f33-ba5c-c46243a90158` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb--interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e--64faebf6cb3c9171c80273bf9c3f58fcf732c63e2bcc3c0a215430c5a008dbb3"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-1`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-contract.waybillRequestCargoSignoff` · `GET /waybills/{contractId}/cargo-signoff`
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb--interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#ask-signoff` · `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-7a35b03ad54ad7a9ece82e8780eba27d91f7e406433ab8287be28e9636704a83) · [前端对接](tasks.md#implementation-task-cc6f776413674b78a9e48525de1a18cca0afe49e510e6694fc5eeb14ca308436) · [HTTP 验收](tasks.md#implementation-task-f42c724cd8b4573cfaaf03e5e4deef166fb30622ab1e6d25468b0e472e2cc63c)
- **成功结果** `f312814a-0c0f-5f33-ba5c-c46243a90158` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb--interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652--036a10f0acaccd398a11021a4274f7a77e88ce73cf818d17632d238cde428bd7"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-2`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-contract.waybillRequestCargoSignoff` · `GET /waybills/{contractId}/cargo-signoff`
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8"></a>

## [读取资源详情](slices/cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8.json)

<a id="cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8--interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-ff71dbadf24ead7a3e8f720a068235078c71144e737d3b30a530c23a9d010158) · [前端对接](tasks.md#implementation-task-7dc26ad76e956650248fd149557a0ef7cf1052e8ac961926dd097c21cb6741cf) · [HTTP 验收](tasks.md#implementation-task-7fd89a4f89a488df3f701353168103edd2e48c5f6cef18a1f20a023cdab96e78)
- **成功结果** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id`

<a id="cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8--interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd--09f9c020b21cc41311c14dfdfaacf9c3368ce96bf56fc705091ede3dc64aaf13"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-11`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-request.dispatchConfirmationDispatch` · `GET /waybills/{contractId}/dispatch/confirmation`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8--interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-ff71dbadf24ead7a3e8f720a068235078c71144e737d3b30a530c23a9d010158) · [前端对接](tasks.md#implementation-task-7dc26ad76e956650248fd149557a0ef7cf1052e8ac961926dd097c21cb6741cf) · [HTTP 验收](tasks.md#implementation-task-7fd89a4f89a488df3f701353168103edd2e48c5f6cef18a1f20a023cdab96e78)
- **成功结果** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id`

<a id="cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8--interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0--98d812cd16465285c1809bb743bf6de15a1eec5034297f2d87e09199bbc2e432"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-12`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-request.dispatchConfirmationDispatch` · `GET /waybills/{contractId}/dispatch/confirmation`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f"></a>

## [读取资源详情](slices/cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f.json)

<a id="cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f--interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5"></a>

### 读取资源详情

- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [服务端](tasks.md#implementation-task-5ea5ec86fe47de2ba4155066a4b20cdf1569484e63e8f01d888250716cc929d2) · [前端对接](tasks.md#implementation-task-4035712d8a196cdc73e1643d39f063d01048388a3d891514bd6cdc8b7a83279d) · [HTTP 验收](tasks.md#implementation-task-e388f763bac56f5c8af12bae35a319aec0ee96c20b910e08c53231a343ec0ac1)
- **成功结果** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by`

<a id="cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f--interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5--9980ce2670a1196ccef527d928ca8e0292461946f24f35e5ceddc3c53b35302a"></a>

#### `read.context-freight-matching-0fab5e287552#get-4`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `read-from-rfp.load-offerProposalFreightQuote` · `GET /load-offers/{offerId}/freight-quote`
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment-freight-matching#post-load`
- **资源绑定** `offerId` 来自 `waybill-fulfillment-freight-matching_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f--interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d"></a>

### 读取资源详情

- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [服务端](tasks.md#implementation-task-5ea5ec86fe47de2ba4155066a4b20cdf1569484e63e8f01d888250716cc929d2) · [前端对接](tasks.md#implementation-task-4035712d8a196cdc73e1643d39f063d01048388a3d891514bd6cdc8b7a83279d) · [HTTP 验收](tasks.md#implementation-task-e388f763bac56f5c8af12bae35a319aec0ee96c20b910e08c53231a343ec0ac1)
- **成功结果** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by`

<a id="cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f--interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d--05b9db2028ccb7e8bd3b488a853c26b3cfe95dc199a292eab8acab52fb72265b"></a>

#### `read.context-freight-matching-0fab5e287552#get-3`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `read-from-rfp.load-offerProposalFreightQuote` · `GET /load-offers/{offerId}/freight-quote`
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment-freight-matching#post-load`
- **资源绑定** `offerId` 来自 `waybill-fulfillment-freight-matching_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b"></a>

## [读取资源详情](slices/cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b.json)

<a id="cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b--interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b"></a>

### 读取资源详情

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle`
- **关联任务** [服务端](tasks.md#implementation-task-6244e6f78691572b72d6dbd21ad5242171e3b90f31195a232f00652117200b57) · [前端对接](tasks.md#implementation-task-1b86801a91f4c9447f5aaee92f98e7651d19e086d66e1beb09a3309701840bf9) · [HTTP 验收](tasks.md#implementation-task-30d8c3b88bacf7313cdc8bf3cb61f9a1baaae668efdd072b44dd44d7108e8463)
- **成功结果** `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at`

<a id="cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b--interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b--5cb620074bb7ea939a0389e7f61729896ada0fc1e2b094faffed2d80393ab91c"></a>

#### `read.context-freight-settlement-31cda1d92021#get-6`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `read-from-contract.freight-settlementRequestInvoice` · `GET /freight-settlements/{contractId}/invoice`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b--interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d"></a>

### 读取资源详情

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#settle`
- **关联任务** [服务端](tasks.md#implementation-task-6244e6f78691572b72d6dbd21ad5242171e3b90f31195a232f00652117200b57) · [前端对接](tasks.md#implementation-task-1b86801a91f4c9447f5aaee92f98e7651d19e086d66e1beb09a3309701840bf9) · [HTTP 验收](tasks.md#implementation-task-30d8c3b88bacf7313cdc8bf3cb61f9a1baaae668efdd072b44dd44d7108e8463)
- **成功结果** `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at`

<a id="cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b--interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d--028621d2d0f40bc4c7d36dc7422096c234df50264b9c3be3969b19933550d47c"></a>

#### `read.context-freight-settlement-31cda1d92021#get-5`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `read-from-contract.freight-settlementRequestInvoice` · `GET /freight-settlements/{contractId}/invoice`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726"></a>

## [读取资源详情](slices/cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726.json)

<a id="cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726--interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d"></a>

### 读取资源详情

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle`
- **关联任务** [服务端](tasks.md#implementation-task-cc9d79d0403619ffd1a94e372e3379b40a7649cea6a7b1b57ba65161513b9f71) · [前端对接](tasks.md#implementation-task-14569d52facd6a9bb840e764f3dcb82170ab7aa4e7671c228ede689412e8af81) · [HTTP 验收](tasks.md#implementation-task-305e8bc5588d03a070f47344782184a243e662c7f6215409b45be330d41a17f9)
- **成功结果** `107e3743-f9cc-5238-808b-121c32be78f7` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at`

<a id="cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726--interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d--56d09473fcef5b8dcef1cf63c984e24302c4bedb780153e51b2a851ebb2ee3ac"></a>

#### `read.context-freight-settlement-31cda1d92021#get-4`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `read-from-contract.freight-settlementRequestFreightPayment` · `GET /freight-settlements/{contractId}/freight-payment`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726--interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5"></a>

### 读取资源详情

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#settle`
- **关联任务** [服务端](tasks.md#implementation-task-cc9d79d0403619ffd1a94e372e3379b40a7649cea6a7b1b57ba65161513b9f71) · [前端对接](tasks.md#implementation-task-14569d52facd6a9bb840e764f3dcb82170ab7aa4e7671c228ede689412e8af81) · [HTTP 验收](tasks.md#implementation-task-305e8bc5588d03a070f47344782184a243e662c7f6215409b45be330d41a17f9)
- **成功结果** `107e3743-f9cc-5238-808b-121c32be78f7` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at`

<a id="cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726--interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5--1cd59ad24537fc502e8a03f58f5e8c4834928642800b88859e0fb784ceed1356"></a>

#### `read.context-freight-settlement-31cda1d92021#get-3`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `read-from-contract.freight-settlementRequestFreightPayment` · `GET /freight-settlements/{contractId}/freight-payment`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`

<a id="cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6"></a>

## [读取资源详情](slices/cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6.json)

<a id="cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6--interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-d1474732c5757cd85e0fba25d99fbd4552832cb2628ac1b02dbc2ce781025a2c) · [前端对接](tasks.md#implementation-task-3cca5b44f58d55d31cd4301fcb97f5973e13142cf388f6938b7492448074925c) · [HTTP 验收](tasks.md#implementation-task-9c6ba360e82d97a8f371c21d5d56a143834f16c715ad80e9af7a364561d0720c)
- **成功结果** `95cd5e52-866e-57cf-8a99-44af5f80a176` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id`

<a id="cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6--interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192--3d6f025e395ab5b2079845020d88891ab790bc655254a10929403dfe6c89d2fb"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-14`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-request.loadingConfirmationLoading` · `GET /waybills/{contractId}/loading/confirmation`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6--interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-d1474732c5757cd85e0fba25d99fbd4552832cb2628ac1b02dbc2ce781025a2c) · [前端对接](tasks.md#implementation-task-3cca5b44f58d55d31cd4301fcb97f5973e13142cf388f6938b7492448074925c) · [HTTP 验收](tasks.md#implementation-task-9c6ba360e82d97a8f371c21d5d56a143834f16c715ad80e9af7a364561d0720c)
- **成功结果** `95cd5e52-866e-57cf-8a99-44af5f80a176` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id`

<a id="cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6--interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01--7c546bbf84f6d8b301cbf0c2426e0acab0f1ec8ec692e8b36c3f13d74cbfe86b"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-13`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-request.loadingConfirmationLoading` · `GET /waybills/{contractId}/loading/confirmation`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b"></a>

## [读取资源详情](slices/cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b.json)

<a id="cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b--interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a"></a>

### 读取资源详情

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#signed` · `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-99458c60ecf98b39e60d5164438a3b907d8f638f1f8feab0d39c58d16bdc8a75) · [前端对接](tasks.md#implementation-task-4140860bdba99b1cd302ca7da2c690f5b09a166c68393e00b97859a38d22ea51) · [HTTP 验收](tasks.md#implementation-task-c3e7e55d449b53b8d804be7fc89713a84dc483204878d847564d36395a57bd4b)
- **成功结果** `9e93b844-2d83-5013-92ab-08d5b1963d1b` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id`

<a id="cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b--interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a--c99577241142f0337c8c767cfcb01a1e2f44d1b4998610e1fc5e69d652e6dca2"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-9`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-request.cargo-signoffConfirmationCargoSignoff` · `GET /waybills/{contractId}/cargo-signoff/confirmation`
- **场景前置** `late-waybill-fulfillment#signed` · `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b--interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c"></a>

### 读取资源详情

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#signed` · `waybill-fulfillment#waybill`
- **关联任务** [服务端](tasks.md#implementation-task-99458c60ecf98b39e60d5164438a3b907d8f638f1f8feab0d39c58d16bdc8a75) · [前端对接](tasks.md#implementation-task-4140860bdba99b1cd302ca7da2c690f5b09a166c68393e00b97859a38d22ea51) · [HTTP 验收](tasks.md#implementation-task-c3e7e55d449b53b8d804be7fc89713a84dc483204878d847564d36395a57bd4b)
- **成功结果** `9e93b844-2d83-5013-92ab-08d5b1963d1b` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id`

<a id="cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b--interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c--d603c93d361fafb187b6ce9d2bda699352e0e8d7091989930c50ee3834ba981b"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1#get-10`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-request.cargo-signoffConfirmationCargoSignoff` · `GET /waybills/{contractId}/cargo-signoff/confirmation`
- **场景前置** `late-waybill-fulfillment#signed` · `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664"></a>

## [读取资源详情](slices/cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664.json)

<a id="cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664--interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a"></a>

### 读取资源详情

- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [服务端](tasks.md#implementation-task-298f3c75e0098f8bad1f7b0d374caeec3db999fed54c1b1bd82a9e4ddbb01f03) · [前端对接](tasks.md#implementation-task-c05e16337db1f915be4f1bc8327459e514b36ff340a3ecec2499467103341ee0) · [HTTP 验收](tasks.md#implementation-task-fc4d3afa14cc0a26066780ea76b95a2a66c220e97fec00443c719b163cff886f)
- **成功结果** `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor`

<a id="cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664--interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a--54f9f4f93e6c04101df5113094ec6149e2558c0c2e8da2fb4890d5deb25b469c"></a>

#### `read.context-freight-matching-e798b29cf8b1#get-1`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `read-from-proposal.freight-quoteContractWaybill` · `GET /load-offers/{offerId}/freight-quote/waybills`
- **场景前置** `waybill-fulfillment-freight-matching#post-load`
- **资源绑定** `offerId` 来自 `late-waybill-fulfillment_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664--interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048"></a>

### 读取资源详情

- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [服务端](tasks.md#implementation-task-298f3c75e0098f8bad1f7b0d374caeec3db999fed54c1b1bd82a9e4ddbb01f03) · [前端对接](tasks.md#implementation-task-c05e16337db1f915be4f1bc8327459e514b36ff340a3ecec2499467103341ee0) · [HTTP 验收](tasks.md#implementation-task-fc4d3afa14cc0a26066780ea76b95a2a66c220e97fec00443c719b163cff886f)
- **成功结果** `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor`

<a id="cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664--interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048--5b0b07c461fe89986a700cd6f68da86bb24dd6ca1defea51f5db6c3ab7d36b6a"></a>

#### `read.context-freight-matching-e798b29cf8b1#get-2`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `read-from-proposal.freight-quoteContractWaybill` · `GET /load-offers/{offerId}/freight-quote/waybills`
- **场景前置** `waybill-fulfillment-freight-matching#post-load`
- **资源绑定** `offerId` 来自 `late-waybill-fulfillment_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533"></a>

## [登记卸货送达回执](slices/cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533.json)

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-46e71a21e57c71b3babf714374fb15378cec8fb92f172ce6b35b75f7145a3760"></a>

### 承运方（承运司机）按《卸货送达申请》核对封签 seal-381，在8月4日 11:00（UTC）向托运方（托运货主）出具《卸货送达回执》。本次卸货比申请截止时间晚26小时，回执记为逾期2天。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **关联任务** [服务端](tasks.md#implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9) · [前端对接](tasks.md#implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f) · [HTTP 验收](tasks.md#implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `late_days` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `3197146f-effb-5209-9879-6e8e738f3236` · `3197146f-effb-5209-9879-6e8e738f3236.id` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · `3197146f-effb-5209-9879-6e8e738f3236.late_days`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-46e71a21e57c71b3babf714374fb15378cec8fb92f172ce6b35b75f7145a3760--51165c538a2c240b831649744a03cb63bfa3abcfc5f8c151ee7ef2ff71e17adb"></a>

#### `late-waybill-fulfillment#arrived`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation`
- **入口资格** 从 `late-waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /unloading-confirmations/{unloadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T11:00:00Z"` · `$["id"]` = `"late-settlement-arrived"` · `$["late_days"]` = `2` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-46e71a21e57c71b3babf714374fb15378cec8fb92f172ce6b35b75f7145a3760--015656cea6641b0c8265e8e62795b40c010ae88b75dd330da4f26521fe5b7969"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `late-waybill-fulfillment#arrived`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation`
- **入口资格** 从 `late-waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /unloading-confirmations/{unloadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T11:00:00Z"` · `$["id"]` = `"late-settlement-arrived"` · `$["late_days"]` = `2` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-46e71a21e57c71b3babf714374fb15378cec8fb92f172ce6b35b75f7145a3760--90ea436e7fbd60878e9db991d42f538e275d83eaa445b111ed916bb9828a7bfe"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `late-waybill-fulfillment#arrived`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation`
- **入口资格** 从 `late-waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /unloading-confirmations/{unloadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T11:00:00Z"` · `$["id"]` = `"late-settlement-arrived"` · `$["late_days"]` = `2` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-6bb2305f8ec1a60e7545c8f1c33f85571fb8622cfbe7570ad3f1e7437d2ecaa2"></a>

### 承运方（承运司机）按《卸货送达申请》核对封签 seal-381，在8月4日 11:00（UTC）向托运方（托运货主）出具《卸货送达回执》。本次卸货比申请截止时间晚26小时，回执记为逾期2天。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **关联任务** [服务端](tasks.md#implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9) · [前端对接](tasks.md#implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f) · [HTTP 验收](tasks.md#implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `late_days` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `3197146f-effb-5209-9879-6e8e738f3236` · `3197146f-effb-5209-9879-6e8e738f3236.id` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · `3197146f-effb-5209-9879-6e8e738f3236.late_days`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-6bb2305f8ec1a60e7545c8f1c33f85571fb8622cfbe7570ad3f1e7437d2ecaa2--9d04aed032ce4e6302493761c266f3420b16f68eb99abfbec7491383622847bf"></a>

#### `journey-late-delivery-settlement` / `late-waybill-fulfillment#arrived`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation`
- **入口资格** 从 `late-waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /unloading-confirmations/{unloadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T11:00:00Z"` · `$["id"]` = `"late-settlement-arrived"` · `$["late_days"]` = `2` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-6bb2305f8ec1a60e7545c8f1c33f85571fb8622cfbe7570ad3f1e7437d2ecaa2--ab2eb2823db65471de9b2a6388a1fc631192ce2e3124d0ec37fa370e9731596c"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-waybill-fulfillment#arrived`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation`
- **入口资格** 从 `late-waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /unloading-confirmations/{unloadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T11:00:00Z"` · `$["id"]` = `"late-settlement-arrived"` · `$["late_days"]` = `2` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-d9ae39e88f3f81ed14b27364d6c494ace3fe95c83a093cfe6d158cd41dca7c10"></a>

### 承运方按《卸货送达申请》核对封签 seal-381，在8月3日 01:00（UTC）向托运方出具《卸货送达回执》。实际卸货时间早于申请截止时间，回执记为逾期0天。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#unload` · `waybill-fulfillment#arrived#discover`
- **关联任务** [服务端](tasks.md#implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9) · [前端对接](tasks.md#implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f) · [HTTP 验收](tasks.md#implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `late_days` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `3197146f-effb-5209-9879-6e8e738f3236` · `3197146f-effb-5209-9879-6e8e738f3236.id` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · `3197146f-effb-5209-9879-6e8e738f3236.late_days`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/seal_id` · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-d9ae39e88f3f81ed14b27364d6c494ace3fe95c83a093cfe6d158cd41dca7c10--fbfb18633523235a6e6dfb58a004f3c494d0f2635828a2448759ef674a609fb3"></a>

#### `waybill-fulfillment#arrived`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation`
- **入口资格** 从 `waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /unloading-confirmations/{unloadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-03T01:00:00Z"` · `$["id"]` = `"on-time-settlement-arrived"` · `$["late_days"]` = `0` · `$["seal_id"]` = `"seal-381"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/late_days` · `HTTP 422` `input.invalid` `/seal_id` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-ef0526b000bb81f12390099c86c8305e9348117b6cd03245272f11c1013d9e83"></a>

### 承运方按《卸货送达申请》核对封签 seal-381，在8月3日 01:00（UTC）向托运方出具《卸货送达回执》。实际卸货时间早于申请截止时间，回执记为逾期0天。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#unload` · `waybill-fulfillment#arrived#discover`
- **关联任务** [服务端](tasks.md#implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9) · [前端对接](tasks.md#implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f) · [HTTP 验收](tasks.md#implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `late_days` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `3197146f-effb-5209-9879-6e8e738f3236` · `3197146f-effb-5209-9879-6e8e738f3236.id` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · `3197146f-effb-5209-9879-6e8e738f3236.late_days`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-ef0526b000bb81f12390099c86c8305e9348117b6cd03245272f11c1013d9e83--313cc8a1739c13687c59251cc95d2168ba4b99a07b51301d373d02c1996158f5"></a>

#### `on-time-settlement` / `waybill-fulfillment#arrived`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation`
- **入口资格** 从 `waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /unloading-confirmations/{unloadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-03T01:00:00Z"` · `$["id"]` = `"on-time-settlement-arrived"` · `$["late_days"]` = `0` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-fa995375ad3b5f76bf650a69a80efcb3bcfbad53982928a8792c75e65036af88"></a>

### 承运方（承运司机）按《卸货送达申请》核对封签 seal-381，在8月4日 11:00（UTC）向托运方（托运货主）出具《卸货送达回执》。本次卸货比申请截止时间晚26小时，回执记为逾期2天。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **关联任务** [服务端](tasks.md#implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9) · [前端对接](tasks.md#implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f) · [HTTP 验收](tasks.md#implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `late_days` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `3197146f-effb-5209-9879-6e8e738f3236` · `3197146f-effb-5209-9879-6e8e738f3236.id` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · `3197146f-effb-5209-9879-6e8e738f3236.late_days`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-fa995375ad3b5f76bf650a69a80efcb3bcfbad53982928a8792c75e65036af88--f5c1a4ab65be823332458f331e8a26f1cbdbe28683dc5a93873d099fbe3f5e2b"></a>

#### `late-settlement` / `late-waybill-fulfillment#arrived`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation`
- **入口资格** 从 `late-waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /unloading-confirmations/{unloadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T11:00:00Z"` · `$["id"]` = `"late-settlement-arrived"` · `$["late_days"]` = `2` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd"></a>

## [登记装货打卡凭证](slices/cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd.json)

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-23d2478a81319fa0ce8b45689206e8320d9c63fe3c8b4106763a661aa216b449"></a>

### 承运方按《装货申请》装货，向托运方出具《装货打卡凭证》。凭证记录了封签 seal-381 和装货时间8月1日 14:00（UTC）。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ef915193c2b45ccff3562d316c256867acd14c64a2dd8eaa82f54cfe26f39e37) · [前端对接](tasks.md#implementation-task-ad6a1972ba6be7d3753c35a2f63fb028efcc17e2655cccab51507930ef0d6c3b) · [HTTP 验收](tasks.md#implementation-task-7efde34977577730c6081e29c0836a472ed5f1897dc385ea6b121b4bb49f739e)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `95cd5e52-866e-57cf-8a99-44af5f80a176` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-23d2478a81319fa0ce8b45689206e8320d9c63fe3c8b4106763a661aa216b449--7c9885efc938d841a8871f1538deec4ba299f7ca5c543ef0668e433ca637978c"></a>

#### `late-settlement` / `waybill-fulfillment#loaded`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `GET /loading-confirmations/{loadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `$["id"]` = `"on-time-settlement-loaded"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-23d2478a81319fa0ce8b45689206e8320d9c63fe3c8b4106763a661aa216b449--4001cd5ff299badc5fb5ece47ad0adc33cb5f5c20a0c06b108b79edaeec6823c"></a>

#### `on-time-settlement` / `waybill-fulfillment#loaded`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `GET /loading-confirmations/{loadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `$["id"]` = `"on-time-settlement-loaded"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-51bfe7c20b0ec44f3730fb182f997e356d88aa1e4d35a7016220905faa82a0ea"></a>

### 承运方按《装货申请》装货，向托运方出具《装货打卡凭证》。凭证记录了封签 seal-381 和装货时间8月1日 14:00（UTC）。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ef915193c2b45ccff3562d316c256867acd14c64a2dd8eaa82f54cfe26f39e37) · [前端对接](tasks.md#implementation-task-ad6a1972ba6be7d3753c35a2f63fb028efcc17e2655cccab51507930ef0d6c3b) · [HTTP 验收](tasks.md#implementation-task-7efde34977577730c6081e29c0836a472ed5f1897dc385ea6b121b4bb49f739e)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `95cd5e52-866e-57cf-8a99-44af5f80a176` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/seal_id` · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-51bfe7c20b0ec44f3730fb182f997e356d88aa1e4d35a7016220905faa82a0ea--f92d27fd9d967eb1434e37b73fcdd2f36498f09eef50089aa1c1b2483dbe9806"></a>

#### `waybill-fulfillment#loaded`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `GET /loading-confirmations/{loadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `$["id"]` = `"on-time-settlement-loaded"` · `$["seal_id"]` = `"seal-381"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 422` `input.invalid` `/seal_id` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-b9abef7f02a6cbb53870d2d99397aa4e172e19c666fc1970e9af95e1f5a21b09"></a>

### 承运方按《装货申请》装货，向托运方出具《装货打卡凭证》。凭证记录了封签 seal-381 和装货时间8月1日 14:00（UTC）。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ef915193c2b45ccff3562d316c256867acd14c64a2dd8eaa82f54cfe26f39e37) · [前端对接](tasks.md#implementation-task-ad6a1972ba6be7d3753c35a2f63fb028efcc17e2655cccab51507930ef0d6c3b) · [HTTP 验收](tasks.md#implementation-task-7efde34977577730c6081e29c0836a472ed5f1897dc385ea6b121b4bb49f739e)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `95cd5e52-866e-57cf-8a99-44af5f80a176` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-b9abef7f02a6cbb53870d2d99397aa4e172e19c666fc1970e9af95e1f5a21b09--88bb4facced6116b612392b3c72d084d0b6406ec5cb623623072decaed96a1c8"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment#loaded`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `GET /loading-confirmations/{loadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `$["id"]` = `"on-time-settlement-loaded"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-b9abef7f02a6cbb53870d2d99397aa4e172e19c666fc1970e9af95e1f5a21b09--38c65ab53476bb5cfd3bcef9dabe22612c898a30d73e602b3890fdb8f89deeb9"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment#loaded`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `GET /loading-confirmations/{loadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `$["id"]` = `"on-time-settlement-loaded"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-b9abef7f02a6cbb53870d2d99397aa4e172e19c666fc1970e9af95e1f5a21b09--728445ed1a1469a112368d8de8aba642b472e258ead655b9e674c2a9d54ef954"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment#loaded`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `GET /loading-confirmations/{loadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `$["id"]` = `"on-time-settlement-loaded"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-bc29bb5f5f318445b2814a39cef0af4f2f8fccb284ba143cd0a1400c0849ca4a"></a>

### 承运方按《装货申请》装货，向托运方出具《装货打卡凭证》。凭证记录了封签 seal-381 和装货时间8月1日 14:00（UTC）。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ef915193c2b45ccff3562d316c256867acd14c64a2dd8eaa82f54cfe26f39e37) · [前端对接](tasks.md#implementation-task-ad6a1972ba6be7d3753c35a2f63fb028efcc17e2655cccab51507930ef0d6c3b) · [HTTP 验收](tasks.md#implementation-task-7efde34977577730c6081e29c0836a472ed5f1897dc385ea6b121b4bb49f739e)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `95cd5e52-866e-57cf-8a99-44af5f80a176` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-bc29bb5f5f318445b2814a39cef0af4f2f8fccb284ba143cd0a1400c0849ca4a--29129ed0d6e28c7e181f234c34879a61b5c9646eebb18e8e4297e811ab53fdee"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment#loaded`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `GET /loading-confirmations/{loadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `$["id"]` = `"on-time-settlement-loaded"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-bc29bb5f5f318445b2814a39cef0af4f2f8fccb284ba143cd0a1400c0849ca4a--c8b362294c4a9572ff71a18c48397aafb5904ea6a4e0e1b1acf6c0fdb6079c2e"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment#loaded`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `GET /loading-confirmations/{loadingConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `$["id"]` = `"on-time-settlement-loaded"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b"></a>

## [登记货主签收回执](slices/cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b.json)

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-2610567e42c2807eace2ee8c58f216057dbd5f0c6809bce3e9316b3c80ceb9f6"></a>

### 托运方按《货物签收申请》核对封签 seal-381，向承运方签发《货主签收回执》。签收时间为8月3日 02:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#ask-signoff` · `waybill-fulfillment#signed#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e) · [前端对接](tasks.md#implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589) · [HTTP 验收](tasks.md#implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `9e93b844-2d83-5013-92ab-08d5b1963d1b` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-2610567e42c2807eace2ee8c58f216057dbd5f0c6809bce3e9316b3c80ceb9f6--36f4ea8603c7e63ef11d45e3a6dfd5a2cc4aa22aa09568959378d1b81e453914"></a>

#### `on-time-settlement` / `waybill-fulfillment#signed`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation`
- **入口资格** 从 `waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `waybill-fulfillment#ask-signoff` · `waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-03T02:00:00Z"` · `$["id"]` = `"on-time-settlement-signed"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-2b2d22a809bc8882f3fec3cc2c44ead572a9a8975e8bdf56832e350e36defd60"></a>

### 托运方按《货物签收申请》核对封签 seal-381，向承运方签发《货主签收回执》。签收时间为8月4日 12:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e) · [前端对接](tasks.md#implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589) · [HTTP 验收](tasks.md#implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `9e93b844-2d83-5013-92ab-08d5b1963d1b` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-2b2d22a809bc8882f3fec3cc2c44ead572a9a8975e8bdf56832e350e36defd60--73a57274fe92adaecb1f3c41bad7d52adfe69bf82ac23a0f73d1fec17cf746cd"></a>

#### `late-settlement` / `late-waybill-fulfillment#signed`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation`
- **入口资格** 从 `late-waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T12:00:00Z"` · `$["id"]` = `"late-settlement-signed"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-2dafd7f62c698de2d45b965adca3cdbf3f85aff8138d27509d82545494e2fcc1"></a>

### 托运方按《货物签收申请》核对封签 seal-381，向承运方签发《货主签收回执》。签收时间为8月3日 02:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#ask-signoff` · `waybill-fulfillment#signed#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e) · [前端对接](tasks.md#implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589) · [HTTP 验收](tasks.md#implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `9e93b844-2d83-5013-92ab-08d5b1963d1b` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/seal_id` · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-2dafd7f62c698de2d45b965adca3cdbf3f85aff8138d27509d82545494e2fcc1--aaad4c98533ef0ecf74b6d2731725eb069817eab9d113cfc8dbd49535c2bd600"></a>

#### `waybill-fulfillment#signed`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation`
- **入口资格** 从 `waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `waybill-fulfillment#ask-signoff` · `waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-03T02:00:00Z"` · `$["id"]` = `"on-time-settlement-signed"` · `$["seal_id"]` = `"seal-381"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 422` `input.invalid` `/seal_id` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-81c5ebf285bd619d8c9d7b6cf5db5179b4fbfb101eb93f15b4b3f0f304adca4f"></a>

### 托运方按《货物签收申请》核对封签 seal-381，向承运方签发《货主签收回执》。签收时间为8月4日 12:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e) · [前端对接](tasks.md#implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589) · [HTTP 验收](tasks.md#implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `9e93b844-2d83-5013-92ab-08d5b1963d1b` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-81c5ebf285bd619d8c9d7b6cf5db5179b4fbfb101eb93f15b4b3f0f304adca4f--087371f658d2691f34652d64dc2d05246426b28cf0fc62870020b062caa14d87"></a>

#### `late-waybill-fulfillment#signed`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation`
- **入口资格** 从 `late-waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T12:00:00Z"` · `$["id"]` = `"late-settlement-signed"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-81c5ebf285bd619d8c9d7b6cf5db5179b4fbfb101eb93f15b4b3f0f304adca4f--36f356f7ee29b2fd66e4a8974fb9105863e262b28b850058eda7e0d51e80419f"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `late-waybill-fulfillment#signed`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation`
- **入口资格** 从 `late-waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T12:00:00Z"` · `$["id"]` = `"late-settlement-signed"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-81c5ebf285bd619d8c9d7b6cf5db5179b4fbfb101eb93f15b4b3f0f304adca4f--b1b0dbd1cb83cf4ee7d6f93a8bef83efe7adc4d1f7b74a1ba722efe20d68b28e"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `late-waybill-fulfillment#signed`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation`
- **入口资格** 从 `late-waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T12:00:00Z"` · `$["id"]` = `"late-settlement-signed"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-cf2b53b3baf6a7b77b5b71da386df9bac387d248c9a756a9989900f348bd4620"></a>

### 托运方按《货物签收申请》核对封签 seal-381，向承运方签发《货主签收回执》。签收时间为8月4日 12:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **关联任务** [服务端](tasks.md#implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e) · [前端对接](tasks.md#implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589) · [HTTP 验收](tasks.md#implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e)
- **输入责任** `seal_id` · `user` · `id` · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `9e93b844-2d83-5013-92ab-08d5b1963d1b` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-cf2b53b3baf6a7b77b5b71da386df9bac387d248c9a756a9989900f348bd4620--728cfe2787606fddd0c61014dbffc4dcaaa9b2de15466edecad9bb8d5b69e6f8"></a>

#### `journey-late-delivery-settlement` / `late-waybill-fulfillment#signed`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation`
- **入口资格** 从 `late-waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T12:00:00Z"` · `$["id"]` = `"late-settlement-signed"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-cf2b53b3baf6a7b77b5b71da386df9bac387d248c9a756a9989900f348bd4620--026d4d9aa60eb3a630ae4ee8f45053535c208a97b82ab64a189668ab43549f93"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-waybill-fulfillment#signed`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation`
- **入口资格** 从 `late-waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **请求示例** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T12:00:00Z"` · `$["id"]` = `"late-settlement-signed"` · `$["seal_id"]` = `"seal-381"`

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e"></a>

## [登记运费发票](slices/cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e.json)

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-28be9d8f0a29b6806cca94916586798dc36440ae4d4e61edb141f8b2496d658e"></a>

### 结算开票方按《运费开票申请》向运费支付方开具《运费发票》。发票号码为 INV-882，票面金额为800元。

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#invoice` · `late-settlement#issued#discover`
- **关联任务** [服务端](tasks.md#implementation-task-a2b6a55680b8c90dc7fab819c57cd39eaf27242cf58172f52535ef7f464b5d6d) · [前端对接](tasks.md#implementation-task-c28d909bb55170f658413ce27d75bb732f26eaddc8493c334ce1907b253228ea) · [HTTP 验收](tasks.md#implementation-task-2f91ad518134b1b6594713ee13e3c62c72bca14af5fc8323ea62d3e84da348c5)
- **输入责任** `invoice_number` · `user` · `string` · 必填
- **输入责任** `invoiced_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor`

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-28be9d8f0a29b6806cca94916586798dc36440ae4d4e61edb141f8b2496d658e--58fb6fee7010f4eabb62ec8b1b5c8171af6a1a7b551a04ec5352f4c61c66488f"></a>

#### `journey-late-delivery-settlement` / `late-settlement#issued`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `confirmConfirmationInvoice` · `POST /freight-settlements/{contractId}/invoice/confirmation`
- **入口资格** 从 `late-settlement#issued#discover` 提供的当前关系 `ev:confirm-invoice` 进入
- **场景前置** `late-settlement#invoice` · `late-settlement#issued#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **请求示例** `invoice_number` = `"INV-882"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /invoice-confirmations/{invoiceConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T16:00:00Z"` · `$["id"]` = `"late-settlement-issued"` · `$["invoice_number"]` = `"INV-882"` · `$["invoiced_minor"]` = `80000`

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-28be9d8f0a29b6806cca94916586798dc36440ae4d4e61edb141f8b2496d658e--fc1b86a9a9d8c9364b7c8bf0446edd478b76249227e6706b9718f3c464255958"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-settlement#issued`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `confirmConfirmationInvoice` · `POST /freight-settlements/{contractId}/invoice/confirmation`
- **入口资格** 从 `late-settlement#issued#discover` 提供的当前关系 `ev:confirm-invoice` 进入
- **场景前置** `late-settlement#invoice` · `late-settlement#issued#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **请求示例** `invoice_number` = `"INV-882"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /invoice-confirmations/{invoiceConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T16:00:00Z"` · `$["id"]` = `"late-settlement-issued"` · `$["invoice_number"]` = `"INV-882"` · `$["invoiced_minor"]` = `80000`

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-2bbae48e0e30541982f2df7de1cb0d079692e5cd84632c92d41367b7b9c2aeb3"></a>

### 结算开票方按《运费开票申请》向运费支付方开具《运费发票》。发票号码为 INV-882，票面金额为800元。

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#invoice` · `late-settlement#issued#discover`
- **关联任务** [服务端](tasks.md#implementation-task-a2b6a55680b8c90dc7fab819c57cd39eaf27242cf58172f52535ef7f464b5d6d) · [前端对接](tasks.md#implementation-task-c28d909bb55170f658413ce27d75bb732f26eaddc8493c334ce1907b253228ea) · [HTTP 验收](tasks.md#implementation-task-2f91ad518134b1b6594713ee13e3c62c72bca14af5fc8323ea62d3e84da348c5)
- **输入责任** `invoice_number` · `user` · `string` · 必填
- **输入责任** `invoiced_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor`

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-2bbae48e0e30541982f2df7de1cb0d079692e5cd84632c92d41367b7b9c2aeb3--5ed673c51063361774836a727c475dff890a581e7471cc3de7398601b89703af"></a>

#### `late-settlement#issued`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `confirmConfirmationInvoice` · `POST /freight-settlements/{contractId}/invoice/confirmation`
- **入口资格** 从 `late-settlement#issued#discover` 提供的当前关系 `ev:confirm-invoice` 进入
- **场景前置** `late-settlement#invoice` · `late-settlement#issued#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **请求示例** `invoice_number` = `"INV-882"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /invoice-confirmations/{invoiceConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T16:00:00Z"` · `$["id"]` = `"late-settlement-issued"` · `$["invoice_number"]` = `"INV-882"` · `$["invoiced_minor"]` = `80000`

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-64a0bf5a2ec40dd37d9bc2e474b7aa2d7a6a03565fc81b080553e09df42f12f0"></a>

### 结算开票方按《运费开票申请》向运费支付方开具《运费发票》。发票号码为 INV-881，票面金额为850元。

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `on-time-settlement#invoice` · `on-time-settlement#issued#discover`
- **关联任务** [服务端](tasks.md#implementation-task-a2b6a55680b8c90dc7fab819c57cd39eaf27242cf58172f52535ef7f464b5d6d) · [前端对接](tasks.md#implementation-task-c28d909bb55170f658413ce27d75bb732f26eaddc8493c334ce1907b253228ea) · [HTTP 验收](tasks.md#implementation-task-2f91ad518134b1b6594713ee13e3c62c72bca14af5fc8323ea62d3e84da348c5)
- **输入责任** `invoice_number` · `user` · `string` · 必填
- **输入责任** `invoiced_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/invoice_number` · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-64a0bf5a2ec40dd37d9bc2e474b7aa2d7a6a03565fc81b080553e09df42f12f0--67061b3ed882eab404cf3368a8c646c77ead15c91f600d08be36ff88683b32d8"></a>

#### `on-time-settlement#issued`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `confirmConfirmationInvoice` · `POST /freight-settlements/{contractId}/invoice/confirmation`
- **入口资格** 从 `on-time-settlement#issued#discover` 提供的当前关系 `ev:confirm-invoice` 进入
- **场景前置** `on-time-settlement#invoice` · `on-time-settlement#issued#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **请求示例** `invoice_number` = `"INV-881"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `GET /invoice-confirmations/{invoiceConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-03T06:00:00Z"` · `$["id"]` = `"on-time-settlement-issued"` · `$["invoice_number"]` = `"INV-881"` · `$["invoiced_minor"]` = `85000`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/invoiced_minor` · `HTTP 422` `input.invalid` `/invoice_number` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5"></a>

## [登记平台撮合回执](slices/cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5.json)

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-2dc4557bdccff98b977f307848e97388da820840d143308c631ccbc4fcfa42cc"></a>

### 撮合服务商响应《撮合确认申请》，确认司机接单，并将《平台撮合回执》回传给托运方。回执载明本次派车流水号 dispatch-381。

- **角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **业务前置** `waybill-fulfillment#dispatch`
- **关联任务** [服务端](tasks.md#implementation-task-f348f78f4c9fbe2967625bf0fb5d47da538a9c5d144259843aa36947be106ca0) · [前端对接](tasks.md#implementation-task-907b61afbb6efedba00785e1142a524a502e31bc6fb3cefd63c3e7db40041735) · [HTTP 验收](tasks.md#implementation-task-028362d4c093c3887856174ae1894ce8d6bc45df43e031fa27a20d6a19ef0296)
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **输入责任** `dispatch_id` · `service` · `id` · 禁填 · service-value
- **成功结果** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-2dc4557bdccff98b977f307848e97388da820840d143308c631ccbc4fcfa42cc--84fd759faf1da1a15b6a5065e955047485c854bdcea010e4170939df84f3ef1c"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment#matched`

- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `GET /dispatch-confirmations/{dispatchConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `$["dispatch_id"]` = `"dispatch-381"` · `$["id"]` = `"on-time-settlement-matched"`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-2dc4557bdccff98b977f307848e97388da820840d143308c631ccbc4fcfa42cc--41438a7dead4a89abc4b102086c88e323e1ebfff419a9897c6b6be63321ef2d0"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment#matched`

- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `GET /dispatch-confirmations/{dispatchConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `$["dispatch_id"]` = `"dispatch-381"` · `$["id"]` = `"on-time-settlement-matched"`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-5b3cb36a5773f1cdb72cce073b0add2024212c90f062dfae38a2928b5ddadbaa"></a>

### 撮合服务商响应《撮合确认申请》，确认司机接单，并将《平台撮合回执》回传给托运方。回执载明本次派车流水号 dispatch-381。

- **角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **业务前置** `waybill-fulfillment#dispatch`
- **关联任务** [服务端](tasks.md#implementation-task-f348f78f4c9fbe2967625bf0fb5d47da538a9c5d144259843aa36947be106ca0) · [前端对接](tasks.md#implementation-task-907b61afbb6efedba00785e1142a524a502e31bc6fb3cefd63c3e7db40041735) · [HTTP 验收](tasks.md#implementation-task-028362d4c093c3887856174ae1894ce8d6bc45df43e031fa27a20d6a19ef0296)
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **输入责任** `dispatch_id` · `service` · `id` · 禁填 · service-value
- **成功结果** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-5b3cb36a5773f1cdb72cce073b0add2024212c90f062dfae38a2928b5ddadbaa--3f5ee6721a4465a6a9ac2883fe733be87f93e4f4128239154d2dd97a443716ac"></a>

#### `late-settlement` / `waybill-fulfillment#matched`

- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `GET /dispatch-confirmations/{dispatchConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `$["dispatch_id"]` = `"dispatch-381"` · `$["id"]` = `"on-time-settlement-matched"`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-5b3cb36a5773f1cdb72cce073b0add2024212c90f062dfae38a2928b5ddadbaa--35ad5ecc295695524a06af5280e521cfabd27aa7aed3efaa51c374c50f8457d2"></a>

#### `on-time-settlement` / `waybill-fulfillment#matched`

- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `GET /dispatch-confirmations/{dispatchConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `$["dispatch_id"]` = `"dispatch-381"` · `$["id"]` = `"on-time-settlement-matched"`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-8a7c2e4c5bc82790b64bc5606a6daf5c60fbdb0e57fd9ab5846513a0b432540c"></a>

### 撮合服务商响应《撮合确认申请》，确认司机接单，并将《平台撮合回执》回传给托运方。回执载明本次派车流水号 dispatch-381。

- **角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **业务前置** `waybill-fulfillment#dispatch`
- **关联任务** [服务端](tasks.md#implementation-task-f348f78f4c9fbe2967625bf0fb5d47da538a9c5d144259843aa36947be106ca0) · [前端对接](tasks.md#implementation-task-907b61afbb6efedba00785e1142a524a502e31bc6fb3cefd63c3e7db40041735) · [HTTP 验收](tasks.md#implementation-task-028362d4c093c3887856174ae1894ce8d6bc45df43e031fa27a20d6a19ef0296)
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **输入责任** `dispatch_id` · `service` · `id` · 禁填 · service-value
- **成功结果** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** capability.error · 停止当前操作
- **失败与恢复** capability.error · 停止当前操作
- **失败与恢复** capability.error · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-8a7c2e4c5bc82790b64bc5606a6daf5c60fbdb0e57fd9ab5846513a0b432540c--a92b64157af53b85934d22a9aafaeb66832834751e5986041ddd71956940c09f"></a>

#### `waybill-fulfillment#matched`

- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `GET /dispatch-confirmations/{dispatchConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `$["dispatch_id"]` = `"dispatch-381"` · `$["id"]` = `"on-time-settlement-matched"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 409` `capability.rejected` · `HTTP 502` `capability.rejected` · `HTTP 503` `capability.rejected` · `HTTP 422` `input.forbiddenField` `/confirmed_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-a5f2d68eea989f70fc964bb0b4113cf343444e780a50cf895e602b718f0b436f"></a>

### 撮合服务商响应《撮合确认申请》，确认司机接单，并将《平台撮合回执》回传给托运方。回执载明本次派车流水号 dispatch-381。

- **角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **业务前置** `waybill-fulfillment#dispatch`
- **关联任务** [服务端](tasks.md#implementation-task-f348f78f4c9fbe2967625bf0fb5d47da538a9c5d144259843aa36947be106ca0) · [前端对接](tasks.md#implementation-task-907b61afbb6efedba00785e1142a524a502e31bc6fb3cefd63c3e7db40041735) · [HTTP 验收](tasks.md#implementation-task-028362d4c093c3887856174ae1894ce8d6bc45df43e031fa27a20d6a19ef0296)
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **输入责任** `dispatch_id` · `service` · `id` · 禁填 · service-value
- **成功结果** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-a5f2d68eea989f70fc964bb0b4113cf343444e780a50cf895e602b718f0b436f--dd062477ff1f2e25e67d1bc93e788de90620d8aa0a84bb0ad3b8f82fccd08982"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment#matched`

- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `GET /dispatch-confirmations/{dispatchConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `$["dispatch_id"]` = `"dispatch-381"` · `$["id"]` = `"on-time-settlement-matched"`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-a5f2d68eea989f70fc964bb0b4113cf343444e780a50cf895e602b718f0b436f--97e216bbb09a8e5016c2021d29fcc88d6cac935ddde952220747c4561fe9f83f"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment#matched`

- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `GET /dispatch-confirmations/{dispatchConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `$["dispatch_id"]` = `"dispatch-381"` · `$["id"]` = `"on-time-settlement-matched"`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-a5f2d68eea989f70fc964bb0b4113cf343444e780a50cf895e602b718f0b436f--f5e0927cf5973579894ae3259f521558163644d60058da4d7f7d72a8f126fab7"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment#matched`

- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `GET /dispatch-confirmations/{dispatchConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `$["dispatch_id"]` = `"dispatch-381"` · `$["id"]` = `"on-time-settlement-matched"`

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c"></a>

## [登记运费支付回执](slices/cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c.json)

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-30e782fab878101837ee942a0c714f41e0ce5b28ac8ec8e0a7bfb0f83050ca9d"></a>

### 运费支付方按《运费支付申请》向结算开票方付款，并出具《运费支付回执》。回执确认本次实付800元。

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#bill` · `late-settlement#paid#discover`
- **关联任务** [服务端](tasks.md#implementation-task-72e4bce0eef4f2fcb4c3b1a0f54c3a37c8701351bc860cd6bdc2a32a5835f9df) · [前端对接](tasks.md#implementation-task-155538531a467f112f2c85f4051bf52cb6497abce83c7218953e6c372a765d3e) · [HTTP 验收](tasks.md#implementation-task-6685cda9acc3e5ae9ef13bf997bb5df805551a74ee7ae929b34c00cd48adf32c)
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor`

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-30e782fab878101837ee942a0c714f41e0ce5b28ac8ec8e0a7bfb0f83050ca9d--362ff5d7ac067c66342047a65eada431ab02ae80b4060a6b855deb83310d12a5"></a>

#### `late-settlement#paid`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `confirmConfirmationFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment/confirmation`
- **入口资格** 从 `late-settlement#paid#discover` 提供的当前关系 `ev:confirm-freight-payment` 进入
- **场景前置** `late-settlement#bill` · `late-settlement#paid#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-invoice`
- **详情读取** `GET /freight-payment-confirmations/{freightPaymentConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T14:00:00Z"` · `$["id"]` = `"late-settlement-paid"` · `$["paid_minor"]` = `80000`

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-552092de5ed7c08b5ee3c085da4fbdde409fba4badb658e13b68ef8b32e614b3"></a>

### 运费支付方按《运费支付申请》向结算开票方付款，并出具《运费支付回执》。回执确认本次实付850元。

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `on-time-settlement#bill` · `on-time-settlement#paid#discover`
- **关联任务** [服务端](tasks.md#implementation-task-72e4bce0eef4f2fcb4c3b1a0f54c3a37c8701351bc860cd6bdc2a32a5835f9df) · [前端对接](tasks.md#implementation-task-155538531a467f112f2c85f4051bf52cb6497abce83c7218953e6c372a765d3e) · [HTTP 验收](tasks.md#implementation-task-6685cda9acc3e5ae9ef13bf997bb5df805551a74ee7ae929b34c00cd48adf32c)
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-552092de5ed7c08b5ee3c085da4fbdde409fba4badb658e13b68ef8b32e614b3--916f9c534202af3b14240a06ee3fa4c267de6892fa01fb6db3d6f6e4d69cd8cb"></a>

#### `on-time-settlement#paid`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `confirmConfirmationFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment/confirmation`
- **入口资格** 从 `on-time-settlement#paid#discover` 提供的当前关系 `ev:confirm-freight-payment` 进入
- **场景前置** `on-time-settlement#bill` · `on-time-settlement#paid#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-invoice`
- **详情读取** `GET /freight-payment-confirmations/{freightPaymentConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-03T04:00:00Z"` · `$["id"]` = `"on-time-settlement-paid"` · `$["paid_minor"]` = `85000`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/paid_minor` · `HTTP 409` `state.conflict`

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-d6427f3a4138ecfa699dc2aeacdd5386fdbe45919ed740a31af12e3b603dc893"></a>

### 运费支付方按《运费支付申请》向结算开票方付款，并出具《运费支付回执》。回执确认本次实付800元。

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#bill` · `late-settlement#paid#discover`
- **关联任务** [服务端](tasks.md#implementation-task-72e4bce0eef4f2fcb4c3b1a0f54c3a37c8701351bc860cd6bdc2a32a5835f9df) · [前端对接](tasks.md#implementation-task-155538531a467f112f2c85f4051bf52cb6497abce83c7218953e6c372a765d3e) · [HTTP 验收](tasks.md#implementation-task-6685cda9acc3e5ae9ef13bf997bb5df805551a74ee7ae929b34c00cd48adf32c)
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor`

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-d6427f3a4138ecfa699dc2aeacdd5386fdbe45919ed740a31af12e3b603dc893--855b5491066c87445c52e80f53a7cb87de4b2c9ff177a860adf642d3bb3822dd"></a>

#### `journey-late-delivery-settlement` / `late-settlement#paid`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `confirmConfirmationFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment/confirmation`
- **入口资格** 从 `late-settlement#paid#discover` 提供的当前关系 `ev:confirm-freight-payment` 进入
- **场景前置** `late-settlement#bill` · `late-settlement#paid#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-invoice`
- **详情读取** `GET /freight-payment-confirmations/{freightPaymentConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T14:00:00Z"` · `$["id"]` = `"late-settlement-paid"` · `$["paid_minor"]` = `80000`

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-d6427f3a4138ecfa699dc2aeacdd5386fdbe45919ed740a31af12e3b603dc893--92eaefdab97c633d34f92b9532a6cb6f6d22fb6cd599704e80081ee045c5f1f6"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-settlement#paid`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `confirmConfirmationFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment/confirmation`
- **入口资格** 从 `late-settlement#paid#discover` 提供的当前关系 `ev:confirm-freight-payment` 进入
- **场景前置** `late-settlement#bill` · `late-settlement#paid#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-invoice`
- **详情读取** `GET /freight-payment-confirmations/{freightPaymentConfirmationId}`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T14:00:00Z"` · `$["id"]` = `"late-settlement-paid"` · `$["paid_minor"]` = `80000`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e"></a>

## [发起货源询价单](slices/cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e.json)

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-80b5a2366b159dbcab4713b6dbce8d8c5b172bfd8d1c716d662fc9b80adb883b"></a>

### 托运需求方（托运货主）向承运报价方（承运司机）发布《货源询价单》，询问宁波到杭州的运价。询价有效至8月2日 09:00（UTC）。

- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **关联任务** [服务端](tasks.md#implementation-task-d92df88fe5611392764763525013da7054006d56b0e3fc097a35c1a8b0c59c1d) · [前端对接](tasks.md#implementation-task-7670f8bd2a29f6f6870f23a19d480a4e6d0002fc9bff065c11d0e43de9d2f81a) · [HTTP 验收](tasks.md#implementation-task-ef7daa9b84a39ba7d83e8f33d43fdd2f3a4ae1e8e14073a3cbcd5171c5176255)
- **输入责任** `origin` · `user` · `string` · 必填
- **输入责任** `destination` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-80b5a2366b159dbcab4713b6dbce8d8c5b172bfd8d1c716d662fc9b80adb883b--e5ddbd95061cf4f4619109ab682bb733d43bd63e6a1c3d066bd743382b854c96"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment-freight-matching#post-load`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers`
- **请求示例** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `GET /load-offers/{offerId}`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `$["id"]` = `"on-time-settlement-post-load"` · `$["origin"]` = `"宁波"` · `$["started_at"]` = `"2026-08-01T09:00:00Z"`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-80b5a2366b159dbcab4713b6dbce8d8c5b172bfd8d1c716d662fc9b80adb883b--8056a740a8cf59775f14cb75412a36253edb22636e7d91c334425c0fb5fcd7e2"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment-freight-matching#post-load`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers`
- **请求示例** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `GET /load-offers/{offerId}`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `$["id"]` = `"on-time-settlement-post-load"` · `$["origin"]` = `"宁波"` · `$["started_at"]` = `"2026-08-01T09:00:00Z"`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7"></a>

### 托运需求方（托运货主）向承运报价方（承运司机）发布《货源询价单》，询问宁波到杭州的运价。询价有效至8月2日 09:00（UTC）。

- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **关联任务** [服务端](tasks.md#implementation-task-d92df88fe5611392764763525013da7054006d56b0e3fc097a35c1a8b0c59c1d) · [前端对接](tasks.md#implementation-task-7670f8bd2a29f6f6870f23a19d480a4e6d0002fc9bff065c11d0e43de9d2f81a) · [HTTP 验收](tasks.md#implementation-task-ef7daa9b84a39ba7d83e8f33d43fdd2f3a4ae1e8e14073a3cbcd5171c5176255)
- **输入责任** `origin` · `user` · `string` · 必填
- **输入责任** `destination` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7--3bd3f879c9e3bf8afeb73ee27306ed907c1142a7bf7b6d0efcd77e8c06050c24"></a>

#### `late-settlement` / `waybill-fulfillment-freight-matching#post-load`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers`
- **请求示例** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `GET /load-offers/{offerId}`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `$["id"]` = `"on-time-settlement-post-load"` · `$["origin"]` = `"宁波"` · `$["started_at"]` = `"2026-08-01T09:00:00Z"`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7--1b436b35bb598122ffb36e95b9f8ab83fab486b5538cd155fbbd8a3216d6d31a"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment-freight-matching#post-load`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers`
- **请求示例** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `GET /load-offers/{offerId}`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `$["id"]` = `"on-time-settlement-post-load"` · `$["origin"]` = `"宁波"` · `$["started_at"]` = `"2026-08-01T09:00:00Z"`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7--12d585e559b8333529a980e48c4b377e6dc0fd810e4edc66b04e060f702aff1e"></a>

#### `on-time-settlement` / `waybill-fulfillment-freight-matching#post-load`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers`
- **请求示例** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `GET /load-offers/{offerId}`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `$["id"]` = `"on-time-settlement-post-load"` · `$["origin"]` = `"宁波"` · `$["started_at"]` = `"2026-08-01T09:00:00Z"`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7--82870e85b4902c7b5a1c5f653cc01ff57f4972cebfbda619fa29dce788a66a09"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment-freight-matching#post-load`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers`
- **请求示例** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `GET /load-offers/{offerId}`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `$["id"]` = `"on-time-settlement-post-load"` · `$["origin"]` = `"宁波"` · `$["started_at"]` = `"2026-08-01T09:00:00Z"`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7--56236468a7e1c814fba5b3cbe32f65b202d33ff280cf52e06d7107fe38d5ca82"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment-freight-matching#post-load`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers`
- **请求示例** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `GET /load-offers/{offerId}`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `$["id"]` = `"on-time-settlement-post-load"` · `$["origin"]` = `"宁波"` · `$["started_at"]` = `"2026-08-01T09:00:00Z"`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7--910731a330d9a980236e2a6e6adbcec8b63aea8ea5715edd7772258a1c7b9013"></a>

#### `waybill-fulfillment` / `waybill-fulfillment-freight-matching#post-load`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers`
- **请求示例** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `GET /load-offers/{offerId}`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `$["id"]` = `"on-time-settlement-post-load"` · `$["origin"]` = `"宁波"` · `$["started_at"]` = `"2026-08-01T09:00:00Z"`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-fe83b9a70b29c83bc6a3a6a86818e51842ad7e1986bf4f3cd01f7d04d8fcedb8"></a>

### 托运需求方（托运货主）向承运报价方（承运司机）发布《货源询价单》，询问宁波到杭州的运价。询价有效至8月2日 09:00（UTC）。

- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **关联任务** [服务端](tasks.md#implementation-task-d92df88fe5611392764763525013da7054006d56b0e3fc097a35c1a8b0c59c1d) · [前端对接](tasks.md#implementation-task-7670f8bd2a29f6f6870f23a19d480a4e6d0002fc9bff065c11d0e43de9d2f81a) · [HTTP 验收](tasks.md#implementation-task-ef7daa9b84a39ba7d83e8f33d43fdd2f3a4ae1e8e14073a3cbcd5171c5176255)
- **输入责任** `origin` · `user` · `string` · 必填
- **输入责任** `destination` · `user` · `string` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/destination` · 停止当前操作

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-fe83b9a70b29c83bc6a3a6a86818e51842ad7e1986bf4f3cd01f7d04d8fcedb8--66058f05558530e1eb8684e266ffd0e96725b5aa79a5088728107cf9f76ba38b"></a>

#### `waybill-fulfillment-freight-matching#post-load`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers`
- **请求示例** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `GET /load-offers/{offerId}`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `$["id"]` = `"on-time-settlement-post-load"` · `$["origin"]` = `"宁波"` · `$["started_at"]` = `"2026-08-01T09:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/destination`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-fe83b9a70b29c83bc6a3a6a86818e51842ad7e1986bf4f3cd01f7d04d8fcedb8--925b1b095f727d4e75b3cf13f0745a22ddc657a96aed999c84526e39dde04645"></a>

#### `read.context-freight-matching-0fab5e287552` / `waybill-fulfillment-freight-matching#post-load`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers`
- **请求示例** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `GET /load-offers/{offerId}`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `$["id"]` = `"on-time-settlement-post-load"` · `$["origin"]` = `"宁波"` · `$["started_at"]` = `"2026-08-01T09:00:00Z"`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee"></a>

## [提交司机运费报价，回应货源询价单](slices/cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee.json)

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-1246728b5d0c7f206199d9132ff489f3f00ec726b6adc93707567f3068a2b939"></a>

### 承运报价方就《货源询价单》向托运需求方报价，基础运费800元，装卸附加费50元。承诺送达时间为8月3日 09:00（UTC），这份《司机运费报价》有效至8月1日 22:00（UTC）。

- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **关联任务** [服务端](tasks.md#implementation-task-18fe818be430df4752eef9e92a4559f3b53c038861027db314dbee9b82f0c5e2) · [前端对接](tasks.md#implementation-task-67f645e0a528da107e0df58898e972fdb7d8da7ba47f9fc399756365cf351a27) · [HTTP 验收](tasks.md#implementation-task-1063a569a8b0b7fd7da84fa5cd2aa23a13c50e3afba9e6ef36fe6d4ce2ebb8d4)
- **输入责任** `base_minor` · `user` · `int` · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-1246728b5d0c7f206199d9132ff489f3f00ec726b6adc93707567f3068a2b939--9bfef8f8acad32b7bb5e35154a2f1c4cd5dc7f3041882dbc4198cbf8afff4ee1"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment-freight-matching#quote`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **请求示例** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `GET /freight-quotes/{freightQuoteId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `$["id"]` = `"on-time-settlement-quote"` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-1246728b5d0c7f206199d9132ff489f3f00ec726b6adc93707567f3068a2b939--3e244a24bed597583a85329db7bdcd6a81bab274f25e8c321dbc23b93371a969"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment-freight-matching#quote`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `journey-late-delivery-settlement_capture_1_0`
- **请求示例** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `GET /freight-quotes/{freightQuoteId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `$["id"]` = `"on-time-settlement-quote"` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-9c0c364d19b4bd73aa68ff3a8fdb0772f942b82ee2bd0a1bb0837a0a75661ecd"></a>

### 承运报价方就《货源询价单》向托运需求方报价，基础运费800元，装卸附加费50元。承诺送达时间为8月3日 09:00（UTC），这份《司机运费报价》有效至8月1日 22:00（UTC）。

- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **关联任务** [服务端](tasks.md#implementation-task-18fe818be430df4752eef9e92a4559f3b53c038861027db314dbee9b82f0c5e2) · [前端对接](tasks.md#implementation-task-67f645e0a528da107e0df58898e972fdb7d8da7ba47f9fc399756365cf351a27) · [HTTP 验收](tasks.md#implementation-task-1063a569a8b0b7fd7da84fa5cd2aa23a13c50e3afba9e6ef36fe6d4ce2ebb8d4)
- **输入责任** `base_minor` · `user` · `int` · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/base_minor` · 停止当前操作

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-9c0c364d19b4bd73aa68ff3a8fdb0772f942b82ee2bd0a1bb0837a0a75661ecd--deda595dc809ec89806b90d09f3b3b7ba59502a0f8efed038e668192411066bd"></a>

#### `waybill-fulfillment-freight-matching#quote`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **请求示例** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `GET /freight-quotes/{freightQuoteId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `$["id"]` = `"on-time-settlement-quote"` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `$["surcharge_minor"]` = `5000`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 422` `input.invalid` `/base_minor`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-9c0c364d19b4bd73aa68ff3a8fdb0772f942b82ee2bd0a1bb0837a0a75661ecd--e50e0cefa549d7aa98540879591702676fdb0b820412ce5c82d152d75a64fd74"></a>

#### `read.context-freight-matching-0fab5e287552` / `waybill-fulfillment-freight-matching#quote`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `waybill-fulfillment-freight-matching_capture_1_0`
- **请求示例** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `GET /freight-quotes/{freightQuoteId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `$["id"]` = `"on-time-settlement-quote"` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1"></a>

### 承运报价方就《货源询价单》向托运需求方报价，基础运费800元，装卸附加费50元。承诺送达时间为8月3日 09:00（UTC），这份《司机运费报价》有效至8月1日 22:00（UTC）。

- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **关联任务** [服务端](tasks.md#implementation-task-18fe818be430df4752eef9e92a4559f3b53c038861027db314dbee9b82f0c5e2) · [前端对接](tasks.md#implementation-task-67f645e0a528da107e0df58898e972fdb7d8da7ba47f9fc399756365cf351a27) · [HTTP 验收](tasks.md#implementation-task-1063a569a8b0b7fd7da84fa5cd2aa23a13c50e3afba9e6ef36fe6d4ce2ebb8d4)
- **输入责任** `base_minor` · `user` · `int` · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1--ee750c32a96d38b359ffb7c25e462dc253d9b6ff1f8528fdb95abde16e9430a8"></a>

#### `late-settlement` / `waybill-fulfillment-freight-matching#quote`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **请求示例** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `GET /freight-quotes/{freightQuoteId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `$["id"]` = `"on-time-settlement-quote"` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1--81c9e474717d5e0f2aa4be9b03ef15f7172b30512920978c078a59aed5cd2430"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment-freight-matching#quote`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **请求示例** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `GET /freight-quotes/{freightQuoteId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `$["id"]` = `"on-time-settlement-quote"` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1--22fd3966ec45dc12cc08e1f6a30b27201e7ea69b2605f7b5bb666f15a8c5b53c"></a>

#### `on-time-settlement` / `waybill-fulfillment-freight-matching#quote`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **请求示例** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `GET /freight-quotes/{freightQuoteId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `$["id"]` = `"on-time-settlement-quote"` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1--93a316d58ec109c442bc38bfbc1c53865573f6aff43cbb8a30ff9b60b926ac31"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment-freight-matching#quote`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `late-waybill-fulfillment_capture_1_0`
- **请求示例** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `GET /freight-quotes/{freightQuoteId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `$["id"]` = `"on-time-settlement-quote"` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1--34e9989dfefc9cdf1309e632f6b85d01dfccdd27faaaaaed02df8b2ddaf0b48c"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment-freight-matching#quote`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `late-waybill-fulfillment_capture_1_0`
- **请求示例** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `GET /freight-quotes/{freightQuoteId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `$["id"]` = `"on-time-settlement-quote"` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1--e8d4279798859c36af239d642f7c1eb6c5228e36bf75bf18a84661b203daa0e6"></a>

#### `waybill-fulfillment` / `waybill-fulfillment-freight-matching#quote`

- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **请求示例** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `GET /freight-quotes/{freightQuoteId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `$["id"]` = `"on-time-settlement-quote"` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0"></a>

## [发起卸货送达申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0.json)

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-389cd51237a0122293637c486993e0a5434fb8774e9105b597879e9b95cee113"></a>

### 托运方凭《装货打卡凭证》向承运方提交《卸货送达申请》。这票货物须在8月3日 09:00（UTC）前送达卸货。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **关联任务** [服务端](tasks.md#implementation-task-90bd3a9b395ca8e3355cb1a0c5ba88154e02d975cdf7466404bd297d68d657bd) · [前端对接](tasks.md#implementation-task-e759632e0e788711ec3e3716dacabaaf3bc61fa4cf3192e957409b9c0cbdcbd5) · [HTTP 验收](tasks.md#implementation-task-c9dc7e4f5df149cf021427a3cf4d54a6f8432463a5c89a40fce3f8ce9992df68)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `00b1db17-3200-570d-b681-29c7953cbfb9` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-389cd51237a0122293637c486993e0a5434fb8774e9105b597879e9b95cee113--ec728a0ddbbf9502c93d2764a6def539b4eb160c5d73c8073c3f624ce89f0879"></a>

#### `waybill-fulfillment#unload`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `GET /unloading-requests/{unloadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `$["id"]` = `"on-time-settlement-unload"` · `$["started_at"]` = `"2026-08-01T15:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-47a70008a6fa4463a3faa67a9f227e96f2f760794904041e61c115848d336f31"></a>

### 托运方凭《装货打卡凭证》向承运方提交《卸货送达申请》。这票货物须在8月3日 09:00（UTC）前送达卸货。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **关联任务** [服务端](tasks.md#implementation-task-90bd3a9b395ca8e3355cb1a0c5ba88154e02d975cdf7466404bd297d68d657bd) · [前端对接](tasks.md#implementation-task-e759632e0e788711ec3e3716dacabaaf3bc61fa4cf3192e957409b9c0cbdcbd5) · [HTTP 验收](tasks.md#implementation-task-c9dc7e4f5df149cf021427a3cf4d54a6f8432463a5c89a40fce3f8ce9992df68)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `00b1db17-3200-570d-b681-29c7953cbfb9` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-47a70008a6fa4463a3faa67a9f227e96f2f760794904041e61c115848d336f31--2629926527843a0938f9593018dfc6fa1d267012454511231580bbf19176d793"></a>

#### `late-settlement` / `waybill-fulfillment#unload`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `GET /unloading-requests/{unloadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `$["id"]` = `"on-time-settlement-unload"` · `$["started_at"]` = `"2026-08-01T15:00:00Z"`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-47a70008a6fa4463a3faa67a9f227e96f2f760794904041e61c115848d336f31--6b0f53ed588c108392a0449d0f2bbafe3802e22c72f23a7e0d6ebb45b8cfd0b2"></a>

#### `on-time-settlement` / `waybill-fulfillment#unload`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `GET /unloading-requests/{unloadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `$["id"]` = `"on-time-settlement-unload"` · `$["started_at"]` = `"2026-08-01T15:00:00Z"`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-988b9fb9f19e0ab734d93b82cb43e5632b7f0432f4cfe16ba872dcb35b1f658b"></a>

### 托运方凭《装货打卡凭证》向承运方提交《卸货送达申请》。这票货物须在8月3日 09:00（UTC）前送达卸货。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **关联任务** [服务端](tasks.md#implementation-task-90bd3a9b395ca8e3355cb1a0c5ba88154e02d975cdf7466404bd297d68d657bd) · [前端对接](tasks.md#implementation-task-e759632e0e788711ec3e3716dacabaaf3bc61fa4cf3192e957409b9c0cbdcbd5) · [HTTP 验收](tasks.md#implementation-task-c9dc7e4f5df149cf021427a3cf4d54a6f8432463a5c89a40fce3f8ce9992df68)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `00b1db17-3200-570d-b681-29c7953cbfb9` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-988b9fb9f19e0ab734d93b82cb43e5632b7f0432f4cfe16ba872dcb35b1f658b--8150706ce1736ebf72510587eb04a81eb6c68ad44c30a271f560e872f7f33226"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment#unload`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `GET /unloading-requests/{unloadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `$["id"]` = `"on-time-settlement-unload"` · `$["started_at"]` = `"2026-08-01T15:00:00Z"`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-988b9fb9f19e0ab734d93b82cb43e5632b7f0432f4cfe16ba872dcb35b1f658b--2fd05e0d7bad17f00f93617834b72939b649e565d1b7c51db38c8da7a00754c3"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment#unload`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `GET /unloading-requests/{unloadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `$["id"]` = `"on-time-settlement-unload"` · `$["started_at"]` = `"2026-08-01T15:00:00Z"`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-988b9fb9f19e0ab734d93b82cb43e5632b7f0432f4cfe16ba872dcb35b1f658b--980df003f7177821ee02394c20f9b92ca67fa9ff29b6a4cf7d015862da572c92"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment#unload`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `GET /unloading-requests/{unloadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `$["id"]` = `"on-time-settlement-unload"` · `$["started_at"]` = `"2026-08-01T15:00:00Z"`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-cba2442a99f4a781af3a8c755450e4447d8446ca6bff234173c92d0fc0a60a91"></a>

### 托运方凭《装货打卡凭证》向承运方提交《卸货送达申请》。这票货物须在8月3日 09:00（UTC）前送达卸货。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **关联任务** [服务端](tasks.md#implementation-task-90bd3a9b395ca8e3355cb1a0c5ba88154e02d975cdf7466404bd297d68d657bd) · [前端对接](tasks.md#implementation-task-e759632e0e788711ec3e3716dacabaaf3bc61fa4cf3192e957409b9c0cbdcbd5) · [HTTP 验收](tasks.md#implementation-task-c9dc7e4f5df149cf021427a3cf4d54a6f8432463a5c89a40fce3f8ce9992df68)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `00b1db17-3200-570d-b681-29c7953cbfb9` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-cba2442a99f4a781af3a8c755450e4447d8446ca6bff234173c92d0fc0a60a91--b685c508b3a4c0c3a1dac20dadb1cbd7a47aa09383d059b7b0b42b6945710ca4"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment#unload`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `GET /unloading-requests/{unloadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `$["id"]` = `"on-time-settlement-unload"` · `$["started_at"]` = `"2026-08-01T15:00:00Z"`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-cba2442a99f4a781af3a8c755450e4447d8446ca6bff234173c92d0fc0a60a91--588c80dc7b863d288324ecfe65c2e94971a5ec57c639e286694b5c0a140339a7"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment#unload`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `GET /unloading-requests/{unloadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `$["id"]` = `"on-time-settlement-unload"` · `$["started_at"]` = `"2026-08-01T15:00:00Z"`

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab"></a>

## [发起运费支付申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab.json)

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-6d25f364d3955f38857c89bc269e555cfabfb337a0f17fba731666b480d717fc"></a>

### 结算开票方按《运费结算单》向运费支付方发出《运费支付申请》，请付850元。付款申请有效至8月4日 03:00（UTC）。

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `on-time-settlement#settle` · `on-time-settlement#bill#discover`
- **关联任务** [服务端](tasks.md#implementation-task-e72c207a9eee5d75484ff63b7b08a796d847689677d800d50ee5f19808f23684) · [前端对接](tasks.md#implementation-task-2e4702ca9ff6ffb98da5cb8749b1216d1f9c73598a715ef58340f355f41ce0f5) · [HTTP 验收](tasks.md#implementation-task-2a526bae989154041e839ef874dd70e9d0564dfbcec7b3b56a4abac181eaa7c2)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `107e3743-f9cc-5238-808b-121c32be78f7` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-6d25f364d3955f38857c89bc269e555cfabfb337a0f17fba731666b480d717fc--3eeabc0c6d16dbd027a082b088b977366c1acf208ba797c40623202bb1c9a3a1"></a>

#### `on-time-settlement#bill`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `requestRequestFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment`
- **入口资格** 从 `on-time-settlement#bill#discover` 提供的当前关系 `ev:request-freight-payment` 进入
- **场景前置** `on-time-settlement#settle` · `on-time-settlement#bill#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-freight-payment`
- **详情读取** `GET /freight-payment-requests/{freightPaymentRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-04T03:00:00Z"` · `$["id"]` = `"on-time-settlement-bill"` · `$["started_at"]` = `"2026-08-03T03:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-8dccecec1a75ff21db97b1d2e02f8127d0063a7f1cfbd355cf12e944d1e92ed2"></a>

### 结算开票方按《运费结算单》向运费支付方发出《运费支付申请》，请付800元。付款申请有效至8月5日 13:00（UTC）。

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle` · `late-settlement#bill#discover`
- **关联任务** [服务端](tasks.md#implementation-task-e72c207a9eee5d75484ff63b7b08a796d847689677d800d50ee5f19808f23684) · [前端对接](tasks.md#implementation-task-2e4702ca9ff6ffb98da5cb8749b1216d1f9c73598a715ef58340f355f41ce0f5) · [HTTP 验收](tasks.md#implementation-task-2a526bae989154041e839ef874dd70e9d0564dfbcec7b3b56a4abac181eaa7c2)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `107e3743-f9cc-5238-808b-121c32be78f7` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at`

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-8dccecec1a75ff21db97b1d2e02f8127d0063a7f1cfbd355cf12e944d1e92ed2--f1e294c66b6a534190e38a96648c32a260bc10fd22c21f805af5bd1cd361e603"></a>

#### `late-settlement#bill`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `requestRequestFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment`
- **入口资格** 从 `late-settlement#bill#discover` 提供的当前关系 `ev:request-freight-payment` 进入
- **场景前置** `late-settlement#settle` · `late-settlement#bill#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-freight-payment`
- **详情读取** `GET /freight-payment-requests/{freightPaymentRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T13:00:00Z"` · `$["id"]` = `"late-settlement-bill"` · `$["started_at"]` = `"2026-08-04T13:00:00Z"`

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-a35772b04d1c5dcb67da07758b863dc092064415259cdbefe332438abaaf6820"></a>

### 结算开票方按《运费结算单》向运费支付方发出《运费支付申请》，请付800元。付款申请有效至8月5日 13:00（UTC）。

- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle` · `late-settlement#bill#discover`
- **关联任务** [服务端](tasks.md#implementation-task-e72c207a9eee5d75484ff63b7b08a796d847689677d800d50ee5f19808f23684) · [前端对接](tasks.md#implementation-task-2e4702ca9ff6ffb98da5cb8749b1216d1f9c73598a715ef58340f355f41ce0f5) · [HTTP 验收](tasks.md#implementation-task-2a526bae989154041e839ef874dd70e9d0564dfbcec7b3b56a4abac181eaa7c2)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `107e3743-f9cc-5238-808b-121c32be78f7` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at`

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-a35772b04d1c5dcb67da07758b863dc092064415259cdbefe332438abaaf6820--509d73e2d6b2203471852a1beffb6392ac83b5ebc20f560fa13fb9a7ffbca8b7"></a>

#### `journey-late-delivery-settlement` / `late-settlement#bill`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `requestRequestFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment`
- **入口资格** 从 `late-settlement#bill#discover` 提供的当前关系 `ev:request-freight-payment` 进入
- **场景前置** `late-settlement#settle` · `late-settlement#bill#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-freight-payment`
- **详情读取** `GET /freight-payment-requests/{freightPaymentRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T13:00:00Z"` · `$["id"]` = `"late-settlement-bill"` · `$["started_at"]` = `"2026-08-04T13:00:00Z"`

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-a35772b04d1c5dcb67da07758b863dc092064415259cdbefe332438abaaf6820--a40ad8d0a639794a44b2c554c91dc12d33035aac483512eef2e6a2e2eb5b65ea"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-settlement#bill`

- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `requestRequestFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment`
- **入口资格** 从 `late-settlement#bill#discover` 提供的当前关系 `ev:request-freight-payment` 进入
- **场景前置** `late-settlement#settle` · `late-settlement#bill#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-freight-payment`
- **详情读取** `GET /freight-payment-requests/{freightPaymentRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T13:00:00Z"` · `$["id"]` = `"late-settlement-bill"` · `$["started_at"]` = `"2026-08-04T13:00:00Z"`

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123"></a>

## [发起运费开票申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123.json)

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-1cc9587309d13b1219a19d65d1485bc669c58aef475c841789acdedbc3d40da8"></a>

### 运费支付方凭《运费支付回执》向结算开票方提交《运费开票申请》，请按实付的850元开票。申请有效至8月5日 05:00（UTC）。

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `on-time-settlement#paid`
- **关联任务** [服务端](tasks.md#implementation-task-461e19c83579e7488b68fbf67af96e7ae69f2387a8258645e57af23860334103) · [前端对接](tasks.md#implementation-task-04ed94a6d95acabf97c2bb34fcf66c95aff57c19779889aba3c7c6d246901701) · [HTTP 验收](tasks.md#implementation-task-aa284673d758640dda5da10061db35c4f82112826dcb29c32d6bafe989fcdf4f)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-1cc9587309d13b1219a19d65d1485bc669c58aef475c841789acdedbc3d40da8--bbb9fa002d3594f66fdaa5c3c849bf0e0dfd01a20b1a7c89344462982f1c3e61"></a>

#### `on-time-settlement#invoice`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `requestRequestInvoice` · `POST /freight-settlements/{contractId}/invoice`
- **入口资格** 从 `on-time-settlement#paid` 提供的当前关系 `ev:request-invoice` 进入
- **场景前置** `on-time-settlement#paid`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-invoice`
- **详情读取** `GET /invoice-requests/{invoiceRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T05:00:00Z"` · `$["id"]` = `"on-time-settlement-invoice"` · `$["started_at"]` = `"2026-08-03T05:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-647db4584f23f9f615cd4776f661d73d153ad60d25b13c981bb18d33d577b91e"></a>

### 运费支付方凭《运费支付回执》向结算开票方提交《运费开票申请》，请按实付的800元开票。申请有效至8月6日 15:00（UTC）。

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#paid`
- **关联任务** [服务端](tasks.md#implementation-task-461e19c83579e7488b68fbf67af96e7ae69f2387a8258645e57af23860334103) · [前端对接](tasks.md#implementation-task-04ed94a6d95acabf97c2bb34fcf66c95aff57c19779889aba3c7c6d246901701) · [HTTP 验收](tasks.md#implementation-task-aa284673d758640dda5da10061db35c4f82112826dcb29c32d6bafe989fcdf4f)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at`

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-647db4584f23f9f615cd4776f661d73d153ad60d25b13c981bb18d33d577b91e--823442759a57b6e0c88fe071b5a96475b0864c4bdfa52e8f23a6b5be669f66f9"></a>

#### `journey-late-delivery-settlement` / `late-settlement#invoice`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `requestRequestInvoice` · `POST /freight-settlements/{contractId}/invoice`
- **入口资格** 从 `late-settlement#paid` 提供的当前关系 `ev:request-invoice` 进入
- **场景前置** `late-settlement#paid`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-invoice`
- **详情读取** `GET /invoice-requests/{invoiceRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-06T15:00:00Z"` · `$["id"]` = `"late-settlement-invoice"` · `$["started_at"]` = `"2026-08-04T15:00:00Z"`

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-647db4584f23f9f615cd4776f661d73d153ad60d25b13c981bb18d33d577b91e--558169f60958c7f06bbfa6229e25aeb1be5524d08becfa9118b99ef79a8016c7"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-settlement#invoice`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `requestRequestInvoice` · `POST /freight-settlements/{contractId}/invoice`
- **入口资格** 从 `late-settlement#paid` 提供的当前关系 `ev:request-invoice` 进入
- **场景前置** `late-settlement#paid`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-invoice`
- **详情读取** `GET /invoice-requests/{invoiceRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-06T15:00:00Z"` · `$["id"]` = `"late-settlement-invoice"` · `$["started_at"]` = `"2026-08-04T15:00:00Z"`

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-64af69c5713836349a8b39d25dcc41c6defd84ae91776f3aedda190be7661f2d"></a>

### 运费支付方凭《运费支付回执》向结算开票方提交《运费开票申请》，请按实付的800元开票。申请有效至8月6日 15:00（UTC）。

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#paid`
- **关联任务** [服务端](tasks.md#implementation-task-461e19c83579e7488b68fbf67af96e7ae69f2387a8258645e57af23860334103) · [前端对接](tasks.md#implementation-task-04ed94a6d95acabf97c2bb34fcf66c95aff57c19779889aba3c7c6d246901701) · [HTTP 验收](tasks.md#implementation-task-aa284673d758640dda5da10061db35c4f82112826dcb29c32d6bafe989fcdf4f)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at`

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-64af69c5713836349a8b39d25dcc41c6defd84ae91776f3aedda190be7661f2d--15c49450f688e055bd2300115294c4f2da95b118e719564c747e2245afc94565"></a>

#### `late-settlement#invoice`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `requestRequestInvoice` · `POST /freight-settlements/{contractId}/invoice`
- **入口资格** 从 `late-settlement#paid` 提供的当前关系 `ev:request-invoice` 进入
- **场景前置** `late-settlement#paid`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-invoice`
- **详情读取** `GET /invoice-requests/{invoiceRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-06T15:00:00Z"` · `$["id"]` = `"late-settlement-invoice"` · `$["started_at"]` = `"2026-08-04T15:00:00Z"`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a"></a>

## [发起撮合确认申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a.json)

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-0c5e2bcb816ed965ce32ac204536c6a1476bc20b27d0a573b8193769e3b402d5"></a>

### 托运方凭《货物运单》向承运方提交《撮合确认申请》，请核实司机接单情况。申请有效至8月2日 12:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **关联任务** [服务端](tasks.md#implementation-task-f1ce51061e36bc532a1866fc2f741e20c6e339801e3a6a5c3909e708d6a86b44) · [前端对接](tasks.md#implementation-task-d1b9275fa96439be87846c69f998ae49d8f5dd51bdca47760a0052c67116627b) · [HTTP 验收](tasks.md#implementation-task-ee40cca6c267b6549627a3490000f735f342efb71f32046d28e4bd03b172c342)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `b825defb-c148-50ee-b88f-1ecc27c0f465` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-0c5e2bcb816ed965ce32ac204536c6a1476bc20b27d0a573b8193769e3b402d5--242359f216fd59b674695c9789770a700df264a56741a7c039e1db761cb68e6d"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment#dispatch`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `GET /dispatch-requests/{dispatchRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `$["id"]` = `"on-time-settlement-dispatch"` · `$["started_at"]` = `"2026-08-01T12:00:00Z"`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-0c5e2bcb816ed965ce32ac204536c6a1476bc20b27d0a573b8193769e3b402d5--942e8ba96e137f5fcd22414bbd3b11a55733c283be15b3eafd6ef2eb0d6bd034"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment#dispatch`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `GET /dispatch-requests/{dispatchRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `$["id"]` = `"on-time-settlement-dispatch"` · `$["started_at"]` = `"2026-08-01T12:00:00Z"`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-63335190a3b3d2437b060d48dc6fa6e7ffd2933f153312ca215c519d1cf9b8a1"></a>

### 托运方凭《货物运单》向承运方提交《撮合确认申请》，请核实司机接单情况。申请有效至8月2日 12:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **关联任务** [服务端](tasks.md#implementation-task-f1ce51061e36bc532a1866fc2f741e20c6e339801e3a6a5c3909e708d6a86b44) · [前端对接](tasks.md#implementation-task-d1b9275fa96439be87846c69f998ae49d8f5dd51bdca47760a0052c67116627b) · [HTTP 验收](tasks.md#implementation-task-ee40cca6c267b6549627a3490000f735f342efb71f32046d28e4bd03b172c342)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `b825defb-c148-50ee-b88f-1ecc27c0f465` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-63335190a3b3d2437b060d48dc6fa6e7ffd2933f153312ca215c519d1cf9b8a1--b05d46c2cf1a4e7bf1077e587d1e00804da2764bf9f4cf389673124a039f0697"></a>

#### `late-settlement` / `waybill-fulfillment#dispatch`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `GET /dispatch-requests/{dispatchRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `$["id"]` = `"on-time-settlement-dispatch"` · `$["started_at"]` = `"2026-08-01T12:00:00Z"`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-63335190a3b3d2437b060d48dc6fa6e7ffd2933f153312ca215c519d1cf9b8a1--3e552551cf9fcbd158b2c75ca3190a03aa2aa53a6bbaa1ba6f323e5b8cceae06"></a>

#### `on-time-settlement` / `waybill-fulfillment#dispatch`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `GET /dispatch-requests/{dispatchRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `$["id"]` = `"on-time-settlement-dispatch"` · `$["started_at"]` = `"2026-08-01T12:00:00Z"`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-71fbfbb76e1da3f2066741219857976813ec5de364470bf124126699adf50d91"></a>

### 托运方凭《货物运单》向承运方提交《撮合确认申请》，请核实司机接单情况。申请有效至8月2日 12:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **关联任务** [服务端](tasks.md#implementation-task-f1ce51061e36bc532a1866fc2f741e20c6e339801e3a6a5c3909e708d6a86b44) · [前端对接](tasks.md#implementation-task-d1b9275fa96439be87846c69f998ae49d8f5dd51bdca47760a0052c67116627b) · [HTTP 验收](tasks.md#implementation-task-ee40cca6c267b6549627a3490000f735f342efb71f32046d28e4bd03b172c342)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `b825defb-c148-50ee-b88f-1ecc27c0f465` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-71fbfbb76e1da3f2066741219857976813ec5de364470bf124126699adf50d91--d6b0091f6b1bbc00e12506bbffc58934285dbaac3dc73f4145215031e4160eb2"></a>

#### `waybill-fulfillment#dispatch`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `GET /dispatch-requests/{dispatchRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `$["id"]` = `"on-time-settlement-dispatch"` · `$["started_at"]` = `"2026-08-01T12:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-cad5d0fa93a29ce093705ad3235cd217096a27b4bb4f77cbef9ad08ce426f49b"></a>

### 托运方凭《货物运单》向承运方提交《撮合确认申请》，请核实司机接单情况。申请有效至8月2日 12:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **关联任务** [服务端](tasks.md#implementation-task-f1ce51061e36bc532a1866fc2f741e20c6e339801e3a6a5c3909e708d6a86b44) · [前端对接](tasks.md#implementation-task-d1b9275fa96439be87846c69f998ae49d8f5dd51bdca47760a0052c67116627b) · [HTTP 验收](tasks.md#implementation-task-ee40cca6c267b6549627a3490000f735f342efb71f32046d28e4bd03b172c342)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `b825defb-c148-50ee-b88f-1ecc27c0f465` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-cad5d0fa93a29ce093705ad3235cd217096a27b4bb4f77cbef9ad08ce426f49b--73643761fcc1d9f454dbc09d5384741048e3a6cafc4751eb76461470e9ca837d"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment#dispatch`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `GET /dispatch-requests/{dispatchRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `$["id"]` = `"on-time-settlement-dispatch"` · `$["started_at"]` = `"2026-08-01T12:00:00Z"`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-cad5d0fa93a29ce093705ad3235cd217096a27b4bb4f77cbef9ad08ce426f49b--7180e6a2c0a96ee6249b6e5955d1703dc2e6d25133e4342552125b62a35758a3"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment#dispatch`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `GET /dispatch-requests/{dispatchRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `$["id"]` = `"on-time-settlement-dispatch"` · `$["started_at"]` = `"2026-08-01T12:00:00Z"`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-cad5d0fa93a29ce093705ad3235cd217096a27b4bb4f77cbef9ad08ce426f49b--7eb61c3ba7f98edf50655deb51cf8a7449067e8539903eda53e5e9f04dd6043e"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment#dispatch`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `GET /dispatch-requests/{dispatchRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `$["id"]` = `"on-time-settlement-dispatch"` · `$["started_at"]` = `"2026-08-01T12:00:00Z"`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23"></a>

## [发起装货申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23.json)

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-5d78c41aac62cdd02f8a3ce0bfcb5623d4d0d8e94d46e838270a3dc8268299d2"></a>

### 托运方凭《平台撮合回执》向承运方发出《装货申请》，安排司机装货。申请截止时间为8月2日 13:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **关联任务** [服务端](tasks.md#implementation-task-76df1ab23efd1208287f1a7544f21173450d9d302193b2b839c3cd80fe6efbf7) · [前端对接](tasks.md#implementation-task-62257a3991bad1d33f24ac23befaed414c38d38d941c145d58b546c094cc66fc) · [HTTP 验收](tasks.md#implementation-task-1ba731d9fb7236af84585b03cef035b590df544cd65679586f1c05e77de26f5a)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-5d78c41aac62cdd02f8a3ce0bfcb5623d4d0d8e94d46e838270a3dc8268299d2--0f2b5de8cfe250fa59dc03858bbbc82e68dcfbb509eb036369569f5716fd7da2"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment#load`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `GET /loading-requests/{loadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `$["id"]` = `"on-time-settlement-load"` · `$["started_at"]` = `"2026-08-01T13:00:00Z"`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-5d78c41aac62cdd02f8a3ce0bfcb5623d4d0d8e94d46e838270a3dc8268299d2--ac68a501cf1e321e9603da4e633b716f21c070c52dfe5a39c5267d611a7d6d46"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment#load`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `GET /loading-requests/{loadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `$["id"]` = `"on-time-settlement-load"` · `$["started_at"]` = `"2026-08-01T13:00:00Z"`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-5d78c41aac62cdd02f8a3ce0bfcb5623d4d0d8e94d46e838270a3dc8268299d2--db909d84f5d698c8cfecf52174e3dde6d9c502a7341c5bbe60e8419db85ee0c1"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment#load`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `GET /loading-requests/{loadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `$["id"]` = `"on-time-settlement-load"` · `$["started_at"]` = `"2026-08-01T13:00:00Z"`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-795a8fd5585e773a9592bc4c638ecbc959760d0a491c1e76cff0d1a6de7e3f42"></a>

### 托运方凭《平台撮合回执》向承运方发出《装货申请》，安排司机装货。申请截止时间为8月2日 13:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **关联任务** [服务端](tasks.md#implementation-task-76df1ab23efd1208287f1a7544f21173450d9d302193b2b839c3cd80fe6efbf7) · [前端对接](tasks.md#implementation-task-62257a3991bad1d33f24ac23befaed414c38d38d941c145d58b546c094cc66fc) · [HTTP 验收](tasks.md#implementation-task-1ba731d9fb7236af84585b03cef035b590df544cd65679586f1c05e77de26f5a)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-795a8fd5585e773a9592bc4c638ecbc959760d0a491c1e76cff0d1a6de7e3f42--d6df544a48657c4f5d389b181004566df1c1a1f432b958644db7217593effb72"></a>

#### `waybill-fulfillment#load`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `GET /loading-requests/{loadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `$["id"]` = `"on-time-settlement-load"` · `$["started_at"]` = `"2026-08-01T13:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-ace2db4e0a851a13039fe26a5814f614a5ca3545dd933361a1159d8071d6219d"></a>

### 托运方凭《平台撮合回执》向承运方发出《装货申请》，安排司机装货。申请截止时间为8月2日 13:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **关联任务** [服务端](tasks.md#implementation-task-76df1ab23efd1208287f1a7544f21173450d9d302193b2b839c3cd80fe6efbf7) · [前端对接](tasks.md#implementation-task-62257a3991bad1d33f24ac23befaed414c38d38d941c145d58b546c094cc66fc) · [HTTP 验收](tasks.md#implementation-task-1ba731d9fb7236af84585b03cef035b590df544cd65679586f1c05e77de26f5a)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-ace2db4e0a851a13039fe26a5814f614a5ca3545dd933361a1159d8071d6219d--571c65f8023e3f47a69374a698a94e1d8555807c60047bac4c846320ef9bee56"></a>

#### `late-settlement` / `waybill-fulfillment#load`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `GET /loading-requests/{loadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `$["id"]` = `"on-time-settlement-load"` · `$["started_at"]` = `"2026-08-01T13:00:00Z"`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-ace2db4e0a851a13039fe26a5814f614a5ca3545dd933361a1159d8071d6219d--9c3a380aab6805364e1d10e13257ff79520de24f687e62110e975ad820360075"></a>

#### `on-time-settlement` / `waybill-fulfillment#load`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `GET /loading-requests/{loadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `$["id"]` = `"on-time-settlement-load"` · `$["started_at"]` = `"2026-08-01T13:00:00Z"`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-ca46e7270db25ce9d8a86dda84ef2e4b5765cad8fadfe992a4b2bc300c4a9d2a"></a>

### 托运方凭《平台撮合回执》向承运方发出《装货申请》，安排司机装货。申请截止时间为8月2日 13:00（UTC）。

- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **关联任务** [服务端](tasks.md#implementation-task-76df1ab23efd1208287f1a7544f21173450d9d302193b2b839c3cd80fe6efbf7) · [前端对接](tasks.md#implementation-task-62257a3991bad1d33f24ac23befaed414c38d38d941c145d58b546c094cc66fc) · [HTTP 验收](tasks.md#implementation-task-1ba731d9fb7236af84585b03cef035b590df544cd65679586f1c05e77de26f5a)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-ca46e7270db25ce9d8a86dda84ef2e4b5765cad8fadfe992a4b2bc300c4a9d2a--62e4f7435653a5513ac51ad5fbc94811e32329aa210a22b9569a79f7e9919000"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment#load`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `GET /loading-requests/{loadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `$["id"]` = `"on-time-settlement-load"` · `$["started_at"]` = `"2026-08-01T13:00:00Z"`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-ca46e7270db25ce9d8a86dda84ef2e4b5765cad8fadfe992a4b2bc300c4a9d2a--80426580f51b63e9866d3c825e673889a14ddfa47fa90c0f9c3d2b49f477f675"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment#load`

- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `GET /loading-requests/{loadingRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `$["id"]` = `"on-time-settlement-load"` · `$["started_at"]` = `"2026-08-01T13:00:00Z"`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f"></a>

## [发起货物签收申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f.json)

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-54d23ae855f2be1e4989f1efecf8fceee6525c28d9e984e37336c5ce2ae4b84c"></a>

### 承运方凭《卸货送达回执》向托运方发出《货物签收申请》，请核对封签并签收。签收申请有效至8月5日 11:00（UTC）。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#arrived`
- **关联任务** [服务端](tasks.md#implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6) · [前端对接](tasks.md#implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f) · [HTTP 验收](tasks.md#implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `f312814a-0c0f-5f33-ba5c-c46243a90158` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-54d23ae855f2be1e4989f1efecf8fceee6525c28d9e984e37336c5ce2ae4b84c--9e3483fe017c3c17704d360bd5ebadca7430c94194858eb8459e83524d8b07b7"></a>

#### `journey-late-delivery-settlement` / `late-waybill-fulfillment#ask-signoff`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff`
- **入口资格** 从 `late-waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `GET /cargo-signoff-requests/{cargoSignoffRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T11:00:00Z"` · `$["id"]` = `"late-settlement-ask-signoff"` · `$["started_at"]` = `"2026-08-04T11:00:00Z"`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-54d23ae855f2be1e4989f1efecf8fceee6525c28d9e984e37336c5ce2ae4b84c--36f2dbd1c9fc17db185cd07265e9bb6ebf96d6c47a71c85e59d3a6c726661f03"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-waybill-fulfillment#ask-signoff`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff`
- **入口资格** 从 `late-waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `GET /cargo-signoff-requests/{cargoSignoffRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T11:00:00Z"` · `$["id"]` = `"late-settlement-ask-signoff"` · `$["started_at"]` = `"2026-08-04T11:00:00Z"`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-594ba284d2be12f84f293ac9bfcd6483af1f46d62bf58d66f41e710b6ffcc05a"></a>

### 承运方凭《卸货送达回执》向托运方发出《货物签收申请》，请核对封签并签收。签收申请有效至8月5日 11:00（UTC）。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#arrived`
- **关联任务** [服务端](tasks.md#implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6) · [前端对接](tasks.md#implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f) · [HTTP 验收](tasks.md#implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `f312814a-0c0f-5f33-ba5c-c46243a90158` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-594ba284d2be12f84f293ac9bfcd6483af1f46d62bf58d66f41e710b6ffcc05a--9b4363aeb355f8932e6e799c1a13cdd856e2ca10142f6afd80a64b208b00d4dd"></a>

#### `late-waybill-fulfillment#ask-signoff`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff`
- **入口资格** 从 `late-waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `GET /cargo-signoff-requests/{cargoSignoffRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T11:00:00Z"` · `$["id"]` = `"late-settlement-ask-signoff"` · `$["started_at"]` = `"2026-08-04T11:00:00Z"`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-594ba284d2be12f84f293ac9bfcd6483af1f46d62bf58d66f41e710b6ffcc05a--d33c0ea4138e644c4d7b704515204e71d91c4eb35cd299532f2bdd597298054d"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `late-waybill-fulfillment#ask-signoff`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff`
- **入口资格** 从 `late-waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `GET /cargo-signoff-requests/{cargoSignoffRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T11:00:00Z"` · `$["id"]` = `"late-settlement-ask-signoff"` · `$["started_at"]` = `"2026-08-04T11:00:00Z"`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-594ba284d2be12f84f293ac9bfcd6483af1f46d62bf58d66f41e710b6ffcc05a--2bc7b71957e55cb89a413737094c6f3b9398fdd0bc57392f2d1b4f447dc541fb"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `late-waybill-fulfillment#ask-signoff`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff`
- **入口资格** 从 `late-waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `GET /cargo-signoff-requests/{cargoSignoffRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T11:00:00Z"` · `$["id"]` = `"late-settlement-ask-signoff"` · `$["started_at"]` = `"2026-08-04T11:00:00Z"`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-6fa1aa2eef4f2d310fba0716c598fd243a8c1aa18a78682ebf5bc6aecc960326"></a>

### 承运方凭《卸货送达回执》向托运方发出《货物签收申请》，请核对封签并签收。签收申请有效至8月5日 11:00（UTC）。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#arrived`
- **关联任务** [服务端](tasks.md#implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6) · [前端对接](tasks.md#implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f) · [HTTP 验收](tasks.md#implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `f312814a-0c0f-5f33-ba5c-c46243a90158` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-6fa1aa2eef4f2d310fba0716c598fd243a8c1aa18a78682ebf5bc6aecc960326--c2a8120ab1fe0889087b25a59d72c5fcfba159cf24aeaadfb84153222bca831e"></a>

#### `late-settlement` / `late-waybill-fulfillment#ask-signoff`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff`
- **入口资格** 从 `late-waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `GET /cargo-signoff-requests/{cargoSignoffRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T11:00:00Z"` · `$["id"]` = `"late-settlement-ask-signoff"` · `$["started_at"]` = `"2026-08-04T11:00:00Z"`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-c241c88c7cf0a19fe79e107914750aab1d1286637226eddf8eb9ccdd79a43120"></a>

### 承运方凭《卸货送达回执》向托运方发出《货物签收申请》，请核对封签并签收。签收申请有效至8月4日 01:00（UTC）。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#arrived`
- **关联任务** [服务端](tasks.md#implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6) · [前端对接](tasks.md#implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f) · [HTTP 验收](tasks.md#implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `f312814a-0c0f-5f33-ba5c-c46243a90158` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-c241c88c7cf0a19fe79e107914750aab1d1286637226eddf8eb9ccdd79a43120--95d40350cf3f493f4b781fe74052faf0e0650b2be1783859805e3908e08ed894"></a>

#### `waybill-fulfillment#ask-signoff`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff`
- **入口资格** 从 `waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `GET /cargo-signoff-requests/{cargoSignoffRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-04T01:00:00Z"` · `$["id"]` = `"on-time-settlement-ask-signoff"` · `$["started_at"]` = `"2026-08-03T01:00:00Z"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/expired_at` · `HTTP 409` `state.conflict`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-dcdcfc6cdf1920d5d7d6a3d42f6f3ee89c28d96e9b237d39546cd0d8a684f802"></a>

### 承运方凭《卸货送达回执》向托运方发出《货物签收申请》，请核对封签并签收。签收申请有效至8月4日 01:00（UTC）。

- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#arrived`
- **关联任务** [服务端](tasks.md#implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6) · [前端对接](tasks.md#implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f) · [HTTP 验收](tasks.md#implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01)
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `f312814a-0c0f-5f33-ba5c-c46243a90158` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-dcdcfc6cdf1920d5d7d6a3d42f6f3ee89c28d96e9b237d39546cd0d8a684f802--5977130ebbf63fca663ccd7bdc46c606f06b2af94d6eda55b8cae5cd8b713650"></a>

#### `on-time-settlement` / `waybill-fulfillment#ask-signoff`

- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff`
- **入口资格** 从 `waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `GET /cargo-signoff-requests/{cargoSignoffRequestId}`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-04T01:00:00Z"` · `$["id"]` = `"on-time-settlement-ask-signoff"` · `$["started_at"]` = `"2026-08-03T01:00:00Z"`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2"></a>

## [接受司机运费报价并签署货物运单](slices/cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2.json)

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-1952c779e84099fdfb89d78c8e06e50f30eaacdf438ed2453f862b0eb7a6964e"></a>

### 托运需求方在货运撮合渠道接受承运报价方的《司机运费报价》，签发《货物运单》，运费合计850元。运单约定8月3日 09:00（UTC）前送达，每逾期一天扣25元。

- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **关联任务** [服务端](tasks.md#implementation-task-255d89d2e6d01032029b6803a3dca5756e0fec1c6df5585abc8ac0a69d35930f) · [前端对接](tasks.md#implementation-task-95658153aeb5369559dc70914105188474309ad8da3783f25fd38671824de61f) · [HTTP 验收](tasks.md#implementation-task-6f1f97b1acd3ef92e560f5e653aeb574e2572c014262edf2d030166f7a1dd064)
- **输入责任** `base_minor` · `user` · `int` · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 必填
- **输入责任** `daily_penalty_minor` · `user` · `int` · 必填
- **输入责任** `freight_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/base_minor` · 停止当前操作

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-1952c779e84099fdfb89d78c8e06e50f30eaacdf438ed2453f862b0eb7a6964e--fe7b499a749ff62defb9d3ea7ad785f113a296c0f4782d04d94f8b923aca74f6"></a>

#### `waybill-fulfillment#waybill`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **请求示例** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `GET /waybills/{contractId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["daily_penalty_minor"]` = `2500` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["freight_minor"]` = `85000` · `$["id"]` = `"on-time-settlement-waybill"` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `$["surcharge_minor"]` = `5000`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/freight_minor` · `HTTP 422` `input.invalid` `/base_minor`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-39a936bf9f17f4528ba0059555695984b72a389cc50859e0504f87b75a580d4f"></a>

### 托运需求方在货运撮合渠道接受承运报价方的《司机运费报价》，签发《货物运单》，运费合计850元。运单约定8月3日 09:00（UTC）前送达，每逾期一天扣25元。

- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **关联任务** [服务端](tasks.md#implementation-task-255d89d2e6d01032029b6803a3dca5756e0fec1c6df5585abc8ac0a69d35930f) · [前端对接](tasks.md#implementation-task-95658153aeb5369559dc70914105188474309ad8da3783f25fd38671824de61f) · [HTTP 验收](tasks.md#implementation-task-6f1f97b1acd3ef92e560f5e653aeb574e2572c014262edf2d030166f7a1dd064)
- **输入责任** `base_minor` · `user` · `int` · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 必填
- **输入责任** `daily_penalty_minor` · `user` · `int` · 必填
- **输入责任** `freight_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-39a936bf9f17f4528ba0059555695984b72a389cc50859e0504f87b75a580d4f--ace22cb098726b4cfeebc26bf1940fe4e017ca8fdc6c0b391f257189f5ab4483"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment#waybill`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **请求示例** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `GET /waybills/{contractId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["daily_penalty_minor"]` = `2500` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["freight_minor"]` = `85000` · `$["id"]` = `"on-time-settlement-waybill"` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-39a936bf9f17f4528ba0059555695984b72a389cc50859e0504f87b75a580d4f--43a5433c31739922e4732dc277e41d8d58b0d862b253b7ef91668c4713763371"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment#waybill`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `late-waybill-fulfillment_capture_1_0`
- **请求示例** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `GET /waybills/{contractId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["daily_penalty_minor"]` = `2500` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["freight_minor"]` = `85000` · `$["id"]` = `"on-time-settlement-waybill"` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-39a936bf9f17f4528ba0059555695984b72a389cc50859e0504f87b75a580d4f--f77f3a36ded92906ce80524aaefac2e7c63990cff1e4c9aeaa5fc7459594a515"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment#waybill`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `late-waybill-fulfillment_capture_1_0`
- **请求示例** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `GET /waybills/{contractId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["daily_penalty_minor"]` = `2500` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["freight_minor"]` = `85000` · `$["id"]` = `"on-time-settlement-waybill"` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-ac310a500c3abce203f9ddd705de12af1414dfd44a22e40db0e8e60f40949345"></a>

### 托运需求方在货运撮合渠道接受承运报价方的《司机运费报价》，签发《货物运单》，运费合计850元。运单约定8月3日 09:00（UTC）前送达，每逾期一天扣25元。

- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **关联任务** [服务端](tasks.md#implementation-task-255d89d2e6d01032029b6803a3dca5756e0fec1c6df5585abc8ac0a69d35930f) · [前端对接](tasks.md#implementation-task-95658153aeb5369559dc70914105188474309ad8da3783f25fd38671824de61f) · [HTTP 验收](tasks.md#implementation-task-6f1f97b1acd3ef92e560f5e653aeb574e2572c014262edf2d030166f7a1dd064)
- **输入责任** `base_minor` · `user` · `int` · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 必填
- **输入责任** `daily_penalty_minor` · `user` · `int` · 必填
- **输入责任** `freight_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-ac310a500c3abce203f9ddd705de12af1414dfd44a22e40db0e8e60f40949345--474c8532b8c91786187cdec4dcdc66aa38d4e50194d979655e4c77eedfcec324"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment#waybill`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **请求示例** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `GET /waybills/{contractId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["daily_penalty_minor"]` = `2500` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["freight_minor"]` = `85000` · `$["id"]` = `"on-time-settlement-waybill"` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-ac310a500c3abce203f9ddd705de12af1414dfd44a22e40db0e8e60f40949345--d138366980f14f930ac722c010f13c4414b124b909fbde74bfc6434d431df007"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment#waybill`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `journey-late-delivery-settlement_capture_1_0`
- **请求示例** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `GET /waybills/{contractId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["daily_penalty_minor"]` = `2500` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["freight_minor"]` = `85000` · `$["id"]` = `"on-time-settlement-waybill"` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-defed3ec53a41f930c7e415aacf02b5a524971576854564a81760697fd9deab4"></a>

### 托运需求方在货运撮合渠道接受承运报价方的《司机运费报价》，签发《货物运单》，运费合计850元。运单约定8月3日 09:00（UTC）前送达，每逾期一天扣25元。

- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **关联任务** [服务端](tasks.md#implementation-task-255d89d2e6d01032029b6803a3dca5756e0fec1c6df5585abc8ac0a69d35930f) · [前端对接](tasks.md#implementation-task-95658153aeb5369559dc70914105188474309ad8da3783f25fd38671824de61f) · [HTTP 验收](tasks.md#implementation-task-6f1f97b1acd3ef92e560f5e653aeb574e2572c014262edf2d030166f7a1dd064)
- **输入责任** `base_minor` · `user` · `int` · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 必填
- **输入责任** `daily_penalty_minor` · `user` · `int` · 必填
- **输入责任** `freight_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-defed3ec53a41f930c7e415aacf02b5a524971576854564a81760697fd9deab4--b864919acf0e7d0b8f58318bc616e1e56361dc0cccf5749120698cebe6d30de0"></a>

#### `late-settlement` / `waybill-fulfillment#waybill`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **请求示例** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `GET /waybills/{contractId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["daily_penalty_minor"]` = `2500` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["freight_minor"]` = `85000` · `$["id"]` = `"on-time-settlement-waybill"` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-defed3ec53a41f930c7e415aacf02b5a524971576854564a81760697fd9deab4--2e0f9796474f984baf98188069ce9ff30604739519c645f771813d259ab0c369"></a>

#### `on-time-settlement` / `waybill-fulfillment#waybill`

- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **请求示例** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `GET /waybills/{contractId}`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `$["daily_penalty_minor"]` = `2500` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `$["freight_minor"]` = `85000` · `$["id"]` = `"on-time-settlement-waybill"` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `$["surcharge_minor"]` = `5000`

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81"></a>

## [签署运费结算单，双方权责自此成立](slices/cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81.json)

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-0e692e7227e9876e0b71c8fb9f4ca09712e835d439e766186e1bf2bb19d2d08e"></a>

### 运费支付方（托运货主）核对《货主签收回执》和《卸货送达回执》，向结算开票方（货运撮合平台）签发《运费结算单》。本票逾期2天，扣款50元，应付运费800元。

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-waybill-fulfillment#signed` · `late-waybill-fulfillment#arrived`
- **关联任务** [服务端](tasks.md#implementation-task-b0971d7580648a83e510bafd1d41259a80f298d81634d2381516d4c9705409c8) · [前端对接](tasks.md#implementation-task-055674cc974e1bd2b0e4cc61a3e60c5d1a898c2bb47c79a034aca747766b7654) · [HTTP 验收](tasks.md#implementation-task-66ad15ceb6ee6762579141cd818f598a74df1313c3eec65d9dc4ca0f94d1a90b)
- **输入责任** `signoff_id` · `user` · `id` · 必填
- **输入责任** `penalty_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `payable_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor`

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-0e692e7227e9876e0b71c8fb9f4ca09712e835d439e766186e1bf2bb19d2d08e--36fd85dc4997701664b76f9e230537ea6102a671fe024e8421ea2bcb368c7fd4"></a>

#### `late-settlement#settle`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `signContractFreightSettlement` · `POST /freight-settlements`
- **场景前置** `late-waybill-fulfillment#signed` · `late-waybill-fulfillment#arrived`
- **请求示例** `signoff_id` = `"late-settlement-signed"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:upstream` · `ev:request-invoice`
- **响应中不可用的关系** `ev:request-freight-payment`
- **详情读取** `GET /freight-settlements/{contractId}`
- **可读取的响应事实** `$["id"]` = `"late-settlement-settle"` · `$["payable_minor"]` = `80000` · `$["penalty_minor"]` = `5000` · `$["signed_at"]` = `"2026-08-04T13:00:00Z"` · `$["signoff_id"]` = `"late-settlement-signed"`

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-1abdc8624191591328d0d883a031f941e608645cbbcf9505e1c721637afc23f0"></a>

### 运费支付方（托运货主）核对《货主签收回执》和《卸货送达回执》，向结算开票方（货运撮合平台）签发《运费结算单》。本票逾期2天，扣款50元，应付运费800元。

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-waybill-fulfillment#signed` · `late-waybill-fulfillment#arrived`
- **关联任务** [服务端](tasks.md#implementation-task-b0971d7580648a83e510bafd1d41259a80f298d81634d2381516d4c9705409c8) · [前端对接](tasks.md#implementation-task-055674cc974e1bd2b0e4cc61a3e60c5d1a898c2bb47c79a034aca747766b7654) · [HTTP 验收](tasks.md#implementation-task-66ad15ceb6ee6762579141cd818f598a74df1313c3eec65d9dc4ca0f94d1a90b)
- **输入责任** `signoff_id` · `user` · `id` · 必填
- **输入责任** `penalty_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `payable_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor`

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-1abdc8624191591328d0d883a031f941e608645cbbcf9505e1c721637afc23f0--2e740e7d8ec9532bc5334bc645e83b3537aaac164479575a0d045555526cef6d"></a>

#### `journey-late-delivery-settlement` / `late-settlement#settle`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `signContractFreightSettlement` · `POST /freight-settlements`
- **场景前置** `late-waybill-fulfillment#signed` · `late-waybill-fulfillment#arrived`
- **请求示例** `signoff_id` = `"late-settlement-signed"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:upstream` · `ev:request-invoice`
- **响应中不可用的关系** `ev:request-freight-payment`
- **详情读取** `GET /freight-settlements/{contractId}`
- **可读取的响应事实** `$["id"]` = `"late-settlement-settle"` · `$["payable_minor"]` = `80000` · `$["penalty_minor"]` = `5000` · `$["signed_at"]` = `"2026-08-04T13:00:00Z"` · `$["signoff_id"]` = `"late-settlement-signed"`

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-1abdc8624191591328d0d883a031f941e608645cbbcf9505e1c721637afc23f0--a4111555f389e6a301b3456dd2cbb9ba63342afdc1ff2ddbd7e8e60f76520fa7"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-settlement#settle`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `signContractFreightSettlement` · `POST /freight-settlements`
- **场景前置** `late-waybill-fulfillment#signed` · `late-waybill-fulfillment#arrived`
- **请求示例** `signoff_id` = `"late-settlement-signed"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:upstream` · `ev:request-invoice`
- **响应中不可用的关系** `ev:request-freight-payment`
- **详情读取** `GET /freight-settlements/{contractId}`
- **可读取的响应事实** `$["id"]` = `"late-settlement-settle"` · `$["payable_minor"]` = `80000` · `$["penalty_minor"]` = `5000` · `$["signed_at"]` = `"2026-08-04T13:00:00Z"` · `$["signoff_id"]` = `"late-settlement-signed"`

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-7be38c80b000aad0e0f999ee432b935f455fbc5deafef05245068db81887cc86"></a>

### 运费支付方（托运货主）核对《货主签收回执》和《卸货送达回执》，向结算开票方（货运撮合平台）签发《运费结算单》。本票按时送达，逾期扣款为0元，应付运费850元。

- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `waybill-fulfillment#signed` · `waybill-fulfillment#arrived`
- **关联任务** [服务端](tasks.md#implementation-task-b0971d7580648a83e510bafd1d41259a80f298d81634d2381516d4c9705409c8) · [前端对接](tasks.md#implementation-task-055674cc974e1bd2b0e4cc61a3e60c5d1a898c2bb47c79a034aca747766b7654) · [HTTP 验收](tasks.md#implementation-task-66ad15ceb6ee6762579141cd818f598a74df1313c3eec65d9dc4ca0f94d1a90b)
- **输入责任** `signoff_id` · `user` · `id` · 必填
- **输入责任** `penalty_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `payable_minor` · `service` · `int` · 禁填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · service-id
- **成功结果** `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor`
- **失败与恢复** auth.unauthenticated · 停止当前操作
- **失败与恢复** input.missing\_required · 字段 `/signoff_id` · 停止当前操作

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-7be38c80b000aad0e0f999ee432b935f455fbc5deafef05245068db81887cc86--4521638cdc53fb8c75696bf599dc140cfd5555d0c365a147fe6fefd0f65c951d"></a>

#### `on-time-settlement#settle`

- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `signContractFreightSettlement` · `POST /freight-settlements`
- **场景前置** `waybill-fulfillment#signed` · `waybill-fulfillment#arrived`
- **请求示例** `signoff_id` = `"on-time-settlement-signed"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:upstream` · `ev:request-invoice`
- **响应中不可用的关系** `ev:request-freight-payment`
- **详情读取** `GET /freight-settlements/{contractId}`
- **可读取的响应事实** `$["id"]` = `"on-time-settlement-settle"` · `$["payable_minor"]` = `85000` · `$["penalty_minor"]` = `0` · `$["signed_at"]` = `"2026-08-03T03:00:00Z"` · `$["signoff_id"]` = `"on-time-settlement-signed"`
- **拒绝条件** `HTTP 401` `auth.unauthenticated` · `HTTP 403` `role.forbidden` · `HTTP 422` `input.forbiddenField` `/penalty_minor` · `HTTP 422` `input.invalid` `/signoff_id`

## 计划缺口

- Service discovery has no separate domain implementation.
