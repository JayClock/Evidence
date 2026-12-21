# 客户端交互

[研发任务](tasks.md) · [客户端验收](../../acceptance/interaction-acceptance.json) · [客户端绑定模板](../../acceptance/client-binding.example.json)

<a id="cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1"></a>

## 货源询价单列表

能力卡 [`cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1`](slices/cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1.json)

<a id="cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1--interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957"></a>

### listRfpLoadOffer

货源询价单列表

- **交互** `interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957`
- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [`implementation-task-9eccc5983b3cb4f9644e744d049a2fce00d230890d687b52a1cc0b25b9ecbf28`](tasks.md#implementation-task-9eccc5983b3cb4f9644e744d049a2fce00d230890d687b52a1cc0b25b9ecbf28) · [`implementation-task-23d2e0d9a2ef8531b57dcc807292436c78b1d55d237d5f07deb4ba0611ae128e`](tasks.md#implementation-task-23d2e0d9a2ef8531b57dcc807292436c78b1d55d237d5f07deb4ba0611ae128e) · [`implementation-task-375b9fc495e9bccae379337547543d831f37c734af4871e71883df836dc304a7`](tasks.md#implementation-task-375b9fc495e9bccae379337547543d831f37c734af4871e71883df836dc304a7)
- **关联操作** `listRfpLoadOffer`
- **来源** `story` `read.context-freight-matching-0fab5e287552` `#/steps/0` · `implementation` `route.list.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/get`
- **任务缺口** `missing-source` No authored client observation for listRfpLoadOffer.（`cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1`、`interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-1"]`、`["interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-1"]`） · `missing-source` No authored client observation for listRfpLoadOffer.（`cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1`、`interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-2"]`、`["interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-2"]`）
- **任务缺口** `missing-source` No authored client observation for listRfpLoadOffer.（`cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1`、`interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-1"]`、`["interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-1"]`） · `missing-source` No authored client observation for listRfpLoadOffer.（`cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1`、`interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-2"]`、`["interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-2"]`）
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination` · 来源 `service`

<a id="cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1--interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957--843a21727a61b600842605c88ee7d7b78b08b78666dc56950d59bdbd669312b4"></a>

#### `read.context-freight-matching-0fab5e287552` / `read.context-freight-matching-0fab5e287552#get-1`

- **故事步骤** `read.context-freight-matching-0fab5e287552` · `get-1`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `listRfpLoadOffer` · `GET /load-offers` · `#/paths/~1load-offers/get`
- **场景前置** `waybill-fulfillment-freight-matching#post-load`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-1/link/self` · `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-1/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1--interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627"></a>

### listRfpLoadOffer

货源询价单列表

- **交互** `interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627`
- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [`implementation-task-9eccc5983b3cb4f9644e744d049a2fce00d230890d687b52a1cc0b25b9ecbf28`](tasks.md#implementation-task-9eccc5983b3cb4f9644e744d049a2fce00d230890d687b52a1cc0b25b9ecbf28) · [`implementation-task-23d2e0d9a2ef8531b57dcc807292436c78b1d55d237d5f07deb4ba0611ae128e`](tasks.md#implementation-task-23d2e0d9a2ef8531b57dcc807292436c78b1d55d237d5f07deb4ba0611ae128e) · [`implementation-task-375b9fc495e9bccae379337547543d831f37c734af4871e71883df836dc304a7`](tasks.md#implementation-task-375b9fc495e9bccae379337547543d831f37c734af4871e71883df836dc304a7)
- **关联操作** `listRfpLoadOffer`
- **来源** `story` `read.context-freight-matching-0fab5e287552` `#/steps/1` · `implementation` `route.list.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/get`
- **任务缺口** `missing-source` No authored client observation for listRfpLoadOffer.（`cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1`、`interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-1"]`、`["interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-1"]`） · `missing-source` No authored client observation for listRfpLoadOffer.（`cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1`、`interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-2"]`、`["interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-2"]`）
- **任务缺口** `missing-source` No authored client observation for listRfpLoadOffer.（`cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1`、`interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-1"]`、`["interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-1"]`） · `missing-source` No authored client observation for listRfpLoadOffer.（`cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1`、`interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-2"]`、`["interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-2"]`）
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination` · 来源 `service`

<a id="cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1--interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627--82fdbcaf769c65f3375d5db342c9c0dd6a8ebab5d8930dba70a394671eab747d"></a>

#### `read.context-freight-matching-0fab5e287552` / `read.context-freight-matching-0fab5e287552#get-2`

- **故事步骤** `read.context-freight-matching-0fab5e287552` · `get-2`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `listRfpLoadOffer` · `GET /load-offers` · `#/paths/~1load-offers/get`
- **场景前置** `waybill-fulfillment-freight-matching#post-load`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-2/link/self` · `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-2/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109"></a>

## 运费结算单列表

能力卡 [`cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109`](slices/cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109.json)

<a id="cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109--interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c"></a>

### listContractFreightSettlement

运费结算单列表

- **交互** `interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **关联任务** [`implementation-task-71f8a1d187b39cc9b49ca3d50963480c956c3f9b4f9e9266e7c00e8405717ad7`](tasks.md#implementation-task-71f8a1d187b39cc9b49ca3d50963480c956c3f9b4f9e9266e7c00e8405717ad7) · [`implementation-task-798a21cf6b77c99c6904182d3139291916ef67cdc896860b412ecaa6f10adf0e`](tasks.md#implementation-task-798a21cf6b77c99c6904182d3139291916ef67cdc896860b412ecaa6f10adf0e) · [`implementation-task-57796237ab5fc504863e3e6eff3e2be36dec0ceba45a9819588cdd26874216ef`](tasks.md#implementation-task-57796237ab5fc504863e3e6eff3e2be36dec0ceba45a9819588cdd26874216ef)
- **关联操作** `listContractFreightSettlement`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/1` · `implementation` `route.list.ea172db3-7015-55ca-b76d-eddaadc8c3f8` `#/paths/~1freight-settlements/get`
- **任务缺口** `missing-source` No authored client observation for listContractFreightSettlement.（`cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109`、`interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-2"]`、`["interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-2"]`） · `missing-source` No authored client observation for listContractFreightSettlement.（`cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109`、`interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-1"]`、`["interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-1"]`）
- **任务缺口** `missing-source` No authored client observation for listContractFreightSettlement.（`cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109`、`interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-2"]`、`["interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-2"]`） · `missing-source` No authored client observation for listContractFreightSettlement.（`cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109`、`interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-1"]`、`["interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-1"]`）
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor` · 来源 `service`

<a id="cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109--interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c--9fa169979f028ab64f698726ad4ab8a6fa56ae472b450f7d2c286d312884c9fa"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-2`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-2`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `listContractFreightSettlement` · `GET /freight-settlements` · `#/paths/~1freight-settlements/get`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-2/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-2/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109--interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770"></a>

### listContractFreightSettlement

运费结算单列表

- **交互** `interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **关联任务** [`implementation-task-71f8a1d187b39cc9b49ca3d50963480c956c3f9b4f9e9266e7c00e8405717ad7`](tasks.md#implementation-task-71f8a1d187b39cc9b49ca3d50963480c956c3f9b4f9e9266e7c00e8405717ad7) · [`implementation-task-798a21cf6b77c99c6904182d3139291916ef67cdc896860b412ecaa6f10adf0e`](tasks.md#implementation-task-798a21cf6b77c99c6904182d3139291916ef67cdc896860b412ecaa6f10adf0e) · [`implementation-task-57796237ab5fc504863e3e6eff3e2be36dec0ceba45a9819588cdd26874216ef`](tasks.md#implementation-task-57796237ab5fc504863e3e6eff3e2be36dec0ceba45a9819588cdd26874216ef)
- **关联操作** `listContractFreightSettlement`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/0` · `implementation` `route.list.ea172db3-7015-55ca-b76d-eddaadc8c3f8` `#/paths/~1freight-settlements/get`
- **任务缺口** `missing-source` No authored client observation for listContractFreightSettlement.（`cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109`、`interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-2"]`、`["interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-2"]`） · `missing-source` No authored client observation for listContractFreightSettlement.（`cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109`、`interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-1"]`、`["interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-1"]`）
- **任务缺口** `missing-source` No authored client observation for listContractFreightSettlement.（`cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109`、`interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-2"]`、`["interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-2"]`） · `missing-source` No authored client observation for listContractFreightSettlement.（`cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109`、`interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-1"]`、`["interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-1"]`）
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor` · 来源 `service`

<a id="cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109--interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770--22098138f1c899937e2465dc9cd4e1cb2bb45f2dfe76e04754f42f6a48a24e40"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-1`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-1`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `listContractFreightSettlement` · `GET /freight-settlements` · `#/paths/~1freight-settlements/get`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-1/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-1/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f`](slices/cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f.json)

<a id="cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f--interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f"></a>

### readRequestUnloading

读取资源详情

- **交互** `interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#unload`
- **关联任务** [`implementation-task-3acf7533aa7211c48d8a085d9a2f49079ee78647314a050d045a1f1f17304de4`](tasks.md#implementation-task-3acf7533aa7211c48d8a085d9a2f49079ee78647314a050d045a1f1f17304de4) · [`implementation-task-2087fdbcdf5761b1a904c9b3063a06d597d0a61ca988be30fcebf061e28d7da7`](tasks.md#implementation-task-2087fdbcdf5761b1a904c9b3063a06d597d0a61ca988be30fcebf061e28d7da7) · [`implementation-task-4accf8f4fdbebd3091e3ea148c2adfe429d1a754fd35fca4954877982240ffed`](tasks.md#implementation-task-4accf8f4fdbebd3091e3ea148c2adfe429d1a754fd35fca4954877982240ffed)
- **关联操作** `readRequestUnloading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/33` · `implementation` `route.read.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1unloading-requests~1%7BunloadingRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestUnloading.（`cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f`、`interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-34"]`、`["interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-34"]`） · `missing-source` No authored client observation for readRequestUnloading.（`cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f`、`interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-33"]`、`["interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-33"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestUnloading.（`cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f`、`interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-34"]`、`["interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-34"]`） · `missing-source` No authored client observation for readRequestUnloading.（`cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f`、`interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-33"]`、`["interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-33"]`）
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9` · 来源 `service`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · 来源 `service`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · 来源 `service`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at` · 来源 `service`

<a id="cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f--interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f--eed2d3c496242cca928da99cdca39a81c55f777c6c52eedb65460c08d3256b54"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-34`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-34`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readRequestUnloading` · `GET /unloading-requests/{unloadingRequestId}` · `#/paths/~1unloading-requests~1%7BunloadingRequestId%7D/get`
- **场景前置** `waybill-fulfillment#unload`
- **资源绑定** `unloadingRequestId` 来自 `late-waybill-fulfillment_capture_14_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-34/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-34/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-34/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f--interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66"></a>

### readRequestUnloading

读取资源详情

- **交互** `interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#unload`
- **关联任务** [`implementation-task-3acf7533aa7211c48d8a085d9a2f49079ee78647314a050d045a1f1f17304de4`](tasks.md#implementation-task-3acf7533aa7211c48d8a085d9a2f49079ee78647314a050d045a1f1f17304de4) · [`implementation-task-2087fdbcdf5761b1a904c9b3063a06d597d0a61ca988be30fcebf061e28d7da7`](tasks.md#implementation-task-2087fdbcdf5761b1a904c9b3063a06d597d0a61ca988be30fcebf061e28d7da7) · [`implementation-task-4accf8f4fdbebd3091e3ea148c2adfe429d1a754fd35fca4954877982240ffed`](tasks.md#implementation-task-4accf8f4fdbebd3091e3ea148c2adfe429d1a754fd35fca4954877982240ffed)
- **关联操作** `readRequestUnloading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/32` · `implementation` `route.read.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1unloading-requests~1%7BunloadingRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestUnloading.（`cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f`、`interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-34"]`、`["interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-34"]`） · `missing-source` No authored client observation for readRequestUnloading.（`cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f`、`interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-33"]`、`["interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-33"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestUnloading.（`cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f`、`interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-34"]`、`["interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-34"]`） · `missing-source` No authored client observation for readRequestUnloading.（`cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f`、`interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-33"]`、`["interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-33"]`）
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9` · 来源 `service`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · 来源 `service`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · 来源 `service`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at` · 来源 `service`

<a id="cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f--interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66--db710a7a5c435c5edad22aed131d5ed68ad2660b2894e5f02be1b2c742c0dd48"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-33`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-33`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readRequestUnloading` · `GET /unloading-requests/{unloadingRequestId}` · `#/paths/~1unloading-requests~1%7BunloadingRequestId%7D/get`
- **场景前置** `waybill-fulfillment#unload`
- **资源绑定** `unloadingRequestId` 来自 `late-waybill-fulfillment_capture_14_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-33/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-33/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-33/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33`](slices/cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33.json)

<a id="cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33--interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005"></a>

### readRequestFreightPayment

读取资源详情

- **交互** `interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#bill`
- **关联任务** [`implementation-task-4ebfc9fa5a4863c0c5b5e8562876d3db77c8f202dcfba1925419567d3b7b7f0e`](tasks.md#implementation-task-4ebfc9fa5a4863c0c5b5e8562876d3db77c8f202dcfba1925419567d3b7b7f0e) · [`implementation-task-d416f0f6b2aca415a14e3c89e53ae02e6c4b5e4c2a53fd07572f3c5885289893`](tasks.md#implementation-task-d416f0f6b2aca415a14e3c89e53ae02e6c4b5e4c2a53fd07572f3c5885289893) · [`implementation-task-e8bca4e8f393fd3a8ec905aac56b11986aa2e3cc3ff04d07745e6fddac53c306`](tasks.md#implementation-task-e8bca4e8f393fd3a8ec905aac56b11986aa2e3cc3ff04d07745e6fddac53c306)
- **关联操作** `readRequestFreightPayment`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/16` · `implementation` `route.read.107e3743-f9cc-5238-808b-121c32be78f7` `#/paths/~1freight-payment-requests~1%7BfreightPaymentRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestFreightPayment.（`cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33`、`interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-17"]`、`["interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-17"]`） · `missing-source` No authored client observation for readRequestFreightPayment.（`cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33`、`interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-18"]`、`["interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-18"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestFreightPayment.（`cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33`、`interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-17"]`、`["interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-17"]`） · `missing-source` No authored client observation for readRequestFreightPayment.（`cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33`、`interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-18"]`、`["interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-18"]`）
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7` · 来源 `service`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · 来源 `service`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · 来源 `service`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at` · 来源 `service`

<a id="cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33--interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005--6a8b416ce32904bf020ee7c7ab037dcf73af19551ab7b0e7a90841cd9d83a608"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-17`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-17`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `readRequestFreightPayment` · `GET /freight-payment-requests/{freightPaymentRequestId}` · `#/paths/~1freight-payment-requests~1%7BfreightPaymentRequestId%7D/get`
- **场景前置** `late-settlement#bill`
- **资源绑定** `freightPaymentRequestId` 来自 `journey-late-delivery-settlement_capture_22_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-17/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-17/schema` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-17/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33--interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84"></a>

### readRequestFreightPayment

读取资源详情

- **交互** `interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#bill`
- **关联任务** [`implementation-task-4ebfc9fa5a4863c0c5b5e8562876d3db77c8f202dcfba1925419567d3b7b7f0e`](tasks.md#implementation-task-4ebfc9fa5a4863c0c5b5e8562876d3db77c8f202dcfba1925419567d3b7b7f0e) · [`implementation-task-d416f0f6b2aca415a14e3c89e53ae02e6c4b5e4c2a53fd07572f3c5885289893`](tasks.md#implementation-task-d416f0f6b2aca415a14e3c89e53ae02e6c4b5e4c2a53fd07572f3c5885289893) · [`implementation-task-e8bca4e8f393fd3a8ec905aac56b11986aa2e3cc3ff04d07745e6fddac53c306`](tasks.md#implementation-task-e8bca4e8f393fd3a8ec905aac56b11986aa2e3cc3ff04d07745e6fddac53c306)
- **关联操作** `readRequestFreightPayment`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/17` · `implementation` `route.read.107e3743-f9cc-5238-808b-121c32be78f7` `#/paths/~1freight-payment-requests~1%7BfreightPaymentRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestFreightPayment.（`cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33`、`interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-17"]`、`["interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-17"]`） · `missing-source` No authored client observation for readRequestFreightPayment.（`cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33`、`interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-18"]`、`["interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-18"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestFreightPayment.（`cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33`、`interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-17"]`、`["interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-17"]`） · `missing-source` No authored client observation for readRequestFreightPayment.（`cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33`、`interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-18"]`、`["interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-18"]`）
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7` · 来源 `service`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · 来源 `service`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · 来源 `service`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at` · 来源 `service`

<a id="cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33--interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84--382169ceb76d69a7e4d18db55b1e02caf9ad221482f5513ab0d12a80f01d53a4"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-18`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-18`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `readRequestFreightPayment` · `GET /freight-payment-requests/{freightPaymentRequestId}` · `#/paths/~1freight-payment-requests~1%7BfreightPaymentRequestId%7D/get`
- **场景前置** `late-settlement#bill`
- **资源绑定** `freightPaymentRequestId` 来自 `journey-late-delivery-settlement_capture_22_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-18/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-18/schema` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-18/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a`](slices/cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a.json)

<a id="cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a--interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a"></a>

### readRequestInvoice

读取资源详情

- **交互** `interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#invoice`
- **关联任务** [`implementation-task-88c3267fcb5be7e1d9e4e3a4a5340ba276985ed6c82e0d0f28cc740208aa86be`](tasks.md#implementation-task-88c3267fcb5be7e1d9e4e3a4a5340ba276985ed6c82e0d0f28cc740208aa86be) · [`implementation-task-562f47647bef8182ea4c4e057bd55b58d6b946c1e9692efd77d4e65a26ad5737`](tasks.md#implementation-task-562f47647bef8182ea4c4e057bd55b58d6b946c1e9692efd77d4e65a26ad5737) · [`implementation-task-0a37c9d61099b3ca3d8192481e09761a9b1b16119626d5732723f6d3fd443d62`](tasks.md#implementation-task-0a37c9d61099b3ca3d8192481e09761a9b1b16119626d5732723f6d3fd443d62)
- **关联操作** `readRequestInvoice`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/19` · `implementation` `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` `#/paths/~1invoice-requests~1%7BinvoiceRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestInvoice.（`cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a`、`interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-20"]`、`["interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-20"]`） · `missing-source` No authored client observation for readRequestInvoice.（`cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a`、`interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-19"]`、`["interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-19"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestInvoice.（`cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a`、`interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-20"]`、`["interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-20"]`） · `missing-source` No authored client observation for readRequestInvoice.（`cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a`、`interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-19"]`、`["interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-19"]`）
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · 来源 `service`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · 来源 `service`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · 来源 `service`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at` · 来源 `service`

<a id="cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a--interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a--6127f55bb9ec7adeedbd74e5c44249fc98d06f2c0c3fddd36a9a2541d247b653"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-20`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-20`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `readRequestInvoice` · `GET /invoice-requests/{invoiceRequestId}` · `#/paths/~1invoice-requests~1%7BinvoiceRequestId%7D/get`
- **场景前置** `late-settlement#invoice`
- **资源绑定** `invoiceRequestId` 来自 `journey-late-delivery-settlement_capture_25_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-20/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-20/schema` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-20/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a--interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3"></a>

### readRequestInvoice

读取资源详情

- **交互** `interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#invoice`
- **关联任务** [`implementation-task-88c3267fcb5be7e1d9e4e3a4a5340ba276985ed6c82e0d0f28cc740208aa86be`](tasks.md#implementation-task-88c3267fcb5be7e1d9e4e3a4a5340ba276985ed6c82e0d0f28cc740208aa86be) · [`implementation-task-562f47647bef8182ea4c4e057bd55b58d6b946c1e9692efd77d4e65a26ad5737`](tasks.md#implementation-task-562f47647bef8182ea4c4e057bd55b58d6b946c1e9692efd77d4e65a26ad5737) · [`implementation-task-0a37c9d61099b3ca3d8192481e09761a9b1b16119626d5732723f6d3fd443d62`](tasks.md#implementation-task-0a37c9d61099b3ca3d8192481e09761a9b1b16119626d5732723f6d3fd443d62)
- **关联操作** `readRequestInvoice`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/18` · `implementation` `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` `#/paths/~1invoice-requests~1%7BinvoiceRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestInvoice.（`cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a`、`interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-20"]`、`["interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-20"]`） · `missing-source` No authored client observation for readRequestInvoice.（`cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a`、`interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-19"]`、`["interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-19"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestInvoice.（`cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a`、`interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-20"]`、`["interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-20"]`） · `missing-source` No authored client observation for readRequestInvoice.（`cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a`、`interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-19"]`、`["interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-19"]`）
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · 来源 `service`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · 来源 `service`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · 来源 `service`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at` · 来源 `service`

<a id="cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a--interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3--1f221dea7b1e99793ab0d5a71fb5b9a48e6c4f418811e771abc0e572e043b9c0"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-19`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-19`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `readRequestInvoice` · `GET /invoice-requests/{invoiceRequestId}` · `#/paths/~1invoice-requests~1%7BinvoiceRequestId%7D/get`
- **场景前置** `late-settlement#invoice`
- **资源绑定** `invoiceRequestId` 来自 `journey-late-delivery-settlement_capture_25_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-19/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-19/schema` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-19/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618`](slices/cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618.json)

<a id="cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618--interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc"></a>

### readConfirmationUnloading

读取资源详情

- **交互** `interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#arrived`
- **关联任务** [`implementation-task-de8b5a91c8eb710c43d0db1c531bb55519ac7249abbca06964992dd437bd5b01`](tasks.md#implementation-task-de8b5a91c8eb710c43d0db1c531bb55519ac7249abbca06964992dd437bd5b01) · [`implementation-task-e8ea13477c0cb7a18cf88894f07e7f5097d4b2cce1c717cdc32975dd2658b1d6`](tasks.md#implementation-task-e8ea13477c0cb7a18cf88894f07e7f5097d4b2cce1c717cdc32975dd2658b1d6) · [`implementation-task-5122b2f03522618d1918bc5ca14947c43752afce8625661687a32b2e633ba948`](tasks.md#implementation-task-5122b2f03522618d1918bc5ca14947c43752afce8625661687a32b2e633ba948)
- **关联操作** `readConfirmationUnloading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/23` · `implementation` `route.read.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1unloading-confirmations~1%7BunloadingConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationUnloading.（`cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618`、`interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-24"]`、`["interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-24"]`） · `missing-source` No authored client observation for readConfirmationUnloading.（`cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618`、`interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-23"]`、`["interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-23"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationUnloading.（`cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618`、`interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-24"]`、`["interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-24"]`） · `missing-source` No authored client observation for readConfirmationUnloading.（`cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618`、`interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-23"]`、`["interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-23"]`）
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.id` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.late_days` · 来源 `service`

<a id="cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618--interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc--cfdbfbed15597b478558ac8c157b7b55a17e6b3d1b9a18dab519cef7f9bbfa2f"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-24`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-24`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readConfirmationUnloading` · `GET /unloading-confirmations/{unloadingConfirmationId}` · `#/paths/~1unloading-confirmations~1%7BunloadingConfirmationId%7D/get`
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `unloadingConfirmationId` 来自 `read_15_unloadingConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-24/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-24/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-24/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618--interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075"></a>

### readConfirmationUnloading

读取资源详情

- **交互** `interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#arrived`
- **关联任务** [`implementation-task-de8b5a91c8eb710c43d0db1c531bb55519ac7249abbca06964992dd437bd5b01`](tasks.md#implementation-task-de8b5a91c8eb710c43d0db1c531bb55519ac7249abbca06964992dd437bd5b01) · [`implementation-task-e8ea13477c0cb7a18cf88894f07e7f5097d4b2cce1c717cdc32975dd2658b1d6`](tasks.md#implementation-task-e8ea13477c0cb7a18cf88894f07e7f5097d4b2cce1c717cdc32975dd2658b1d6) · [`implementation-task-5122b2f03522618d1918bc5ca14947c43752afce8625661687a32b2e633ba948`](tasks.md#implementation-task-5122b2f03522618d1918bc5ca14947c43752afce8625661687a32b2e633ba948)
- **关联操作** `readConfirmationUnloading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/22` · `implementation` `route.read.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1unloading-confirmations~1%7BunloadingConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationUnloading.（`cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618`、`interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-24"]`、`["interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-24"]`） · `missing-source` No authored client observation for readConfirmationUnloading.（`cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618`、`interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-23"]`、`["interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-23"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationUnloading.（`cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618`、`interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-24"]`、`["interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-24"]`） · `missing-source` No authored client observation for readConfirmationUnloading.（`cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618`、`interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-23"]`、`["interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-23"]`）
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.id` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.late_days` · 来源 `service`

<a id="cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618--interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075--6f4deca1fdae35f010be1c670c3e19eded5a85ba3a4c655af253640900bdd538"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-23`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-23`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readConfirmationUnloading` · `GET /unloading-confirmations/{unloadingConfirmationId}` · `#/paths/~1unloading-confirmations~1%7BunloadingConfirmationId%7D/get`
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `unloadingConfirmationId` 来自 `read_15_unloadingConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-23/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-23/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-23/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b`](slices/cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b.json)

<a id="cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b--interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4"></a>

### readContractWaybill

读取资源详情

- **交互** `interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-f9a4d0c45c66784f2db64e8eeb13d15a9231008a34ac569031faf4f6dbc42e0a`](tasks.md#implementation-task-f9a4d0c45c66784f2db64e8eeb13d15a9231008a34ac569031faf4f6dbc42e0a) · [`implementation-task-120dbe1a55a78f4bf32caeab473527967dbdb3d004f4252af0637977078a45e9`](tasks.md#implementation-task-120dbe1a55a78f4bf32caeab473527967dbdb3d004f4252af0637977078a45e9) · [`implementation-task-4ae355ba6a66ed54037befe2fc394d069eed7312cc0da928ae94a69505926da0`](tasks.md#implementation-task-4ae355ba6a66ed54037befe2fc394d069eed7312cc0da928ae94a69505926da0)
- **关联操作** `readContractWaybill`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/24` · `implementation` `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1waybills~1%7BcontractId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readContractWaybill.（`cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b`、`interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-25"]`、`["interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-25"]`） · `missing-source` No authored client observation for readContractWaybill.（`cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b`、`interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-26"]`、`["interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-26"]`）
- **任务缺口** `missing-source` No authored client observation for readContractWaybill.（`cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b`、`interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-25"]`、`["interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-25"]`） · `missing-source` No authored client observation for readContractWaybill.（`cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b`、`interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-26"]`、`["interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-26"]`）
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor` · 来源 `service`

<a id="cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b--interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4--b77bbbb706fddca54c7f8970a578fb75c72dacb52fb011c8221b5c1c1d613c8f"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-25`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-25`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readContractWaybill` · `GET /waybills/{contractId}` · `#/paths/~1waybills~1%7BcontractId%7D/get`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-25/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-25/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-25/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b--interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9"></a>

### readContractWaybill

读取资源详情

- **交互** `interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-f9a4d0c45c66784f2db64e8eeb13d15a9231008a34ac569031faf4f6dbc42e0a`](tasks.md#implementation-task-f9a4d0c45c66784f2db64e8eeb13d15a9231008a34ac569031faf4f6dbc42e0a) · [`implementation-task-120dbe1a55a78f4bf32caeab473527967dbdb3d004f4252af0637977078a45e9`](tasks.md#implementation-task-120dbe1a55a78f4bf32caeab473527967dbdb3d004f4252af0637977078a45e9) · [`implementation-task-4ae355ba6a66ed54037befe2fc394d069eed7312cc0da928ae94a69505926da0`](tasks.md#implementation-task-4ae355ba6a66ed54037befe2fc394d069eed7312cc0da928ae94a69505926da0)
- **关联操作** `readContractWaybill`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/25` · `implementation` `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1waybills~1%7BcontractId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readContractWaybill.（`cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b`、`interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-25"]`、`["interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-25"]`） · `missing-source` No authored client observation for readContractWaybill.（`cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b`、`interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-26"]`、`["interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-26"]`）
- **任务缺口** `missing-source` No authored client observation for readContractWaybill.（`cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b`、`interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-25"]`、`["interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-25"]`） · `missing-source` No authored client observation for readContractWaybill.（`cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b`、`interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-26"]`、`["interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-26"]`）
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor` · 来源 `service`

<a id="cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b--interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9--52b9b5bf7698916085f55d457e0e19e8debb2d3cfc907fc80c84d32785ac8627"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-26`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-26`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readContractWaybill` · `GET /waybills/{contractId}` · `#/paths/~1waybills~1%7BcontractId%7D/get`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-26/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-26/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-26/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947`](slices/cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947.json)

<a id="cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947--interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918"></a>

### readConfirmationLoading

读取资源详情

- **交互** `interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#loaded`
- **关联任务** [`implementation-task-c084036d7b61593a5b164169c10e07fd59d7f858a2bb701fae43ea5b9554e13f`](tasks.md#implementation-task-c084036d7b61593a5b164169c10e07fd59d7f858a2bb701fae43ea5b9554e13f) · [`implementation-task-bed60a722eca37fd915fa482e04fb7468ae8caca373a022acab5d909d9074025`](tasks.md#implementation-task-bed60a722eca37fd915fa482e04fb7468ae8caca373a022acab5d909d9074025) · [`implementation-task-bf874b3eaf6c23a231887aed40f94773f9f2014350e205aed76530c3a0c606a0`](tasks.md#implementation-task-bf874b3eaf6c23a231887aed40f94773f9f2014350e205aed76530c3a0c606a0)
- **关联操作** `readConfirmationLoading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/20` · `implementation` `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1loading-confirmations~1%7BloadingConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationLoading.（`cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947`、`interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-21"]`、`["interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-21"]`） · `missing-source` No authored client observation for readConfirmationLoading.（`cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947`、`interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-22"]`、`["interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-22"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationLoading.（`cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947`、`interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-21"]`、`["interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-21"]`） · `missing-source` No authored client observation for readConfirmationLoading.（`cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947`、`interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-22"]`、`["interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-22"]`）
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176` · 来源 `service`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · 来源 `service`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · 来源 `service`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id` · 来源 `service`

<a id="cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947--interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918--32079de86e4308e019d9fe98ac0bd364407871711be3d243df9c8a9307fb92de"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-21`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-21`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readConfirmationLoading` · `GET /loading-confirmations/{loadingConfirmationId}` · `#/paths/~1loading-confirmations~1%7BloadingConfirmationId%7D/get`
- **场景前置** `waybill-fulfillment#loaded`
- **资源绑定** `loadingConfirmationId` 来自 `late-waybill-fulfillment_capture_12_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-21/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-21/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-21/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947--interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862"></a>

### readConfirmationLoading

读取资源详情

- **交互** `interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#loaded`
- **关联任务** [`implementation-task-c084036d7b61593a5b164169c10e07fd59d7f858a2bb701fae43ea5b9554e13f`](tasks.md#implementation-task-c084036d7b61593a5b164169c10e07fd59d7f858a2bb701fae43ea5b9554e13f) · [`implementation-task-bed60a722eca37fd915fa482e04fb7468ae8caca373a022acab5d909d9074025`](tasks.md#implementation-task-bed60a722eca37fd915fa482e04fb7468ae8caca373a022acab5d909d9074025) · [`implementation-task-bf874b3eaf6c23a231887aed40f94773f9f2014350e205aed76530c3a0c606a0`](tasks.md#implementation-task-bf874b3eaf6c23a231887aed40f94773f9f2014350e205aed76530c3a0c606a0)
- **关联操作** `readConfirmationLoading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/21` · `implementation` `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1loading-confirmations~1%7BloadingConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationLoading.（`cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947`、`interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-21"]`、`["interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-21"]`） · `missing-source` No authored client observation for readConfirmationLoading.（`cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947`、`interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-22"]`、`["interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-22"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationLoading.（`cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947`、`interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-21"]`、`["interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-21"]`） · `missing-source` No authored client observation for readConfirmationLoading.（`cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947`、`interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-22"]`、`["interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-22"]`）
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176` · 来源 `service`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · 来源 `service`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · 来源 `service`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id` · 来源 `service`

<a id="cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947--interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862--7ff99d275f85c7fcb9cdac4c2c87d1a5117d9184a883ef083ebd80afb1b1df6b"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-22`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-22`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readConfirmationLoading` · `GET /loading-confirmations/{loadingConfirmationId}` · `#/paths/~1loading-confirmations~1%7BloadingConfirmationId%7D/get`
- **场景前置** `waybill-fulfillment#loaded`
- **资源绑定** `loadingConfirmationId` 来自 `late-waybill-fulfillment_capture_12_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-22/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-22/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-22/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e`](slices/cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e.json)

<a id="cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e--interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744"></a>

### readConfirmationCargoSignoff

读取资源详情

- **交互** `interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#signed`
- **关联任务** [`implementation-task-82c3b192c61d644688d5c1195fe6952eb562e996ae1366939cade129596784aa`](tasks.md#implementation-task-82c3b192c61d644688d5c1195fe6952eb562e996ae1366939cade129596784aa) · [`implementation-task-b393ed9532b8509caa1fe4b26d9e4cd2316acf69e198239484bfff4a45aeb0f0`](tasks.md#implementation-task-b393ed9532b8509caa1fe4b26d9e4cd2316acf69e198239484bfff4a45aeb0f0) · [`implementation-task-99bf9ca5a6d377889a80feedc7269a0019752078e86f450148168d456574cfab`](tasks.md#implementation-task-99bf9ca5a6d377889a80feedc7269a0019752078e86f450148168d456574cfab)
- **关联操作** `readConfirmationCargoSignoff`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/16` · `implementation` `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1cargo-signoff-confirmations~1%7BcargoSignoffConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationCargoSignoff.（`cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e`、`interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-17"]`、`["interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-17"]`） · `missing-source` No authored client observation for readConfirmationCargoSignoff.（`cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e`、`interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-18"]`、`["interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-18"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationCargoSignoff.（`cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e`、`interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-17"]`、`["interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-17"]`） · `missing-source` No authored client observation for readConfirmationCargoSignoff.（`cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e`、`interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-18"]`、`["interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-18"]`）
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b` · 来源 `service`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · 来源 `service`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · 来源 `service`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id` · 来源 `service`

<a id="cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e--interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744--e8c06985240dfb330010c8e5f2bfc15cd0e79899570033a834c7703eebb3c627"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-17`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-17`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readConfirmationCargoSignoff` · `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}` · `#/paths/~1cargo-signoff-confirmations~1%7BcargoSignoffConfirmationId%7D/get`
- **场景前置** `late-waybill-fulfillment#signed`
- **资源绑定** `cargoSignoffConfirmationId` 来自 `read_18_cargoSignoffConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-17/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-17/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-17/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e--interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4"></a>

### readConfirmationCargoSignoff

读取资源详情

- **交互** `interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#signed`
- **关联任务** [`implementation-task-82c3b192c61d644688d5c1195fe6952eb562e996ae1366939cade129596784aa`](tasks.md#implementation-task-82c3b192c61d644688d5c1195fe6952eb562e996ae1366939cade129596784aa) · [`implementation-task-b393ed9532b8509caa1fe4b26d9e4cd2316acf69e198239484bfff4a45aeb0f0`](tasks.md#implementation-task-b393ed9532b8509caa1fe4b26d9e4cd2316acf69e198239484bfff4a45aeb0f0) · [`implementation-task-99bf9ca5a6d377889a80feedc7269a0019752078e86f450148168d456574cfab`](tasks.md#implementation-task-99bf9ca5a6d377889a80feedc7269a0019752078e86f450148168d456574cfab)
- **关联操作** `readConfirmationCargoSignoff`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/17` · `implementation` `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1cargo-signoff-confirmations~1%7BcargoSignoffConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationCargoSignoff.（`cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e`、`interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-17"]`、`["interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-17"]`） · `missing-source` No authored client observation for readConfirmationCargoSignoff.（`cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e`、`interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-18"]`、`["interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-18"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationCargoSignoff.（`cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e`、`interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-17"]`、`["interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-17"]`） · `missing-source` No authored client observation for readConfirmationCargoSignoff.（`cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e`、`interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-18"]`、`["interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-18"]`）
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b` · 来源 `service`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · 来源 `service`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · 来源 `service`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id` · 来源 `service`

<a id="cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e--interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4--a92893215b0578aecb690e9d92f79239f674a20f745fac76397220b35a135634"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-18`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-18`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readConfirmationCargoSignoff` · `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}` · `#/paths/~1cargo-signoff-confirmations~1%7BcargoSignoffConfirmationId%7D/get`
- **场景前置** `late-waybill-fulfillment#signed`
- **资源绑定** `cargoSignoffConfirmationId` 来自 `read_18_cargoSignoffConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-18/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-18/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-18/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186`](slices/cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186.json)

<a id="cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186--interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b"></a>

### readConfirmationInvoice

读取资源详情

- **交互** `interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#issued`
- **关联任务** [`implementation-task-a5e175b9fa69247782feb92a7d2cc65a186f9ba9162b003997addd7536d69843`](tasks.md#implementation-task-a5e175b9fa69247782feb92a7d2cc65a186f9ba9162b003997addd7536d69843) · [`implementation-task-6b4fc82ec433e9f147ee24310a11525ef44198d6fa29369a2e341591d71ebbf1`](tasks.md#implementation-task-6b4fc82ec433e9f147ee24310a11525ef44198d6fa29369a2e341591d71ebbf1) · [`implementation-task-4d33b0ee1d0bded2f696309ad585d17379e87a1a9756eeea097f9f4cf63917a8`](tasks.md#implementation-task-4d33b0ee1d0bded2f696309ad585d17379e87a1a9756eeea097f9f4cf63917a8)
- **关联操作** `readConfirmationInvoice`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/13` · `implementation` `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858` `#/paths/~1invoice-confirmations~1%7BinvoiceConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationInvoice.（`cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186`、`interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-14"]`、`["interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-14"]`） · `missing-source` No authored client observation for readConfirmationInvoice.（`cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186`、`interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-13"]`、`["interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-13"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationInvoice.（`cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186`、`interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-14"]`、`["interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-14"]`） · `missing-source` No authored client observation for readConfirmationInvoice.（`cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186`、`interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-13"]`、`["interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-13"]`）
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor` · 来源 `service`

<a id="cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186--interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b--fbd6a1a36fe976f6b121586ea8b0d257a3618d6c958a3741cb08994a78203ba5"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-14`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-14`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `readConfirmationInvoice` · `GET /invoice-confirmations/{invoiceConfirmationId}` · `#/paths/~1invoice-confirmations~1%7BinvoiceConfirmationId%7D/get`
- **场景前置** `late-settlement#issued`
- **资源绑定** `invoiceConfirmationId` 来自 `read_26_invoiceConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-14/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-14/schema` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-14/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186--interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f"></a>

### readConfirmationInvoice

读取资源详情

- **交互** `interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#issued`
- **关联任务** [`implementation-task-a5e175b9fa69247782feb92a7d2cc65a186f9ba9162b003997addd7536d69843`](tasks.md#implementation-task-a5e175b9fa69247782feb92a7d2cc65a186f9ba9162b003997addd7536d69843) · [`implementation-task-6b4fc82ec433e9f147ee24310a11525ef44198d6fa29369a2e341591d71ebbf1`](tasks.md#implementation-task-6b4fc82ec433e9f147ee24310a11525ef44198d6fa29369a2e341591d71ebbf1) · [`implementation-task-4d33b0ee1d0bded2f696309ad585d17379e87a1a9756eeea097f9f4cf63917a8`](tasks.md#implementation-task-4d33b0ee1d0bded2f696309ad585d17379e87a1a9756eeea097f9f4cf63917a8)
- **关联操作** `readConfirmationInvoice`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/12` · `implementation` `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858` `#/paths/~1invoice-confirmations~1%7BinvoiceConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationInvoice.（`cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186`、`interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-14"]`、`["interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-14"]`） · `missing-source` No authored client observation for readConfirmationInvoice.（`cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186`、`interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-13"]`、`["interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-13"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationInvoice.（`cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186`、`interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-14"]`、`["interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-14"]`） · `missing-source` No authored client observation for readConfirmationInvoice.（`cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186`、`interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-13"]`、`["interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-13"]`）
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor` · 来源 `service`

<a id="cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186--interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f--6bfa43532fc93d6dd65fc8c15ef63169a920beb6ca00f55fb03d7ab4e50bbc91"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-13`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-13`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `readConfirmationInvoice` · `GET /invoice-confirmations/{invoiceConfirmationId}` · `#/paths/~1invoice-confirmations~1%7BinvoiceConfirmationId%7D/get`
- **场景前置** `late-settlement#issued`
- **资源绑定** `invoiceConfirmationId` 来自 `read_26_invoiceConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-13/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-13/schema` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-13/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f`](slices/cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f.json)

<a id="cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f--interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d"></a>

### readConfirmationDispatch

读取资源详情

- **交互** `interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#matched`
- **关联任务** [`implementation-task-29de2dadb8ab0534fc90a0497ef8934bebfc9de76c04bea7676f157a71abd78c`](tasks.md#implementation-task-29de2dadb8ab0534fc90a0497ef8934bebfc9de76c04bea7676f157a71abd78c) · [`implementation-task-4825eb21b5b862c5988d361b9d943cf351ac4b44b0bc46fa744666ab828fba60`](tasks.md#implementation-task-4825eb21b5b862c5988d361b9d943cf351ac4b44b0bc46fa744666ab828fba60) · [`implementation-task-1ec45b9f62465b1a270a9a43f7e039241de21ed44cd4ad025d9e474ae6d9b699`](tasks.md#implementation-task-1ec45b9f62465b1a270a9a43f7e039241de21ed44cd4ad025d9e474ae6d9b699)
- **关联操作** `readConfirmationDispatch`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/19` · `implementation` `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1dispatch-confirmations~1%7BdispatchConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationDispatch.（`cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f`、`interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-20"]`、`["interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-20"]`） · `missing-source` No authored client observation for readConfirmationDispatch.（`cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f`、`interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-19"]`、`["interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-19"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationDispatch.（`cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f`、`interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-20"]`、`["interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-20"]`） · `missing-source` No authored client observation for readConfirmationDispatch.（`cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f`、`interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-19"]`、`["interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-19"]`）
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · 来源 `service`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · 来源 `service`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · 来源 `service`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id` · 来源 `service`

<a id="cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f--interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d--9652b86917ea30998fc909926f68df2b413b3fa73c74a56184300c185042cb2c"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-20`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-20`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readConfirmationDispatch` · `GET /dispatch-confirmations/{dispatchConfirmationId}` · `#/paths/~1dispatch-confirmations~1%7BdispatchConfirmationId%7D/get`
- **场景前置** `waybill-fulfillment#matched`
- **资源绑定** `dispatchConfirmationId` 来自 `late-waybill-fulfillment_capture_8_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-20/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-20/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-20/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f--interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d"></a>

### readConfirmationDispatch

读取资源详情

- **交互** `interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#matched`
- **关联任务** [`implementation-task-29de2dadb8ab0534fc90a0497ef8934bebfc9de76c04bea7676f157a71abd78c`](tasks.md#implementation-task-29de2dadb8ab0534fc90a0497ef8934bebfc9de76c04bea7676f157a71abd78c) · [`implementation-task-4825eb21b5b862c5988d361b9d943cf351ac4b44b0bc46fa744666ab828fba60`](tasks.md#implementation-task-4825eb21b5b862c5988d361b9d943cf351ac4b44b0bc46fa744666ab828fba60) · [`implementation-task-1ec45b9f62465b1a270a9a43f7e039241de21ed44cd4ad025d9e474ae6d9b699`](tasks.md#implementation-task-1ec45b9f62465b1a270a9a43f7e039241de21ed44cd4ad025d9e474ae6d9b699)
- **关联操作** `readConfirmationDispatch`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/18` · `implementation` `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1dispatch-confirmations~1%7BdispatchConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationDispatch.（`cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f`、`interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-20"]`、`["interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-20"]`） · `missing-source` No authored client observation for readConfirmationDispatch.（`cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f`、`interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-19"]`、`["interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-19"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationDispatch.（`cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f`、`interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-20"]`、`["interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-20"]`） · `missing-source` No authored client observation for readConfirmationDispatch.（`cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f`、`interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-19"]`、`["interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-19"]`）
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · 来源 `service`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · 来源 `service`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · 来源 `service`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id` · 来源 `service`

<a id="cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f--interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d--85d31f7030886007e31fc16db28cc1b89e3ee8f130cd27a93e2567c29a31df91"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-19`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-19`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readConfirmationDispatch` · `GET /dispatch-confirmations/{dispatchConfirmationId}` · `#/paths/~1dispatch-confirmations~1%7BdispatchConfirmationId%7D/get`
- **场景前置** `waybill-fulfillment#matched`
- **资源绑定** `dispatchConfirmationId` 来自 `late-waybill-fulfillment_capture_8_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-19/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-19/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-19/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7`](slices/cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7.json)

<a id="cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7--interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9"></a>

### readRequestDispatch

读取资源详情

- **交互** `interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#dispatch`
- **关联任务** [`implementation-task-f4f6a993c83a4354b101837a0190408882e0fbd5f09794ed3c456da7f6278934`](tasks.md#implementation-task-f4f6a993c83a4354b101837a0190408882e0fbd5f09794ed3c456da7f6278934) · [`implementation-task-8e5a2372fe63514f7e5a0889f9231710c9054f177f101099915da4c96ead2a9e`](tasks.md#implementation-task-8e5a2372fe63514f7e5a0889f9231710c9054f177f101099915da4c96ead2a9e) · [`implementation-task-63b3d90352db9221d335e3ce90aea7469e900c7d29b7c732f7b1a9a4acc077eb`](tasks.md#implementation-task-63b3d90352db9221d335e3ce90aea7469e900c7d29b7c732f7b1a9a4acc077eb)
- **关联操作** `readRequestDispatch`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/28` · `implementation` `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1dispatch-requests~1%7BdispatchRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestDispatch.（`cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7`、`interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-29"]`、`["interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-29"]`） · `missing-source` No authored client observation for readRequestDispatch.（`cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7`、`interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-30"]`、`["interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-30"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestDispatch.（`cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7`、`interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-29"]`、`["interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-29"]`） · `missing-source` No authored client observation for readRequestDispatch.（`cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7`、`interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-30"]`、`["interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-30"]`）
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465` · 来源 `service`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · 来源 `service`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · 来源 `service`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at` · 来源 `service`

<a id="cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7--interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9--b80142d1b083253d9e596e82c0f831b0a8d3247122d85d79de46d2e2edcdb1b2"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-29`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-29`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readRequestDispatch` · `GET /dispatch-requests/{dispatchRequestId}` · `#/paths/~1dispatch-requests~1%7BdispatchRequestId%7D/get`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `dispatchRequestId` 来自 `read_6_dispatchRequestId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-29/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-29/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-29/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7--interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07"></a>

### readRequestDispatch

读取资源详情

- **交互** `interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#dispatch`
- **关联任务** [`implementation-task-f4f6a993c83a4354b101837a0190408882e0fbd5f09794ed3c456da7f6278934`](tasks.md#implementation-task-f4f6a993c83a4354b101837a0190408882e0fbd5f09794ed3c456da7f6278934) · [`implementation-task-8e5a2372fe63514f7e5a0889f9231710c9054f177f101099915da4c96ead2a9e`](tasks.md#implementation-task-8e5a2372fe63514f7e5a0889f9231710c9054f177f101099915da4c96ead2a9e) · [`implementation-task-63b3d90352db9221d335e3ce90aea7469e900c7d29b7c732f7b1a9a4acc077eb`](tasks.md#implementation-task-63b3d90352db9221d335e3ce90aea7469e900c7d29b7c732f7b1a9a4acc077eb)
- **关联操作** `readRequestDispatch`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/29` · `implementation` `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1dispatch-requests~1%7BdispatchRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestDispatch.（`cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7`、`interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-29"]`、`["interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-29"]`） · `missing-source` No authored client observation for readRequestDispatch.（`cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7`、`interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-30"]`、`["interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-30"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestDispatch.（`cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7`、`interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-29"]`、`["interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-29"]`） · `missing-source` No authored client observation for readRequestDispatch.（`cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7`、`interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-30"]`、`["interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-30"]`）
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465` · 来源 `service`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · 来源 `service`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · 来源 `service`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at` · 来源 `service`

<a id="cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7--interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07--794660e5964aec485446374aed2d572c5b38fe5ec8ef48074add0de6e426569e"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-30`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-30`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readRequestDispatch` · `GET /dispatch-requests/{dispatchRequestId}` · `#/paths/~1dispatch-requests~1%7BdispatchRequestId%7D/get`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `dispatchRequestId` 来自 `read_6_dispatchRequestId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-30/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-30/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-30/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365`](slices/cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365.json)

<a id="cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365--interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef"></a>

### readRfpLoadOffer

读取资源详情

- **交互** `interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef`
- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [`implementation-task-ab0782cc1cc04819493f361658aa0f651ddfc56e5a29b494a49cf246dde8ed7b`](tasks.md#implementation-task-ab0782cc1cc04819493f361658aa0f651ddfc56e5a29b494a49cf246dde8ed7b) · [`implementation-task-ae879dbdccaa43719b945ba29de253a855c7ea8fda4cb96d451a59fedcf864e5`](tasks.md#implementation-task-ae879dbdccaa43719b945ba29de253a855c7ea8fda4cb96d451a59fedcf864e5) · [`implementation-task-f3be6744b2364e6767267aab7581fa10b5b3ba5ca6881fd4e1a77e07b0e75263`](tasks.md#implementation-task-f3be6744b2364e6767267aab7581fa10b5b3ba5ca6881fd4e1a77e07b0e75263)
- **关联操作** `readRfpLoadOffer`
- **来源** `story` `read.context-freight-matching-0fab5e287552` `#/steps/6` · `implementation` `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers~1%7BofferId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRfpLoadOffer.（`cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365`、`interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-7"]`、`["interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-7"]`） · `missing-source` No authored client observation for readRfpLoadOffer.（`cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365`、`interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-8"]`、`["interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-8"]`）
- **任务缺口** `missing-source` No authored client observation for readRfpLoadOffer.（`cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365`、`interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-7"]`、`["interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-7"]`） · `missing-source` No authored client observation for readRfpLoadOffer.（`cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365`、`interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-8"]`、`["interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-8"]`）
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination` · 来源 `service`

<a id="cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365--interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef--2e12df7f9bea9cb9c7007bfabbc67fcb84184617f6f71952973d32385de6f430"></a>

#### `read.context-freight-matching-0fab5e287552` / `read.context-freight-matching-0fab5e287552#get-7`

- **故事步骤** `read.context-freight-matching-0fab5e287552` · `get-7`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `readRfpLoadOffer` · `GET /load-offers/{offerId}` · `#/paths/~1load-offers~1%7BofferId%7D/get`
- **场景前置** `waybill-fulfillment-freight-matching#post-load`
- **资源绑定** `offerId` 来自 `waybill-fulfillment-freight-matching_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-7/link/self` · `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-7/schema` · `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-7/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365--interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354"></a>

### readRfpLoadOffer

读取资源详情

- **交互** `interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354`
- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [`implementation-task-ab0782cc1cc04819493f361658aa0f651ddfc56e5a29b494a49cf246dde8ed7b`](tasks.md#implementation-task-ab0782cc1cc04819493f361658aa0f651ddfc56e5a29b494a49cf246dde8ed7b) · [`implementation-task-ae879dbdccaa43719b945ba29de253a855c7ea8fda4cb96d451a59fedcf864e5`](tasks.md#implementation-task-ae879dbdccaa43719b945ba29de253a855c7ea8fda4cb96d451a59fedcf864e5) · [`implementation-task-f3be6744b2364e6767267aab7581fa10b5b3ba5ca6881fd4e1a77e07b0e75263`](tasks.md#implementation-task-f3be6744b2364e6767267aab7581fa10b5b3ba5ca6881fd4e1a77e07b0e75263)
- **关联操作** `readRfpLoadOffer`
- **来源** `story` `read.context-freight-matching-0fab5e287552` `#/steps/7` · `implementation` `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers~1%7BofferId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRfpLoadOffer.（`cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365`、`interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-7"]`、`["interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-7"]`） · `missing-source` No authored client observation for readRfpLoadOffer.（`cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365`、`interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-8"]`、`["interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-8"]`）
- **任务缺口** `missing-source` No authored client observation for readRfpLoadOffer.（`cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365`、`interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-7"]`、`["interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-7"]`） · `missing-source` No authored client observation for readRfpLoadOffer.（`cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365`、`interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-8"]`、`["interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-8"]`）
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · 来源 `service`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination` · 来源 `service`

<a id="cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365--interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354--856dd01dd2335dab6bdc3476e939c329459ea2becbf2d8479eeeda7abc6058c2"></a>

#### `read.context-freight-matching-0fab5e287552` / `read.context-freight-matching-0fab5e287552#get-8`

- **故事步骤** `read.context-freight-matching-0fab5e287552` · `get-8`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `readRfpLoadOffer` · `GET /load-offers/{offerId}` · `#/paths/~1load-offers~1%7BofferId%7D/get`
- **场景前置** `waybill-fulfillment-freight-matching#post-load`
- **资源绑定** `offerId` 来自 `waybill-fulfillment-freight-matching_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-8/link/self` · `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-8/schema` · `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-8/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3`](slices/cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3.json)

<a id="cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3--interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9"></a>

### readConfirmationFreightPayment

读取资源详情

- **交互** `interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#paid`
- **关联任务** [`implementation-task-0667172f47c8aba35965dde7af2ad3a96f6f6aff1659f427eb3ea789fbcfcef2`](tasks.md#implementation-task-0667172f47c8aba35965dde7af2ad3a96f6f6aff1659f427eb3ea789fbcfcef2) · [`implementation-task-9a317c46356ebaf251628ccd14ec460cabe76fcd8cfeb473305ea4da006a22ad`](tasks.md#implementation-task-9a317c46356ebaf251628ccd14ec460cabe76fcd8cfeb473305ea4da006a22ad) · [`implementation-task-a4fb5ca0337ecf417a85680a848829904d5ca26c51c096f526fca58ea8f9a814`](tasks.md#implementation-task-a4fb5ca0337ecf417a85680a848829904d5ca26c51c096f526fca58ea8f9a814)
- **关联操作** `readConfirmationFreightPayment`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/10` · `implementation` `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1` `#/paths/~1freight-payment-confirmations~1%7BfreightPaymentConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationFreightPayment.（`cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3`、`interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-11"]`、`["interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-11"]`） · `missing-source` No authored client observation for readConfirmationFreightPayment.（`cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3`、`interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-12"]`、`["interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-12"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationFreightPayment.（`cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3`、`interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-11"]`、`["interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-11"]`） · `missing-source` No authored client observation for readConfirmationFreightPayment.（`cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3`、`interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-12"]`、`["interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-12"]`）
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · 来源 `service`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · 来源 `service`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · 来源 `service`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor` · 来源 `service`

<a id="cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3--interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9--d010aef8318ebf6d3fba75ac4726a2ff4742d48cc68f30b427b54b016a5e957c"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-11`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-11`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `readConfirmationFreightPayment` · `GET /freight-payment-confirmations/{freightPaymentConfirmationId}` · `#/paths/~1freight-payment-confirmations~1%7BfreightPaymentConfirmationId%7D/get`
- **场景前置** `late-settlement#paid`
- **资源绑定** `freightPaymentConfirmationId` 来自 `read_23_freightPaymentConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-11/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-11/schema` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-11/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3--interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04"></a>

### readConfirmationFreightPayment

读取资源详情

- **交互** `interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#paid`
- **关联任务** [`implementation-task-0667172f47c8aba35965dde7af2ad3a96f6f6aff1659f427eb3ea789fbcfcef2`](tasks.md#implementation-task-0667172f47c8aba35965dde7af2ad3a96f6f6aff1659f427eb3ea789fbcfcef2) · [`implementation-task-9a317c46356ebaf251628ccd14ec460cabe76fcd8cfeb473305ea4da006a22ad`](tasks.md#implementation-task-9a317c46356ebaf251628ccd14ec460cabe76fcd8cfeb473305ea4da006a22ad) · [`implementation-task-a4fb5ca0337ecf417a85680a848829904d5ca26c51c096f526fca58ea8f9a814`](tasks.md#implementation-task-a4fb5ca0337ecf417a85680a848829904d5ca26c51c096f526fca58ea8f9a814)
- **关联操作** `readConfirmationFreightPayment`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/11` · `implementation` `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1` `#/paths/~1freight-payment-confirmations~1%7BfreightPaymentConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationFreightPayment.（`cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3`、`interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-11"]`、`["interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-11"]`） · `missing-source` No authored client observation for readConfirmationFreightPayment.（`cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3`、`interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-12"]`、`["interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-12"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationFreightPayment.（`cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3`、`interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-11"]`、`["interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-11"]`） · `missing-source` No authored client observation for readConfirmationFreightPayment.（`cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3`、`interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-12"]`、`["interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-12"]`）
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · 来源 `service`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · 来源 `service`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · 来源 `service`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor` · 来源 `service`

<a id="cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3--interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04--f072f2decede07864e20e2d3efa4c18e40de9741a7db5f6c94244e63e0efe96c"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-12`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-12`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `readConfirmationFreightPayment` · `GET /freight-payment-confirmations/{freightPaymentConfirmationId}` · `#/paths/~1freight-payment-confirmations~1%7BfreightPaymentConfirmationId%7D/get`
- **场景前置** `late-settlement#paid`
- **资源绑定** `freightPaymentConfirmationId` 来自 `read_23_freightPaymentConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-12/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-12/schema` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-12/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a`](slices/cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a.json)

<a id="cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a--interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0"></a>

### readContractFreightSettlement

读取资源详情

- **交互** `interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#settle`
- **关联任务** [`implementation-task-c6d67a89bd3762800ced52a7789805f40c27f634fe12857c985e3c636da60e13`](tasks.md#implementation-task-c6d67a89bd3762800ced52a7789805f40c27f634fe12857c985e3c636da60e13) · [`implementation-task-d2d38a562626bf83b29b917c88016fa25f7086f8b475173f3574463ecad77e99`](tasks.md#implementation-task-d2d38a562626bf83b29b917c88016fa25f7086f8b475173f3574463ecad77e99) · [`implementation-task-9f2031bbbbf5f462774eaca4250e0421e806e507ace7279980947d66e2188aa0`](tasks.md#implementation-task-9f2031bbbbf5f462774eaca4250e0421e806e507ace7279980947d66e2188aa0)
- **关联操作** `readContractFreightSettlement`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/14` · `implementation` `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8` `#/paths/~1freight-settlements~1%7BcontractId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readContractFreightSettlement.（`cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a`、`interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-15"]`、`["interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-15"]`） · `missing-source` No authored client observation for readContractFreightSettlement.（`cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a`、`interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-16"]`、`["interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-16"]`）
- **任务缺口** `missing-source` No authored client observation for readContractFreightSettlement.（`cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a`、`interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-15"]`、`["interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-15"]`） · `missing-source` No authored client observation for readContractFreightSettlement.（`cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a`、`interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-16"]`、`["interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-16"]`）
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor` · 来源 `service`

<a id="cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a--interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0--39935d31977b543af4f92520f7554693b2cd5b3bdef5eb753ed5593b47173ba0"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-15`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-15`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `readContractFreightSettlement` · `GET /freight-settlements/{contractId}` · `#/paths/~1freight-settlements~1%7BcontractId%7D/get`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-15/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-15/schema` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-15/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a--interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896"></a>

### readContractFreightSettlement

读取资源详情

- **交互** `interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle`
- **关联任务** [`implementation-task-c6d67a89bd3762800ced52a7789805f40c27f634fe12857c985e3c636da60e13`](tasks.md#implementation-task-c6d67a89bd3762800ced52a7789805f40c27f634fe12857c985e3c636da60e13) · [`implementation-task-d2d38a562626bf83b29b917c88016fa25f7086f8b475173f3574463ecad77e99`](tasks.md#implementation-task-d2d38a562626bf83b29b917c88016fa25f7086f8b475173f3574463ecad77e99) · [`implementation-task-9f2031bbbbf5f462774eaca4250e0421e806e507ace7279980947d66e2188aa0`](tasks.md#implementation-task-9f2031bbbbf5f462774eaca4250e0421e806e507ace7279980947d66e2188aa0)
- **关联操作** `readContractFreightSettlement`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/15` · `implementation` `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8` `#/paths/~1freight-settlements~1%7BcontractId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readContractFreightSettlement.（`cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a`、`interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-15"]`、`["interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-15"]`） · `missing-source` No authored client observation for readContractFreightSettlement.（`cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a`、`interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-16"]`、`["interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-16"]`）
- **任务缺口** `missing-source` No authored client observation for readContractFreightSettlement.（`cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a`、`interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-15"]`、`["interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-15"]`） · `missing-source` No authored client observation for readContractFreightSettlement.（`cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a`、`interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-16"]`、`["interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-16"]`）
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · 来源 `service`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor` · 来源 `service`

<a id="cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a--interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896--258244172d5296cd9161752099df53522efcd15f1015604e5e158b223aa86f6b"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-16`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-16`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `readContractFreightSettlement` · `GET /freight-settlements/{contractId}` · `#/paths/~1freight-settlements~1%7BcontractId%7D/get`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-16/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-16/schema` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-16/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4`](slices/cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4.json)

<a id="cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4--interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067"></a>

### readRequestLoading

读取资源详情

- **交互** `interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#load`
- **关联任务** [`implementation-task-7dd34c2df2adc842bb6087f22baf162810149bd0ea53e296ee2b5e26db095a6a`](tasks.md#implementation-task-7dd34c2df2adc842bb6087f22baf162810149bd0ea53e296ee2b5e26db095a6a) · [`implementation-task-939c0a3708bf5eb0b2a08bc1121e6c9928f564ff85dae7b3088dd0491474282d`](tasks.md#implementation-task-939c0a3708bf5eb0b2a08bc1121e6c9928f564ff85dae7b3088dd0491474282d) · [`implementation-task-33db1f860e33d308f4cf6ddcb95a53c2f6b77b9c52bfc682c34cec7cee94dc27`](tasks.md#implementation-task-33db1f860e33d308f4cf6ddcb95a53c2f6b77b9c52bfc682c34cec7cee94dc27)
- **关联操作** `readRequestLoading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/30` · `implementation` `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1loading-requests~1%7BloadingRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestLoading.（`cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4`、`interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-31"]`、`["interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-31"]`） · `missing-source` No authored client observation for readRequestLoading.（`cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4`、`interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-32"]`、`["interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-32"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestLoading.（`cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4`、`interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-31"]`、`["interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-31"]`） · `missing-source` No authored client observation for readRequestLoading.（`cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4`、`interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-32"]`、`["interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-32"]`）
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · 来源 `service`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · 来源 `service`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · 来源 `service`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at` · 来源 `service`

<a id="cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4--interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067--bb1299f4ec2fe97dac06bb5a8f8522c51b582a18d2152a52d96cda3b76f2faad"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-31`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-31`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readRequestLoading` · `GET /loading-requests/{loadingRequestId}` · `#/paths/~1loading-requests~1%7BloadingRequestId%7D/get`
- **场景前置** `waybill-fulfillment#load`
- **资源绑定** `loadingRequestId` 来自 `late-waybill-fulfillment_capture_10_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-31/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-31/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-31/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4--interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66"></a>

### readRequestLoading

读取资源详情

- **交互** `interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#load`
- **关联任务** [`implementation-task-7dd34c2df2adc842bb6087f22baf162810149bd0ea53e296ee2b5e26db095a6a`](tasks.md#implementation-task-7dd34c2df2adc842bb6087f22baf162810149bd0ea53e296ee2b5e26db095a6a) · [`implementation-task-939c0a3708bf5eb0b2a08bc1121e6c9928f564ff85dae7b3088dd0491474282d`](tasks.md#implementation-task-939c0a3708bf5eb0b2a08bc1121e6c9928f564ff85dae7b3088dd0491474282d) · [`implementation-task-33db1f860e33d308f4cf6ddcb95a53c2f6b77b9c52bfc682c34cec7cee94dc27`](tasks.md#implementation-task-33db1f860e33d308f4cf6ddcb95a53c2f6b77b9c52bfc682c34cec7cee94dc27)
- **关联操作** `readRequestLoading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/31` · `implementation` `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1loading-requests~1%7BloadingRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestLoading.（`cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4`、`interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-31"]`、`["interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-31"]`） · `missing-source` No authored client observation for readRequestLoading.（`cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4`、`interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-32"]`、`["interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-32"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestLoading.（`cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4`、`interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-31"]`、`["interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-31"]`） · `missing-source` No authored client observation for readRequestLoading.（`cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4`、`interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-32"]`、`["interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-32"]`）
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · 来源 `service`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · 来源 `service`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · 来源 `service`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at` · 来源 `service`

<a id="cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4--interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66--3f0c081f0628ba1966fb53e7456c95ecccd31e14dff19729d558a62cf1c248e0"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-32`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-32`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readRequestLoading` · `GET /loading-requests/{loadingRequestId}` · `#/paths/~1loading-requests~1%7BloadingRequestId%7D/get`
- **场景前置** `waybill-fulfillment#load`
- **资源绑定** `loadingRequestId` 来自 `late-waybill-fulfillment_capture_10_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-32/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-32/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-32/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14`](slices/cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14.json)

<a id="cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14--interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0"></a>

### readRequestCargoSignoff

读取资源详情

- **交互** `interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#ask-signoff`
- **关联任务** [`implementation-task-5ef4c2839e4de9ec2ac64017ec0e9491d10e74c7104efdd831677524172d4551`](tasks.md#implementation-task-5ef4c2839e4de9ec2ac64017ec0e9491d10e74c7104efdd831677524172d4551) · [`implementation-task-2aeae6d59c33910eb1ac130e946ccbeba7bf765e792ad161ca76cf60e7645058`](tasks.md#implementation-task-2aeae6d59c33910eb1ac130e946ccbeba7bf765e792ad161ca76cf60e7645058) · [`implementation-task-64eb3c4e5898a69d962bd6d5b95cf8b33c0ec156397f273212ebd2fb91b34280`](tasks.md#implementation-task-64eb3c4e5898a69d962bd6d5b95cf8b33c0ec156397f273212ebd2fb91b34280)
- **关联操作** `readRequestCargoSignoff`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/27` · `implementation` `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1cargo-signoff-requests~1%7BcargoSignoffRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestCargoSignoff.（`cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14`、`interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-28"]`、`["interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-28"]`） · `missing-source` No authored client observation for readRequestCargoSignoff.（`cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14`、`interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-27"]`、`["interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-27"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestCargoSignoff.（`cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14`、`interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-28"]`、`["interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-28"]`） · `missing-source` No authored client observation for readRequestCargoSignoff.（`cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14`、`interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-27"]`、`["interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-27"]`）
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158` · 来源 `service`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · 来源 `service`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · 来源 `service`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at` · 来源 `service`

<a id="cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14--interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0--5e35de35d67816acc9d1adb9b0ddde5693550c9b09281a183ac951e7d4aadd09"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-28`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-28`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `readRequestCargoSignoff` · `GET /cargo-signoff-requests/{cargoSignoffRequestId}` · `#/paths/~1cargo-signoff-requests~1%7BcargoSignoffRequestId%7D/get`
- **场景前置** `late-waybill-fulfillment#ask-signoff`
- **资源绑定** `cargoSignoffRequestId` 来自 `late-waybill-fulfillment_capture_17_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-28/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-28/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-28/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14--interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7"></a>

### readRequestCargoSignoff

读取资源详情

- **交互** `interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#ask-signoff`
- **关联任务** [`implementation-task-5ef4c2839e4de9ec2ac64017ec0e9491d10e74c7104efdd831677524172d4551`](tasks.md#implementation-task-5ef4c2839e4de9ec2ac64017ec0e9491d10e74c7104efdd831677524172d4551) · [`implementation-task-2aeae6d59c33910eb1ac130e946ccbeba7bf765e792ad161ca76cf60e7645058`](tasks.md#implementation-task-2aeae6d59c33910eb1ac130e946ccbeba7bf765e792ad161ca76cf60e7645058) · [`implementation-task-64eb3c4e5898a69d962bd6d5b95cf8b33c0ec156397f273212ebd2fb91b34280`](tasks.md#implementation-task-64eb3c4e5898a69d962bd6d5b95cf8b33c0ec156397f273212ebd2fb91b34280)
- **关联操作** `readRequestCargoSignoff`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/26` · `implementation` `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1cargo-signoff-requests~1%7BcargoSignoffRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestCargoSignoff.（`cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14`、`interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-28"]`、`["interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-28"]`） · `missing-source` No authored client observation for readRequestCargoSignoff.（`cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14`、`interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-27"]`、`["interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-27"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestCargoSignoff.（`cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14`、`interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-28"]`、`["interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-28"]`） · `missing-source` No authored client observation for readRequestCargoSignoff.（`cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14`、`interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-27"]`、`["interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-27"]`）
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158` · 来源 `service`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · 来源 `service`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · 来源 `service`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at` · 来源 `service`

<a id="cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14--interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7--f3c5ce165065fc3d604e10f8da852a56e94367d4405c30568191dcd6ffec12b5"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-27`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-27`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `readRequestCargoSignoff` · `GET /cargo-signoff-requests/{cargoSignoffRequestId}` · `#/paths/~1cargo-signoff-requests~1%7BcargoSignoffRequestId%7D/get`
- **场景前置** `late-waybill-fulfillment#ask-signoff`
- **资源绑定** `cargoSignoffRequestId` 来自 `late-waybill-fulfillment_capture_17_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-27/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-27/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-27/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643`](slices/cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643.json)

<a id="cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643--interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc"></a>

### readProposalFreightQuote

读取资源详情

- **交互** `interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc`
- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#quote`
- **关联任务** [`implementation-task-a0d84f5786f2dc3ca1bc3fa566d9ceb228fcbd859dd3b018cfffce4e2ef96976`](tasks.md#implementation-task-a0d84f5786f2dc3ca1bc3fa566d9ceb228fcbd859dd3b018cfffce4e2ef96976) · [`implementation-task-8523f3f2974bb15f7eb9e7987a1fec9c5275749878b41d040da643a0c77f1a76`](tasks.md#implementation-task-8523f3f2974bb15f7eb9e7987a1fec9c5275749878b41d040da643a0c77f1a76) · [`implementation-task-73a725c91397f2c6748d40e8f6f585ece6207e96366faf16b628d00369610e47`](tasks.md#implementation-task-73a725c91397f2c6748d40e8f6f585ece6207e96366faf16b628d00369610e47)
- **关联操作** `readProposalFreightQuote`
- **来源** `story` `read.context-freight-matching-0fab5e287552` `#/steps/4` · `implementation` `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readProposalFreightQuote.（`cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643`、`interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-5"]`、`["interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-5"]`） · `missing-source` No authored client observation for readProposalFreightQuote.（`cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643`、`interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-6"]`、`["interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-6"]`）
- **任务缺口** `missing-source` No authored client observation for readProposalFreightQuote.（`cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643`、`interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-5"]`、`["interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-5"]`） · `missing-source` No authored client observation for readProposalFreightQuote.（`cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643`、`interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-6"]`、`["interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-6"]`）
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by` · 来源 `service`

<a id="cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643--interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc--f8e6e7fec60f9212afe32049ae87f399fba74603a290d0d22c3243de0cd3a304"></a>

#### `read.context-freight-matching-0fab5e287552` / `read.context-freight-matching-0fab5e287552#get-5`

- **故事步骤** `read.context-freight-matching-0fab5e287552` · `get-5`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}` · `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **场景前置** `waybill-fulfillment-freight-matching#quote`
- **资源绑定** `freightQuoteId` 来自 `read_2_freightQuoteId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-5/link/self` · `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-5/schema` · `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-5/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643--interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f"></a>

### readProposalFreightQuote

读取资源详情

- **交互** `interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f`
- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#quote`
- **关联任务** [`implementation-task-a0d84f5786f2dc3ca1bc3fa566d9ceb228fcbd859dd3b018cfffce4e2ef96976`](tasks.md#implementation-task-a0d84f5786f2dc3ca1bc3fa566d9ceb228fcbd859dd3b018cfffce4e2ef96976) · [`implementation-task-8523f3f2974bb15f7eb9e7987a1fec9c5275749878b41d040da643a0c77f1a76`](tasks.md#implementation-task-8523f3f2974bb15f7eb9e7987a1fec9c5275749878b41d040da643a0c77f1a76) · [`implementation-task-73a725c91397f2c6748d40e8f6f585ece6207e96366faf16b628d00369610e47`](tasks.md#implementation-task-73a725c91397f2c6748d40e8f6f585ece6207e96366faf16b628d00369610e47)
- **关联操作** `readProposalFreightQuote`
- **来源** `story` `read.context-freight-matching-0fab5e287552` `#/steps/5` · `implementation` `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readProposalFreightQuote.（`cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643`、`interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-5"]`、`["interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-5"]`） · `missing-source` No authored client observation for readProposalFreightQuote.（`cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643`、`interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-6"]`、`["interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-6"]`）
- **任务缺口** `missing-source` No authored client observation for readProposalFreightQuote.（`cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643`、`interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-5"]`、`["interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-5"]`） · `missing-source` No authored client observation for readProposalFreightQuote.（`cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643`、`interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-6"]`、`["interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-6"]`）
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by` · 来源 `service`

<a id="cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643--interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f--6ebacdbcaca737937dcd1606426aba35612466d626684fa5dc0f56ef03ba9c28"></a>

#### `read.context-freight-matching-0fab5e287552` / `read.context-freight-matching-0fab5e287552#get-6`

- **故事步骤** `read.context-freight-matching-0fab5e287552` · `get-6`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}` · `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **场景前置** `waybill-fulfillment-freight-matching#quote`
- **资源绑定** `freightQuoteId` 来自 `read_2_freightQuoteId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-6/link/self` · `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-6/schema` · `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-6/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982`](slices/cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982.json)

<a id="cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982--interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e"></a>

### read-from-request.unloadingConfirmationUnloading

读取资源详情

- **交互** `interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#arrived` · `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-82e36f070ea8a3bd1eaf7bd5bee9c2e6b0fedbf2d3994eb0b137206276541458`](tasks.md#implementation-task-82e36f070ea8a3bd1eaf7bd5bee9c2e6b0fedbf2d3994eb0b137206276541458) · [`implementation-task-53beaa1cfe583535f28696613fd0a10079be420a670d32b9e36fde6ec0458fac`](tasks.md#implementation-task-53beaa1cfe583535f28696613fd0a10079be420a670d32b9e36fde6ec0458fac) · [`implementation-task-afb27fa2a7d890bedaf2884848f5847ca314bf6921ffb6ab95221418bf3f9f34`](tasks.md#implementation-task-afb27fa2a7d890bedaf2884848f5847ca314bf6921ffb6ab95221418bf3f9f34)
- **关联操作** `read-from-request.unloadingConfirmationUnloading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/15` · `implementation` `route.read-from-00b1db17-3200-570d-b681-29c7953cbfb9.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.unloadingConfirmationUnloading.（`cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982`、`interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-16"]`、`["interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-16"]`） · `missing-source` No authored client observation for read-from-request.unloadingConfirmationUnloading.（`cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982`、`interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-15"]`、`["interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-15"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.unloadingConfirmationUnloading.（`cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982`、`interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-16"]`、`["interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-16"]`） · `missing-source` No authored client observation for read-from-request.unloadingConfirmationUnloading.（`cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982`、`interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-15"]`、`["interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-15"]`）
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.id` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.late_days` · 来源 `service`

<a id="cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982--interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e--55f7bc1facc14eda24fc75cd22e18dc6fb1f8a9ed872e437c47b61efc20375d0"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-16`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-16`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-request.unloadingConfirmationUnloading` · `GET /waybills/{contractId}/unloading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/get`
- **场景前置** `late-waybill-fulfillment#arrived` · `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-16/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-16/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982--interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a"></a>

### read-from-request.unloadingConfirmationUnloading

读取资源详情

- **交互** `interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#arrived` · `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-82e36f070ea8a3bd1eaf7bd5bee9c2e6b0fedbf2d3994eb0b137206276541458`](tasks.md#implementation-task-82e36f070ea8a3bd1eaf7bd5bee9c2e6b0fedbf2d3994eb0b137206276541458) · [`implementation-task-53beaa1cfe583535f28696613fd0a10079be420a670d32b9e36fde6ec0458fac`](tasks.md#implementation-task-53beaa1cfe583535f28696613fd0a10079be420a670d32b9e36fde6ec0458fac) · [`implementation-task-afb27fa2a7d890bedaf2884848f5847ca314bf6921ffb6ab95221418bf3f9f34`](tasks.md#implementation-task-afb27fa2a7d890bedaf2884848f5847ca314bf6921ffb6ab95221418bf3f9f34)
- **关联操作** `read-from-request.unloadingConfirmationUnloading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/14` · `implementation` `route.read-from-00b1db17-3200-570d-b681-29c7953cbfb9.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.unloadingConfirmationUnloading.（`cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982`、`interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-16"]`、`["interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-16"]`） · `missing-source` No authored client observation for read-from-request.unloadingConfirmationUnloading.（`cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982`、`interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-15"]`、`["interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-15"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.unloadingConfirmationUnloading.（`cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982`、`interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-16"]`、`["interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-16"]`） · `missing-source` No authored client observation for read-from-request.unloadingConfirmationUnloading.（`cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982`、`interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-15"]`、`["interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-15"]`）
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.id` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · 来源 `service`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.late_days` · 来源 `service`

<a id="cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982--interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a--b7f3e07b0f4aa7963e334a29b6d354a9f18a09d3b0dd3e15977c14ec88e16794"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-15`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-15`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-request.unloadingConfirmationUnloading` · `GET /waybills/{contractId}/unloading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/get`
- **场景前置** `late-waybill-fulfillment#arrived` · `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-15/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-15/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324`](slices/cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324.json)

<a id="cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324--interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed"></a>

### read-from-request.freight-paymentConfirmationFreightPayment

读取资源详情

- **交互** `interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle`
- **关联任务** [`implementation-task-4137ba8817b9f8d699179d0ced7a31719df3ed40c6743dbcba6eabd465c0ef4a`](tasks.md#implementation-task-4137ba8817b9f8d699179d0ced7a31719df3ed40c6743dbcba6eabd465c0ef4a) · [`implementation-task-02ea2c63d8d894cc86f02cd31fc5ccd30a2f644958d57bfd6a21df7ab2082d16`](tasks.md#implementation-task-02ea2c63d8d894cc86f02cd31fc5ccd30a2f644958d57bfd6a21df7ab2082d16) · [`implementation-task-63194cc08edbfe1ec26cdaf670c76293ce2e1719bdad036f52a551906bfa9750`](tasks.md#implementation-task-63194cc08edbfe1ec26cdaf670c76293ce2e1719bdad036f52a551906bfa9750)
- **关联操作** `read-from-request.freight-paymentConfirmationFreightPayment`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/7` · `implementation` `route.read-from-107e3743-f9cc-5238-808b-121c32be78f7.e3b3cdc3-ec40-5c50-83d4-d102866addd1` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.freight-paymentConfirmationFreightPayment.（`cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324`、`interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-8"]`、`["interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-8"]`） · `missing-source` No authored client observation for read-from-request.freight-paymentConfirmationFreightPayment.（`cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324`、`interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-7"]`、`["interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-7"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.freight-paymentConfirmationFreightPayment.（`cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324`、`interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-8"]`、`["interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-8"]`） · `missing-source` No authored client observation for read-from-request.freight-paymentConfirmationFreightPayment.（`cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324`、`interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-7"]`、`["interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-7"]`）
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · 来源 `service`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · 来源 `service`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · 来源 `service`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor` · 来源 `service`

<a id="cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324--interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed--b90962934a338543fd923c63c5a947ab33589d7edb1353cd3145c03485d52076"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-8`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-8`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `read-from-request.freight-paymentConfirmationFreightPayment` · `GET /freight-settlements/{contractId}/freight-payment/confirmation` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/get`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-8/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-8/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324--interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f"></a>

### read-from-request.freight-paymentConfirmationFreightPayment

读取资源详情

- **交互** `interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#settle`
- **关联任务** [`implementation-task-4137ba8817b9f8d699179d0ced7a31719df3ed40c6743dbcba6eabd465c0ef4a`](tasks.md#implementation-task-4137ba8817b9f8d699179d0ced7a31719df3ed40c6743dbcba6eabd465c0ef4a) · [`implementation-task-02ea2c63d8d894cc86f02cd31fc5ccd30a2f644958d57bfd6a21df7ab2082d16`](tasks.md#implementation-task-02ea2c63d8d894cc86f02cd31fc5ccd30a2f644958d57bfd6a21df7ab2082d16) · [`implementation-task-63194cc08edbfe1ec26cdaf670c76293ce2e1719bdad036f52a551906bfa9750`](tasks.md#implementation-task-63194cc08edbfe1ec26cdaf670c76293ce2e1719bdad036f52a551906bfa9750)
- **关联操作** `read-from-request.freight-paymentConfirmationFreightPayment`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/6` · `implementation` `route.read-from-107e3743-f9cc-5238-808b-121c32be78f7.e3b3cdc3-ec40-5c50-83d4-d102866addd1` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.freight-paymentConfirmationFreightPayment.（`cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324`、`interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-8"]`、`["interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-8"]`） · `missing-source` No authored client observation for read-from-request.freight-paymentConfirmationFreightPayment.（`cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324`、`interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-7"]`、`["interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-7"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.freight-paymentConfirmationFreightPayment.（`cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324`、`interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-8"]`、`["interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-8"]`） · `missing-source` No authored client observation for read-from-request.freight-paymentConfirmationFreightPayment.（`cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324`、`interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-7"]`、`["interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-7"]`）
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · 来源 `service`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · 来源 `service`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · 来源 `service`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor` · 来源 `service`

<a id="cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324--interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f--2f100f471938345a0652108498c27d2fe7a5d08be25f8c58c6c37d7bbe264ae1"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-7`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-7`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `read-from-request.freight-paymentConfirmationFreightPayment` · `GET /freight-settlements/{contractId}/freight-payment/confirmation` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/get`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-7/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-7/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5`](slices/cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5.json)

<a id="cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5--interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186"></a>

### read-from-request.invoiceConfirmationInvoice

读取资源详情

- **交互** `interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#settle`
- **关联任务** [`implementation-task-cca7662c2cd268f8bd748318022d8f76f24488b06b0cf922b5bf10063d686093`](tasks.md#implementation-task-cca7662c2cd268f8bd748318022d8f76f24488b06b0cf922b5bf10063d686093) · [`implementation-task-cf7c3561e6724491d8a241d8e830cd5947bad56c9c69844cdd5e7ef1512e215b`](tasks.md#implementation-task-cf7c3561e6724491d8a241d8e830cd5947bad56c9c69844cdd5e7ef1512e215b) · [`implementation-task-a87337a8bbe9561315d958d48291c119ba4cd5288ac25a38006e907549f77f9a`](tasks.md#implementation-task-a87337a8bbe9561315d958d48291c119ba4cd5288ac25a38006e907549f77f9a)
- **关联操作** `read-from-request.invoiceConfirmationInvoice`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/8` · `implementation` `route.read-from-14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.a8a02748-5b96-5a8c-a0c5-c486d7d9e858` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.invoiceConfirmationInvoice.（`cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5`、`interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-9"]`、`["interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-9"]`） · `missing-source` No authored client observation for read-from-request.invoiceConfirmationInvoice.（`cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5`、`interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-10"]`、`["interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-10"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.invoiceConfirmationInvoice.（`cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5`、`interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-9"]`、`["interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-9"]`） · `missing-source` No authored client observation for read-from-request.invoiceConfirmationInvoice.（`cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5`、`interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-10"]`、`["interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-10"]`）
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor` · 来源 `service`

<a id="cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5--interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186--ce045cb3b3af825e22597703b981c38b3cca103c94ddba30e7a17addd68f25fb"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-9`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-9`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `read-from-request.invoiceConfirmationInvoice` · `GET /freight-settlements/{contractId}/invoice/confirmation` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/get`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-9/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-9/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5--interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1"></a>

### read-from-request.invoiceConfirmationInvoice

读取资源详情

- **交互** `interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle`
- **关联任务** [`implementation-task-cca7662c2cd268f8bd748318022d8f76f24488b06b0cf922b5bf10063d686093`](tasks.md#implementation-task-cca7662c2cd268f8bd748318022d8f76f24488b06b0cf922b5bf10063d686093) · [`implementation-task-cf7c3561e6724491d8a241d8e830cd5947bad56c9c69844cdd5e7ef1512e215b`](tasks.md#implementation-task-cf7c3561e6724491d8a241d8e830cd5947bad56c9c69844cdd5e7ef1512e215b) · [`implementation-task-a87337a8bbe9561315d958d48291c119ba4cd5288ac25a38006e907549f77f9a`](tasks.md#implementation-task-a87337a8bbe9561315d958d48291c119ba4cd5288ac25a38006e907549f77f9a)
- **关联操作** `read-from-request.invoiceConfirmationInvoice`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/9` · `implementation` `route.read-from-14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.a8a02748-5b96-5a8c-a0c5-c486d7d9e858` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.invoiceConfirmationInvoice.（`cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5`、`interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-9"]`、`["interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-9"]`） · `missing-source` No authored client observation for read-from-request.invoiceConfirmationInvoice.（`cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5`、`interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-10"]`、`["interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-10"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.invoiceConfirmationInvoice.（`cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5`、`interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-9"]`、`["interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-9"]`） · `missing-source` No authored client observation for read-from-request.invoiceConfirmationInvoice.（`cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5`、`interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-10"]`、`["interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-10"]`）
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · 来源 `service`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor` · 来源 `service`

<a id="cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5--interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1--ad6747cfe6ef2cbc1e5720e18bdcd199e8b6651c330a131219e2c33aadb880fc"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-10`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-10`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `read-from-request.invoiceConfirmationInvoice` · `GET /freight-settlements/{contractId}/invoice/confirmation` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/get`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-10/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-10/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74`](slices/cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74.json)

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74--interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e"></a>

### read-from-contract.waybillRequestDispatch

读取资源详情

- **交互** `interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-ca01ff0a1c2f4b7514e738d7245a6a3c0ddb03a312a6dfb6c9df7d2b2b25785d`](tasks.md#implementation-task-ca01ff0a1c2f4b7514e738d7245a6a3c0ddb03a312a6dfb6c9df7d2b2b25785d) · [`implementation-task-99fd4356bee831cdd5c8781d3d5693a1f03bc6bb43fb2dd462ffc9d22ac4a3dd`](tasks.md#implementation-task-99fd4356bee831cdd5c8781d3d5693a1f03bc6bb43fb2dd462ffc9d22ac4a3dd) · [`implementation-task-8ff2552f6f797071fc36bfcf531d27881af49766879ac1d41a29c3908757b118`](tasks.md#implementation-task-8ff2552f6f797071fc36bfcf531d27881af49766879ac1d41a29c3908757b118)
- **关联操作** `read-from-contract.waybillRequestDispatch`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/3` · `implementation` `route.read-from-7d907933-1d49-5cf9-938b-3e695b1a4e7b.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestDispatch.（`cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74`、`interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-4"]`、`["interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-4"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestDispatch.（`cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74`、`interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-3"]`、`["interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-3"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestDispatch.（`cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74`、`interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-4"]`、`["interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-4"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestDispatch.（`cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74`、`interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-3"]`、`["interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-3"]`）
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465` · 来源 `service`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · 来源 `service`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · 来源 `service`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74--interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e--62d2b6dd08cbfe86064438c5eeb70dee62d987db69068b7d2bd5f310cbd65270"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-4`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-4`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-contract.waybillRequestDispatch` · `GET /waybills/{contractId}/dispatch` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/get`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-4/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-4/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74--interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad"></a>

### read-from-contract.waybillRequestDispatch

读取资源详情

- **交互** `interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-ca01ff0a1c2f4b7514e738d7245a6a3c0ddb03a312a6dfb6c9df7d2b2b25785d`](tasks.md#implementation-task-ca01ff0a1c2f4b7514e738d7245a6a3c0ddb03a312a6dfb6c9df7d2b2b25785d) · [`implementation-task-99fd4356bee831cdd5c8781d3d5693a1f03bc6bb43fb2dd462ffc9d22ac4a3dd`](tasks.md#implementation-task-99fd4356bee831cdd5c8781d3d5693a1f03bc6bb43fb2dd462ffc9d22ac4a3dd) · [`implementation-task-8ff2552f6f797071fc36bfcf531d27881af49766879ac1d41a29c3908757b118`](tasks.md#implementation-task-8ff2552f6f797071fc36bfcf531d27881af49766879ac1d41a29c3908757b118)
- **关联操作** `read-from-contract.waybillRequestDispatch`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/2` · `implementation` `route.read-from-7d907933-1d49-5cf9-938b-3e695b1a4e7b.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestDispatch.（`cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74`、`interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-4"]`、`["interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-4"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestDispatch.（`cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74`、`interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-3"]`、`["interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-3"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestDispatch.（`cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74`、`interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-4"]`、`["interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-4"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestDispatch.（`cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74`、`interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-3"]`、`["interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-3"]`）
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465` · 来源 `service`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · 来源 `service`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · 来源 `service`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74--interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad--d07ddc747b1853afb8519ecee84c45d7fd9198406a312d6b753f2058465ed48f"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-3`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-3`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-contract.waybillRequestDispatch` · `GET /waybills/{contractId}/dispatch` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/get`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-3/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-3/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb`](slices/cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb.json)

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb--interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522"></a>

### read-from-contract.waybillRequestLoading

读取资源详情

- **交互** `interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-20ff617ec385f89e985717ed65cb0ed20b3213c6a2aa210aaca9601455f2cf3f`](tasks.md#implementation-task-20ff617ec385f89e985717ed65cb0ed20b3213c6a2aa210aaca9601455f2cf3f) · [`implementation-task-a46412670bb639b74c257403955867e877b1cb52275099016456244cce0b2c13`](tasks.md#implementation-task-a46412670bb639b74c257403955867e877b1cb52275099016456244cce0b2c13) · [`implementation-task-ac132a001e3c4f32437c1cdfcbd6f862d0f1702d7db1dbe92d00963f2ea69236`](tasks.md#implementation-task-ac132a001e3c4f32437c1cdfcbd6f862d0f1702d7db1dbe92d00963f2ea69236)
- **关联操作** `read-from-contract.waybillRequestLoading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/4` · `implementation` `route.read-from-7d907933-1d49-5cf9-938b-3e695b1a4e7b.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestLoading.（`cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb`、`interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-5"]`、`["interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-5"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestLoading.（`cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb`、`interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-6"]`、`["interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-6"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestLoading.（`cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb`、`interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-5"]`、`["interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-5"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestLoading.（`cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb`、`interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-6"]`、`["interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-6"]`）
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · 来源 `service`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · 来源 `service`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · 来源 `service`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb--interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522--209e80f9060d9c2a310ccc05ffde7643c35f9d9a731435f87477e0b5236b6d26"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-5`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-5`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-contract.waybillRequestLoading` · `GET /waybills/{contractId}/loading` · `#/paths/~1waybills~1%7BcontractId%7D~1loading/get`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-5/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-5/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb--interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc"></a>

### read-from-contract.waybillRequestLoading

读取资源详情

- **交互** `interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-20ff617ec385f89e985717ed65cb0ed20b3213c6a2aa210aaca9601455f2cf3f`](tasks.md#implementation-task-20ff617ec385f89e985717ed65cb0ed20b3213c6a2aa210aaca9601455f2cf3f) · [`implementation-task-a46412670bb639b74c257403955867e877b1cb52275099016456244cce0b2c13`](tasks.md#implementation-task-a46412670bb639b74c257403955867e877b1cb52275099016456244cce0b2c13) · [`implementation-task-ac132a001e3c4f32437c1cdfcbd6f862d0f1702d7db1dbe92d00963f2ea69236`](tasks.md#implementation-task-ac132a001e3c4f32437c1cdfcbd6f862d0f1702d7db1dbe92d00963f2ea69236)
- **关联操作** `read-from-contract.waybillRequestLoading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/5` · `implementation` `route.read-from-7d907933-1d49-5cf9-938b-3e695b1a4e7b.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestLoading.（`cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb`、`interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-5"]`、`["interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-5"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestLoading.（`cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb`、`interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-6"]`、`["interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-6"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestLoading.（`cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb`、`interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-5"]`、`["interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-5"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestLoading.（`cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb`、`interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-6"]`、`["interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-6"]`）
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · 来源 `service`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · 来源 `service`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · 来源 `service`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb--interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc--9eb186c7c9816e76a155f3730fe40ed8696a30006cb3ccbecc72f1888ab4c9b5"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-6`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-6`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-contract.waybillRequestLoading` · `GET /waybills/{contractId}/loading` · `#/paths/~1waybills~1%7BcontractId%7D~1loading/get`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-6/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-6/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d`](slices/cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d.json)

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d--interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10"></a>

### read-from-contract.waybillRequestUnloading

读取资源详情

- **交互** `interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-3eccbdee634f475c1782803ce203a73548e5f6f3f8b5e03439301d25e7aaa3ff`](tasks.md#implementation-task-3eccbdee634f475c1782803ce203a73548e5f6f3f8b5e03439301d25e7aaa3ff) · [`implementation-task-0b0d7a953da9798d64c5ab97a28ea235a71fdd4fbb3727d2c13208ded477dcef`](tasks.md#implementation-task-0b0d7a953da9798d64c5ab97a28ea235a71fdd4fbb3727d2c13208ded477dcef) · [`implementation-task-ab9ea3c8d1527ff8c53edd0d3f85425fdaba90d84a1b7f4eacdf0a21e57b4291`](tasks.md#implementation-task-ab9ea3c8d1527ff8c53edd0d3f85425fdaba90d84a1b7f4eacdf0a21e57b4291)
- **关联操作** `read-from-contract.waybillRequestUnloading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/6` · `implementation` `route.read-from-7d907933-1d49-5cf9-938b-3e695b1a4e7b.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestUnloading.（`cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d`、`interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-7"]`、`["interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-7"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestUnloading.（`cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d`、`interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-8"]`、`["interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-8"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestUnloading.（`cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d`、`interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-7"]`、`["interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-7"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestUnloading.（`cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d`、`interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-8"]`、`["interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-8"]`）
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9` · 来源 `service`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · 来源 `service`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · 来源 `service`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d--interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10--4390233c4abc8b156e7d87bdbe4ea8c29774deda5c369648abcc907a97cf138d"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-7`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-7`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-contract.waybillRequestUnloading` · `GET /waybills/{contractId}/unloading` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading/get`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-7/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-7/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d--interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a"></a>

### read-from-contract.waybillRequestUnloading

读取资源详情

- **交互** `interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-3eccbdee634f475c1782803ce203a73548e5f6f3f8b5e03439301d25e7aaa3ff`](tasks.md#implementation-task-3eccbdee634f475c1782803ce203a73548e5f6f3f8b5e03439301d25e7aaa3ff) · [`implementation-task-0b0d7a953da9798d64c5ab97a28ea235a71fdd4fbb3727d2c13208ded477dcef`](tasks.md#implementation-task-0b0d7a953da9798d64c5ab97a28ea235a71fdd4fbb3727d2c13208ded477dcef) · [`implementation-task-ab9ea3c8d1527ff8c53edd0d3f85425fdaba90d84a1b7f4eacdf0a21e57b4291`](tasks.md#implementation-task-ab9ea3c8d1527ff8c53edd0d3f85425fdaba90d84a1b7f4eacdf0a21e57b4291)
- **关联操作** `read-from-contract.waybillRequestUnloading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/7` · `implementation` `route.read-from-7d907933-1d49-5cf9-938b-3e695b1a4e7b.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestUnloading.（`cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d`、`interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-7"]`、`["interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-7"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestUnloading.（`cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d`、`interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-8"]`、`["interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-8"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestUnloading.（`cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d`、`interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-7"]`、`["interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-7"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestUnloading.（`cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d`、`interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-8"]`、`["interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-8"]`）
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9` · 来源 `service`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · 来源 `service`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · 来源 `service`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d--interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a--e4c4d30e12b3cddab22754dad544f2db0d343e875a692ad4f54fa8ad3da8fca1"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-8`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-8`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-contract.waybillRequestUnloading` · `GET /waybills/{contractId}/unloading` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading/get`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-8/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-8/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb`](slices/cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb.json)

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb--interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e"></a>

### read-from-contract.waybillRequestCargoSignoff

读取资源详情

- **交互** `interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#ask-signoff` · `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-7a35b03ad54ad7a9ece82e8780eba27d91f7e406433ab8287be28e9636704a83`](tasks.md#implementation-task-7a35b03ad54ad7a9ece82e8780eba27d91f7e406433ab8287be28e9636704a83) · [`implementation-task-cc6f776413674b78a9e48525de1a18cca0afe49e510e6694fc5eeb14ca308436`](tasks.md#implementation-task-cc6f776413674b78a9e48525de1a18cca0afe49e510e6694fc5eeb14ca308436) · [`implementation-task-f42c724cd8b4573cfaaf03e5e4deef166fb30622ab1e6d25468b0e472e2cc63c`](tasks.md#implementation-task-f42c724cd8b4573cfaaf03e5e4deef166fb30622ab1e6d25468b0e472e2cc63c)
- **关联操作** `read-from-contract.waybillRequestCargoSignoff`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/0` · `implementation` `route.read-from-7d907933-1d49-5cf9-938b-3e695b1a4e7b.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestCargoSignoff.（`cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb`、`interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-1"]`、`["interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-1"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestCargoSignoff.（`cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb`、`interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-2"]`、`["interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-2"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestCargoSignoff.（`cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb`、`interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-1"]`、`["interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-1"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestCargoSignoff.（`cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb`、`interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-2"]`、`["interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-2"]`）
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158` · 来源 `service`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · 来源 `service`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · 来源 `service`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb--interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e--64faebf6cb3c9171c80273bf9c3f58fcf732c63e2bcc3c0a215430c5a008dbb3"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-1`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-1`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-contract.waybillRequestCargoSignoff` · `GET /waybills/{contractId}/cargo-signoff` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/get`
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-1/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-1/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb--interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652"></a>

### read-from-contract.waybillRequestCargoSignoff

读取资源详情

- **交互** `interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#ask-signoff` · `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-7a35b03ad54ad7a9ece82e8780eba27d91f7e406433ab8287be28e9636704a83`](tasks.md#implementation-task-7a35b03ad54ad7a9ece82e8780eba27d91f7e406433ab8287be28e9636704a83) · [`implementation-task-cc6f776413674b78a9e48525de1a18cca0afe49e510e6694fc5eeb14ca308436`](tasks.md#implementation-task-cc6f776413674b78a9e48525de1a18cca0afe49e510e6694fc5eeb14ca308436) · [`implementation-task-f42c724cd8b4573cfaaf03e5e4deef166fb30622ab1e6d25468b0e472e2cc63c`](tasks.md#implementation-task-f42c724cd8b4573cfaaf03e5e4deef166fb30622ab1e6d25468b0e472e2cc63c)
- **关联操作** `read-from-contract.waybillRequestCargoSignoff`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/1` · `implementation` `route.read-from-7d907933-1d49-5cf9-938b-3e695b1a4e7b.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestCargoSignoff.（`cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb`、`interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-1"]`、`["interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-1"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestCargoSignoff.（`cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb`、`interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-2"]`、`["interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-2"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.waybillRequestCargoSignoff.（`cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb`、`interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-1"]`、`["interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-1"]`） · `missing-source` No authored client observation for read-from-contract.waybillRequestCargoSignoff.（`cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb`、`interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-2"]`、`["interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-2"]`）
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158` · 来源 `service`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · 来源 `service`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · 来源 `service`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb--interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652--036a10f0acaccd398a11021a4274f7a77e88ce73cf818d17632d238cde428bd7"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-2`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-2`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-contract.waybillRequestCargoSignoff` · `GET /waybills/{contractId}/cargo-signoff` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/get`
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-2/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-2/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8`](slices/cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8.json)

<a id="cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8--interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd"></a>

### read-from-request.dispatchConfirmationDispatch

读取资源详情

- **交互** `interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-ff71dbadf24ead7a3e8f720a068235078c71144e737d3b30a530c23a9d010158`](tasks.md#implementation-task-ff71dbadf24ead7a3e8f720a068235078c71144e737d3b30a530c23a9d010158) · [`implementation-task-7dc26ad76e956650248fd149557a0ef7cf1052e8ac961926dd097c21cb6741cf`](tasks.md#implementation-task-7dc26ad76e956650248fd149557a0ef7cf1052e8ac961926dd097c21cb6741cf) · [`implementation-task-7fd89a4f89a488df3f701353168103edd2e48c5f6cef18a1f20a023cdab96e78`](tasks.md#implementation-task-7fd89a4f89a488df3f701353168103edd2e48c5f6cef18a1f20a023cdab96e78)
- **关联操作** `read-from-request.dispatchConfirmationDispatch`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/10` · `implementation` `route.read-from-b825defb-c148-50ee-b88f-1ecc27c0f465.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.dispatchConfirmationDispatch.（`cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8`、`interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-11"]`、`["interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-11"]`） · `missing-source` No authored client observation for read-from-request.dispatchConfirmationDispatch.（`cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8`、`interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-12"]`、`["interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-12"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.dispatchConfirmationDispatch.（`cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8`、`interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-11"]`、`["interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-11"]`） · `missing-source` No authored client observation for read-from-request.dispatchConfirmationDispatch.（`cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8`、`interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-12"]`、`["interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-12"]`）
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · 来源 `service`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · 来源 `service`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · 来源 `service`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id` · 来源 `service`

<a id="cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8--interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd--09f9c020b21cc41311c14dfdfaacf9c3368ce96bf56fc705091ede3dc64aaf13"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-11`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-11`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-request.dispatchConfirmationDispatch` · `GET /waybills/{contractId}/dispatch/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/get`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-11/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-11/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8--interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0"></a>

### read-from-request.dispatchConfirmationDispatch

读取资源详情

- **交互** `interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-ff71dbadf24ead7a3e8f720a068235078c71144e737d3b30a530c23a9d010158`](tasks.md#implementation-task-ff71dbadf24ead7a3e8f720a068235078c71144e737d3b30a530c23a9d010158) · [`implementation-task-7dc26ad76e956650248fd149557a0ef7cf1052e8ac961926dd097c21cb6741cf`](tasks.md#implementation-task-7dc26ad76e956650248fd149557a0ef7cf1052e8ac961926dd097c21cb6741cf) · [`implementation-task-7fd89a4f89a488df3f701353168103edd2e48c5f6cef18a1f20a023cdab96e78`](tasks.md#implementation-task-7fd89a4f89a488df3f701353168103edd2e48c5f6cef18a1f20a023cdab96e78)
- **关联操作** `read-from-request.dispatchConfirmationDispatch`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/11` · `implementation` `route.read-from-b825defb-c148-50ee-b88f-1ecc27c0f465.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.dispatchConfirmationDispatch.（`cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8`、`interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-11"]`、`["interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-11"]`） · `missing-source` No authored client observation for read-from-request.dispatchConfirmationDispatch.（`cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8`、`interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-12"]`、`["interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-12"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.dispatchConfirmationDispatch.（`cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8`、`interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-11"]`、`["interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-11"]`） · `missing-source` No authored client observation for read-from-request.dispatchConfirmationDispatch.（`cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8`、`interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-12"]`、`["interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-12"]`）
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · 来源 `service`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · 来源 `service`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · 来源 `service`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id` · 来源 `service`

<a id="cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8--interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0--98d812cd16465285c1809bb743bf6de15a1eec5034297f2d87e09199bbc2e432"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-12`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-12`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-request.dispatchConfirmationDispatch` · `GET /waybills/{contractId}/dispatch/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/get`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-12/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-12/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f`](slices/cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f.json)

<a id="cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f--interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5"></a>

### read-from-rfp.load-offerProposalFreightQuote

读取资源详情

- **交互** `interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5`
- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [`implementation-task-5ea5ec86fe47de2ba4155066a4b20cdf1569484e63e8f01d888250716cc929d2`](tasks.md#implementation-task-5ea5ec86fe47de2ba4155066a4b20cdf1569484e63e8f01d888250716cc929d2) · [`implementation-task-4035712d8a196cdc73e1643d39f063d01048388a3d891514bd6cdc8b7a83279d`](tasks.md#implementation-task-4035712d8a196cdc73e1643d39f063d01048388a3d891514bd6cdc8b7a83279d) · [`implementation-task-e388f763bac56f5c8af12bae35a319aec0ee96c20b910e08c53231a343ec0ac1`](tasks.md#implementation-task-e388f763bac56f5c8af12bae35a319aec0ee96c20b910e08c53231a343ec0ac1)
- **关联操作** `read-from-rfp.load-offerProposalFreightQuote`
- **来源** `story` `read.context-freight-matching-0fab5e287552` `#/steps/3` · `implementation` `route.read-from-bfc51985-7014-55f1-bc0c-b0c7a40126b1.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/get`
- **任务缺口** `missing-source` No authored client observation for read-from-rfp.load-offerProposalFreightQuote.（`cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f`、`interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-4"]`、`["interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-4"]`） · `missing-source` No authored client observation for read-from-rfp.load-offerProposalFreightQuote.（`cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f`、`interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-3"]`、`["interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-3"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-rfp.load-offerProposalFreightQuote.（`cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f`、`interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-4"]`、`["interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-4"]`） · `missing-source` No authored client observation for read-from-rfp.load-offerProposalFreightQuote.（`cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f`、`interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-3"]`、`["interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-3"]`）
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by` · 来源 `service`

<a id="cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f--interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5--9980ce2670a1196ccef527d928ca8e0292461946f24f35e5ceddc3c53b35302a"></a>

#### `read.context-freight-matching-0fab5e287552` / `read.context-freight-matching-0fab5e287552#get-4`

- **故事步骤** `read.context-freight-matching-0fab5e287552` · `get-4`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `read-from-rfp.load-offerProposalFreightQuote` · `GET /load-offers/{offerId}/freight-quote` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/get`
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment-freight-matching#post-load`
- **资源绑定** `offerId` 来自 `waybill-fulfillment-freight-matching_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-4/link/self` · `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-4/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f--interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d"></a>

### read-from-rfp.load-offerProposalFreightQuote

读取资源详情

- **交互** `interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d`
- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [`implementation-task-5ea5ec86fe47de2ba4155066a4b20cdf1569484e63e8f01d888250716cc929d2`](tasks.md#implementation-task-5ea5ec86fe47de2ba4155066a4b20cdf1569484e63e8f01d888250716cc929d2) · [`implementation-task-4035712d8a196cdc73e1643d39f063d01048388a3d891514bd6cdc8b7a83279d`](tasks.md#implementation-task-4035712d8a196cdc73e1643d39f063d01048388a3d891514bd6cdc8b7a83279d) · [`implementation-task-e388f763bac56f5c8af12bae35a319aec0ee96c20b910e08c53231a343ec0ac1`](tasks.md#implementation-task-e388f763bac56f5c8af12bae35a319aec0ee96c20b910e08c53231a343ec0ac1)
- **关联操作** `read-from-rfp.load-offerProposalFreightQuote`
- **来源** `story` `read.context-freight-matching-0fab5e287552` `#/steps/2` · `implementation` `route.read-from-bfc51985-7014-55f1-bc0c-b0c7a40126b1.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/get`
- **任务缺口** `missing-source` No authored client observation for read-from-rfp.load-offerProposalFreightQuote.（`cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f`、`interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-4"]`、`["interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-4"]`） · `missing-source` No authored client observation for read-from-rfp.load-offerProposalFreightQuote.（`cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f`、`interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-3"]`、`["interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-3"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-rfp.load-offerProposalFreightQuote.（`cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f`、`interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-4"]`、`["interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-4"]`） · `missing-source` No authored client observation for read-from-rfp.load-offerProposalFreightQuote.（`cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f`、`interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-3"]`、`["interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-3"]`）
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · 来源 `service`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by` · 来源 `service`

<a id="cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f--interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d--05b9db2028ccb7e8bd3b488a853c26b3cfe95dc199a292eab8acab52fb72265b"></a>

#### `read.context-freight-matching-0fab5e287552` / `read.context-freight-matching-0fab5e287552#get-3`

- **故事步骤** `read.context-freight-matching-0fab5e287552` · `get-3`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `read-from-rfp.load-offerProposalFreightQuote` · `GET /load-offers/{offerId}/freight-quote` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/get`
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment-freight-matching#post-load`
- **资源绑定** `offerId` 来自 `waybill-fulfillment-freight-matching_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-3/link/self` · `read.context-freight-matching-0fab5e287552/read.context-freight-matching-0fab5e287552%23get-3/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b`](slices/cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b.json)

<a id="cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b--interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b"></a>

### read-from-contract.freight-settlementRequestInvoice

读取资源详情

- **交互** `interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle`
- **关联任务** [`implementation-task-6244e6f78691572b72d6dbd21ad5242171e3b90f31195a232f00652117200b57`](tasks.md#implementation-task-6244e6f78691572b72d6dbd21ad5242171e3b90f31195a232f00652117200b57) · [`implementation-task-1b86801a91f4c9447f5aaee92f98e7651d19e086d66e1beb09a3309701840bf9`](tasks.md#implementation-task-1b86801a91f4c9447f5aaee92f98e7651d19e086d66e1beb09a3309701840bf9) · [`implementation-task-30d8c3b88bacf7313cdc8bf3cb61f9a1baaae668efdd072b44dd44d7108e8463`](tasks.md#implementation-task-30d8c3b88bacf7313cdc8bf3cb61f9a1baaae668efdd072b44dd44d7108e8463)
- **关联操作** `read-from-contract.freight-settlementRequestInvoice`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/5` · `implementation` `route.read-from-ea172db3-7015-55ca-b76d-eddaadc8c3f8.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.freight-settlementRequestInvoice.（`cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b`、`interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-6"]`、`["interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-6"]`） · `missing-source` No authored client observation for read-from-contract.freight-settlementRequestInvoice.（`cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b`、`interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-5"]`、`["interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-5"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.freight-settlementRequestInvoice.（`cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b`、`interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-6"]`、`["interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-6"]`） · `missing-source` No authored client observation for read-from-contract.freight-settlementRequestInvoice.（`cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b`、`interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-5"]`、`["interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-5"]`）
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · 来源 `service`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · 来源 `service`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · 来源 `service`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b--interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b--5cb620074bb7ea939a0389e7f61729896ada0fc1e2b094faffed2d80393ab91c"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-6`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-6`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `read-from-contract.freight-settlementRequestInvoice` · `GET /freight-settlements/{contractId}/invoice` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/get`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-6/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-6/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b--interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d"></a>

### read-from-contract.freight-settlementRequestInvoice

读取资源详情

- **交互** `interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#settle`
- **关联任务** [`implementation-task-6244e6f78691572b72d6dbd21ad5242171e3b90f31195a232f00652117200b57`](tasks.md#implementation-task-6244e6f78691572b72d6dbd21ad5242171e3b90f31195a232f00652117200b57) · [`implementation-task-1b86801a91f4c9447f5aaee92f98e7651d19e086d66e1beb09a3309701840bf9`](tasks.md#implementation-task-1b86801a91f4c9447f5aaee92f98e7651d19e086d66e1beb09a3309701840bf9) · [`implementation-task-30d8c3b88bacf7313cdc8bf3cb61f9a1baaae668efdd072b44dd44d7108e8463`](tasks.md#implementation-task-30d8c3b88bacf7313cdc8bf3cb61f9a1baaae668efdd072b44dd44d7108e8463)
- **关联操作** `read-from-contract.freight-settlementRequestInvoice`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/4` · `implementation` `route.read-from-ea172db3-7015-55ca-b76d-eddaadc8c3f8.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.freight-settlementRequestInvoice.（`cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b`、`interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-6"]`、`["interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-6"]`） · `missing-source` No authored client observation for read-from-contract.freight-settlementRequestInvoice.（`cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b`、`interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-5"]`、`["interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-5"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.freight-settlementRequestInvoice.（`cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b`、`interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-6"]`、`["interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-6"]`） · `missing-source` No authored client observation for read-from-contract.freight-settlementRequestInvoice.（`cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b`、`interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-5"]`、`["interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-5"]`）
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · 来源 `service`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · 来源 `service`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · 来源 `service`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b--interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d--028621d2d0f40bc4c7d36dc7422096c234df50264b9c3be3969b19933550d47c"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-5`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-5`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `read-from-contract.freight-settlementRequestInvoice` · `GET /freight-settlements/{contractId}/invoice` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/get`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-5/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-5/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726`](slices/cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726.json)

<a id="cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726--interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d"></a>

### read-from-contract.freight-settlementRequestFreightPayment

读取资源详情

- **交互** `interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle`
- **关联任务** [`implementation-task-cc9d79d0403619ffd1a94e372e3379b40a7649cea6a7b1b57ba65161513b9f71`](tasks.md#implementation-task-cc9d79d0403619ffd1a94e372e3379b40a7649cea6a7b1b57ba65161513b9f71) · [`implementation-task-14569d52facd6a9bb840e764f3dcb82170ab7aa4e7671c228ede689412e8af81`](tasks.md#implementation-task-14569d52facd6a9bb840e764f3dcb82170ab7aa4e7671c228ede689412e8af81) · [`implementation-task-305e8bc5588d03a070f47344782184a243e662c7f6215409b45be330d41a17f9`](tasks.md#implementation-task-305e8bc5588d03a070f47344782184a243e662c7f6215409b45be330d41a17f9)
- **关联操作** `read-from-contract.freight-settlementRequestFreightPayment`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/3` · `implementation` `route.read-from-ea172db3-7015-55ca-b76d-eddaadc8c3f8.107e3743-f9cc-5238-808b-121c32be78f7` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.freight-settlementRequestFreightPayment.（`cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726`、`interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-4"]`、`["interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-4"]`） · `missing-source` No authored client observation for read-from-contract.freight-settlementRequestFreightPayment.（`cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726`、`interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-3"]`、`["interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-3"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.freight-settlementRequestFreightPayment.（`cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726`、`interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-4"]`、`["interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-4"]`） · `missing-source` No authored client observation for read-from-contract.freight-settlementRequestFreightPayment.（`cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726`、`interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-3"]`、`["interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-3"]`）
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7` · 来源 `service`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · 来源 `service`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · 来源 `service`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726--interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d--56d09473fcef5b8dcef1cf63c984e24302c4bedb780153e51b2a851ebb2ee3ac"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-4`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-4`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `read-from-contract.freight-settlementRequestFreightPayment` · `GET /freight-settlements/{contractId}/freight-payment` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/get`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-4/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-4/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726--interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5"></a>

### read-from-contract.freight-settlementRequestFreightPayment

读取资源详情

- **交互** `interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#settle`
- **关联任务** [`implementation-task-cc9d79d0403619ffd1a94e372e3379b40a7649cea6a7b1b57ba65161513b9f71`](tasks.md#implementation-task-cc9d79d0403619ffd1a94e372e3379b40a7649cea6a7b1b57ba65161513b9f71) · [`implementation-task-14569d52facd6a9bb840e764f3dcb82170ab7aa4e7671c228ede689412e8af81`](tasks.md#implementation-task-14569d52facd6a9bb840e764f3dcb82170ab7aa4e7671c228ede689412e8af81) · [`implementation-task-305e8bc5588d03a070f47344782184a243e662c7f6215409b45be330d41a17f9`](tasks.md#implementation-task-305e8bc5588d03a070f47344782184a243e662c7f6215409b45be330d41a17f9)
- **关联操作** `read-from-contract.freight-settlementRequestFreightPayment`
- **来源** `story` `read.context-freight-settlement-31cda1d92021` `#/steps/2` · `implementation` `route.read-from-ea172db3-7015-55ca-b76d-eddaadc8c3f8.107e3743-f9cc-5238-808b-121c32be78f7` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.freight-settlementRequestFreightPayment.（`cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726`、`interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-4"]`、`["interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-4"]`） · `missing-source` No authored client observation for read-from-contract.freight-settlementRequestFreightPayment.（`cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726`、`interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-3"]`、`["interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-3"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.freight-settlementRequestFreightPayment.（`cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726`、`interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-4"]`、`["interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-4"]`） · `missing-source` No authored client observation for read-from-contract.freight-settlementRequestFreightPayment.（`cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726`、`interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-3"]`、`["interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-3"]`）
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7` · 来源 `service`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · 来源 `service`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · 来源 `service`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726--interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5--1cd59ad24537fc502e8a03f58f5e8c4834928642800b88859e0fb784ceed1356"></a>

#### `read.context-freight-settlement-31cda1d92021` / `read.context-freight-settlement-31cda1d92021#get-3`

- **故事步骤** `read.context-freight-settlement-31cda1d92021` · `get-3`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `read-from-contract.freight-settlementRequestFreightPayment` · `GET /freight-settlements/{contractId}/freight-payment` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/get`
- **场景前置** `late-settlement#settle`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-3/link/self` · `read.context-freight-settlement-31cda1d92021/read.context-freight-settlement-31cda1d92021%23get-3/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6`](slices/cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6.json)

<a id="cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6--interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192"></a>

### read-from-request.loadingConfirmationLoading

读取资源详情

- **交互** `interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-d1474732c5757cd85e0fba25d99fbd4552832cb2628ac1b02dbc2ce781025a2c`](tasks.md#implementation-task-d1474732c5757cd85e0fba25d99fbd4552832cb2628ac1b02dbc2ce781025a2c) · [`implementation-task-3cca5b44f58d55d31cd4301fcb97f5973e13142cf388f6938b7492448074925c`](tasks.md#implementation-task-3cca5b44f58d55d31cd4301fcb97f5973e13142cf388f6938b7492448074925c) · [`implementation-task-9c6ba360e82d97a8f371c21d5d56a143834f16c715ad80e9af7a364561d0720c`](tasks.md#implementation-task-9c6ba360e82d97a8f371c21d5d56a143834f16c715ad80e9af7a364561d0720c)
- **关联操作** `read-from-request.loadingConfirmationLoading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/13` · `implementation` `route.read-from-ebfd2d23-a7e1-5b3b-a521-24583c363d83.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.loadingConfirmationLoading.（`cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6`、`interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-14"]`、`["interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-14"]`） · `missing-source` No authored client observation for read-from-request.loadingConfirmationLoading.（`cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6`、`interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-13"]`、`["interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-13"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.loadingConfirmationLoading.（`cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6`、`interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-14"]`、`["interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-14"]`） · `missing-source` No authored client observation for read-from-request.loadingConfirmationLoading.（`cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6`、`interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-13"]`、`["interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-13"]`）
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176` · 来源 `service`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · 来源 `service`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · 来源 `service`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id` · 来源 `service`

<a id="cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6--interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192--3d6f025e395ab5b2079845020d88891ab790bc655254a10929403dfe6c89d2fb"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-14`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-14`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-request.loadingConfirmationLoading` · `GET /waybills/{contractId}/loading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/get`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-14/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-14/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6--interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01"></a>

### read-from-request.loadingConfirmationLoading

读取资源详情

- **交互** `interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-d1474732c5757cd85e0fba25d99fbd4552832cb2628ac1b02dbc2ce781025a2c`](tasks.md#implementation-task-d1474732c5757cd85e0fba25d99fbd4552832cb2628ac1b02dbc2ce781025a2c) · [`implementation-task-3cca5b44f58d55d31cd4301fcb97f5973e13142cf388f6938b7492448074925c`](tasks.md#implementation-task-3cca5b44f58d55d31cd4301fcb97f5973e13142cf388f6938b7492448074925c) · [`implementation-task-9c6ba360e82d97a8f371c21d5d56a143834f16c715ad80e9af7a364561d0720c`](tasks.md#implementation-task-9c6ba360e82d97a8f371c21d5d56a143834f16c715ad80e9af7a364561d0720c)
- **关联操作** `read-from-request.loadingConfirmationLoading`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/12` · `implementation` `route.read-from-ebfd2d23-a7e1-5b3b-a521-24583c363d83.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.loadingConfirmationLoading.（`cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6`、`interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-14"]`、`["interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-14"]`） · `missing-source` No authored client observation for read-from-request.loadingConfirmationLoading.（`cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6`、`interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-13"]`、`["interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-13"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.loadingConfirmationLoading.（`cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6`、`interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-14"]`、`["interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-14"]`） · `missing-source` No authored client observation for read-from-request.loadingConfirmationLoading.（`cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6`、`interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-13"]`、`["interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-13"]`）
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176` · 来源 `service`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · 来源 `service`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · 来源 `service`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id` · 来源 `service`

<a id="cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6--interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01--7c546bbf84f6d8b301cbf0c2426e0acab0f1ec8ec692e8b36c3f13d74cbfe86b"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-13`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-13`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-request.loadingConfirmationLoading` · `GET /waybills/{contractId}/loading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/get`
- **场景前置** `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-13/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-13/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b`](slices/cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b.json)

<a id="cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b--interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a"></a>

### read-from-request.cargo-signoffConfirmationCargoSignoff

读取资源详情

- **交互** `interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#signed` · `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-99458c60ecf98b39e60d5164438a3b907d8f638f1f8feab0d39c58d16bdc8a75`](tasks.md#implementation-task-99458c60ecf98b39e60d5164438a3b907d8f638f1f8feab0d39c58d16bdc8a75) · [`implementation-task-4140860bdba99b1cd302ca7da2c690f5b09a166c68393e00b97859a38d22ea51`](tasks.md#implementation-task-4140860bdba99b1cd302ca7da2c690f5b09a166c68393e00b97859a38d22ea51) · [`implementation-task-c3e7e55d449b53b8d804be7fc89713a84dc483204878d847564d36395a57bd4b`](tasks.md#implementation-task-c3e7e55d449b53b8d804be7fc89713a84dc483204878d847564d36395a57bd4b)
- **关联操作** `read-from-request.cargo-signoffConfirmationCargoSignoff`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/8` · `implementation` `route.read-from-f312814a-0c0f-5f33-ba5c-c46243a90158.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.cargo-signoffConfirmationCargoSignoff.（`cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b`、`interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-9"]`、`["interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-9"]`） · `missing-source` No authored client observation for read-from-request.cargo-signoffConfirmationCargoSignoff.（`cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b`、`interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-10"]`、`["interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-10"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.cargo-signoffConfirmationCargoSignoff.（`cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b`、`interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-9"]`、`["interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-9"]`） · `missing-source` No authored client observation for read-from-request.cargo-signoffConfirmationCargoSignoff.（`cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b`、`interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-10"]`、`["interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-10"]`）
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b` · 来源 `service`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · 来源 `service`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · 来源 `service`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id` · 来源 `service`

<a id="cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b--interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a--c99577241142f0337c8c767cfcb01a1e2f44d1b4998610e1fc5e69d652e6dca2"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-9`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-9`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `read-from-request.cargo-signoffConfirmationCargoSignoff` · `GET /waybills/{contractId}/cargo-signoff/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/get`
- **场景前置** `late-waybill-fulfillment#signed` · `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-9/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-9/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b--interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c"></a>

### read-from-request.cargo-signoffConfirmationCargoSignoff

读取资源详情

- **交互** `interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#signed` · `waybill-fulfillment#waybill`
- **关联任务** [`implementation-task-99458c60ecf98b39e60d5164438a3b907d8f638f1f8feab0d39c58d16bdc8a75`](tasks.md#implementation-task-99458c60ecf98b39e60d5164438a3b907d8f638f1f8feab0d39c58d16bdc8a75) · [`implementation-task-4140860bdba99b1cd302ca7da2c690f5b09a166c68393e00b97859a38d22ea51`](tasks.md#implementation-task-4140860bdba99b1cd302ca7da2c690f5b09a166c68393e00b97859a38d22ea51) · [`implementation-task-c3e7e55d449b53b8d804be7fc89713a84dc483204878d847564d36395a57bd4b`](tasks.md#implementation-task-c3e7e55d449b53b8d804be7fc89713a84dc483204878d847564d36395a57bd4b)
- **关联操作** `read-from-request.cargo-signoffConfirmationCargoSignoff`
- **来源** `story` `read.context-waybill-fulfillment-e798b29cf8b1` `#/steps/9` · `implementation` `route.read-from-f312814a-0c0f-5f33-ba5c-c46243a90158.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.cargo-signoffConfirmationCargoSignoff.（`cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b`、`interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-9"]`、`["interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-9"]`） · `missing-source` No authored client observation for read-from-request.cargo-signoffConfirmationCargoSignoff.（`cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b`、`interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-10"]`、`["interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-10"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.cargo-signoffConfirmationCargoSignoff.（`cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b`、`interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-9"]`、`["interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-9"]`） · `missing-source` No authored client observation for read-from-request.cargo-signoffConfirmationCargoSignoff.（`cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b`、`interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-10"]`、`["interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-10"]`）
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b` · 来源 `service`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · 来源 `service`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · 来源 `service`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id` · 来源 `service`

<a id="cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b--interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c--d603c93d361fafb187b6ce9d2bda699352e0e8d7091989930c50ee3834ba981b"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `read.context-waybill-fulfillment-e798b29cf8b1#get-10`

- **故事步骤** `read.context-waybill-fulfillment-e798b29cf8b1` · `get-10`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `read-from-request.cargo-signoffConfirmationCargoSignoff` · `GET /waybills/{contractId}/cargo-signoff/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/get`
- **场景前置** `late-waybill-fulfillment#signed` · `waybill-fulfillment#waybill`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-10/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/read.context-waybill-fulfillment-e798b29cf8b1%23get-10/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664`](slices/cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664.json)

<a id="cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664--interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a"></a>

### read-from-proposal.freight-quoteContractWaybill

读取资源详情

- **交互** `interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a`
- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [`implementation-task-298f3c75e0098f8bad1f7b0d374caeec3db999fed54c1b1bd82a9e4ddbb01f03`](tasks.md#implementation-task-298f3c75e0098f8bad1f7b0d374caeec3db999fed54c1b1bd82a9e4ddbb01f03) · [`implementation-task-c05e16337db1f915be4f1bc8327459e514b36ff340a3ecec2499467103341ee0`](tasks.md#implementation-task-c05e16337db1f915be4f1bc8327459e514b36ff340a3ecec2499467103341ee0) · [`implementation-task-fc4d3afa14cc0a26066780ea76b95a2a66c220e97fec00443c719b163cff886f`](tasks.md#implementation-task-fc4d3afa14cc0a26066780ea76b95a2a66c220e97fec00443c719b163cff886f)
- **关联操作** `read-from-proposal.freight-quoteContractWaybill`
- **来源** `story` `read.context-freight-matching-e798b29cf8b1` `#/steps/0` · `implementation` `route.read-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/get`
- **任务缺口** `missing-source` No authored client observation for read-from-proposal.freight-quoteContractWaybill.（`cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664`、`interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a`、`["read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-1"]`、`["interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a","read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-1"]`） · `missing-source` No authored client observation for read-from-proposal.freight-quoteContractWaybill.（`cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664`、`interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048`、`["read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-2"]`、`["interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048","read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-2"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-proposal.freight-quoteContractWaybill.（`cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664`、`interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a`、`["read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-1"]`、`["interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a","read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-1"]`） · `missing-source` No authored client observation for read-from-proposal.freight-quoteContractWaybill.（`cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664`、`interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048`、`["read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-2"]`、`["interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048","read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-2"]`）
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor` · 来源 `service`

<a id="cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664--interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a--54f9f4f93e6c04101df5113094ec6149e2558c0c2e8da2fb4890d5deb25b469c"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `read.context-freight-matching-e798b29cf8b1#get-1`

- **故事步骤** `read.context-freight-matching-e798b29cf8b1` · `get-1`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `read-from-proposal.freight-quoteContractWaybill` · `GET /load-offers/{offerId}/freight-quote/waybills` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/get`
- **场景前置** `waybill-fulfillment-freight-matching#post-load`
- **资源绑定** `offerId` 来自 `late-waybill-fulfillment_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/read.context-freight-matching-e798b29cf8b1%23get-1/link/self` · `read.context-freight-matching-e798b29cf8b1/read.context-freight-matching-e798b29cf8b1%23get-1/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664--interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048"></a>

### read-from-proposal.freight-quoteContractWaybill

读取资源详情

- **交互** `interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048`
- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#post-load`
- **关联任务** [`implementation-task-298f3c75e0098f8bad1f7b0d374caeec3db999fed54c1b1bd82a9e4ddbb01f03`](tasks.md#implementation-task-298f3c75e0098f8bad1f7b0d374caeec3db999fed54c1b1bd82a9e4ddbb01f03) · [`implementation-task-c05e16337db1f915be4f1bc8327459e514b36ff340a3ecec2499467103341ee0`](tasks.md#implementation-task-c05e16337db1f915be4f1bc8327459e514b36ff340a3ecec2499467103341ee0) · [`implementation-task-fc4d3afa14cc0a26066780ea76b95a2a66c220e97fec00443c719b163cff886f`](tasks.md#implementation-task-fc4d3afa14cc0a26066780ea76b95a2a66c220e97fec00443c719b163cff886f)
- **关联操作** `read-from-proposal.freight-quoteContractWaybill`
- **来源** `story` `read.context-freight-matching-e798b29cf8b1` `#/steps/1` · `implementation` `route.read-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/get`
- **任务缺口** `missing-source` No authored client observation for read-from-proposal.freight-quoteContractWaybill.（`cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664`、`interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a`、`["read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-1"]`、`["interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a","read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-1"]`） · `missing-source` No authored client observation for read-from-proposal.freight-quoteContractWaybill.（`cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664`、`interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048`、`["read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-2"]`、`["interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048","read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-2"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-proposal.freight-quoteContractWaybill.（`cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664`、`interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a`、`["read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-1"]`、`["interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a","read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-1"]`） · `missing-source` No authored client observation for read-from-proposal.freight-quoteContractWaybill.（`cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664`、`interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048`、`["read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-2"]`、`["interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048","read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-2"]`）
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · 来源 `service`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor` · 来源 `service`

<a id="cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664--interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048--5b0b07c461fe89986a700cd6f68da86bb24dd6ca1defea51f5db6c3ab7d36b6a"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `read.context-freight-matching-e798b29cf8b1#get-2`

- **故事步骤** `read.context-freight-matching-e798b29cf8b1` · `get-2`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `read-from-proposal.freight-quoteContractWaybill` · `GET /load-offers/{offerId}/freight-quote/waybills` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/get`
- **场景前置** `waybill-fulfillment-freight-matching#post-load`
- **资源绑定** `offerId` 来自 `late-waybill-fulfillment_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/read.context-freight-matching-e798b29cf8b1%23get-2/link/self` · `read.context-freight-matching-e798b29cf8b1/read.context-freight-matching-e798b29cf8b1%23get-2/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533"></a>

## 登记卸货送达回执

能力卡 [`cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533`](slices/cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533.json)

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-46e71a21e57c71b3babf714374fb15378cec8fb92f172ce6b35b75f7145a3760"></a>

### confirmConfirmationUnloading

承运方（承运司机）按《卸货送达申请》核对封签 seal-381，在8月4日 11:00（UTC）向托运方（托运货主）出具《卸货送达回执》。本次卸货比申请截止时间晚26小时，回执记为逾期2天。

- **交互** `interaction-46e71a21e57c71b3babf714374fb15378cec8fb92f172ce6b35b75f7145a3760`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **关联任务** [`implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9`](tasks.md#implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9) · [`implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f`](tasks.md#implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f) · [`implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c`](tasks.md#implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c)
- **关联操作** `confirmConfirmationUnloading`
- **来源** `story` `late-waybill-fulfillment` `#/steps/0` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `late_days` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.id` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.late_days` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-46e71a21e57c71b3babf714374fb15378cec8fb92f172ce6b35b75f7145a3760--51165c538a2c240b831649744a03cb63bfa3abcfc5f8c151ee7ef2ff71e17adb"></a>

#### `late-waybill-fulfillment` / `late-waybill-fulfillment#arrived`

- **故事步骤** `late-waybill-fulfillment` · `arrived`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post`
- **入口资格** 从 `late-waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationUnloading` · `GET /unloading-confirmations/{unloadingConfirmationId}` · `#/paths/~1unloading-confirmations~1%7BunloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T11:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-arrived"` · `service-id` · `$["late_days"]` = `2` · `derived` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/identity` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22confirmed_at%22%5D` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22id%22%5D` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22late_days%22%5D` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22seal_id%22%5D` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/link/curies` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/link/ev%3Acontract` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/link/ev%3Arequest` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/link/ev%3Arequest-cargo-signoff` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/link/ev%3Asign-freight-settlement` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/link/self` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/location` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/schema` · `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/status`
- **客户端验收场景** `["interaction-46e71a21e57c71b3babf714374fb15378cec8fb92f172ce6b35b75f7145a3760","late-waybill-fulfillment","late-waybill-fulfillment#arrived"]` · `story` `late-waybill-fulfillment` `#/steps/0` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post` · `acceptance` `["late-waybill-fulfillment","late-waybill-fulfillment#arrived"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationUnloading` → 观察 `client-obligation-0c0edb96a1f18874177e4b6100e5539db732b85d6c0f759f3226c76b2e846080`
- **停止条件** `3197146f-effb-5209-9879-6e8e738f3236`
- **客户端义务** `client-obligation-0c0edb96a1f18874177e4b6100e5539db732b85d6c0f759f3226c76b2e846080` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationUnloading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id","late_days"]}` · 来源 HTTP 义务 `late-waybill-fulfillment/late-waybill-fulfillment%23arrived/status`
- **待确认** `confirmed_at`、`id`、`late_days`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-46e71a21e57c71b3babf714374fb15378cec8fb92f172ce6b35b75f7145a3760--015656cea6641b0c8265e8e62795b40c010ae88b75dd330da4f26521fe5b7969"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `late-waybill-fulfillment#arrived`

- **故事步骤** `late-waybill-fulfillment` · `arrived`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post`
- **入口资格** 从 `late-waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationUnloading` · `GET /unloading-confirmations/{unloadingConfirmationId}` · `#/paths/~1unloading-confirmations~1%7BunloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T11:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-arrived"` · `service-id` · `$["late_days"]` = `2` · `derived` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/identity` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22late_days%22%5D` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22seal_id%22%5D` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/link/curies` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/link/ev%3Acontract` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/link/ev%3Arequest` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/link/ev%3Arequest-cargo-signoff` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/link/ev%3Asign-freight-settlement` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/link/self` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/location` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/schema` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/status`
- **客户端验收场景** `["interaction-46e71a21e57c71b3babf714374fb15378cec8fb92f172ce6b35b75f7145a3760","read.context-freight-matching-e798b29cf8b1","late-waybill-fulfillment#arrived"]` · `story` `late-waybill-fulfillment` `#/steps/0` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post` · `acceptance` `["read.context-freight-matching-e798b29cf8b1","late-waybill-fulfillment#arrived"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationUnloading` → 观察 `client-obligation-aa64613861fb66b8f9fd2c95126d7ec0a68def9eedf198624f3211b355cded9d`
- **停止条件** `3197146f-effb-5209-9879-6e8e738f3236`
- **客户端义务** `client-obligation-aa64613861fb66b8f9fd2c95126d7ec0a68def9eedf198624f3211b355cded9d` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationUnloading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id","late_days"]}` · 来源 HTTP 义务 `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23arrived/status`
- **待确认** `confirmed_at`、`id`、`late_days`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-46e71a21e57c71b3babf714374fb15378cec8fb92f172ce6b35b75f7145a3760--90ea436e7fbd60878e9db991d42f538e275d83eaa445b111ed916bb9828a7bfe"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `late-waybill-fulfillment#arrived`

- **故事步骤** `late-waybill-fulfillment` · `arrived`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post`
- **入口资格** 从 `late-waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationUnloading` · `GET /unloading-confirmations/{unloadingConfirmationId}` · `#/paths/~1unloading-confirmations~1%7BunloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T11:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-arrived"` · `service-id` · `$["late_days"]` = `2` · `derived` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/identity` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22late_days%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22seal_id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/link/curies` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/link/ev%3Acontract` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/link/ev%3Arequest` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/link/ev%3Arequest-cargo-signoff` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/link/ev%3Asign-freight-settlement` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/location` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/status`
- **客户端验收场景** `["interaction-46e71a21e57c71b3babf714374fb15378cec8fb92f172ce6b35b75f7145a3760","read.context-waybill-fulfillment-e798b29cf8b1","late-waybill-fulfillment#arrived"]` · `story` `late-waybill-fulfillment` `#/steps/0` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post` · `acceptance` `["read.context-waybill-fulfillment-e798b29cf8b1","late-waybill-fulfillment#arrived"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationUnloading` → 观察 `client-obligation-a455dc75b590acb9fbfa09d0967bade27b188f15e13a358424c89b423bbc15e3`
- **停止条件** `3197146f-effb-5209-9879-6e8e738f3236`
- **客户端义务** `client-obligation-a455dc75b590acb9fbfa09d0967bade27b188f15e13a358424c89b423bbc15e3` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationUnloading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id","late_days"]}` · 来源 HTTP 义务 `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23arrived/status`
- **待确认** `confirmed_at`、`id`、`late_days`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-6bb2305f8ec1a60e7545c8f1c33f85571fb8622cfbe7570ad3f1e7437d2ecaa2"></a>

### confirmConfirmationUnloading

承运方（承运司机）按《卸货送达申请》核对封签 seal-381，在8月4日 11:00（UTC）向托运方（托运货主）出具《卸货送达回执》。本次卸货比申请截止时间晚26小时，回执记为逾期2天。

- **交互** `interaction-6bb2305f8ec1a60e7545c8f1c33f85571fb8622cfbe7570ad3f1e7437d2ecaa2`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **关联任务** [`implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9`](tasks.md#implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9) · [`implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f`](tasks.md#implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f) · [`implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c`](tasks.md#implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c)
- **关联操作** `confirmConfirmationUnloading`
- **来源** `story` `late-waybill-fulfillment` `#/steps/0` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `late_days` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.id` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.late_days` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-6bb2305f8ec1a60e7545c8f1c33f85571fb8622cfbe7570ad3f1e7437d2ecaa2--9d04aed032ce4e6302493761c266f3420b16f68eb99abfbec7491383622847bf"></a>

#### `journey-late-delivery-settlement` / `late-waybill-fulfillment#arrived`

- **故事步骤** `late-waybill-fulfillment` · `arrived`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post`
- **入口资格** 从 `late-waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationUnloading` · `GET /unloading-confirmations/{unloadingConfirmationId}` · `#/paths/~1unloading-confirmations~1%7BunloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T11:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-arrived"` · `service-id` · `$["late_days"]` = `2` · `derived` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/identity` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22confirmed_at%22%5D` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22late_days%22%5D` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22seal_id%22%5D` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/link/curies` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/link/ev%3Acontract` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/link/ev%3Arequest` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/link/ev%3Arequest-cargo-signoff` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/link/ev%3Asign-freight-settlement` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/link/self` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/location` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/schema` · `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/status`
- **客户端验收场景** `["interaction-6bb2305f8ec1a60e7545c8f1c33f85571fb8622cfbe7570ad3f1e7437d2ecaa2","journey-late-delivery-settlement","late-waybill-fulfillment#arrived"]` · `story` `late-waybill-fulfillment` `#/steps/0` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post` · `acceptance` `["journey-late-delivery-settlement","late-waybill-fulfillment#arrived"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationUnloading` → 观察 `client-obligation-18e380a0b42d1d50aa2a3b3000bc124bedbbe6347cc63d1ef887ff09c677373e`
- **停止条件** `3197146f-effb-5209-9879-6e8e738f3236`
- **客户端义务** `client-obligation-18e380a0b42d1d50aa2a3b3000bc124bedbbe6347cc63d1ef887ff09c677373e` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationUnloading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id","late_days"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/late-waybill-fulfillment%23arrived/status`
- **待确认** `confirmed_at`、`id`、`late_days`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-6bb2305f8ec1a60e7545c8f1c33f85571fb8622cfbe7570ad3f1e7437d2ecaa2--ab2eb2823db65471de9b2a6388a1fc631192ce2e3124d0ec37fa370e9731596c"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-waybill-fulfillment#arrived`

- **故事步骤** `late-waybill-fulfillment` · `arrived`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post`
- **入口资格** 从 `late-waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationUnloading` · `GET /unloading-confirmations/{unloadingConfirmationId}` · `#/paths/~1unloading-confirmations~1%7BunloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T11:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-arrived"` · `service-id` · `$["late_days"]` = `2` · `derived` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/identity` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22late_days%22%5D` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22seal_id%22%5D` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/link/curies` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/link/ev%3Acontract` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/link/ev%3Arequest` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/link/ev%3Arequest-cargo-signoff` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/link/ev%3Asign-freight-settlement` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/link/self` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/location` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/schema` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/status`
- **客户端验收场景** `["interaction-6bb2305f8ec1a60e7545c8f1c33f85571fb8622cfbe7570ad3f1e7437d2ecaa2","read.context-freight-settlement-31cda1d92021","late-waybill-fulfillment#arrived"]` · `story` `late-waybill-fulfillment` `#/steps/0` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","late-waybill-fulfillment#arrived"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationUnloading` → 观察 `client-obligation-76921e80c8b3cffda733c9ae632045025fc1bfd74aafeab264958ae4b80a8d30`
- **停止条件** `3197146f-effb-5209-9879-6e8e738f3236`
- **客户端义务** `client-obligation-76921e80c8b3cffda733c9ae632045025fc1bfd74aafeab264958ae4b80a8d30` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationUnloading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id","late_days"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23arrived/status`
- **待确认** `confirmed_at`、`id`、`late_days`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-d9ae39e88f3f81ed14b27364d6c494ace3fe95c83a093cfe6d158cd41dca7c10"></a>

### confirmConfirmationUnloading

承运方按《卸货送达申请》核对封签 seal-381，在8月3日 01:00（UTC）向托运方出具《卸货送达回执》。实际卸货时间早于申请截止时间，回执记为逾期0天。

- **交互** `interaction-d9ae39e88f3f81ed14b27364d6c494ace3fe95c83a093cfe6d158cd41dca7c10`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#unload` · `waybill-fulfillment#arrived#discover`
- **关联任务** [`implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9`](tasks.md#implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9) · [`implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f`](tasks.md#implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f) · [`implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c`](tasks.md#implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c)
- **关联操作** `confirmConfirmationUnloading`
- **来源** `story` `waybill-fulfillment` `#/steps/6` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post` · `acceptance` `["waybill-fulfillment__http__arrived__route.confirm.3197146f-effb-5209-9879-6e8e738f3236__auth-unauthenticated","waybill-fulfillment__http__arrived__route.confirm.3197146f-effb-5209-9879-6e8e738f3236__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__arrived__input-missing-required-seal_id","waybill-fulfillment__neg__arrived__input-missing-required-seal_id#reject"]` · `acceptance` `["waybill-fulfillment__neg__arrived__state-duplicate-singleton","waybill-fulfillment__neg__arrived__state-duplicate-singleton#reject"]`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `late_days` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.id` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.late_days` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **失败与恢复** `authorization` · `["waybill-fulfillment__http__arrived__route.confirm.3197146f-effb-5209-9879-6e8e738f3236__auth-unauthenticated","waybill-fulfillment__http__arrived__route.confirm.3197146f-effb-5209-9879-6e8e738f3236__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["waybill-fulfillment__neg__arrived__input-missing-required-seal_id","waybill-fulfillment__neg__arrived__input-missing-required-seal_id#reject"]` · input.missing\_required · 字段 `/seal_id` · 停止当前操作
- **失败与恢复** `conflict` · `["waybill-fulfillment__neg__arrived__state-duplicate-singleton","waybill-fulfillment__neg__arrived__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-d9ae39e88f3f81ed14b27364d6c494ace3fe95c83a093cfe6d158cd41dca7c10--fbfb18633523235a6e6dfb58a004f3c494d0f2635828a2448759ef674a609fb3"></a>

#### `waybill-fulfillment` / `waybill-fulfillment#arrived`

- **故事步骤** `waybill-fulfillment` · `arrived`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post`
- **入口资格** 从 `waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationUnloading` · `GET /unloading-confirmations/{unloadingConfirmationId}` · `#/paths/~1unloading-confirmations~1%7BunloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-03T01:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-arrived"` · `service-id` · `$["late_days"]` = `0` · `derived` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `waybill-fulfillment/waybill-fulfillment%23arrived/identity` · `waybill-fulfillment/waybill-fulfillment%23arrived/json-equal/%24%5B%22confirmed_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23arrived/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23arrived/json-equal/%24%5B%22late_days%22%5D` · `waybill-fulfillment/waybill-fulfillment%23arrived/json-equal/%24%5B%22seal_id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23arrived/link/curies` · `waybill-fulfillment/waybill-fulfillment%23arrived/link/ev%3Acontract` · `waybill-fulfillment/waybill-fulfillment%23arrived/link/ev%3Arequest` · `waybill-fulfillment/waybill-fulfillment%23arrived/link/ev%3Arequest-cargo-signoff` · `waybill-fulfillment/waybill-fulfillment%23arrived/link/ev%3Asign-freight-settlement` · `waybill-fulfillment/waybill-fulfillment%23arrived/link/self` · `waybill-fulfillment/waybill-fulfillment%23arrived/location` · `waybill-fulfillment/waybill-fulfillment%23arrived/schema` · `waybill-fulfillment/waybill-fulfillment%23arrived/status`
- **客户端验收场景** `["interaction-d9ae39e88f3f81ed14b27364d6c494ace3fe95c83a093cfe6d158cd41dca7c10","waybill-fulfillment","waybill-fulfillment#arrived"]` · `story` `waybill-fulfillment` `#/steps/6` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post` · `acceptance` `["waybill-fulfillment__http__arrived__route.confirm.3197146f-effb-5209-9879-6e8e738f3236__auth-unauthenticated","waybill-fulfillment__http__arrived__route.confirm.3197146f-effb-5209-9879-6e8e738f3236__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__arrived__input-missing-required-seal_id","waybill-fulfillment__neg__arrived__input-missing-required-seal_id#reject"]` · `acceptance` `["waybill-fulfillment__neg__arrived__state-duplicate-singleton","waybill-fulfillment__neg__arrived__state-duplicate-singleton#reject"]` · `acceptance` `["waybill-fulfillment","waybill-fulfillment#arrived"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationUnloading` → 观察 `client-obligation-96ebe9cde1b81c8d83ee07e3581c197fdae9204b5041e09a253d3a84de148fa4`
- **停止条件** `3197146f-effb-5209-9879-6e8e738f3236`
- **客户端义务** `client-obligation-96ebe9cde1b81c8d83ee07e3581c197fdae9204b5041e09a253d3a84de148fa4` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationUnloading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id","late_days"]}` · 来源 HTTP 义务 `waybill-fulfillment/waybill-fulfillment%23arrived/status`
- **待确认** `confirmed_at`、`id`、`late_days`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-ef0526b000bb81f12390099c86c8305e9348117b6cd03245272f11c1013d9e83"></a>

### confirmConfirmationUnloading

承运方按《卸货送达申请》核对封签 seal-381，在8月3日 01:00（UTC）向托运方出具《卸货送达回执》。实际卸货时间早于申请截止时间，回执记为逾期0天。

- **交互** `interaction-ef0526b000bb81f12390099c86c8305e9348117b6cd03245272f11c1013d9e83`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#unload` · `waybill-fulfillment#arrived#discover`
- **关联任务** [`implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9`](tasks.md#implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9) · [`implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f`](tasks.md#implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f) · [`implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c`](tasks.md#implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c)
- **关联操作** `confirmConfirmationUnloading`
- **来源** `story` `waybill-fulfillment` `#/steps/6` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `late_days` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.id` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.late_days` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-ef0526b000bb81f12390099c86c8305e9348117b6cd03245272f11c1013d9e83--313cc8a1739c13687c59251cc95d2168ba4b99a07b51301d373d02c1996158f5"></a>

#### `on-time-settlement` / `waybill-fulfillment#arrived`

- **故事步骤** `waybill-fulfillment` · `arrived`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post`
- **入口资格** 从 `waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationUnloading` · `GET /unloading-confirmations/{unloadingConfirmationId}` · `#/paths/~1unloading-confirmations~1%7BunloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-03T01:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-arrived"` · `service-id` · `$["late_days"]` = `0` · `derived` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `on-time-settlement/waybill-fulfillment%23arrived/identity` · `on-time-settlement/waybill-fulfillment%23arrived/json-equal/%24%5B%22confirmed_at%22%5D` · `on-time-settlement/waybill-fulfillment%23arrived/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/waybill-fulfillment%23arrived/json-equal/%24%5B%22late_days%22%5D` · `on-time-settlement/waybill-fulfillment%23arrived/json-equal/%24%5B%22seal_id%22%5D` · `on-time-settlement/waybill-fulfillment%23arrived/link/curies` · `on-time-settlement/waybill-fulfillment%23arrived/link/ev%3Acontract` · `on-time-settlement/waybill-fulfillment%23arrived/link/ev%3Arequest` · `on-time-settlement/waybill-fulfillment%23arrived/link/ev%3Arequest-cargo-signoff` · `on-time-settlement/waybill-fulfillment%23arrived/link/ev%3Asign-freight-settlement` · `on-time-settlement/waybill-fulfillment%23arrived/link/self` · `on-time-settlement/waybill-fulfillment%23arrived/location` · `on-time-settlement/waybill-fulfillment%23arrived/schema` · `on-time-settlement/waybill-fulfillment%23arrived/status`
- **客户端验收场景** `["interaction-ef0526b000bb81f12390099c86c8305e9348117b6cd03245272f11c1013d9e83","on-time-settlement","waybill-fulfillment#arrived"]` · `story` `waybill-fulfillment` `#/steps/6` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post` · `acceptance` `["on-time-settlement","waybill-fulfillment#arrived"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationUnloading` → 观察 `client-obligation-26eff0dccfa181ce3f47403cc0d3a8f876bd0cd5415d55933058507e491a1954`
- **停止条件** `3197146f-effb-5209-9879-6e8e738f3236`
- **客户端义务** `client-obligation-26eff0dccfa181ce3f47403cc0d3a8f876bd0cd5415d55933058507e491a1954` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationUnloading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id","late_days"]}` · 来源 HTTP 义务 `on-time-settlement/waybill-fulfillment%23arrived/status`
- **待确认** `confirmed_at`、`id`、`late_days`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-fa995375ad3b5f76bf650a69a80efcb3bcfbad53982928a8792c75e65036af88"></a>

### confirmConfirmationUnloading

承运方（承运司机）按《卸货送达申请》核对封签 seal-381，在8月4日 11:00（UTC）向托运方（托运货主）出具《卸货送达回执》。本次卸货比申请截止时间晚26小时，回执记为逾期2天。

- **交互** `interaction-fa995375ad3b5f76bf650a69a80efcb3bcfbad53982928a8792c75e65036af88`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **关联任务** [`implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9`](tasks.md#implementation-task-85c66b2ba4f9ce3e815eb15a58c14e4c07f8ec8c2dea69bdee6b7fd604ef9bd9) · [`implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f`](tasks.md#implementation-task-68777dc75dbf9a503a6a2d4a3658eb1b8bb0e42af731f7b8a55cf0fb30cb5c1f) · [`implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c`](tasks.md#implementation-task-efcf5a90c7a75365c2edc940a90efea283fbfea96979d92ce9dc6cea77fafd1c)
- **关联操作** `confirmConfirmationUnloading`
- **来源** `story` `late-waybill-fulfillment` `#/steps/0` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `late_days` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.id` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.confirmed_at` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.seal_id` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`
- **结果** `accepted` · `3197146f-effb-5209-9879-6e8e738f3236.late_days` · 来源 `service` · 详情读取 `route.read.3197146f-effb-5209-9879-6e8e738f3236`

<a id="cap-write-route-confirm-3197146f-effb-5209-9-a5f6eb805fcefb1ff102c29dc6af55ced4fd0b1e16e7dba27de1632837326533--interaction-fa995375ad3b5f76bf650a69a80efcb3bcfbad53982928a8792c75e65036af88--f5c1a4ab65be823332458f331e8a26f1cbdbe28683dc5a93873d099fbe3f5e2b"></a>

#### `late-settlement` / `late-waybill-fulfillment#arrived`

- **故事步骤** `late-waybill-fulfillment` · `arrived`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationUnloading` · `POST /waybills/{contractId}/unloading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post`
- **入口资格** 从 `late-waybill-fulfillment#arrived#discover` 提供的当前关系 `ev:confirm-unloading` 进入
- **场景前置** `waybill-fulfillment#unload` · `late-waybill-fulfillment#arrived#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cargo-signoff`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationUnloading` · `GET /unloading-confirmations/{unloadingConfirmationId}` · `#/paths/~1unloading-confirmations~1%7BunloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T11:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-arrived"` · `service-id` · `$["late_days"]` = `2` · `derived` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `late-settlement/late-waybill-fulfillment%23arrived/identity` · `late-settlement/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22confirmed_at%22%5D` · `late-settlement/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22id%22%5D` · `late-settlement/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22late_days%22%5D` · `late-settlement/late-waybill-fulfillment%23arrived/json-equal/%24%5B%22seal_id%22%5D` · `late-settlement/late-waybill-fulfillment%23arrived/link/curies` · `late-settlement/late-waybill-fulfillment%23arrived/link/ev%3Acontract` · `late-settlement/late-waybill-fulfillment%23arrived/link/ev%3Arequest` · `late-settlement/late-waybill-fulfillment%23arrived/link/ev%3Arequest-cargo-signoff` · `late-settlement/late-waybill-fulfillment%23arrived/link/ev%3Asign-freight-settlement` · `late-settlement/late-waybill-fulfillment%23arrived/link/self` · `late-settlement/late-waybill-fulfillment%23arrived/location` · `late-settlement/late-waybill-fulfillment%23arrived/schema` · `late-settlement/late-waybill-fulfillment%23arrived/status`
- **客户端验收场景** `["interaction-fa995375ad3b5f76bf650a69a80efcb3bcfbad53982928a8792c75e65036af88","late-settlement","late-waybill-fulfillment#arrived"]` · `story` `late-waybill-fulfillment` `#/steps/0` · `implementation` `route.confirm.3197146f-effb-5209-9879-6e8e738f3236` `#/paths/~1waybills~1%7BcontractId%7D~1unloading~1confirmation/post` · `acceptance` `["late-settlement","late-waybill-fulfillment#arrived"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationUnloading` → 观察 `client-obligation-75376e57bd74a4136a628f29616d1c79ee50111fbf8a414c33f182c355eb8cce`
- **停止条件** `3197146f-effb-5209-9879-6e8e738f3236`
- **客户端义务** `client-obligation-75376e57bd74a4136a628f29616d1c79ee50111fbf8a414c33f182c355eb8cce` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationUnloading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id","late_days"]}` · 来源 HTTP 义务 `late-settlement/late-waybill-fulfillment%23arrived/status`
- **待确认** `confirmed_at`、`id`、`late_days`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd"></a>

## 登记装货打卡凭证

能力卡 [`cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd`](slices/cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd.json)

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-23d2478a81319fa0ce8b45689206e8320d9c63fe3c8b4106763a661aa216b449"></a>

### confirmConfirmationLoading

承运方按《装货申请》装货，向托运方出具《装货打卡凭证》。凭证记录了封签 seal-381 和装货时间8月1日 14:00（UTC）。

- **交互** `interaction-23d2478a81319fa0ce8b45689206e8320d9c63fe3c8b4106763a661aa216b449`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **关联任务** [`implementation-task-ef915193c2b45ccff3562d316c256867acd14c64a2dd8eaa82f54cfe26f39e37`](tasks.md#implementation-task-ef915193c2b45ccff3562d316c256867acd14c64a2dd8eaa82f54cfe26f39e37) · [`implementation-task-ad6a1972ba6be7d3753c35a2f63fb028efcc17e2655cccab51507930ef0d6c3b`](tasks.md#implementation-task-ad6a1972ba6be7d3753c35a2f63fb028efcc17e2655cccab51507930ef0d6c3b) · [`implementation-task-7efde34977577730c6081e29c0836a472ed5f1897dc385ea6b121b4bb49f739e`](tasks.md#implementation-task-7efde34977577730c6081e29c0836a472ed5f1897dc385ea6b121b4bb49f739e)
- **关联操作** `confirmConfirmationLoading`
- **来源** `story` `waybill-fulfillment` `#/steps/4` · `implementation` `route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-23d2478a81319fa0ce8b45689206e8320d9c63fe3c8b4106763a661aa216b449--7c9885efc938d841a8871f1538deec4ba299f7ca5c543ef0668e433ca637978c"></a>

#### `late-settlement` / `waybill-fulfillment#loaded`

- **故事步骤** `waybill-fulfillment` · `loaded`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `readConfirmationLoading` · `GET /loading-confirmations/{loadingConfirmationId}` · `#/paths/~1loading-confirmations~1%7BloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-loaded"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `late-settlement/waybill-fulfillment%23loaded/identity` · `late-settlement/waybill-fulfillment%23loaded/json-equal/%24%5B%22confirmed_at%22%5D` · `late-settlement/waybill-fulfillment%23loaded/json-equal/%24%5B%22id%22%5D` · `late-settlement/waybill-fulfillment%23loaded/json-equal/%24%5B%22seal_id%22%5D` · `late-settlement/waybill-fulfillment%23loaded/link/curies` · `late-settlement/waybill-fulfillment%23loaded/link/ev%3Acontract` · `late-settlement/waybill-fulfillment%23loaded/link/ev%3Arequest` · `late-settlement/waybill-fulfillment%23loaded/link/ev%3Arequest-unloading` · `late-settlement/waybill-fulfillment%23loaded/link/self` · `late-settlement/waybill-fulfillment%23loaded/location` · `late-settlement/waybill-fulfillment%23loaded/schema` · `late-settlement/waybill-fulfillment%23loaded/status`
- **客户端验收场景** `["interaction-23d2478a81319fa0ce8b45689206e8320d9c63fe3c8b4106763a661aa216b449","late-settlement","waybill-fulfillment#loaded"]` · `story` `waybill-fulfillment` `#/steps/4` · `implementation` `route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post` · `acceptance` `["late-settlement","waybill-fulfillment#loaded"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationLoading` → 观察 `client-obligation-eb0ab1e6b70f0cbee26c189deb97c4e505d2ebd7f17a8e1f17a5fc9b6203349c`
- **停止条件** `95cd5e52-866e-57cf-8a99-44af5f80a176`
- **客户端义务** `client-obligation-eb0ab1e6b70f0cbee26c189deb97c4e505d2ebd7f17a8e1f17a5fc9b6203349c` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationLoading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `late-settlement/waybill-fulfillment%23loaded/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-23d2478a81319fa0ce8b45689206e8320d9c63fe3c8b4106763a661aa216b449--4001cd5ff299badc5fb5ece47ad0adc33cb5f5c20a0c06b108b79edaeec6823c"></a>

#### `on-time-settlement` / `waybill-fulfillment#loaded`

- **故事步骤** `waybill-fulfillment` · `loaded`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `readConfirmationLoading` · `GET /loading-confirmations/{loadingConfirmationId}` · `#/paths/~1loading-confirmations~1%7BloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-loaded"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `on-time-settlement/waybill-fulfillment%23loaded/identity` · `on-time-settlement/waybill-fulfillment%23loaded/json-equal/%24%5B%22confirmed_at%22%5D` · `on-time-settlement/waybill-fulfillment%23loaded/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/waybill-fulfillment%23loaded/json-equal/%24%5B%22seal_id%22%5D` · `on-time-settlement/waybill-fulfillment%23loaded/link/curies` · `on-time-settlement/waybill-fulfillment%23loaded/link/ev%3Acontract` · `on-time-settlement/waybill-fulfillment%23loaded/link/ev%3Arequest` · `on-time-settlement/waybill-fulfillment%23loaded/link/ev%3Arequest-unloading` · `on-time-settlement/waybill-fulfillment%23loaded/link/self` · `on-time-settlement/waybill-fulfillment%23loaded/location` · `on-time-settlement/waybill-fulfillment%23loaded/schema` · `on-time-settlement/waybill-fulfillment%23loaded/status`
- **客户端验收场景** `["interaction-23d2478a81319fa0ce8b45689206e8320d9c63fe3c8b4106763a661aa216b449","on-time-settlement","waybill-fulfillment#loaded"]` · `story` `waybill-fulfillment` `#/steps/4` · `implementation` `route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post` · `acceptance` `["on-time-settlement","waybill-fulfillment#loaded"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationLoading` → 观察 `client-obligation-8ea387fd3f4d7e1c05dcecdf123a6751e46bc734c0ff2bdb7b70897dd7e78958`
- **停止条件** `95cd5e52-866e-57cf-8a99-44af5f80a176`
- **客户端义务** `client-obligation-8ea387fd3f4d7e1c05dcecdf123a6751e46bc734c0ff2bdb7b70897dd7e78958` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationLoading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `on-time-settlement/waybill-fulfillment%23loaded/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-51bfe7c20b0ec44f3730fb182f997e356d88aa1e4d35a7016220905faa82a0ea"></a>

### confirmConfirmationLoading

承运方按《装货申请》装货，向托运方出具《装货打卡凭证》。凭证记录了封签 seal-381 和装货时间8月1日 14:00（UTC）。

- **交互** `interaction-51bfe7c20b0ec44f3730fb182f997e356d88aa1e4d35a7016220905faa82a0ea`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **关联任务** [`implementation-task-ef915193c2b45ccff3562d316c256867acd14c64a2dd8eaa82f54cfe26f39e37`](tasks.md#implementation-task-ef915193c2b45ccff3562d316c256867acd14c64a2dd8eaa82f54cfe26f39e37) · [`implementation-task-ad6a1972ba6be7d3753c35a2f63fb028efcc17e2655cccab51507930ef0d6c3b`](tasks.md#implementation-task-ad6a1972ba6be7d3753c35a2f63fb028efcc17e2655cccab51507930ef0d6c3b) · [`implementation-task-7efde34977577730c6081e29c0836a472ed5f1897dc385ea6b121b4bb49f739e`](tasks.md#implementation-task-7efde34977577730c6081e29c0836a472ed5f1897dc385ea6b121b4bb49f739e)
- **关联操作** `confirmConfirmationLoading`
- **来源** `story` `waybill-fulfillment` `#/steps/4` · `implementation` `route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post` · `acceptance` `["waybill-fulfillment__http__loaded__route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176__auth-unauthenticated","waybill-fulfillment__http__loaded__route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__loaded__input-missing-required-seal_id","waybill-fulfillment__neg__loaded__input-missing-required-seal_id#reject"]` · `acceptance` `["waybill-fulfillment__neg__loaded__state-duplicate-singleton","waybill-fulfillment__neg__loaded__state-duplicate-singleton#reject"]`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **失败与恢复** `authorization` · `["waybill-fulfillment__http__loaded__route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176__auth-unauthenticated","waybill-fulfillment__http__loaded__route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["waybill-fulfillment__neg__loaded__input-missing-required-seal_id","waybill-fulfillment__neg__loaded__input-missing-required-seal_id#reject"]` · input.missing\_required · 字段 `/seal_id` · 停止当前操作
- **失败与恢复** `conflict` · `["waybill-fulfillment__neg__loaded__state-duplicate-singleton","waybill-fulfillment__neg__loaded__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-51bfe7c20b0ec44f3730fb182f997e356d88aa1e4d35a7016220905faa82a0ea--f92d27fd9d967eb1434e37b73fcdd2f36498f09eef50089aa1c1b2483dbe9806"></a>

#### `waybill-fulfillment` / `waybill-fulfillment#loaded`

- **故事步骤** `waybill-fulfillment` · `loaded`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `readConfirmationLoading` · `GET /loading-confirmations/{loadingConfirmationId}` · `#/paths/~1loading-confirmations~1%7BloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-loaded"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `waybill-fulfillment/waybill-fulfillment%23loaded/identity` · `waybill-fulfillment/waybill-fulfillment%23loaded/json-equal/%24%5B%22confirmed_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23loaded/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23loaded/json-equal/%24%5B%22seal_id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23loaded/link/curies` · `waybill-fulfillment/waybill-fulfillment%23loaded/link/ev%3Acontract` · `waybill-fulfillment/waybill-fulfillment%23loaded/link/ev%3Arequest` · `waybill-fulfillment/waybill-fulfillment%23loaded/link/ev%3Arequest-unloading` · `waybill-fulfillment/waybill-fulfillment%23loaded/link/self` · `waybill-fulfillment/waybill-fulfillment%23loaded/location` · `waybill-fulfillment/waybill-fulfillment%23loaded/schema` · `waybill-fulfillment/waybill-fulfillment%23loaded/status`
- **客户端验收场景** `["interaction-51bfe7c20b0ec44f3730fb182f997e356d88aa1e4d35a7016220905faa82a0ea","waybill-fulfillment","waybill-fulfillment#loaded"]` · `story` `waybill-fulfillment` `#/steps/4` · `implementation` `route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post` · `acceptance` `["waybill-fulfillment__http__loaded__route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176__auth-unauthenticated","waybill-fulfillment__http__loaded__route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__loaded__input-missing-required-seal_id","waybill-fulfillment__neg__loaded__input-missing-required-seal_id#reject"]` · `acceptance` `["waybill-fulfillment__neg__loaded__state-duplicate-singleton","waybill-fulfillment__neg__loaded__state-duplicate-singleton#reject"]` · `acceptance` `["waybill-fulfillment","waybill-fulfillment#loaded"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationLoading` → 观察 `client-obligation-eab9739d04a873fe772ec94bcc2ba680451009aeb69383d867b6d670ee5049b4`
- **停止条件** `95cd5e52-866e-57cf-8a99-44af5f80a176`
- **客户端义务** `client-obligation-eab9739d04a873fe772ec94bcc2ba680451009aeb69383d867b6d670ee5049b4` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationLoading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `waybill-fulfillment/waybill-fulfillment%23loaded/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-b9abef7f02a6cbb53870d2d99397aa4e172e19c666fc1970e9af95e1f5a21b09"></a>

### confirmConfirmationLoading

承运方按《装货申请》装货，向托运方出具《装货打卡凭证》。凭证记录了封签 seal-381 和装货时间8月1日 14:00（UTC）。

- **交互** `interaction-b9abef7f02a6cbb53870d2d99397aa4e172e19c666fc1970e9af95e1f5a21b09`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **关联任务** [`implementation-task-ef915193c2b45ccff3562d316c256867acd14c64a2dd8eaa82f54cfe26f39e37`](tasks.md#implementation-task-ef915193c2b45ccff3562d316c256867acd14c64a2dd8eaa82f54cfe26f39e37) · [`implementation-task-ad6a1972ba6be7d3753c35a2f63fb028efcc17e2655cccab51507930ef0d6c3b`](tasks.md#implementation-task-ad6a1972ba6be7d3753c35a2f63fb028efcc17e2655cccab51507930ef0d6c3b) · [`implementation-task-7efde34977577730c6081e29c0836a472ed5f1897dc385ea6b121b4bb49f739e`](tasks.md#implementation-task-7efde34977577730c6081e29c0836a472ed5f1897dc385ea6b121b4bb49f739e)
- **关联操作** `confirmConfirmationLoading`
- **来源** `story` `waybill-fulfillment` `#/steps/4` · `implementation` `route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-b9abef7f02a6cbb53870d2d99397aa4e172e19c666fc1970e9af95e1f5a21b09--88bb4facced6116b612392b3c72d084d0b6406ec5cb623623072decaed96a1c8"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment#loaded`

- **故事步骤** `waybill-fulfillment` · `loaded`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `readConfirmationLoading` · `GET /loading-confirmations/{loadingConfirmationId}` · `#/paths/~1loading-confirmations~1%7BloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-loaded"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `late-waybill-fulfillment/waybill-fulfillment%23loaded/identity` · `late-waybill-fulfillment/waybill-fulfillment%23loaded/json-equal/%24%5B%22confirmed_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23loaded/json-equal/%24%5B%22id%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23loaded/json-equal/%24%5B%22seal_id%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23loaded/link/curies` · `late-waybill-fulfillment/waybill-fulfillment%23loaded/link/ev%3Acontract` · `late-waybill-fulfillment/waybill-fulfillment%23loaded/link/ev%3Arequest` · `late-waybill-fulfillment/waybill-fulfillment%23loaded/link/ev%3Arequest-unloading` · `late-waybill-fulfillment/waybill-fulfillment%23loaded/link/self` · `late-waybill-fulfillment/waybill-fulfillment%23loaded/location` · `late-waybill-fulfillment/waybill-fulfillment%23loaded/schema` · `late-waybill-fulfillment/waybill-fulfillment%23loaded/status`
- **客户端验收场景** `["interaction-b9abef7f02a6cbb53870d2d99397aa4e172e19c666fc1970e9af95e1f5a21b09","late-waybill-fulfillment","waybill-fulfillment#loaded"]` · `story` `waybill-fulfillment` `#/steps/4` · `implementation` `route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post` · `acceptance` `["late-waybill-fulfillment","waybill-fulfillment#loaded"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationLoading` → 观察 `client-obligation-3560adf5696a0a069d1b899fd11a9b1d6843d35ed2e81a1c04d83fef2bc566d4`
- **停止条件** `95cd5e52-866e-57cf-8a99-44af5f80a176`
- **客户端义务** `client-obligation-3560adf5696a0a069d1b899fd11a9b1d6843d35ed2e81a1c04d83fef2bc566d4` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationLoading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `late-waybill-fulfillment/waybill-fulfillment%23loaded/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-b9abef7f02a6cbb53870d2d99397aa4e172e19c666fc1970e9af95e1f5a21b09--38c65ab53476bb5cfd3bcef9dabe22612c898a30d73e602b3890fdb8f89deeb9"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment#loaded`

- **故事步骤** `waybill-fulfillment` · `loaded`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `readConfirmationLoading` · `GET /loading-confirmations/{loadingConfirmationId}` · `#/paths/~1loading-confirmations~1%7BloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-loaded"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/identity` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/json-equal/%24%5B%22seal_id%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/link/curies` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/link/ev%3Acontract` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/link/ev%3Arequest` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/link/ev%3Arequest-unloading` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/link/self` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/location` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/schema` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/status`
- **客户端验收场景** `["interaction-b9abef7f02a6cbb53870d2d99397aa4e172e19c666fc1970e9af95e1f5a21b09","read.context-freight-matching-e798b29cf8b1","waybill-fulfillment#loaded"]` · `story` `waybill-fulfillment` `#/steps/4` · `implementation` `route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post` · `acceptance` `["read.context-freight-matching-e798b29cf8b1","waybill-fulfillment#loaded"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationLoading` → 观察 `client-obligation-08c4997530506da51170e4a62257dbbbb58378a2a8d9c0b92000138b2d2a711a`
- **停止条件** `95cd5e52-866e-57cf-8a99-44af5f80a176`
- **客户端义务** `client-obligation-08c4997530506da51170e4a62257dbbbb58378a2a8d9c0b92000138b2d2a711a` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationLoading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23loaded/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-b9abef7f02a6cbb53870d2d99397aa4e172e19c666fc1970e9af95e1f5a21b09--728445ed1a1469a112368d8de8aba642b472e258ead655b9e674c2a9d54ef954"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment#loaded`

- **故事步骤** `waybill-fulfillment` · `loaded`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `readConfirmationLoading` · `GET /loading-confirmations/{loadingConfirmationId}` · `#/paths/~1loading-confirmations~1%7BloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-loaded"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/identity` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/json-equal/%24%5B%22id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/json-equal/%24%5B%22seal_id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/link/curies` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/link/ev%3Acontract` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/link/ev%3Arequest` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/link/ev%3Arequest-unloading` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/location` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/status`
- **客户端验收场景** `["interaction-b9abef7f02a6cbb53870d2d99397aa4e172e19c666fc1970e9af95e1f5a21b09","read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment#loaded"]` · `story` `waybill-fulfillment` `#/steps/4` · `implementation` `route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post` · `acceptance` `["read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment#loaded"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationLoading` → 观察 `client-obligation-3d3c1989b4d92bcdfd5821cb1419b6a8620b9e22b0197630e624dac660918d68`
- **停止条件** `95cd5e52-866e-57cf-8a99-44af5f80a176`
- **客户端义务** `client-obligation-3d3c1989b4d92bcdfd5821cb1419b6a8620b9e22b0197630e624dac660918d68` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationLoading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23loaded/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-bc29bb5f5f318445b2814a39cef0af4f2f8fccb284ba143cd0a1400c0849ca4a"></a>

### confirmConfirmationLoading

承运方按《装货申请》装货，向托运方出具《装货打卡凭证》。凭证记录了封签 seal-381 和装货时间8月1日 14:00（UTC）。

- **交互** `interaction-bc29bb5f5f318445b2814a39cef0af4f2f8fccb284ba143cd0a1400c0849ca4a`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **关联任务** [`implementation-task-ef915193c2b45ccff3562d316c256867acd14c64a2dd8eaa82f54cfe26f39e37`](tasks.md#implementation-task-ef915193c2b45ccff3562d316c256867acd14c64a2dd8eaa82f54cfe26f39e37) · [`implementation-task-ad6a1972ba6be7d3753c35a2f63fb028efcc17e2655cccab51507930ef0d6c3b`](tasks.md#implementation-task-ad6a1972ba6be7d3753c35a2f63fb028efcc17e2655cccab51507930ef0d6c3b) · [`implementation-task-7efde34977577730c6081e29c0836a472ed5f1897dc385ea6b121b4bb49f739e`](tasks.md#implementation-task-7efde34977577730c6081e29c0836a472ed5f1897dc385ea6b121b4bb49f739e)
- **关联操作** `confirmConfirmationLoading`
- **来源** `story` `waybill-fulfillment` `#/steps/4` · `implementation` `route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.id` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.confirmed_at` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`
- **结果** `accepted` · `95cd5e52-866e-57cf-8a99-44af5f80a176.seal_id` · 来源 `service` · 详情读取 `route.read.95cd5e52-866e-57cf-8a99-44af5f80a176`

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-bc29bb5f5f318445b2814a39cef0af4f2f8fccb284ba143cd0a1400c0849ca4a--29129ed0d6e28c7e181f234c34879a61b5c9646eebb18e8e4297e811ab53fdee"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment#loaded`

- **故事步骤** `waybill-fulfillment` · `loaded`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `readConfirmationLoading` · `GET /loading-confirmations/{loadingConfirmationId}` · `#/paths/~1loading-confirmations~1%7BloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-loaded"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `journey-late-delivery-settlement/waybill-fulfillment%23loaded/identity` · `journey-late-delivery-settlement/waybill-fulfillment%23loaded/json-equal/%24%5B%22confirmed_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23loaded/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23loaded/json-equal/%24%5B%22seal_id%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23loaded/link/curies` · `journey-late-delivery-settlement/waybill-fulfillment%23loaded/link/ev%3Acontract` · `journey-late-delivery-settlement/waybill-fulfillment%23loaded/link/ev%3Arequest` · `journey-late-delivery-settlement/waybill-fulfillment%23loaded/link/ev%3Arequest-unloading` · `journey-late-delivery-settlement/waybill-fulfillment%23loaded/link/self` · `journey-late-delivery-settlement/waybill-fulfillment%23loaded/location` · `journey-late-delivery-settlement/waybill-fulfillment%23loaded/schema` · `journey-late-delivery-settlement/waybill-fulfillment%23loaded/status`
- **客户端验收场景** `["interaction-bc29bb5f5f318445b2814a39cef0af4f2f8fccb284ba143cd0a1400c0849ca4a","journey-late-delivery-settlement","waybill-fulfillment#loaded"]` · `story` `waybill-fulfillment` `#/steps/4` · `implementation` `route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post` · `acceptance` `["journey-late-delivery-settlement","waybill-fulfillment#loaded"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationLoading` → 观察 `client-obligation-4e46a093adf69905fef9425e3c2e73c0f5c932fd053d3d74409da8949b9de484`
- **停止条件** `95cd5e52-866e-57cf-8a99-44af5f80a176`
- **客户端义务** `client-obligation-4e46a093adf69905fef9425e3c2e73c0f5c932fd053d3d74409da8949b9de484` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationLoading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/waybill-fulfillment%23loaded/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-95cd5e52-866e-57cf-8-92f2e0f542928d6339e16e620406d40017f54d3db278fa5a89403000618005dd--interaction-bc29bb5f5f318445b2814a39cef0af4f2f8fccb284ba143cd0a1400c0849ca4a--c8b362294c4a9572ff71a18c48397aafb5904ea6a4e0e1b1acf6c0fdb6079c2e"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment#loaded`

- **故事步骤** `waybill-fulfillment` · `loaded`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `confirmConfirmationLoading` · `POST /waybills/{contractId}/loading/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post`
- **入口资格** 从 `waybill-fulfillment#loaded#discover` 提供的当前关系 `ev:confirm-loading` 进入
- **场景前置** `waybill-fulfillment#load` · `waybill-fulfillment#loaded#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-unloading`
- **详情读取** `readConfirmationLoading` · `GET /loading-confirmations/{loadingConfirmationId}` · `#/paths/~1loading-confirmations~1%7BloadingConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T14:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-loaded"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/identity` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/json-equal/%24%5B%22seal_id%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/link/curies` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/link/ev%3Acontract` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/link/ev%3Arequest` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/link/ev%3Arequest-unloading` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/link/self` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/location` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/schema` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/status`
- **客户端验收场景** `["interaction-bc29bb5f5f318445b2814a39cef0af4f2f8fccb284ba143cd0a1400c0849ca4a","read.context-freight-settlement-31cda1d92021","waybill-fulfillment#loaded"]` · `story` `waybill-fulfillment` `#/steps/4` · `implementation` `route.confirm.95cd5e52-866e-57cf-8a99-44af5f80a176` `#/paths/~1waybills~1%7BcontractId%7D~1loading~1confirmation/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","waybill-fulfillment#loaded"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationLoading` → 观察 `client-obligation-37382b607d883c40363f387ff0a8580423818031e5ead87b180c44a084f6727a`
- **停止条件** `95cd5e52-866e-57cf-8a99-44af5f80a176`
- **客户端义务** `client-obligation-37382b607d883c40363f387ff0a8580423818031e5ead87b180c44a084f6727a` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `confirmConfirmationLoading` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23loaded/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b"></a>

## 登记货主签收回执

能力卡 [`cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b`](slices/cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b.json)

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-2610567e42c2807eace2ee8c58f216057dbd5f0c6809bce3e9316b3c80ceb9f6"></a>

### confirmConfirmationCargoSignoff

托运方按《货物签收申请》核对封签 seal-381，向承运方签发《货主签收回执》。签收时间为8月3日 02:00（UTC）。

- **交互** `interaction-2610567e42c2807eace2ee8c58f216057dbd5f0c6809bce3e9316b3c80ceb9f6`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#ask-signoff` · `waybill-fulfillment#signed#discover`
- **关联任务** [`implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e`](tasks.md#implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e) · [`implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589`](tasks.md#implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589) · [`implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e`](tasks.md#implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e)
- **关联操作** `confirmConfirmationCargoSignoff`
- **来源** `story` `waybill-fulfillment` `#/steps/8` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-2610567e42c2807eace2ee8c58f216057dbd5f0c6809bce3e9316b3c80ceb9f6--36f4ea8603c7e63ef11d45e3a6dfd5a2cc4aa22aa09568959378d1b81e453914"></a>

#### `on-time-settlement` / `waybill-fulfillment#signed`

- **故事步骤** `waybill-fulfillment` · `signed`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post`
- **入口资格** 从 `waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `waybill-fulfillment#ask-signoff` · `waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationCargoSignoff` · `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}` · `#/paths/~1cargo-signoff-confirmations~1%7BcargoSignoffConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-03T02:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-signed"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `on-time-settlement/waybill-fulfillment%23signed/identity` · `on-time-settlement/waybill-fulfillment%23signed/json-equal/%24%5B%22confirmed_at%22%5D` · `on-time-settlement/waybill-fulfillment%23signed/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/waybill-fulfillment%23signed/json-equal/%24%5B%22seal_id%22%5D` · `on-time-settlement/waybill-fulfillment%23signed/link/curies` · `on-time-settlement/waybill-fulfillment%23signed/link/ev%3Acontract` · `on-time-settlement/waybill-fulfillment%23signed/link/ev%3Arequest` · `on-time-settlement/waybill-fulfillment%23signed/link/ev%3Asign-freight-settlement` · `on-time-settlement/waybill-fulfillment%23signed/link/self` · `on-time-settlement/waybill-fulfillment%23signed/location` · `on-time-settlement/waybill-fulfillment%23signed/schema` · `on-time-settlement/waybill-fulfillment%23signed/status`
- **客户端验收场景** `["interaction-2610567e42c2807eace2ee8c58f216057dbd5f0c6809bce3e9316b3c80ceb9f6","on-time-settlement","waybill-fulfillment#signed"]` · `story` `waybill-fulfillment` `#/steps/8` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post` · `acceptance` `["on-time-settlement","waybill-fulfillment#signed"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationCargoSignoff` → 观察 `client-obligation-a23e7099e04dec84b306bb5d85a6552451cf569484b0a3957d3cd5d1c693f26d`
- **停止条件** `9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **客户端义务** `client-obligation-a23e7099e04dec84b306bb5d85a6552451cf569484b0a3957d3cd5d1c693f26d` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `confirmConfirmationCargoSignoff` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `on-time-settlement/waybill-fulfillment%23signed/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-2b2d22a809bc8882f3fec3cc2c44ead572a9a8975e8bdf56832e350e36defd60"></a>

### confirmConfirmationCargoSignoff

托运方按《货物签收申请》核对封签 seal-381，向承运方签发《货主签收回执》。签收时间为8月4日 12:00（UTC）。

- **交互** `interaction-2b2d22a809bc8882f3fec3cc2c44ead572a9a8975e8bdf56832e350e36defd60`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **关联任务** [`implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e`](tasks.md#implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e) · [`implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589`](tasks.md#implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589) · [`implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e`](tasks.md#implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e)
- **关联操作** `confirmConfirmationCargoSignoff`
- **来源** `story` `late-waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-2b2d22a809bc8882f3fec3cc2c44ead572a9a8975e8bdf56832e350e36defd60--73a57274fe92adaecb1f3c41bad7d52adfe69bf82ac23a0f73d1fec17cf746cd"></a>

#### `late-settlement` / `late-waybill-fulfillment#signed`

- **故事步骤** `late-waybill-fulfillment` · `signed`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post`
- **入口资格** 从 `late-waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationCargoSignoff` · `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}` · `#/paths/~1cargo-signoff-confirmations~1%7BcargoSignoffConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T12:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-signed"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `late-settlement/late-waybill-fulfillment%23signed/identity` · `late-settlement/late-waybill-fulfillment%23signed/json-equal/%24%5B%22confirmed_at%22%5D` · `late-settlement/late-waybill-fulfillment%23signed/json-equal/%24%5B%22id%22%5D` · `late-settlement/late-waybill-fulfillment%23signed/json-equal/%24%5B%22seal_id%22%5D` · `late-settlement/late-waybill-fulfillment%23signed/link/curies` · `late-settlement/late-waybill-fulfillment%23signed/link/ev%3Acontract` · `late-settlement/late-waybill-fulfillment%23signed/link/ev%3Arequest` · `late-settlement/late-waybill-fulfillment%23signed/link/ev%3Asign-freight-settlement` · `late-settlement/late-waybill-fulfillment%23signed/link/self` · `late-settlement/late-waybill-fulfillment%23signed/location` · `late-settlement/late-waybill-fulfillment%23signed/schema` · `late-settlement/late-waybill-fulfillment%23signed/status`
- **客户端验收场景** `["interaction-2b2d22a809bc8882f3fec3cc2c44ead572a9a8975e8bdf56832e350e36defd60","late-settlement","late-waybill-fulfillment#signed"]` · `story` `late-waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post` · `acceptance` `["late-settlement","late-waybill-fulfillment#signed"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationCargoSignoff` → 观察 `client-obligation-8a0dff5e500cc7b5781506d353fef85a7e45cdf31bbf1b5014da7d80192df45a`
- **停止条件** `9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **客户端义务** `client-obligation-8a0dff5e500cc7b5781506d353fef85a7e45cdf31bbf1b5014da7d80192df45a` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `confirmConfirmationCargoSignoff` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `late-settlement/late-waybill-fulfillment%23signed/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-2dafd7f62c698de2d45b965adca3cdbf3f85aff8138d27509d82545494e2fcc1"></a>

### confirmConfirmationCargoSignoff

托运方按《货物签收申请》核对封签 seal-381，向承运方签发《货主签收回执》。签收时间为8月3日 02:00（UTC）。

- **交互** `interaction-2dafd7f62c698de2d45b965adca3cdbf3f85aff8138d27509d82545494e2fcc1`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#ask-signoff` · `waybill-fulfillment#signed#discover`
- **关联任务** [`implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e`](tasks.md#implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e) · [`implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589`](tasks.md#implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589) · [`implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e`](tasks.md#implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e)
- **关联操作** `confirmConfirmationCargoSignoff`
- **来源** `story` `waybill-fulfillment` `#/steps/8` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post` · `acceptance` `["waybill-fulfillment__http__signed__route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b__auth-unauthenticated","waybill-fulfillment__http__signed__route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__signed__input-missing-required-seal_id","waybill-fulfillment__neg__signed__input-missing-required-seal_id#reject"]` · `acceptance` `["waybill-fulfillment__neg__signed__state-duplicate-singleton","waybill-fulfillment__neg__signed__state-duplicate-singleton#reject"]`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **失败与恢复** `authorization` · `["waybill-fulfillment__http__signed__route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b__auth-unauthenticated","waybill-fulfillment__http__signed__route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["waybill-fulfillment__neg__signed__input-missing-required-seal_id","waybill-fulfillment__neg__signed__input-missing-required-seal_id#reject"]` · input.missing\_required · 字段 `/seal_id` · 停止当前操作
- **失败与恢复** `conflict` · `["waybill-fulfillment__neg__signed__state-duplicate-singleton","waybill-fulfillment__neg__signed__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-2dafd7f62c698de2d45b965adca3cdbf3f85aff8138d27509d82545494e2fcc1--aaad4c98533ef0ecf74b6d2731725eb069817eab9d113cfc8dbd49535c2bd600"></a>

#### `waybill-fulfillment` / `waybill-fulfillment#signed`

- **故事步骤** `waybill-fulfillment` · `signed`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post`
- **入口资格** 从 `waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `waybill-fulfillment#ask-signoff` · `waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationCargoSignoff` · `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}` · `#/paths/~1cargo-signoff-confirmations~1%7BcargoSignoffConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-03T02:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-signed"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `waybill-fulfillment/waybill-fulfillment%23signed/identity` · `waybill-fulfillment/waybill-fulfillment%23signed/json-equal/%24%5B%22confirmed_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23signed/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23signed/json-equal/%24%5B%22seal_id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23signed/link/curies` · `waybill-fulfillment/waybill-fulfillment%23signed/link/ev%3Acontract` · `waybill-fulfillment/waybill-fulfillment%23signed/link/ev%3Arequest` · `waybill-fulfillment/waybill-fulfillment%23signed/link/ev%3Asign-freight-settlement` · `waybill-fulfillment/waybill-fulfillment%23signed/link/self` · `waybill-fulfillment/waybill-fulfillment%23signed/location` · `waybill-fulfillment/waybill-fulfillment%23signed/schema` · `waybill-fulfillment/waybill-fulfillment%23signed/status`
- **客户端验收场景** `["interaction-2dafd7f62c698de2d45b965adca3cdbf3f85aff8138d27509d82545494e2fcc1","waybill-fulfillment","waybill-fulfillment#signed"]` · `story` `waybill-fulfillment` `#/steps/8` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post` · `acceptance` `["waybill-fulfillment__http__signed__route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b__auth-unauthenticated","waybill-fulfillment__http__signed__route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__signed__input-missing-required-seal_id","waybill-fulfillment__neg__signed__input-missing-required-seal_id#reject"]` · `acceptance` `["waybill-fulfillment__neg__signed__state-duplicate-singleton","waybill-fulfillment__neg__signed__state-duplicate-singleton#reject"]` · `acceptance` `["waybill-fulfillment","waybill-fulfillment#signed"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationCargoSignoff` → 观察 `client-obligation-4b0e26225f68cdcd4bb41e7f5087fd7224bdba9f9783afeb49e792c03de13b25`
- **停止条件** `9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **客户端义务** `client-obligation-4b0e26225f68cdcd4bb41e7f5087fd7224bdba9f9783afeb49e792c03de13b25` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `confirmConfirmationCargoSignoff` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `waybill-fulfillment/waybill-fulfillment%23signed/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-81c5ebf285bd619d8c9d7b6cf5db5179b4fbfb101eb93f15b4b3f0f304adca4f"></a>

### confirmConfirmationCargoSignoff

托运方按《货物签收申请》核对封签 seal-381，向承运方签发《货主签收回执》。签收时间为8月4日 12:00（UTC）。

- **交互** `interaction-81c5ebf285bd619d8c9d7b6cf5db5179b4fbfb101eb93f15b4b3f0f304adca4f`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **关联任务** [`implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e`](tasks.md#implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e) · [`implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589`](tasks.md#implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589) · [`implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e`](tasks.md#implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e)
- **关联操作** `confirmConfirmationCargoSignoff`
- **来源** `story` `late-waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-81c5ebf285bd619d8c9d7b6cf5db5179b4fbfb101eb93f15b4b3f0f304adca4f--087371f658d2691f34652d64dc2d05246426b28cf0fc62870020b062caa14d87"></a>

#### `late-waybill-fulfillment` / `late-waybill-fulfillment#signed`

- **故事步骤** `late-waybill-fulfillment` · `signed`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post`
- **入口资格** 从 `late-waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationCargoSignoff` · `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}` · `#/paths/~1cargo-signoff-confirmations~1%7BcargoSignoffConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T12:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-signed"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `late-waybill-fulfillment/late-waybill-fulfillment%23signed/identity` · `late-waybill-fulfillment/late-waybill-fulfillment%23signed/json-equal/%24%5B%22confirmed_at%22%5D` · `late-waybill-fulfillment/late-waybill-fulfillment%23signed/json-equal/%24%5B%22id%22%5D` · `late-waybill-fulfillment/late-waybill-fulfillment%23signed/json-equal/%24%5B%22seal_id%22%5D` · `late-waybill-fulfillment/late-waybill-fulfillment%23signed/link/curies` · `late-waybill-fulfillment/late-waybill-fulfillment%23signed/link/ev%3Acontract` · `late-waybill-fulfillment/late-waybill-fulfillment%23signed/link/ev%3Arequest` · `late-waybill-fulfillment/late-waybill-fulfillment%23signed/link/ev%3Asign-freight-settlement` · `late-waybill-fulfillment/late-waybill-fulfillment%23signed/link/self` · `late-waybill-fulfillment/late-waybill-fulfillment%23signed/location` · `late-waybill-fulfillment/late-waybill-fulfillment%23signed/schema` · `late-waybill-fulfillment/late-waybill-fulfillment%23signed/status`
- **客户端验收场景** `["interaction-81c5ebf285bd619d8c9d7b6cf5db5179b4fbfb101eb93f15b4b3f0f304adca4f","late-waybill-fulfillment","late-waybill-fulfillment#signed"]` · `story` `late-waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post` · `acceptance` `["late-waybill-fulfillment","late-waybill-fulfillment#signed"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationCargoSignoff` → 观察 `client-obligation-ece7de67481c61fabce45c4cc19bdf7ef569f724189e2e9525dbde1bdcb94d63`
- **停止条件** `9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **客户端义务** `client-obligation-ece7de67481c61fabce45c4cc19bdf7ef569f724189e2e9525dbde1bdcb94d63` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `confirmConfirmationCargoSignoff` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `late-waybill-fulfillment/late-waybill-fulfillment%23signed/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-81c5ebf285bd619d8c9d7b6cf5db5179b4fbfb101eb93f15b4b3f0f304adca4f--36f356f7ee29b2fd66e4a8974fb9105863e262b28b850058eda7e0d51e80419f"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `late-waybill-fulfillment#signed`

- **故事步骤** `late-waybill-fulfillment` · `signed`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post`
- **入口资格** 从 `late-waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationCargoSignoff` · `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}` · `#/paths/~1cargo-signoff-confirmations~1%7BcargoSignoffConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T12:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-signed"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/identity` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/json-equal/%24%5B%22seal_id%22%5D` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/link/curies` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/link/ev%3Acontract` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/link/ev%3Arequest` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/link/ev%3Asign-freight-settlement` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/link/self` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/location` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/schema` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/status`
- **客户端验收场景** `["interaction-81c5ebf285bd619d8c9d7b6cf5db5179b4fbfb101eb93f15b4b3f0f304adca4f","read.context-freight-matching-e798b29cf8b1","late-waybill-fulfillment#signed"]` · `story` `late-waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post` · `acceptance` `["read.context-freight-matching-e798b29cf8b1","late-waybill-fulfillment#signed"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationCargoSignoff` → 观察 `client-obligation-acf33202d98bdcda3f286568c40a80e9ccaea81900355a55ba4c65f364c0adc0`
- **停止条件** `9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **客户端义务** `client-obligation-acf33202d98bdcda3f286568c40a80e9ccaea81900355a55ba4c65f364c0adc0` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `confirmConfirmationCargoSignoff` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23signed/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-81c5ebf285bd619d8c9d7b6cf5db5179b4fbfb101eb93f15b4b3f0f304adca4f--b1b0dbd1cb83cf4ee7d6f93a8bef83efe7adc4d1f7b74a1ba722efe20d68b28e"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `late-waybill-fulfillment#signed`

- **故事步骤** `late-waybill-fulfillment` · `signed`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post`
- **入口资格** 从 `late-waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationCargoSignoff` · `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}` · `#/paths/~1cargo-signoff-confirmations~1%7BcargoSignoffConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T12:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-signed"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/identity` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/json-equal/%24%5B%22id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/json-equal/%24%5B%22seal_id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/link/curies` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/link/ev%3Acontract` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/link/ev%3Arequest` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/link/ev%3Asign-freight-settlement` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/location` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/status`
- **客户端验收场景** `["interaction-81c5ebf285bd619d8c9d7b6cf5db5179b4fbfb101eb93f15b4b3f0f304adca4f","read.context-waybill-fulfillment-e798b29cf8b1","late-waybill-fulfillment#signed"]` · `story` `late-waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post` · `acceptance` `["read.context-waybill-fulfillment-e798b29cf8b1","late-waybill-fulfillment#signed"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationCargoSignoff` → 观察 `client-obligation-4245bc3e61fe86cfa2e9bb6677a76225b2cc43e56748e9ec0dad0291ee0743c3`
- **停止条件** `9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **客户端义务** `client-obligation-4245bc3e61fe86cfa2e9bb6677a76225b2cc43e56748e9ec0dad0291ee0743c3` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `confirmConfirmationCargoSignoff` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23signed/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-cf2b53b3baf6a7b77b5b71da386df9bac387d248c9a756a9989900f348bd4620"></a>

### confirmConfirmationCargoSignoff

托运方按《货物签收申请》核对封签 seal-381，向承运方签发《货主签收回执》。签收时间为8月4日 12:00（UTC）。

- **交互** `interaction-cf2b53b3baf6a7b77b5b71da386df9bac387d248c9a756a9989900f348bd4620`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **关联任务** [`implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e`](tasks.md#implementation-task-ec4e1ef1728e82aca22f2ef7407654e1752ac1809ebff4baec4d2dc680ed4a3e) · [`implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589`](tasks.md#implementation-task-ae66bfe5936286efd2b731f9636bd123d0a73db67fc41e58ca3ab2bd0323f589) · [`implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e`](tasks.md#implementation-task-b2b6071c0d5d5d89b4165d72945c82ff2bea27618fc676c1a49873a7191be57e)
- **关联操作** `confirmConfirmationCargoSignoff`
- **来源** `story` `late-waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post`
- **输入责任** `seal_id` · `user` · `id` · 可写 · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.id` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.confirmed_at` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **结果** `accepted` · `9e93b844-2d83-5013-92ab-08d5b1963d1b.seal_id` · 来源 `service` · 详情读取 `route.read.9e93b844-2d83-5013-92ab-08d5b1963d1b`

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-cf2b53b3baf6a7b77b5b71da386df9bac387d248c9a756a9989900f348bd4620--728cfe2787606fddd0c61014dbffc4dcaaa9b2de15466edecad9bb8d5b69e6f8"></a>

#### `journey-late-delivery-settlement` / `late-waybill-fulfillment#signed`

- **故事步骤** `late-waybill-fulfillment` · `signed`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post`
- **入口资格** 从 `late-waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationCargoSignoff` · `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}` · `#/paths/~1cargo-signoff-confirmations~1%7BcargoSignoffConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T12:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-signed"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/identity` · `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/json-equal/%24%5B%22confirmed_at%22%5D` · `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/json-equal/%24%5B%22seal_id%22%5D` · `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/link/curies` · `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/link/ev%3Acontract` · `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/link/ev%3Arequest` · `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/link/ev%3Asign-freight-settlement` · `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/link/self` · `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/location` · `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/schema` · `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/status`
- **客户端验收场景** `["interaction-cf2b53b3baf6a7b77b5b71da386df9bac387d248c9a756a9989900f348bd4620","journey-late-delivery-settlement","late-waybill-fulfillment#signed"]` · `story` `late-waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post` · `acceptance` `["journey-late-delivery-settlement","late-waybill-fulfillment#signed"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationCargoSignoff` → 观察 `client-obligation-571087164a1a4973c23089aaa8df7bf8d883fd9262958115fcf8c94c181782b6`
- **停止条件** `9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **客户端义务** `client-obligation-571087164a1a4973c23089aaa8df7bf8d883fd9262958115fcf8c94c181782b6` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `confirmConfirmationCargoSignoff` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/late-waybill-fulfillment%23signed/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-9e93b844-2d83-5013-9-eeb04c4369706aaa95a6086960d791cb314e9d850970add7f938d53f6d22855b--interaction-cf2b53b3baf6a7b77b5b71da386df9bac387d248c9a756a9989900f348bd4620--026d4d9aa60eb3a630ae4ee8f45053535c208a97b82ab64a189668ab43549f93"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-waybill-fulfillment#signed`

- **故事步骤** `late-waybill-fulfillment` · `signed`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `confirmConfirmationCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post`
- **入口资格** 从 `late-waybill-fulfillment#signed#discover` 提供的当前关系 `ev:confirm-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#ask-signoff` · `late-waybill-fulfillment#signed#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **用例请求值** `seal_id` = `"seal-381"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:sign-freight-settlement`
- **详情读取** `readConfirmationCargoSignoff` · `GET /cargo-signoff-confirmations/{cargoSignoffConfirmationId}` · `#/paths/~1cargo-signoff-confirmations~1%7BcargoSignoffConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T12:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-signed"` · `service-id` · `$["seal_id"]` = `"seal-381"` · `caller`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/identity` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/json-equal/%24%5B%22seal_id%22%5D` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/link/curies` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/link/ev%3Acontract` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/link/ev%3Arequest` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/link/ev%3Asign-freight-settlement` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/link/self` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/location` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/schema` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/status`
- **客户端验收场景** `["interaction-cf2b53b3baf6a7b77b5b71da386df9bac387d248c9a756a9989900f348bd4620","read.context-freight-settlement-31cda1d92021","late-waybill-fulfillment#signed"]` · `story` `late-waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.9e93b844-2d83-5013-92ab-08d5b1963d1b` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff~1confirmation/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","late-waybill-fulfillment#signed"]`
- **验收步骤** 提供 `seal_id` → 执行 `confirmConfirmationCargoSignoff` → 观察 `client-obligation-e935b38f1832c89a108b5820e079258cd378aefbed9a360bc44609a03a4092e6`
- **停止条件** `9e93b844-2d83-5013-92ab-08d5b1963d1b`
- **客户端义务** `client-obligation-e935b38f1832c89a108b5820e079258cd378aefbed9a360bc44609a03a4092e6` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `confirmConfirmationCargoSignoff` · `real-client` · 预期 `{"fields":{"seal_id":"seal-381"},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23signed/status`
- **待确认** `confirmed_at`、`id`、`seal_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e"></a>

## 登记运费发票

能力卡 [`cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e`](slices/cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e.json)

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-28be9d8f0a29b6806cca94916586798dc36440ae4d4e61edb141f8b2496d658e"></a>

### confirmConfirmationInvoice

结算开票方按《运费开票申请》向运费支付方开具《运费发票》。发票号码为 INV-882，票面金额为800元。

- **交互** `interaction-28be9d8f0a29b6806cca94916586798dc36440ae4d4e61edb141f8b2496d658e`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#invoice` · `late-settlement#issued#discover`
- **关联任务** [`implementation-task-a2b6a55680b8c90dc7fab819c57cd39eaf27242cf58172f52535ef7f464b5d6d`](tasks.md#implementation-task-a2b6a55680b8c90dc7fab819c57cd39eaf27242cf58172f52535ef7f464b5d6d) · [`implementation-task-c28d909bb55170f658413ce27d75bb732f26eaddc8493c334ce1907b253228ea`](tasks.md#implementation-task-c28d909bb55170f658413ce27d75bb732f26eaddc8493c334ce1907b253228ea) · [`implementation-task-2f91ad518134b1b6594713ee13e3c62c72bca14af5fc8323ea62d3e84da348c5`](tasks.md#implementation-task-2f91ad518134b1b6594713ee13e3c62c72bca14af5fc8323ea62d3e84da348c5)
- **关联操作** `confirmConfirmationInvoice`
- **来源** `story` `late-settlement` `#/steps/4` · `implementation` `route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post`
- **输入责任** `invoice_number` · `user` · `string` · 可写 · 必填
- **输入责任** `invoiced_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-28be9d8f0a29b6806cca94916586798dc36440ae4d4e61edb141f8b2496d658e--58fb6fee7010f4eabb62ec8b1b5c8171af6a1a7b551a04ec5352f4c61c66488f"></a>

#### `journey-late-delivery-settlement` / `late-settlement#issued`

- **故事步骤** `late-settlement` · `issued`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `confirmConfirmationInvoice` · `POST /freight-settlements/{contractId}/invoice/confirmation` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post`
- **入口资格** 从 `late-settlement#issued#discover` 提供的当前关系 `ev:confirm-invoice` 进入
- **场景前置** `late-settlement#invoice` · `late-settlement#issued#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **用例请求值** `invoice_number` = `"INV-882"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationInvoice` · `GET /invoice-confirmations/{invoiceConfirmationId}` · `#/paths/~1invoice-confirmations~1%7BinvoiceConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T16:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-issued"` · `service-id` · `$["invoice_number"]` = `"INV-882"` · `caller` · `$["invoiced_minor"]` = `80000` · `derived`
- **HTTP 义务** `journey-late-delivery-settlement/late-settlement%23issued/identity` · `journey-late-delivery-settlement/late-settlement%23issued/json-equal/%24%5B%22confirmed_at%22%5D` · `journey-late-delivery-settlement/late-settlement%23issued/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/late-settlement%23issued/json-equal/%24%5B%22invoice_number%22%5D` · `journey-late-delivery-settlement/late-settlement%23issued/json-equal/%24%5B%22invoiced_minor%22%5D` · `journey-late-delivery-settlement/late-settlement%23issued/link/curies` · `journey-late-delivery-settlement/late-settlement%23issued/link/ev%3Acontract` · `journey-late-delivery-settlement/late-settlement%23issued/link/ev%3Arequest` · `journey-late-delivery-settlement/late-settlement%23issued/link/self` · `journey-late-delivery-settlement/late-settlement%23issued/location` · `journey-late-delivery-settlement/late-settlement%23issued/schema` · `journey-late-delivery-settlement/late-settlement%23issued/status`
- **客户端验收场景** `["interaction-28be9d8f0a29b6806cca94916586798dc36440ae4d4e61edb141f8b2496d658e","journey-late-delivery-settlement","late-settlement#issued"]` · `story` `late-settlement` `#/steps/4` · `implementation` `route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post` · `acceptance` `["journey-late-delivery-settlement","late-settlement#issued"]`
- **验收步骤** 提供 `invoice_number` → 执行 `confirmConfirmationInvoice` → 观察 `client-obligation-1b0179b9193223a5ed10e12455f05f93ea4a553c077e929ae68e1f261c8cbc8a`
- **停止条件** `a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **客户端义务** `client-obligation-1b0179b9193223a5ed10e12455f05f93ea4a553c077e929ae68e1f261c8cbc8a` · `ef095a9a-2db3-590f-b86d-a379cc9b5b4a` · `after-action` · `request` · `confirmConfirmationInvoice` · `real-client` · 预期 `{"fields":{"invoice_number":"INV-882"},"forbidden":["confirmed_at","id","invoiced_minor"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/late-settlement%23issued/status`
- **待确认** `confirmed_at`、`id`、`invoice_number`、`invoiced_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-28be9d8f0a29b6806cca94916586798dc36440ae4d4e61edb141f8b2496d658e--fc1b86a9a9d8c9364b7c8bf0446edd478b76249227e6706b9718f3c464255958"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-settlement#issued`

- **故事步骤** `late-settlement` · `issued`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `confirmConfirmationInvoice` · `POST /freight-settlements/{contractId}/invoice/confirmation` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post`
- **入口资格** 从 `late-settlement#issued#discover` 提供的当前关系 `ev:confirm-invoice` 进入
- **场景前置** `late-settlement#invoice` · `late-settlement#issued#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **用例请求值** `invoice_number` = `"INV-882"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationInvoice` · `GET /invoice-confirmations/{invoiceConfirmationId}` · `#/paths/~1invoice-confirmations~1%7BinvoiceConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T16:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-issued"` · `service-id` · `$["invoice_number"]` = `"INV-882"` · `caller` · `$["invoiced_minor"]` = `80000` · `derived`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/identity` · `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/json-equal/%24%5B%22invoice_number%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/json-equal/%24%5B%22invoiced_minor%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/link/curies` · `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/link/ev%3Acontract` · `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/link/ev%3Arequest` · `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/link/self` · `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/location` · `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/schema` · `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/status`
- **客户端验收场景** `["interaction-28be9d8f0a29b6806cca94916586798dc36440ae4d4e61edb141f8b2496d658e","read.context-freight-settlement-31cda1d92021","late-settlement#issued"]` · `story` `late-settlement` `#/steps/4` · `implementation` `route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","late-settlement#issued"]`
- **验收步骤** 提供 `invoice_number` → 执行 `confirmConfirmationInvoice` → 观察 `client-obligation-849ae67163d4be1fe8d5c525e49946f89b549268c0690781db5dc189d582a363`
- **停止条件** `a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **客户端义务** `client-obligation-849ae67163d4be1fe8d5c525e49946f89b549268c0690781db5dc189d582a363` · `ef095a9a-2db3-590f-b86d-a379cc9b5b4a` · `after-action` · `request` · `confirmConfirmationInvoice` · `real-client` · 预期 `{"fields":{"invoice_number":"INV-882"},"forbidden":["confirmed_at","id","invoiced_minor"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/late-settlement%23issued/status`
- **待确认** `confirmed_at`、`id`、`invoice_number`、`invoiced_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-2bbae48e0e30541982f2df7de1cb0d079692e5cd84632c92d41367b7b9c2aeb3"></a>

### confirmConfirmationInvoice

结算开票方按《运费开票申请》向运费支付方开具《运费发票》。发票号码为 INV-882，票面金额为800元。

- **交互** `interaction-2bbae48e0e30541982f2df7de1cb0d079692e5cd84632c92d41367b7b9c2aeb3`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#invoice` · `late-settlement#issued#discover`
- **关联任务** [`implementation-task-a2b6a55680b8c90dc7fab819c57cd39eaf27242cf58172f52535ef7f464b5d6d`](tasks.md#implementation-task-a2b6a55680b8c90dc7fab819c57cd39eaf27242cf58172f52535ef7f464b5d6d) · [`implementation-task-c28d909bb55170f658413ce27d75bb732f26eaddc8493c334ce1907b253228ea`](tasks.md#implementation-task-c28d909bb55170f658413ce27d75bb732f26eaddc8493c334ce1907b253228ea) · [`implementation-task-2f91ad518134b1b6594713ee13e3c62c72bca14af5fc8323ea62d3e84da348c5`](tasks.md#implementation-task-2f91ad518134b1b6594713ee13e3c62c72bca14af5fc8323ea62d3e84da348c5)
- **关联操作** `confirmConfirmationInvoice`
- **来源** `story` `late-settlement` `#/steps/4` · `implementation` `route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post`
- **输入责任** `invoice_number` · `user` · `string` · 可写 · 必填
- **输入责任** `invoiced_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-2bbae48e0e30541982f2df7de1cb0d079692e5cd84632c92d41367b7b9c2aeb3--5ed673c51063361774836a727c475dff890a581e7471cc3de7398601b89703af"></a>

#### `late-settlement` / `late-settlement#issued`

- **故事步骤** `late-settlement` · `issued`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `confirmConfirmationInvoice` · `POST /freight-settlements/{contractId}/invoice/confirmation` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post`
- **入口资格** 从 `late-settlement#issued#discover` 提供的当前关系 `ev:confirm-invoice` 进入
- **场景前置** `late-settlement#invoice` · `late-settlement#issued#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **用例请求值** `invoice_number` = `"INV-882"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationInvoice` · `GET /invoice-confirmations/{invoiceConfirmationId}` · `#/paths/~1invoice-confirmations~1%7BinvoiceConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T16:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-issued"` · `service-id` · `$["invoice_number"]` = `"INV-882"` · `caller` · `$["invoiced_minor"]` = `80000` · `derived`
- **HTTP 义务** `late-settlement/late-settlement%23issued/identity` · `late-settlement/late-settlement%23issued/json-equal/%24%5B%22confirmed_at%22%5D` · `late-settlement/late-settlement%23issued/json-equal/%24%5B%22id%22%5D` · `late-settlement/late-settlement%23issued/json-equal/%24%5B%22invoice_number%22%5D` · `late-settlement/late-settlement%23issued/json-equal/%24%5B%22invoiced_minor%22%5D` · `late-settlement/late-settlement%23issued/link/curies` · `late-settlement/late-settlement%23issued/link/ev%3Acontract` · `late-settlement/late-settlement%23issued/link/ev%3Arequest` · `late-settlement/late-settlement%23issued/link/self` · `late-settlement/late-settlement%23issued/location` · `late-settlement/late-settlement%23issued/schema` · `late-settlement/late-settlement%23issued/status`
- **客户端验收场景** `["interaction-2bbae48e0e30541982f2df7de1cb0d079692e5cd84632c92d41367b7b9c2aeb3","late-settlement","late-settlement#issued"]` · `story` `late-settlement` `#/steps/4` · `implementation` `route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post` · `acceptance` `["late-settlement","late-settlement#issued"]`
- **验收步骤** 提供 `invoice_number` → 执行 `confirmConfirmationInvoice` → 观察 `client-obligation-70795de9b2c1f81ec2de785af45451b703cfb33743084ac846ff4ea7b9a58d92`
- **停止条件** `a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **客户端义务** `client-obligation-70795de9b2c1f81ec2de785af45451b703cfb33743084ac846ff4ea7b9a58d92` · `ef095a9a-2db3-590f-b86d-a379cc9b5b4a` · `after-action` · `request` · `confirmConfirmationInvoice` · `real-client` · 预期 `{"fields":{"invoice_number":"INV-882"},"forbidden":["confirmed_at","id","invoiced_minor"]}` · 来源 HTTP 义务 `late-settlement/late-settlement%23issued/status`
- **待确认** `confirmed_at`、`id`、`invoice_number`、`invoiced_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-64a0bf5a2ec40dd37d9bc2e474b7aa2d7a6a03565fc81b080553e09df42f12f0"></a>

### confirmConfirmationInvoice

结算开票方按《运费开票申请》向运费支付方开具《运费发票》。发票号码为 INV-881，票面金额为850元。

- **交互** `interaction-64a0bf5a2ec40dd37d9bc2e474b7aa2d7a6a03565fc81b080553e09df42f12f0`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `on-time-settlement#invoice` · `on-time-settlement#issued#discover`
- **关联任务** [`implementation-task-a2b6a55680b8c90dc7fab819c57cd39eaf27242cf58172f52535ef7f464b5d6d`](tasks.md#implementation-task-a2b6a55680b8c90dc7fab819c57cd39eaf27242cf58172f52535ef7f464b5d6d) · [`implementation-task-c28d909bb55170f658413ce27d75bb732f26eaddc8493c334ce1907b253228ea`](tasks.md#implementation-task-c28d909bb55170f658413ce27d75bb732f26eaddc8493c334ce1907b253228ea) · [`implementation-task-2f91ad518134b1b6594713ee13e3c62c72bca14af5fc8323ea62d3e84da348c5`](tasks.md#implementation-task-2f91ad518134b1b6594713ee13e3c62c72bca14af5fc8323ea62d3e84da348c5)
- **关联操作** `confirmConfirmationInvoice`
- **来源** `story` `on-time-settlement` `#/steps/4` · `implementation` `route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post` · `acceptance` `["on-time-settlement__http__issued__route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858__auth-unauthenticated","on-time-settlement__http__issued__route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858__auth-unauthenticated#check"]` · `acceptance` `["on-time-settlement__neg__issued__input-missing-required-invoice_number","on-time-settlement__neg__issued__input-missing-required-invoice_number#reject"]` · `acceptance` `["on-time-settlement__neg__issued__state-duplicate-singleton","on-time-settlement__neg__issued__state-duplicate-singleton#reject"]`
- **输入责任** `invoice_number` · `user` · `string` · 可写 · 必填
- **输入责任** `invoiced_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.id` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.confirmed_at` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoice_number` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **结果** `accepted` · `a8a02748-5b96-5a8c-a0c5-c486d7d9e858.invoiced_minor` · 来源 `service` · 详情读取 `route.read.a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **失败与恢复** `authorization` · `["on-time-settlement__http__issued__route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858__auth-unauthenticated","on-time-settlement__http__issued__route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["on-time-settlement__neg__issued__input-missing-required-invoice_number","on-time-settlement__neg__issued__input-missing-required-invoice_number#reject"]` · input.missing\_required · 字段 `/invoice_number` · 停止当前操作
- **失败与恢复** `conflict` · `["on-time-settlement__neg__issued__state-duplicate-singleton","on-time-settlement__neg__issued__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-a8a02748-5b96-5a8c-a-293c940468dba17373109406d3890ed34311e5dfef01efa2b5557d8064ccc59e--interaction-64a0bf5a2ec40dd37d9bc2e474b7aa2d7a6a03565fc81b080553e09df42f12f0--67061b3ed882eab404cf3368a8c646c77ead15c91f600d08be36ff88683b32d8"></a>

#### `on-time-settlement` / `on-time-settlement#issued`

- **故事步骤** `on-time-settlement` · `issued`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `confirmConfirmationInvoice` · `POST /freight-settlements/{contractId}/invoice/confirmation` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post`
- **入口资格** 从 `on-time-settlement#issued#discover` 提供的当前关系 `ev:confirm-invoice` 进入
- **场景前置** `on-time-settlement#invoice` · `on-time-settlement#issued#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **用例请求值** `invoice_number` = `"INV-881"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationInvoice` · `GET /invoice-confirmations/{invoiceConfirmationId}` · `#/paths/~1invoice-confirmations~1%7BinvoiceConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-03T06:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-issued"` · `service-id` · `$["invoice_number"]` = `"INV-881"` · `caller` · `$["invoiced_minor"]` = `85000` · `derived`
- **HTTP 义务** `on-time-settlement/on-time-settlement%23issued/identity` · `on-time-settlement/on-time-settlement%23issued/json-equal/%24%5B%22confirmed_at%22%5D` · `on-time-settlement/on-time-settlement%23issued/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/on-time-settlement%23issued/json-equal/%24%5B%22invoice_number%22%5D` · `on-time-settlement/on-time-settlement%23issued/json-equal/%24%5B%22invoiced_minor%22%5D` · `on-time-settlement/on-time-settlement%23issued/link/curies` · `on-time-settlement/on-time-settlement%23issued/link/ev%3Acontract` · `on-time-settlement/on-time-settlement%23issued/link/ev%3Arequest` · `on-time-settlement/on-time-settlement%23issued/link/self` · `on-time-settlement/on-time-settlement%23issued/location` · `on-time-settlement/on-time-settlement%23issued/schema` · `on-time-settlement/on-time-settlement%23issued/status`
- **客户端验收场景** `["interaction-64a0bf5a2ec40dd37d9bc2e474b7aa2d7a6a03565fc81b080553e09df42f12f0","on-time-settlement","on-time-settlement#issued"]` · `story` `on-time-settlement` `#/steps/4` · `implementation` `route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice~1confirmation/post` · `acceptance` `["on-time-settlement__http__issued__route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858__auth-unauthenticated","on-time-settlement__http__issued__route.confirm.a8a02748-5b96-5a8c-a0c5-c486d7d9e858__auth-unauthenticated#check"]` · `acceptance` `["on-time-settlement__neg__issued__input-missing-required-invoice_number","on-time-settlement__neg__issued__input-missing-required-invoice_number#reject"]` · `acceptance` `["on-time-settlement__neg__issued__state-duplicate-singleton","on-time-settlement__neg__issued__state-duplicate-singleton#reject"]` · `acceptance` `["on-time-settlement","on-time-settlement#issued"]`
- **验收步骤** 提供 `invoice_number` → 执行 `confirmConfirmationInvoice` → 观察 `client-obligation-5c373f657580f060ce68d71bff1aa238921d0bc0713cb0bb1c6e48a564404cae`
- **停止条件** `a8a02748-5b96-5a8c-a0c5-c486d7d9e858`
- **客户端义务** `client-obligation-5c373f657580f060ce68d71bff1aa238921d0bc0713cb0bb1c6e48a564404cae` · `ef095a9a-2db3-590f-b86d-a379cc9b5b4a` · `after-action` · `request` · `confirmConfirmationInvoice` · `real-client` · 预期 `{"fields":{"invoice_number":"INV-881"},"forbidden":["confirmed_at","id","invoiced_minor"]}` · 来源 HTTP 义务 `on-time-settlement/on-time-settlement%23issued/status`
- **待确认** `confirmed_at`、`id`、`invoice_number`、`invoiced_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5"></a>

## 登记平台撮合回执

能力卡 [`cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5`](slices/cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5.json)

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-2dc4557bdccff98b977f307848e97388da820840d143308c631ccbc4fcfa42cc"></a>

### confirmConfirmationDispatch

撮合服务商响应《撮合确认申请》，确认司机接单，并将《平台撮合回执》回传给托运方。回执载明本次派车流水号 dispatch-381。

- **交互** `interaction-2dc4557bdccff98b977f307848e97388da820840d143308c631ccbc4fcfa42cc`
- **角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **业务前置** `waybill-fulfillment#dispatch`
- **关联任务** [`implementation-task-f348f78f4c9fbe2967625bf0fb5d47da538a9c5d144259843aa36947be106ca0`](tasks.md#implementation-task-f348f78f4c9fbe2967625bf0fb5d47da538a9c5d144259843aa36947be106ca0) · [`implementation-task-907b61afbb6efedba00785e1142a524a502e31bc6fb3cefd63c3e7db40041735`](tasks.md#implementation-task-907b61afbb6efedba00785e1142a524a502e31bc6fb3cefd63c3e7db40041735) · [`implementation-task-028362d4c093c3887856174ae1894ce8d6bc45df43e031fa27a20d6a19ef0296`](tasks.md#implementation-task-028362d4c093c3887856174ae1894ce8d6bc45df43e031fa27a20d6a19ef0296)
- **关联操作** `confirmConfirmationDispatch`
- **来源** `story` `waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post`
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **输入责任** `dispatch_id` · `service` · `id` · 禁填 · 选填 · service-value
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-2dc4557bdccff98b977f307848e97388da820840d143308c631ccbc4fcfa42cc--84fd759faf1da1a15b6a5065e955047485c854bdcea010e4170939df84f3ef1c"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment#matched`

- **故事步骤** `waybill-fulfillment` · `matched`
- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `readConfirmationDispatch` · `GET /dispatch-confirmations/{dispatchConfirmationId}` · `#/paths/~1dispatch-confirmations~1%7BdispatchConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `service-time` · `$["dispatch_id"]` = `"dispatch-381"` · `service-value` · `$["id"]` = `"on-time-settlement-matched"` · `service-id`
- **HTTP 义务** `journey-late-delivery-settlement/waybill-fulfillment%23matched/identity` · `journey-late-delivery-settlement/waybill-fulfillment%23matched/json-equal/%24%5B%22confirmed_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23matched/json-equal/%24%5B%22dispatch_id%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23matched/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23matched/link/curies` · `journey-late-delivery-settlement/waybill-fulfillment%23matched/link/ev%3Acontract` · `journey-late-delivery-settlement/waybill-fulfillment%23matched/link/ev%3Arequest` · `journey-late-delivery-settlement/waybill-fulfillment%23matched/link/ev%3Arequest-loading` · `journey-late-delivery-settlement/waybill-fulfillment%23matched/link/self` · `journey-late-delivery-settlement/waybill-fulfillment%23matched/location` · `journey-late-delivery-settlement/waybill-fulfillment%23matched/schema` · `journey-late-delivery-settlement/waybill-fulfillment%23matched/status`
- **客户端验收场景** `["interaction-2dc4557bdccff98b977f307848e97388da820840d143308c631ccbc4fcfa42cc","journey-late-delivery-settlement","waybill-fulfillment#matched"]` · `story` `waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post` · `acceptance` `["journey-late-delivery-settlement","waybill-fulfillment#matched"]`
- **验收步骤** 执行 `confirmConfirmationDispatch` → 观察 `client-obligation-47553d979df42f1935a0a3e91b18ac887ed03760f34c5086d7414d929ba2eca4`
- **停止条件** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **客户端义务** `client-obligation-47553d979df42f1935a0a3e91b18ac887ed03760f34c5086d7414d929ba2eca4` · `aef1158a-db1d-5eee-baea-614152695b54` · `after-action` · `request` · `confirmConfirmationDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","dispatch_id","id"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/waybill-fulfillment%23matched/status`
- **待确认** `confirmed_at`、`dispatch_id`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-2dc4557bdccff98b977f307848e97388da820840d143308c631ccbc4fcfa42cc--41438a7dead4a89abc4b102086c88e323e1ebfff419a9897c6b6be63321ef2d0"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment#matched`

- **故事步骤** `waybill-fulfillment` · `matched`
- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `readConfirmationDispatch` · `GET /dispatch-confirmations/{dispatchConfirmationId}` · `#/paths/~1dispatch-confirmations~1%7BdispatchConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `service-time` · `$["dispatch_id"]` = `"dispatch-381"` · `service-value` · `$["id"]` = `"on-time-settlement-matched"` · `service-id`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/identity` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/json-equal/%24%5B%22dispatch_id%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/link/curies` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/link/ev%3Acontract` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/link/ev%3Arequest` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/link/ev%3Arequest-loading` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/link/self` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/location` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/schema` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/status`
- **客户端验收场景** `["interaction-2dc4557bdccff98b977f307848e97388da820840d143308c631ccbc4fcfa42cc","read.context-freight-settlement-31cda1d92021","waybill-fulfillment#matched"]` · `story` `waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","waybill-fulfillment#matched"]`
- **验收步骤** 执行 `confirmConfirmationDispatch` → 观察 `client-obligation-59183988d785af76ec132f913d20ec66668aa2c68cd30c915c24a96ebdfcac3d`
- **停止条件** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **客户端义务** `client-obligation-59183988d785af76ec132f913d20ec66668aa2c68cd30c915c24a96ebdfcac3d` · `aef1158a-db1d-5eee-baea-614152695b54` · `after-action` · `request` · `confirmConfirmationDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","dispatch_id","id"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23matched/status`
- **待确认** `confirmed_at`、`dispatch_id`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-5b3cb36a5773f1cdb72cce073b0add2024212c90f062dfae38a2928b5ddadbaa"></a>

### confirmConfirmationDispatch

撮合服务商响应《撮合确认申请》，确认司机接单，并将《平台撮合回执》回传给托运方。回执载明本次派车流水号 dispatch-381。

- **交互** `interaction-5b3cb36a5773f1cdb72cce073b0add2024212c90f062dfae38a2928b5ddadbaa`
- **角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **业务前置** `waybill-fulfillment#dispatch`
- **关联任务** [`implementation-task-f348f78f4c9fbe2967625bf0fb5d47da538a9c5d144259843aa36947be106ca0`](tasks.md#implementation-task-f348f78f4c9fbe2967625bf0fb5d47da538a9c5d144259843aa36947be106ca0) · [`implementation-task-907b61afbb6efedba00785e1142a524a502e31bc6fb3cefd63c3e7db40041735`](tasks.md#implementation-task-907b61afbb6efedba00785e1142a524a502e31bc6fb3cefd63c3e7db40041735) · [`implementation-task-028362d4c093c3887856174ae1894ce8d6bc45df43e031fa27a20d6a19ef0296`](tasks.md#implementation-task-028362d4c093c3887856174ae1894ce8d6bc45df43e031fa27a20d6a19ef0296)
- **关联操作** `confirmConfirmationDispatch`
- **来源** `story` `waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post`
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **输入责任** `dispatch_id` · `service` · `id` · 禁填 · 选填 · service-value
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-5b3cb36a5773f1cdb72cce073b0add2024212c90f062dfae38a2928b5ddadbaa--3f5ee6721a4465a6a9ac2883fe733be87f93e4f4128239154d2dd97a443716ac"></a>

#### `late-settlement` / `waybill-fulfillment#matched`

- **故事步骤** `waybill-fulfillment` · `matched`
- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `readConfirmationDispatch` · `GET /dispatch-confirmations/{dispatchConfirmationId}` · `#/paths/~1dispatch-confirmations~1%7BdispatchConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `service-time` · `$["dispatch_id"]` = `"dispatch-381"` · `service-value` · `$["id"]` = `"on-time-settlement-matched"` · `service-id`
- **HTTP 义务** `late-settlement/waybill-fulfillment%23matched/identity` · `late-settlement/waybill-fulfillment%23matched/json-equal/%24%5B%22confirmed_at%22%5D` · `late-settlement/waybill-fulfillment%23matched/json-equal/%24%5B%22dispatch_id%22%5D` · `late-settlement/waybill-fulfillment%23matched/json-equal/%24%5B%22id%22%5D` · `late-settlement/waybill-fulfillment%23matched/link/curies` · `late-settlement/waybill-fulfillment%23matched/link/ev%3Acontract` · `late-settlement/waybill-fulfillment%23matched/link/ev%3Arequest` · `late-settlement/waybill-fulfillment%23matched/link/ev%3Arequest-loading` · `late-settlement/waybill-fulfillment%23matched/link/self` · `late-settlement/waybill-fulfillment%23matched/location` · `late-settlement/waybill-fulfillment%23matched/schema` · `late-settlement/waybill-fulfillment%23matched/status`
- **客户端验收场景** `["interaction-5b3cb36a5773f1cdb72cce073b0add2024212c90f062dfae38a2928b5ddadbaa","late-settlement","waybill-fulfillment#matched"]` · `story` `waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post` · `acceptance` `["late-settlement","waybill-fulfillment#matched"]`
- **验收步骤** 执行 `confirmConfirmationDispatch` → 观察 `client-obligation-4a89fe8f9dabb6b9f34182a74cb510ba302743e64a9289d2e993c7d959cf8ca5`
- **停止条件** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **客户端义务** `client-obligation-4a89fe8f9dabb6b9f34182a74cb510ba302743e64a9289d2e993c7d959cf8ca5` · `aef1158a-db1d-5eee-baea-614152695b54` · `after-action` · `request` · `confirmConfirmationDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","dispatch_id","id"]}` · 来源 HTTP 义务 `late-settlement/waybill-fulfillment%23matched/status`
- **待确认** `confirmed_at`、`dispatch_id`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-5b3cb36a5773f1cdb72cce073b0add2024212c90f062dfae38a2928b5ddadbaa--35ad5ecc295695524a06af5280e521cfabd27aa7aed3efaa51c374c50f8457d2"></a>

#### `on-time-settlement` / `waybill-fulfillment#matched`

- **故事步骤** `waybill-fulfillment` · `matched`
- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `readConfirmationDispatch` · `GET /dispatch-confirmations/{dispatchConfirmationId}` · `#/paths/~1dispatch-confirmations~1%7BdispatchConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `service-time` · `$["dispatch_id"]` = `"dispatch-381"` · `service-value` · `$["id"]` = `"on-time-settlement-matched"` · `service-id`
- **HTTP 义务** `on-time-settlement/waybill-fulfillment%23matched/identity` · `on-time-settlement/waybill-fulfillment%23matched/json-equal/%24%5B%22confirmed_at%22%5D` · `on-time-settlement/waybill-fulfillment%23matched/json-equal/%24%5B%22dispatch_id%22%5D` · `on-time-settlement/waybill-fulfillment%23matched/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/waybill-fulfillment%23matched/link/curies` · `on-time-settlement/waybill-fulfillment%23matched/link/ev%3Acontract` · `on-time-settlement/waybill-fulfillment%23matched/link/ev%3Arequest` · `on-time-settlement/waybill-fulfillment%23matched/link/ev%3Arequest-loading` · `on-time-settlement/waybill-fulfillment%23matched/link/self` · `on-time-settlement/waybill-fulfillment%23matched/location` · `on-time-settlement/waybill-fulfillment%23matched/schema` · `on-time-settlement/waybill-fulfillment%23matched/status`
- **客户端验收场景** `["interaction-5b3cb36a5773f1cdb72cce073b0add2024212c90f062dfae38a2928b5ddadbaa","on-time-settlement","waybill-fulfillment#matched"]` · `story` `waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post` · `acceptance` `["on-time-settlement","waybill-fulfillment#matched"]`
- **验收步骤** 执行 `confirmConfirmationDispatch` → 观察 `client-obligation-7fa25f3f6a1be9218c833de07ec3db09883de81db1800d696605d091ccd4cf71`
- **停止条件** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **客户端义务** `client-obligation-7fa25f3f6a1be9218c833de07ec3db09883de81db1800d696605d091ccd4cf71` · `aef1158a-db1d-5eee-baea-614152695b54` · `after-action` · `request` · `confirmConfirmationDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","dispatch_id","id"]}` · 来源 HTTP 义务 `on-time-settlement/waybill-fulfillment%23matched/status`
- **待确认** `confirmed_at`、`dispatch_id`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-8a7c2e4c5bc82790b64bc5606a6daf5c60fbdb0e57fd9ab5846513a0b432540c"></a>

### confirmConfirmationDispatch

撮合服务商响应《撮合确认申请》，确认司机接单，并将《平台撮合回执》回传给托运方。回执载明本次派车流水号 dispatch-381。

- **交互** `interaction-8a7c2e4c5bc82790b64bc5606a6daf5c60fbdb0e57fd9ab5846513a0b432540c`
- **角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **业务前置** `waybill-fulfillment#dispatch`
- **关联任务** [`implementation-task-f348f78f4c9fbe2967625bf0fb5d47da538a9c5d144259843aa36947be106ca0`](tasks.md#implementation-task-f348f78f4c9fbe2967625bf0fb5d47da538a9c5d144259843aa36947be106ca0) · [`implementation-task-907b61afbb6efedba00785e1142a524a502e31bc6fb3cefd63c3e7db40041735`](tasks.md#implementation-task-907b61afbb6efedba00785e1142a524a502e31bc6fb3cefd63c3e7db40041735) · [`implementation-task-028362d4c093c3887856174ae1894ce8d6bc45df43e031fa27a20d6a19ef0296`](tasks.md#implementation-task-028362d4c093c3887856174ae1894ce8d6bc45df43e031fa27a20d6a19ef0296)
- **关联操作** `confirmConfirmationDispatch`
- **来源** `story` `waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post` · `acceptance` `["waybill-fulfillment__http__matched__route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792__auth-unauthenticated","waybill-fulfillment__http__matched__route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.NO_CAPACITY","waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.NO_CAPACITY#reject"]` · `acceptance` `["waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.UPSTREAM_BAD_GATEWAY","waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.UPSTREAM_BAD_GATEWAY#reject"]` · `acceptance` `["waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.UPSTREAM_UNAVAILABLE","waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.UPSTREAM_UNAVAILABLE#reject"]` · `acceptance` `["waybill-fulfillment__neg__matched__state-duplicate-singleton","waybill-fulfillment__neg__matched__state-duplicate-singleton#reject"]`
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **输入责任** `dispatch_id` · `service` · `id` · 禁填 · 选填 · service-value
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **失败与恢复** `authorization` · `["waybill-fulfillment__http__matched__route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792__auth-unauthenticated","waybill-fulfillment__http__matched__route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.NO_CAPACITY","waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.NO_CAPACITY#reject"]` · capability.error · 停止当前操作
- **失败与恢复** `operation` · `["waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.UPSTREAM_BAD_GATEWAY","waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.UPSTREAM_BAD_GATEWAY#reject"]` · capability.error · 停止当前操作
- **失败与恢复** `operation` · `["waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.UPSTREAM_UNAVAILABLE","waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.UPSTREAM_UNAVAILABLE#reject"]` · capability.error · 停止当前操作
- **失败与恢复** `conflict` · `["waybill-fulfillment__neg__matched__state-duplicate-singleton","waybill-fulfillment__neg__matched__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-8a7c2e4c5bc82790b64bc5606a6daf5c60fbdb0e57fd9ab5846513a0b432540c--a92b64157af53b85934d22a9aafaeb66832834751e5986041ddd71956940c09f"></a>

#### `waybill-fulfillment` / `waybill-fulfillment#matched`

- **故事步骤** `waybill-fulfillment` · `matched`
- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `readConfirmationDispatch` · `GET /dispatch-confirmations/{dispatchConfirmationId}` · `#/paths/~1dispatch-confirmations~1%7BdispatchConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `service-time` · `$["dispatch_id"]` = `"dispatch-381"` · `service-value` · `$["id"]` = `"on-time-settlement-matched"` · `service-id`
- **HTTP 义务** `waybill-fulfillment/waybill-fulfillment%23matched/identity` · `waybill-fulfillment/waybill-fulfillment%23matched/json-equal/%24%5B%22confirmed_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23matched/json-equal/%24%5B%22dispatch_id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23matched/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23matched/link/curies` · `waybill-fulfillment/waybill-fulfillment%23matched/link/ev%3Acontract` · `waybill-fulfillment/waybill-fulfillment%23matched/link/ev%3Arequest` · `waybill-fulfillment/waybill-fulfillment%23matched/link/ev%3Arequest-loading` · `waybill-fulfillment/waybill-fulfillment%23matched/link/self` · `waybill-fulfillment/waybill-fulfillment%23matched/location` · `waybill-fulfillment/waybill-fulfillment%23matched/schema` · `waybill-fulfillment/waybill-fulfillment%23matched/status`
- **客户端验收场景** `["interaction-8a7c2e4c5bc82790b64bc5606a6daf5c60fbdb0e57fd9ab5846513a0b432540c","waybill-fulfillment","waybill-fulfillment#matched"]` · `story` `waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post` · `acceptance` `["waybill-fulfillment__http__matched__route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792__auth-unauthenticated","waybill-fulfillment__http__matched__route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.NO_CAPACITY","waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.NO_CAPACITY#reject"]` · `acceptance` `["waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.UPSTREAM_BAD_GATEWAY","waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.UPSTREAM_BAD_GATEWAY#reject"]` · `acceptance` `["waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.UPSTREAM_UNAVAILABLE","waybill-fulfillment__neg__matched__capability-error-role.matching-service.match_capacity.UPSTREAM_UNAVAILABLE#reject"]` · `acceptance` `["waybill-fulfillment__neg__matched__state-duplicate-singleton","waybill-fulfillment__neg__matched__state-duplicate-singleton#reject"]` · `acceptance` `["waybill-fulfillment","waybill-fulfillment#matched"]`
- **验收步骤** 执行 `confirmConfirmationDispatch` → 观察 `client-obligation-d7b980a25174c08b9b517bb1c39f977aba7e68e049bb9444e781441bf5bed86b`
- **停止条件** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **客户端义务** `client-obligation-d7b980a25174c08b9b517bb1c39f977aba7e68e049bb9444e781441bf5bed86b` · `aef1158a-db1d-5eee-baea-614152695b54` · `after-action` · `request` · `confirmConfirmationDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","dispatch_id","id"]}` · 来源 HTTP 义务 `waybill-fulfillment/waybill-fulfillment%23matched/status`
- **待确认** `confirmed_at`、`dispatch_id`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-a5f2d68eea989f70fc964bb0b4113cf343444e780a50cf895e602b718f0b436f"></a>

### confirmConfirmationDispatch

撮合服务商响应《撮合确认申请》，确认司机接单，并将《平台撮合回执》回传给托运方。回执载明本次派车流水号 dispatch-381。

- **交互** `interaction-a5f2d68eea989f70fc964bb0b4113cf343444e780a50cf895e602b718f0b436f`
- **角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **业务前置** `waybill-fulfillment#dispatch`
- **关联任务** [`implementation-task-f348f78f4c9fbe2967625bf0fb5d47da538a9c5d144259843aa36947be106ca0`](tasks.md#implementation-task-f348f78f4c9fbe2967625bf0fb5d47da538a9c5d144259843aa36947be106ca0) · [`implementation-task-907b61afbb6efedba00785e1142a524a502e31bc6fb3cefd63c3e7db40041735`](tasks.md#implementation-task-907b61afbb6efedba00785e1142a524a502e31bc6fb3cefd63c3e7db40041735) · [`implementation-task-028362d4c093c3887856174ae1894ce8d6bc45df43e031fa27a20d6a19ef0296`](tasks.md#implementation-task-028362d4c093c3887856174ae1894ce8d6bc45df43e031fa27a20d6a19ef0296)
- **关联操作** `confirmConfirmationDispatch`
- **来源** `story` `waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post`
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **输入责任** `dispatch_id` · `service` · `id` · 禁填 · 选填 · service-value
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.id` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.confirmed_at` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **结果** `accepted` · `ad64a27d-3b6a-5a6a-97a3-d6b63a273792.dispatch_id` · 来源 `service` · 详情读取 `route.read.ad64a27d-3b6a-5a6a-97a3-d6b63a273792`

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-a5f2d68eea989f70fc964bb0b4113cf343444e780a50cf895e602b718f0b436f--dd062477ff1f2e25e67d1bc93e788de90620d8aa0a84bb0ad3b8f82fccd08982"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment#matched`

- **故事步骤** `waybill-fulfillment` · `matched`
- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `readConfirmationDispatch` · `GET /dispatch-confirmations/{dispatchConfirmationId}` · `#/paths/~1dispatch-confirmations~1%7BdispatchConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `service-time` · `$["dispatch_id"]` = `"dispatch-381"` · `service-value` · `$["id"]` = `"on-time-settlement-matched"` · `service-id`
- **HTTP 义务** `late-waybill-fulfillment/waybill-fulfillment%23matched/identity` · `late-waybill-fulfillment/waybill-fulfillment%23matched/json-equal/%24%5B%22confirmed_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23matched/json-equal/%24%5B%22dispatch_id%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23matched/json-equal/%24%5B%22id%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23matched/link/curies` · `late-waybill-fulfillment/waybill-fulfillment%23matched/link/ev%3Acontract` · `late-waybill-fulfillment/waybill-fulfillment%23matched/link/ev%3Arequest` · `late-waybill-fulfillment/waybill-fulfillment%23matched/link/ev%3Arequest-loading` · `late-waybill-fulfillment/waybill-fulfillment%23matched/link/self` · `late-waybill-fulfillment/waybill-fulfillment%23matched/location` · `late-waybill-fulfillment/waybill-fulfillment%23matched/schema` · `late-waybill-fulfillment/waybill-fulfillment%23matched/status`
- **客户端验收场景** `["interaction-a5f2d68eea989f70fc964bb0b4113cf343444e780a50cf895e602b718f0b436f","late-waybill-fulfillment","waybill-fulfillment#matched"]` · `story` `waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post` · `acceptance` `["late-waybill-fulfillment","waybill-fulfillment#matched"]`
- **验收步骤** 执行 `confirmConfirmationDispatch` → 观察 `client-obligation-eae7f117c1ebb1ee38da61694f23f6ddcef3b09dfd3f47e5133823a6dd3cc72c`
- **停止条件** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **客户端义务** `client-obligation-eae7f117c1ebb1ee38da61694f23f6ddcef3b09dfd3f47e5133823a6dd3cc72c` · `aef1158a-db1d-5eee-baea-614152695b54` · `after-action` · `request` · `confirmConfirmationDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","dispatch_id","id"]}` · 来源 HTTP 义务 `late-waybill-fulfillment/waybill-fulfillment%23matched/status`
- **待确认** `confirmed_at`、`dispatch_id`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-a5f2d68eea989f70fc964bb0b4113cf343444e780a50cf895e602b718f0b436f--97e216bbb09a8e5016c2021d29fcc88d6cac935ddde952220747c4561fe9f83f"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment#matched`

- **故事步骤** `waybill-fulfillment` · `matched`
- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `readConfirmationDispatch` · `GET /dispatch-confirmations/{dispatchConfirmationId}` · `#/paths/~1dispatch-confirmations~1%7BdispatchConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `service-time` · `$["dispatch_id"]` = `"dispatch-381"` · `service-value` · `$["id"]` = `"on-time-settlement-matched"` · `service-id`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/identity` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/json-equal/%24%5B%22dispatch_id%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/link/curies` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/link/ev%3Acontract` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/link/ev%3Arequest` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/link/ev%3Arequest-loading` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/link/self` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/location` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/schema` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/status`
- **客户端验收场景** `["interaction-a5f2d68eea989f70fc964bb0b4113cf343444e780a50cf895e602b718f0b436f","read.context-freight-matching-e798b29cf8b1","waybill-fulfillment#matched"]` · `story` `waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post` · `acceptance` `["read.context-freight-matching-e798b29cf8b1","waybill-fulfillment#matched"]`
- **验收步骤** 执行 `confirmConfirmationDispatch` → 观察 `client-obligation-519668cb57a194925a5353f535f1c3b938c04eb278936eb320ae31d5147d6628`
- **停止条件** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **客户端义务** `client-obligation-519668cb57a194925a5353f535f1c3b938c04eb278936eb320ae31d5147d6628` · `aef1158a-db1d-5eee-baea-614152695b54` · `after-action` · `request` · `confirmConfirmationDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","dispatch_id","id"]}` · 来源 HTTP 义务 `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23matched/status`
- **待确认** `confirmed_at`、`dispatch_id`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-ad64a27d-3b6a-5a6a-9-e8241f7585dd074b0b65cd4afc7956620bf98fd6f0f7ec0b8f346486ece6f2a5--interaction-a5f2d68eea989f70fc964bb0b4113cf343444e780a50cf895e602b718f0b436f--f5e0927cf5973579894ae3259f521558163644d60058da4d7f7d72a8f126fab7"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment#matched`

- **故事步骤** `waybill-fulfillment` · `matched`
- **执行角色** `aef1158a-db1d-5eee-baea-614152695b54`
- **入口操作** `confirmConfirmationDispatch` · `POST /waybills/{contractId}/dispatch/confirmation` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post`
- **场景前置** `waybill-fulfillment#dispatch`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **响应中不可用的关系** `ev:request-loading`
- **详情读取** `readConfirmationDispatch` · `GET /dispatch-confirmations/{dispatchConfirmationId}` · `#/paths/~1dispatch-confirmations~1%7BdispatchConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-01T12:00:00Z"` · `service-time` · `$["dispatch_id"]` = `"dispatch-381"` · `service-value` · `$["id"]` = `"on-time-settlement-matched"` · `service-id`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/identity` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/json-equal/%24%5B%22dispatch_id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/json-equal/%24%5B%22id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/link/curies` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/link/ev%3Acontract` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/link/ev%3Arequest` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/link/ev%3Arequest-loading` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/location` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/status`
- **客户端验收场景** `["interaction-a5f2d68eea989f70fc964bb0b4113cf343444e780a50cf895e602b718f0b436f","read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment#matched"]` · `story` `waybill-fulfillment` `#/steps/2` · `implementation` `route.confirm.ad64a27d-3b6a-5a6a-97a3-d6b63a273792` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch~1confirmation/post` · `acceptance` `["read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment#matched"]`
- **验收步骤** 执行 `confirmConfirmationDispatch` → 观察 `client-obligation-0a2fd7136bcf20fb57551dfe0a21c4bd57d996e3e7edc3d8f55b6bac421bc70b`
- **停止条件** `ad64a27d-3b6a-5a6a-97a3-d6b63a273792`
- **客户端义务** `client-obligation-0a2fd7136bcf20fb57551dfe0a21c4bd57d996e3e7edc3d8f55b6bac421bc70b` · `aef1158a-db1d-5eee-baea-614152695b54` · `after-action` · `request` · `confirmConfirmationDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","dispatch_id","id"]}` · 来源 HTTP 义务 `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23matched/status`
- **待确认** `confirmed_at`、`dispatch_id`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c"></a>

## 登记运费支付回执

能力卡 [`cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c`](slices/cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c.json)

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-30e782fab878101837ee942a0c714f41e0ce5b28ac8ec8e0a7bfb0f83050ca9d"></a>

### confirmConfirmationFreightPayment

运费支付方按《运费支付申请》向结算开票方付款，并出具《运费支付回执》。回执确认本次实付800元。

- **交互** `interaction-30e782fab878101837ee942a0c714f41e0ce5b28ac8ec8e0a7bfb0f83050ca9d`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#bill` · `late-settlement#paid#discover`
- **关联任务** [`implementation-task-72e4bce0eef4f2fcb4c3b1a0f54c3a37c8701351bc860cd6bdc2a32a5835f9df`](tasks.md#implementation-task-72e4bce0eef4f2fcb4c3b1a0f54c3a37c8701351bc860cd6bdc2a32a5835f9df) · [`implementation-task-155538531a467f112f2c85f4051bf52cb6497abce83c7218953e6c372a765d3e`](tasks.md#implementation-task-155538531a467f112f2c85f4051bf52cb6497abce83c7218953e6c372a765d3e) · [`implementation-task-6685cda9acc3e5ae9ef13bf997bb5df805551a74ee7ae929b34c00cd48adf32c`](tasks.md#implementation-task-6685cda9acc3e5ae9ef13bf997bb5df805551a74ee7ae929b34c00cd48adf32c)
- **关联操作** `confirmConfirmationFreightPayment`
- **来源** `story` `late-settlement` `#/steps/2` · `implementation` `route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post`
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · 来源 `service` · 详情读取 `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · 来源 `service` · 详情读取 `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · 来源 `service` · 详情读取 `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor` · 来源 `service` · 详情读取 `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1`

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-30e782fab878101837ee942a0c714f41e0ce5b28ac8ec8e0a7bfb0f83050ca9d--362ff5d7ac067c66342047a65eada431ab02ae80b4060a6b855deb83310d12a5"></a>

#### `late-settlement` / `late-settlement#paid`

- **故事步骤** `late-settlement` · `paid`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `confirmConfirmationFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment/confirmation` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post`
- **入口资格** 从 `late-settlement#paid#discover` 提供的当前关系 `ev:confirm-freight-payment` 进入
- **场景前置** `late-settlement#bill` · `late-settlement#paid#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-invoice`
- **详情读取** `readConfirmationFreightPayment` · `GET /freight-payment-confirmations/{freightPaymentConfirmationId}` · `#/paths/~1freight-payment-confirmations~1%7BfreightPaymentConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T14:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `late-settlement/late-settlement%23paid/identity` · `late-settlement/late-settlement%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `late-settlement/late-settlement%23paid/json-equal/%24%5B%22id%22%5D` · `late-settlement/late-settlement%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `late-settlement/late-settlement%23paid/link/curies` · `late-settlement/late-settlement%23paid/link/ev%3Acontract` · `late-settlement/late-settlement%23paid/link/ev%3Arequest` · `late-settlement/late-settlement%23paid/link/ev%3Arequest-invoice` · `late-settlement/late-settlement%23paid/link/self` · `late-settlement/late-settlement%23paid/location` · `late-settlement/late-settlement%23paid/schema` · `late-settlement/late-settlement%23paid/status`
- **客户端验收场景** `["interaction-30e782fab878101837ee942a0c714f41e0ce5b28ac8ec8e0a7bfb0f83050ca9d","late-settlement","late-settlement#paid"]` · `story` `late-settlement` `#/steps/2` · `implementation` `route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post` · `acceptance` `["late-settlement","late-settlement#paid"]`
- **验收步骤** 执行 `confirmConfirmationFreightPayment` → 观察 `client-obligation-18d487da843b02e8c9e6dfcf0bfbb6053a477e278106194cfeaec4b1133c12bd`
- **停止条件** `e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **客户端义务** `client-obligation-18d487da843b02e8c9e6dfcf0bfbb6053a477e278106194cfeaec4b1133c12bd` · `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8` · `after-action` · `request` · `confirmConfirmationFreightPayment` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `late-settlement/late-settlement%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-552092de5ed7c08b5ee3c085da4fbdde409fba4badb658e13b68ef8b32e614b3"></a>

### confirmConfirmationFreightPayment

运费支付方按《运费支付申请》向结算开票方付款，并出具《运费支付回执》。回执确认本次实付850元。

- **交互** `interaction-552092de5ed7c08b5ee3c085da4fbdde409fba4badb658e13b68ef8b32e614b3`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `on-time-settlement#bill` · `on-time-settlement#paid#discover`
- **关联任务** [`implementation-task-72e4bce0eef4f2fcb4c3b1a0f54c3a37c8701351bc860cd6bdc2a32a5835f9df`](tasks.md#implementation-task-72e4bce0eef4f2fcb4c3b1a0f54c3a37c8701351bc860cd6bdc2a32a5835f9df) · [`implementation-task-155538531a467f112f2c85f4051bf52cb6497abce83c7218953e6c372a765d3e`](tasks.md#implementation-task-155538531a467f112f2c85f4051bf52cb6497abce83c7218953e6c372a765d3e) · [`implementation-task-6685cda9acc3e5ae9ef13bf997bb5df805551a74ee7ae929b34c00cd48adf32c`](tasks.md#implementation-task-6685cda9acc3e5ae9ef13bf997bb5df805551a74ee7ae929b34c00cd48adf32c)
- **关联操作** `confirmConfirmationFreightPayment`
- **来源** `story` `on-time-settlement` `#/steps/2` · `implementation` `route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post` · `acceptance` `["on-time-settlement__http__paid__route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1__auth-unauthenticated","on-time-settlement__http__paid__route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1__auth-unauthenticated#check"]` · `acceptance` `["on-time-settlement__neg__paid__state-duplicate-singleton","on-time-settlement__neg__paid__state-duplicate-singleton#reject"]`
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · 来源 `service` · 详情读取 `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · 来源 `service` · 详情读取 `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · 来源 `service` · 详情读取 `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor` · 来源 `service` · 详情读取 `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **失败与恢复** `authorization` · `["on-time-settlement__http__paid__route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1__auth-unauthenticated","on-time-settlement__http__paid__route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["on-time-settlement__neg__paid__state-duplicate-singleton","on-time-settlement__neg__paid__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-552092de5ed7c08b5ee3c085da4fbdde409fba4badb658e13b68ef8b32e614b3--916f9c534202af3b14240a06ee3fa4c267de6892fa01fb6db3d6f6e4d69cd8cb"></a>

#### `on-time-settlement` / `on-time-settlement#paid`

- **故事步骤** `on-time-settlement` · `paid`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `confirmConfirmationFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment/confirmation` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post`
- **入口资格** 从 `on-time-settlement#paid#discover` 提供的当前关系 `ev:confirm-freight-payment` 进入
- **场景前置** `on-time-settlement#bill` · `on-time-settlement#paid#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-invoice`
- **详情读取** `readConfirmationFreightPayment` · `GET /freight-payment-confirmations/{freightPaymentConfirmationId}` · `#/paths/~1freight-payment-confirmations~1%7BfreightPaymentConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-03T04:00:00Z"` · `service-time` · `$["id"]` = `"on-time-settlement-paid"` · `service-id` · `$["paid_minor"]` = `85000` · `derived`
- **HTTP 义务** `on-time-settlement/on-time-settlement%23paid/identity` · `on-time-settlement/on-time-settlement%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `on-time-settlement/on-time-settlement%23paid/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/on-time-settlement%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `on-time-settlement/on-time-settlement%23paid/link/curies` · `on-time-settlement/on-time-settlement%23paid/link/ev%3Acontract` · `on-time-settlement/on-time-settlement%23paid/link/ev%3Arequest` · `on-time-settlement/on-time-settlement%23paid/link/ev%3Arequest-invoice` · `on-time-settlement/on-time-settlement%23paid/link/self` · `on-time-settlement/on-time-settlement%23paid/location` · `on-time-settlement/on-time-settlement%23paid/schema` · `on-time-settlement/on-time-settlement%23paid/status`
- **客户端验收场景** `["interaction-552092de5ed7c08b5ee3c085da4fbdde409fba4badb658e13b68ef8b32e614b3","on-time-settlement","on-time-settlement#paid"]` · `story` `on-time-settlement` `#/steps/2` · `implementation` `route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post` · `acceptance` `["on-time-settlement__http__paid__route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1__auth-unauthenticated","on-time-settlement__http__paid__route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1__auth-unauthenticated#check"]` · `acceptance` `["on-time-settlement__neg__paid__state-duplicate-singleton","on-time-settlement__neg__paid__state-duplicate-singleton#reject"]` · `acceptance` `["on-time-settlement","on-time-settlement#paid"]`
- **验收步骤** 执行 `confirmConfirmationFreightPayment` → 观察 `client-obligation-b12ca84c80943b81ffef89361d11931d9edc7d46db0f93e1c3b83e051ae067ad`
- **停止条件** `e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **客户端义务** `client-obligation-b12ca84c80943b81ffef89361d11931d9edc7d46db0f93e1c3b83e051ae067ad` · `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8` · `after-action` · `request` · `confirmConfirmationFreightPayment` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `on-time-settlement/on-time-settlement%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-d6427f3a4138ecfa699dc2aeacdd5386fdbe45919ed740a31af12e3b603dc893"></a>

### confirmConfirmationFreightPayment

运费支付方按《运费支付申请》向结算开票方付款，并出具《运费支付回执》。回执确认本次实付800元。

- **交互** `interaction-d6427f3a4138ecfa699dc2aeacdd5386fdbe45919ed740a31af12e3b603dc893`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#bill` · `late-settlement#paid#discover`
- **关联任务** [`implementation-task-72e4bce0eef4f2fcb4c3b1a0f54c3a37c8701351bc860cd6bdc2a32a5835f9df`](tasks.md#implementation-task-72e4bce0eef4f2fcb4c3b1a0f54c3a37c8701351bc860cd6bdc2a32a5835f9df) · [`implementation-task-155538531a467f112f2c85f4051bf52cb6497abce83c7218953e6c372a765d3e`](tasks.md#implementation-task-155538531a467f112f2c85f4051bf52cb6497abce83c7218953e6c372a765d3e) · [`implementation-task-6685cda9acc3e5ae9ef13bf997bb5df805551a74ee7ae929b34c00cd48adf32c`](tasks.md#implementation-task-6685cda9acc3e5ae9ef13bf997bb5df805551a74ee7ae929b34c00cd48adf32c)
- **关联操作** `confirmConfirmationFreightPayment`
- **来源** `story` `late-settlement` `#/steps/2` · `implementation` `route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post`
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1` · 来源 `service` · 详情读取 `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.id` · 来源 `service` · 详情读取 `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.confirmed_at` · 来源 `service` · 详情读取 `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **结果** `accepted` · `e3b3cdc3-ec40-5c50-83d4-d102866addd1.paid_minor` · 来源 `service` · 详情读取 `route.read.e3b3cdc3-ec40-5c50-83d4-d102866addd1`

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-d6427f3a4138ecfa699dc2aeacdd5386fdbe45919ed740a31af12e3b603dc893--855b5491066c87445c52e80f53a7cb87de4b2c9ff177a860adf642d3bb3822dd"></a>

#### `journey-late-delivery-settlement` / `late-settlement#paid`

- **故事步骤** `late-settlement` · `paid`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `confirmConfirmationFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment/confirmation` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post`
- **入口资格** 从 `late-settlement#paid#discover` 提供的当前关系 `ev:confirm-freight-payment` 进入
- **场景前置** `late-settlement#bill` · `late-settlement#paid#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-invoice`
- **详情读取** `readConfirmationFreightPayment` · `GET /freight-payment-confirmations/{freightPaymentConfirmationId}` · `#/paths/~1freight-payment-confirmations~1%7BfreightPaymentConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T14:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `journey-late-delivery-settlement/late-settlement%23paid/identity` · `journey-late-delivery-settlement/late-settlement%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `journey-late-delivery-settlement/late-settlement%23paid/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/late-settlement%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `journey-late-delivery-settlement/late-settlement%23paid/link/curies` · `journey-late-delivery-settlement/late-settlement%23paid/link/ev%3Acontract` · `journey-late-delivery-settlement/late-settlement%23paid/link/ev%3Arequest` · `journey-late-delivery-settlement/late-settlement%23paid/link/ev%3Arequest-invoice` · `journey-late-delivery-settlement/late-settlement%23paid/link/self` · `journey-late-delivery-settlement/late-settlement%23paid/location` · `journey-late-delivery-settlement/late-settlement%23paid/schema` · `journey-late-delivery-settlement/late-settlement%23paid/status`
- **客户端验收场景** `["interaction-d6427f3a4138ecfa699dc2aeacdd5386fdbe45919ed740a31af12e3b603dc893","journey-late-delivery-settlement","late-settlement#paid"]` · `story` `late-settlement` `#/steps/2` · `implementation` `route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post` · `acceptance` `["journey-late-delivery-settlement","late-settlement#paid"]`
- **验收步骤** 执行 `confirmConfirmationFreightPayment` → 观察 `client-obligation-d6fe312a33137179d90eb7724e61113c623f57fa89670b6f1decfbcda59c0543`
- **停止条件** `e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **客户端义务** `client-obligation-d6fe312a33137179d90eb7724e61113c623f57fa89670b6f1decfbcda59c0543` · `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8` · `after-action` · `request` · `confirmConfirmationFreightPayment` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/late-settlement%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-e3b3cdc3-ec40-5c50-8-f008fad68ae812da668847d2d50ab9897f675fac68ff4614e593a509b12f076c--interaction-d6427f3a4138ecfa699dc2aeacdd5386fdbe45919ed740a31af12e3b603dc893--92eaefdab97c633d34f92b9532a6cb6f6d22fb6cd599704e80081ee045c5f1f6"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-settlement#paid`

- **故事步骤** `late-settlement` · `paid`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `confirmConfirmationFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment/confirmation` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post`
- **入口资格** 从 `late-settlement#paid#discover` 提供的当前关系 `ev:confirm-freight-payment` 进入
- **场景前置** `late-settlement#bill` · `late-settlement#paid#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-invoice`
- **详情读取** `readConfirmationFreightPayment` · `GET /freight-payment-confirmations/{freightPaymentConfirmationId}` · `#/paths/~1freight-payment-confirmations~1%7BfreightPaymentConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-08-04T14:00:00Z"` · `service-time` · `$["id"]` = `"late-settlement-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/identity` · `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/link/curies` · `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/link/ev%3Acontract` · `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/link/ev%3Arequest` · `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/link/ev%3Arequest-invoice` · `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/link/self` · `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/location` · `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/schema` · `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/status`
- **客户端验收场景** `["interaction-d6427f3a4138ecfa699dc2aeacdd5386fdbe45919ed740a31af12e3b603dc893","read.context-freight-settlement-31cda1d92021","late-settlement#paid"]` · `story` `late-settlement` `#/steps/2` · `implementation` `route.confirm.e3b3cdc3-ec40-5c50-83d4-d102866addd1` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment~1confirmation/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","late-settlement#paid"]`
- **验收步骤** 执行 `confirmConfirmationFreightPayment` → 观察 `client-obligation-3c59ee9bb544168fbd6f62017eb5160e36403513f6cea960d35abf9ad5032500`
- **停止条件** `e3b3cdc3-ec40-5c50-83d4-d102866addd1`
- **客户端义务** `client-obligation-3c59ee9bb544168fbd6f62017eb5160e36403513f6cea960d35abf9ad5032500` · `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8` · `after-action` · `request` · `confirmConfirmationFreightPayment` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/late-settlement%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e"></a>

## 发起货源询价单

能力卡 [`cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e`](slices/cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e.json)

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-80b5a2366b159dbcab4713b6dbce8d8c5b172bfd8d1c716d662fc9b80adb883b"></a>

### openRfpLoadOffer

托运需求方（托运货主）向承运报价方（承运司机）发布《货源询价单》，询问宁波到杭州的运价。询价有效至8月2日 09:00（UTC）。

- **交互** `interaction-80b5a2366b159dbcab4713b6dbce8d8c5b172bfd8d1c716d662fc9b80adb883b`
- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **关联任务** [`implementation-task-d92df88fe5611392764763525013da7054006d56b0e3fc097a35c1a8b0c59c1d`](tasks.md#implementation-task-d92df88fe5611392764763525013da7054006d56b0e3fc097a35c1a8b0c59c1d) · [`implementation-task-7670f8bd2a29f6f6870f23a19d480a4e6d0002fc9bff065c11d0e43de9d2f81a`](tasks.md#implementation-task-7670f8bd2a29f6f6870f23a19d480a4e6d0002fc9bff065c11d0e43de9d2f81a) · [`implementation-task-ef7daa9b84a39ba7d83e8f33d43fdd2f3a4ae1e8e14073a3cbcd5171c5176255`](tasks.md#implementation-task-ef7daa9b84a39ba7d83e8f33d43fdd2f3a4ae1e8e14073a3cbcd5171c5176255)
- **关联操作** `openRfpLoadOffer`
- **来源** `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post`
- **输入责任** `origin` · `user` · `string` · 可写 · 必填
- **输入责任** `destination` · `user` · `string` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-80b5a2366b159dbcab4713b6dbce8d8c5b172bfd8d1c716d662fc9b80adb883b--e5ddbd95061cf4f4619109ab682bb733d43bd63e6a1c3d066bd743382b854c96"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment-freight-matching#post-load`

- **故事步骤** `waybill-fulfillment-freight-matching` · `post-load`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers` · `#/paths/~1load-offers/post`
- **用例请求值** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `readRfpLoadOffer` · `GET /load-offers/{offerId}` · `#/paths/~1load-offers~1%7BofferId%7D/get`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `caller` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-post-load"` · `service-id` · `$["origin"]` = `"宁波"` · `caller` · `$["started_at"]` = `"2026-08-01T09:00:00Z"` · `service-time`
- **HTTP 义务** `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/identity` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22destination%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22expired_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22origin%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22started_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/link/collection` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/link/curies` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/link/ev%3Apropose-freight-quote` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/link/self` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/location` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/schema` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/status`
- **客户端验收场景** `["interaction-80b5a2366b159dbcab4713b6dbce8d8c5b172bfd8d1c716d662fc9b80adb883b","journey-late-delivery-settlement","waybill-fulfillment-freight-matching#post-load"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post` · `acceptance` `["journey-late-delivery-settlement","waybill-fulfillment-freight-matching#post-load"]`
- **验收步骤** 提供 `destination` → 提供 `origin` → 执行 `openRfpLoadOffer` → 观察 `client-obligation-ccbbd7c6142958bc5616e446d73b5c8a652f8c0c385c103ec57e52cf3b164721`
- **停止条件** `bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **客户端义务** `client-obligation-ccbbd7c6142958bc5616e446d73b5c8a652f8c0c385c103ec57e52cf3b164721` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `openRfpLoadOffer` · `real-client` · 预期 `{"fields":{"destination":"杭州","origin":"宁波"},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23post-load/status`
- **待确认** `destination`、`expired_at`、`id`、`origin`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-80b5a2366b159dbcab4713b6dbce8d8c5b172bfd8d1c716d662fc9b80adb883b--8056a740a8cf59775f14cb75412a36253edb22636e7d91c334425c0fb5fcd7e2"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment-freight-matching#post-load`

- **故事步骤** `waybill-fulfillment-freight-matching` · `post-load`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers` · `#/paths/~1load-offers/post`
- **用例请求值** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `readRfpLoadOffer` · `GET /load-offers/{offerId}` · `#/paths/~1load-offers~1%7BofferId%7D/get`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `caller` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-post-load"` · `service-id` · `$["origin"]` = `"宁波"` · `caller` · `$["started_at"]` = `"2026-08-01T09:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/identity` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22destination%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22origin%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/link/collection` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/link/curies` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/link/ev%3Apropose-freight-quote` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/link/self` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/location` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/schema` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/status`
- **客户端验收场景** `["interaction-80b5a2366b159dbcab4713b6dbce8d8c5b172bfd8d1c716d662fc9b80adb883b","read.context-freight-settlement-31cda1d92021","waybill-fulfillment-freight-matching#post-load"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","waybill-fulfillment-freight-matching#post-load"]`
- **验收步骤** 提供 `destination` → 提供 `origin` → 执行 `openRfpLoadOffer` → 观察 `client-obligation-5d00db0aac1dec5ad81ebfdd536dbed96b4d969a4c3a07a37526305dcbd3ddec`
- **停止条件** `bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **客户端义务** `client-obligation-5d00db0aac1dec5ad81ebfdd536dbed96b4d969a4c3a07a37526305dcbd3ddec` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `openRfpLoadOffer` · `real-client` · 预期 `{"fields":{"destination":"杭州","origin":"宁波"},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23post-load/status`
- **待确认** `destination`、`expired_at`、`id`、`origin`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7"></a>

### openRfpLoadOffer

托运需求方（托运货主）向承运报价方（承运司机）发布《货源询价单》，询问宁波到杭州的运价。询价有效至8月2日 09:00（UTC）。

- **交互** `interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7`
- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **关联任务** [`implementation-task-d92df88fe5611392764763525013da7054006d56b0e3fc097a35c1a8b0c59c1d`](tasks.md#implementation-task-d92df88fe5611392764763525013da7054006d56b0e3fc097a35c1a8b0c59c1d) · [`implementation-task-7670f8bd2a29f6f6870f23a19d480a4e6d0002fc9bff065c11d0e43de9d2f81a`](tasks.md#implementation-task-7670f8bd2a29f6f6870f23a19d480a4e6d0002fc9bff065c11d0e43de9d2f81a) · [`implementation-task-ef7daa9b84a39ba7d83e8f33d43fdd2f3a4ae1e8e14073a3cbcd5171c5176255`](tasks.md#implementation-task-ef7daa9b84a39ba7d83e8f33d43fdd2f3a4ae1e8e14073a3cbcd5171c5176255)
- **关联操作** `openRfpLoadOffer`
- **来源** `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post`
- **输入责任** `origin` · `user` · `string` · 可写 · 必填
- **输入责任** `destination` · `user` · `string` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7--3bd3f879c9e3bf8afeb73ee27306ed907c1142a7bf7b6d0efcd77e8c06050c24"></a>

#### `late-settlement` / `waybill-fulfillment-freight-matching#post-load`

- **故事步骤** `waybill-fulfillment-freight-matching` · `post-load`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers` · `#/paths/~1load-offers/post`
- **用例请求值** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `readRfpLoadOffer` · `GET /load-offers/{offerId}` · `#/paths/~1load-offers~1%7BofferId%7D/get`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `caller` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-post-load"` · `service-id` · `$["origin"]` = `"宁波"` · `caller` · `$["started_at"]` = `"2026-08-01T09:00:00Z"` · `service-time`
- **HTTP 义务** `late-settlement/waybill-fulfillment-freight-matching%23post-load/identity` · `late-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22destination%22%5D` · `late-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22expired_at%22%5D` · `late-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22id%22%5D` · `late-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22origin%22%5D` · `late-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22started_at%22%5D` · `late-settlement/waybill-fulfillment-freight-matching%23post-load/link/collection` · `late-settlement/waybill-fulfillment-freight-matching%23post-load/link/curies` · `late-settlement/waybill-fulfillment-freight-matching%23post-load/link/ev%3Apropose-freight-quote` · `late-settlement/waybill-fulfillment-freight-matching%23post-load/link/self` · `late-settlement/waybill-fulfillment-freight-matching%23post-load/location` · `late-settlement/waybill-fulfillment-freight-matching%23post-load/schema` · `late-settlement/waybill-fulfillment-freight-matching%23post-load/status`
- **客户端验收场景** `["interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7","late-settlement","waybill-fulfillment-freight-matching#post-load"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post` · `acceptance` `["late-settlement","waybill-fulfillment-freight-matching#post-load"]`
- **验收步骤** 提供 `destination` → 提供 `origin` → 执行 `openRfpLoadOffer` → 观察 `client-obligation-80b1715f7a548851b98a22f13df0f10b2f30e2986ba3eecc45deb6b28b9d6022`
- **停止条件** `bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **客户端义务** `client-obligation-80b1715f7a548851b98a22f13df0f10b2f30e2986ba3eecc45deb6b28b9d6022` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `openRfpLoadOffer` · `real-client` · 预期 `{"fields":{"destination":"杭州","origin":"宁波"},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-settlement/waybill-fulfillment-freight-matching%23post-load/status`
- **待确认** `destination`、`expired_at`、`id`、`origin`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7--1b436b35bb598122ffb36e95b9f8ab83fab486b5538cd155fbbd8a3216d6d31a"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment-freight-matching#post-load`

- **故事步骤** `waybill-fulfillment-freight-matching` · `post-load`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers` · `#/paths/~1load-offers/post`
- **用例请求值** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `readRfpLoadOffer` · `GET /load-offers/{offerId}` · `#/paths/~1load-offers~1%7BofferId%7D/get`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `caller` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-post-load"` · `service-id` · `$["origin"]` = `"宁波"` · `caller` · `$["started_at"]` = `"2026-08-01T09:00:00Z"` · `service-time`
- **HTTP 义务** `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/identity` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22destination%22%5D` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22expired_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22id%22%5D` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22origin%22%5D` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22started_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/link/collection` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/link/curies` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/link/ev%3Apropose-freight-quote` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/link/self` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/location` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/schema` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/status`
- **客户端验收场景** `["interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7","late-waybill-fulfillment","waybill-fulfillment-freight-matching#post-load"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post` · `acceptance` `["late-waybill-fulfillment","waybill-fulfillment-freight-matching#post-load"]`
- **验收步骤** 提供 `destination` → 提供 `origin` → 执行 `openRfpLoadOffer` → 观察 `client-obligation-f648114188c1ecbfc44a0815d2041585be14ea73d8dd957c587e7154def37d24`
- **停止条件** `bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **客户端义务** `client-obligation-f648114188c1ecbfc44a0815d2041585be14ea73d8dd957c587e7154def37d24` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `openRfpLoadOffer` · `real-client` · 预期 `{"fields":{"destination":"杭州","origin":"宁波"},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/status`
- **待确认** `destination`、`expired_at`、`id`、`origin`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7--12d585e559b8333529a980e48c4b377e6dc0fd810e4edc66b04e060f702aff1e"></a>

#### `on-time-settlement` / `waybill-fulfillment-freight-matching#post-load`

- **故事步骤** `waybill-fulfillment-freight-matching` · `post-load`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers` · `#/paths/~1load-offers/post`
- **用例请求值** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `readRfpLoadOffer` · `GET /load-offers/{offerId}` · `#/paths/~1load-offers~1%7BofferId%7D/get`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `caller` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-post-load"` · `service-id` · `$["origin"]` = `"宁波"` · `caller` · `$["started_at"]` = `"2026-08-01T09:00:00Z"` · `service-time`
- **HTTP 义务** `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/identity` · `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22destination%22%5D` · `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22expired_at%22%5D` · `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22origin%22%5D` · `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22started_at%22%5D` · `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/link/collection` · `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/link/curies` · `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/link/ev%3Apropose-freight-quote` · `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/link/self` · `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/location` · `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/schema` · `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/status`
- **客户端验收场景** `["interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7","on-time-settlement","waybill-fulfillment-freight-matching#post-load"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post` · `acceptance` `["on-time-settlement","waybill-fulfillment-freight-matching#post-load"]`
- **验收步骤** 提供 `destination` → 提供 `origin` → 执行 `openRfpLoadOffer` → 观察 `client-obligation-f4eadf6fded7ebcb118640e6320affad25895714f953c1ff8fb1f007250c8bca`
- **停止条件** `bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **客户端义务** `client-obligation-f4eadf6fded7ebcb118640e6320affad25895714f953c1ff8fb1f007250c8bca` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `openRfpLoadOffer` · `real-client` · 预期 `{"fields":{"destination":"杭州","origin":"宁波"},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `on-time-settlement/waybill-fulfillment-freight-matching%23post-load/status`
- **待确认** `destination`、`expired_at`、`id`、`origin`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7--82870e85b4902c7b5a1c5f653cc01ff57f4972cebfbda619fa29dce788a66a09"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment-freight-matching#post-load`

- **故事步骤** `waybill-fulfillment-freight-matching` · `post-load`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers` · `#/paths/~1load-offers/post`
- **用例请求值** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `readRfpLoadOffer` · `GET /load-offers/{offerId}` · `#/paths/~1load-offers~1%7BofferId%7D/get`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `caller` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-post-load"` · `service-id` · `$["origin"]` = `"宁波"` · `caller` · `$["started_at"]` = `"2026-08-01T09:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/identity` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22destination%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22origin%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/link/collection` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/link/curies` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/link/ev%3Apropose-freight-quote` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/link/self` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/location` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/schema` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/status`
- **客户端验收场景** `["interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7","read.context-freight-matching-e798b29cf8b1","waybill-fulfillment-freight-matching#post-load"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post` · `acceptance` `["read.context-freight-matching-e798b29cf8b1","waybill-fulfillment-freight-matching#post-load"]`
- **验收步骤** 提供 `destination` → 提供 `origin` → 执行 `openRfpLoadOffer` → 观察 `client-obligation-b89edafde4cc76366af336c24686229666abac33a0fc012e4553fdf8ba7db6b4`
- **停止条件** `bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **客户端义务** `client-obligation-b89edafde4cc76366af336c24686229666abac33a0fc012e4553fdf8ba7db6b4` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `openRfpLoadOffer` · `real-client` · 预期 `{"fields":{"destination":"杭州","origin":"宁波"},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/status`
- **待确认** `destination`、`expired_at`、`id`、`origin`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7--56236468a7e1c814fba5b3cbe32f65b202d33ff280cf52e06d7107fe38d5ca82"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment-freight-matching#post-load`

- **故事步骤** `waybill-fulfillment-freight-matching` · `post-load`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers` · `#/paths/~1load-offers/post`
- **用例请求值** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `readRfpLoadOffer` · `GET /load-offers/{offerId}` · `#/paths/~1load-offers~1%7BofferId%7D/get`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `caller` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-post-load"` · `service-id` · `$["origin"]` = `"宁波"` · `caller` · `$["started_at"]` = `"2026-08-01T09:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/identity` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22destination%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22expired_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22origin%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22started_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/link/collection` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/link/curies` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/link/ev%3Apropose-freight-quote` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/location` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/status`
- **客户端验收场景** `["interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7","read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment-freight-matching#post-load"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post` · `acceptance` `["read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment-freight-matching#post-load"]`
- **验收步骤** 提供 `destination` → 提供 `origin` → 执行 `openRfpLoadOffer` → 观察 `client-obligation-96decac1bc354270cdd8bda6336949d49eddf770d0fe4c9e35a4a4546952bcc0`
- **停止条件** `bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **客户端义务** `client-obligation-96decac1bc354270cdd8bda6336949d49eddf770d0fe4c9e35a4a4546952bcc0` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `openRfpLoadOffer` · `real-client` · 预期 `{"fields":{"destination":"杭州","origin":"宁波"},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23post-load/status`
- **待确认** `destination`、`expired_at`、`id`、`origin`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7--910731a330d9a980236e2a6e6adbcec8b63aea8ea5715edd7772258a1c7b9013"></a>

#### `waybill-fulfillment` / `waybill-fulfillment-freight-matching#post-load`

- **故事步骤** `waybill-fulfillment-freight-matching` · `post-load`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers` · `#/paths/~1load-offers/post`
- **用例请求值** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `readRfpLoadOffer` · `GET /load-offers/{offerId}` · `#/paths/~1load-offers~1%7BofferId%7D/get`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `caller` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-post-load"` · `service-id` · `$["origin"]` = `"宁波"` · `caller` · `$["started_at"]` = `"2026-08-01T09:00:00Z"` · `service-time`
- **HTTP 义务** `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/identity` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22destination%22%5D` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22expired_at%22%5D` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22origin%22%5D` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22started_at%22%5D` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/link/collection` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/link/curies` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/link/ev%3Apropose-freight-quote` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/link/self` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/location` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/schema` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/status`
- **客户端验收场景** `["interaction-97a283fec268d200155befb4e1653690859c30be154eaaeb45cf099578c042d7","waybill-fulfillment","waybill-fulfillment-freight-matching#post-load"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post` · `acceptance` `["waybill-fulfillment","waybill-fulfillment-freight-matching#post-load"]`
- **验收步骤** 提供 `destination` → 提供 `origin` → 执行 `openRfpLoadOffer` → 观察 `client-obligation-552a7616427c8ee837a96d443852c5dc300a2e753017fdbe25e65bf25fa87860`
- **停止条件** `bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **客户端义务** `client-obligation-552a7616427c8ee837a96d443852c5dc300a2e753017fdbe25e65bf25fa87860` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `openRfpLoadOffer` · `real-client` · 预期 `{"fields":{"destination":"杭州","origin":"宁波"},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `waybill-fulfillment/waybill-fulfillment-freight-matching%23post-load/status`
- **待确认** `destination`、`expired_at`、`id`、`origin`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-fe83b9a70b29c83bc6a3a6a86818e51842ad7e1986bf4f3cd01f7d04d8fcedb8"></a>

### openRfpLoadOffer

托运需求方（托运货主）向承运报价方（承运司机）发布《货源询价单》，询问宁波到杭州的运价。询价有效至8月2日 09:00（UTC）。

- **交互** `interaction-fe83b9a70b29c83bc6a3a6a86818e51842ad7e1986bf4f3cd01f7d04d8fcedb8`
- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **关联任务** [`implementation-task-d92df88fe5611392764763525013da7054006d56b0e3fc097a35c1a8b0c59c1d`](tasks.md#implementation-task-d92df88fe5611392764763525013da7054006d56b0e3fc097a35c1a8b0c59c1d) · [`implementation-task-7670f8bd2a29f6f6870f23a19d480a4e6d0002fc9bff065c11d0e43de9d2f81a`](tasks.md#implementation-task-7670f8bd2a29f6f6870f23a19d480a4e6d0002fc9bff065c11d0e43de9d2f81a) · [`implementation-task-ef7daa9b84a39ba7d83e8f33d43fdd2f3a4ae1e8e14073a3cbcd5171c5176255`](tasks.md#implementation-task-ef7daa9b84a39ba7d83e8f33d43fdd2f3a4ae1e8e14073a3cbcd5171c5176255)
- **关联操作** `openRfpLoadOffer`
- **来源** `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post` · `acceptance` `["waybill-fulfillment-freight-matching__http__post-load__route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1__auth-unauthenticated","waybill-fulfillment-freight-matching__http__post-load__route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment-freight-matching__neg__post-load__input-missing-required-destination","waybill-fulfillment-freight-matching__neg__post-load__input-missing-required-destination#reject"]`
- **输入责任** `origin` · `user` · `string` · 可写 · 必填
- **输入责任** `destination` · `user` · `string` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.id` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.started_at` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.expired_at` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.origin` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **结果** `accepted` · `bfc51985-7014-55f1-bc0c-b0c7a40126b1.destination` · 来源 `service` · 详情读取 `route.read.bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **失败与恢复** `authorization` · `["waybill-fulfillment-freight-matching__http__post-load__route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1__auth-unauthenticated","waybill-fulfillment-freight-matching__http__post-load__route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["waybill-fulfillment-freight-matching__neg__post-load__input-missing-required-destination","waybill-fulfillment-freight-matching__neg__post-load__input-missing-required-destination#reject"]` · input.missing\_required · 字段 `/destination` · 停止当前操作

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-fe83b9a70b29c83bc6a3a6a86818e51842ad7e1986bf4f3cd01f7d04d8fcedb8--66058f05558530e1eb8684e266ffd0e96725b5aa79a5088728107cf9f76ba38b"></a>

#### `waybill-fulfillment-freight-matching` / `waybill-fulfillment-freight-matching#post-load`

- **故事步骤** `waybill-fulfillment-freight-matching` · `post-load`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers` · `#/paths/~1load-offers/post`
- **用例请求值** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `readRfpLoadOffer` · `GET /load-offers/{offerId}` · `#/paths/~1load-offers~1%7BofferId%7D/get`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `caller` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-post-load"` · `service-id` · `$["origin"]` = `"宁波"` · `caller` · `$["started_at"]` = `"2026-08-01T09:00:00Z"` · `service-time`
- **HTTP 义务** `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/identity` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22destination%22%5D` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22expired_at%22%5D` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22origin%22%5D` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22started_at%22%5D` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/link/collection` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/link/curies` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/link/ev%3Apropose-freight-quote` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/link/self` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/location` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/schema` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/status`
- **客户端验收场景** `["interaction-fe83b9a70b29c83bc6a3a6a86818e51842ad7e1986bf4f3cd01f7d04d8fcedb8","waybill-fulfillment-freight-matching","waybill-fulfillment-freight-matching#post-load"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post` · `acceptance` `["waybill-fulfillment-freight-matching__http__post-load__route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1__auth-unauthenticated","waybill-fulfillment-freight-matching__http__post-load__route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment-freight-matching__neg__post-load__input-missing-required-destination","waybill-fulfillment-freight-matching__neg__post-load__input-missing-required-destination#reject"]` · `acceptance` `["waybill-fulfillment-freight-matching","waybill-fulfillment-freight-matching#post-load"]`
- **验收步骤** 提供 `destination` → 提供 `origin` → 执行 `openRfpLoadOffer` → 观察 `client-obligation-54a139c03e77592d13167c6d57baeb802296bbf1fb0e17276640e747712e3a36`
- **停止条件** `bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **客户端义务** `client-obligation-54a139c03e77592d13167c6d57baeb802296bbf1fb0e17276640e747712e3a36` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `openRfpLoadOffer` · `real-client` · 预期 `{"fields":{"destination":"杭州","origin":"宁波"},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23post-load/status`
- **待确认** `destination`、`expired_at`、`id`、`origin`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-open-bfc51985-7014-55f1-bc0c-aed24e7e7d3b1e160b3885fc696e5bfa2f8050caef183fe0cb519bbd8fa0a92e--interaction-fe83b9a70b29c83bc6a3a6a86818e51842ad7e1986bf4f3cd01f7d04d8fcedb8--925b1b095f727d4e75b3cf13f0745a22ddc657a96aed999c84526e39dde04645"></a>

#### `read.context-freight-matching-0fab5e287552` / `waybill-fulfillment-freight-matching#post-load`

- **故事步骤** `waybill-fulfillment-freight-matching` · `post-load`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `openRfpLoadOffer` · `POST /load-offers` · `#/paths/~1load-offers/post`
- **用例请求值** `destination` = `"杭州"` · `origin` = `"宁波"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection`
- **响应中不可用的关系** `ev:propose-freight-quote`
- **详情读取** `readRfpLoadOffer` · `GET /load-offers/{offerId}` · `#/paths/~1load-offers~1%7BofferId%7D/get`
- **可读取的响应事实** `$["destination"]` = `"杭州"` · `caller` · `$["expired_at"]` = `"2026-08-02T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-post-load"` · `service-id` · `$["origin"]` = `"宁波"` · `caller` · `$["started_at"]` = `"2026-08-01T09:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/identity` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22destination%22%5D` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22origin%22%5D` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/link/collection` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/link/curies` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/link/ev%3Apropose-freight-quote` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/link/self` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/location` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/schema` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/status`
- **客户端验收场景** `["interaction-fe83b9a70b29c83bc6a3a6a86818e51842ad7e1986bf4f3cd01f7d04d8fcedb8","read.context-freight-matching-0fab5e287552","waybill-fulfillment-freight-matching#post-load"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/0` · `implementation` `route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1` `#/paths/~1load-offers/post` · `acceptance` `["waybill-fulfillment-freight-matching__http__post-load__route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1__auth-unauthenticated","waybill-fulfillment-freight-matching__http__post-load__route.open.bfc51985-7014-55f1-bc0c-b0c7a40126b1__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment-freight-matching__neg__post-load__input-missing-required-destination","waybill-fulfillment-freight-matching__neg__post-load__input-missing-required-destination#reject"]` · `acceptance` `["read.context-freight-matching-0fab5e287552","waybill-fulfillment-freight-matching#post-load"]`
- **验收步骤** 提供 `destination` → 提供 `origin` → 执行 `openRfpLoadOffer` → 观察 `client-obligation-ac818a22a66f64b525676be7d610f7577f3e157ea6eae05c206913fc9540e9a7`
- **停止条件** `bfc51985-7014-55f1-bc0c-b0c7a40126b1`
- **客户端义务** `client-obligation-ac818a22a66f64b525676be7d610f7577f3e157ea6eae05c206913fc9540e9a7` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `openRfpLoadOffer` · `real-client` · 预期 `{"fields":{"destination":"杭州","origin":"宁波"},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23post-load/status`
- **待确认** `destination`、`expired_at`、`id`、`origin`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee"></a>

## 提交司机运费报价，回应货源询价单

能力卡 [`cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee`](slices/cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee.json)

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-1246728b5d0c7f206199d9132ff489f3f00ec726b6adc93707567f3068a2b939"></a>

### proposeProposalFreightQuote

承运报价方就《货源询价单》向托运需求方报价，基础运费800元，装卸附加费50元。承诺送达时间为8月3日 09:00（UTC），这份《司机运费报价》有效至8月1日 22:00（UTC）。

- **交互** `interaction-1246728b5d0c7f206199d9132ff489f3f00ec726b6adc93707567f3068a2b939`
- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **关联任务** [`implementation-task-18fe818be430df4752eef9e92a4559f3b53c038861027db314dbee9b82f0c5e2`](tasks.md#implementation-task-18fe818be430df4752eef9e92a4559f3b53c038861027db314dbee9b82f0c5e2) · [`implementation-task-67f645e0a528da107e0df58898e972fdb7d8da7ba47f9fc399756365cf351a27`](tasks.md#implementation-task-67f645e0a528da107e0df58898e972fdb7d8da7ba47f9fc399756365cf351a27) · [`implementation-task-1063a569a8b0b7fd7da84fa5cd2aa23a13c50e3afba9e6ef36fe6d4ce2ebb8d4`](tasks.md#implementation-task-1063a569a8b0b7fd7da84fa5cd2aa23a13c50e3afba9e6ef36fe6d4ce2ebb8d4)
- **关联操作** `proposeProposalFreightQuote`
- **来源** `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post`
- **输入责任** `base_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-1246728b5d0c7f206199d9132ff489f3f00ec726b6adc93707567f3068a2b939--9bfef8f8acad32b7bb5e35154a2f1c4cd5dc7f3041882dbc4198cbf8afff4ee1"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment-freight-matching#quote`

- **故事步骤** `waybill-fulfillment-freight-matching` · `quote`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **用例请求值** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}` · `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-quote"` · `service-id` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/identity` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22base_minor%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22deliver_by%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22expired_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22started_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22surcharge_minor%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/link/curies` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/link/ev%3Arfp` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/link/ev%3Asign-waybill` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/link/self` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/location` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/schema` · `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/status`
- **客户端验收场景** `["interaction-1246728b5d0c7f206199d9132ff489f3f00ec726b6adc93707567f3068a2b939","journey-late-delivery-settlement","waybill-fulfillment-freight-matching#quote"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post` · `acceptance` `["journey-late-delivery-settlement","waybill-fulfillment-freight-matching#quote"]`
- **验收步骤** 提供 `base_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `proposeProposalFreightQuote` → 观察 `client-obligation-9df9c451f39fd60a38743057ba9b631b3ab7d8591e521c7f81ba780443a4f8a5`
- **停止条件** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **客户端义务** `client-obligation-9df9c451f39fd60a38743057ba9b631b3ab7d8591e521c7f81ba780443a4f8a5` · `f73c533f-d10a-5c68-a6f0-5ff04dbe1276` · `after-action` · `request` · `proposeProposalFreightQuote` · `real-client` · 预期 `{"fields":{"base_minor":80000,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/waybill-fulfillment-freight-matching%23quote/status`
- **待确认** `base_minor`、`deliver_by`、`expired_at`、`id`、`started_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-1246728b5d0c7f206199d9132ff489f3f00ec726b6adc93707567f3068a2b939--3e244a24bed597583a85329db7bdcd6a81bab274f25e8c321dbc23b93371a969"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment-freight-matching#quote`

- **故事步骤** `waybill-fulfillment-freight-matching` · `quote`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `journey-late-delivery-settlement_capture_1_0`
- **用例请求值** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}` · `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-quote"` · `service-id` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/identity` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22base_minor%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22deliver_by%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22surcharge_minor%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/link/curies` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/link/ev%3Arfp` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/link/ev%3Asign-waybill` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/link/self` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/location` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/schema` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/status`
- **客户端验收场景** `["interaction-1246728b5d0c7f206199d9132ff489f3f00ec726b6adc93707567f3068a2b939","read.context-freight-settlement-31cda1d92021","waybill-fulfillment-freight-matching#quote"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","waybill-fulfillment-freight-matching#quote"]`
- **验收步骤** 提供 `base_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `proposeProposalFreightQuote` → 观察 `client-obligation-ed7b92e6db1cf4985c8f39803fc3bbf4ef5c819f834124ed66b2abc321226cc8`
- **停止条件** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **客户端义务** `client-obligation-ed7b92e6db1cf4985c8f39803fc3bbf4ef5c819f834124ed66b2abc321226cc8` · `f73c533f-d10a-5c68-a6f0-5ff04dbe1276` · `after-action` · `request` · `proposeProposalFreightQuote` · `real-client` · 预期 `{"fields":{"base_minor":80000,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/waybill-fulfillment-freight-matching%23quote/status`
- **待确认** `base_minor`、`deliver_by`、`expired_at`、`id`、`started_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-9c0c364d19b4bd73aa68ff3a8fdb0772f942b82ee2bd0a1bb0837a0a75661ecd"></a>

### proposeProposalFreightQuote

承运报价方就《货源询价单》向托运需求方报价，基础运费800元，装卸附加费50元。承诺送达时间为8月3日 09:00（UTC），这份《司机运费报价》有效至8月1日 22:00（UTC）。

- **交互** `interaction-9c0c364d19b4bd73aa68ff3a8fdb0772f942b82ee2bd0a1bb0837a0a75661ecd`
- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **关联任务** [`implementation-task-18fe818be430df4752eef9e92a4559f3b53c038861027db314dbee9b82f0c5e2`](tasks.md#implementation-task-18fe818be430df4752eef9e92a4559f3b53c038861027db314dbee9b82f0c5e2) · [`implementation-task-67f645e0a528da107e0df58898e972fdb7d8da7ba47f9fc399756365cf351a27`](tasks.md#implementation-task-67f645e0a528da107e0df58898e972fdb7d8da7ba47f9fc399756365cf351a27) · [`implementation-task-1063a569a8b0b7fd7da84fa5cd2aa23a13c50e3afba9e6ef36fe6d4ce2ebb8d4`](tasks.md#implementation-task-1063a569a8b0b7fd7da84fa5cd2aa23a13c50e3afba9e6ef36fe6d4ce2ebb8d4)
- **关联操作** `proposeProposalFreightQuote`
- **来源** `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post` · `acceptance` `["waybill-fulfillment-freight-matching__http__quote__route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b__auth-unauthenticated","waybill-fulfillment-freight-matching__http__quote__route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment-freight-matching__neg__quote__input-missing-required-base_minor","waybill-fulfillment-freight-matching__neg__quote__input-missing-required-base_minor#reject"]`
- **输入责任** `base_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **失败与恢复** `authorization` · `["waybill-fulfillment-freight-matching__http__quote__route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b__auth-unauthenticated","waybill-fulfillment-freight-matching__http__quote__route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["waybill-fulfillment-freight-matching__neg__quote__input-missing-required-base_minor","waybill-fulfillment-freight-matching__neg__quote__input-missing-required-base_minor#reject"]` · input.missing\_required · 字段 `/base_minor` · 停止当前操作

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-9c0c364d19b4bd73aa68ff3a8fdb0772f942b82ee2bd0a1bb0837a0a75661ecd--deda595dc809ec89806b90d09f3b3b7ba59502a0f8efed038e668192411066bd"></a>

#### `waybill-fulfillment-freight-matching` / `waybill-fulfillment-freight-matching#quote`

- **故事步骤** `waybill-fulfillment-freight-matching` · `quote`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **用例请求值** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}` · `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-quote"` · `service-id` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/identity` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22base_minor%22%5D` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22deliver_by%22%5D` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22expired_at%22%5D` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22started_at%22%5D` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22surcharge_minor%22%5D` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/link/curies` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/link/ev%3Arfp` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/link/ev%3Asign-waybill` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/link/self` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/location` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/schema` · `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/status`
- **客户端验收场景** `["interaction-9c0c364d19b4bd73aa68ff3a8fdb0772f942b82ee2bd0a1bb0837a0a75661ecd","waybill-fulfillment-freight-matching","waybill-fulfillment-freight-matching#quote"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post` · `acceptance` `["waybill-fulfillment-freight-matching__http__quote__route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b__auth-unauthenticated","waybill-fulfillment-freight-matching__http__quote__route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment-freight-matching__neg__quote__input-missing-required-base_minor","waybill-fulfillment-freight-matching__neg__quote__input-missing-required-base_minor#reject"]` · `acceptance` `["waybill-fulfillment-freight-matching","waybill-fulfillment-freight-matching#quote"]`
- **验收步骤** 提供 `base_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `proposeProposalFreightQuote` → 观察 `client-obligation-863dfe93642e2f6dc4a6271a28a47223119104e4d3aeeba24e332f6af52c5708`
- **停止条件** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **客户端义务** `client-obligation-863dfe93642e2f6dc4a6271a28a47223119104e4d3aeeba24e332f6af52c5708` · `f73c533f-d10a-5c68-a6f0-5ff04dbe1276` · `after-action` · `request` · `proposeProposalFreightQuote` · `real-client` · 预期 `{"fields":{"base_minor":80000,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `waybill-fulfillment-freight-matching/waybill-fulfillment-freight-matching%23quote/status`
- **待确认** `base_minor`、`deliver_by`、`expired_at`、`id`、`started_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-9c0c364d19b4bd73aa68ff3a8fdb0772f942b82ee2bd0a1bb0837a0a75661ecd--e50e0cefa549d7aa98540879591702676fdb0b820412ce5c82d152d75a64fd74"></a>

#### `read.context-freight-matching-0fab5e287552` / `waybill-fulfillment-freight-matching#quote`

- **故事步骤** `waybill-fulfillment-freight-matching` · `quote`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `waybill-fulfillment-freight-matching_capture_1_0`
- **用例请求值** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}` · `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-quote"` · `service-id` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/identity` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22base_minor%22%5D` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22deliver_by%22%5D` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22surcharge_minor%22%5D` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/link/curies` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/link/ev%3Arfp` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/link/ev%3Asign-waybill` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/link/self` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/location` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/schema` · `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/status`
- **客户端验收场景** `["interaction-9c0c364d19b4bd73aa68ff3a8fdb0772f942b82ee2bd0a1bb0837a0a75661ecd","read.context-freight-matching-0fab5e287552","waybill-fulfillment-freight-matching#quote"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post` · `acceptance` `["waybill-fulfillment-freight-matching__http__quote__route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b__auth-unauthenticated","waybill-fulfillment-freight-matching__http__quote__route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment-freight-matching__neg__quote__input-missing-required-base_minor","waybill-fulfillment-freight-matching__neg__quote__input-missing-required-base_minor#reject"]` · `acceptance` `["read.context-freight-matching-0fab5e287552","waybill-fulfillment-freight-matching#quote"]`
- **验收步骤** 提供 `base_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `proposeProposalFreightQuote` → 观察 `client-obligation-d94e8a4b90b94949af8b8b3498a88047a9106a6e7b8f3d75157aaf2564b02f94`
- **停止条件** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **客户端义务** `client-obligation-d94e8a4b90b94949af8b8b3498a88047a9106a6e7b8f3d75157aaf2564b02f94` · `f73c533f-d10a-5c68-a6f0-5ff04dbe1276` · `after-action` · `request` · `proposeProposalFreightQuote` · `real-client` · 预期 `{"fields":{"base_minor":80000,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-matching-0fab5e287552/waybill-fulfillment-freight-matching%23quote/status`
- **待确认** `base_minor`、`deliver_by`、`expired_at`、`id`、`started_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1"></a>

### proposeProposalFreightQuote

承运报价方就《货源询价单》向托运需求方报价，基础运费800元，装卸附加费50元。承诺送达时间为8月3日 09:00（UTC），这份《司机运费报价》有效至8月1日 22:00（UTC）。

- **交互** `interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1`
- **角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **业务前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **关联任务** [`implementation-task-18fe818be430df4752eef9e92a4559f3b53c038861027db314dbee9b82f0c5e2`](tasks.md#implementation-task-18fe818be430df4752eef9e92a4559f3b53c038861027db314dbee9b82f0c5e2) · [`implementation-task-67f645e0a528da107e0df58898e972fdb7d8da7ba47f9fc399756365cf351a27`](tasks.md#implementation-task-67f645e0a528da107e0df58898e972fdb7d8da7ba47f9fc399756365cf351a27) · [`implementation-task-1063a569a8b0b7fd7da84fa5cd2aa23a13c50e3afba9e6ef36fe6d4ce2ebb8d4`](tasks.md#implementation-task-1063a569a8b0b7fd7da84fa5cd2aa23a13c50e3afba9e6ef36fe6d4ce2ebb8d4)
- **关联操作** `proposeProposalFreightQuote`
- **来源** `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post`
- **输入责任** `base_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.id` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.started_at` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.expired_at` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.base_minor` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.surcharge_minor` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **结果** `accepted` · `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.deliver_by` · 来源 `service` · 详情读取 `route.read.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1--ee750c32a96d38b359ffb7c25e462dc253d9b6ff1f8528fdb95abde16e9430a8"></a>

#### `late-settlement` / `waybill-fulfillment-freight-matching#quote`

- **故事步骤** `waybill-fulfillment-freight-matching` · `quote`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **用例请求值** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}` · `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-quote"` · `service-id` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `late-settlement/waybill-fulfillment-freight-matching%23quote/identity` · `late-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22base_minor%22%5D` · `late-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22deliver_by%22%5D` · `late-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22expired_at%22%5D` · `late-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22id%22%5D` · `late-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22started_at%22%5D` · `late-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22surcharge_minor%22%5D` · `late-settlement/waybill-fulfillment-freight-matching%23quote/link/curies` · `late-settlement/waybill-fulfillment-freight-matching%23quote/link/ev%3Arfp` · `late-settlement/waybill-fulfillment-freight-matching%23quote/link/ev%3Asign-waybill` · `late-settlement/waybill-fulfillment-freight-matching%23quote/link/self` · `late-settlement/waybill-fulfillment-freight-matching%23quote/location` · `late-settlement/waybill-fulfillment-freight-matching%23quote/schema` · `late-settlement/waybill-fulfillment-freight-matching%23quote/status`
- **客户端验收场景** `["interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1","late-settlement","waybill-fulfillment-freight-matching#quote"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post` · `acceptance` `["late-settlement","waybill-fulfillment-freight-matching#quote"]`
- **验收步骤** 提供 `base_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `proposeProposalFreightQuote` → 观察 `client-obligation-3eaa3ea83f6e3045d0caed895f59b5e08b744db7ce1038d6773d5ff855370cc9`
- **停止条件** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **客户端义务** `client-obligation-3eaa3ea83f6e3045d0caed895f59b5e08b744db7ce1038d6773d5ff855370cc9` · `f73c533f-d10a-5c68-a6f0-5ff04dbe1276` · `after-action` · `request` · `proposeProposalFreightQuote` · `real-client` · 预期 `{"fields":{"base_minor":80000,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-settlement/waybill-fulfillment-freight-matching%23quote/status`
- **待确认** `base_minor`、`deliver_by`、`expired_at`、`id`、`started_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1--81c9e474717d5e0f2aa4be9b03ef15f7172b30512920978c078a59aed5cd2430"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment-freight-matching#quote`

- **故事步骤** `waybill-fulfillment-freight-matching` · `quote`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **用例请求值** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}` · `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-quote"` · `service-id` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/identity` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22base_minor%22%5D` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22deliver_by%22%5D` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22expired_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22id%22%5D` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22started_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22surcharge_minor%22%5D` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/link/curies` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/link/ev%3Arfp` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/link/ev%3Asign-waybill` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/link/self` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/location` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/schema` · `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/status`
- **客户端验收场景** `["interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1","late-waybill-fulfillment","waybill-fulfillment-freight-matching#quote"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post` · `acceptance` `["late-waybill-fulfillment","waybill-fulfillment-freight-matching#quote"]`
- **验收步骤** 提供 `base_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `proposeProposalFreightQuote` → 观察 `client-obligation-3224827d29c27cf8a5da4810389ddbc40d99b8c8b9bf48c5c5f8b5036cd7a198`
- **停止条件** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **客户端义务** `client-obligation-3224827d29c27cf8a5da4810389ddbc40d99b8c8b9bf48c5c5f8b5036cd7a198` · `f73c533f-d10a-5c68-a6f0-5ff04dbe1276` · `after-action` · `request` · `proposeProposalFreightQuote` · `real-client` · 预期 `{"fields":{"base_minor":80000,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/status`
- **待确认** `base_minor`、`deliver_by`、`expired_at`、`id`、`started_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1--22fd3966ec45dc12cc08e1f6a30b27201e7ea69b2605f7b5bb666f15a8c5b53c"></a>

#### `on-time-settlement` / `waybill-fulfillment-freight-matching#quote`

- **故事步骤** `waybill-fulfillment-freight-matching` · `quote`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **用例请求值** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}` · `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-quote"` · `service-id` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `on-time-settlement/waybill-fulfillment-freight-matching%23quote/identity` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22base_minor%22%5D` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22deliver_by%22%5D` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22expired_at%22%5D` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22started_at%22%5D` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22surcharge_minor%22%5D` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/link/curies` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/link/ev%3Arfp` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/link/ev%3Asign-waybill` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/link/self` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/location` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/schema` · `on-time-settlement/waybill-fulfillment-freight-matching%23quote/status`
- **客户端验收场景** `["interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1","on-time-settlement","waybill-fulfillment-freight-matching#quote"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post` · `acceptance` `["on-time-settlement","waybill-fulfillment-freight-matching#quote"]`
- **验收步骤** 提供 `base_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `proposeProposalFreightQuote` → 观察 `client-obligation-b0708be095e07a8e6f9f0bcbaeee36aa322cd23402e7433a962acc1445c5af4c`
- **停止条件** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **客户端义务** `client-obligation-b0708be095e07a8e6f9f0bcbaeee36aa322cd23402e7433a962acc1445c5af4c` · `f73c533f-d10a-5c68-a6f0-5ff04dbe1276` · `after-action` · `request` · `proposeProposalFreightQuote` · `real-client` · 预期 `{"fields":{"base_minor":80000,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `on-time-settlement/waybill-fulfillment-freight-matching%23quote/status`
- **待确认** `base_minor`、`deliver_by`、`expired_at`、`id`、`started_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1--93a316d58ec109c442bc38bfbc1c53865573f6aff43cbb8a30ff9b60b926ac31"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment-freight-matching#quote`

- **故事步骤** `waybill-fulfillment-freight-matching` · `quote`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `late-waybill-fulfillment_capture_1_0`
- **用例请求值** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}` · `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-quote"` · `service-id` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/identity` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22base_minor%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22deliver_by%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22surcharge_minor%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/link/curies` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/link/ev%3Arfp` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/link/ev%3Asign-waybill` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/link/self` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/location` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/schema` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/status`
- **客户端验收场景** `["interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1","read.context-freight-matching-e798b29cf8b1","waybill-fulfillment-freight-matching#quote"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post` · `acceptance` `["read.context-freight-matching-e798b29cf8b1","waybill-fulfillment-freight-matching#quote"]`
- **验收步骤** 提供 `base_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `proposeProposalFreightQuote` → 观察 `client-obligation-0932f7c55622149b72ae4dd80f98ce1df2461f63deeb6faf5cbf17265e7bae4d`
- **停止条件** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **客户端义务** `client-obligation-0932f7c55622149b72ae4dd80f98ce1df2461f63deeb6faf5cbf17265e7bae4d` · `f73c533f-d10a-5c68-a6f0-5ff04dbe1276` · `after-action` · `request` · `proposeProposalFreightQuote` · `real-client` · 预期 `{"fields":{"base_minor":80000,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/status`
- **待确认** `base_minor`、`deliver_by`、`expired_at`、`id`、`started_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1--34e9989dfefc9cdf1309e632f6b85d01dfccdd27faaaaaed02df8b2ddaf0b48c"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment-freight-matching#quote`

- **故事步骤** `waybill-fulfillment-freight-matching` · `quote`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `late-waybill-fulfillment_capture_1_0`
- **用例请求值** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}` · `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-quote"` · `service-id` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/identity` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22base_minor%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22deliver_by%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22expired_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22started_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22surcharge_minor%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/link/curies` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/link/ev%3Arfp` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/link/ev%3Asign-waybill` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/location` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/status`
- **客户端验收场景** `["interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1","read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment-freight-matching#quote"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post` · `acceptance` `["read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment-freight-matching#quote"]`
- **验收步骤** 提供 `base_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `proposeProposalFreightQuote` → 观察 `client-obligation-80ac56dab38426867d982b0ac7849a29d183434ceb9cc0bc92d60074372a3f57`
- **停止条件** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **客户端义务** `client-obligation-80ac56dab38426867d982b0ac7849a29d183434ceb9cc0bc92d60074372a3f57` · `f73c533f-d10a-5c68-a6f0-5ff04dbe1276` · `after-action` · `request` · `proposeProposalFreightQuote` · `real-client` · 预期 `{"fields":{"base_minor":80000,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment-freight-matching%23quote/status`
- **待确认** `base_minor`、`deliver_by`、`expired_at`、`id`、`started_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-propose-f8ad0bcf-e6c0-52c7-9-15341651fdf2da5a8e5255ce7ee92530bb950764aadcef0a1b66f22caf2d29ee--interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1--e8d4279798859c36af239d642f7c1eb6c5228e36bf75bf18a84661b203daa0e6"></a>

#### `waybill-fulfillment` / `waybill-fulfillment-freight-matching#quote`

- **故事步骤** `waybill-fulfillment-freight-matching` · `quote`
- **执行角色** `f73c533f-d10a-5c68-a6f0-5ff04dbe1276`
- **入口操作** `proposeProposalFreightQuote` · `POST /load-offers/{offerId}/freight-quote` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post`
- **入口资格** 从 `waybill-fulfillment-freight-matching#quote#discover` 提供的当前关系 `ev:propose-freight-quote` 进入
- **场景前置** `waybill-fulfillment-freight-matching#post-load` · `waybill-fulfillment-freight-matching#quote#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **用例请求值** `base_minor` = `80000` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:rfp`
- **响应中不可用的关系** `ev:sign-waybill`
- **详情读取** `readProposalFreightQuote` · `GET /freight-quotes/{freightQuoteId}` · `#/paths/~1freight-quotes~1%7BfreightQuoteId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["expired_at"]` = `"2026-08-01T22:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-quote"` · `service-id` · `$["started_at"]` = `"2026-08-01T10:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/identity` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22base_minor%22%5D` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22deliver_by%22%5D` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22expired_at%22%5D` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22started_at%22%5D` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/json-equal/%24%5B%22surcharge_minor%22%5D` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/link/curies` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/link/ev%3Arfp` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/link/ev%3Asign-waybill` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/link/self` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/location` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/schema` · `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/status`
- **客户端验收场景** `["interaction-d46065723fe310cbfcb3efb439c984893c952c55b50b17b3accb2f9f3266efd1","waybill-fulfillment","waybill-fulfillment-freight-matching#quote"]` · `story` `waybill-fulfillment-freight-matching` `#/steps/1` · `implementation` `route.propose.f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote/post` · `acceptance` `["waybill-fulfillment","waybill-fulfillment-freight-matching#quote"]`
- **验收步骤** 提供 `base_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `proposeProposalFreightQuote` → 观察 `client-obligation-763d2a7936e528411aac27aa3e15e6a9fd5a364224b19e9f3ab4f7b3cd441bf1`
- **停止条件** `f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b`
- **客户端义务** `client-obligation-763d2a7936e528411aac27aa3e15e6a9fd5a364224b19e9f3ab4f7b3cd441bf1` · `f73c533f-d10a-5c68-a6f0-5ff04dbe1276` · `after-action` · `request` · `proposeProposalFreightQuote` · `real-client` · 预期 `{"fields":{"base_minor":80000,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `waybill-fulfillment/waybill-fulfillment-freight-matching%23quote/status`
- **待确认** `base_minor`、`deliver_by`、`expired_at`、`id`、`started_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0"></a>

## 发起卸货送达申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0`](slices/cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0.json)

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-389cd51237a0122293637c486993e0a5434fb8774e9105b597879e9b95cee113"></a>

### requestRequestUnloading

托运方凭《装货打卡凭证》向承运方提交《卸货送达申请》。这票货物须在8月3日 09:00（UTC）前送达卸货。

- **交互** `interaction-389cd51237a0122293637c486993e0a5434fb8774e9105b597879e9b95cee113`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **关联任务** [`implementation-task-90bd3a9b395ca8e3355cb1a0c5ba88154e02d975cdf7466404bd297d68d657bd`](tasks.md#implementation-task-90bd3a9b395ca8e3355cb1a0c5ba88154e02d975cdf7466404bd297d68d657bd) · [`implementation-task-e759632e0e788711ec3e3716dacabaaf3bc61fa4cf3192e957409b9c0cbdcbd5`](tasks.md#implementation-task-e759632e0e788711ec3e3716dacabaaf3bc61fa4cf3192e957409b9c0cbdcbd5) · [`implementation-task-c9dc7e4f5df149cf021427a3cf4d54a6f8432463a5c89a40fce3f8ce9992df68`](tasks.md#implementation-task-c9dc7e4f5df149cf021427a3cf4d54a6f8432463a5c89a40fce3f8ce9992df68)
- **关联操作** `requestRequestUnloading`
- **来源** `story` `waybill-fulfillment` `#/steps/5` · `implementation` `route.request.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post` · `acceptance` `["waybill-fulfillment__http__unload__route.request.00b1db17-3200-570d-b681-29c7953cbfb9__auth-unauthenticated","waybill-fulfillment__http__unload__route.request.00b1db17-3200-570d-b681-29c7953cbfb9__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__unload__state-duplicate-singleton","waybill-fulfillment__neg__unload__state-duplicate-singleton#reject"]`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **失败与恢复** `authorization` · `["waybill-fulfillment__http__unload__route.request.00b1db17-3200-570d-b681-29c7953cbfb9__auth-unauthenticated","waybill-fulfillment__http__unload__route.request.00b1db17-3200-570d-b681-29c7953cbfb9__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["waybill-fulfillment__neg__unload__state-duplicate-singleton","waybill-fulfillment__neg__unload__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-389cd51237a0122293637c486993e0a5434fb8774e9105b597879e9b95cee113--ec728a0ddbbf9502c93d2764a6def539b4eb160c5d73c8073c3f624ce89f0879"></a>

#### `waybill-fulfillment` / `waybill-fulfillment#unload`

- **故事步骤** `waybill-fulfillment` · `unload`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `readRequestUnloading` · `GET /unloading-requests/{unloadingRequestId}` · `#/paths/~1unloading-requests~1%7BunloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-unload"` · `service-id` · `$["started_at"]` = `"2026-08-01T15:00:00Z"` · `service-time`
- **HTTP 义务** `waybill-fulfillment/waybill-fulfillment%23unload/identity` · `waybill-fulfillment/waybill-fulfillment%23unload/json-equal/%24%5B%22expired_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23unload/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23unload/json-equal/%24%5B%22started_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23unload/link/curies` · `waybill-fulfillment/waybill-fulfillment%23unload/link/ev%3Aconfirm-unloading` · `waybill-fulfillment/waybill-fulfillment%23unload/link/ev%3Acontract` · `waybill-fulfillment/waybill-fulfillment%23unload/link/self` · `waybill-fulfillment/waybill-fulfillment%23unload/location` · `waybill-fulfillment/waybill-fulfillment%23unload/schema` · `waybill-fulfillment/waybill-fulfillment%23unload/status`
- **客户端验收场景** `["interaction-389cd51237a0122293637c486993e0a5434fb8774e9105b597879e9b95cee113","waybill-fulfillment","waybill-fulfillment#unload"]` · `story` `waybill-fulfillment` `#/steps/5` · `implementation` `route.request.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post` · `acceptance` `["waybill-fulfillment__http__unload__route.request.00b1db17-3200-570d-b681-29c7953cbfb9__auth-unauthenticated","waybill-fulfillment__http__unload__route.request.00b1db17-3200-570d-b681-29c7953cbfb9__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__unload__state-duplicate-singleton","waybill-fulfillment__neg__unload__state-duplicate-singleton#reject"]` · `acceptance` `["waybill-fulfillment","waybill-fulfillment#unload"]`
- **验收步骤** 执行 `requestRequestUnloading` → 观察 `client-obligation-887c052089ae30963893197fbbb201812fcf23e27f88d07ee10dd8e6c9634398`
- **停止条件** `00b1db17-3200-570d-b681-29c7953cbfb9`
- **客户端义务** `client-obligation-887c052089ae30963893197fbbb201812fcf23e27f88d07ee10dd8e6c9634398` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestUnloading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `waybill-fulfillment/waybill-fulfillment%23unload/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-47a70008a6fa4463a3faa67a9f227e96f2f760794904041e61c115848d336f31"></a>

### requestRequestUnloading

托运方凭《装货打卡凭证》向承运方提交《卸货送达申请》。这票货物须在8月3日 09:00（UTC）前送达卸货。

- **交互** `interaction-47a70008a6fa4463a3faa67a9f227e96f2f760794904041e61c115848d336f31`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **关联任务** [`implementation-task-90bd3a9b395ca8e3355cb1a0c5ba88154e02d975cdf7466404bd297d68d657bd`](tasks.md#implementation-task-90bd3a9b395ca8e3355cb1a0c5ba88154e02d975cdf7466404bd297d68d657bd) · [`implementation-task-e759632e0e788711ec3e3716dacabaaf3bc61fa4cf3192e957409b9c0cbdcbd5`](tasks.md#implementation-task-e759632e0e788711ec3e3716dacabaaf3bc61fa4cf3192e957409b9c0cbdcbd5) · [`implementation-task-c9dc7e4f5df149cf021427a3cf4d54a6f8432463a5c89a40fce3f8ce9992df68`](tasks.md#implementation-task-c9dc7e4f5df149cf021427a3cf4d54a6f8432463a5c89a40fce3f8ce9992df68)
- **关联操作** `requestRequestUnloading`
- **来源** `story` `waybill-fulfillment` `#/steps/5` · `implementation` `route.request.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-47a70008a6fa4463a3faa67a9f227e96f2f760794904041e61c115848d336f31--2629926527843a0938f9593018dfc6fa1d267012454511231580bbf19176d793"></a>

#### `late-settlement` / `waybill-fulfillment#unload`

- **故事步骤** `waybill-fulfillment` · `unload`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `readRequestUnloading` · `GET /unloading-requests/{unloadingRequestId}` · `#/paths/~1unloading-requests~1%7BunloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-unload"` · `service-id` · `$["started_at"]` = `"2026-08-01T15:00:00Z"` · `service-time`
- **HTTP 义务** `late-settlement/waybill-fulfillment%23unload/identity` · `late-settlement/waybill-fulfillment%23unload/json-equal/%24%5B%22expired_at%22%5D` · `late-settlement/waybill-fulfillment%23unload/json-equal/%24%5B%22id%22%5D` · `late-settlement/waybill-fulfillment%23unload/json-equal/%24%5B%22started_at%22%5D` · `late-settlement/waybill-fulfillment%23unload/link/curies` · `late-settlement/waybill-fulfillment%23unload/link/ev%3Aconfirm-unloading` · `late-settlement/waybill-fulfillment%23unload/link/ev%3Acontract` · `late-settlement/waybill-fulfillment%23unload/link/self` · `late-settlement/waybill-fulfillment%23unload/location` · `late-settlement/waybill-fulfillment%23unload/schema` · `late-settlement/waybill-fulfillment%23unload/status`
- **客户端验收场景** `["interaction-47a70008a6fa4463a3faa67a9f227e96f2f760794904041e61c115848d336f31","late-settlement","waybill-fulfillment#unload"]` · `story` `waybill-fulfillment` `#/steps/5` · `implementation` `route.request.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post` · `acceptance` `["late-settlement","waybill-fulfillment#unload"]`
- **验收步骤** 执行 `requestRequestUnloading` → 观察 `client-obligation-396ac6a891a58f9081c06cc0c14d5e2450ce2fccbf9951dcd2a7ea60d983add0`
- **停止条件** `00b1db17-3200-570d-b681-29c7953cbfb9`
- **客户端义务** `client-obligation-396ac6a891a58f9081c06cc0c14d5e2450ce2fccbf9951dcd2a7ea60d983add0` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestUnloading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-settlement/waybill-fulfillment%23unload/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-47a70008a6fa4463a3faa67a9f227e96f2f760794904041e61c115848d336f31--6b0f53ed588c108392a0449d0f2bbafe3802e22c72f23a7e0d6ebb45b8cfd0b2"></a>

#### `on-time-settlement` / `waybill-fulfillment#unload`

- **故事步骤** `waybill-fulfillment` · `unload`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `readRequestUnloading` · `GET /unloading-requests/{unloadingRequestId}` · `#/paths/~1unloading-requests~1%7BunloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-unload"` · `service-id` · `$["started_at"]` = `"2026-08-01T15:00:00Z"` · `service-time`
- **HTTP 义务** `on-time-settlement/waybill-fulfillment%23unload/identity` · `on-time-settlement/waybill-fulfillment%23unload/json-equal/%24%5B%22expired_at%22%5D` · `on-time-settlement/waybill-fulfillment%23unload/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/waybill-fulfillment%23unload/json-equal/%24%5B%22started_at%22%5D` · `on-time-settlement/waybill-fulfillment%23unload/link/curies` · `on-time-settlement/waybill-fulfillment%23unload/link/ev%3Aconfirm-unloading` · `on-time-settlement/waybill-fulfillment%23unload/link/ev%3Acontract` · `on-time-settlement/waybill-fulfillment%23unload/link/self` · `on-time-settlement/waybill-fulfillment%23unload/location` · `on-time-settlement/waybill-fulfillment%23unload/schema` · `on-time-settlement/waybill-fulfillment%23unload/status`
- **客户端验收场景** `["interaction-47a70008a6fa4463a3faa67a9f227e96f2f760794904041e61c115848d336f31","on-time-settlement","waybill-fulfillment#unload"]` · `story` `waybill-fulfillment` `#/steps/5` · `implementation` `route.request.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post` · `acceptance` `["on-time-settlement","waybill-fulfillment#unload"]`
- **验收步骤** 执行 `requestRequestUnloading` → 观察 `client-obligation-27056b4634f66b039907adb11d843098cb6c57677b4cdf245a3c953a95193528`
- **停止条件** `00b1db17-3200-570d-b681-29c7953cbfb9`
- **客户端义务** `client-obligation-27056b4634f66b039907adb11d843098cb6c57677b4cdf245a3c953a95193528` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestUnloading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `on-time-settlement/waybill-fulfillment%23unload/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-988b9fb9f19e0ab734d93b82cb43e5632b7f0432f4cfe16ba872dcb35b1f658b"></a>

### requestRequestUnloading

托运方凭《装货打卡凭证》向承运方提交《卸货送达申请》。这票货物须在8月3日 09:00（UTC）前送达卸货。

- **交互** `interaction-988b9fb9f19e0ab734d93b82cb43e5632b7f0432f4cfe16ba872dcb35b1f658b`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **关联任务** [`implementation-task-90bd3a9b395ca8e3355cb1a0c5ba88154e02d975cdf7466404bd297d68d657bd`](tasks.md#implementation-task-90bd3a9b395ca8e3355cb1a0c5ba88154e02d975cdf7466404bd297d68d657bd) · [`implementation-task-e759632e0e788711ec3e3716dacabaaf3bc61fa4cf3192e957409b9c0cbdcbd5`](tasks.md#implementation-task-e759632e0e788711ec3e3716dacabaaf3bc61fa4cf3192e957409b9c0cbdcbd5) · [`implementation-task-c9dc7e4f5df149cf021427a3cf4d54a6f8432463a5c89a40fce3f8ce9992df68`](tasks.md#implementation-task-c9dc7e4f5df149cf021427a3cf4d54a6f8432463a5c89a40fce3f8ce9992df68)
- **关联操作** `requestRequestUnloading`
- **来源** `story` `waybill-fulfillment` `#/steps/5` · `implementation` `route.request.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-988b9fb9f19e0ab734d93b82cb43e5632b7f0432f4cfe16ba872dcb35b1f658b--8150706ce1736ebf72510587eb04a81eb6c68ad44c30a271f560e872f7f33226"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment#unload`

- **故事步骤** `waybill-fulfillment` · `unload`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `readRequestUnloading` · `GET /unloading-requests/{unloadingRequestId}` · `#/paths/~1unloading-requests~1%7BunloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-unload"` · `service-id` · `$["started_at"]` = `"2026-08-01T15:00:00Z"` · `service-time`
- **HTTP 义务** `late-waybill-fulfillment/waybill-fulfillment%23unload/identity` · `late-waybill-fulfillment/waybill-fulfillment%23unload/json-equal/%24%5B%22expired_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23unload/json-equal/%24%5B%22id%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23unload/json-equal/%24%5B%22started_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23unload/link/curies` · `late-waybill-fulfillment/waybill-fulfillment%23unload/link/ev%3Aconfirm-unloading` · `late-waybill-fulfillment/waybill-fulfillment%23unload/link/ev%3Acontract` · `late-waybill-fulfillment/waybill-fulfillment%23unload/link/self` · `late-waybill-fulfillment/waybill-fulfillment%23unload/location` · `late-waybill-fulfillment/waybill-fulfillment%23unload/schema` · `late-waybill-fulfillment/waybill-fulfillment%23unload/status`
- **客户端验收场景** `["interaction-988b9fb9f19e0ab734d93b82cb43e5632b7f0432f4cfe16ba872dcb35b1f658b","late-waybill-fulfillment","waybill-fulfillment#unload"]` · `story` `waybill-fulfillment` `#/steps/5` · `implementation` `route.request.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post` · `acceptance` `["late-waybill-fulfillment","waybill-fulfillment#unload"]`
- **验收步骤** 执行 `requestRequestUnloading` → 观察 `client-obligation-72acf422081fca917bf7524c30877e54928627494f988d7d94daa5264ba35554`
- **停止条件** `00b1db17-3200-570d-b681-29c7953cbfb9`
- **客户端义务** `client-obligation-72acf422081fca917bf7524c30877e54928627494f988d7d94daa5264ba35554` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestUnloading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-waybill-fulfillment/waybill-fulfillment%23unload/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-988b9fb9f19e0ab734d93b82cb43e5632b7f0432f4cfe16ba872dcb35b1f658b--2fd05e0d7bad17f00f93617834b72939b649e565d1b7c51db38c8da7a00754c3"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment#unload`

- **故事步骤** `waybill-fulfillment` · `unload`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `readRequestUnloading` · `GET /unloading-requests/{unloadingRequestId}` · `#/paths/~1unloading-requests~1%7BunloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-unload"` · `service-id` · `$["started_at"]` = `"2026-08-01T15:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23unload/identity` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23unload/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23unload/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23unload/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23unload/link/curies` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23unload/link/ev%3Aconfirm-unloading` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23unload/link/ev%3Acontract` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23unload/link/self` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23unload/location` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23unload/schema` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23unload/status`
- **客户端验收场景** `["interaction-988b9fb9f19e0ab734d93b82cb43e5632b7f0432f4cfe16ba872dcb35b1f658b","read.context-freight-matching-e798b29cf8b1","waybill-fulfillment#unload"]` · `story` `waybill-fulfillment` `#/steps/5` · `implementation` `route.request.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post` · `acceptance` `["read.context-freight-matching-e798b29cf8b1","waybill-fulfillment#unload"]`
- **验收步骤** 执行 `requestRequestUnloading` → 观察 `client-obligation-11a7992ea2a34e6ab0e9207e60ebbcf6f5c2cda402f48c2810cb57f8c625d5f8`
- **停止条件** `00b1db17-3200-570d-b681-29c7953cbfb9`
- **客户端义务** `client-obligation-11a7992ea2a34e6ab0e9207e60ebbcf6f5c2cda402f48c2810cb57f8c625d5f8` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestUnloading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23unload/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-988b9fb9f19e0ab734d93b82cb43e5632b7f0432f4cfe16ba872dcb35b1f658b--980df003f7177821ee02394c20f9b92ca67fa9ff29b6a4cf7d015862da572c92"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment#unload`

- **故事步骤** `waybill-fulfillment` · `unload`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `readRequestUnloading` · `GET /unloading-requests/{unloadingRequestId}` · `#/paths/~1unloading-requests~1%7BunloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-unload"` · `service-id` · `$["started_at"]` = `"2026-08-01T15:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23unload/identity` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23unload/json-equal/%24%5B%22expired_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23unload/json-equal/%24%5B%22id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23unload/json-equal/%24%5B%22started_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23unload/link/curies` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23unload/link/ev%3Aconfirm-unloading` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23unload/link/ev%3Acontract` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23unload/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23unload/location` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23unload/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23unload/status`
- **客户端验收场景** `["interaction-988b9fb9f19e0ab734d93b82cb43e5632b7f0432f4cfe16ba872dcb35b1f658b","read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment#unload"]` · `story` `waybill-fulfillment` `#/steps/5` · `implementation` `route.request.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post` · `acceptance` `["read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment#unload"]`
- **验收步骤** 执行 `requestRequestUnloading` → 观察 `client-obligation-7370ba7d9c633dd9ce15a8694390c04a92bfb711ec3d086d1d8043f8126d5286`
- **停止条件** `00b1db17-3200-570d-b681-29c7953cbfb9`
- **客户端义务** `client-obligation-7370ba7d9c633dd9ce15a8694390c04a92bfb711ec3d086d1d8043f8126d5286` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestUnloading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23unload/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-cba2442a99f4a781af3a8c755450e4447d8446ca6bff234173c92d0fc0a60a91"></a>

### requestRequestUnloading

托运方凭《装货打卡凭证》向承运方提交《卸货送达申请》。这票货物须在8月3日 09:00（UTC）前送达卸货。

- **交互** `interaction-cba2442a99f4a781af3a8c755450e4447d8446ca6bff234173c92d0fc0a60a91`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **关联任务** [`implementation-task-90bd3a9b395ca8e3355cb1a0c5ba88154e02d975cdf7466404bd297d68d657bd`](tasks.md#implementation-task-90bd3a9b395ca8e3355cb1a0c5ba88154e02d975cdf7466404bd297d68d657bd) · [`implementation-task-e759632e0e788711ec3e3716dacabaaf3bc61fa4cf3192e957409b9c0cbdcbd5`](tasks.md#implementation-task-e759632e0e788711ec3e3716dacabaaf3bc61fa4cf3192e957409b9c0cbdcbd5) · [`implementation-task-c9dc7e4f5df149cf021427a3cf4d54a6f8432463a5c89a40fce3f8ce9992df68`](tasks.md#implementation-task-c9dc7e4f5df149cf021427a3cf4d54a6f8432463a5c89a40fce3f8ce9992df68)
- **关联操作** `requestRequestUnloading`
- **来源** `story` `waybill-fulfillment` `#/steps/5` · `implementation` `route.request.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.id` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.started_at` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`
- **结果** `accepted` · `00b1db17-3200-570d-b681-29c7953cbfb9.expired_at` · 来源 `service` · 详情读取 `route.read.00b1db17-3200-570d-b681-29c7953cbfb9`

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-cba2442a99f4a781af3a8c755450e4447d8446ca6bff234173c92d0fc0a60a91--b685c508b3a4c0c3a1dac20dadb1cbd7a47aa09383d059b7b0b42b6945710ca4"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment#unload`

- **故事步骤** `waybill-fulfillment` · `unload`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `readRequestUnloading` · `GET /unloading-requests/{unloadingRequestId}` · `#/paths/~1unloading-requests~1%7BunloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-unload"` · `service-id` · `$["started_at"]` = `"2026-08-01T15:00:00Z"` · `service-time`
- **HTTP 义务** `journey-late-delivery-settlement/waybill-fulfillment%23unload/identity` · `journey-late-delivery-settlement/waybill-fulfillment%23unload/json-equal/%24%5B%22expired_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23unload/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23unload/json-equal/%24%5B%22started_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23unload/link/curies` · `journey-late-delivery-settlement/waybill-fulfillment%23unload/link/ev%3Aconfirm-unloading` · `journey-late-delivery-settlement/waybill-fulfillment%23unload/link/ev%3Acontract` · `journey-late-delivery-settlement/waybill-fulfillment%23unload/link/self` · `journey-late-delivery-settlement/waybill-fulfillment%23unload/location` · `journey-late-delivery-settlement/waybill-fulfillment%23unload/schema` · `journey-late-delivery-settlement/waybill-fulfillment%23unload/status`
- **客户端验收场景** `["interaction-cba2442a99f4a781af3a8c755450e4447d8446ca6bff234173c92d0fc0a60a91","journey-late-delivery-settlement","waybill-fulfillment#unload"]` · `story` `waybill-fulfillment` `#/steps/5` · `implementation` `route.request.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post` · `acceptance` `["journey-late-delivery-settlement","waybill-fulfillment#unload"]`
- **验收步骤** 执行 `requestRequestUnloading` → 观察 `client-obligation-f1d030469447ff353c93da364eb9d5f03216b617fe9f8782328dddd74cddccec`
- **停止条件** `00b1db17-3200-570d-b681-29c7953cbfb9`
- **客户端义务** `client-obligation-f1d030469447ff353c93da364eb9d5f03216b617fe9f8782328dddd74cddccec` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestUnloading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/waybill-fulfillment%23unload/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-00b1db17-3200-570d-b-77f675661a4f9e792cf0f9b108d0cfb826cd4302aa1b37fb8b603b03cab1b0a0--interaction-cba2442a99f4a781af3a8c755450e4447d8446ca6bff234173c92d0fc0a60a91--588c80dc7b863d288324ecfe65c2e94971a5ec57c639e286694b5c0a140339a7"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment#unload`

- **故事步骤** `waybill-fulfillment` · `unload`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestUnloading` · `POST /waybills/{contractId}/unloading` · `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post`
- **入口资格** 从 `waybill-fulfillment#unload#discover` 提供的当前关系 `ev:request-unloading` 进入
- **场景前置** `waybill-fulfillment#loaded` · `waybill-fulfillment#unload#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-unloading`
- **详情读取** `readRequestUnloading` · `GET /unloading-requests/{unloadingRequestId}` · `#/paths/~1unloading-requests~1%7BunloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `breached` · `on_emit` · `rule.late-arrival`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-03T09:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-unload"` · `service-id` · `$["started_at"]` = `"2026-08-01T15:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23unload/identity` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23unload/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23unload/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23unload/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23unload/link/curies` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23unload/link/ev%3Aconfirm-unloading` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23unload/link/ev%3Acontract` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23unload/link/self` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23unload/location` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23unload/schema` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23unload/status`
- **客户端验收场景** `["interaction-cba2442a99f4a781af3a8c755450e4447d8446ca6bff234173c92d0fc0a60a91","read.context-freight-settlement-31cda1d92021","waybill-fulfillment#unload"]` · `story` `waybill-fulfillment` `#/steps/5` · `implementation` `route.request.00b1db17-3200-570d-b681-29c7953cbfb9` `#/paths/~1waybills~1%7BcontractId%7D~1unloading/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","waybill-fulfillment#unload"]`
- **验收步骤** 执行 `requestRequestUnloading` → 观察 `client-obligation-f13d8fd428fcbe50cb2302592b9c850e5e55db6d161da7e89588c1f905bd3518`
- **停止条件** `00b1db17-3200-570d-b681-29c7953cbfb9`
- **客户端义务** `client-obligation-f13d8fd428fcbe50cb2302592b9c850e5e55db6d161da7e89588c1f905bd3518` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestUnloading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23unload/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab"></a>

## 发起运费支付申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab`](slices/cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab.json)

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-6d25f364d3955f38857c89bc269e555cfabfb337a0f17fba731666b480d717fc"></a>

### requestRequestFreightPayment

结算开票方按《运费结算单》向运费支付方发出《运费支付申请》，请付850元。付款申请有效至8月4日 03:00（UTC）。

- **交互** `interaction-6d25f364d3955f38857c89bc269e555cfabfb337a0f17fba731666b480d717fc`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `on-time-settlement#settle` · `on-time-settlement#bill#discover`
- **关联任务** [`implementation-task-e72c207a9eee5d75484ff63b7b08a796d847689677d800d50ee5f19808f23684`](tasks.md#implementation-task-e72c207a9eee5d75484ff63b7b08a796d847689677d800d50ee5f19808f23684) · [`implementation-task-2e4702ca9ff6ffb98da5cb8749b1216d1f9c73598a715ef58340f355f41ce0f5`](tasks.md#implementation-task-2e4702ca9ff6ffb98da5cb8749b1216d1f9c73598a715ef58340f355f41ce0f5) · [`implementation-task-2a526bae989154041e839ef874dd70e9d0564dfbcec7b3b56a4abac181eaa7c2`](tasks.md#implementation-task-2a526bae989154041e839ef874dd70e9d0564dfbcec7b3b56a4abac181eaa7c2)
- **关联操作** `requestRequestFreightPayment`
- **来源** `story` `on-time-settlement` `#/steps/1` · `implementation` `route.request.107e3743-f9cc-5238-808b-121c32be78f7` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post` · `acceptance` `["on-time-settlement__http__bill__route.request.107e3743-f9cc-5238-808b-121c32be78f7__auth-unauthenticated","on-time-settlement__http__bill__route.request.107e3743-f9cc-5238-808b-121c32be78f7__auth-unauthenticated#check"]` · `acceptance` `["on-time-settlement__neg__bill__state-duplicate-singleton","on-time-settlement__neg__bill__state-duplicate-singleton#reject"]`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7` · 来源 `service` · 详情读取 `route.read.107e3743-f9cc-5238-808b-121c32be78f7`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · 来源 `service` · 详情读取 `route.read.107e3743-f9cc-5238-808b-121c32be78f7`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · 来源 `service` · 详情读取 `route.read.107e3743-f9cc-5238-808b-121c32be78f7`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at` · 来源 `service` · 详情读取 `route.read.107e3743-f9cc-5238-808b-121c32be78f7`
- **失败与恢复** `authorization` · `["on-time-settlement__http__bill__route.request.107e3743-f9cc-5238-808b-121c32be78f7__auth-unauthenticated","on-time-settlement__http__bill__route.request.107e3743-f9cc-5238-808b-121c32be78f7__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["on-time-settlement__neg__bill__state-duplicate-singleton","on-time-settlement__neg__bill__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-6d25f364d3955f38857c89bc269e555cfabfb337a0f17fba731666b480d717fc--3eeabc0c6d16dbd027a082b088b977366c1acf208ba797c40623202bb1c9a3a1"></a>

#### `on-time-settlement` / `on-time-settlement#bill`

- **故事步骤** `on-time-settlement` · `bill`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `requestRequestFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post`
- **入口资格** 从 `on-time-settlement#bill#discover` 提供的当前关系 `ev:request-freight-payment` 进入
- **场景前置** `on-time-settlement#settle` · `on-time-settlement#bill#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-freight-payment`
- **详情读取** `readRequestFreightPayment` · `GET /freight-payment-requests/{freightPaymentRequestId}` · `#/paths/~1freight-payment-requests~1%7BfreightPaymentRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-04T03:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-bill"` · `service-id` · `$["started_at"]` = `"2026-08-03T03:00:00Z"` · `service-time`
- **HTTP 义务** `on-time-settlement/on-time-settlement%23bill/identity` · `on-time-settlement/on-time-settlement%23bill/json-equal/%24%5B%22expired_at%22%5D` · `on-time-settlement/on-time-settlement%23bill/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/on-time-settlement%23bill/json-equal/%24%5B%22started_at%22%5D` · `on-time-settlement/on-time-settlement%23bill/link/curies` · `on-time-settlement/on-time-settlement%23bill/link/ev%3Aconfirm-freight-payment` · `on-time-settlement/on-time-settlement%23bill/link/ev%3Acontract` · `on-time-settlement/on-time-settlement%23bill/link/self` · `on-time-settlement/on-time-settlement%23bill/location` · `on-time-settlement/on-time-settlement%23bill/schema` · `on-time-settlement/on-time-settlement%23bill/status`
- **客户端验收场景** `["interaction-6d25f364d3955f38857c89bc269e555cfabfb337a0f17fba731666b480d717fc","on-time-settlement","on-time-settlement#bill"]` · `story` `on-time-settlement` `#/steps/1` · `implementation` `route.request.107e3743-f9cc-5238-808b-121c32be78f7` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post` · `acceptance` `["on-time-settlement__http__bill__route.request.107e3743-f9cc-5238-808b-121c32be78f7__auth-unauthenticated","on-time-settlement__http__bill__route.request.107e3743-f9cc-5238-808b-121c32be78f7__auth-unauthenticated#check"]` · `acceptance` `["on-time-settlement__neg__bill__state-duplicate-singleton","on-time-settlement__neg__bill__state-duplicate-singleton#reject"]` · `acceptance` `["on-time-settlement","on-time-settlement#bill"]`
- **验收步骤** 执行 `requestRequestFreightPayment` → 观察 `client-obligation-b06782535c9982dc4a294475ed43543aaeff8b8cfa8679f40dfedf43ee70c445`
- **停止条件** `107e3743-f9cc-5238-808b-121c32be78f7`
- **客户端义务** `client-obligation-b06782535c9982dc4a294475ed43543aaeff8b8cfa8679f40dfedf43ee70c445` · `ef095a9a-2db3-590f-b86d-a379cc9b5b4a` · `after-action` · `request` · `requestRequestFreightPayment` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `on-time-settlement/on-time-settlement%23bill/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-8dccecec1a75ff21db97b1d2e02f8127d0063a7f1cfbd355cf12e944d1e92ed2"></a>

### requestRequestFreightPayment

结算开票方按《运费结算单》向运费支付方发出《运费支付申请》，请付800元。付款申请有效至8月5日 13:00（UTC）。

- **交互** `interaction-8dccecec1a75ff21db97b1d2e02f8127d0063a7f1cfbd355cf12e944d1e92ed2`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle` · `late-settlement#bill#discover`
- **关联任务** [`implementation-task-e72c207a9eee5d75484ff63b7b08a796d847689677d800d50ee5f19808f23684`](tasks.md#implementation-task-e72c207a9eee5d75484ff63b7b08a796d847689677d800d50ee5f19808f23684) · [`implementation-task-2e4702ca9ff6ffb98da5cb8749b1216d1f9c73598a715ef58340f355f41ce0f5`](tasks.md#implementation-task-2e4702ca9ff6ffb98da5cb8749b1216d1f9c73598a715ef58340f355f41ce0f5) · [`implementation-task-2a526bae989154041e839ef874dd70e9d0564dfbcec7b3b56a4abac181eaa7c2`](tasks.md#implementation-task-2a526bae989154041e839ef874dd70e9d0564dfbcec7b3b56a4abac181eaa7c2)
- **关联操作** `requestRequestFreightPayment`
- **来源** `story` `late-settlement` `#/steps/1` · `implementation` `route.request.107e3743-f9cc-5238-808b-121c32be78f7` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7` · 来源 `service` · 详情读取 `route.read.107e3743-f9cc-5238-808b-121c32be78f7`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · 来源 `service` · 详情读取 `route.read.107e3743-f9cc-5238-808b-121c32be78f7`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · 来源 `service` · 详情读取 `route.read.107e3743-f9cc-5238-808b-121c32be78f7`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at` · 来源 `service` · 详情读取 `route.read.107e3743-f9cc-5238-808b-121c32be78f7`

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-8dccecec1a75ff21db97b1d2e02f8127d0063a7f1cfbd355cf12e944d1e92ed2--f1e294c66b6a534190e38a96648c32a260bc10fd22c21f805af5bd1cd361e603"></a>

#### `late-settlement` / `late-settlement#bill`

- **故事步骤** `late-settlement` · `bill`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `requestRequestFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post`
- **入口资格** 从 `late-settlement#bill#discover` 提供的当前关系 `ev:request-freight-payment` 进入
- **场景前置** `late-settlement#settle` · `late-settlement#bill#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-freight-payment`
- **详情读取** `readRequestFreightPayment` · `GET /freight-payment-requests/{freightPaymentRequestId}` · `#/paths/~1freight-payment-requests~1%7BfreightPaymentRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T13:00:00Z"` · `derived` · `$["id"]` = `"late-settlement-bill"` · `service-id` · `$["started_at"]` = `"2026-08-04T13:00:00Z"` · `service-time`
- **HTTP 义务** `late-settlement/late-settlement%23bill/identity` · `late-settlement/late-settlement%23bill/json-equal/%24%5B%22expired_at%22%5D` · `late-settlement/late-settlement%23bill/json-equal/%24%5B%22id%22%5D` · `late-settlement/late-settlement%23bill/json-equal/%24%5B%22started_at%22%5D` · `late-settlement/late-settlement%23bill/link/curies` · `late-settlement/late-settlement%23bill/link/ev%3Aconfirm-freight-payment` · `late-settlement/late-settlement%23bill/link/ev%3Acontract` · `late-settlement/late-settlement%23bill/link/self` · `late-settlement/late-settlement%23bill/location` · `late-settlement/late-settlement%23bill/schema` · `late-settlement/late-settlement%23bill/status`
- **客户端验收场景** `["interaction-8dccecec1a75ff21db97b1d2e02f8127d0063a7f1cfbd355cf12e944d1e92ed2","late-settlement","late-settlement#bill"]` · `story` `late-settlement` `#/steps/1` · `implementation` `route.request.107e3743-f9cc-5238-808b-121c32be78f7` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post` · `acceptance` `["late-settlement","late-settlement#bill"]`
- **验收步骤** 执行 `requestRequestFreightPayment` → 观察 `client-obligation-49b20fe8a9d6529039c559b568c0463b6f1fb0ed6398c6410c373ad25090f7ea`
- **停止条件** `107e3743-f9cc-5238-808b-121c32be78f7`
- **客户端义务** `client-obligation-49b20fe8a9d6529039c559b568c0463b6f1fb0ed6398c6410c373ad25090f7ea` · `ef095a9a-2db3-590f-b86d-a379cc9b5b4a` · `after-action` · `request` · `requestRequestFreightPayment` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-settlement/late-settlement%23bill/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-a35772b04d1c5dcb67da07758b863dc092064415259cdbefe332438abaaf6820"></a>

### requestRequestFreightPayment

结算开票方按《运费结算单》向运费支付方发出《运费支付申请》，请付800元。付款申请有效至8月5日 13:00（UTC）。

- **交互** `interaction-a35772b04d1c5dcb67da07758b863dc092064415259cdbefe332438abaaf6820`
- **角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **业务前置** `late-settlement#settle` · `late-settlement#bill#discover`
- **关联任务** [`implementation-task-e72c207a9eee5d75484ff63b7b08a796d847689677d800d50ee5f19808f23684`](tasks.md#implementation-task-e72c207a9eee5d75484ff63b7b08a796d847689677d800d50ee5f19808f23684) · [`implementation-task-2e4702ca9ff6ffb98da5cb8749b1216d1f9c73598a715ef58340f355f41ce0f5`](tasks.md#implementation-task-2e4702ca9ff6ffb98da5cb8749b1216d1f9c73598a715ef58340f355f41ce0f5) · [`implementation-task-2a526bae989154041e839ef874dd70e9d0564dfbcec7b3b56a4abac181eaa7c2`](tasks.md#implementation-task-2a526bae989154041e839ef874dd70e9d0564dfbcec7b3b56a4abac181eaa7c2)
- **关联操作** `requestRequestFreightPayment`
- **来源** `story` `late-settlement` `#/steps/1` · `implementation` `route.request.107e3743-f9cc-5238-808b-121c32be78f7` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7` · 来源 `service` · 详情读取 `route.read.107e3743-f9cc-5238-808b-121c32be78f7`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.id` · 来源 `service` · 详情读取 `route.read.107e3743-f9cc-5238-808b-121c32be78f7`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.started_at` · 来源 `service` · 详情读取 `route.read.107e3743-f9cc-5238-808b-121c32be78f7`
- **结果** `accepted` · `107e3743-f9cc-5238-808b-121c32be78f7.expired_at` · 来源 `service` · 详情读取 `route.read.107e3743-f9cc-5238-808b-121c32be78f7`

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-a35772b04d1c5dcb67da07758b863dc092064415259cdbefe332438abaaf6820--509d73e2d6b2203471852a1beffb6392ac83b5ebc20f560fa13fb9a7ffbca8b7"></a>

#### `journey-late-delivery-settlement` / `late-settlement#bill`

- **故事步骤** `late-settlement` · `bill`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `requestRequestFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post`
- **入口资格** 从 `late-settlement#bill#discover` 提供的当前关系 `ev:request-freight-payment` 进入
- **场景前置** `late-settlement#settle` · `late-settlement#bill#discover`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-freight-payment`
- **详情读取** `readRequestFreightPayment` · `GET /freight-payment-requests/{freightPaymentRequestId}` · `#/paths/~1freight-payment-requests~1%7BfreightPaymentRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T13:00:00Z"` · `derived` · `$["id"]` = `"late-settlement-bill"` · `service-id` · `$["started_at"]` = `"2026-08-04T13:00:00Z"` · `service-time`
- **HTTP 义务** `journey-late-delivery-settlement/late-settlement%23bill/identity` · `journey-late-delivery-settlement/late-settlement%23bill/json-equal/%24%5B%22expired_at%22%5D` · `journey-late-delivery-settlement/late-settlement%23bill/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/late-settlement%23bill/json-equal/%24%5B%22started_at%22%5D` · `journey-late-delivery-settlement/late-settlement%23bill/link/curies` · `journey-late-delivery-settlement/late-settlement%23bill/link/ev%3Aconfirm-freight-payment` · `journey-late-delivery-settlement/late-settlement%23bill/link/ev%3Acontract` · `journey-late-delivery-settlement/late-settlement%23bill/link/self` · `journey-late-delivery-settlement/late-settlement%23bill/location` · `journey-late-delivery-settlement/late-settlement%23bill/schema` · `journey-late-delivery-settlement/late-settlement%23bill/status`
- **客户端验收场景** `["interaction-a35772b04d1c5dcb67da07758b863dc092064415259cdbefe332438abaaf6820","journey-late-delivery-settlement","late-settlement#bill"]` · `story` `late-settlement` `#/steps/1` · `implementation` `route.request.107e3743-f9cc-5238-808b-121c32be78f7` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post` · `acceptance` `["journey-late-delivery-settlement","late-settlement#bill"]`
- **验收步骤** 执行 `requestRequestFreightPayment` → 观察 `client-obligation-cd23c669ac76ed9853afbddab6c6580216d4bd10b2cfe36470c793ff82b6e44c`
- **停止条件** `107e3743-f9cc-5238-808b-121c32be78f7`
- **客户端义务** `client-obligation-cd23c669ac76ed9853afbddab6c6580216d4bd10b2cfe36470c793ff82b6e44c` · `ef095a9a-2db3-590f-b86d-a379cc9b5b4a` · `after-action` · `request` · `requestRequestFreightPayment` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/late-settlement%23bill/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-107e3743-f9cc-5238-8-0143396f8bf331826a906f852232a242b16de42ccb33de0b26128b685bb041ab--interaction-a35772b04d1c5dcb67da07758b863dc092064415259cdbefe332438abaaf6820--a40ad8d0a639794a44b2c554c91dc12d33035aac483512eef2e6a2e2eb5b65ea"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-settlement#bill`

- **故事步骤** `late-settlement` · `bill`
- **执行角色** `ef095a9a-2db3-590f-b86d-a379cc9b5b4a`
- **入口操作** `requestRequestFreightPayment` · `POST /freight-settlements/{contractId}/freight-payment` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post`
- **入口资格** 从 `late-settlement#bill#discover` 提供的当前关系 `ev:request-freight-payment` 进入
- **场景前置** `late-settlement#settle` · `late-settlement#bill#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-freight-payment`
- **详情读取** `readRequestFreightPayment` · `GET /freight-payment-requests/{freightPaymentRequestId}` · `#/paths/~1freight-payment-requests~1%7BfreightPaymentRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T13:00:00Z"` · `derived` · `$["id"]` = `"late-settlement-bill"` · `service-id` · `$["started_at"]` = `"2026-08-04T13:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/late-settlement%23bill/identity` · `read.context-freight-settlement-31cda1d92021/late-settlement%23bill/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23bill/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23bill/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23bill/link/curies` · `read.context-freight-settlement-31cda1d92021/late-settlement%23bill/link/ev%3Aconfirm-freight-payment` · `read.context-freight-settlement-31cda1d92021/late-settlement%23bill/link/ev%3Acontract` · `read.context-freight-settlement-31cda1d92021/late-settlement%23bill/link/self` · `read.context-freight-settlement-31cda1d92021/late-settlement%23bill/location` · `read.context-freight-settlement-31cda1d92021/late-settlement%23bill/schema` · `read.context-freight-settlement-31cda1d92021/late-settlement%23bill/status`
- **客户端验收场景** `["interaction-a35772b04d1c5dcb67da07758b863dc092064415259cdbefe332438abaaf6820","read.context-freight-settlement-31cda1d92021","late-settlement#bill"]` · `story` `late-settlement` `#/steps/1` · `implementation` `route.request.107e3743-f9cc-5238-808b-121c32be78f7` `#/paths/~1freight-settlements~1%7BcontractId%7D~1freight-payment/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","late-settlement#bill"]`
- **验收步骤** 执行 `requestRequestFreightPayment` → 观察 `client-obligation-64a9a7836ec1456a5e7301098deea4e3c68aa8ed6a79864c49642e502d2b4630`
- **停止条件** `107e3743-f9cc-5238-808b-121c32be78f7`
- **客户端义务** `client-obligation-64a9a7836ec1456a5e7301098deea4e3c68aa8ed6a79864c49642e502d2b4630` · `ef095a9a-2db3-590f-b86d-a379cc9b5b4a` · `after-action` · `request` · `requestRequestFreightPayment` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/late-settlement%23bill/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123"></a>

## 发起运费开票申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123`](slices/cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123.json)

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-1cc9587309d13b1219a19d65d1485bc669c58aef475c841789acdedbc3d40da8"></a>

### requestRequestInvoice

运费支付方凭《运费支付回执》向结算开票方提交《运费开票申请》，请按实付的850元开票。申请有效至8月5日 05:00（UTC）。

- **交互** `interaction-1cc9587309d13b1219a19d65d1485bc669c58aef475c841789acdedbc3d40da8`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `on-time-settlement#paid`
- **关联任务** [`implementation-task-461e19c83579e7488b68fbf67af96e7ae69f2387a8258645e57af23860334103`](tasks.md#implementation-task-461e19c83579e7488b68fbf67af96e7ae69f2387a8258645e57af23860334103) · [`implementation-task-04ed94a6d95acabf97c2bb34fcf66c95aff57c19779889aba3c7c6d246901701`](tasks.md#implementation-task-04ed94a6d95acabf97c2bb34fcf66c95aff57c19779889aba3c7c6d246901701) · [`implementation-task-aa284673d758640dda5da10061db35c4f82112826dcb29c32d6bafe989fcdf4f`](tasks.md#implementation-task-aa284673d758640dda5da10061db35c4f82112826dcb29c32d6bafe989fcdf4f)
- **关联操作** `requestRequestInvoice`
- **来源** `story` `on-time-settlement` `#/steps/3` · `implementation` `route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post` · `acceptance` `["on-time-settlement__http__invoice__route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf__auth-unauthenticated","on-time-settlement__http__invoice__route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf__auth-unauthenticated#check"]` · `acceptance` `["on-time-settlement__neg__invoice__state-duplicate-singleton","on-time-settlement__neg__invoice__state-duplicate-singleton#reject"]`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · 来源 `service` · 详情读取 `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · 来源 `service` · 详情读取 `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · 来源 `service` · 详情读取 `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at` · 来源 `service` · 详情读取 `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **失败与恢复** `authorization` · `["on-time-settlement__http__invoice__route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf__auth-unauthenticated","on-time-settlement__http__invoice__route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["on-time-settlement__neg__invoice__state-duplicate-singleton","on-time-settlement__neg__invoice__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-1cc9587309d13b1219a19d65d1485bc669c58aef475c841789acdedbc3d40da8--bbb9fa002d3594f66fdaa5c3c849bf0e0dfd01a20b1a7c89344462982f1c3e61"></a>

#### `on-time-settlement` / `on-time-settlement#invoice`

- **故事步骤** `on-time-settlement` · `invoice`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `requestRequestInvoice` · `POST /freight-settlements/{contractId}/invoice` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post`
- **入口资格** 从 `on-time-settlement#paid` 提供的当前关系 `ev:request-invoice` 进入
- **场景前置** `on-time-settlement#paid`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-invoice`
- **详情读取** `readRequestInvoice` · `GET /invoice-requests/{invoiceRequestId}` · `#/paths/~1invoice-requests~1%7BinvoiceRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T05:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-invoice"` · `service-id` · `$["started_at"]` = `"2026-08-03T05:00:00Z"` · `service-time`
- **HTTP 义务** `on-time-settlement/on-time-settlement%23invoice/identity` · `on-time-settlement/on-time-settlement%23invoice/json-equal/%24%5B%22expired_at%22%5D` · `on-time-settlement/on-time-settlement%23invoice/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/on-time-settlement%23invoice/json-equal/%24%5B%22started_at%22%5D` · `on-time-settlement/on-time-settlement%23invoice/link/curies` · `on-time-settlement/on-time-settlement%23invoice/link/ev%3Aconfirm-invoice` · `on-time-settlement/on-time-settlement%23invoice/link/ev%3Acontract` · `on-time-settlement/on-time-settlement%23invoice/link/self` · `on-time-settlement/on-time-settlement%23invoice/location` · `on-time-settlement/on-time-settlement%23invoice/schema` · `on-time-settlement/on-time-settlement%23invoice/status`
- **客户端验收场景** `["interaction-1cc9587309d13b1219a19d65d1485bc669c58aef475c841789acdedbc3d40da8","on-time-settlement","on-time-settlement#invoice"]` · `story` `on-time-settlement` `#/steps/3` · `implementation` `route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post` · `acceptance` `["on-time-settlement__http__invoice__route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf__auth-unauthenticated","on-time-settlement__http__invoice__route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf__auth-unauthenticated#check"]` · `acceptance` `["on-time-settlement__neg__invoice__state-duplicate-singleton","on-time-settlement__neg__invoice__state-duplicate-singleton#reject"]` · `acceptance` `["on-time-settlement","on-time-settlement#invoice"]`
- **验收步骤** 执行 `requestRequestInvoice` → 观察 `client-obligation-57c9a92736d5bfb40d0d26524a58fed256b997f6633576113c6f6456fcbb81be`
- **停止条件** `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **客户端义务** `client-obligation-57c9a92736d5bfb40d0d26524a58fed256b997f6633576113c6f6456fcbb81be` · `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8` · `after-action` · `request` · `requestRequestInvoice` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `on-time-settlement/on-time-settlement%23invoice/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-647db4584f23f9f615cd4776f661d73d153ad60d25b13c981bb18d33d577b91e"></a>

### requestRequestInvoice

运费支付方凭《运费支付回执》向结算开票方提交《运费开票申请》，请按实付的800元开票。申请有效至8月6日 15:00（UTC）。

- **交互** `interaction-647db4584f23f9f615cd4776f661d73d153ad60d25b13c981bb18d33d577b91e`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#paid`
- **关联任务** [`implementation-task-461e19c83579e7488b68fbf67af96e7ae69f2387a8258645e57af23860334103`](tasks.md#implementation-task-461e19c83579e7488b68fbf67af96e7ae69f2387a8258645e57af23860334103) · [`implementation-task-04ed94a6d95acabf97c2bb34fcf66c95aff57c19779889aba3c7c6d246901701`](tasks.md#implementation-task-04ed94a6d95acabf97c2bb34fcf66c95aff57c19779889aba3c7c6d246901701) · [`implementation-task-aa284673d758640dda5da10061db35c4f82112826dcb29c32d6bafe989fcdf4f`](tasks.md#implementation-task-aa284673d758640dda5da10061db35c4f82112826dcb29c32d6bafe989fcdf4f)
- **关联操作** `requestRequestInvoice`
- **来源** `story` `late-settlement` `#/steps/3` · `implementation` `route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · 来源 `service` · 详情读取 `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · 来源 `service` · 详情读取 `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · 来源 `service` · 详情读取 `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at` · 来源 `service` · 详情读取 `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-647db4584f23f9f615cd4776f661d73d153ad60d25b13c981bb18d33d577b91e--823442759a57b6e0c88fe071b5a96475b0864c4bdfa52e8f23a6b5be669f66f9"></a>

#### `journey-late-delivery-settlement` / `late-settlement#invoice`

- **故事步骤** `late-settlement` · `invoice`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `requestRequestInvoice` · `POST /freight-settlements/{contractId}/invoice` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post`
- **入口资格** 从 `late-settlement#paid` 提供的当前关系 `ev:request-invoice` 进入
- **场景前置** `late-settlement#paid`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-invoice`
- **详情读取** `readRequestInvoice` · `GET /invoice-requests/{invoiceRequestId}` · `#/paths/~1invoice-requests~1%7BinvoiceRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-06T15:00:00Z"` · `derived` · `$["id"]` = `"late-settlement-invoice"` · `service-id` · `$["started_at"]` = `"2026-08-04T15:00:00Z"` · `service-time`
- **HTTP 义务** `journey-late-delivery-settlement/late-settlement%23invoice/identity` · `journey-late-delivery-settlement/late-settlement%23invoice/json-equal/%24%5B%22expired_at%22%5D` · `journey-late-delivery-settlement/late-settlement%23invoice/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/late-settlement%23invoice/json-equal/%24%5B%22started_at%22%5D` · `journey-late-delivery-settlement/late-settlement%23invoice/link/curies` · `journey-late-delivery-settlement/late-settlement%23invoice/link/ev%3Aconfirm-invoice` · `journey-late-delivery-settlement/late-settlement%23invoice/link/ev%3Acontract` · `journey-late-delivery-settlement/late-settlement%23invoice/link/self` · `journey-late-delivery-settlement/late-settlement%23invoice/location` · `journey-late-delivery-settlement/late-settlement%23invoice/schema` · `journey-late-delivery-settlement/late-settlement%23invoice/status`
- **客户端验收场景** `["interaction-647db4584f23f9f615cd4776f661d73d153ad60d25b13c981bb18d33d577b91e","journey-late-delivery-settlement","late-settlement#invoice"]` · `story` `late-settlement` `#/steps/3` · `implementation` `route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post` · `acceptance` `["journey-late-delivery-settlement","late-settlement#invoice"]`
- **验收步骤** 执行 `requestRequestInvoice` → 观察 `client-obligation-633fb5d2f980cc8616c9922682632c22b031002cd21ad7e4102873f8f2f7664c`
- **停止条件** `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **客户端义务** `client-obligation-633fb5d2f980cc8616c9922682632c22b031002cd21ad7e4102873f8f2f7664c` · `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8` · `after-action` · `request` · `requestRequestInvoice` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/late-settlement%23invoice/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-647db4584f23f9f615cd4776f661d73d153ad60d25b13c981bb18d33d577b91e--558169f60958c7f06bbfa6229e25aeb1be5524d08becfa9118b99ef79a8016c7"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-settlement#invoice`

- **故事步骤** `late-settlement` · `invoice`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `requestRequestInvoice` · `POST /freight-settlements/{contractId}/invoice` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post`
- **入口资格** 从 `late-settlement#paid` 提供的当前关系 `ev:request-invoice` 进入
- **场景前置** `late-settlement#paid`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-invoice`
- **详情读取** `readRequestInvoice` · `GET /invoice-requests/{invoiceRequestId}` · `#/paths/~1invoice-requests~1%7BinvoiceRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-06T15:00:00Z"` · `derived` · `$["id"]` = `"late-settlement-invoice"` · `service-id` · `$["started_at"]` = `"2026-08-04T15:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/late-settlement%23invoice/identity` · `read.context-freight-settlement-31cda1d92021/late-settlement%23invoice/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23invoice/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23invoice/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23invoice/link/curies` · `read.context-freight-settlement-31cda1d92021/late-settlement%23invoice/link/ev%3Aconfirm-invoice` · `read.context-freight-settlement-31cda1d92021/late-settlement%23invoice/link/ev%3Acontract` · `read.context-freight-settlement-31cda1d92021/late-settlement%23invoice/link/self` · `read.context-freight-settlement-31cda1d92021/late-settlement%23invoice/location` · `read.context-freight-settlement-31cda1d92021/late-settlement%23invoice/schema` · `read.context-freight-settlement-31cda1d92021/late-settlement%23invoice/status`
- **客户端验收场景** `["interaction-647db4584f23f9f615cd4776f661d73d153ad60d25b13c981bb18d33d577b91e","read.context-freight-settlement-31cda1d92021","late-settlement#invoice"]` · `story` `late-settlement` `#/steps/3` · `implementation` `route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","late-settlement#invoice"]`
- **验收步骤** 执行 `requestRequestInvoice` → 观察 `client-obligation-19f1802586714c7ac31c3db79cdaca9c429adae09156767bd4052b24842db750`
- **停止条件** `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **客户端义务** `client-obligation-19f1802586714c7ac31c3db79cdaca9c429adae09156767bd4052b24842db750` · `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8` · `after-action` · `request` · `requestRequestInvoice` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/late-settlement%23invoice/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-64af69c5713836349a8b39d25dcc41c6defd84ae91776f3aedda190be7661f2d"></a>

### requestRequestInvoice

运费支付方凭《运费支付回执》向结算开票方提交《运费开票申请》，请按实付的800元开票。申请有效至8月6日 15:00（UTC）。

- **交互** `interaction-64af69c5713836349a8b39d25dcc41c6defd84ae91776f3aedda190be7661f2d`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-settlement#paid`
- **关联任务** [`implementation-task-461e19c83579e7488b68fbf67af96e7ae69f2387a8258645e57af23860334103`](tasks.md#implementation-task-461e19c83579e7488b68fbf67af96e7ae69f2387a8258645e57af23860334103) · [`implementation-task-04ed94a6d95acabf97c2bb34fcf66c95aff57c19779889aba3c7c6d246901701`](tasks.md#implementation-task-04ed94a6d95acabf97c2bb34fcf66c95aff57c19779889aba3c7c6d246901701) · [`implementation-task-aa284673d758640dda5da10061db35c4f82112826dcb29c32d6bafe989fcdf4f`](tasks.md#implementation-task-aa284673d758640dda5da10061db35c4f82112826dcb29c32d6bafe989fcdf4f)
- **关联操作** `requestRequestInvoice`
- **来源** `story` `late-settlement` `#/steps/3` · `implementation` `route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` · 来源 `service` · 详情读取 `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.id` · 来源 `service` · 详情读取 `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.started_at` · 来源 `service` · 详情读取 `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **结果** `accepted` · `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf.expired_at` · 来源 `service` · 详情读取 `route.read.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`

<a id="cap-write-route-request-14c3f1c8-2e53-5d96-8-ae3f14a0526a7bacd9f728e120c5bccda4d0d6be8bb0972c9e8599ffc1575123--interaction-64af69c5713836349a8b39d25dcc41c6defd84ae91776f3aedda190be7661f2d--15c49450f688e055bd2300115294c4f2da95b118e719564c747e2245afc94565"></a>

#### `late-settlement` / `late-settlement#invoice`

- **故事步骤** `late-settlement` · `invoice`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `requestRequestInvoice` · `POST /freight-settlements/{contractId}/invoice` · `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post`
- **入口资格** 从 `late-settlement#paid` 提供的当前关系 `ev:request-invoice` 进入
- **场景前置** `late-settlement#paid`
- **资源绑定** `contractId` 来自 `capture_20_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-invoice`
- **详情读取** `readRequestInvoice` · `GET /invoice-requests/{invoiceRequestId}` · `#/paths/~1invoice-requests~1%7BinvoiceRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-06T15:00:00Z"` · `derived` · `$["id"]` = `"late-settlement-invoice"` · `service-id` · `$["started_at"]` = `"2026-08-04T15:00:00Z"` · `service-time`
- **HTTP 义务** `late-settlement/late-settlement%23invoice/identity` · `late-settlement/late-settlement%23invoice/json-equal/%24%5B%22expired_at%22%5D` · `late-settlement/late-settlement%23invoice/json-equal/%24%5B%22id%22%5D` · `late-settlement/late-settlement%23invoice/json-equal/%24%5B%22started_at%22%5D` · `late-settlement/late-settlement%23invoice/link/curies` · `late-settlement/late-settlement%23invoice/link/ev%3Aconfirm-invoice` · `late-settlement/late-settlement%23invoice/link/ev%3Acontract` · `late-settlement/late-settlement%23invoice/link/self` · `late-settlement/late-settlement%23invoice/location` · `late-settlement/late-settlement%23invoice/schema` · `late-settlement/late-settlement%23invoice/status`
- **客户端验收场景** `["interaction-64af69c5713836349a8b39d25dcc41c6defd84ae91776f3aedda190be7661f2d","late-settlement","late-settlement#invoice"]` · `story` `late-settlement` `#/steps/3` · `implementation` `route.request.14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf` `#/paths/~1freight-settlements~1%7BcontractId%7D~1invoice/post` · `acceptance` `["late-settlement","late-settlement#invoice"]`
- **验收步骤** 执行 `requestRequestInvoice` → 观察 `client-obligation-8253d1fa5a42bc2744d1e524d4e69a6540c62428bd8514ea766d3e227db0a920`
- **停止条件** `14c3f1c8-2e53-5d96-8aa5-0ee6d42529bf`
- **客户端义务** `client-obligation-8253d1fa5a42bc2744d1e524d4e69a6540c62428bd8514ea766d3e227db0a920` · `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8` · `after-action` · `request` · `requestRequestInvoice` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-settlement/late-settlement%23invoice/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a"></a>

## 发起撮合确认申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a`](slices/cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a.json)

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-0c5e2bcb816ed965ce32ac204536c6a1476bc20b27d0a573b8193769e3b402d5"></a>

### requestRequestDispatch

托运方凭《货物运单》向承运方提交《撮合确认申请》，请核实司机接单情况。申请有效至8月2日 12:00（UTC）。

- **交互** `interaction-0c5e2bcb816ed965ce32ac204536c6a1476bc20b27d0a573b8193769e3b402d5`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **关联任务** [`implementation-task-f1ce51061e36bc532a1866fc2f741e20c6e339801e3a6a5c3909e708d6a86b44`](tasks.md#implementation-task-f1ce51061e36bc532a1866fc2f741e20c6e339801e3a6a5c3909e708d6a86b44) · [`implementation-task-d1b9275fa96439be87846c69f998ae49d8f5dd51bdca47760a0052c67116627b`](tasks.md#implementation-task-d1b9275fa96439be87846c69f998ae49d8f5dd51bdca47760a0052c67116627b) · [`implementation-task-ee40cca6c267b6549627a3490000f735f342efb71f32046d28e4bd03b172c342`](tasks.md#implementation-task-ee40cca6c267b6549627a3490000f735f342efb71f32046d28e4bd03b172c342)
- **关联操作** `requestRequestDispatch`
- **来源** `story` `waybill-fulfillment` `#/steps/1` · `implementation` `route.request.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-0c5e2bcb816ed965ce32ac204536c6a1476bc20b27d0a573b8193769e3b402d5--242359f216fd59b674695c9789770a700df264a56741a7c039e1db761cb68e6d"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment#dispatch`

- **故事步骤** `waybill-fulfillment` · `dispatch`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `readRequestDispatch` · `GET /dispatch-requests/{dispatchRequestId}` · `#/paths/~1dispatch-requests~1%7BdispatchRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-dispatch"` · `service-id` · `$["started_at"]` = `"2026-08-01T12:00:00Z"` · `service-time`
- **HTTP 义务** `journey-late-delivery-settlement/waybill-fulfillment%23dispatch/identity` · `journey-late-delivery-settlement/waybill-fulfillment%23dispatch/json-equal/%24%5B%22expired_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23dispatch/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23dispatch/json-equal/%24%5B%22started_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23dispatch/link/curies` · `journey-late-delivery-settlement/waybill-fulfillment%23dispatch/link/ev%3Aconfirm-dispatch` · `journey-late-delivery-settlement/waybill-fulfillment%23dispatch/link/ev%3Acontract` · `journey-late-delivery-settlement/waybill-fulfillment%23dispatch/link/self` · `journey-late-delivery-settlement/waybill-fulfillment%23dispatch/location` · `journey-late-delivery-settlement/waybill-fulfillment%23dispatch/schema` · `journey-late-delivery-settlement/waybill-fulfillment%23dispatch/status`
- **客户端验收场景** `["interaction-0c5e2bcb816ed965ce32ac204536c6a1476bc20b27d0a573b8193769e3b402d5","journey-late-delivery-settlement","waybill-fulfillment#dispatch"]` · `story` `waybill-fulfillment` `#/steps/1` · `implementation` `route.request.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post` · `acceptance` `["journey-late-delivery-settlement","waybill-fulfillment#dispatch"]`
- **验收步骤** 执行 `requestRequestDispatch` → 观察 `client-obligation-81ace8e242c08b6d887ae2963b9c61ac30dc22d95c1350463699e77215dcee1c`
- **停止条件** `b825defb-c148-50ee-b88f-1ecc27c0f465`
- **客户端义务** `client-obligation-81ace8e242c08b6d887ae2963b9c61ac30dc22d95c1350463699e77215dcee1c` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/waybill-fulfillment%23dispatch/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-0c5e2bcb816ed965ce32ac204536c6a1476bc20b27d0a573b8193769e3b402d5--942e8ba96e137f5fcd22414bbd3b11a55733c283be15b3eafd6ef2eb0d6bd034"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment#dispatch`

- **故事步骤** `waybill-fulfillment` · `dispatch`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `readRequestDispatch` · `GET /dispatch-requests/{dispatchRequestId}` · `#/paths/~1dispatch-requests~1%7BdispatchRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-dispatch"` · `service-id` · `$["started_at"]` = `"2026-08-01T12:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23dispatch/identity` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23dispatch/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23dispatch/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23dispatch/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23dispatch/link/curies` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23dispatch/link/ev%3Aconfirm-dispatch` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23dispatch/link/ev%3Acontract` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23dispatch/link/self` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23dispatch/location` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23dispatch/schema` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23dispatch/status`
- **客户端验收场景** `["interaction-0c5e2bcb816ed965ce32ac204536c6a1476bc20b27d0a573b8193769e3b402d5","read.context-freight-settlement-31cda1d92021","waybill-fulfillment#dispatch"]` · `story` `waybill-fulfillment` `#/steps/1` · `implementation` `route.request.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","waybill-fulfillment#dispatch"]`
- **验收步骤** 执行 `requestRequestDispatch` → 观察 `client-obligation-91432cb15dda022d69fb1fdb11d606081ea69e2d5ed5b10df636851342e42404`
- **停止条件** `b825defb-c148-50ee-b88f-1ecc27c0f465`
- **客户端义务** `client-obligation-91432cb15dda022d69fb1fdb11d606081ea69e2d5ed5b10df636851342e42404` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23dispatch/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-63335190a3b3d2437b060d48dc6fa6e7ffd2933f153312ca215c519d1cf9b8a1"></a>

### requestRequestDispatch

托运方凭《货物运单》向承运方提交《撮合确认申请》，请核实司机接单情况。申请有效至8月2日 12:00（UTC）。

- **交互** `interaction-63335190a3b3d2437b060d48dc6fa6e7ffd2933f153312ca215c519d1cf9b8a1`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **关联任务** [`implementation-task-f1ce51061e36bc532a1866fc2f741e20c6e339801e3a6a5c3909e708d6a86b44`](tasks.md#implementation-task-f1ce51061e36bc532a1866fc2f741e20c6e339801e3a6a5c3909e708d6a86b44) · [`implementation-task-d1b9275fa96439be87846c69f998ae49d8f5dd51bdca47760a0052c67116627b`](tasks.md#implementation-task-d1b9275fa96439be87846c69f998ae49d8f5dd51bdca47760a0052c67116627b) · [`implementation-task-ee40cca6c267b6549627a3490000f735f342efb71f32046d28e4bd03b172c342`](tasks.md#implementation-task-ee40cca6c267b6549627a3490000f735f342efb71f32046d28e4bd03b172c342)
- **关联操作** `requestRequestDispatch`
- **来源** `story` `waybill-fulfillment` `#/steps/1` · `implementation` `route.request.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-63335190a3b3d2437b060d48dc6fa6e7ffd2933f153312ca215c519d1cf9b8a1--b05d46c2cf1a4e7bf1077e587d1e00804da2764bf9f4cf389673124a039f0697"></a>

#### `late-settlement` / `waybill-fulfillment#dispatch`

- **故事步骤** `waybill-fulfillment` · `dispatch`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `readRequestDispatch` · `GET /dispatch-requests/{dispatchRequestId}` · `#/paths/~1dispatch-requests~1%7BdispatchRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-dispatch"` · `service-id` · `$["started_at"]` = `"2026-08-01T12:00:00Z"` · `service-time`
- **HTTP 义务** `late-settlement/waybill-fulfillment%23dispatch/identity` · `late-settlement/waybill-fulfillment%23dispatch/json-equal/%24%5B%22expired_at%22%5D` · `late-settlement/waybill-fulfillment%23dispatch/json-equal/%24%5B%22id%22%5D` · `late-settlement/waybill-fulfillment%23dispatch/json-equal/%24%5B%22started_at%22%5D` · `late-settlement/waybill-fulfillment%23dispatch/link/curies` · `late-settlement/waybill-fulfillment%23dispatch/link/ev%3Aconfirm-dispatch` · `late-settlement/waybill-fulfillment%23dispatch/link/ev%3Acontract` · `late-settlement/waybill-fulfillment%23dispatch/link/self` · `late-settlement/waybill-fulfillment%23dispatch/location` · `late-settlement/waybill-fulfillment%23dispatch/schema` · `late-settlement/waybill-fulfillment%23dispatch/status`
- **客户端验收场景** `["interaction-63335190a3b3d2437b060d48dc6fa6e7ffd2933f153312ca215c519d1cf9b8a1","late-settlement","waybill-fulfillment#dispatch"]` · `story` `waybill-fulfillment` `#/steps/1` · `implementation` `route.request.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post` · `acceptance` `["late-settlement","waybill-fulfillment#dispatch"]`
- **验收步骤** 执行 `requestRequestDispatch` → 观察 `client-obligation-e311cc93a990671b27283c00dcbc80a359a1b960f84d91a9a4eef21fbd609bf4`
- **停止条件** `b825defb-c148-50ee-b88f-1ecc27c0f465`
- **客户端义务** `client-obligation-e311cc93a990671b27283c00dcbc80a359a1b960f84d91a9a4eef21fbd609bf4` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-settlement/waybill-fulfillment%23dispatch/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-63335190a3b3d2437b060d48dc6fa6e7ffd2933f153312ca215c519d1cf9b8a1--3e552551cf9fcbd158b2c75ca3190a03aa2aa53a6bbaa1ba6f323e5b8cceae06"></a>

#### `on-time-settlement` / `waybill-fulfillment#dispatch`

- **故事步骤** `waybill-fulfillment` · `dispatch`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `readRequestDispatch` · `GET /dispatch-requests/{dispatchRequestId}` · `#/paths/~1dispatch-requests~1%7BdispatchRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-dispatch"` · `service-id` · `$["started_at"]` = `"2026-08-01T12:00:00Z"` · `service-time`
- **HTTP 义务** `on-time-settlement/waybill-fulfillment%23dispatch/identity` · `on-time-settlement/waybill-fulfillment%23dispatch/json-equal/%24%5B%22expired_at%22%5D` · `on-time-settlement/waybill-fulfillment%23dispatch/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/waybill-fulfillment%23dispatch/json-equal/%24%5B%22started_at%22%5D` · `on-time-settlement/waybill-fulfillment%23dispatch/link/curies` · `on-time-settlement/waybill-fulfillment%23dispatch/link/ev%3Aconfirm-dispatch` · `on-time-settlement/waybill-fulfillment%23dispatch/link/ev%3Acontract` · `on-time-settlement/waybill-fulfillment%23dispatch/link/self` · `on-time-settlement/waybill-fulfillment%23dispatch/location` · `on-time-settlement/waybill-fulfillment%23dispatch/schema` · `on-time-settlement/waybill-fulfillment%23dispatch/status`
- **客户端验收场景** `["interaction-63335190a3b3d2437b060d48dc6fa6e7ffd2933f153312ca215c519d1cf9b8a1","on-time-settlement","waybill-fulfillment#dispatch"]` · `story` `waybill-fulfillment` `#/steps/1` · `implementation` `route.request.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post` · `acceptance` `["on-time-settlement","waybill-fulfillment#dispatch"]`
- **验收步骤** 执行 `requestRequestDispatch` → 观察 `client-obligation-0137127b3b8351ad17943eeafdbf7b741d3c49ba2324ec2dd21668bff232ac92`
- **停止条件** `b825defb-c148-50ee-b88f-1ecc27c0f465`
- **客户端义务** `client-obligation-0137127b3b8351ad17943eeafdbf7b741d3c49ba2324ec2dd21668bff232ac92` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `on-time-settlement/waybill-fulfillment%23dispatch/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-71fbfbb76e1da3f2066741219857976813ec5de364470bf124126699adf50d91"></a>

### requestRequestDispatch

托运方凭《货物运单》向承运方提交《撮合确认申请》，请核实司机接单情况。申请有效至8月2日 12:00（UTC）。

- **交互** `interaction-71fbfbb76e1da3f2066741219857976813ec5de364470bf124126699adf50d91`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **关联任务** [`implementation-task-f1ce51061e36bc532a1866fc2f741e20c6e339801e3a6a5c3909e708d6a86b44`](tasks.md#implementation-task-f1ce51061e36bc532a1866fc2f741e20c6e339801e3a6a5c3909e708d6a86b44) · [`implementation-task-d1b9275fa96439be87846c69f998ae49d8f5dd51bdca47760a0052c67116627b`](tasks.md#implementation-task-d1b9275fa96439be87846c69f998ae49d8f5dd51bdca47760a0052c67116627b) · [`implementation-task-ee40cca6c267b6549627a3490000f735f342efb71f32046d28e4bd03b172c342`](tasks.md#implementation-task-ee40cca6c267b6549627a3490000f735f342efb71f32046d28e4bd03b172c342)
- **关联操作** `requestRequestDispatch`
- **来源** `story` `waybill-fulfillment` `#/steps/1` · `implementation` `route.request.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post` · `acceptance` `["waybill-fulfillment__http__dispatch__route.request.b825defb-c148-50ee-b88f-1ecc27c0f465__auth-unauthenticated","waybill-fulfillment__http__dispatch__route.request.b825defb-c148-50ee-b88f-1ecc27c0f465__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__dispatch__state-duplicate-singleton","waybill-fulfillment__neg__dispatch__state-duplicate-singleton#reject"]`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **失败与恢复** `authorization` · `["waybill-fulfillment__http__dispatch__route.request.b825defb-c148-50ee-b88f-1ecc27c0f465__auth-unauthenticated","waybill-fulfillment__http__dispatch__route.request.b825defb-c148-50ee-b88f-1ecc27c0f465__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["waybill-fulfillment__neg__dispatch__state-duplicate-singleton","waybill-fulfillment__neg__dispatch__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-71fbfbb76e1da3f2066741219857976813ec5de364470bf124126699adf50d91--d6b0091f6b1bbc00e12506bbffc58934285dbaac3dc73f4145215031e4160eb2"></a>

#### `waybill-fulfillment` / `waybill-fulfillment#dispatch`

- **故事步骤** `waybill-fulfillment` · `dispatch`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `readRequestDispatch` · `GET /dispatch-requests/{dispatchRequestId}` · `#/paths/~1dispatch-requests~1%7BdispatchRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-dispatch"` · `service-id` · `$["started_at"]` = `"2026-08-01T12:00:00Z"` · `service-time`
- **HTTP 义务** `waybill-fulfillment/waybill-fulfillment%23dispatch/identity` · `waybill-fulfillment/waybill-fulfillment%23dispatch/json-equal/%24%5B%22expired_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23dispatch/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23dispatch/json-equal/%24%5B%22started_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23dispatch/link/curies` · `waybill-fulfillment/waybill-fulfillment%23dispatch/link/ev%3Aconfirm-dispatch` · `waybill-fulfillment/waybill-fulfillment%23dispatch/link/ev%3Acontract` · `waybill-fulfillment/waybill-fulfillment%23dispatch/link/self` · `waybill-fulfillment/waybill-fulfillment%23dispatch/location` · `waybill-fulfillment/waybill-fulfillment%23dispatch/schema` · `waybill-fulfillment/waybill-fulfillment%23dispatch/status`
- **客户端验收场景** `["interaction-71fbfbb76e1da3f2066741219857976813ec5de364470bf124126699adf50d91","waybill-fulfillment","waybill-fulfillment#dispatch"]` · `story` `waybill-fulfillment` `#/steps/1` · `implementation` `route.request.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post` · `acceptance` `["waybill-fulfillment__http__dispatch__route.request.b825defb-c148-50ee-b88f-1ecc27c0f465__auth-unauthenticated","waybill-fulfillment__http__dispatch__route.request.b825defb-c148-50ee-b88f-1ecc27c0f465__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__dispatch__state-duplicate-singleton","waybill-fulfillment__neg__dispatch__state-duplicate-singleton#reject"]` · `acceptance` `["waybill-fulfillment","waybill-fulfillment#dispatch"]`
- **验收步骤** 执行 `requestRequestDispatch` → 观察 `client-obligation-94dbd34739fda6c824482d5f6ea1f265536adc053fb801b83b813278c9d163ce`
- **停止条件** `b825defb-c148-50ee-b88f-1ecc27c0f465`
- **客户端义务** `client-obligation-94dbd34739fda6c824482d5f6ea1f265536adc053fb801b83b813278c9d163ce` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `waybill-fulfillment/waybill-fulfillment%23dispatch/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-cad5d0fa93a29ce093705ad3235cd217096a27b4bb4f77cbef9ad08ce426f49b"></a>

### requestRequestDispatch

托运方凭《货物运单》向承运方提交《撮合确认申请》，请核实司机接单情况。申请有效至8月2日 12:00（UTC）。

- **交互** `interaction-cad5d0fa93a29ce093705ad3235cd217096a27b4bb4f77cbef9ad08ce426f49b`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **关联任务** [`implementation-task-f1ce51061e36bc532a1866fc2f741e20c6e339801e3a6a5c3909e708d6a86b44`](tasks.md#implementation-task-f1ce51061e36bc532a1866fc2f741e20c6e339801e3a6a5c3909e708d6a86b44) · [`implementation-task-d1b9275fa96439be87846c69f998ae49d8f5dd51bdca47760a0052c67116627b`](tasks.md#implementation-task-d1b9275fa96439be87846c69f998ae49d8f5dd51bdca47760a0052c67116627b) · [`implementation-task-ee40cca6c267b6549627a3490000f735f342efb71f32046d28e4bd03b172c342`](tasks.md#implementation-task-ee40cca6c267b6549627a3490000f735f342efb71f32046d28e4bd03b172c342)
- **关联操作** `requestRequestDispatch`
- **来源** `story` `waybill-fulfillment` `#/steps/1` · `implementation` `route.request.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.id` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.started_at` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`
- **结果** `accepted` · `b825defb-c148-50ee-b88f-1ecc27c0f465.expired_at` · 来源 `service` · 详情读取 `route.read.b825defb-c148-50ee-b88f-1ecc27c0f465`

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-cad5d0fa93a29ce093705ad3235cd217096a27b4bb4f77cbef9ad08ce426f49b--73643761fcc1d9f454dbc09d5384741048e3a6cafc4751eb76461470e9ca837d"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment#dispatch`

- **故事步骤** `waybill-fulfillment` · `dispatch`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `readRequestDispatch` · `GET /dispatch-requests/{dispatchRequestId}` · `#/paths/~1dispatch-requests~1%7BdispatchRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-dispatch"` · `service-id` · `$["started_at"]` = `"2026-08-01T12:00:00Z"` · `service-time`
- **HTTP 义务** `late-waybill-fulfillment/waybill-fulfillment%23dispatch/identity` · `late-waybill-fulfillment/waybill-fulfillment%23dispatch/json-equal/%24%5B%22expired_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23dispatch/json-equal/%24%5B%22id%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23dispatch/json-equal/%24%5B%22started_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23dispatch/link/curies` · `late-waybill-fulfillment/waybill-fulfillment%23dispatch/link/ev%3Aconfirm-dispatch` · `late-waybill-fulfillment/waybill-fulfillment%23dispatch/link/ev%3Acontract` · `late-waybill-fulfillment/waybill-fulfillment%23dispatch/link/self` · `late-waybill-fulfillment/waybill-fulfillment%23dispatch/location` · `late-waybill-fulfillment/waybill-fulfillment%23dispatch/schema` · `late-waybill-fulfillment/waybill-fulfillment%23dispatch/status`
- **客户端验收场景** `["interaction-cad5d0fa93a29ce093705ad3235cd217096a27b4bb4f77cbef9ad08ce426f49b","late-waybill-fulfillment","waybill-fulfillment#dispatch"]` · `story` `waybill-fulfillment` `#/steps/1` · `implementation` `route.request.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post` · `acceptance` `["late-waybill-fulfillment","waybill-fulfillment#dispatch"]`
- **验收步骤** 执行 `requestRequestDispatch` → 观察 `client-obligation-ef6d3529f3ab38b9be0032dece3daade6f9df585045c8332f854262758e04e0e`
- **停止条件** `b825defb-c148-50ee-b88f-1ecc27c0f465`
- **客户端义务** `client-obligation-ef6d3529f3ab38b9be0032dece3daade6f9df585045c8332f854262758e04e0e` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-waybill-fulfillment/waybill-fulfillment%23dispatch/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-cad5d0fa93a29ce093705ad3235cd217096a27b4bb4f77cbef9ad08ce426f49b--7180e6a2c0a96ee6249b6e5955d1703dc2e6d25133e4342552125b62a35758a3"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment#dispatch`

- **故事步骤** `waybill-fulfillment` · `dispatch`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `readRequestDispatch` · `GET /dispatch-requests/{dispatchRequestId}` · `#/paths/~1dispatch-requests~1%7BdispatchRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-dispatch"` · `service-id` · `$["started_at"]` = `"2026-08-01T12:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23dispatch/identity` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23dispatch/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23dispatch/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23dispatch/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23dispatch/link/curies` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23dispatch/link/ev%3Aconfirm-dispatch` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23dispatch/link/ev%3Acontract` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23dispatch/link/self` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23dispatch/location` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23dispatch/schema` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23dispatch/status`
- **客户端验收场景** `["interaction-cad5d0fa93a29ce093705ad3235cd217096a27b4bb4f77cbef9ad08ce426f49b","read.context-freight-matching-e798b29cf8b1","waybill-fulfillment#dispatch"]` · `story` `waybill-fulfillment` `#/steps/1` · `implementation` `route.request.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post` · `acceptance` `["read.context-freight-matching-e798b29cf8b1","waybill-fulfillment#dispatch"]`
- **验收步骤** 执行 `requestRequestDispatch` → 观察 `client-obligation-9b3c60c92a723d1e169be067800280ea6aa0c58f7ccc214c6e8ace6384565c45`
- **停止条件** `b825defb-c148-50ee-b88f-1ecc27c0f465`
- **客户端义务** `client-obligation-9b3c60c92a723d1e169be067800280ea6aa0c58f7ccc214c6e8ace6384565c45` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23dispatch/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-b825defb-c148-50ee-b-074612443aa971ca06f62d64db02d51742eb17b4c7d42259f105819f36ef4c0a--interaction-cad5d0fa93a29ce093705ad3235cd217096a27b4bb4f77cbef9ad08ce426f49b--7eb61c3ba7f98edf50655deb51cf8a7449067e8539903eda53e5e9f04dd6043e"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment#dispatch`

- **故事步骤** `waybill-fulfillment` · `dispatch`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestDispatch` · `POST /waybills/{contractId}/dispatch` · `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post`
- **入口资格** 从 `waybill-fulfillment#dispatch#discover` 提供的当前关系 `ev:request-dispatch` 进入
- **场景前置** `waybill-fulfillment#waybill` · `waybill-fulfillment#dispatch#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-dispatch`
- **详情读取** `readRequestDispatch` · `GET /dispatch-requests/{dispatchRequestId}` · `#/paths/~1dispatch-requests~1%7BdispatchRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T12:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-dispatch"` · `service-id` · `$["started_at"]` = `"2026-08-01T12:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23dispatch/identity` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23dispatch/json-equal/%24%5B%22expired_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23dispatch/json-equal/%24%5B%22id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23dispatch/json-equal/%24%5B%22started_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23dispatch/link/curies` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23dispatch/link/ev%3Aconfirm-dispatch` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23dispatch/link/ev%3Acontract` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23dispatch/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23dispatch/location` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23dispatch/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23dispatch/status`
- **客户端验收场景** `["interaction-cad5d0fa93a29ce093705ad3235cd217096a27b4bb4f77cbef9ad08ce426f49b","read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment#dispatch"]` · `story` `waybill-fulfillment` `#/steps/1` · `implementation` `route.request.b825defb-c148-50ee-b88f-1ecc27c0f465` `#/paths/~1waybills~1%7BcontractId%7D~1dispatch/post` · `acceptance` `["read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment#dispatch"]`
- **验收步骤** 执行 `requestRequestDispatch` → 观察 `client-obligation-d0818d7c78e71fb3f5d16c406ba136b50d48e57fffc381086c0cad5e7d223f65`
- **停止条件** `b825defb-c148-50ee-b88f-1ecc27c0f465`
- **客户端义务** `client-obligation-d0818d7c78e71fb3f5d16c406ba136b50d48e57fffc381086c0cad5e7d223f65` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestDispatch` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23dispatch/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23"></a>

## 发起装货申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23`](slices/cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23.json)

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-5d78c41aac62cdd02f8a3ce0bfcb5623d4d0d8e94d46e838270a3dc8268299d2"></a>

### requestRequestLoading

托运方凭《平台撮合回执》向承运方发出《装货申请》，安排司机装货。申请截止时间为8月2日 13:00（UTC）。

- **交互** `interaction-5d78c41aac62cdd02f8a3ce0bfcb5623d4d0d8e94d46e838270a3dc8268299d2`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **关联任务** [`implementation-task-76df1ab23efd1208287f1a7544f21173450d9d302193b2b839c3cd80fe6efbf7`](tasks.md#implementation-task-76df1ab23efd1208287f1a7544f21173450d9d302193b2b839c3cd80fe6efbf7) · [`implementation-task-62257a3991bad1d33f24ac23befaed414c38d38d941c145d58b546c094cc66fc`](tasks.md#implementation-task-62257a3991bad1d33f24ac23befaed414c38d38d941c145d58b546c094cc66fc) · [`implementation-task-1ba731d9fb7236af84585b03cef035b590df544cd65679586f1c05e77de26f5a`](tasks.md#implementation-task-1ba731d9fb7236af84585b03cef035b590df544cd65679586f1c05e77de26f5a)
- **关联操作** `requestRequestLoading`
- **来源** `story` `waybill-fulfillment` `#/steps/3` · `implementation` `route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-5d78c41aac62cdd02f8a3ce0bfcb5623d4d0d8e94d46e838270a3dc8268299d2--0f2b5de8cfe250fa59dc03858bbbc82e68dcfbb509eb036369569f5716fd7da2"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment#load`

- **故事步骤** `waybill-fulfillment` · `load`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading` · `#/paths/~1waybills~1%7BcontractId%7D~1loading/post`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `readRequestLoading` · `GET /loading-requests/{loadingRequestId}` · `#/paths/~1loading-requests~1%7BloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-load"` · `service-id` · `$["started_at"]` = `"2026-08-01T13:00:00Z"` · `service-time`
- **HTTP 义务** `late-waybill-fulfillment/waybill-fulfillment%23load/identity` · `late-waybill-fulfillment/waybill-fulfillment%23load/json-equal/%24%5B%22expired_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23load/json-equal/%24%5B%22id%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23load/json-equal/%24%5B%22started_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23load/link/curies` · `late-waybill-fulfillment/waybill-fulfillment%23load/link/ev%3Aconfirm-loading` · `late-waybill-fulfillment/waybill-fulfillment%23load/link/ev%3Acontract` · `late-waybill-fulfillment/waybill-fulfillment%23load/link/self` · `late-waybill-fulfillment/waybill-fulfillment%23load/location` · `late-waybill-fulfillment/waybill-fulfillment%23load/schema` · `late-waybill-fulfillment/waybill-fulfillment%23load/status`
- **客户端验收场景** `["interaction-5d78c41aac62cdd02f8a3ce0bfcb5623d4d0d8e94d46e838270a3dc8268299d2","late-waybill-fulfillment","waybill-fulfillment#load"]` · `story` `waybill-fulfillment` `#/steps/3` · `implementation` `route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/post` · `acceptance` `["late-waybill-fulfillment","waybill-fulfillment#load"]`
- **验收步骤** 执行 `requestRequestLoading` → 观察 `client-obligation-6a0d1780266879f5a844d139acbe07f6c5b1372bd04dfcf5d0ebb0d9464562c0`
- **停止条件** `ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **客户端义务** `client-obligation-6a0d1780266879f5a844d139acbe07f6c5b1372bd04dfcf5d0ebb0d9464562c0` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestLoading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-waybill-fulfillment/waybill-fulfillment%23load/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-5d78c41aac62cdd02f8a3ce0bfcb5623d4d0d8e94d46e838270a3dc8268299d2--ac68a501cf1e321e9603da4e633b716f21c070c52dfe5a39c5267d611a7d6d46"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment#load`

- **故事步骤** `waybill-fulfillment` · `load`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading` · `#/paths/~1waybills~1%7BcontractId%7D~1loading/post`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `readRequestLoading` · `GET /loading-requests/{loadingRequestId}` · `#/paths/~1loading-requests~1%7BloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-load"` · `service-id` · `$["started_at"]` = `"2026-08-01T13:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23load/identity` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23load/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23load/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23load/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23load/link/curies` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23load/link/ev%3Aconfirm-loading` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23load/link/ev%3Acontract` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23load/link/self` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23load/location` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23load/schema` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23load/status`
- **客户端验收场景** `["interaction-5d78c41aac62cdd02f8a3ce0bfcb5623d4d0d8e94d46e838270a3dc8268299d2","read.context-freight-matching-e798b29cf8b1","waybill-fulfillment#load"]` · `story` `waybill-fulfillment` `#/steps/3` · `implementation` `route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/post` · `acceptance` `["read.context-freight-matching-e798b29cf8b1","waybill-fulfillment#load"]`
- **验收步骤** 执行 `requestRequestLoading` → 观察 `client-obligation-23dfc2d35c673b54ee25f76f64cc04f20734c563f26c777ee54a10b994d1784e`
- **停止条件** `ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **客户端义务** `client-obligation-23dfc2d35c673b54ee25f76f64cc04f20734c563f26c777ee54a10b994d1784e` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestLoading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23load/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-5d78c41aac62cdd02f8a3ce0bfcb5623d4d0d8e94d46e838270a3dc8268299d2--db909d84f5d698c8cfecf52174e3dde6d9c502a7341c5bbe60e8419db85ee0c1"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment#load`

- **故事步骤** `waybill-fulfillment` · `load`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading` · `#/paths/~1waybills~1%7BcontractId%7D~1loading/post`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `readRequestLoading` · `GET /loading-requests/{loadingRequestId}` · `#/paths/~1loading-requests~1%7BloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-load"` · `service-id` · `$["started_at"]` = `"2026-08-01T13:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23load/identity` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23load/json-equal/%24%5B%22expired_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23load/json-equal/%24%5B%22id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23load/json-equal/%24%5B%22started_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23load/link/curies` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23load/link/ev%3Aconfirm-loading` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23load/link/ev%3Acontract` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23load/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23load/location` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23load/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23load/status`
- **客户端验收场景** `["interaction-5d78c41aac62cdd02f8a3ce0bfcb5623d4d0d8e94d46e838270a3dc8268299d2","read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment#load"]` · `story` `waybill-fulfillment` `#/steps/3` · `implementation` `route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/post` · `acceptance` `["read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment#load"]`
- **验收步骤** 执行 `requestRequestLoading` → 观察 `client-obligation-26ea7a7bba0b1a8d90ccd5d75272fe5b36613f41c49d16583bc80a5ee5a9d389`
- **停止条件** `ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **客户端义务** `client-obligation-26ea7a7bba0b1a8d90ccd5d75272fe5b36613f41c49d16583bc80a5ee5a9d389` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestLoading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23load/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-795a8fd5585e773a9592bc4c638ecbc959760d0a491c1e76cff0d1a6de7e3f42"></a>

### requestRequestLoading

托运方凭《平台撮合回执》向承运方发出《装货申请》，安排司机装货。申请截止时间为8月2日 13:00（UTC）。

- **交互** `interaction-795a8fd5585e773a9592bc4c638ecbc959760d0a491c1e76cff0d1a6de7e3f42`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **关联任务** [`implementation-task-76df1ab23efd1208287f1a7544f21173450d9d302193b2b839c3cd80fe6efbf7`](tasks.md#implementation-task-76df1ab23efd1208287f1a7544f21173450d9d302193b2b839c3cd80fe6efbf7) · [`implementation-task-62257a3991bad1d33f24ac23befaed414c38d38d941c145d58b546c094cc66fc`](tasks.md#implementation-task-62257a3991bad1d33f24ac23befaed414c38d38d941c145d58b546c094cc66fc) · [`implementation-task-1ba731d9fb7236af84585b03cef035b590df544cd65679586f1c05e77de26f5a`](tasks.md#implementation-task-1ba731d9fb7236af84585b03cef035b590df544cd65679586f1c05e77de26f5a)
- **关联操作** `requestRequestLoading`
- **来源** `story` `waybill-fulfillment` `#/steps/3` · `implementation` `route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/post` · `acceptance` `["waybill-fulfillment__http__load__route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83__auth-unauthenticated","waybill-fulfillment__http__load__route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__load__state-duplicate-singleton","waybill-fulfillment__neg__load__state-duplicate-singleton#reject"]`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **失败与恢复** `authorization` · `["waybill-fulfillment__http__load__route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83__auth-unauthenticated","waybill-fulfillment__http__load__route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["waybill-fulfillment__neg__load__state-duplicate-singleton","waybill-fulfillment__neg__load__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-795a8fd5585e773a9592bc4c638ecbc959760d0a491c1e76cff0d1a6de7e3f42--d6df544a48657c4f5d389b181004566df1c1a1f432b958644db7217593effb72"></a>

#### `waybill-fulfillment` / `waybill-fulfillment#load`

- **故事步骤** `waybill-fulfillment` · `load`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading` · `#/paths/~1waybills~1%7BcontractId%7D~1loading/post`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `readRequestLoading` · `GET /loading-requests/{loadingRequestId}` · `#/paths/~1loading-requests~1%7BloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-load"` · `service-id` · `$["started_at"]` = `"2026-08-01T13:00:00Z"` · `service-time`
- **HTTP 义务** `waybill-fulfillment/waybill-fulfillment%23load/identity` · `waybill-fulfillment/waybill-fulfillment%23load/json-equal/%24%5B%22expired_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23load/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23load/json-equal/%24%5B%22started_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23load/link/curies` · `waybill-fulfillment/waybill-fulfillment%23load/link/ev%3Aconfirm-loading` · `waybill-fulfillment/waybill-fulfillment%23load/link/ev%3Acontract` · `waybill-fulfillment/waybill-fulfillment%23load/link/self` · `waybill-fulfillment/waybill-fulfillment%23load/location` · `waybill-fulfillment/waybill-fulfillment%23load/schema` · `waybill-fulfillment/waybill-fulfillment%23load/status`
- **客户端验收场景** `["interaction-795a8fd5585e773a9592bc4c638ecbc959760d0a491c1e76cff0d1a6de7e3f42","waybill-fulfillment","waybill-fulfillment#load"]` · `story` `waybill-fulfillment` `#/steps/3` · `implementation` `route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/post` · `acceptance` `["waybill-fulfillment__http__load__route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83__auth-unauthenticated","waybill-fulfillment__http__load__route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__load__state-duplicate-singleton","waybill-fulfillment__neg__load__state-duplicate-singleton#reject"]` · `acceptance` `["waybill-fulfillment","waybill-fulfillment#load"]`
- **验收步骤** 执行 `requestRequestLoading` → 观察 `client-obligation-2ac0840231058e0523bc5bf159ac34b5a279e57ae2285bd2e208736e6b40e964`
- **停止条件** `ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **客户端义务** `client-obligation-2ac0840231058e0523bc5bf159ac34b5a279e57ae2285bd2e208736e6b40e964` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestLoading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `waybill-fulfillment/waybill-fulfillment%23load/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-ace2db4e0a851a13039fe26a5814f614a5ca3545dd933361a1159d8071d6219d"></a>

### requestRequestLoading

托运方凭《平台撮合回执》向承运方发出《装货申请》，安排司机装货。申请截止时间为8月2日 13:00（UTC）。

- **交互** `interaction-ace2db4e0a851a13039fe26a5814f614a5ca3545dd933361a1159d8071d6219d`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **关联任务** [`implementation-task-76df1ab23efd1208287f1a7544f21173450d9d302193b2b839c3cd80fe6efbf7`](tasks.md#implementation-task-76df1ab23efd1208287f1a7544f21173450d9d302193b2b839c3cd80fe6efbf7) · [`implementation-task-62257a3991bad1d33f24ac23befaed414c38d38d941c145d58b546c094cc66fc`](tasks.md#implementation-task-62257a3991bad1d33f24ac23befaed414c38d38d941c145d58b546c094cc66fc) · [`implementation-task-1ba731d9fb7236af84585b03cef035b590df544cd65679586f1c05e77de26f5a`](tasks.md#implementation-task-1ba731d9fb7236af84585b03cef035b590df544cd65679586f1c05e77de26f5a)
- **关联操作** `requestRequestLoading`
- **来源** `story` `waybill-fulfillment` `#/steps/3` · `implementation` `route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-ace2db4e0a851a13039fe26a5814f614a5ca3545dd933361a1159d8071d6219d--571c65f8023e3f47a69374a698a94e1d8555807c60047bac4c846320ef9bee56"></a>

#### `late-settlement` / `waybill-fulfillment#load`

- **故事步骤** `waybill-fulfillment` · `load`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading` · `#/paths/~1waybills~1%7BcontractId%7D~1loading/post`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `readRequestLoading` · `GET /loading-requests/{loadingRequestId}` · `#/paths/~1loading-requests~1%7BloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-load"` · `service-id` · `$["started_at"]` = `"2026-08-01T13:00:00Z"` · `service-time`
- **HTTP 义务** `late-settlement/waybill-fulfillment%23load/identity` · `late-settlement/waybill-fulfillment%23load/json-equal/%24%5B%22expired_at%22%5D` · `late-settlement/waybill-fulfillment%23load/json-equal/%24%5B%22id%22%5D` · `late-settlement/waybill-fulfillment%23load/json-equal/%24%5B%22started_at%22%5D` · `late-settlement/waybill-fulfillment%23load/link/curies` · `late-settlement/waybill-fulfillment%23load/link/ev%3Aconfirm-loading` · `late-settlement/waybill-fulfillment%23load/link/ev%3Acontract` · `late-settlement/waybill-fulfillment%23load/link/self` · `late-settlement/waybill-fulfillment%23load/location` · `late-settlement/waybill-fulfillment%23load/schema` · `late-settlement/waybill-fulfillment%23load/status`
- **客户端验收场景** `["interaction-ace2db4e0a851a13039fe26a5814f614a5ca3545dd933361a1159d8071d6219d","late-settlement","waybill-fulfillment#load"]` · `story` `waybill-fulfillment` `#/steps/3` · `implementation` `route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/post` · `acceptance` `["late-settlement","waybill-fulfillment#load"]`
- **验收步骤** 执行 `requestRequestLoading` → 观察 `client-obligation-c014a28aec296f17e42784ef5643639edc75817545c3bf92afb88b1525640873`
- **停止条件** `ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **客户端义务** `client-obligation-c014a28aec296f17e42784ef5643639edc75817545c3bf92afb88b1525640873` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestLoading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-settlement/waybill-fulfillment%23load/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-ace2db4e0a851a13039fe26a5814f614a5ca3545dd933361a1159d8071d6219d--9c3a380aab6805364e1d10e13257ff79520de24f687e62110e975ad820360075"></a>

#### `on-time-settlement` / `waybill-fulfillment#load`

- **故事步骤** `waybill-fulfillment` · `load`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading` · `#/paths/~1waybills~1%7BcontractId%7D~1loading/post`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `readRequestLoading` · `GET /loading-requests/{loadingRequestId}` · `#/paths/~1loading-requests~1%7BloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-load"` · `service-id` · `$["started_at"]` = `"2026-08-01T13:00:00Z"` · `service-time`
- **HTTP 义务** `on-time-settlement/waybill-fulfillment%23load/identity` · `on-time-settlement/waybill-fulfillment%23load/json-equal/%24%5B%22expired_at%22%5D` · `on-time-settlement/waybill-fulfillment%23load/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/waybill-fulfillment%23load/json-equal/%24%5B%22started_at%22%5D` · `on-time-settlement/waybill-fulfillment%23load/link/curies` · `on-time-settlement/waybill-fulfillment%23load/link/ev%3Aconfirm-loading` · `on-time-settlement/waybill-fulfillment%23load/link/ev%3Acontract` · `on-time-settlement/waybill-fulfillment%23load/link/self` · `on-time-settlement/waybill-fulfillment%23load/location` · `on-time-settlement/waybill-fulfillment%23load/schema` · `on-time-settlement/waybill-fulfillment%23load/status`
- **客户端验收场景** `["interaction-ace2db4e0a851a13039fe26a5814f614a5ca3545dd933361a1159d8071d6219d","on-time-settlement","waybill-fulfillment#load"]` · `story` `waybill-fulfillment` `#/steps/3` · `implementation` `route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/post` · `acceptance` `["on-time-settlement","waybill-fulfillment#load"]`
- **验收步骤** 执行 `requestRequestLoading` → 观察 `client-obligation-11ed0c81a94de2c3255fce8bf3e08a8026abd5c117f30bdebcd7b97fb3f6b8d0`
- **停止条件** `ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **客户端义务** `client-obligation-11ed0c81a94de2c3255fce8bf3e08a8026abd5c117f30bdebcd7b97fb3f6b8d0` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestLoading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `on-time-settlement/waybill-fulfillment%23load/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-ca46e7270db25ce9d8a86dda84ef2e4b5765cad8fadfe992a4b2bc300c4a9d2a"></a>

### requestRequestLoading

托运方凭《平台撮合回执》向承运方发出《装货申请》，安排司机装货。申请截止时间为8月2日 13:00（UTC）。

- **交互** `interaction-ca46e7270db25ce9d8a86dda84ef2e4b5765cad8fadfe992a4b2bc300c4a9d2a`
- **角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **业务前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **关联任务** [`implementation-task-76df1ab23efd1208287f1a7544f21173450d9d302193b2b839c3cd80fe6efbf7`](tasks.md#implementation-task-76df1ab23efd1208287f1a7544f21173450d9d302193b2b839c3cd80fe6efbf7) · [`implementation-task-62257a3991bad1d33f24ac23befaed414c38d38d941c145d58b546c094cc66fc`](tasks.md#implementation-task-62257a3991bad1d33f24ac23befaed414c38d38d941c145d58b546c094cc66fc) · [`implementation-task-1ba731d9fb7236af84585b03cef035b590df544cd65679586f1c05e77de26f5a`](tasks.md#implementation-task-1ba731d9fb7236af84585b03cef035b590df544cd65679586f1c05e77de26f5a)
- **关联操作** `requestRequestLoading`
- **来源** `story` `waybill-fulfillment` `#/steps/3` · `implementation` `route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.id` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.started_at` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **结果** `accepted` · `ebfd2d23-a7e1-5b3b-a521-24583c363d83.expired_at` · 来源 `service` · 详情读取 `route.read.ebfd2d23-a7e1-5b3b-a521-24583c363d83`

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-ca46e7270db25ce9d8a86dda84ef2e4b5765cad8fadfe992a4b2bc300c4a9d2a--62e4f7435653a5513ac51ad5fbc94811e32329aa210a22b9569a79f7e9919000"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment#load`

- **故事步骤** `waybill-fulfillment` · `load`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading` · `#/paths/~1waybills~1%7BcontractId%7D~1loading/post`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `readRequestLoading` · `GET /loading-requests/{loadingRequestId}` · `#/paths/~1loading-requests~1%7BloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-load"` · `service-id` · `$["started_at"]` = `"2026-08-01T13:00:00Z"` · `service-time`
- **HTTP 义务** `journey-late-delivery-settlement/waybill-fulfillment%23load/identity` · `journey-late-delivery-settlement/waybill-fulfillment%23load/json-equal/%24%5B%22expired_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23load/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23load/json-equal/%24%5B%22started_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23load/link/curies` · `journey-late-delivery-settlement/waybill-fulfillment%23load/link/ev%3Aconfirm-loading` · `journey-late-delivery-settlement/waybill-fulfillment%23load/link/ev%3Acontract` · `journey-late-delivery-settlement/waybill-fulfillment%23load/link/self` · `journey-late-delivery-settlement/waybill-fulfillment%23load/location` · `journey-late-delivery-settlement/waybill-fulfillment%23load/schema` · `journey-late-delivery-settlement/waybill-fulfillment%23load/status`
- **客户端验收场景** `["interaction-ca46e7270db25ce9d8a86dda84ef2e4b5765cad8fadfe992a4b2bc300c4a9d2a","journey-late-delivery-settlement","waybill-fulfillment#load"]` · `story` `waybill-fulfillment` `#/steps/3` · `implementation` `route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/post` · `acceptance` `["journey-late-delivery-settlement","waybill-fulfillment#load"]`
- **验收步骤** 执行 `requestRequestLoading` → 观察 `client-obligation-075282442a019c57563ef5a1bacbdbcc8f7d6116fdb77cb3bc403996a3c82417`
- **停止条件** `ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **客户端义务** `client-obligation-075282442a019c57563ef5a1bacbdbcc8f7d6116fdb77cb3bc403996a3c82417` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestLoading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/waybill-fulfillment%23load/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-ebfd2d23-a7e1-5b3b-a-e0d15fe9bebc2e8b630a40eef7ccb70cd3da8f980ef2f84d7588389b35d50c23--interaction-ca46e7270db25ce9d8a86dda84ef2e4b5765cad8fadfe992a4b2bc300c4a9d2a--80426580f51b63e9866d3c825e673889a14ddfa47fa90c0f9c3d2b49f477f675"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment#load`

- **故事步骤** `waybill-fulfillment` · `load`
- **执行角色** `1adcf302-bead-54f7-93cf-98115bcce8a3`
- **入口操作** `requestRequestLoading` · `POST /waybills/{contractId}/loading` · `#/paths/~1waybills~1%7BcontractId%7D~1loading/post`
- **入口资格** 从 `waybill-fulfillment#load#discover` 提供的当前关系 `ev:request-loading` 进入
- **场景前置** `waybill-fulfillment#matched` · `waybill-fulfillment#load#discover`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-loading`
- **详情读取** `readRequestLoading` · `GET /loading-requests/{loadingRequestId}` · `#/paths/~1loading-requests~1%7BloadingRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-02T13:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-load"` · `service-id` · `$["started_at"]` = `"2026-08-01T13:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23load/identity` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23load/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23load/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23load/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23load/link/curies` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23load/link/ev%3Aconfirm-loading` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23load/link/ev%3Acontract` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23load/link/self` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23load/location` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23load/schema` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23load/status`
- **客户端验收场景** `["interaction-ca46e7270db25ce9d8a86dda84ef2e4b5765cad8fadfe992a4b2bc300c4a9d2a","read.context-freight-settlement-31cda1d92021","waybill-fulfillment#load"]` · `story` `waybill-fulfillment` `#/steps/3` · `implementation` `route.request.ebfd2d23-a7e1-5b3b-a521-24583c363d83` `#/paths/~1waybills~1%7BcontractId%7D~1loading/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","waybill-fulfillment#load"]`
- **验收步骤** 执行 `requestRequestLoading` → 观察 `client-obligation-6edc47df080df5dee1da354c65214dd7c03134a795733ac3538bf4ec1dc7f9ac`
- **停止条件** `ebfd2d23-a7e1-5b3b-a521-24583c363d83`
- **客户端义务** `client-obligation-6edc47df080df5dee1da354c65214dd7c03134a795733ac3538bf4ec1dc7f9ac` · `1adcf302-bead-54f7-93cf-98115bcce8a3` · `after-action` · `request` · `requestRequestLoading` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23load/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f"></a>

## 发起货物签收申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f`](slices/cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f.json)

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-54d23ae855f2be1e4989f1efecf8fceee6525c28d9e984e37336c5ce2ae4b84c"></a>

### requestRequestCargoSignoff

承运方凭《卸货送达回执》向托运方发出《货物签收申请》，请核对封签并签收。签收申请有效至8月5日 11:00（UTC）。

- **交互** `interaction-54d23ae855f2be1e4989f1efecf8fceee6525c28d9e984e37336c5ce2ae4b84c`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#arrived`
- **关联任务** [`implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6`](tasks.md#implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6) · [`implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f`](tasks.md#implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f) · [`implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01`](tasks.md#implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01)
- **关联操作** `requestRequestCargoSignoff`
- **来源** `story` `late-waybill-fulfillment` `#/steps/1` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-54d23ae855f2be1e4989f1efecf8fceee6525c28d9e984e37336c5ce2ae4b84c--9e3483fe017c3c17704d360bd5ebadca7430c94194858eb8459e83524d8b07b7"></a>

#### `journey-late-delivery-settlement` / `late-waybill-fulfillment#ask-signoff`

- **故事步骤** `late-waybill-fulfillment` · `ask-signoff`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post`
- **入口资格** 从 `late-waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `readRequestCargoSignoff` · `GET /cargo-signoff-requests/{cargoSignoffRequestId}` · `#/paths/~1cargo-signoff-requests~1%7BcargoSignoffRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T11:00:00Z"` · `derived` · `$["id"]` = `"late-settlement-ask-signoff"` · `service-id` · `$["started_at"]` = `"2026-08-04T11:00:00Z"` · `service-time`
- **HTTP 义务** `journey-late-delivery-settlement/late-waybill-fulfillment%23ask-signoff/identity` · `journey-late-delivery-settlement/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22expired_at%22%5D` · `journey-late-delivery-settlement/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22started_at%22%5D` · `journey-late-delivery-settlement/late-waybill-fulfillment%23ask-signoff/link/curies` · `journey-late-delivery-settlement/late-waybill-fulfillment%23ask-signoff/link/ev%3Aconfirm-cargo-signoff` · `journey-late-delivery-settlement/late-waybill-fulfillment%23ask-signoff/link/ev%3Acontract` · `journey-late-delivery-settlement/late-waybill-fulfillment%23ask-signoff/link/self` · `journey-late-delivery-settlement/late-waybill-fulfillment%23ask-signoff/location` · `journey-late-delivery-settlement/late-waybill-fulfillment%23ask-signoff/schema` · `journey-late-delivery-settlement/late-waybill-fulfillment%23ask-signoff/status`
- **客户端验收场景** `["interaction-54d23ae855f2be1e4989f1efecf8fceee6525c28d9e984e37336c5ce2ae4b84c","journey-late-delivery-settlement","late-waybill-fulfillment#ask-signoff"]` · `story` `late-waybill-fulfillment` `#/steps/1` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post` · `acceptance` `["journey-late-delivery-settlement","late-waybill-fulfillment#ask-signoff"]`
- **验收步骤** 执行 `requestRequestCargoSignoff` → 观察 `client-obligation-9f972ce6034166e6ba33a90fe37a54a0e44a5b71df24448c965d769264dcdf5f`
- **停止条件** `f312814a-0c0f-5f33-ba5c-c46243a90158`
- **客户端义务** `client-obligation-9f972ce6034166e6ba33a90fe37a54a0e44a5b71df24448c965d769264dcdf5f` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `requestRequestCargoSignoff` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/late-waybill-fulfillment%23ask-signoff/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-54d23ae855f2be1e4989f1efecf8fceee6525c28d9e984e37336c5ce2ae4b84c--36f2dbd1c9fc17db185cd07265e9bb6ebf96d6c47a71c85e59d3a6c726661f03"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-waybill-fulfillment#ask-signoff`

- **故事步骤** `late-waybill-fulfillment` · `ask-signoff`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post`
- **入口资格** 从 `late-waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `journey-late-delivery-settlement_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `readRequestCargoSignoff` · `GET /cargo-signoff-requests/{cargoSignoffRequestId}` · `#/paths/~1cargo-signoff-requests~1%7BcargoSignoffRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T11:00:00Z"` · `derived` · `$["id"]` = `"late-settlement-ask-signoff"` · `service-id` · `$["started_at"]` = `"2026-08-04T11:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23ask-signoff/identity` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23ask-signoff/link/curies` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23ask-signoff/link/ev%3Aconfirm-cargo-signoff` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23ask-signoff/link/ev%3Acontract` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23ask-signoff/link/self` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23ask-signoff/location` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23ask-signoff/schema` · `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23ask-signoff/status`
- **客户端验收场景** `["interaction-54d23ae855f2be1e4989f1efecf8fceee6525c28d9e984e37336c5ce2ae4b84c","read.context-freight-settlement-31cda1d92021","late-waybill-fulfillment#ask-signoff"]` · `story` `late-waybill-fulfillment` `#/steps/1` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","late-waybill-fulfillment#ask-signoff"]`
- **验收步骤** 执行 `requestRequestCargoSignoff` → 观察 `client-obligation-88962f4384a56b7de879637c5c46281012391d40993bc9ad286158788e6bb871`
- **停止条件** `f312814a-0c0f-5f33-ba5c-c46243a90158`
- **客户端义务** `client-obligation-88962f4384a56b7de879637c5c46281012391d40993bc9ad286158788e6bb871` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `requestRequestCargoSignoff` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/late-waybill-fulfillment%23ask-signoff/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-594ba284d2be12f84f293ac9bfcd6483af1f46d62bf58d66f41e710b6ffcc05a"></a>

### requestRequestCargoSignoff

承运方凭《卸货送达回执》向托运方发出《货物签收申请》，请核对封签并签收。签收申请有效至8月5日 11:00（UTC）。

- **交互** `interaction-594ba284d2be12f84f293ac9bfcd6483af1f46d62bf58d66f41e710b6ffcc05a`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#arrived`
- **关联任务** [`implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6`](tasks.md#implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6) · [`implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f`](tasks.md#implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f) · [`implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01`](tasks.md#implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01)
- **关联操作** `requestRequestCargoSignoff`
- **来源** `story` `late-waybill-fulfillment` `#/steps/1` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-594ba284d2be12f84f293ac9bfcd6483af1f46d62bf58d66f41e710b6ffcc05a--9b4363aeb355f8932e6e799c1a13cdd856e2ca10142f6afd80a64b208b00d4dd"></a>

#### `late-waybill-fulfillment` / `late-waybill-fulfillment#ask-signoff`

- **故事步骤** `late-waybill-fulfillment` · `ask-signoff`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post`
- **入口资格** 从 `late-waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `readRequestCargoSignoff` · `GET /cargo-signoff-requests/{cargoSignoffRequestId}` · `#/paths/~1cargo-signoff-requests~1%7BcargoSignoffRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T11:00:00Z"` · `derived` · `$["id"]` = `"late-settlement-ask-signoff"` · `service-id` · `$["started_at"]` = `"2026-08-04T11:00:00Z"` · `service-time`
- **HTTP 义务** `late-waybill-fulfillment/late-waybill-fulfillment%23ask-signoff/identity` · `late-waybill-fulfillment/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22expired_at%22%5D` · `late-waybill-fulfillment/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22id%22%5D` · `late-waybill-fulfillment/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22started_at%22%5D` · `late-waybill-fulfillment/late-waybill-fulfillment%23ask-signoff/link/curies` · `late-waybill-fulfillment/late-waybill-fulfillment%23ask-signoff/link/ev%3Aconfirm-cargo-signoff` · `late-waybill-fulfillment/late-waybill-fulfillment%23ask-signoff/link/ev%3Acontract` · `late-waybill-fulfillment/late-waybill-fulfillment%23ask-signoff/link/self` · `late-waybill-fulfillment/late-waybill-fulfillment%23ask-signoff/location` · `late-waybill-fulfillment/late-waybill-fulfillment%23ask-signoff/schema` · `late-waybill-fulfillment/late-waybill-fulfillment%23ask-signoff/status`
- **客户端验收场景** `["interaction-594ba284d2be12f84f293ac9bfcd6483af1f46d62bf58d66f41e710b6ffcc05a","late-waybill-fulfillment","late-waybill-fulfillment#ask-signoff"]` · `story` `late-waybill-fulfillment` `#/steps/1` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post` · `acceptance` `["late-waybill-fulfillment","late-waybill-fulfillment#ask-signoff"]`
- **验收步骤** 执行 `requestRequestCargoSignoff` → 观察 `client-obligation-dcc6c20eeb8a5d1d88b6af4be7e8f3adcb6738cfb8ecc29d80c6d687f1de133f`
- **停止条件** `f312814a-0c0f-5f33-ba5c-c46243a90158`
- **客户端义务** `client-obligation-dcc6c20eeb8a5d1d88b6af4be7e8f3adcb6738cfb8ecc29d80c6d687f1de133f` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `requestRequestCargoSignoff` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-waybill-fulfillment/late-waybill-fulfillment%23ask-signoff/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-594ba284d2be12f84f293ac9bfcd6483af1f46d62bf58d66f41e710b6ffcc05a--d33c0ea4138e644c4d7b704515204e71d91c4eb35cd299532f2bdd597298054d"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `late-waybill-fulfillment#ask-signoff`

- **故事步骤** `late-waybill-fulfillment` · `ask-signoff`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post`
- **入口资格** 从 `late-waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `readRequestCargoSignoff` · `GET /cargo-signoff-requests/{cargoSignoffRequestId}` · `#/paths/~1cargo-signoff-requests~1%7BcargoSignoffRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T11:00:00Z"` · `derived` · `$["id"]` = `"late-settlement-ask-signoff"` · `service-id` · `$["started_at"]` = `"2026-08-04T11:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/identity` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22expired_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22started_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/link/curies` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/link/ev%3Aconfirm-cargo-signoff` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/link/ev%3Acontract` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/link/self` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/location` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/schema` · `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/status`
- **客户端验收场景** `["interaction-594ba284d2be12f84f293ac9bfcd6483af1f46d62bf58d66f41e710b6ffcc05a","read.context-freight-matching-e798b29cf8b1","late-waybill-fulfillment#ask-signoff"]` · `story` `late-waybill-fulfillment` `#/steps/1` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post` · `acceptance` `["read.context-freight-matching-e798b29cf8b1","late-waybill-fulfillment#ask-signoff"]`
- **验收步骤** 执行 `requestRequestCargoSignoff` → 观察 `client-obligation-d215bfc160f95918bf05f97116b3ff1edd1ea586be1b230ecf9d8a401c757803`
- **停止条件** `f312814a-0c0f-5f33-ba5c-c46243a90158`
- **客户端义务** `client-obligation-d215bfc160f95918bf05f97116b3ff1edd1ea586be1b230ecf9d8a401c757803` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `requestRequestCargoSignoff` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-freight-matching-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-594ba284d2be12f84f293ac9bfcd6483af1f46d62bf58d66f41e710b6ffcc05a--2bc7b71957e55cb89a413737094c6f3b9398fdd0bc57392f2d1b4f447dc541fb"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `late-waybill-fulfillment#ask-signoff`

- **故事步骤** `late-waybill-fulfillment` · `ask-signoff`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post`
- **入口资格** 从 `late-waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `late-waybill-fulfillment_capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `readRequestCargoSignoff` · `GET /cargo-signoff-requests/{cargoSignoffRequestId}` · `#/paths/~1cargo-signoff-requests~1%7BcargoSignoffRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T11:00:00Z"` · `derived` · `$["id"]` = `"late-settlement-ask-signoff"` · `service-id` · `$["started_at"]` = `"2026-08-04T11:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/identity` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22expired_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22started_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/link/curies` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/link/ev%3Aconfirm-cargo-signoff` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/link/ev%3Acontract` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/location` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/status`
- **客户端验收场景** `["interaction-594ba284d2be12f84f293ac9bfcd6483af1f46d62bf58d66f41e710b6ffcc05a","read.context-waybill-fulfillment-e798b29cf8b1","late-waybill-fulfillment#ask-signoff"]` · `story` `late-waybill-fulfillment` `#/steps/1` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post` · `acceptance` `["read.context-waybill-fulfillment-e798b29cf8b1","late-waybill-fulfillment#ask-signoff"]`
- **验收步骤** 执行 `requestRequestCargoSignoff` → 观察 `client-obligation-2d77a89b2d29831ab20a678e277514b87bac8043414b48eddedc37853eebb2a1`
- **停止条件** `f312814a-0c0f-5f33-ba5c-c46243a90158`
- **客户端义务** `client-obligation-2d77a89b2d29831ab20a678e277514b87bac8043414b48eddedc37853eebb2a1` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `requestRequestCargoSignoff` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-waybill-fulfillment-e798b29cf8b1/late-waybill-fulfillment%23ask-signoff/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-6fa1aa2eef4f2d310fba0716c598fd243a8c1aa18a78682ebf5bc6aecc960326"></a>

### requestRequestCargoSignoff

承运方凭《卸货送达回执》向托运方发出《货物签收申请》，请核对封签并签收。签收申请有效至8月5日 11:00（UTC）。

- **交互** `interaction-6fa1aa2eef4f2d310fba0716c598fd243a8c1aa18a78682ebf5bc6aecc960326`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `late-waybill-fulfillment#arrived`
- **关联任务** [`implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6`](tasks.md#implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6) · [`implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f`](tasks.md#implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f) · [`implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01`](tasks.md#implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01)
- **关联操作** `requestRequestCargoSignoff`
- **来源** `story` `late-waybill-fulfillment` `#/steps/1` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-6fa1aa2eef4f2d310fba0716c598fd243a8c1aa18a78682ebf5bc6aecc960326--c2a8120ab1fe0889087b25a59d72c5fcfba159cf24aeaadfb84153222bca831e"></a>

#### `late-settlement` / `late-waybill-fulfillment#ask-signoff`

- **故事步骤** `late-waybill-fulfillment` · `ask-signoff`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post`
- **入口资格** 从 `late-waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `late-waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `readRequestCargoSignoff` · `GET /cargo-signoff-requests/{cargoSignoffRequestId}` · `#/paths/~1cargo-signoff-requests~1%7BcargoSignoffRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-05T11:00:00Z"` · `derived` · `$["id"]` = `"late-settlement-ask-signoff"` · `service-id` · `$["started_at"]` = `"2026-08-04T11:00:00Z"` · `service-time`
- **HTTP 义务** `late-settlement/late-waybill-fulfillment%23ask-signoff/identity` · `late-settlement/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22expired_at%22%5D` · `late-settlement/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22id%22%5D` · `late-settlement/late-waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22started_at%22%5D` · `late-settlement/late-waybill-fulfillment%23ask-signoff/link/curies` · `late-settlement/late-waybill-fulfillment%23ask-signoff/link/ev%3Aconfirm-cargo-signoff` · `late-settlement/late-waybill-fulfillment%23ask-signoff/link/ev%3Acontract` · `late-settlement/late-waybill-fulfillment%23ask-signoff/link/self` · `late-settlement/late-waybill-fulfillment%23ask-signoff/location` · `late-settlement/late-waybill-fulfillment%23ask-signoff/schema` · `late-settlement/late-waybill-fulfillment%23ask-signoff/status`
- **客户端验收场景** `["interaction-6fa1aa2eef4f2d310fba0716c598fd243a8c1aa18a78682ebf5bc6aecc960326","late-settlement","late-waybill-fulfillment#ask-signoff"]` · `story` `late-waybill-fulfillment` `#/steps/1` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post` · `acceptance` `["late-settlement","late-waybill-fulfillment#ask-signoff"]`
- **验收步骤** 执行 `requestRequestCargoSignoff` → 观察 `client-obligation-6c561010ea1086ce040b36eddb66c9d5be9c9817a3912af5d7fd5e8ca0e4096b`
- **停止条件** `f312814a-0c0f-5f33-ba5c-c46243a90158`
- **客户端义务** `client-obligation-6c561010ea1086ce040b36eddb66c9d5be9c9817a3912af5d7fd5e8ca0e4096b` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `requestRequestCargoSignoff` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-settlement/late-waybill-fulfillment%23ask-signoff/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-c241c88c7cf0a19fe79e107914750aab1d1286637226eddf8eb9ccdd79a43120"></a>

### requestRequestCargoSignoff

承运方凭《卸货送达回执》向托运方发出《货物签收申请》，请核对封签并签收。签收申请有效至8月4日 01:00（UTC）。

- **交互** `interaction-c241c88c7cf0a19fe79e107914750aab1d1286637226eddf8eb9ccdd79a43120`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#arrived`
- **关联任务** [`implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6`](tasks.md#implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6) · [`implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f`](tasks.md#implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f) · [`implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01`](tasks.md#implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01)
- **关联操作** `requestRequestCargoSignoff`
- **来源** `story` `waybill-fulfillment` `#/steps/7` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post` · `acceptance` `["waybill-fulfillment__http__ask-signoff__route.request.f312814a-0c0f-5f33-ba5c-c46243a90158__auth-unauthenticated","waybill-fulfillment__http__ask-signoff__route.request.f312814a-0c0f-5f33-ba5c-c46243a90158__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__ask-signoff__state-duplicate-singleton","waybill-fulfillment__neg__ask-signoff__state-duplicate-singleton#reject"]`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **失败与恢复** `authorization` · `["waybill-fulfillment__http__ask-signoff__route.request.f312814a-0c0f-5f33-ba5c-c46243a90158__auth-unauthenticated","waybill-fulfillment__http__ask-signoff__route.request.f312814a-0c0f-5f33-ba5c-c46243a90158__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["waybill-fulfillment__neg__ask-signoff__state-duplicate-singleton","waybill-fulfillment__neg__ask-signoff__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-c241c88c7cf0a19fe79e107914750aab1d1286637226eddf8eb9ccdd79a43120--95d40350cf3f493f4b781fe74052faf0e0650b2be1783859805e3908e08ed894"></a>

#### `waybill-fulfillment` / `waybill-fulfillment#ask-signoff`

- **故事步骤** `waybill-fulfillment` · `ask-signoff`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post`
- **入口资格** 从 `waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `readRequestCargoSignoff` · `GET /cargo-signoff-requests/{cargoSignoffRequestId}` · `#/paths/~1cargo-signoff-requests~1%7BcargoSignoffRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-04T01:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-ask-signoff"` · `service-id` · `$["started_at"]` = `"2026-08-03T01:00:00Z"` · `service-time`
- **HTTP 义务** `waybill-fulfillment/waybill-fulfillment%23ask-signoff/identity` · `waybill-fulfillment/waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22expired_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22started_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23ask-signoff/link/curies` · `waybill-fulfillment/waybill-fulfillment%23ask-signoff/link/ev%3Aconfirm-cargo-signoff` · `waybill-fulfillment/waybill-fulfillment%23ask-signoff/link/ev%3Acontract` · `waybill-fulfillment/waybill-fulfillment%23ask-signoff/link/self` · `waybill-fulfillment/waybill-fulfillment%23ask-signoff/location` · `waybill-fulfillment/waybill-fulfillment%23ask-signoff/schema` · `waybill-fulfillment/waybill-fulfillment%23ask-signoff/status`
- **客户端验收场景** `["interaction-c241c88c7cf0a19fe79e107914750aab1d1286637226eddf8eb9ccdd79a43120","waybill-fulfillment","waybill-fulfillment#ask-signoff"]` · `story` `waybill-fulfillment` `#/steps/7` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post` · `acceptance` `["waybill-fulfillment__http__ask-signoff__route.request.f312814a-0c0f-5f33-ba5c-c46243a90158__auth-unauthenticated","waybill-fulfillment__http__ask-signoff__route.request.f312814a-0c0f-5f33-ba5c-c46243a90158__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__ask-signoff__state-duplicate-singleton","waybill-fulfillment__neg__ask-signoff__state-duplicate-singleton#reject"]` · `acceptance` `["waybill-fulfillment","waybill-fulfillment#ask-signoff"]`
- **验收步骤** 执行 `requestRequestCargoSignoff` → 观察 `client-obligation-0b7b25879c235411901b8fa0bcb8fa1595cf406b18da7ad52c96c08739d83f26`
- **停止条件** `f312814a-0c0f-5f33-ba5c-c46243a90158`
- **客户端义务** `client-obligation-0b7b25879c235411901b8fa0bcb8fa1595cf406b18da7ad52c96c08739d83f26` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `requestRequestCargoSignoff` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `waybill-fulfillment/waybill-fulfillment%23ask-signoff/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-dcdcfc6cdf1920d5d7d6a3d42f6f3ee89c28d96e9b237d39546cd0d8a684f802"></a>

### requestRequestCargoSignoff

承运方凭《卸货送达回执》向托运方发出《货物签收申请》，请核对封签并签收。签收申请有效至8月4日 01:00（UTC）。

- **交互** `interaction-dcdcfc6cdf1920d5d7d6a3d42f6f3ee89c28d96e9b237d39546cd0d8a684f802`
- **角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **业务前置** `waybill-fulfillment#arrived`
- **关联任务** [`implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6`](tasks.md#implementation-task-3f743269242f5f749e635567c9aa9c4b1bb662deddaa912783a50eff23ba5df6) · [`implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f`](tasks.md#implementation-task-308296b1b13494cb29b06c4d44ec40cc87ae2df3e24f80a7788ada44d787a24f) · [`implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01`](tasks.md#implementation-task-0681c99567e7414264d74645e4eb97d4440ebaf261f49452e4cd9470a7092c01)
- **关联操作** `requestRequestCargoSignoff`
- **来源** `story` `waybill-fulfillment` `#/steps/7` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.id` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.started_at` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`
- **结果** `accepted` · `f312814a-0c0f-5f33-ba5c-c46243a90158.expired_at` · 来源 `service` · 详情读取 `route.read.f312814a-0c0f-5f33-ba5c-c46243a90158`

<a id="cap-write-route-request-f312814a-0c0f-5f33-b-4b369a823774b0af949074c853b66611dd3b0260d89898cd38a939091875cb3f--interaction-dcdcfc6cdf1920d5d7d6a3d42f6f3ee89c28d96e9b237d39546cd0d8a684f802--5977130ebbf63fca663ccd7bdc46c606f06b2af94d6eda55b8cae5cd8b713650"></a>

#### `on-time-settlement` / `waybill-fulfillment#ask-signoff`

- **故事步骤** `waybill-fulfillment` · `ask-signoff`
- **执行角色** `27b2d78f-4da4-5893-b0d8-49f6d5aa7794`
- **入口操作** `requestRequestCargoSignoff` · `POST /waybills/{contractId}/cargo-signoff` · `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post`
- **入口资格** 从 `waybill-fulfillment#arrived` 提供的当前关系 `ev:request-cargo-signoff` 进入
- **场景前置** `waybill-fulfillment#arrived`
- **资源绑定** `contractId` 来自 `capture_5_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cargo-signoff`
- **详情读取** `readRequestCargoSignoff` · `GET /cargo-signoff-requests/{cargoSignoffRequestId}` · `#/paths/~1cargo-signoff-requests~1%7BcargoSignoffRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-08-04T01:00:00Z"` · `derived` · `$["id"]` = `"on-time-settlement-ask-signoff"` · `service-id` · `$["started_at"]` = `"2026-08-03T01:00:00Z"` · `service-time`
- **HTTP 义务** `on-time-settlement/waybill-fulfillment%23ask-signoff/identity` · `on-time-settlement/waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22expired_at%22%5D` · `on-time-settlement/waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/waybill-fulfillment%23ask-signoff/json-equal/%24%5B%22started_at%22%5D` · `on-time-settlement/waybill-fulfillment%23ask-signoff/link/curies` · `on-time-settlement/waybill-fulfillment%23ask-signoff/link/ev%3Aconfirm-cargo-signoff` · `on-time-settlement/waybill-fulfillment%23ask-signoff/link/ev%3Acontract` · `on-time-settlement/waybill-fulfillment%23ask-signoff/link/self` · `on-time-settlement/waybill-fulfillment%23ask-signoff/location` · `on-time-settlement/waybill-fulfillment%23ask-signoff/schema` · `on-time-settlement/waybill-fulfillment%23ask-signoff/status`
- **客户端验收场景** `["interaction-dcdcfc6cdf1920d5d7d6a3d42f6f3ee89c28d96e9b237d39546cd0d8a684f802","on-time-settlement","waybill-fulfillment#ask-signoff"]` · `story` `waybill-fulfillment` `#/steps/7` · `implementation` `route.request.f312814a-0c0f-5f33-ba5c-c46243a90158` `#/paths/~1waybills~1%7BcontractId%7D~1cargo-signoff/post` · `acceptance` `["on-time-settlement","waybill-fulfillment#ask-signoff"]`
- **验收步骤** 执行 `requestRequestCargoSignoff` → 观察 `client-obligation-1a2bf216ad30dbf52487fd7e64589397a2b34ff041cb5347b2c470ec7596399c`
- **停止条件** `f312814a-0c0f-5f33-ba5c-c46243a90158`
- **客户端义务** `client-obligation-1a2bf216ad30dbf52487fd7e64589397a2b34ff041cb5347b2c470ec7596399c` · `27b2d78f-4da4-5893-b0d8-49f6d5aa7794` · `after-action` · `request` · `requestRequestCargoSignoff` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `on-time-settlement/waybill-fulfillment%23ask-signoff/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2"></a>

## 接受司机运费报价并签署货物运单

能力卡 [`cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2`](slices/cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2.json)

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-1952c779e84099fdfb89d78c8e06e50f30eaacdf438ed2453f862b0eb7a6964e"></a>

### sign-from-proposal.freight-quoteContractWaybill

托运需求方在货运撮合渠道接受承运报价方的《司机运费报价》，签发《货物运单》，运费合计850元。运单约定8月3日 09:00（UTC）前送达，每逾期一天扣25元。

- **交互** `interaction-1952c779e84099fdfb89d78c8e06e50f30eaacdf438ed2453f862b0eb7a6964e`
- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **关联任务** [`implementation-task-255d89d2e6d01032029b6803a3dca5756e0fec1c6df5585abc8ac0a69d35930f`](tasks.md#implementation-task-255d89d2e6d01032029b6803a3dca5756e0fec1c6df5585abc8ac0a69d35930f) · [`implementation-task-95658153aeb5369559dc70914105188474309ad8da3783f25fd38671824de61f`](tasks.md#implementation-task-95658153aeb5369559dc70914105188474309ad8da3783f25fd38671824de61f) · [`implementation-task-6f1f97b1acd3ef92e560f5e653aeb574e2572c014262edf2d030166f7a1dd064`](tasks.md#implementation-task-6f1f97b1acd3ef92e560f5e653aeb574e2572c014262edf2d030166f7a1dd064)
- **关联操作** `sign-from-proposal.freight-quoteContractWaybill`
- **来源** `story` `waybill-fulfillment` `#/steps/0` · `implementation` `route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post` · `acceptance` `["waybill-fulfillment__http__waybill__route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b__auth-unauthenticated","waybill-fulfillment__http__waybill__route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__waybill__input-missing-required-base_minor","waybill-fulfillment__neg__waybill__input-missing-required-base_minor#reject"]`
- **输入责任** `base_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `daily_penalty_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `freight_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **失败与恢复** `authorization` · `["waybill-fulfillment__http__waybill__route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b__auth-unauthenticated","waybill-fulfillment__http__waybill__route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["waybill-fulfillment__neg__waybill__input-missing-required-base_minor","waybill-fulfillment__neg__waybill__input-missing-required-base_minor#reject"]` · input.missing\_required · 字段 `/base_minor` · 停止当前操作

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-1952c779e84099fdfb89d78c8e06e50f30eaacdf438ed2453f862b0eb7a6964e--fe7b499a749ff62defb9d3ea7ad785f113a296c0f4782d04d94f8b923aca74f6"></a>

#### `waybill-fulfillment` / `waybill-fulfillment#waybill`

- **故事步骤** `waybill-fulfillment` · `waybill`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **用例请求值** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `readContractWaybill` · `GET /waybills/{contractId}` · `#/paths/~1waybills~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["daily_penalty_minor"]` = `2500` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["freight_minor"]` = `85000` · `derived` · `$["id"]` = `"on-time-settlement-waybill"` · `service-id` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `waybill-fulfillment/waybill-fulfillment%23waybill/identity` · `waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22base_minor%22%5D` · `waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22daily_penalty_minor%22%5D` · `waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22deliver_by%22%5D` · `waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22freight_minor%22%5D` · `waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22id%22%5D` · `waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22signed_at%22%5D` · `waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22surcharge_minor%22%5D` · `waybill-fulfillment/waybill-fulfillment%23waybill/link/curies` · `waybill-fulfillment/waybill-fulfillment%23waybill/link/ev%3Aproposal` · `waybill-fulfillment/waybill-fulfillment%23waybill/link/ev%3Arequest-cargo-signoff` · `waybill-fulfillment/waybill-fulfillment%23waybill/link/ev%3Arequest-dispatch` · `waybill-fulfillment/waybill-fulfillment%23waybill/link/ev%3Arequest-loading` · `waybill-fulfillment/waybill-fulfillment%23waybill/link/ev%3Arequest-unloading` · `waybill-fulfillment/waybill-fulfillment%23waybill/link/self` · `waybill-fulfillment/waybill-fulfillment%23waybill/location` · `waybill-fulfillment/waybill-fulfillment%23waybill/schema` · `waybill-fulfillment/waybill-fulfillment%23waybill/status`
- **客户端验收场景** `["interaction-1952c779e84099fdfb89d78c8e06e50f30eaacdf438ed2453f862b0eb7a6964e","waybill-fulfillment","waybill-fulfillment#waybill"]` · `story` `waybill-fulfillment` `#/steps/0` · `implementation` `route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post` · `acceptance` `["waybill-fulfillment__http__waybill__route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b__auth-unauthenticated","waybill-fulfillment__http__waybill__route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b__auth-unauthenticated#check"]` · `acceptance` `["waybill-fulfillment__neg__waybill__input-missing-required-base_minor","waybill-fulfillment__neg__waybill__input-missing-required-base_minor#reject"]` · `acceptance` `["waybill-fulfillment","waybill-fulfillment#waybill"]`
- **验收步骤** 提供 `base_minor` → 提供 `daily_penalty_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `sign-from-proposal.freight-quoteContractWaybill` → 观察 `client-obligation-22d3dd359ed37b6e23dc0ab77f94498fb75c19e621a4806fbae992c871f11fcc`
- **停止条件** `7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **客户端义务** `client-obligation-22d3dd359ed37b6e23dc0ab77f94498fb75c19e621a4806fbae992c871f11fcc` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `sign-from-proposal.freight-quoteContractWaybill` · `real-client` · 预期 `{"fields":{"base_minor":80000,"daily_penalty_minor":2500,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["freight_minor","id","signed_at"]}` · 来源 HTTP 义务 `waybill-fulfillment/waybill-fulfillment%23waybill/status`
- **待确认** `base_minor`、`daily_penalty_minor`、`deliver_by`、`freight_minor`、`id`、`signed_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-39a936bf9f17f4528ba0059555695984b72a389cc50859e0504f87b75a580d4f"></a>

### sign-from-proposal.freight-quoteContractWaybill

托运需求方在货运撮合渠道接受承运报价方的《司机运费报价》，签发《货物运单》，运费合计850元。运单约定8月3日 09:00（UTC）前送达，每逾期一天扣25元。

- **交互** `interaction-39a936bf9f17f4528ba0059555695984b72a389cc50859e0504f87b75a580d4f`
- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **关联任务** [`implementation-task-255d89d2e6d01032029b6803a3dca5756e0fec1c6df5585abc8ac0a69d35930f`](tasks.md#implementation-task-255d89d2e6d01032029b6803a3dca5756e0fec1c6df5585abc8ac0a69d35930f) · [`implementation-task-95658153aeb5369559dc70914105188474309ad8da3783f25fd38671824de61f`](tasks.md#implementation-task-95658153aeb5369559dc70914105188474309ad8da3783f25fd38671824de61f) · [`implementation-task-6f1f97b1acd3ef92e560f5e653aeb574e2572c014262edf2d030166f7a1dd064`](tasks.md#implementation-task-6f1f97b1acd3ef92e560f5e653aeb574e2572c014262edf2d030166f7a1dd064)
- **关联操作** `sign-from-proposal.freight-quoteContractWaybill`
- **来源** `story` `waybill-fulfillment` `#/steps/0` · `implementation` `route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post`
- **输入责任** `base_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `daily_penalty_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `freight_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-39a936bf9f17f4528ba0059555695984b72a389cc50859e0504f87b75a580d4f--ace22cb098726b4cfeebc26bf1940fe4e017ca8fdc6c0b391f257189f5ab4483"></a>

#### `late-waybill-fulfillment` / `waybill-fulfillment#waybill`

- **故事步骤** `waybill-fulfillment` · `waybill`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **用例请求值** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `readContractWaybill` · `GET /waybills/{contractId}` · `#/paths/~1waybills~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["daily_penalty_minor"]` = `2500` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["freight_minor"]` = `85000` · `derived` · `$["id"]` = `"on-time-settlement-waybill"` · `service-id` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `late-waybill-fulfillment/waybill-fulfillment%23waybill/identity` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22base_minor%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22daily_penalty_minor%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22deliver_by%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22freight_minor%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22id%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22signed_at%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/json-equal/%24%5B%22surcharge_minor%22%5D` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/link/curies` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/link/ev%3Aproposal` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/link/ev%3Arequest-cargo-signoff` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/link/ev%3Arequest-dispatch` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/link/ev%3Arequest-loading` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/link/ev%3Arequest-unloading` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/link/self` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/location` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/schema` · `late-waybill-fulfillment/waybill-fulfillment%23waybill/status`
- **客户端验收场景** `["interaction-39a936bf9f17f4528ba0059555695984b72a389cc50859e0504f87b75a580d4f","late-waybill-fulfillment","waybill-fulfillment#waybill"]` · `story` `waybill-fulfillment` `#/steps/0` · `implementation` `route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post` · `acceptance` `["late-waybill-fulfillment","waybill-fulfillment#waybill"]`
- **验收步骤** 提供 `base_minor` → 提供 `daily_penalty_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `sign-from-proposal.freight-quoteContractWaybill` → 观察 `client-obligation-9f521a2894432a0f299695befeb50b7a7dcc3f317cc42673eb0922430bfc7328`
- **停止条件** `7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **客户端义务** `client-obligation-9f521a2894432a0f299695befeb50b7a7dcc3f317cc42673eb0922430bfc7328` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `sign-from-proposal.freight-quoteContractWaybill` · `real-client` · 预期 `{"fields":{"base_minor":80000,"daily_penalty_minor":2500,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["freight_minor","id","signed_at"]}` · 来源 HTTP 义务 `late-waybill-fulfillment/waybill-fulfillment%23waybill/status`
- **待确认** `base_minor`、`daily_penalty_minor`、`deliver_by`、`freight_minor`、`id`、`signed_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-39a936bf9f17f4528ba0059555695984b72a389cc50859e0504f87b75a580d4f--43a5433c31739922e4732dc277e41d8d58b0d862b253b7ef91668c4713763371"></a>

#### `read.context-freight-matching-e798b29cf8b1` / `waybill-fulfillment#waybill`

- **故事步骤** `waybill-fulfillment` · `waybill`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `late-waybill-fulfillment_capture_1_0`
- **用例请求值** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `readContractWaybill` · `GET /waybills/{contractId}` · `#/paths/~1waybills~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["daily_penalty_minor"]` = `2500` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["freight_minor"]` = `85000` · `derived` · `$["id"]` = `"on-time-settlement-waybill"` · `service-id` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/identity` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22base_minor%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22daily_penalty_minor%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22deliver_by%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22freight_minor%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22id%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22signed_at%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22surcharge_minor%22%5D` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/link/curies` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/link/ev%3Aproposal` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/link/ev%3Arequest-cargo-signoff` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/link/ev%3Arequest-dispatch` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/link/ev%3Arequest-loading` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/link/ev%3Arequest-unloading` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/link/self` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/location` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/schema` · `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/status`
- **客户端验收场景** `["interaction-39a936bf9f17f4528ba0059555695984b72a389cc50859e0504f87b75a580d4f","read.context-freight-matching-e798b29cf8b1","waybill-fulfillment#waybill"]` · `story` `waybill-fulfillment` `#/steps/0` · `implementation` `route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post` · `acceptance` `["read.context-freight-matching-e798b29cf8b1","waybill-fulfillment#waybill"]`
- **验收步骤** 提供 `base_minor` → 提供 `daily_penalty_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `sign-from-proposal.freight-quoteContractWaybill` → 观察 `client-obligation-572d9d277382be93aa52410359b193862e75d28baaa6fa5d645a495a7cb20761`
- **停止条件** `7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **客户端义务** `client-obligation-572d9d277382be93aa52410359b193862e75d28baaa6fa5d645a495a7cb20761` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `sign-from-proposal.freight-quoteContractWaybill` · `real-client` · 预期 `{"fields":{"base_minor":80000,"daily_penalty_minor":2500,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["freight_minor","id","signed_at"]}` · 来源 HTTP 义务 `read.context-freight-matching-e798b29cf8b1/waybill-fulfillment%23waybill/status`
- **待确认** `base_minor`、`daily_penalty_minor`、`deliver_by`、`freight_minor`、`id`、`signed_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-39a936bf9f17f4528ba0059555695984b72a389cc50859e0504f87b75a580d4f--f77f3a36ded92906ce80524aaefac2e7c63990cff1e4c9aeaa5fc7459594a515"></a>

#### `read.context-waybill-fulfillment-e798b29cf8b1` / `waybill-fulfillment#waybill`

- **故事步骤** `waybill-fulfillment` · `waybill`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `late-waybill-fulfillment_capture_1_0`
- **用例请求值** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `readContractWaybill` · `GET /waybills/{contractId}` · `#/paths/~1waybills~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["daily_penalty_minor"]` = `2500` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["freight_minor"]` = `85000` · `derived` · `$["id"]` = `"on-time-settlement-waybill"` · `service-id` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/identity` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22base_minor%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22daily_penalty_minor%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22deliver_by%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22freight_minor%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22id%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22signed_at%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/json-equal/%24%5B%22surcharge_minor%22%5D` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/link/curies` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/link/ev%3Aproposal` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/link/ev%3Arequest-cargo-signoff` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/link/ev%3Arequest-dispatch` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/link/ev%3Arequest-loading` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/link/ev%3Arequest-unloading` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/link/self` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/location` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/schema` · `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/status`
- **客户端验收场景** `["interaction-39a936bf9f17f4528ba0059555695984b72a389cc50859e0504f87b75a580d4f","read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment#waybill"]` · `story` `waybill-fulfillment` `#/steps/0` · `implementation` `route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post` · `acceptance` `["read.context-waybill-fulfillment-e798b29cf8b1","waybill-fulfillment#waybill"]`
- **验收步骤** 提供 `base_minor` → 提供 `daily_penalty_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `sign-from-proposal.freight-quoteContractWaybill` → 观察 `client-obligation-eee8d3d0a549710d0bf0abfff8685efe206786751ea45c93dc6b5df8fe9da28d`
- **停止条件** `7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **客户端义务** `client-obligation-eee8d3d0a549710d0bf0abfff8685efe206786751ea45c93dc6b5df8fe9da28d` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `sign-from-proposal.freight-quoteContractWaybill` · `real-client` · 预期 `{"fields":{"base_minor":80000,"daily_penalty_minor":2500,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["freight_minor","id","signed_at"]}` · 来源 HTTP 义务 `read.context-waybill-fulfillment-e798b29cf8b1/waybill-fulfillment%23waybill/status`
- **待确认** `base_minor`、`daily_penalty_minor`、`deliver_by`、`freight_minor`、`id`、`signed_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-ac310a500c3abce203f9ddd705de12af1414dfd44a22e40db0e8e60f40949345"></a>

### sign-from-proposal.freight-quoteContractWaybill

托运需求方在货运撮合渠道接受承运报价方的《司机运费报价》，签发《货物运单》，运费合计850元。运单约定8月3日 09:00（UTC）前送达，每逾期一天扣25元。

- **交互** `interaction-ac310a500c3abce203f9ddd705de12af1414dfd44a22e40db0e8e60f40949345`
- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **关联任务** [`implementation-task-255d89d2e6d01032029b6803a3dca5756e0fec1c6df5585abc8ac0a69d35930f`](tasks.md#implementation-task-255d89d2e6d01032029b6803a3dca5756e0fec1c6df5585abc8ac0a69d35930f) · [`implementation-task-95658153aeb5369559dc70914105188474309ad8da3783f25fd38671824de61f`](tasks.md#implementation-task-95658153aeb5369559dc70914105188474309ad8da3783f25fd38671824de61f) · [`implementation-task-6f1f97b1acd3ef92e560f5e653aeb574e2572c014262edf2d030166f7a1dd064`](tasks.md#implementation-task-6f1f97b1acd3ef92e560f5e653aeb574e2572c014262edf2d030166f7a1dd064)
- **关联操作** `sign-from-proposal.freight-quoteContractWaybill`
- **来源** `story` `waybill-fulfillment` `#/steps/0` · `implementation` `route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post`
- **输入责任** `base_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `daily_penalty_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `freight_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-ac310a500c3abce203f9ddd705de12af1414dfd44a22e40db0e8e60f40949345--474c8532b8c91786187cdec4dcdc66aa38d4e50194d979655e4c77eedfcec324"></a>

#### `journey-late-delivery-settlement` / `waybill-fulfillment#waybill`

- **故事步骤** `waybill-fulfillment` · `waybill`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **用例请求值** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `readContractWaybill` · `GET /waybills/{contractId}` · `#/paths/~1waybills~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["daily_penalty_minor"]` = `2500` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["freight_minor"]` = `85000` · `derived` · `$["id"]` = `"on-time-settlement-waybill"` · `service-id` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `journey-late-delivery-settlement/waybill-fulfillment%23waybill/identity` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22base_minor%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22daily_penalty_minor%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22deliver_by%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22freight_minor%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22signed_at%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22surcharge_minor%22%5D` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/link/curies` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/link/ev%3Aproposal` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/link/ev%3Arequest-cargo-signoff` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/link/ev%3Arequest-dispatch` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/link/ev%3Arequest-loading` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/link/ev%3Arequest-unloading` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/link/self` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/location` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/schema` · `journey-late-delivery-settlement/waybill-fulfillment%23waybill/status`
- **客户端验收场景** `["interaction-ac310a500c3abce203f9ddd705de12af1414dfd44a22e40db0e8e60f40949345","journey-late-delivery-settlement","waybill-fulfillment#waybill"]` · `story` `waybill-fulfillment` `#/steps/0` · `implementation` `route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post` · `acceptance` `["journey-late-delivery-settlement","waybill-fulfillment#waybill"]`
- **验收步骤** 提供 `base_minor` → 提供 `daily_penalty_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `sign-from-proposal.freight-quoteContractWaybill` → 观察 `client-obligation-7c3f91e3c0b012db452f0315ce273a0f74a3d10ac51762c877b896b2067a4148`
- **停止条件** `7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **客户端义务** `client-obligation-7c3f91e3c0b012db452f0315ce273a0f74a3d10ac51762c877b896b2067a4148` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `sign-from-proposal.freight-quoteContractWaybill` · `real-client` · 预期 `{"fields":{"base_minor":80000,"daily_penalty_minor":2500,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["freight_minor","id","signed_at"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/waybill-fulfillment%23waybill/status`
- **待确认** `base_minor`、`daily_penalty_minor`、`deliver_by`、`freight_minor`、`id`、`signed_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-ac310a500c3abce203f9ddd705de12af1414dfd44a22e40db0e8e60f40949345--d138366980f14f930ac722c010f13c4414b124b909fbde74bfc6434d431df007"></a>

#### `read.context-freight-settlement-31cda1d92021` / `waybill-fulfillment#waybill`

- **故事步骤** `waybill-fulfillment` · `waybill`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `journey-late-delivery-settlement_capture_1_0`
- **用例请求值** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `readContractWaybill` · `GET /waybills/{contractId}` · `#/paths/~1waybills~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["daily_penalty_minor"]` = `2500` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["freight_minor"]` = `85000` · `derived` · `$["id"]` = `"on-time-settlement-waybill"` · `service-id` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/identity` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/json-equal/%24%5B%22base_minor%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/json-equal/%24%5B%22daily_penalty_minor%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/json-equal/%24%5B%22deliver_by%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/json-equal/%24%5B%22freight_minor%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/json-equal/%24%5B%22signed_at%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/json-equal/%24%5B%22surcharge_minor%22%5D` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/link/curies` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/link/ev%3Aproposal` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/link/ev%3Arequest-cargo-signoff` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/link/ev%3Arequest-dispatch` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/link/ev%3Arequest-loading` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/link/ev%3Arequest-unloading` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/link/self` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/location` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/schema` · `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/status`
- **客户端验收场景** `["interaction-ac310a500c3abce203f9ddd705de12af1414dfd44a22e40db0e8e60f40949345","read.context-freight-settlement-31cda1d92021","waybill-fulfillment#waybill"]` · `story` `waybill-fulfillment` `#/steps/0` · `implementation` `route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","waybill-fulfillment#waybill"]`
- **验收步骤** 提供 `base_minor` → 提供 `daily_penalty_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `sign-from-proposal.freight-quoteContractWaybill` → 观察 `client-obligation-9e8770a3b4171d7f6a60f677ad7b4e85ea71f4d222d03d8d26253ebfa44808b4`
- **停止条件** `7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **客户端义务** `client-obligation-9e8770a3b4171d7f6a60f677ad7b4e85ea71f4d222d03d8d26253ebfa44808b4` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `sign-from-proposal.freight-quoteContractWaybill` · `real-client` · 预期 `{"fields":{"base_minor":80000,"daily_penalty_minor":2500,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["freight_minor","id","signed_at"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/waybill-fulfillment%23waybill/status`
- **待确认** `base_minor`、`daily_penalty_minor`、`deliver_by`、`freight_minor`、`id`、`signed_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-defed3ec53a41f930c7e415aacf02b5a524971576854564a81760697fd9deab4"></a>

### sign-from-proposal.freight-quoteContractWaybill

托运需求方在货运撮合渠道接受承运报价方的《司机运费报价》，签发《货物运单》，运费合计850元。运单约定8月3日 09:00（UTC）前送达，每逾期一天扣25元。

- **交互** `interaction-defed3ec53a41f930c7e415aacf02b5a524971576854564a81760697fd9deab4`
- **角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **业务前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **关联任务** [`implementation-task-255d89d2e6d01032029b6803a3dca5756e0fec1c6df5585abc8ac0a69d35930f`](tasks.md#implementation-task-255d89d2e6d01032029b6803a3dca5756e0fec1c6df5585abc8ac0a69d35930f) · [`implementation-task-95658153aeb5369559dc70914105188474309ad8da3783f25fd38671824de61f`](tasks.md#implementation-task-95658153aeb5369559dc70914105188474309ad8da3783f25fd38671824de61f) · [`implementation-task-6f1f97b1acd3ef92e560f5e653aeb574e2572c014262edf2d030166f7a1dd064`](tasks.md#implementation-task-6f1f97b1acd3ef92e560f5e653aeb574e2572c014262edf2d030166f7a1dd064)
- **关联操作** `sign-from-proposal.freight-quoteContractWaybill`
- **来源** `story` `waybill-fulfillment` `#/steps/0` · `implementation` `route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post`
- **输入责任** `base_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `surcharge_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `deliver_by` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `daily_penalty_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `freight_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.id` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.signed_at` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.base_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.surcharge_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.deliver_by` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.daily_penalty_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **结果** `accepted` · `7d907933-1d49-5cf9-938b-3e695b1a4e7b.freight_minor` · 来源 `service` · 详情读取 `route.read.7d907933-1d49-5cf9-938b-3e695b1a4e7b`

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-defed3ec53a41f930c7e415aacf02b5a524971576854564a81760697fd9deab4--b864919acf0e7d0b8f58318bc616e1e56361dc0cccf5749120698cebe6d30de0"></a>

#### `late-settlement` / `waybill-fulfillment#waybill`

- **故事步骤** `waybill-fulfillment` · `waybill`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **用例请求值** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `readContractWaybill` · `GET /waybills/{contractId}` · `#/paths/~1waybills~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["daily_penalty_minor"]` = `2500` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["freight_minor"]` = `85000` · `derived` · `$["id"]` = `"on-time-settlement-waybill"` · `service-id` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `late-settlement/waybill-fulfillment%23waybill/identity` · `late-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22base_minor%22%5D` · `late-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22daily_penalty_minor%22%5D` · `late-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22deliver_by%22%5D` · `late-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22freight_minor%22%5D` · `late-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22id%22%5D` · `late-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22signed_at%22%5D` · `late-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22surcharge_minor%22%5D` · `late-settlement/waybill-fulfillment%23waybill/link/curies` · `late-settlement/waybill-fulfillment%23waybill/link/ev%3Aproposal` · `late-settlement/waybill-fulfillment%23waybill/link/ev%3Arequest-cargo-signoff` · `late-settlement/waybill-fulfillment%23waybill/link/ev%3Arequest-dispatch` · `late-settlement/waybill-fulfillment%23waybill/link/ev%3Arequest-loading` · `late-settlement/waybill-fulfillment%23waybill/link/ev%3Arequest-unloading` · `late-settlement/waybill-fulfillment%23waybill/link/self` · `late-settlement/waybill-fulfillment%23waybill/location` · `late-settlement/waybill-fulfillment%23waybill/schema` · `late-settlement/waybill-fulfillment%23waybill/status`
- **客户端验收场景** `["interaction-defed3ec53a41f930c7e415aacf02b5a524971576854564a81760697fd9deab4","late-settlement","waybill-fulfillment#waybill"]` · `story` `waybill-fulfillment` `#/steps/0` · `implementation` `route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post` · `acceptance` `["late-settlement","waybill-fulfillment#waybill"]`
- **验收步骤** 提供 `base_minor` → 提供 `daily_penalty_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `sign-from-proposal.freight-quoteContractWaybill` → 观察 `client-obligation-38cafeeec28b8537dbaef991c521f480fd048ac5ea66af4fd939edf9a054d5d2`
- **停止条件** `7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **客户端义务** `client-obligation-38cafeeec28b8537dbaef991c521f480fd048ac5ea66af4fd939edf9a054d5d2` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `sign-from-proposal.freight-quoteContractWaybill` · `real-client` · 预期 `{"fields":{"base_minor":80000,"daily_penalty_minor":2500,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["freight_minor","id","signed_at"]}` · 来源 HTTP 义务 `late-settlement/waybill-fulfillment%23waybill/status`
- **待确认** `base_minor`、`daily_penalty_minor`、`deliver_by`、`freight_minor`、`id`、`signed_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-sign-7d907933-1d49-5cf9-938b-3e695-c9a63fdaa9aaf9d6c550f1d2051c103b05030ebc87e5bdd3380a1879a563a6d2--interaction-defed3ec53a41f930c7e415aacf02b5a524971576854564a81760697fd9deab4--2e0f9796474f984baf98188069ce9ff30604739519c645f771813d259ab0c369"></a>

#### `on-time-settlement` / `waybill-fulfillment#waybill`

- **故事步骤** `waybill-fulfillment` · `waybill`
- **执行角色** `9bfdd829-3221-5ac9-9792-868e13a5c3c5`
- **入口操作** `sign-from-proposal.freight-quoteContractWaybill` · `POST /load-offers/{offerId}/freight-quote/waybills` · `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post`
- **入口资格** 从 `waybill-fulfillment#waybill#discover` 提供的当前关系 `ev:sign-waybill` 进入
- **场景前置** `waybill-fulfillment-freight-matching#quote` · `waybill-fulfillment#waybill#discover`
- **资源绑定** `offerId` 来自 `capture_1_0`
- **用例请求值** `base_minor` = `80000` · `daily_penalty_minor` = `2500` · `deliver_by` = `"2026-08-03T09:00:00Z"` · `surcharge_minor` = `5000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:proposal`
- **响应中不可用的关系** `ev:request-cargo-signoff` · `ev:request-dispatch` · `ev:request-loading` · `ev:request-unloading`
- **详情读取** `readContractWaybill` · `GET /waybills/{contractId}` · `#/paths/~1waybills~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["base_minor"]` = `80000` · `caller` · `$["daily_penalty_minor"]` = `2500` · `caller` · `$["deliver_by"]` = `"2026-08-03T09:00:00Z"` · `caller` · `$["freight_minor"]` = `85000` · `derived` · `$["id"]` = `"on-time-settlement-waybill"` · `service-id` · `$["signed_at"]` = `"2026-08-01T11:00:00Z"` · `service-time` · `$["surcharge_minor"]` = `5000` · `caller`
- **HTTP 义务** `on-time-settlement/waybill-fulfillment%23waybill/identity` · `on-time-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22base_minor%22%5D` · `on-time-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22daily_penalty_minor%22%5D` · `on-time-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22deliver_by%22%5D` · `on-time-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22freight_minor%22%5D` · `on-time-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22signed_at%22%5D` · `on-time-settlement/waybill-fulfillment%23waybill/json-equal/%24%5B%22surcharge_minor%22%5D` · `on-time-settlement/waybill-fulfillment%23waybill/link/curies` · `on-time-settlement/waybill-fulfillment%23waybill/link/ev%3Aproposal` · `on-time-settlement/waybill-fulfillment%23waybill/link/ev%3Arequest-cargo-signoff` · `on-time-settlement/waybill-fulfillment%23waybill/link/ev%3Arequest-dispatch` · `on-time-settlement/waybill-fulfillment%23waybill/link/ev%3Arequest-loading` · `on-time-settlement/waybill-fulfillment%23waybill/link/ev%3Arequest-unloading` · `on-time-settlement/waybill-fulfillment%23waybill/link/self` · `on-time-settlement/waybill-fulfillment%23waybill/location` · `on-time-settlement/waybill-fulfillment%23waybill/schema` · `on-time-settlement/waybill-fulfillment%23waybill/status`
- **客户端验收场景** `["interaction-defed3ec53a41f930c7e415aacf02b5a524971576854564a81760697fd9deab4","on-time-settlement","waybill-fulfillment#waybill"]` · `story` `waybill-fulfillment` `#/steps/0` · `implementation` `route.sign-from-f8ad0bcf-e6c0-52c7-9ad6-be40f2e40d2b.7d907933-1d49-5cf9-938b-3e695b1a4e7b` `#/paths/~1load-offers~1%7BofferId%7D~1freight-quote~1waybills/post` · `acceptance` `["on-time-settlement","waybill-fulfillment#waybill"]`
- **验收步骤** 提供 `base_minor` → 提供 `daily_penalty_minor` → 提供 `deliver_by` → 提供 `surcharge_minor` → 执行 `sign-from-proposal.freight-quoteContractWaybill` → 观察 `client-obligation-d07a0dbbf47f3b292576889474c33653d3b4124638712768d30557d58739e5f6`
- **停止条件** `7d907933-1d49-5cf9-938b-3e695b1a4e7b`
- **客户端义务** `client-obligation-d07a0dbbf47f3b292576889474c33653d3b4124638712768d30557d58739e5f6` · `9bfdd829-3221-5ac9-9792-868e13a5c3c5` · `after-action` · `request` · `sign-from-proposal.freight-quoteContractWaybill` · `real-client` · 预期 `{"fields":{"base_minor":80000,"daily_penalty_minor":2500,"deliver_by":"2026-08-03T09:00:00Z","surcharge_minor":5000},"forbidden":["freight_minor","id","signed_at"]}` · 来源 HTTP 义务 `on-time-settlement/waybill-fulfillment%23waybill/status`
- **待确认** `base_minor`、`daily_penalty_minor`、`deliver_by`、`freight_minor`、`id`、`signed_at`、`surcharge_minor` 的界面展示要求尚未声明。

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81"></a>

## 签署运费结算单，双方权责自此成立

能力卡 [`cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81`](slices/cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81.json)

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-0e692e7227e9876e0b71c8fb9f4ca09712e835d439e766186e1bf2bb19d2d08e"></a>

### signContractFreightSettlement

运费支付方（托运货主）核对《货主签收回执》和《卸货送达回执》，向结算开票方（货运撮合平台）签发《运费结算单》。本票逾期2天，扣款50元，应付运费800元。

- **交互** `interaction-0e692e7227e9876e0b71c8fb9f4ca09712e835d439e766186e1bf2bb19d2d08e`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-waybill-fulfillment#signed` · `late-waybill-fulfillment#arrived`
- **关联任务** [`implementation-task-b0971d7580648a83e510bafd1d41259a80f298d81634d2381516d4c9705409c8`](tasks.md#implementation-task-b0971d7580648a83e510bafd1d41259a80f298d81634d2381516d4c9705409c8) · [`implementation-task-055674cc974e1bd2b0e4cc61a3e60c5d1a898c2bb47c79a034aca747766b7654`](tasks.md#implementation-task-055674cc974e1bd2b0e4cc61a3e60c5d1a898c2bb47c79a034aca747766b7654) · [`implementation-task-66ad15ceb6ee6762579141cd818f598a74df1313c3eec65d9dc4ca0f94d1a90b`](tasks.md#implementation-task-66ad15ceb6ee6762579141cd818f598a74df1313c3eec65d9dc4ca0f94d1a90b)
- **关联操作** `signContractFreightSettlement`
- **来源** `story` `late-settlement` `#/steps/0` · `implementation` `route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8` `#/paths/~1freight-settlements/post`
- **输入责任** `signoff_id` · `user` · `id` · 可写 · 必填
- **输入责任** `penalty_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `payable_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-0e692e7227e9876e0b71c8fb9f4ca09712e835d439e766186e1bf2bb19d2d08e--36fd85dc4997701664b76f9e230537ea6102a671fe024e8421ea2bcb368c7fd4"></a>

#### `late-settlement` / `late-settlement#settle`

- **故事步骤** `late-settlement` · `settle`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `signContractFreightSettlement` · `POST /freight-settlements` · `#/paths/~1freight-settlements/post`
- **场景前置** `late-waybill-fulfillment#signed` · `late-waybill-fulfillment#arrived`
- **用例请求值** `signoff_id` = `"late-settlement-signed"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:upstream` · `ev:request-invoice`
- **响应中不可用的关系** `ev:request-freight-payment`
- **详情读取** `readContractFreightSettlement` · `GET /freight-settlements/{contractId}` · `#/paths/~1freight-settlements~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["id"]` = `"late-settlement-settle"` · `service-id` · `$["payable_minor"]` = `80000` · `derived` · `$["penalty_minor"]` = `5000` · `derived` · `$["signed_at"]` = `"2026-08-04T13:00:00Z"` · `service-time` · `$["signoff_id"]` = `"late-settlement-signed"` · `caller`
- **HTTP 义务** `late-settlement/late-settlement%23settle/identity` · `late-settlement/late-settlement%23settle/json-equal/%24%5B%22id%22%5D` · `late-settlement/late-settlement%23settle/json-equal/%24%5B%22payable_minor%22%5D` · `late-settlement/late-settlement%23settle/json-equal/%24%5B%22penalty_minor%22%5D` · `late-settlement/late-settlement%23settle/json-equal/%24%5B%22signed_at%22%5D` · `late-settlement/late-settlement%23settle/json-equal/%24%5B%22signoff_id%22%5D` · `late-settlement/late-settlement%23settle/link/collection` · `late-settlement/late-settlement%23settle/link/curies` · `late-settlement/late-settlement%23settle/link/ev%3Arequest-freight-payment` · `late-settlement/late-settlement%23settle/link/ev%3Arequest-invoice` · `late-settlement/late-settlement%23settle/link/ev%3Aupstream` · `late-settlement/late-settlement%23settle/link/self` · `late-settlement/late-settlement%23settle/location` · `late-settlement/late-settlement%23settle/schema` · `late-settlement/late-settlement%23settle/status`
- **客户端验收场景** `["interaction-0e692e7227e9876e0b71c8fb9f4ca09712e835d439e766186e1bf2bb19d2d08e","late-settlement","late-settlement#settle"]` · `story` `late-settlement` `#/steps/0` · `implementation` `route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8` `#/paths/~1freight-settlements/post` · `acceptance` `["late-settlement","late-settlement#settle"]`
- **验收步骤** 提供 `signoff_id` → 执行 `signContractFreightSettlement` → 观察 `client-obligation-3d6001d79e50d6d96146e45fe511ca16eafac901c0377bd9062cc5cb346c9601`
- **停止条件** `ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **客户端义务** `client-obligation-3d6001d79e50d6d96146e45fe511ca16eafac901c0377bd9062cc5cb346c9601` · `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8` · `after-action` · `request` · `signContractFreightSettlement` · `real-client` · 预期 `{"fields":{"signoff_id":"late-settlement-signed"},"forbidden":["id","payable_minor","penalty_minor","signed_at"]}` · 来源 HTTP 义务 `late-settlement/late-settlement%23settle/status`
- **待确认** `id`、`payable_minor`、`penalty_minor`、`signed_at`、`signoff_id` 的界面展示要求尚未声明。

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-1abdc8624191591328d0d883a031f941e608645cbbcf9505e1c721637afc23f0"></a>

### signContractFreightSettlement

运费支付方（托运货主）核对《货主签收回执》和《卸货送达回执》，向结算开票方（货运撮合平台）签发《运费结算单》。本票逾期2天，扣款50元，应付运费800元。

- **交互** `interaction-1abdc8624191591328d0d883a031f941e608645cbbcf9505e1c721637afc23f0`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `late-waybill-fulfillment#signed` · `late-waybill-fulfillment#arrived`
- **关联任务** [`implementation-task-b0971d7580648a83e510bafd1d41259a80f298d81634d2381516d4c9705409c8`](tasks.md#implementation-task-b0971d7580648a83e510bafd1d41259a80f298d81634d2381516d4c9705409c8) · [`implementation-task-055674cc974e1bd2b0e4cc61a3e60c5d1a898c2bb47c79a034aca747766b7654`](tasks.md#implementation-task-055674cc974e1bd2b0e4cc61a3e60c5d1a898c2bb47c79a034aca747766b7654) · [`implementation-task-66ad15ceb6ee6762579141cd818f598a74df1313c3eec65d9dc4ca0f94d1a90b`](tasks.md#implementation-task-66ad15ceb6ee6762579141cd818f598a74df1313c3eec65d9dc4ca0f94d1a90b)
- **关联操作** `signContractFreightSettlement`
- **来源** `story` `late-settlement` `#/steps/0` · `implementation` `route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8` `#/paths/~1freight-settlements/post`
- **输入责任** `signoff_id` · `user` · `id` · 可写 · 必填
- **输入责任** `penalty_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `payable_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-1abdc8624191591328d0d883a031f941e608645cbbcf9505e1c721637afc23f0--2e740e7d8ec9532bc5334bc645e83b3537aaac164479575a0d045555526cef6d"></a>

#### `journey-late-delivery-settlement` / `late-settlement#settle`

- **故事步骤** `late-settlement` · `settle`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `signContractFreightSettlement` · `POST /freight-settlements` · `#/paths/~1freight-settlements/post`
- **场景前置** `late-waybill-fulfillment#signed` · `late-waybill-fulfillment#arrived`
- **用例请求值** `signoff_id` = `"late-settlement-signed"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:upstream` · `ev:request-invoice`
- **响应中不可用的关系** `ev:request-freight-payment`
- **详情读取** `readContractFreightSettlement` · `GET /freight-settlements/{contractId}` · `#/paths/~1freight-settlements~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["id"]` = `"late-settlement-settle"` · `service-id` · `$["payable_minor"]` = `80000` · `derived` · `$["penalty_minor"]` = `5000` · `derived` · `$["signed_at"]` = `"2026-08-04T13:00:00Z"` · `service-time` · `$["signoff_id"]` = `"late-settlement-signed"` · `caller`
- **HTTP 义务** `journey-late-delivery-settlement/late-settlement%23settle/identity` · `journey-late-delivery-settlement/late-settlement%23settle/json-equal/%24%5B%22id%22%5D` · `journey-late-delivery-settlement/late-settlement%23settle/json-equal/%24%5B%22payable_minor%22%5D` · `journey-late-delivery-settlement/late-settlement%23settle/json-equal/%24%5B%22penalty_minor%22%5D` · `journey-late-delivery-settlement/late-settlement%23settle/json-equal/%24%5B%22signed_at%22%5D` · `journey-late-delivery-settlement/late-settlement%23settle/json-equal/%24%5B%22signoff_id%22%5D` · `journey-late-delivery-settlement/late-settlement%23settle/link/collection` · `journey-late-delivery-settlement/late-settlement%23settle/link/curies` · `journey-late-delivery-settlement/late-settlement%23settle/link/ev%3Arequest-freight-payment` · `journey-late-delivery-settlement/late-settlement%23settle/link/ev%3Arequest-invoice` · `journey-late-delivery-settlement/late-settlement%23settle/link/ev%3Aupstream` · `journey-late-delivery-settlement/late-settlement%23settle/link/self` · `journey-late-delivery-settlement/late-settlement%23settle/location` · `journey-late-delivery-settlement/late-settlement%23settle/schema` · `journey-late-delivery-settlement/late-settlement%23settle/status`
- **客户端验收场景** `["interaction-1abdc8624191591328d0d883a031f941e608645cbbcf9505e1c721637afc23f0","journey-late-delivery-settlement","late-settlement#settle"]` · `story` `late-settlement` `#/steps/0` · `implementation` `route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8` `#/paths/~1freight-settlements/post` · `acceptance` `["journey-late-delivery-settlement","late-settlement#settle"]`
- **验收步骤** 提供 `signoff_id` → 执行 `signContractFreightSettlement` → 观察 `client-obligation-f1e6eee567bbd870a192953fc3846902035fab34b9ecacb9e6df33b15e8a1d94`
- **停止条件** `ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **客户端义务** `client-obligation-f1e6eee567bbd870a192953fc3846902035fab34b9ecacb9e6df33b15e8a1d94` · `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8` · `after-action` · `request` · `signContractFreightSettlement` · `real-client` · 预期 `{"fields":{"signoff_id":"late-settlement-signed"},"forbidden":["id","payable_minor","penalty_minor","signed_at"]}` · 来源 HTTP 义务 `journey-late-delivery-settlement/late-settlement%23settle/status`
- **待确认** `id`、`payable_minor`、`penalty_minor`、`signed_at`、`signoff_id` 的界面展示要求尚未声明。

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-1abdc8624191591328d0d883a031f941e608645cbbcf9505e1c721637afc23f0--a4111555f389e6a301b3456dd2cbb9ba63342afdc1ff2ddbd7e8e60f76520fa7"></a>

#### `read.context-freight-settlement-31cda1d92021` / `late-settlement#settle`

- **故事步骤** `late-settlement` · `settle`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `signContractFreightSettlement` · `POST /freight-settlements` · `#/paths/~1freight-settlements/post`
- **场景前置** `late-waybill-fulfillment#signed` · `late-waybill-fulfillment#arrived`
- **用例请求值** `signoff_id` = `"late-settlement-signed"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:upstream` · `ev:request-invoice`
- **响应中不可用的关系** `ev:request-freight-payment`
- **详情读取** `readContractFreightSettlement` · `GET /freight-settlements/{contractId}` · `#/paths/~1freight-settlements~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["id"]` = `"late-settlement-settle"` · `service-id` · `$["payable_minor"]` = `80000` · `derived` · `$["penalty_minor"]` = `5000` · `derived` · `$["signed_at"]` = `"2026-08-04T13:00:00Z"` · `service-time` · `$["signoff_id"]` = `"late-settlement-signed"` · `caller`
- **HTTP 义务** `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/identity` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/json-equal/%24%5B%22id%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/json-equal/%24%5B%22payable_minor%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/json-equal/%24%5B%22penalty_minor%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/json-equal/%24%5B%22signed_at%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/json-equal/%24%5B%22signoff_id%22%5D` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/link/collection` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/link/curies` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/link/ev%3Arequest-freight-payment` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/link/ev%3Arequest-invoice` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/link/ev%3Aupstream` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/link/self` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/location` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/schema` · `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/status`
- **客户端验收场景** `["interaction-1abdc8624191591328d0d883a031f941e608645cbbcf9505e1c721637afc23f0","read.context-freight-settlement-31cda1d92021","late-settlement#settle"]` · `story` `late-settlement` `#/steps/0` · `implementation` `route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8` `#/paths/~1freight-settlements/post` · `acceptance` `["read.context-freight-settlement-31cda1d92021","late-settlement#settle"]`
- **验收步骤** 提供 `signoff_id` → 执行 `signContractFreightSettlement` → 观察 `client-obligation-a46d622e15bc065c1d3aa5eadd960e42d3f5ecd032ebcf5215198360f5c1c6b5`
- **停止条件** `ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **客户端义务** `client-obligation-a46d622e15bc065c1d3aa5eadd960e42d3f5ecd032ebcf5215198360f5c1c6b5` · `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8` · `after-action` · `request` · `signContractFreightSettlement` · `real-client` · 预期 `{"fields":{"signoff_id":"late-settlement-signed"},"forbidden":["id","payable_minor","penalty_minor","signed_at"]}` · 来源 HTTP 义务 `read.context-freight-settlement-31cda1d92021/late-settlement%23settle/status`
- **待确认** `id`、`payable_minor`、`penalty_minor`、`signed_at`、`signoff_id` 的界面展示要求尚未声明。

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-7be38c80b000aad0e0f999ee432b935f455fbc5deafef05245068db81887cc86"></a>

### signContractFreightSettlement

运费支付方（托运货主）核对《货主签收回执》和《卸货送达回执》，向结算开票方（货运撮合平台）签发《运费结算单》。本票按时送达，逾期扣款为0元，应付运费850元。

- **交互** `interaction-7be38c80b000aad0e0f999ee432b935f455fbc5deafef05245068db81887cc86`
- **角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **业务前置** `waybill-fulfillment#signed` · `waybill-fulfillment#arrived`
- **关联任务** [`implementation-task-b0971d7580648a83e510bafd1d41259a80f298d81634d2381516d4c9705409c8`](tasks.md#implementation-task-b0971d7580648a83e510bafd1d41259a80f298d81634d2381516d4c9705409c8) · [`implementation-task-055674cc974e1bd2b0e4cc61a3e60c5d1a898c2bb47c79a034aca747766b7654`](tasks.md#implementation-task-055674cc974e1bd2b0e4cc61a3e60c5d1a898c2bb47c79a034aca747766b7654) · [`implementation-task-66ad15ceb6ee6762579141cd818f598a74df1313c3eec65d9dc4ca0f94d1a90b`](tasks.md#implementation-task-66ad15ceb6ee6762579141cd818f598a74df1313c3eec65d9dc4ca0f94d1a90b)
- **关联操作** `signContractFreightSettlement`
- **来源** `story` `on-time-settlement` `#/steps/0` · `implementation` `route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8` `#/paths/~1freight-settlements/post` · `acceptance` `["on-time-settlement__http__settle__route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8__auth-unauthenticated","on-time-settlement__http__settle__route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8__auth-unauthenticated#check"]` · `acceptance` `["on-time-settlement__neg__settle__input-missing-required-signoff_id","on-time-settlement__neg__settle__input-missing-required-signoff_id#reject"]`
- **输入责任** `signoff_id` · `user` · `id` · 可写 · 必填
- **输入责任** `penalty_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `payable_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.id` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signed_at` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.signoff_id` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.penalty_minor` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **结果** `accepted` · `ea172db3-7015-55ca-b76d-eddaadc8c3f8.payable_minor` · 来源 `service` · 详情读取 `route.read.ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **失败与恢复** `authorization` · `["on-time-settlement__http__settle__route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8__auth-unauthenticated","on-time-settlement__http__settle__route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["on-time-settlement__neg__settle__input-missing-required-signoff_id","on-time-settlement__neg__settle__input-missing-required-signoff_id#reject"]` · input.missing\_required · 字段 `/signoff_id` · 停止当前操作

<a id="cap-write-sign-ea172db3-7015-55ca-b76d-eddaa-8c734c961f64c03c78fac884c295704f1273b62c8d8f402d0c90d04a58a48d81--interaction-7be38c80b000aad0e0f999ee432b935f455fbc5deafef05245068db81887cc86--4521638cdc53fb8c75696bf599dc140cfd5555d0c365a147fe6fefd0f65c951d"></a>

#### `on-time-settlement` / `on-time-settlement#settle`

- **故事步骤** `on-time-settlement` · `settle`
- **执行角色** `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8`
- **入口操作** `signContractFreightSettlement` · `POST /freight-settlements` · `#/paths/~1freight-settlements/post`
- **场景前置** `waybill-fulfillment#signed` · `waybill-fulfillment#arrived`
- **用例请求值** `signoff_id` = `"on-time-settlement-signed"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:upstream` · `ev:request-invoice`
- **响应中不可用的关系** `ev:request-freight-payment`
- **详情读取** `readContractFreightSettlement` · `GET /freight-settlements/{contractId}` · `#/paths/~1freight-settlements~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["id"]` = `"on-time-settlement-settle"` · `service-id` · `$["payable_minor"]` = `85000` · `derived` · `$["penalty_minor"]` = `0` · `derived` · `$["signed_at"]` = `"2026-08-03T03:00:00Z"` · `service-time` · `$["signoff_id"]` = `"on-time-settlement-signed"` · `caller`
- **HTTP 义务** `on-time-settlement/on-time-settlement%23settle/identity` · `on-time-settlement/on-time-settlement%23settle/json-equal/%24%5B%22id%22%5D` · `on-time-settlement/on-time-settlement%23settle/json-equal/%24%5B%22payable_minor%22%5D` · `on-time-settlement/on-time-settlement%23settle/json-equal/%24%5B%22penalty_minor%22%5D` · `on-time-settlement/on-time-settlement%23settle/json-equal/%24%5B%22signed_at%22%5D` · `on-time-settlement/on-time-settlement%23settle/json-equal/%24%5B%22signoff_id%22%5D` · `on-time-settlement/on-time-settlement%23settle/link/collection` · `on-time-settlement/on-time-settlement%23settle/link/curies` · `on-time-settlement/on-time-settlement%23settle/link/ev%3Arequest-freight-payment` · `on-time-settlement/on-time-settlement%23settle/link/ev%3Arequest-invoice` · `on-time-settlement/on-time-settlement%23settle/link/ev%3Aupstream` · `on-time-settlement/on-time-settlement%23settle/link/self` · `on-time-settlement/on-time-settlement%23settle/location` · `on-time-settlement/on-time-settlement%23settle/schema` · `on-time-settlement/on-time-settlement%23settle/status`
- **客户端验收场景** `["interaction-7be38c80b000aad0e0f999ee432b935f455fbc5deafef05245068db81887cc86","on-time-settlement","on-time-settlement#settle"]` · `story` `on-time-settlement` `#/steps/0` · `implementation` `route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8` `#/paths/~1freight-settlements/post` · `acceptance` `["on-time-settlement__http__settle__route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8__auth-unauthenticated","on-time-settlement__http__settle__route.sign.ea172db3-7015-55ca-b76d-eddaadc8c3f8__auth-unauthenticated#check"]` · `acceptance` `["on-time-settlement__neg__settle__input-missing-required-signoff_id","on-time-settlement__neg__settle__input-missing-required-signoff_id#reject"]` · `acceptance` `["on-time-settlement","on-time-settlement#settle"]`
- **验收步骤** 提供 `signoff_id` → 执行 `signContractFreightSettlement` → 观察 `client-obligation-fb897ddcc7eabaf0f8be6326e6f67b80dd22ae3161c2a283c39bdce97c50e69d`
- **停止条件** `ea172db3-7015-55ca-b76d-eddaadc8c3f8`
- **客户端义务** `client-obligation-fb897ddcc7eabaf0f8be6326e6f67b80dd22ae3161c2a283c39bdce97c50e69d` · `871c5a2c-b0c9-5f61-9078-4da07a1ee1f8` · `after-action` · `request` · `signContractFreightSettlement` · `real-client` · 预期 `{"fields":{"signoff_id":"on-time-settlement-signed"},"forbidden":["id","payable_minor","penalty_minor","signed_at"]}` · 来源 HTTP 义务 `on-time-settlement/on-time-settlement%23settle/status`
- **待确认** `id`、`payable_minor`、`penalty_minor`、`signed_at`、`signoff_id` 的界面展示要求尚未声明。

## 待确认与未编译

- `unsupported` Service discovery has no separate domain implementation.（`api.root`、`getApiRoot`）
- `missing-observation` No authored client observation for listRfpLoadOffer.（`cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1`、`interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-1"]`、`["interaction-05f9572806e8911d84f51599a29ea2b0bcdb8786d27169f9fc639cdcdec17957","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-1"]`）
- `missing-observation` No authored client observation for listRfpLoadOffer.（`cap-read-route-list-bfc51985-7014-55f1-bc0c--1d7ffa639458721c013244784714dffa74d3913f41dc9651d3160990a8af02a1`、`interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-2"]`、`["interaction-6f3ca5f3243fcf611f2b277fb97060b718dfdb38d15a53248e58062df9b1f627","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-2"]`）
- `missing-observation` No authored client observation for listContractFreightSettlement.（`cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109`、`interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-2"]`、`["interaction-e200f036f61c8750e5ffcaf481d75026bfd9987f6a57c1678f447d490690542c","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-2"]`）
- `missing-observation` No authored client observation for listContractFreightSettlement.（`cap-read-route-list-ea172db3-7015-55ca-b76d--f9c18f22f8224d970f4d74709530bf3769dc5bef5c7e9c09748e8afe655dc109`、`interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-1"]`、`["interaction-f7421065ef885795d7b290ef78046c202dc45f3ee5d563bc8b46e7a39e695770","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-1"]`）
- `missing-observation` No authored client observation for readRequestUnloading.（`cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f`、`interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-34"]`、`["interaction-896535e216c08a2f17e260ce1aaa89db4cd14e1a3e4700e6708791d4e3ba510f","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-34"]`）
- `missing-observation` No authored client observation for readRequestUnloading.（`cap-read-route-read-00b1db17-3200-570d-b681--e1784b13c542ef8c7e9450a2fd92038fa7b4e080c06ffa3428fc8d7658e7428f`、`interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-33"]`、`["interaction-d6279f4b4360aa8bf9ec4413aac7af7d2f6aa045330dc4edce8a96645b8e0e66","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-33"]`）
- `missing-observation` No authored client observation for readRequestFreightPayment.（`cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33`、`interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-17"]`、`["interaction-7dfade5ebd82a53245975d4b45bb035ad9463a18895d230dbf1025fd02c3d005","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-17"]`）
- `missing-observation` No authored client observation for readRequestFreightPayment.（`cap-read-route-read-107e3743-f9cc-5238-808b--35b4dd582f2143a5b409bbe90e719b0a6d65da9f276fb2e78f236228d8354f33`、`interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-18"]`、`["interaction-ca40e0a991762ac639327406c710b346021bcf60110e9ed15d5d6e6f78d3ce84","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-18"]`）
- `missing-observation` No authored client observation for readRequestInvoice.（`cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a`、`interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-20"]`、`["interaction-1697643af047646e1e01cf0dc6d7b6947397857f3d6742d6f767f5079a6d902a","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-20"]`）
- `missing-observation` No authored client observation for readRequestInvoice.（`cap-read-route-read-14c3f1c8-2e53-5d96-8aa5--10316cb037bd80453e91158d68a81dd3ba567f3f3f29c8e14cfe0aedbd93e77a`、`interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-19"]`、`["interaction-51ec2a893e23d4240bd24776a89460a09291abdc899cc9711ac47c434abcffb3","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-19"]`）
- `missing-observation` No authored client observation for readConfirmationUnloading.（`cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618`、`interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-24"]`、`["interaction-630ef98789e1d5b4448f7d2123118d535f276f0ffdc4fc0db0edfdb41ff638bc","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-24"]`）
- `missing-observation` No authored client observation for readConfirmationUnloading.（`cap-read-route-read-3197146f-effb-5209-9879--f6561cac2ba8292e238cebbdfcf38ddb1aaad37ab0ecd0c53edc5b112a737618`、`interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-23"]`、`["interaction-d6aa9c86626831d2927245eba52fb91760b2b06e67e37a8b0043b91dc5997075","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-23"]`）
- `missing-observation` No authored client observation for readContractWaybill.（`cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b`、`interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-25"]`、`["interaction-24c538ec7d8b384a3421a2bd0a7c17863e999e1b338f4c0cb42b5c038850a0a4","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-25"]`）
- `missing-observation` No authored client observation for readContractWaybill.（`cap-read-route-read-7d907933-1d49-5cf9-938b--749aaa36647715960002d6a46b42ab7852a95e52697b19b8934aa17a0596811b`、`interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-26"]`、`["interaction-a4f4e4a5f18aa9671de56608bfe38b902210fdc3b929ecf14338dbbc55e24eb9","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-26"]`）
- `missing-observation` No authored client observation for readConfirmationLoading.（`cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947`、`interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-21"]`、`["interaction-b0cdb9e668dd23448310aa935f4dda47c86b19c67588302c0fa247dc26e5d918","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-21"]`）
- `missing-observation` No authored client observation for readConfirmationLoading.（`cap-read-route-read-95cd5e52-866e-57cf-8a99--dc9b8d935a3f24bc99100a0b4770722cf1aa6bd36332c2eb09b818571b809947`、`interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-22"]`、`["interaction-f7222f0f1a259ef848ade3b903c3a472ab40c5aeba7aac2add12dcb529e40862","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-22"]`）
- `missing-observation` No authored client observation for readConfirmationCargoSignoff.（`cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e`、`interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-17"]`、`["interaction-d4d95d3dd99ac267202a8098e2d143c8d6ad3095500b5fdca7584e4d9aa77744","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-17"]`）
- `missing-observation` No authored client observation for readConfirmationCargoSignoff.（`cap-read-route-read-9e93b844-2d83-5013-92ab--dc3b7de8e5c3ef218b3758dddc0a7dcd67aebce5b8c2cdc93873e8338bb6350e`、`interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-18"]`、`["interaction-ea3bed8f71345d6af738c853da473960510080732ca2968a89959d42255a8ff4","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-18"]`）
- `missing-observation` No authored client observation for readConfirmationInvoice.（`cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186`、`interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-14"]`、`["interaction-1ca75906ab9fdb3fed0e739fe8e5eeed91452793fcc2df009adc5008fa83e74b","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-14"]`）
- `missing-observation` No authored client observation for readConfirmationInvoice.（`cap-read-route-read-a8a02748-5b96-5a8c-a0c5--0cc73bdc83720f941a1d73fea5b52c8a62311e8a5fbb369d23fb77f974ce6186`、`interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-13"]`、`["interaction-3f4b3aff94c776d15608ad239f6b956db19ef5af235839bdc515f8b93007f96f","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-13"]`）
- `missing-observation` No authored client observation for readConfirmationDispatch.（`cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f`、`interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-20"]`、`["interaction-4804fc3949afd267758b047d6324d123efa3c4fc266ff044e4557ff4972ee35d","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-20"]`）
- `missing-observation` No authored client observation for readConfirmationDispatch.（`cap-read-route-read-ad64a27d-3b6a-5a6a-97a3--45179705f0591d432239fb67f3e42c576a1e25fa203e752aa649d9aa0b3c712f`、`interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-19"]`、`["interaction-7463bcf7fd9a464d027b0623b4c1c7767724aff64861774c25d83b613b22500d","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-19"]`）
- `missing-observation` No authored client observation for readRequestDispatch.（`cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7`、`interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-29"]`、`["interaction-1538a77678d1dd2624bcd52a7870d83054b4c9afdb89eaeb2b1cc6d372b91dc9","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-29"]`）
- `missing-observation` No authored client observation for readRequestDispatch.（`cap-read-route-read-b825defb-c148-50ee-b88f--070948b898d249a85069edfeb81d63271522e91ee7357056fc25238a7de1cdc7`、`interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-30"]`、`["interaction-cb34fdfd8dbcf50e60b6b508d149c0d15e65ac561ce3591075935df47fff3c07","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-30"]`）
- `missing-observation` No authored client observation for readRfpLoadOffer.（`cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365`、`interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-7"]`、`["interaction-4d78ee41423c58443435add32c08106c1d168a38d62ddaed864a4ed241307cef","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-7"]`）
- `missing-observation` No authored client observation for readRfpLoadOffer.（`cap-read-route-read-bfc51985-7014-55f1-bc0c--bb26f76e5daf8c737ddab0464ef53880c26fe2239a96ccee3b9847b852661365`、`interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-8"]`、`["interaction-a5e44355a0983cd0caa04a2ab5ecf07d55b27faff01308928fd8204a10998354","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-8"]`）
- `missing-observation` No authored client observation for readConfirmationFreightPayment.（`cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3`、`interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-11"]`、`["interaction-1692893713fcb909a751c8040a5ae5468c3cf2b7664dda2d4290fc9a0eba9fe9","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-11"]`）
- `missing-observation` No authored client observation for readConfirmationFreightPayment.（`cap-read-route-read-e3b3cdc3-ec40-5c50-83d4--1157654b2c0a6e869d52e51e6cb584bd2461412c04218eeb051c75bd944a9cf3`、`interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-12"]`、`["interaction-dc1f124c1fc2824d12d488ecea27cfcae4785f5c72568210cc4952fb770ece04","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-12"]`）
- `missing-observation` No authored client observation for readContractFreightSettlement.（`cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a`、`interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-15"]`、`["interaction-63a7d7a3c372c254ceb1f88c029286000a58017466114465f1773bb3415c53b0","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-15"]`）
- `missing-observation` No authored client observation for readContractFreightSettlement.（`cap-read-route-read-ea172db3-7015-55ca-b76d--1090352e0ceb25ae278136fd2b368da9d392dc0e1e606d78f4a4f385e35c226a`、`interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-16"]`、`["interaction-661b0595feded253186ffdc105521f683d50e14347b340863171bab3402c5896","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-16"]`）
- `missing-observation` No authored client observation for readRequestLoading.（`cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4`、`interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-31"]`、`["interaction-0620dfec8b2eda2a4a7e83abd2e424668917faf1b4b78dcde29cb2fa34e2a067","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-31"]`）
- `missing-observation` No authored client observation for readRequestLoading.（`cap-read-route-read-ebfd2d23-a7e1-5b3b-a521--fe3bc33ed35b3fc4e5238ffda08d68c313bb34041a2581f4cb20fd02163324c4`、`interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-32"]`、`["interaction-c31ef0c6cd2867347d9785ca4336514e3a06f41e2ad4bb7a6853e198112c1b66","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-32"]`）
- `missing-observation` No authored client observation for readRequestCargoSignoff.（`cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14`、`interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-28"]`、`["interaction-547fcaaa44e0e8f8cf2e951e1f1d043692f79ab11ff6301996055497ae420fe0","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-28"]`）
- `missing-observation` No authored client observation for readRequestCargoSignoff.（`cap-read-route-read-f312814a-0c0f-5f33-ba5c--238535bf1614be4693c4b98e60bc5d5c978becd8fd9e649608ac42a3f034ee14`、`interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-27"]`、`["interaction-cfb29daed7e9c6462832b57af68103717b96eb627797e74c44df497bf6cabda7","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-27"]`）
- `missing-observation` No authored client observation for readProposalFreightQuote.（`cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643`、`interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-5"]`、`["interaction-509c633676feb37043c69c63f4a0589ec6488c5e873bd1868b066ca5f7366cfc","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-5"]`）
- `missing-observation` No authored client observation for readProposalFreightQuote.（`cap-read-route-read-f8ad0bcf-e6c0-52c7-9ad6--4ae85c7a1b4bae6562723f0a3c22ead10b3aa853239ae723a95ada58d13f0643`、`interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-6"]`、`["interaction-7758662ef2144f5e66b25c8b2daa08949015158ead1e7e64edc65b0850f4215f","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-6"]`）
- `missing-observation` No authored client observation for read-from-request.unloadingConfirmationUnloading.（`cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982`、`interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-16"]`、`["interaction-c0ec551287841139e4f27698cd89ecbc087f938b4bac2822dd1b93884214334e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-16"]`）
- `missing-observation` No authored client observation for read-from-request.unloadingConfirmationUnloading.（`cap-read-route-read-from-00b1db17-3200-570d--6a5e1c6e6b4ec59d23b31cc5125d9ad09464d6c1efd1223a08d5c4ec396d6982`、`interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-15"]`、`["interaction-f7b4f19db19c489deff24fb66b04553da1096f43afe262640a9b4de95f46e20a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-15"]`）
- `missing-observation` No authored client observation for read-from-request.freight-paymentConfirmationFreightPayment.（`cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324`、`interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-8"]`、`["interaction-5a2a1d0ab60912fa85f7ef63f3e571f64d6442e76168c44e031cc46db5d9e9ed","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-8"]`）
- `missing-observation` No authored client observation for read-from-request.freight-paymentConfirmationFreightPayment.（`cap-read-route-read-from-107e3743-f9cc-5238--2338b1829b7ce99cdea4b394b41353b258e67a93f56d22c26e44ae3d5854c324`、`interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-7"]`、`["interaction-75a28a9857409cfe71f860c9ae276b860dd3a9478ab715e0c5910f0cba9f6f8f","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-7"]`）
- `missing-observation` No authored client observation for read-from-request.invoiceConfirmationInvoice.（`cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5`、`interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-9"]`、`["interaction-19e6d4321f9ae225fcf976dc9a1d8435662255140da4d45123044b89b1ede186","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-9"]`）
- `missing-observation` No authored client observation for read-from-request.invoiceConfirmationInvoice.（`cap-read-route-read-from-14c3f1c8-2e53-5d96--b360bd95061692ff96dbf14c33bf8d32b622253eb363b503b9dc59feb9519bb5`、`interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-10"]`、`["interaction-65d43815370f1df4fa16b335494a6503964a5934c55c1a55ae3d2efeec15a9c1","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-10"]`）
- `missing-observation` No authored client observation for read-from-contract.waybillRequestDispatch.（`cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74`、`interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-4"]`、`["interaction-6d35ecdbcb44a48907ac2eb26df20cea17816c75b6f27d880718362b79d7bf8e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-4"]`）
- `missing-observation` No authored client observation for read-from-contract.waybillRequestDispatch.（`cap-read-route-read-from-7d907933-1d49-5cf9--4d9e67d7073ac3a1dc19d6d23be7cf1c14774b5f2e2b039439fe9d15eb1a5e74`、`interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-3"]`、`["interaction-b31f991d8de910f9c035d770ac537386618a2c20901ccc45c7ce2e5654fe1dad","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-3"]`）
- `missing-observation` No authored client observation for read-from-contract.waybillRequestLoading.（`cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb`、`interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-5"]`、`["interaction-05e00b35fa92abecf8fe94248a57933d0ed7a76556d582837dc02b55c0390522","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-5"]`）
- `missing-observation` No authored client observation for read-from-contract.waybillRequestLoading.（`cap-read-route-read-from-7d907933-1d49-5cf9--61b0bd4db3808ad3db288203813b6409038911431ed7fcc425740291306461fb`、`interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-6"]`、`["interaction-7bcc70f0bacff7533d520c22d1bae10f92d8ed131fbe5a1dbbaa5f47954124cc","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-6"]`）
- `missing-observation` No authored client observation for read-from-contract.waybillRequestUnloading.（`cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d`、`interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-7"]`、`["interaction-10cf6760f365615aafa1bd094196917579cbb66dfce51c3c252c4a3a111e2e10","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-7"]`）
- `missing-observation` No authored client observation for read-from-contract.waybillRequestUnloading.（`cap-read-route-read-from-7d907933-1d49-5cf9--86b4009759b373a5aa00a62bef2c62af8a452dcc70a39b68c9865b6f3e87f55d`、`interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-8"]`、`["interaction-7e75e3b0812acd73ee9bf20ffdaae1fa056ad1bd0a23b221eb78c84279cc514a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-8"]`）
- `missing-observation` No authored client observation for read-from-contract.waybillRequestCargoSignoff.（`cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb`、`interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-1"]`、`["interaction-235278d260d8e611cd87d4e1817ecb67a59129df90e5ee513d3a7c9fa8205f3e","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-1"]`）
- `missing-observation` No authored client observation for read-from-contract.waybillRequestCargoSignoff.（`cap-read-route-read-from-7d907933-1d49-5cf9--ea891f5c3e3a856e7f8d60c8599664c7b4339d20e1423f0dd52758fab3c265bb`、`interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-2"]`、`["interaction-6e5db5a98bb96193f8b295280ea68e692d69ee5da0d81ad4a0eab3a863f6d652","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-2"]`）
- `missing-observation` No authored client observation for read-from-request.dispatchConfirmationDispatch.（`cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8`、`interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-11"]`、`["interaction-7dd77cbb2a431a9a8fbc3a58fdb062585afb664be49fc1827828246133478bbd","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-11"]`）
- `missing-observation` No authored client observation for read-from-request.dispatchConfirmationDispatch.（`cap-read-route-read-from-b825defb-c148-50ee--4964457800331bd2bf3bd42b0bf902f3c0338c7d32ad1b8e93ebeea469cc6be8`、`interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-12"]`、`["interaction-98d46ffdceff0ad58a5d2cbe556e6fa854174a84d07e2857cbc7a882d0b412e0","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-12"]`）
- `missing-observation` No authored client observation for read-from-rfp.load-offerProposalFreightQuote.（`cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f`、`interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-4"]`、`["interaction-33b31dbae7081f675ee21c54041c4fe45ef10d80d83acde5bb4602249f7233d5","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-4"]`）
- `missing-observation` No authored client observation for read-from-rfp.load-offerProposalFreightQuote.（`cap-read-route-read-from-bfc51985-7014-55f1--bed4bd4222b6089ec5524cd7a1f59211ab11ad46a00f0e841161ac0128fcba9f`、`interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d`、`["read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-3"]`、`["interaction-37d2024e6fe4e77513f49105f69d7d005ad25ab1fcea5eadf3d4136973e6e29d","read.context-freight-matching-0fab5e287552","read.context-freight-matching-0fab5e287552#get-3"]`）
- `missing-observation` No authored client observation for read-from-contract.freight-settlementRequestInvoice.（`cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b`、`interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-6"]`、`["interaction-af41e6bb14dd7e602e626251feb240fcd970527bb8d1eba5587c9020e9c09e6b","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-6"]`）
- `missing-observation` No authored client observation for read-from-contract.freight-settlementRequestInvoice.（`cap-read-route-read-from-ea172db3-7015-55ca--020d0c473fb187f7490ecf3afb5da6f2a1615298476241fbdeb72c5fb1264d5b`、`interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-5"]`、`["interaction-d84911170c6b7089114632b8382a8cf5d7471ed3fb66b525ea4342ff51b4ca3d","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-5"]`）
- `missing-observation` No authored client observation for read-from-contract.freight-settlementRequestFreightPayment.（`cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726`、`interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-4"]`、`["interaction-cb44eeb3ab38fa6a1b8f83e26b093d6f8aae948506523d7d5ea228e0bd83711d","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-4"]`）
- `missing-observation` No authored client observation for read-from-contract.freight-settlementRequestFreightPayment.（`cap-read-route-read-from-ea172db3-7015-55ca--64d7992d6a75fd563b068b72aabd80b04dd7af32856f234087ba45809d8f7726`、`interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5`、`["read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-3"]`、`["interaction-f8041c0de9420acfaccec49b78210a79318245680f2fe4a49d7871776a3859f5","read.context-freight-settlement-31cda1d92021","read.context-freight-settlement-31cda1d92021#get-3"]`）
- `missing-observation` No authored client observation for read-from-request.loadingConfirmationLoading.（`cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6`、`interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-14"]`、`["interaction-6b938c360524487cc8caf4c7f2aef50c2c80e2072b4d90e76245ad82a8f56192","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-14"]`）
- `missing-observation` No authored client observation for read-from-request.loadingConfirmationLoading.（`cap-read-route-read-from-ebfd2d23-a7e1-5b3b--8abddeb2c50a73b7879f8b5894cb88ff4349dc366013c82e7880a015e85d25f6`、`interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-13"]`、`["interaction-7ee307e926a58e1c1c9cfe4ef661e04114f232068a339dfeb1079b8d2dd05f01","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-13"]`）
- `missing-observation` No authored client observation for read-from-request.cargo-signoffConfirmationCargoSignoff.（`cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b`、`interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-9"]`、`["interaction-5656bc984299b2f291d48512209b8c9da006cc267e8129b081df5bbc2099c87a","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-9"]`）
- `missing-observation` No authored client observation for read-from-request.cargo-signoffConfirmationCargoSignoff.（`cap-read-route-read-from-f312814a-0c0f-5f33--f500e93f38d719952a42943c0da43bdc9eb0f8265d6e478ed4fa76189730831b`、`interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c`、`["read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-10"]`、`["interaction-58243a71fe4e72a8771ca3ea1f4c83f84224a78b055f934276a9404bf09e7b1c","read.context-waybill-fulfillment-e798b29cf8b1","read.context-waybill-fulfillment-e798b29cf8b1#get-10"]`）
- `missing-observation` No authored client observation for read-from-proposal.freight-quoteContractWaybill.（`cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664`、`interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a`、`["read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-1"]`、`["interaction-07cb779b07dfad6407e568ae1021efdf636b2e1e65da60fcfcbd050640ece67a","read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-1"]`）
- `missing-observation` No authored client observation for read-from-proposal.freight-quoteContractWaybill.（`cap-read-route-read-from-f8ad0bcf-e6c0-52c7--c986eb36abbaa1c85f6d6a41d77533f01523f1eaba99dfcb791f4d453f887664`、`interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048`、`["read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-2"]`、`["interaction-7b22b7d6643fa0f50db288b9f0f4c25e8f1febf4310f5e79acec4b9ee1c88048","read.context-freight-matching-e798b29cf8b1","read.context-freight-matching-e798b29cf8b1#get-2"]`）
