# 研发任务

[实现计划](plan.json) · [业务调用说明](interactions.md) · [HTTP 验收计划](../../acceptance/evidence-acceptance.json) · [执行说明](../../acceptance/README.md)

## 第 1 批

### 前端对接

<a id="implementation-task-f9e61b58c88385513de31850ce157f9aad2d8caeb31676a424cc0b9ffeff96e9"></a>

#### [Implement client interactions for 签署定点药店医保服务协议，双方权责自此成立](slices/cap-write-sign-34cb3dec-63e3-5634-9526-226a8-f6b9848fccb60dfa8d05182f185466ea14ca80db7fb706c89b3e79b99694d9ed.json)

- **调用入口** `POST /insurances`
- **业务场景** [`insured-pickup` / `pharmacy-agreement#agreement`](interactions.md#cap-write-sign-34cb3dec-63e3-5634-9526-226a8-f6b9848fccb60dfa8d05182f185466ea14ca80db7fb706c89b3e79b99694d9ed--interaction-48722de024813a6de890aaaea175d021b7e977db53119d6dd75e86079b2b74f6--284668b3422596634d5f514dbd07c73b5069731a4dac426617f261c710c36c60) · [`read.context-insurance-e2067c39a564` / `pharmacy-agreement#agreement`](interactions.md#cap-write-sign-34cb3dec-63e3-5634-9526-226a8-f6b9848fccb60dfa8d05182f185466ea14ca80db7fb706c89b3e79b99694d9ed--interaction-48722de024813a6de890aaaea175d021b7e977db53119d6dd75e86079b2b74f6--85e2e1bd2953cd6b351f8b8a10fd911ec7f3c296ed3a2c5232d48d801f7767e8) · [`read.context-pharmacy-e2067c39a564` / `pharmacy-agreement#agreement`](interactions.md#cap-write-sign-34cb3dec-63e3-5634-9526-226a8-f6b9848fccb60dfa8d05182f185466ea14ca80db7fb706c89b3e79b99694d9ed--interaction-48722de024813a6de890aaaea175d021b7e977db53119d6dd75e86079b2b74f6--462078482938823d14f1c92aed7c1fb005a9075bf413f730c07c510c9ad27019) · [`pharmacy-agreement#agreement`](interactions.md#cap-write-sign-34cb3dec-63e3-5634-9526-226a8-f6b9848fccb60dfa8d05182f185466ea14ca80db7fb706c89b3e79b99694d9ed--interaction-8c7f5854173c7caf4bd60ab0b6440eaf0a926323dc71b6b184dff55ccb902d3d--23f89f7750b67764b3bedd83096be3e6564167ae737e5e673ea6a13be09d69fe) · [`read.context-insurance-a25d0ad3a670` / `pharmacy-agreement#agreement`](interactions.md#cap-write-sign-34cb3dec-63e3-5634-9526-226a8-f6b9848fccb60dfa8d05182f185466ea14ca80db7fb706c89b3e79b99694d9ed--interaction-8c7f5854173c7caf4bd60ab0b6440eaf0a926323dc71b6b184dff55ccb902d3d--740fbf16f3eb9de41ec90c6490cb0578e8d39e7131ef7722879771535c8d0848)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-5786901ffaff596a56722ab98c1a210a749f399e67157e52f94b131617b4dd99"></a>

#### [Implement 签署定点药店医保服务协议，双方权责自此成立](slices/cap-write-sign-34cb3dec-63e3-5634-9526-226a8-f6b9848fccb60dfa8d05182f185466ea14ca80db7fb706c89b3e79b99694d9ed.json)

- **调用入口** `POST /insurances`
- **业务场景** [签署定点药店医保服务协议，双方权责自此成立](interactions.md#cap-write-sign-34cb3dec-63e3-5634-9526-226a8-f6b9848fccb60dfa8d05182f185466ea14ca80db7fb706c89b3e79b99694d9ed)
- **关联验收** [1097 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-68baf3a1614646827807eec893750755a8559c54a2dd8fb4298158e291214b99"></a>

#### [Verify 签署定点药店医保服务协议，双方权责自此成立](slices/cap-write-sign-34cb3dec-63e3-5634-9526-226a8-f6b9848fccb60dfa8d05182f185466ea14ca80db7fb706c89b3e79b99694d9ed.json)

- **先完成** [Implement 签署定点药店医保服务协议，双方权责自此成立](#implementation-task-5786901ffaff596a56722ab98c1a210a749f399e67157e52f94b131617b4dd99)
- **调用入口** `POST /insurances`
- **业务场景** [签署定点药店医保服务协议，双方权责自此成立](interactions.md#cap-write-sign-34cb3dec-63e3-5634-9526-226a8-f6b9848fccb60dfa8d05182f185466ea14ca80db7fb706c89b3e79b99694d9ed)
- **完成判据** [1097 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 2 批

### 前端对接

<a id="implementation-task-bbc17d4be6ef894a1011ab0510f1d48385d40c2410d1f35dccbd97d2f5a5fcf1"></a>

#### [Implement client interactions for 读取资源集合](slices/cap-read-route-ledger-b618e78a-8544-5287-9d8-6d5efdaa4439b9baca9879af747c3a24502a6f8779b7d6a16f330b279d0ab4cb.json)

- **先完成** [Implement client interactions for 签署定点药店医保服务协议，双方权责自此成立](#implementation-task-f9e61b58c88385513de31850ce157f9aad2d8caeb31676a424cc0b9ffeff96e9)
- **调用入口** `GET /insurances/{contractId}/claims`
- **业务场景** [`read.context-insurance-e2067c39a564#get-2`](interactions.md#cap-read-route-ledger-b618e78a-8544-5287-9d8-6d5efdaa4439b9baca9879af747c3a24502a6f8779b7d6a16f330b279d0ab4cb--interaction-68a6a9427c4428641830870b8627cb9a446d53ebda766a6413c382d465d70ec2--4434abfba7fdaaf8dc9e45c7b11b9b9f809bfb054cfcdbe8808aebb5d76ec267) · [`read.context-insurance-e2067c39a564#get-1`](interactions.md#cap-read-route-ledger-b618e78a-8544-5287-9d8-6d5efdaa4439b9baca9879af747c3a24502a6f8779b7d6a16f330b279d0ab4cb--interaction-dba0ccf87a108bc11c84acd9dd30cd931ecfddb6b9c4b8ff49558711c4cc957c--e7eb6543e5e2ee1b9bc0f404e5fdb01f4fd02f168c15ce7b30057908365cf6aa)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-fa9089a5b852b1d71e3dfebfc5444ab26038b65a02c8f73f5eb2784a1e8a2ca9"></a>

#### [Implement 读取资源集合](slices/cap-read-route-ledger-b618e78a-8544-5287-9d8-6d5efdaa4439b9baca9879af747c3a24502a6f8779b7d6a16f330b279d0ab4cb.json)

- **先完成** [Implement 签署定点药店医保服务协议，双方权责自此成立](#implementation-task-5786901ffaff596a56722ab98c1a210a749f399e67157e52f94b131617b4dd99)
- **调用入口** `GET /insurances/{contractId}/claims`
- **业务场景** [读取资源集合](interactions.md#cap-read-route-ledger-b618e78a-8544-5287-9d8-6d5efdaa4439b9baca9879af747c3a24502a6f8779b7d6a16f330b279d0ab4cb)
- **关联验收** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-2fd273b0bd65504f74db0e4eda6553275fbb1812e145e1a49031117f075fc201"></a>

#### [Verify 读取资源集合](slices/cap-read-route-ledger-b618e78a-8544-5287-9d8-6d5efdaa4439b9baca9879af747c3a24502a6f8779b7d6a16f330b279d0ab4cb.json)

- **先完成** [Implement 读取资源集合](#implementation-task-fa9089a5b852b1d71e3dfebfc5444ab26038b65a02c8f73f5eb2784a1e8a2ca9)
- **调用入口** `GET /insurances/{contractId}/claims`
- **业务场景** [读取资源集合](interactions.md#cap-read-route-ledger-b618e78a-8544-5287-9d8-6d5efdaa4439b9baca9879af747c3a24502a6f8779b7d6a16f330b279d0ab4cb)
- **完成判据** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 3 批

### 前端对接

<a id="implementation-task-a8ffbc7c2889d47f67fbe9b080c022d2caa12dda49a30f2c3ca8fcccb204211e"></a>

#### [Implement client interactions for 定点药店医保服务协议列表](slices/cap-read-route-list-34cb3dec-63e3-5634-9526--79c6145e9cf32664647a83c22cb48a239244480518cd09ebd2a9c95c758411d7.json)

- **先完成** [Implement client interactions for 签署定点药店医保服务协议，双方权责自此成立](#implementation-task-f9e61b58c88385513de31850ce157f9aad2d8caeb31676a424cc0b9ffeff96e9)
- **调用入口** `GET /insurances`
- **业务场景** [`read.context-insurance-a25d0ad3a670#get-2`](interactions.md#cap-read-route-list-34cb3dec-63e3-5634-9526--79c6145e9cf32664647a83c22cb48a239244480518cd09ebd2a9c95c758411d7--interaction-1afd2862ea3b42ffedfa435c0b2a09aa55bb235580e3458b476af2cd1fa4ee19--11ac527bfcfafb55a1e117d39283ddd7f7fb848d9da6b26faeb2a77275aa6550) · [`read.context-insurance-a25d0ad3a670#get-1`](interactions.md#cap-read-route-list-34cb3dec-63e3-5634-9526--79c6145e9cf32664647a83c22cb48a239244480518cd09ebd2a9c95c758411d7--interaction-8ff1b79fa7b01d12c3fbe0e9500a6d91d0b7beea689513f6af5120990e594f95--6f4745ece61cb36f5ffbcd98d0130c819032ec2ac126a95b055dd176c47e09ea)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-6bf20c5e2328da9d7aa3d038bf1acd0486a671e1535b74b2d8ae09807b54549b"></a>

#### [Implement 定点药店医保服务协议列表](slices/cap-read-route-list-34cb3dec-63e3-5634-9526--79c6145e9cf32664647a83c22cb48a239244480518cd09ebd2a9c95c758411d7.json)

- **先完成** [Implement 签署定点药店医保服务协议，双方权责自此成立](#implementation-task-5786901ffaff596a56722ab98c1a210a749f399e67157e52f94b131617b4dd99)
- **调用入口** `GET /insurances`
- **业务场景** [定点药店医保服务协议列表](interactions.md#cap-read-route-list-34cb3dec-63e3-5634-9526--79c6145e9cf32664647a83c22cb48a239244480518cd09ebd2a9c95c758411d7)
- **关联验收** [4 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-623838ebc76e7033a5f24b27b07d0e368a6827e948d3734dd46f130ce25ff320"></a>

#### [Verify 定点药店医保服务协议列表](slices/cap-read-route-list-34cb3dec-63e3-5634-9526--79c6145e9cf32664647a83c22cb48a239244480518cd09ebd2a9c95c758411d7.json)

- **先完成** [Implement 定点药店医保服务协议列表](#implementation-task-6bf20c5e2328da9d7aa3d038bf1acd0486a671e1535b74b2d8ae09807b54549b)
- **调用入口** `GET /insurances`
- **业务场景** [定点药店医保服务协议列表](interactions.md#cap-read-route-list-34cb3dec-63e3-5634-9526--79c6145e9cf32664647a83c22cb48a239244480518cd09ebd2a9c95c758411d7)
- **完成判据** [4 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 4 批

### 前端对接

<a id="implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8"></a>

#### [Implement client interactions for 签署门诊挂号单，双方权责自此成立](slices/cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333.json)

- **调用入口** `POST /visits`
- **业务场景** [`insured-pickup` / `external-visit#visit`](interactions.md#cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333--interaction-38d6c6e0908ddd6aff61ca283fa3d0a546d82d4f2752cadd0d1482acb8c50b3f--dae37cd3854452aeb7fd8c1954a9e1b7bb24771de55e70504448ed83441e08f6) · [`read.context-insurance-e2067c39a564` / `external-visit#visit`](interactions.md#cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333--interaction-38d6c6e0908ddd6aff61ca283fa3d0a546d82d4f2752cadd0d1482acb8c50b3f--4933832e8585ce42e65536182cab70d2dac9ff4d38dcc154ef736294c3c9a6f9) · [`read.context-pharmacy-e2067c39a564` / `external-visit#visit`](interactions.md#cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333--interaction-38d6c6e0908ddd6aff61ca283fa3d0a546d82d4f2752cadd0d1482acb8c50b3f--4379dbd2443d071c46fd3a909830fe8c63e884af8dae3283c9dce59b3c02ccd9) · [`external-visit#visit`](interactions.md#cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333--interaction-653f1d94f4f4948daa16513af04ad3060f3476ed59152dc6b59fdd3b7eec3db2--657c8e5e5a62b755c6f9088f34ee794749ccfd86d816c42935d5492025bdc086) · [`read.context-outpatient-91c162fa6a8b` / `external-visit#visit`](interactions.md#cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333--interaction-653f1d94f4f4948daa16513af04ad3060f3476ed59152dc6b59fdd3b7eec3db2--f36f898d7d9b1a54543200ee9dd94e0ef355f2035e88f0c64e65578592591fe9) · [`read.context-outpatient-cc16fb38cdf1` / `visit-to-pickup#visit`](interactions.md#cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333--interaction-6e9b190f5b7708dc22c8bd8231a228b7f052533d16b94bd094a012a55e812a59--ba9ee7d43387b8ef8a07ca77ba6b9f13263cdbe6720fdaf1ea96e8353186b7df) · [`visit-to-pickup#visit`](interactions.md#cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333--interaction-6e9b190f5b7708dc22c8bd8231a228b7f052533d16b94bd094a012a55e812a59--8e1077ba227ccc8a941d9a259dc1d200d8e617e1d5bb9ed9d447a82001562e10) · [`review-returned#visit`](interactions.md#cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333--interaction-edbb4f7010fc63493fd635c4b7652ad938861462175c3a62db44152ba9551eec--508f6187c8d18ea4511ecdc883f3df10aaba6683cf35f2bd8937c1eb30cd3372) · [`read.context-outpatient-c2ac70644773` / `review-returned#visit`](interactions.md#cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333--interaction-edbb4f7010fc63493fd635c4b7652ad938861462175c3a62db44152ba9551eec--5535d2d5f9dcf6781da87247f3f66add4c216f901f14a8d9df2d50f5aa2c77d9)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407"></a>

#### [Implement 签署门诊挂号单，双方权责自此成立](slices/cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333.json)

- **调用入口** `POST /visits`
- **业务场景** [签署门诊挂号单，双方权责自此成立](interactions.md#cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333)
- **关联验收** [2863 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-61e0b7608768ba9de31c14a76da1c871bdd83640c1d0322168b0cc2ee5df6784"></a>

#### [Verify 签署门诊挂号单，双方权责自此成立](slices/cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333.json)

- **先完成** [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `POST /visits`
- **业务场景** [签署门诊挂号单，双方权责自此成立](interactions.md#cap-write-sign-8f2d282b-215b-5f20-8ba3-66433-41ae502a93574b9b2acc9442b45c85da2581aea4762502ebf4d2f21052d66333)
- **完成判据** [2863 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 5 批

### 前端对接

<a id="implementation-task-a1e42e922e55f59e132bd09ec9c13a26ffdf47751563d3645f396fab8a92821c"></a>

#### [Implement client interactions for 门诊挂号单列表](slices/cap-read-route-list-8f2d282b-215b-5f20-8ba3--fabdcc0f4b8cdf4a89cd3c451c57846332b29e43fe575e507a442beb7a0cea49.json)

- **先完成** [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-2`](interactions.md#cap-read-route-list-8f2d282b-215b-5f20-8ba3--fabdcc0f4b8cdf4a89cd3c451c57846332b29e43fe575e507a442beb7a0cea49--interaction-3fec75a18bdf0b1cfdd777a15b61f5e6cda01a73853f6a2ad50b12909b416a6d--879d85398bc411c8d500c06f5e26ae47098573f9eb2f1ff547f275a9facff722) · [`read.context-outpatient-c2ac70644773#get-1`](interactions.md#cap-read-route-list-8f2d282b-215b-5f20-8ba3--fabdcc0f4b8cdf4a89cd3c451c57846332b29e43fe575e507a442beb7a0cea49--interaction-c4f4b7b25c61a6ffb20f51735edf21e5d0c9bbff9b8321dc6c6761773d2dd80a--4ff2f776336149f311163516a50783b468f5be9590c489e75d00f41eb72701d5)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-7b4e0d2c8e163d9987bb72773fad661e0525a062e1f089dc3fb850e5b0bf5715"></a>

#### [Implement 门诊挂号单列表](slices/cap-read-route-list-8f2d282b-215b-5f20-8ba3--fabdcc0f4b8cdf4a89cd3c451c57846332b29e43fe575e507a442beb7a0cea49.json)

- **先完成** [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits`
- **业务场景** [门诊挂号单列表](interactions.md#cap-read-route-list-8f2d282b-215b-5f20-8ba3--fabdcc0f4b8cdf4a89cd3c451c57846332b29e43fe575e507a442beb7a0cea49)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-ab073b4fbeb2264f6a60a29f8124808777b414074b1406ed42fcdd931a737032"></a>

#### [Verify 门诊挂号单列表](slices/cap-read-route-list-8f2d282b-215b-5f20-8ba3--fabdcc0f4b8cdf4a89cd3c451c57846332b29e43fe575e507a442beb7a0cea49.json)

- **先完成** [Implement 门诊挂号单列表](#implementation-task-7b4e0d2c8e163d9987bb72773fad661e0525a062e1f089dc3fb850e5b0bf5715)
- **调用入口** `GET /visits`
- **业务场景** [门诊挂号单列表](interactions.md#cap-read-route-list-8f2d282b-215b-5f20-8ba3--fabdcc0f4b8cdf4a89cd3c451c57846332b29e43fe575e507a442beb7a0cea49)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 6 批

### 前端对接

<a id="implementation-task-e1b9831367f059e80054d9c27f562cd8bd369b06ea7c1630012cb92da0d39102"></a>

#### [Implement client interactions for 外配购药单列表](slices/cap-read-route-list-b5130965-fbe9-5d5e-bada--25305b8f032779957e14cca60bd49e2567fa8550cc56a7c6777fce28edd2acaa.json)

- **调用入口** `GET /purchases`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-2`](interactions.md#cap-read-route-list-b5130965-fbe9-5d5e-bada--25305b8f032779957e14cca60bd49e2567fa8550cc56a7c6777fce28edd2acaa--interaction-6a0a6e11c9768f5844e9619c487d219d2c95f5f618a1586c1145f87df9d8a93d--de4bf5a71c4716fa3855151b8acc3549367e77a0b3e9cc8287945774d9cea4cf) · [`read.context-pharmacy-e2067c39a564#get-1`](interactions.md#cap-read-route-list-b5130965-fbe9-5d5e-bada--25305b8f032779957e14cca60bd49e2567fa8550cc56a7c6777fce28edd2acaa--interaction-87f6e7d3f7478ce6a0a070520c304d7c322dd5b52de11444b2dd7f7ee2ecf501--ab4c30f3811771ddbda6fb130c8950abfce834539344774080c0d197cf90cd54)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-f26731cf0c45e2678ba38d243c45f1e42cec1da633bb081ff1b9e5d319be14c2"></a>

#### [Implement 外配购药单列表](slices/cap-read-route-list-b5130965-fbe9-5d5e-bada--25305b8f032779957e14cca60bd49e2567fa8550cc56a7c6777fce28edd2acaa.json)

- **调用入口** `GET /purchases`
- **业务场景** [外配购药单列表](interactions.md#cap-read-route-list-b5130965-fbe9-5d5e-bada--25305b8f032779957e14cca60bd49e2567fa8550cc56a7c6777fce28edd2acaa)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-8be69bf9a48c340a2a746388c6fdcd1cebcc46eeaaf6d21ad14e36418f59d958"></a>

#### [Verify 外配购药单列表](slices/cap-read-route-list-b5130965-fbe9-5d5e-bada--25305b8f032779957e14cca60bd49e2567fa8550cc56a7c6777fce28edd2acaa.json)

- **先完成** [Implement 外配购药单列表](#implementation-task-f26731cf0c45e2678ba38d243c45f1e42cec1da633bb081ff1b9e5d319be14c2)
- **调用入口** `GET /purchases`
- **业务场景** [外配购药单列表](interactions.md#cap-read-route-list-b5130965-fbe9-5d5e-bada--25305b8f032779957e14cca60bd49e2567fa8550cc56a7c6777fce28edd2acaa)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 7 批

### 前端对接

<a id="implementation-task-6312b14d52592124d5025d75f5a230e433ea4dc697c4c9bdcbbe57d3215f8aa8"></a>

#### [Implement client interactions for 发起检查缴费单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193.json)

- **先完成** [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `POST /visits/{contractId}/exam-fee`
- **业务场景** [`external-visit#exam-fee`](interactions.md#cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193--interaction-2d7f9879b0924245d765621df36d9b16eeea3a0af584f718473ffc39cc42cd82--5b562353b6dcd75f5586ac09da243618ae9e1254016b31f5d9db5876333fc03d) · [`read.context-outpatient-91c162fa6a8b` / `external-visit#exam-fee`](interactions.md#cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193--interaction-2d7f9879b0924245d765621df36d9b16eeea3a0af584f718473ffc39cc42cd82--d01d2fc5718f9c73d955383cce47ca2c37a46b484a0d748873bca2de7f11ccd5) · [`insured-pickup` / `external-visit#exam-fee`](interactions.md#cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193--interaction-509e619796661901d8175c135e060558b59e23a36820f344fd453367707b21a9--12e85f47437d3a2c74758978404bd4297a97dba397d6893006c19c77d70921ae) · [`read.context-insurance-e2067c39a564` / `external-visit#exam-fee`](interactions.md#cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193--interaction-509e619796661901d8175c135e060558b59e23a36820f344fd453367707b21a9--22d944072a547b04db44ac3ad4d572375946b028be7c839acd40f09a20da7de7) · [`read.context-pharmacy-e2067c39a564` / `external-visit#exam-fee`](interactions.md#cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193--interaction-509e619796661901d8175c135e060558b59e23a36820f344fd453367707b21a9--0ff301540cc004b18b00029e00aeea8866a6179d7ab699294122779bd8d4a124) · [`read.context-outpatient-cc16fb38cdf1` / `visit-to-pickup#exam-fee`](interactions.md#cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193--interaction-949dbafd05addf9f9fc6dc5d2dbbe0903669f01a30a9726702f27ecfff240ebc--25eaf7160ed0f360af5139b09b3325f73c3ccfcf057cb0c0859b8de734b171a7) · [`visit-to-pickup#exam-fee`](interactions.md#cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193--interaction-949dbafd05addf9f9fc6dc5d2dbbe0903669f01a30a9726702f27ecfff240ebc--99ac4b9a3ebf895ed3b5f7598ee656c6b9769a5d123a91ef2d5af4b72b4e4c45) · [`review-returned#exam-fee`](interactions.md#cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193--interaction-c612f6922235074ccc4b5902c1ade38baf5aca8ff6b5c694ad66185c4acaad3b--9571a1790d030a4f4230d67ffea0bad1c3fcb0cd34c59e11d8a8c84509d52d75) · [`read.context-outpatient-c2ac70644773` / `review-returned#exam-fee`](interactions.md#cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193--interaction-c612f6922235074ccc4b5902c1ade38baf5aca8ff6b5c694ad66185c4acaad3b--ded7568ec791e0086250f1ec2868779f67de44ff1f6e78d9da3819fec30fa40f)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-9978158123caf309dc5e7fd260433356e55a094707b24a694f8a6f51ba7accd6"></a>

#### [Implement 发起检查缴费单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193.json)

- **先完成** [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `POST /visits/{contractId}/exam-fee`
- **业务场景** [发起检查缴费单，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193)
- **关联验收** [2107 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-f83560dc7cd4d68e2140e6814e8a51d6a704cd0ecaa2fcbab3227c3b45180da1"></a>

#### [Verify 发起检查缴费单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193.json)

- **先完成** [Implement 发起检查缴费单，开启一个有截止时间的履约窗口](#implementation-task-9978158123caf309dc5e7fd260433356e55a094707b24a694f8a6f51ba7accd6)
- **调用入口** `POST /visits/{contractId}/exam-fee`
- **业务场景** [发起检查缴费单，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-11ad046d-af35-58f7-b-5bcc3e113767146498bbf41661849df08beae146596c98ba1d5544908646c193)
- **完成判据** [2107 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 8 批

### 前端对接

<a id="implementation-task-24a44f01e507b5fe583c597e0ea7a729d476ec8bf63fe7355d4df58ceaea62da"></a>

#### [Implement client interactions for 登记检查费回执](slices/cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273.json)

- **先完成** [Implement client interactions for 发起检查缴费单，开启一个有截止时间的履约窗口](#implementation-task-6312b14d52592124d5025d75f5a230e433ea4dc697c4c9bdcbbe57d3215f8aa8)
- **调用入口** `POST /visits/{contractId}/exam-fee/confirmation`
- **业务场景** [`insured-pickup` / `external-visit#exam-paid`](interactions.md#cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273--interaction-1bf385e059e0ecb1b8a2bfeddb36ea6c57399c97fe0e00b24502ee66c10dacdf--826bfe39037a686672870eeab1115fd42889d3f6e54d40a1599f5297057042d4) · [`read.context-insurance-e2067c39a564` / `external-visit#exam-paid`](interactions.md#cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273--interaction-1bf385e059e0ecb1b8a2bfeddb36ea6c57399c97fe0e00b24502ee66c10dacdf--8b719f303b0d0eda0f57fae5eecfb465ed9b70c8f32ebc0837a262734fd40be4) · [`read.context-pharmacy-e2067c39a564` / `external-visit#exam-paid`](interactions.md#cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273--interaction-1bf385e059e0ecb1b8a2bfeddb36ea6c57399c97fe0e00b24502ee66c10dacdf--0539331dda710b35601e29a9149f3d7b373db477fefa74ca80f3e8e5f20e1dc8) · [`read.context-outpatient-cc16fb38cdf1` / `visit-to-pickup#exam-paid`](interactions.md#cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273--interaction-4204c743aed58e2e6beab12e9e355dc68ffe3068bb87ff1b9acce0eabcbac86f--6d9c40e1284c46b7137e8f15c56932484fce80ef634cbf0f98be650ecb665420) · [`visit-to-pickup#exam-paid`](interactions.md#cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273--interaction-4204c743aed58e2e6beab12e9e355dc68ffe3068bb87ff1b9acce0eabcbac86f--3c65fcead7dcd3fab38a6b78fb88734e42d42686a8129391a3d2ebe3672b443f) · [`external-visit#exam-paid`](interactions.md#cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273--interaction-66b0bfafa6fa908dfda6659e8c7f205dd520080418eddea490dd51ee1ba7d86b--9dc0518f94800602e9ab0cae23622d8bddc4bf0fe610f682749dd26e70258701) · [`read.context-outpatient-91c162fa6a8b` / `external-visit#exam-paid`](interactions.md#cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273--interaction-66b0bfafa6fa908dfda6659e8c7f205dd520080418eddea490dd51ee1ba7d86b--d76e365b614d31fcdceea0aaedcdf490e251297f5695fa6537e998b5d78adcc1) · [`review-returned#exam-paid`](interactions.md#cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273--interaction-b7da396fe121ce24d4f56008334e8a8859b3c02e0321d067c0ec0db03d4bd4ed--f7b1e18b2ceb4aed32a093689b217fdcaa743bc0502c80ac70d69f3ae295db9a) · [`read.context-outpatient-c2ac70644773` / `review-returned#exam-paid`](interactions.md#cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273--interaction-b7da396fe121ce24d4f56008334e8a8859b3c02e0321d067c0ec0db03d4bd4ed--bf4f6fb29fe7fc59dcdc32140c8d958021eff385ca6b075751435c69ea700f6f)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-ce229c9171dfd243d1763b6feb42b84a4d0b11fd7348e9eadb3564613869a46b"></a>

#### [Implement 登记检查费回执](slices/cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273.json)

- **先完成** [Implement 发起检查缴费单，开启一个有截止时间的履约窗口](#implementation-task-9978158123caf309dc5e7fd260433356e55a094707b24a694f8a6f51ba7accd6)
- **调用入口** `POST /visits/{contractId}/exam-fee/confirmation`
- **业务场景** [登记检查费回执](interactions.md#cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273)
- **关联验收** [2199 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-72519c9424c09b8a8fec192ecd288b2baee300c0d945d111291568bce34e87a0"></a>

#### [Verify 登记检查费回执](slices/cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273.json)

- **先完成** [Implement 登记检查费回执](#implementation-task-ce229c9171dfd243d1763b6feb42b84a4d0b11fd7348e9eadb3564613869a46b)
- **调用入口** `POST /visits/{contractId}/exam-fee/confirmation`
- **业务场景** [登记检查费回执](interactions.md#cap-write-route-confirm-acae3bc7-a19c-5122-9-a1c5c30b4f5fd8b7a8a9ce9d16f8b53a79a63fdc44c7e2b4c64b9c83fa2e9273)
- **完成判据** [2199 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 9 批

### 前端对接

<a id="implementation-task-a48829e4c7e5292ad5dd3eebe51dae7433cb0ce83028723c6fdc46121a7b1059"></a>

#### [Implement client interactions for 发起检查申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac.json)

- **先完成** [Implement client interactions for 登记检查费回执](#implementation-task-24a44f01e507b5fe583c597e0ea7a729d476ec8bf63fe7355d4df58ceaea62da)
- **调用入口** `POST /visits/{contractId}/exam`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1` / `visit-to-pickup#exam`](interactions.md#cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac--interaction-044c067e0ce8155ae782826e8a8adde83997a4631245f42c923e40accdfb9d3f--020d94848e06668d06585b0e8f1f59ba3731fc51ba5c776810165b9df34d1c6d) · [`visit-to-pickup#exam`](interactions.md#cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac--interaction-044c067e0ce8155ae782826e8a8adde83997a4631245f42c923e40accdfb9d3f--da661c11a07c92f4e653296c56395ba299c45a690bbb42e32e022a292365809b) · [`review-returned#exam`](interactions.md#cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac--interaction-1b1300d10ad1b642881fa59bf4c70d180580f3140f84853f0a23edd7d65ddeea--50ab0ef80ec65d62593e47cc653e35e43d9e7e35d02feae1004caf256cb00cd8) · [`read.context-outpatient-c2ac70644773` / `review-returned#exam`](interactions.md#cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac--interaction-1b1300d10ad1b642881fa59bf4c70d180580f3140f84853f0a23edd7d65ddeea--c4e335d797d422eb1af9bbab8a9f85bd60c0e184b04120045097672d45116b66) · [`insured-pickup` / `external-visit#exam`](interactions.md#cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac--interaction-92b010aff9126be021fe3ae800d6adf85f3a92fad0ae8444ac9336ed0e3743f2--10150412755280739040c1a01eea9f53747377eefd64592d04aca850c0e7b7d1) · [`read.context-insurance-e2067c39a564` / `external-visit#exam`](interactions.md#cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac--interaction-92b010aff9126be021fe3ae800d6adf85f3a92fad0ae8444ac9336ed0e3743f2--2c9d85731121d8609eab1cb208e824d64e648fb666565155eaf155e3935f1e7d) · [`read.context-pharmacy-e2067c39a564` / `external-visit#exam`](interactions.md#cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac--interaction-92b010aff9126be021fe3ae800d6adf85f3a92fad0ae8444ac9336ed0e3743f2--49661bfe7ae3169091fc0ff762396ed6facbd9979ad9768587dd4fdb3f57092b) · [`external-visit#exam`](interactions.md#cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac--interaction-d56c9f09fc0daf086ba9e518525ff3470a5c41d7d9012f28904ff70dadba24b1--c6490cd8374b28de5bfc148670da049ca6a77a764217a0e8bad16027818669b2) · [`read.context-outpatient-91c162fa6a8b` / `external-visit#exam`](interactions.md#cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac--interaction-d56c9f09fc0daf086ba9e518525ff3470a5c41d7d9012f28904ff70dadba24b1--123176dd2aa329148d6982583276b4a721b07ccee410a46793e18b42ff8173f5)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-aab506058af85e0028727c8d24f445bfab8635040a6941861ac50cbb44c6b1fa"></a>

#### [Implement 发起检查申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac.json)

- **先完成** [Implement 登记检查费回执](#implementation-task-ce229c9171dfd243d1763b6feb42b84a4d0b11fd7348e9eadb3564613869a46b)
- **调用入口** `POST /visits/{contractId}/exam`
- **业务场景** [发起检查申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac)
- **关联验收** [1950 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-a684426fcdda7a5c4c29acc86900d7840a3076efa736bd34b15bd1c4ac299477"></a>

#### [Verify 发起检查申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac.json)

- **先完成** [Implement 发起检查申请，开启一个有截止时间的履约窗口](#implementation-task-aab506058af85e0028727c8d24f445bfab8635040a6941861ac50cbb44c6b1fa)
- **调用入口** `POST /visits/{contractId}/exam`
- **业务场景** [发起检查申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-8d82a66c-2600-5c79-b-0f6459d06a473ffdf680592023f0b3000194c50d5eba55d7da66730390cdb3ac)
- **完成判据** [1950 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 10 批

### 前端对接

<a id="implementation-task-62c6f8bb0f33d14ecec99948ecf0ca2a4dc5d4c99c9519e21513836b0b554964"></a>

#### [Implement client interactions for 登记检查报告](slices/cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2.json)

- **先完成** [Implement client interactions for 发起检查申请，开启一个有截止时间的履约窗口](#implementation-task-a48829e4c7e5292ad5dd3eebe51dae7433cb0ce83028723c6fdc46121a7b1059)
- **调用入口** `POST /visits/{contractId}/exam/confirmation`
- **业务场景** [`review-returned#report`](interactions.md#cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2--interaction-59e78a7d6247784549d85e73cd475affb2130d2132e4bb4c705c08b2f35dda4a--44451f0db222366f2bfa13dcaabedaa5159a9eee6eeeae23a2f85cf361a97297) · [`read.context-outpatient-c2ac70644773` / `review-returned#report`](interactions.md#cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2--interaction-59e78a7d6247784549d85e73cd475affb2130d2132e4bb4c705c08b2f35dda4a--0ff657ba64119ce64c423ea5c60056573af6c112344dae60a64854cf7a8e45a2) · [`read.context-outpatient-cc16fb38cdf1` / `visit-to-pickup#report`](interactions.md#cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2--interaction-670b4c27e9314ecb2565c14230b5df2daaa9d40729ee7b2b0b41c79834a38df7--ca5782a282e92c2c94fb8dfb8e38cf848ec99ee1cac2493f5effa9d0e7ba75be) · [`visit-to-pickup#report`](interactions.md#cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2--interaction-670b4c27e9314ecb2565c14230b5df2daaa9d40729ee7b2b0b41c79834a38df7--5c31124c09e716a02e425a72309b2ebb44b7a13c679d9f7623311a3ae1d05566) · [`insured-pickup` / `external-visit#report`](interactions.md#cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2--interaction-a1ac3a59a42ca790d47335e2859d3ef02cd06b18c5b8fd7e71c286ca538a0a44--f3ac2956f0905c334448ea801fbd6ed854e1903dd4bbc13f5f5cc32c2600a80d) · [`read.context-insurance-e2067c39a564` / `external-visit#report`](interactions.md#cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2--interaction-a1ac3a59a42ca790d47335e2859d3ef02cd06b18c5b8fd7e71c286ca538a0a44--e02864be9ab597930a95ea536566ed4f0816301911e5d42fa0c5b24788b32827) · [`read.context-pharmacy-e2067c39a564` / `external-visit#report`](interactions.md#cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2--interaction-a1ac3a59a42ca790d47335e2859d3ef02cd06b18c5b8fd7e71c286ca538a0a44--435b871a8bdcbf0d2c18b19255ef1e845d94a52501d6770ae07dcd7c664ec775) · [`external-visit#report`](interactions.md#cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2--interaction-e6dc60f77e1d7e17b74bc519ef4e928bdcd0383416ffab0944722bc5d7d45078--00dc43fb01327e7444d76994e773c5c5a73899dc3034c68b755c228bb8a2cd5a) · [`read.context-outpatient-91c162fa6a8b` / `external-visit#report`](interactions.md#cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2--interaction-e6dc60f77e1d7e17b74bc519ef4e928bdcd0383416ffab0944722bc5d7d45078--cc085b60296d35613a76ad767ce69867a28036ae53e0eb0a630b56b2606db34a)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-58a388294938109c311050c37c9f277dbc9d9abc4154ed814b95ba2274f555b8"></a>

#### [Implement 登记检查报告](slices/cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2.json)

- **先完成** [Implement 发起检查申请，开启一个有截止时间的履约窗口](#implementation-task-aab506058af85e0028727c8d24f445bfab8635040a6941861ac50cbb44c6b1fa)
- **调用入口** `POST /visits/{contractId}/exam/confirmation`
- **业务场景** [登记检查报告](interactions.md#cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2)
- **关联验收** [2018 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-f00398d4a8be526ebf1348d0c6e80ddc143a3e6a19d0ee5629e6cff184a8faec"></a>

#### [Verify 登记检查报告](slices/cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2.json)

- **先完成** [Implement 登记检查报告](#implementation-task-58a388294938109c311050c37c9f277dbc9d9abc4154ed814b95ba2274f555b8)
- **调用入口** `POST /visits/{contractId}/exam/confirmation`
- **业务场景** [登记检查报告](interactions.md#cap-write-route-confirm-8e3b898f-ecd7-59d7-9-c67f1a32ce335843bef4afea6578208f1e852c53f60f28f29bf057375e292ab2)
- **完成判据** [2018 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 11 批

### 前端对接

<a id="implementation-task-1baf2506b4eb87c15e82b2ca3f1f1688252d247f6ca8f4b097bedcf08d90b32e"></a>

#### [Implement client interactions for 发起处方送审单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84.json)

- **先完成** [Implement client interactions for 登记检查报告](#implementation-task-62c6f8bb0f33d14ecec99948ecf0ca2a4dc5d4c99c9519e21513836b0b554964)
- **调用入口** `POST /visits/{contractId}/review`
- **业务场景** [`external-visit#review`](interactions.md#cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84--interaction-03d66349f2f918d7787621c29c89eb2a4ed5f613610cb77bc6ad842b75257481--a9ba83f90f2b7183b98cc6db9d723238a0fc4223d54bd03553055cedaa82ca6c) · [`read.context-outpatient-91c162fa6a8b` / `external-visit#review`](interactions.md#cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84--interaction-03d66349f2f918d7787621c29c89eb2a4ed5f613610cb77bc6ad842b75257481--229e18f20a048677792bb95e080e29cb9aae618631bfaa2717265b4bd8281fe0) · [`insured-pickup` / `external-visit#review`](interactions.md#cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84--interaction-3b1c97a14e2f4c837fca88d8af594d56e1880e7209a3d5259ffce53c2fe8e6fe--b220fa4a1c56a8d864bafb77cd901aeb52e0753a247533a95fd62cf51855970a) · [`read.context-insurance-e2067c39a564` / `external-visit#review`](interactions.md#cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84--interaction-3b1c97a14e2f4c837fca88d8af594d56e1880e7209a3d5259ffce53c2fe8e6fe--15fb8a5e9fb689b34f08b43b6db3e18945565330d46936cdefa56ff8d5a4a86e) · [`read.context-pharmacy-e2067c39a564` / `external-visit#review`](interactions.md#cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84--interaction-3b1c97a14e2f4c837fca88d8af594d56e1880e7209a3d5259ffce53c2fe8e6fe--aebd6e0a17f7943198a14a74fe99a3fc30b23cf8e3907a098f5feba53b483a90) · [`read.context-outpatient-cc16fb38cdf1` / `visit-to-pickup#review`](interactions.md#cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84--interaction-3dc22c1019d77f0079bd573c4c86a5a6c0fb179441765210f78725f2b12b3aa5--8bae799ccee46d3332257622cd0391dcf68929c014ca4df38f03f418bcb6a1d7) · [`visit-to-pickup#review`](interactions.md#cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84--interaction-3dc22c1019d77f0079bd573c4c86a5a6c0fb179441765210f78725f2b12b3aa5--399e8dcea276957ee0474941c55b7c6cf95b398268faabdff8244a6f4a3e46f7) · [`review-returned#review`](interactions.md#cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84--interaction-739a865a64ab02c04c8743952ee78177b0325f63f47fd6d02b3aef33e44dbb87--e1acc98e2a7309df9a65d47c7eeed8999e26644d4b77b4b22ea65b891398350b) · [`read.context-outpatient-c2ac70644773` / `review-returned#review`](interactions.md#cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84--interaction-739a865a64ab02c04c8743952ee78177b0325f63f47fd6d02b3aef33e44dbb87--ea17a7cc0b1611f024d43c5065d81b31538bd483afe596ad57009476f14c00f5)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-7a122a07e08630d180c904bc56ded52431df97bf4aca4431e349cfaa5ff67d6a"></a>

#### [Implement 发起处方送审单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84.json)

- **先完成** [Implement 登记检查报告](#implementation-task-58a388294938109c311050c37c9f277dbc9d9abc4154ed814b95ba2274f555b8)
- **调用入口** `POST /visits/{contractId}/review`
- **业务场景** [发起处方送审单，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84)
- **关联验收** [1951 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-234bc8a1e0cfb6e84b22988e72272fe9783b40be75b5a4bedd1f21cb15e8bf9d"></a>

#### [Verify 发起处方送审单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84.json)

- **先完成** [Implement 发起处方送审单，开启一个有截止时间的履约窗口](#implementation-task-7a122a07e08630d180c904bc56ded52431df97bf4aca4431e349cfaa5ff67d6a)
- **调用入口** `POST /visits/{contractId}/review`
- **业务场景** [发起处方送审单，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-83983f5e-9983-5f49-9-4fff4234e7e1a6b012849e81e13afcef843a82b907917c9db5de158f21aa9f84)
- **完成判据** [1951 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 12 批

### 前端对接

<a id="implementation-task-bb59c519efdac2e2804ca79e33f1dd49f9adf7591250221337e34e318779ef31"></a>

#### [Implement client interactions for 登记药师审方意见](slices/cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448.json)

- **先完成** [Implement client interactions for 发起处方送审单，开启一个有截止时间的履约窗口](#implementation-task-1baf2506b4eb87c15e82b2ca3f1f1688252d247f6ca8f4b097bedcf08d90b32e)
- **调用入口** `POST /visits/{contractId}/review/confirmation`
- **业务场景** [`external-visit#reviewed`](interactions.md#cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448--interaction-14e67e403f00b709a4ef67860fce78571e7a4a849a555894ae59e3d579b69700--dca994c2879e20d2e5a2ef6aa5d3530b59bd519966e8465622f57ebed2ac43c6) · [`read.context-outpatient-91c162fa6a8b` / `external-visit#reviewed`](interactions.md#cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448--interaction-14e67e403f00b709a4ef67860fce78571e7a4a849a555894ae59e3d579b69700--0cc11ecae36aa055d9546876fd43fb83f86d4708ec52930b5af3f33d317214d4) · [`insured-pickup` / `external-visit#reviewed`](interactions.md#cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448--interaction-1a7e09e1cc9bd71f53a8db9d8948f0deeab916734122cb5ed6001cde32fce31d--1974fd460ed7dee194d6100ef974af2175cbde0ca4555ea45d34bb0aba5f64ce) · [`read.context-insurance-e2067c39a564` / `external-visit#reviewed`](interactions.md#cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448--interaction-1a7e09e1cc9bd71f53a8db9d8948f0deeab916734122cb5ed6001cde32fce31d--a4c1f57bcbfd2eed2864d2367d9b5044aa9311f370eb9918fdbe74b0c7877180) · [`read.context-pharmacy-e2067c39a564` / `external-visit#reviewed`](interactions.md#cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448--interaction-1a7e09e1cc9bd71f53a8db9d8948f0deeab916734122cb5ed6001cde32fce31d--5a6b33624afb9b7dc83a7e41554dbacc3f473aaccfb4244307e0fc8478d41cf5) · [`review-returned#reviewed`](interactions.md#cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448--interaction-2695bd9576b9e5eeddb56557e430795f190ce3ebefc7d08fc178a511e66f09ea--5778385f5f8bd463940720b3bd8634eb06cbb577684b238b3ee351603accd90e) · [`read.context-outpatient-c2ac70644773` / `review-returned#reviewed`](interactions.md#cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448--interaction-2695bd9576b9e5eeddb56557e430795f190ce3ebefc7d08fc178a511e66f09ea--3ccab4c846ebe6c0db91f7c20270677604344f994572961f4f735ae16341ebe4) · [`read.context-outpatient-cc16fb38cdf1` / `visit-to-pickup#reviewed`](interactions.md#cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448--interaction-e0221d88c5306b07db8f2b11b78062d48bafd348270f61663b49952d9caec08e--7f8dace44b5977adfcdf011398683662d7adc53a2328b2440ea43ef3f4cac892) · [`visit-to-pickup#reviewed`](interactions.md#cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448--interaction-e0221d88c5306b07db8f2b11b78062d48bafd348270f61663b49952d9caec08e--cfa8b85bfaf1d0a93ae9152b936f1fca36b7245a1637393aa938dca2af09be07)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-34c694766cf35513d28a22a6e2bdd7b3b7074db53b282fc1940f736860baabe8"></a>

#### [Implement 登记药师审方意见](slices/cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448.json)

- **先完成** [Implement 发起处方送审单，开启一个有截止时间的履约窗口](#implementation-task-7a122a07e08630d180c904bc56ded52431df97bf4aca4431e349cfaa5ff67d6a)
- **调用入口** `POST /visits/{contractId}/review/confirmation`
- **业务场景** [登记药师审方意见](interactions.md#cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448)
- **关联验收** [2402 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-32cb510005582afc52ffa453bacc8d525718c4f18c7248e256b2b082c87d768b"></a>

#### [Verify 登记药师审方意见](slices/cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448.json)

- **先完成** [Implement 登记药师审方意见](#implementation-task-34c694766cf35513d28a22a6e2bdd7b3b7074db53b282fc1940f736860baabe8)
- **调用入口** `POST /visits/{contractId}/review/confirmation`
- **业务场景** [登记药师审方意见](interactions.md#cap-write-route-confirm-a95d9a05-0356-5552-8-91c9e14da9c1f2d098d16d41590246b9b3fa4be99626c946e3b379aeb8e60448)
- **完成判据** [2402 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 13 批

### 前端对接

<a id="implementation-task-f2731f02c7da739fd83ff01c8b672ac720f9fe5d326e890a9a1023b109dd6f0b"></a>

#### [Implement client interactions for 发起处方外配申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-4d53db4c-842c-5beb-a-ea8b7e00fb7c90a3ae3cb0ecdcb84feea2320d3408b40607289b414b3ef3554f.json)

- **先完成** [Implement client interactions for 登记药师审方意见](#implementation-task-bb59c519efdac2e2804ca79e33f1dd49f9adf7591250221337e34e318779ef31) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `POST /visits/{contractId}/transfer`
- **业务场景** [`insured-pickup` / `external-visit#transfer`](interactions.md#cap-write-route-request-4d53db4c-842c-5beb-a-ea8b7e00fb7c90a3ae3cb0ecdcb84feea2320d3408b40607289b414b3ef3554f--interaction-8568749532ab04d405a8a885d0e324f99d9c017c6db629c61a0e1e2d92054944--6fb1f00423fc76c35ac52a86ebb7210e48a87c307fb53c3b024dfc995ee616ad) · [`read.context-insurance-e2067c39a564` / `external-visit#transfer`](interactions.md#cap-write-route-request-4d53db4c-842c-5beb-a-ea8b7e00fb7c90a3ae3cb0ecdcb84feea2320d3408b40607289b414b3ef3554f--interaction-8568749532ab04d405a8a885d0e324f99d9c017c6db629c61a0e1e2d92054944--304f163d08f2b596e6d09b667fff2798edeb33b5635240b56decb4a5ed46e349) · [`read.context-pharmacy-e2067c39a564` / `external-visit#transfer`](interactions.md#cap-write-route-request-4d53db4c-842c-5beb-a-ea8b7e00fb7c90a3ae3cb0ecdcb84feea2320d3408b40607289b414b3ef3554f--interaction-8568749532ab04d405a8a885d0e324f99d9c017c6db629c61a0e1e2d92054944--5a17c3cabf236e71e36e6055a9f2eaa1aa81bdae09b9f2dbc2bbe216d21a129f) · [`external-visit#transfer`](interactions.md#cap-write-route-request-4d53db4c-842c-5beb-a-ea8b7e00fb7c90a3ae3cb0ecdcb84feea2320d3408b40607289b414b3ef3554f--interaction-fcbbc4659359686ff9774340d2823f6662c4f64dde1b99846cf82d84719f10f0--67bfb6f82504576bf1241039cbf2bc170091f2c419c898ecd48259d8f6cdac8c) · [`read.context-outpatient-91c162fa6a8b` / `external-visit#transfer`](interactions.md#cap-write-route-request-4d53db4c-842c-5beb-a-ea8b7e00fb7c90a3ae3cb0ecdcb84feea2320d3408b40607289b414b3ef3554f--interaction-fcbbc4659359686ff9774340d2823f6662c4f64dde1b99846cf82d84719f10f0--39b682e2af619b9a3eeccb3429a7ce3aea0809e1a5559c6a77c77a5e8e4abb6e)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-ef9f0755e1863bf36f6c65e994c2377213e896199b8c3de7b71b10b3fb854032"></a>

#### [Implement 发起处方外配申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-4d53db4c-842c-5beb-a-ea8b7e00fb7c90a3ae3cb0ecdcb84feea2320d3408b40607289b414b3ef3554f.json)

- **先完成** [Implement 登记药师审方意见](#implementation-task-34c694766cf35513d28a22a6e2bdd7b3b7074db53b282fc1940f736860baabe8) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `POST /visits/{contractId}/transfer`
- **业务场景** [发起处方外配申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-4d53db4c-842c-5beb-a-ea8b7e00fb7c90a3ae3cb0ecdcb84feea2320d3408b40607289b414b3ef3554f)
- **关联验收** [1236 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-be03e63484e40666009865c2394d9c87c61809a18debb61de0547d54bf70189d"></a>

#### [Verify 发起处方外配申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-4d53db4c-842c-5beb-a-ea8b7e00fb7c90a3ae3cb0ecdcb84feea2320d3408b40607289b414b3ef3554f.json)

- **先完成** [Implement 发起处方外配申请，开启一个有截止时间的履约窗口](#implementation-task-ef9f0755e1863bf36f6c65e994c2377213e896199b8c3de7b71b10b3fb854032)
- **调用入口** `POST /visits/{contractId}/transfer`
- **业务场景** [发起处方外配申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-4d53db4c-842c-5beb-a-ea8b7e00fb7c90a3ae3cb0ecdcb84feea2320d3408b40607289b414b3ef3554f)
- **完成判据** [1236 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 14 批

### 前端对接

<a id="implementation-task-5d9ad67547c19471241d363add2afe770b82200c4af75df3fa3808905c22ffa7"></a>

#### [Implement client interactions for 登记外配流转回执](slices/cap-write-route-confirm-a66a86cd-4b01-5672-b-9599f0ab638c4b012ff42bec01e9d22ffe826093c84e84d89326b5a2c8789300.json)

- **先完成** [Implement client interactions for 发起处方外配申请，开启一个有截止时间的履约窗口](#implementation-task-f2731f02c7da739fd83ff01c8b672ac720f9fe5d326e890a9a1023b109dd6f0b)
- **调用入口** `POST /visits/{contractId}/transfer/confirmation`
- **业务场景** [`insured-pickup` / `external-visit#transferred`](interactions.md#cap-write-route-confirm-a66a86cd-4b01-5672-b-9599f0ab638c4b012ff42bec01e9d22ffe826093c84e84d89326b5a2c8789300--interaction-4a23ace64fb91bad688ecde5ced86a8baaf014779ceb6018c0783eccf0f49da9--1e2ed65cee9de0cf45e4d204ced1a64bfcb80e0a646e2def81f04a4e3452e2cf) · [`read.context-insurance-e2067c39a564` / `external-visit#transferred`](interactions.md#cap-write-route-confirm-a66a86cd-4b01-5672-b-9599f0ab638c4b012ff42bec01e9d22ffe826093c84e84d89326b5a2c8789300--interaction-4a23ace64fb91bad688ecde5ced86a8baaf014779ceb6018c0783eccf0f49da9--22528339bdd9a08c751f73f98967cd0b8b1479a302b76567a4f0adcd51e714da) · [`read.context-pharmacy-e2067c39a564` / `external-visit#transferred`](interactions.md#cap-write-route-confirm-a66a86cd-4b01-5672-b-9599f0ab638c4b012ff42bec01e9d22ffe826093c84e84d89326b5a2c8789300--interaction-4a23ace64fb91bad688ecde5ced86a8baaf014779ceb6018c0783eccf0f49da9--00d9f3fd80e93edc377cb83211c751150a59132e6d7d741970cc1522b47e4910) · [`external-visit#transferred`](interactions.md#cap-write-route-confirm-a66a86cd-4b01-5672-b-9599f0ab638c4b012ff42bec01e9d22ffe826093c84e84d89326b5a2c8789300--interaction-6c425a1b064846140a98480592ec7bb008f1fb24a5f94db2d3406cfeee440630--d1412047a6a821fed9e609bb6fc43c44226be75ec1f58f4a006c174e1f22e077) · [`read.context-outpatient-91c162fa6a8b` / `external-visit#transferred`](interactions.md#cap-write-route-confirm-a66a86cd-4b01-5672-b-9599f0ab638c4b012ff42bec01e9d22ffe826093c84e84d89326b5a2c8789300--interaction-6c425a1b064846140a98480592ec7bb008f1fb24a5f94db2d3406cfeee440630--d3fd93cbcae89e23a13de320f188c2b41a53ea6713c88b7eaa512831b8a9b2f8)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-1cecd066efda3c559dfdd3e23deae3d372a445fbc30f87f40652380503d77b35"></a>

#### [Implement 登记外配流转回执](slices/cap-write-route-confirm-a66a86cd-4b01-5672-b-9599f0ab638c4b012ff42bec01e9d22ffe826093c84e84d89326b5a2c8789300.json)

- **先完成** [Implement 发起处方外配申请，开启一个有截止时间的履约窗口](#implementation-task-ef9f0755e1863bf36f6c65e994c2377213e896199b8c3de7b71b10b3fb854032)
- **调用入口** `POST /visits/{contractId}/transfer/confirmation`
- **业务场景** [登记外配流转回执](interactions.md#cap-write-route-confirm-a66a86cd-4b01-5672-b-9599f0ab638c4b012ff42bec01e9d22ffe826093c84e84d89326b5a2c8789300)
- **关联验收** [1231 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-91538083b06b4afcd6fb121756c20ffa41928dda70ba7be343cff3beb34556a2"></a>

#### [Verify 登记外配流转回执](slices/cap-write-route-confirm-a66a86cd-4b01-5672-b-9599f0ab638c4b012ff42bec01e9d22ffe826093c84e84d89326b5a2c8789300.json)

- **先完成** [Implement 登记外配流转回执](#implementation-task-1cecd066efda3c559dfdd3e23deae3d372a445fbc30f87f40652380503d77b35)
- **调用入口** `POST /visits/{contractId}/transfer/confirmation`
- **业务场景** [登记外配流转回执](interactions.md#cap-write-route-confirm-a66a86cd-4b01-5672-b-9599f0ab638c4b012ff42bec01e9d22ffe826093c84e84d89326b5a2c8789300)
- **完成判据** [1231 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 15 批

### 前端对接

<a id="implementation-task-333d6254df83f52e7cde71d683af7ac352d2dd369ba374b9cba6a157949af30c"></a>

#### [Implement client interactions for 签署外配购药单，双方权责自此成立](slices/cap-write-sign-b5130965-fbe9-5d5e-bada-d9d6f-dd224034ca8f379c1f6deefa34c666e465c44116e4e67d7c628e1ae857da30c1.json)

- **先完成** [Implement client interactions for 登记外配流转回执](#implementation-task-5d9ad67547c19471241d363add2afe770b82200c4af75df3fa3808905c22ffa7)
- **调用入口** `POST /purchases`
- **业务场景** [`insured-pickup` / `pharmacy-purchase#purchase`](interactions.md#cap-write-sign-b5130965-fbe9-5d5e-bada-d9d6f-dd224034ca8f379c1f6deefa34c666e465c44116e4e67d7c628e1ae857da30c1--interaction-9c9591d0f2c109615e374c3d223314fef32bb1d4bda37989943cff86832576aa--a494aaf7149eecc118b258ff12af513e5b6b72bf2b3d13d9d96e696d1a102b04) · [`read.context-insurance-e2067c39a564` / `pharmacy-purchase#purchase`](interactions.md#cap-write-sign-b5130965-fbe9-5d5e-bada-d9d6f-dd224034ca8f379c1f6deefa34c666e465c44116e4e67d7c628e1ae857da30c1--interaction-9c9591d0f2c109615e374c3d223314fef32bb1d4bda37989943cff86832576aa--eecffd879d625d25503f27d7915480415b6a4a51d08b765a39a65d7ce44a281f) · [`read.context-pharmacy-e2067c39a564` / `pharmacy-purchase#purchase`](interactions.md#cap-write-sign-b5130965-fbe9-5d5e-bada-d9d6f-dd224034ca8f379c1f6deefa34c666e465c44116e4e67d7c628e1ae857da30c1--interaction-9c9591d0f2c109615e374c3d223314fef32bb1d4bda37989943cff86832576aa--4208eaea2d1e742bb04ccd022052b179ec9369f4ee6975a706065c0761314bdd)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-ceb816188077bb5acac67f7cb8e2289aa23e22e64af4172c7c933e5137e0753d"></a>

#### [Implement 签署外配购药单，双方权责自此成立](slices/cap-write-sign-b5130965-fbe9-5d5e-bada-d9d6f-dd224034ca8f379c1f6deefa34c666e465c44116e4e67d7c628e1ae857da30c1.json)

- **先完成** [Implement 登记外配流转回执](#implementation-task-1cecd066efda3c559dfdd3e23deae3d372a445fbc30f87f40652380503d77b35)
- **调用入口** `POST /purchases`
- **业务场景** [签署外配购药单，双方权责自此成立](interactions.md#cap-write-sign-b5130965-fbe9-5d5e-bada-d9d6f-dd224034ca8f379c1f6deefa34c666e465c44116e4e67d7c628e1ae857da30c1)
- **关联验收** [1291 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-1b777d95e108b81b7d6541840131e24ca79ac3004a0c4b6e779ceec4cd919b23"></a>

#### [Verify 签署外配购药单，双方权责自此成立](slices/cap-write-sign-b5130965-fbe9-5d5e-bada-d9d6f-dd224034ca8f379c1f6deefa34c666e465c44116e4e67d7c628e1ae857da30c1.json)

- **先完成** [Implement 签署外配购药单，双方权责自此成立](#implementation-task-ceb816188077bb5acac67f7cb8e2289aa23e22e64af4172c7c933e5137e0753d)
- **调用入口** `POST /purchases`
- **业务场景** [签署外配购药单，双方权责自此成立](interactions.md#cap-write-sign-b5130965-fbe9-5d5e-bada-d9d6f-dd224034ca8f379c1f6deefa34c666e465c44116e4e67d7c628e1ae857da30c1)
- **完成判据** [1291 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 16 批

### 前端对接

<a id="implementation-task-736a49c353f89720f00c98064f33629b81233efc50a51bdb9c53f3f368892624"></a>

#### [Implement client interactions for 发起到店核验申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-8848b62d-8f84-5843-8-4f53832853f5d606a597ff9306bf897414454813fb4d804197b8c68cbce9c0a6.json)

- **先完成** [Implement client interactions for 签署外配购药单，双方权责自此成立](#implementation-task-333d6254df83f52e7cde71d683af7ac352d2dd369ba374b9cba6a157949af30c)
- **调用入口** `POST /purchases/{contractId}/verification`
- **业务场景** [`insured-pickup` / `pharmacy-purchase#verify`](interactions.md#cap-write-route-request-8848b62d-8f84-5843-8-4f53832853f5d606a597ff9306bf897414454813fb4d804197b8c68cbce9c0a6--interaction-7a4c96970f25497381e944689cc809cd7045ccc742b27946761d3837623d22af--93fad25880f927224f01590b3cb69364b4ebcdea3f805d6bf0595e6db032442f) · [`read.context-insurance-e2067c39a564` / `pharmacy-purchase#verify`](interactions.md#cap-write-route-request-8848b62d-8f84-5843-8-4f53832853f5d606a597ff9306bf897414454813fb4d804197b8c68cbce9c0a6--interaction-7a4c96970f25497381e944689cc809cd7045ccc742b27946761d3837623d22af--1e8435d0daa6064c2e1f8223b42d0c5864c9a9c71d89e2e864e559a3720e05fe) · [`read.context-pharmacy-e2067c39a564` / `pharmacy-purchase#verify`](interactions.md#cap-write-route-request-8848b62d-8f84-5843-8-4f53832853f5d606a597ff9306bf897414454813fb4d804197b8c68cbce9c0a6--interaction-7a4c96970f25497381e944689cc809cd7045ccc742b27946761d3837623d22af--6247fbde92ad8c0c8370a0396b91129a3219aa736c244e155fd706c1075ea8ca)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-dc9d779ae7e52f44a144f1fdb2cf7251e18a64d6309adcc09daed78f79b4c63c"></a>

#### [Implement 发起到店核验申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-8848b62d-8f84-5843-8-4f53832853f5d606a597ff9306bf897414454813fb4d804197b8c68cbce9c0a6.json)

- **先完成** [Implement 签署外配购药单，双方权责自此成立](#implementation-task-ceb816188077bb5acac67f7cb8e2289aa23e22e64af4172c7c933e5137e0753d)
- **调用入口** `POST /purchases/{contractId}/verification`
- **业务场景** [发起到店核验申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-8848b62d-8f84-5843-8-4f53832853f5d606a597ff9306bf897414454813fb4d804197b8c68cbce9c0a6)
- **关联验收** [859 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-c5e63fabfeafdf46814ec43109b34633283d238c0a48e1ac984a790c2b29ab94"></a>

#### [Verify 发起到店核验申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-8848b62d-8f84-5843-8-4f53832853f5d606a597ff9306bf897414454813fb4d804197b8c68cbce9c0a6.json)

- **先完成** [Implement 发起到店核验申请，开启一个有截止时间的履约窗口](#implementation-task-dc9d779ae7e52f44a144f1fdb2cf7251e18a64d6309adcc09daed78f79b4c63c)
- **调用入口** `POST /purchases/{contractId}/verification`
- **业务场景** [发起到店核验申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-8848b62d-8f84-5843-8-4f53832853f5d606a597ff9306bf897414454813fb4d804197b8c68cbce9c0a6)
- **完成判据** [859 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 17 批

### 前端对接

<a id="implementation-task-5724143f049b85985f19863fd9b85c6013c94c054005cc4e283f781045b0f00a"></a>

#### [Implement client interactions for 登记药店复核意见](slices/cap-write-route-confirm-31889e2f-bd64-5e18-9-bc8daf6f61445ed812628d5877d0d4d5b6f44ca06af45a5adcc7721933c1d330.json)

- **先完成** [Implement client interactions for 发起到店核验申请，开启一个有截止时间的履约窗口](#implementation-task-736a49c353f89720f00c98064f33629b81233efc50a51bdb9c53f3f368892624)
- **调用入口** `POST /purchases/{contractId}/verification/confirmation`
- **业务场景** [`insured-pickup` / `pharmacy-purchase#verified`](interactions.md#cap-write-route-confirm-31889e2f-bd64-5e18-9-bc8daf6f61445ed812628d5877d0d4d5b6f44ca06af45a5adcc7721933c1d330--interaction-24a5c2c895f252d6672addc60a5c218b5933e3bf3c0a7fc06f14e68a23620b13--03d9a1b96044ea98dbbd1e5c38cd2456e9ab4847d0965a3cc93d3d6af65e6334) · [`read.context-insurance-e2067c39a564` / `pharmacy-purchase#verified`](interactions.md#cap-write-route-confirm-31889e2f-bd64-5e18-9-bc8daf6f61445ed812628d5877d0d4d5b6f44ca06af45a5adcc7721933c1d330--interaction-24a5c2c895f252d6672addc60a5c218b5933e3bf3c0a7fc06f14e68a23620b13--f97dfde8560eea5819b380f921c961ca5045095a5e866b176f6531922899e26a) · [`read.context-pharmacy-e2067c39a564` / `pharmacy-purchase#verified`](interactions.md#cap-write-route-confirm-31889e2f-bd64-5e18-9-bc8daf6f61445ed812628d5877d0d4d5b6f44ca06af45a5adcc7721933c1d330--interaction-24a5c2c895f252d6672addc60a5c218b5933e3bf3c0a7fc06f14e68a23620b13--2f0ee2f4debae1c27d20a7ef131b52c36194894e3b1397149cf6259edf991e62)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-d22e80733ffce6eb256ebd076165c81bdf8f20c33e02b9a53100fa0d5adc0e90"></a>

#### [Implement 登记药店复核意见](slices/cap-write-route-confirm-31889e2f-bd64-5e18-9-bc8daf6f61445ed812628d5877d0d4d5b6f44ca06af45a5adcc7721933c1d330.json)

- **先完成** [Implement 发起到店核验申请，开启一个有截止时间的履约窗口](#implementation-task-dc9d779ae7e52f44a144f1fdb2cf7251e18a64d6309adcc09daed78f79b4c63c)
- **调用入口** `POST /purchases/{contractId}/verification/confirmation`
- **业务场景** [登记药店复核意见](interactions.md#cap-write-route-confirm-31889e2f-bd64-5e18-9-bc8daf6f61445ed812628d5877d0d4d5b6f44ca06af45a5adcc7721933c1d330)
- **关联验收** [909 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-b87b677f16f3d4afddbcf7a4a5e53935e6770cb112c0b6208621b5009e646e05"></a>

#### [Verify 登记药店复核意见](slices/cap-write-route-confirm-31889e2f-bd64-5e18-9-bc8daf6f61445ed812628d5877d0d4d5b6f44ca06af45a5adcc7721933c1d330.json)

- **先完成** [Implement 登记药店复核意见](#implementation-task-d22e80733ffce6eb256ebd076165c81bdf8f20c33e02b9a53100fa0d5adc0e90)
- **调用入口** `POST /purchases/{contractId}/verification/confirmation`
- **业务场景** [登记药店复核意见](interactions.md#cap-write-route-confirm-31889e2f-bd64-5e18-9-bc8daf6f61445ed812628d5877d0d4d5b6f44ca06af45a5adcc7721933c1d330)
- **完成判据** [909 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 18 批

### 前端对接

<a id="implementation-task-d9ad35dcfa3b442cb3c933c15a417c9d486b19aab8bb2b1577bc178fa6fe1d72"></a>

#### [Implement client interactions for 发起费用分担申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-acded193-0b5a-55a8-9-7087434aa2c15ab4f83f4d9514b31178ef55e1f0cfcb22951c6488c9fbf5902f.json)

- **先完成** [Implement client interactions for 登记药店复核意见](#implementation-task-5724143f049b85985f19863fd9b85c6013c94c054005cc4e283f781045b0f00a) · [Implement client interactions for 签署外配购药单，双方权责自此成立](#implementation-task-333d6254df83f52e7cde71d683af7ac352d2dd369ba374b9cba6a157949af30c)
- **调用入口** `POST /purchases/{contractId}/coverage`
- **业务场景** [`insured-pickup` / `pharmacy-purchase#coverage`](interactions.md#cap-write-route-request-acded193-0b5a-55a8-9-7087434aa2c15ab4f83f4d9514b31178ef55e1f0cfcb22951c6488c9fbf5902f--interaction-5bae8e7ff8981d48a536fb6e0dace776766b0e344a634022cf19d5efe6027236--306c43086c4aeb82c9e59708fb31e7e02623d4951ede8b9840f885aa2326540e) · [`read.context-insurance-e2067c39a564` / `pharmacy-purchase#coverage`](interactions.md#cap-write-route-request-acded193-0b5a-55a8-9-7087434aa2c15ab4f83f4d9514b31178ef55e1f0cfcb22951c6488c9fbf5902f--interaction-5bae8e7ff8981d48a536fb6e0dace776766b0e344a634022cf19d5efe6027236--4a52f9e284496fc8cc06027f8b3b612e34cfa8def6a02fafcae4ac85f882a311) · [`read.context-pharmacy-e2067c39a564` / `pharmacy-purchase#coverage`](interactions.md#cap-write-route-request-acded193-0b5a-55a8-9-7087434aa2c15ab4f83f4d9514b31178ef55e1f0cfcb22951c6488c9fbf5902f--interaction-5bae8e7ff8981d48a536fb6e0dace776766b0e344a634022cf19d5efe6027236--013d7306aaecd7446bdec889d51d3cf0c6d247c93bb2d239124fe75333c91835)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-c4c23c7c22fa59d5b9cf857617038786552dcf1ece1321fdd84c19ccdd612859"></a>

#### [Implement 发起费用分担申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-acded193-0b5a-55a8-9-7087434aa2c15ab4f83f4d9514b31178ef55e1f0cfcb22951c6488c9fbf5902f.json)

- **先完成** [Implement 登记药店复核意见](#implementation-task-d22e80733ffce6eb256ebd076165c81bdf8f20c33e02b9a53100fa0d5adc0e90) · [Implement 签署外配购药单，双方权责自此成立](#implementation-task-ceb816188077bb5acac67f7cb8e2289aa23e22e64af4172c7c933e5137e0753d)
- **调用入口** `POST /purchases/{contractId}/coverage`
- **业务场景** [发起费用分担申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-acded193-0b5a-55a8-9-7087434aa2c15ab4f83f4d9514b31178ef55e1f0cfcb22951c6488c9fbf5902f)
- **关联验收** [836 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-a896395985e5835356adde792a560915c089fdd5da6ad17fd7faf6b9700840db"></a>

#### [Verify 发起费用分担申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-acded193-0b5a-55a8-9-7087434aa2c15ab4f83f4d9514b31178ef55e1f0cfcb22951c6488c9fbf5902f.json)

- **先完成** [Implement 发起费用分担申请，开启一个有截止时间的履约窗口](#implementation-task-c4c23c7c22fa59d5b9cf857617038786552dcf1ece1321fdd84c19ccdd612859)
- **调用入口** `POST /purchases/{contractId}/coverage`
- **业务场景** [发起费用分担申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-acded193-0b5a-55a8-9-7087434aa2c15ab4f83f4d9514b31178ef55e1f0cfcb22951c6488c9fbf5902f)
- **完成判据** [836 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 19 批

### 前端对接

<a id="implementation-task-0d7ec630d1e5e9661809b55d868519b42d547511df55d534b6962e7f12231a04"></a>

#### [Implement client interactions for 发起医保费用申报，开启一个有截止时间的履约窗口](slices/cap-write-route-request-b618e78a-8544-5287-9-7461fd17c858ca8ff314ac1d25100aa4fb72bbebbe22b64aa0edaac39dcef0fb.json)

- **先完成** [Implement client interactions for 签署定点药店医保服务协议，双方权责自此成立](#implementation-task-f9e61b58c88385513de31850ce157f9aad2d8caeb31676a424cc0b9ffeff96e9) · [Implement client interactions for 发起费用分担申请，开启一个有截止时间的履约窗口](#implementation-task-d9ad35dcfa3b442cb3c933c15a417c9d486b19aab8bb2b1577bc178fa6fe1d72)
- **调用入口** `POST /insurances/{contractId}/claims`
- **业务场景** [`insured-pickup` / `pharmacy-purchase/@proof/claim-processing#claim`](interactions.md#cap-write-route-request-b618e78a-8544-5287-9-7461fd17c858ca8ff314ac1d25100aa4fb72bbebbe22b64aa0edaac39dcef0fb--interaction-040a08e9488e894e8a48d32fbbf6679310ef2a4fe97f47e71831c9bba28bf64e--ea2fbcfdfa928894bb2457806a79519d399c86ee322d52adf820fe40c3fe636c) · [`read.context-insurance-e2067c39a564` / `pharmacy-purchase/@proof/claim-processing#claim`](interactions.md#cap-write-route-request-b618e78a-8544-5287-9-7461fd17c858ca8ff314ac1d25100aa4fb72bbebbe22b64aa0edaac39dcef0fb--interaction-040a08e9488e894e8a48d32fbbf6679310ef2a4fe97f47e71831c9bba28bf64e--c9f555123a6e30ed504f69da96cec1fd7000ecb08fc8a0b87924d8e80e011ad0) · [`read.context-pharmacy-e2067c39a564` / `pharmacy-purchase/@proof/claim-processing#claim`](interactions.md#cap-write-route-request-b618e78a-8544-5287-9-7461fd17c858ca8ff314ac1d25100aa4fb72bbebbe22b64aa0edaac39dcef0fb--interaction-040a08e9488e894e8a48d32fbbf6679310ef2a4fe97f47e71831c9bba28bf64e--8ac8eb9c50ecb09f8ca0cbe76be20c7a610aca6516d0a3ef8095c14fff8e634e)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-8bf9645354626f0016198ad10d99926122ce6455ee0481179affe6ae600b7ba6"></a>

#### [Implement 发起医保费用申报，开启一个有截止时间的履约窗口](slices/cap-write-route-request-b618e78a-8544-5287-9-7461fd17c858ca8ff314ac1d25100aa4fb72bbebbe22b64aa0edaac39dcef0fb.json)

- **先完成** [Implement 发起费用分担申请，开启一个有截止时间的履约窗口](#implementation-task-c4c23c7c22fa59d5b9cf857617038786552dcf1ece1321fdd84c19ccdd612859) · [Implement 签署定点药店医保服务协议，双方权责自此成立](#implementation-task-5786901ffaff596a56722ab98c1a210a749f399e67157e52f94b131617b4dd99)
- **调用入口** `POST /insurances/{contractId}/claims`
- **业务场景** [发起医保费用申报，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-b618e78a-8544-5287-9-7461fd17c858ca8ff314ac1d25100aa4fb72bbebbe22b64aa0edaac39dcef0fb)
- **关联验收** [772 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-6d1900f7a9e19723936d0ed9fda4efb8b0c5a51a5e0f15f482f796ef1e14d76a"></a>

#### [Verify 发起医保费用申报，开启一个有截止时间的履约窗口](slices/cap-write-route-request-b618e78a-8544-5287-9-7461fd17c858ca8ff314ac1d25100aa4fb72bbebbe22b64aa0edaac39dcef0fb.json)

- **先完成** [Implement 发起医保费用申报，开启一个有截止时间的履约窗口](#implementation-task-8bf9645354626f0016198ad10d99926122ce6455ee0481179affe6ae600b7ba6)
- **调用入口** `POST /insurances/{contractId}/claims`
- **业务场景** [发起医保费用申报，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-b618e78a-8544-5287-9-7461fd17c858ca8ff314ac1d25100aa4fb72bbebbe22b64aa0edaac39dcef0fb)
- **完成判据** [772 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 20 批

### 前端对接

<a id="implementation-task-10159bd7abd2dd364faeb7b0eb95242d6215e936bc0c86d93d8a6ef554d24763"></a>

#### [Implement client interactions for 登记医保结算回执](slices/cap-write-route-confirm-edaeb375-58a5-5a94-8-565b9248a30a8b734503ae3e252cc6e361d399f60ead1686243c372c48aec57b.json)

- **先完成** [Implement client interactions for 发起医保费用申报，开启一个有截止时间的履约窗口](#implementation-task-0d7ec630d1e5e9661809b55d868519b42d547511df55d534b6962e7f12231a04)
- **调用入口** `POST /claim-requests/{claimRequestId}/confirmation`
- **业务场景** [`insured-pickup` / `pharmacy-purchase/@proof/claim-processing#settled`](interactions.md#cap-write-route-confirm-edaeb375-58a5-5a94-8-565b9248a30a8b734503ae3e252cc6e361d399f60ead1686243c372c48aec57b--interaction-34e5736dafa2d95a6ba30c4c97831c5379d49e08e60f71e3775ace4bab3a7c19--4bc1e79640f317870221790df17038bdda523904e6bb0dba4fd61ead45e04a0c) · [`read.context-insurance-e2067c39a564` / `pharmacy-purchase/@proof/claim-processing#settled`](interactions.md#cap-write-route-confirm-edaeb375-58a5-5a94-8-565b9248a30a8b734503ae3e252cc6e361d399f60ead1686243c372c48aec57b--interaction-34e5736dafa2d95a6ba30c4c97831c5379d49e08e60f71e3775ace4bab3a7c19--6448e1cd4085a7227d5535e99ed5ab602194703838224051d8637cd326abc465) · [`read.context-pharmacy-e2067c39a564` / `pharmacy-purchase/@proof/claim-processing#settled`](interactions.md#cap-write-route-confirm-edaeb375-58a5-5a94-8-565b9248a30a8b734503ae3e252cc6e361d399f60ead1686243c372c48aec57b--interaction-34e5736dafa2d95a6ba30c4c97831c5379d49e08e60f71e3775ace4bab3a7c19--ba2eda9d8ae03bbcce96ba95c26c5373d20877f56a63591331ed5053534bd5af)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-af631d99319a8b4199068e74669396b582eacca4c6a1fde1daf90d3f7076943d"></a>

#### [Implement 登记医保结算回执](slices/cap-write-route-confirm-edaeb375-58a5-5a94-8-565b9248a30a8b734503ae3e252cc6e361d399f60ead1686243c372c48aec57b.json)

- **先完成** [Implement 发起医保费用申报，开启一个有截止时间的履约窗口](#implementation-task-8bf9645354626f0016198ad10d99926122ce6455ee0481179affe6ae600b7ba6)
- **调用入口** `POST /claim-requests/{claimRequestId}/confirmation`
- **业务场景** [登记医保结算回执](interactions.md#cap-write-route-confirm-edaeb375-58a5-5a94-8-565b9248a30a8b734503ae3e252cc6e361d399f60ead1686243c372c48aec57b)
- **关联验收** [680 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-7c83eac22d334b65aeeaf3e8b9e1a13fdf0e4649cae4e0911135668b0f0e1b9d"></a>

#### [Verify 登记医保结算回执](slices/cap-write-route-confirm-edaeb375-58a5-5a94-8-565b9248a30a8b734503ae3e252cc6e361d399f60ead1686243c372c48aec57b.json)

- **先完成** [Implement 登记医保结算回执](#implementation-task-af631d99319a8b4199068e74669396b582eacca4c6a1fde1daf90d3f7076943d)
- **调用入口** `POST /claim-requests/{claimRequestId}/confirmation`
- **业务场景** [登记医保结算回执](interactions.md#cap-write-route-confirm-edaeb375-58a5-5a94-8-565b9248a30a8b734503ae3e252cc6e361d399f60ead1686243c372c48aec57b)
- **完成判据** [680 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 21 批

### 前端对接

<a id="implementation-task-d21ff70c9190cf954498c76fbaddf63796ba9ff639b9792e1d77dfe475118ce5"></a>

#### [Implement client interactions for 发起个人缴费单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-efcefaf8-4957-5183-9-f3cc965b98a55e1900ce3ce48cc5257eb8458d06948a6eec83bf6972ed46adf7.json)

- **先完成** [Implement client interactions for 登记医保结算回执](#implementation-task-10159bd7abd2dd364faeb7b0eb95242d6215e936bc0c86d93d8a6ef554d24763)
- **调用入口** `POST /purchases/{contractId}/copay`
- **业务场景** [`insured-pickup` / `pharmacy-purchase#copay`](interactions.md#cap-write-route-request-efcefaf8-4957-5183-9-f3cc965b98a55e1900ce3ce48cc5257eb8458d06948a6eec83bf6972ed46adf7--interaction-2a65f256e28c47957a10bc132091987e6cebae776a68f80f45e89d28bf94e240--5a057c94c2939cd54e7e3f5a799564c3cd2a2842d6ca752801fc06cb505c8c87) · [`read.context-insurance-e2067c39a564` / `pharmacy-purchase#copay`](interactions.md#cap-write-route-request-efcefaf8-4957-5183-9-f3cc965b98a55e1900ce3ce48cc5257eb8458d06948a6eec83bf6972ed46adf7--interaction-2a65f256e28c47957a10bc132091987e6cebae776a68f80f45e89d28bf94e240--3dc220b886dd78026c5344e427e35d707710dcb71820c1c225cd008642cb845b) · [`read.context-pharmacy-e2067c39a564` / `pharmacy-purchase#copay`](interactions.md#cap-write-route-request-efcefaf8-4957-5183-9-f3cc965b98a55e1900ce3ce48cc5257eb8458d06948a6eec83bf6972ed46adf7--interaction-2a65f256e28c47957a10bc132091987e6cebae776a68f80f45e89d28bf94e240--7deba7c1c0cf0cb770ac133e4bea3772afdc8921802dcd99e86d60c760b2e6ce)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-f8494569f4dc685c90aa2127de1324b1bacc9dc625c49f66c46910cf4462c6a8"></a>

#### [Implement 发起个人缴费单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-efcefaf8-4957-5183-9-f3cc965b98a55e1900ce3ce48cc5257eb8458d06948a6eec83bf6972ed46adf7.json)

- **先完成** [Implement 登记医保结算回执](#implementation-task-af631d99319a8b4199068e74669396b582eacca4c6a1fde1daf90d3f7076943d) · [Implement 发起费用分担申请，开启一个有截止时间的履约窗口](#implementation-task-c4c23c7c22fa59d5b9cf857617038786552dcf1ece1321fdd84c19ccdd612859)
- **调用入口** `POST /purchases/{contractId}/copay`
- **业务场景** [发起个人缴费单，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-efcefaf8-4957-5183-9-f3cc965b98a55e1900ce3ce48cc5257eb8458d06948a6eec83bf6972ed46adf7)
- **关联验收** [508 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-db4275fd700e7f86f872901cadbe130cd1ecbaf1d93e01737e48ae3f2e31e4f8"></a>

#### [Verify 发起个人缴费单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-efcefaf8-4957-5183-9-f3cc965b98a55e1900ce3ce48cc5257eb8458d06948a6eec83bf6972ed46adf7.json)

- **先完成** [Implement 发起个人缴费单，开启一个有截止时间的履约窗口](#implementation-task-f8494569f4dc685c90aa2127de1324b1bacc9dc625c49f66c46910cf4462c6a8)
- **调用入口** `POST /purchases/{contractId}/copay`
- **业务场景** [发起个人缴费单，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-efcefaf8-4957-5183-9-f3cc965b98a55e1900ce3ce48cc5257eb8458d06948a6eec83bf6972ed46adf7)
- **完成判据** [508 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 22 批

### 前端对接

<a id="implementation-task-8fbfc7f3515e3fd86a9d3d34e3b92aff2e7d4f31cb31af1531e6cb0d1310d3a4"></a>

#### [Implement client interactions for 登记个人支付回执](slices/cap-write-route-confirm-02b38a66-9fd3-55da-8-fbfa8a1f77eb0867581aebea56e3091396eddfe25e49ce1d98db29b1a0e545d7.json)

- **先完成** [Implement client interactions for 发起个人缴费单，开启一个有截止时间的履约窗口](#implementation-task-d21ff70c9190cf954498c76fbaddf63796ba9ff639b9792e1d77dfe475118ce5)
- **调用入口** `POST /purchases/{contractId}/copay/confirmation`
- **业务场景** [`insured-pickup` / `pharmacy-purchase#paid`](interactions.md#cap-write-route-confirm-02b38a66-9fd3-55da-8-fbfa8a1f77eb0867581aebea56e3091396eddfe25e49ce1d98db29b1a0e545d7--interaction-3e5084a17b1fb1368b87562d7336af37e6c10be069d7be0c0a9e70024c116eea--c1950fc026f3eed83d017e9321deb5a159b45199939c7f83f82fa3b232379f91) · [`read.context-insurance-e2067c39a564` / `pharmacy-purchase#paid`](interactions.md#cap-write-route-confirm-02b38a66-9fd3-55da-8-fbfa8a1f77eb0867581aebea56e3091396eddfe25e49ce1d98db29b1a0e545d7--interaction-3e5084a17b1fb1368b87562d7336af37e6c10be069d7be0c0a9e70024c116eea--b0cb4b881ebe6f0e5e65faaf130556b4db81d8b78b0cec3bc449c97a5087eceb) · [`read.context-pharmacy-e2067c39a564` / `pharmacy-purchase#paid`](interactions.md#cap-write-route-confirm-02b38a66-9fd3-55da-8-fbfa8a1f77eb0867581aebea56e3091396eddfe25e49ce1d98db29b1a0e545d7--interaction-3e5084a17b1fb1368b87562d7336af37e6c10be069d7be0c0a9e70024c116eea--d916b2c6b89ae7b98bb5e15e37d506daf8d0f5e84fc900cc9189658826597e4e)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-bf136ab676a7cdd0ad965a99906dbd678dd0d0946e1fd582c6026f32bf8ff2af"></a>

#### [Implement 登记个人支付回执](slices/cap-write-route-confirm-02b38a66-9fd3-55da-8-fbfa8a1f77eb0867581aebea56e3091396eddfe25e49ce1d98db29b1a0e545d7.json)

- **先完成** [Implement 发起个人缴费单，开启一个有截止时间的履约窗口](#implementation-task-f8494569f4dc685c90aa2127de1324b1bacc9dc625c49f66c46910cf4462c6a8)
- **调用入口** `POST /purchases/{contractId}/copay/confirmation`
- **业务场景** [登记个人支付回执](interactions.md#cap-write-route-confirm-02b38a66-9fd3-55da-8-fbfa8a1f77eb0867581aebea56e3091396eddfe25e49ce1d98db29b1a0e545d7)
- **关联验收** [429 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-102f4c970639e5f69675475167626ff8ecc77eb72b5f2d89e68fbd931291bfc2"></a>

#### [Verify 登记个人支付回执](slices/cap-write-route-confirm-02b38a66-9fd3-55da-8-fbfa8a1f77eb0867581aebea56e3091396eddfe25e49ce1d98db29b1a0e545d7.json)

- **先完成** [Implement 登记个人支付回执](#implementation-task-bf136ab676a7cdd0ad965a99906dbd678dd0d0946e1fd582c6026f32bf8ff2af)
- **调用入口** `POST /purchases/{contractId}/copay/confirmation`
- **业务场景** [登记个人支付回执](interactions.md#cap-write-route-confirm-02b38a66-9fd3-55da-8-fbfa8a1f77eb0867581aebea56e3091396eddfe25e49ce1d98db29b1a0e545d7)
- **完成判据** [429 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 23 批

### 前端对接

<a id="implementation-task-e5444cae02bca8ee66dac3358717ce2ee43c77c62305eeb3a7737d7ea53e1025"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-02b38a66-9fd3-55da-8cbb--04d897831b396b250c2cde06c92266fd3c4ccb3ca32cd1acd1055afe2a0878c3.json)

- **先完成** [Implement client interactions for 登记个人支付回执](#implementation-task-8fbfc7f3515e3fd86a9d3d34e3b92aff2e7d4f31cb31af1531e6cb0d1310d3a4)
- **调用入口** `GET /copay-confirmations/{copayConfirmationId}`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-17`](interactions.md#cap-read-route-read-02b38a66-9fd3-55da-8cbb--04d897831b396b250c2cde06c92266fd3c4ccb3ca32cd1acd1055afe2a0878c3--interaction-1d24be7142be3afae7cca791701715214ea2936489a1f2adce7106a2d1c71b8a--b3eeea1afd57363807778fb2f371cfea5a99aa0df1f353a810c047020a714842) · [`read.context-pharmacy-e2067c39a564#get-18`](interactions.md#cap-read-route-read-02b38a66-9fd3-55da-8cbb--04d897831b396b250c2cde06c92266fd3c4ccb3ca32cd1acd1055afe2a0878c3--interaction-9e5a52af55011d0de911d40141a751e3124d5b896496f5e5e1f324cab4c35575--27b65d572d4e2b2c79eb9665d5d1c5643b5f196d3c4400935dc915655bcac600)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-6e73619e82db7675d7ffa21a9383707ad906e1fdb90c402c21fcf0e222bb64a4"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-02b38a66-9fd3-55da-8cbb--04d897831b396b250c2cde06c92266fd3c4ccb3ca32cd1acd1055afe2a0878c3.json)

- **先完成** [Implement 登记个人支付回执](#implementation-task-bf136ab676a7cdd0ad965a99906dbd678dd0d0946e1fd582c6026f32bf8ff2af)
- **调用入口** `GET /copay-confirmations/{copayConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-02b38a66-9fd3-55da-8cbb--04d897831b396b250c2cde06c92266fd3c4ccb3ca32cd1acd1055afe2a0878c3)
- **关联验收** [32 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-a880239ba0ab621c02b823d3a10c77a4024c4c5fbf1dbd3da1ae92e49bacae24"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-02b38a66-9fd3-55da-8cbb--04d897831b396b250c2cde06c92266fd3c4ccb3ca32cd1acd1055afe2a0878c3.json)

- **先完成** [Implement 读取资源详情](#implementation-task-6e73619e82db7675d7ffa21a9383707ad906e1fdb90c402c21fcf0e222bb64a4)
- **调用入口** `GET /copay-confirmations/{copayConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-02b38a66-9fd3-55da-8cbb--04d897831b396b250c2cde06c92266fd3c4ccb3ca32cd1acd1055afe2a0878c3)
- **完成判据** [32 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 24 批

### 前端对接

<a id="implementation-task-7936ec71b51888ba874b4d8f9badedec82c90e7347633f144d147a3756035e0e"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-11ad046d-af35-58f7-b96d--72add00f840b7fd327ea13913a132deec3f89d45d52ac5bc9f0a715d7e62ea2b.json)

- **先完成** [Implement client interactions for 发起检查缴费单，开启一个有截止时间的履约窗口](#implementation-task-6312b14d52592124d5025d75f5a230e433ea4dc697c4c9bdcbbe57d3215f8aa8)
- **调用入口** `GET /exam-fee-requests/{examFeeRequestId}`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-25`](interactions.md#cap-read-route-read-11ad046d-af35-58f7-b96d--72add00f840b7fd327ea13913a132deec3f89d45d52ac5bc9f0a715d7e62ea2b--interaction-179cfeca09ee2583ce15c9517bbaf564588bce7167befe68841acd5f45b37eb2--870468caf13eb8d36ac931e53471342e2f2e3948ffb3cfb90d17259acae1f937) · [`read.context-outpatient-c2ac70644773#get-26`](interactions.md#cap-read-route-read-11ad046d-af35-58f7-b96d--72add00f840b7fd327ea13913a132deec3f89d45d52ac5bc9f0a715d7e62ea2b--interaction-df0b066f4f80ac0b6f5dc6e486775a696009750676724bc9b7b459d26b05593d--f91d4ca0f2bc394eb9dbe8ccc4d68258e3e84379b8f0c62e54d73372ccde6338)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-ccfd611b977f8228ce872c59f54a200ecc1e2e4ae53acbb76e3376a80048bf51"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-11ad046d-af35-58f7-b96d--72add00f840b7fd327ea13913a132deec3f89d45d52ac5bc9f0a715d7e62ea2b.json)

- **先完成** [Implement 登记检查费回执](#implementation-task-ce229c9171dfd243d1763b6feb42b84a4d0b11fd7348e9eadb3564613869a46b) · [Implement 发起检查缴费单，开启一个有截止时间的履约窗口](#implementation-task-9978158123caf309dc5e7fd260433356e55a094707b24a694f8a6f51ba7accd6)
- **调用入口** `GET /exam-fee-requests/{examFeeRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-11ad046d-af35-58f7-b96d--72add00f840b7fd327ea13913a132deec3f89d45d52ac5bc9f0a715d7e62ea2b)
- **关联验收** [2658 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-f32d9548ecf22a7c1c1e3765a20026c99d2f333e402646f23210dd692fdb4080"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-11ad046d-af35-58f7-b96d--72add00f840b7fd327ea13913a132deec3f89d45d52ac5bc9f0a715d7e62ea2b.json)

- **先完成** [Implement 读取资源详情](#implementation-task-ccfd611b977f8228ce872c59f54a200ecc1e2e4ae53acbb76e3376a80048bf51)
- **调用入口** `GET /exam-fee-requests/{examFeeRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-11ad046d-af35-58f7-b96d--72add00f840b7fd327ea13913a132deec3f89d45d52ac5bc9f0a715d7e62ea2b)
- **完成判据** [2658 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 25 批

### 前端对接

<a id="implementation-task-2010220a46e83abb4808e7feca0b11c3f417c7fde892fade41e98c4e46478066"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-31889e2f-bd64-5e18-9fbd--968c8c6504f1a6582f1f802db31b5ced3dddfc2a527692decfb19cbefe093029.json)

- **先完成** [Implement client interactions for 登记药店复核意见](#implementation-task-5724143f049b85985f19863fd9b85c6013c94c054005cc4e283f781045b0f00a)
- **调用入口** `GET /verification-confirmations/{verificationConfirmationId}`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-22`](interactions.md#cap-read-route-read-31889e2f-bd64-5e18-9fbd--968c8c6504f1a6582f1f802db31b5ced3dddfc2a527692decfb19cbefe093029--interaction-ebb5a66e45efa3f27ee5a5ae25b73b58c29b4e13eca8979f66a19eab31d76b07--89fe5a037ce098e94c60a22a4d36d07230c197151a2a46b22afe3eaa82c19032) · [`read.context-pharmacy-e2067c39a564#get-21`](interactions.md#cap-read-route-read-31889e2f-bd64-5e18-9fbd--968c8c6504f1a6582f1f802db31b5ced3dddfc2a527692decfb19cbefe093029--interaction-ffd8b3f7ea3ad2cd241cb26d12910a61f3b3000a866299b004646fb3f518e634--cbd2131d2aabfe90425b42b9b3e4b8cf2acb7be6efb50a1c2e08c342b8d9b0a1)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-eb8fba7e34d8f460f6c5299a51a2704c684835ad9152a67c52133ee8a2887d36"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-31889e2f-bd64-5e18-9fbd--968c8c6504f1a6582f1f802db31b5ced3dddfc2a527692decfb19cbefe093029.json)

- **先完成** [Implement 登记药店复核意见](#implementation-task-d22e80733ffce6eb256ebd076165c81bdf8f20c33e02b9a53100fa0d5adc0e90)
- **调用入口** `GET /verification-confirmations/{verificationConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-31889e2f-bd64-5e18-9fbd--968c8c6504f1a6582f1f802db31b5ced3dddfc2a527692decfb19cbefe093029)
- **关联验收** [21 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-4734702f60eca68535158bc29a66d3ad43baa0a804d03c968c56eec72588a183"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-31889e2f-bd64-5e18-9fbd--968c8c6504f1a6582f1f802db31b5ced3dddfc2a527692decfb19cbefe093029.json)

- **先完成** [Implement 读取资源详情](#implementation-task-eb8fba7e34d8f460f6c5299a51a2704c684835ad9152a67c52133ee8a2887d36)
- **调用入口** `GET /verification-confirmations/{verificationConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-31889e2f-bd64-5e18-9fbd--968c8c6504f1a6582f1f802db31b5ced3dddfc2a527692decfb19cbefe093029)
- **完成判据** [21 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 26 批

### 前端对接

<a id="implementation-task-93404d0e5030b365637c913c9727048e54a4ecfdc8b195e6bc71c2a9fc754533"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-34cb3dec-63e3-5634-9526--e4441e94a8e79e7f778f88aa5e90002e1f6d9af315c764318dd410f223501ba4.json)

- **先完成** [Implement client interactions for 签署定点药店医保服务协议，双方权责自此成立](#implementation-task-f9e61b58c88385513de31850ce157f9aad2d8caeb31676a424cc0b9ffeff96e9)
- **调用入口** `GET /insurances/{contractId}`
- **业务场景** [`read.context-insurance-a25d0ad3a670#get-4`](interactions.md#cap-read-route-read-34cb3dec-63e3-5634-9526--e4441e94a8e79e7f778f88aa5e90002e1f6d9af315c764318dd410f223501ba4--interaction-1abd34d34e78e02cdb4ea0f62e3a6241006097ac04e217b999e45abe018a1a04--8f7b7e2077021e7f185bc921cf840d380908c403782bc9d0bf0323d682b42a1f) · [`read.context-insurance-a25d0ad3a670#get-3`](interactions.md#cap-read-route-read-34cb3dec-63e3-5634-9526--e4441e94a8e79e7f778f88aa5e90002e1f6d9af315c764318dd410f223501ba4--interaction-adbcdd6cba5c445871e146c107e67745ce4bab940e081dc309eb7643f24dfcbc--8192bbc69c84f70188e94fddeb46acee008e1ff7654f3ac218bdbd2a6def0f30)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-a73dfc104aacbddefae6821f2bf4ead440a6a59cb2dffd00f2b7224e2a84bb4f"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-34cb3dec-63e3-5634-9526--e4441e94a8e79e7f778f88aa5e90002e1f6d9af315c764318dd410f223501ba4.json)

- **先完成** [Implement 签署定点药店医保服务协议，双方权责自此成立](#implementation-task-5786901ffaff596a56722ab98c1a210a749f399e67157e52f94b131617b4dd99)
- **调用入口** `GET /insurances/{contractId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-34cb3dec-63e3-5634-9526--e4441e94a8e79e7f778f88aa5e90002e1f6d9af315c764318dd410f223501ba4)
- **关联验收** [16 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-3e3a95688b4bd835698d9101f0b0ae8b5b4073cbce456e62557d055e0cfa21aa"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-34cb3dec-63e3-5634-9526--e4441e94a8e79e7f778f88aa5e90002e1f6d9af315c764318dd410f223501ba4.json)

- **先完成** [Implement 读取资源详情](#implementation-task-a73dfc104aacbddefae6821f2bf4ead440a6a59cb2dffd00f2b7224e2a84bb4f)
- **调用入口** `GET /insurances/{contractId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-34cb3dec-63e3-5634-9526--e4441e94a8e79e7f778f88aa5e90002e1f6d9af315c764318dd410f223501ba4)
- **完成判据** [16 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 27 批

### 前端对接

<a id="implementation-task-473ebaff03604b1a97f5112d4890ab61e656532750b485970aab88e777aa7351"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-4d53db4c-842c-5beb-a385--3997538f696ac9b3dbc637416ab96d980693f8839a463ee9ccd049a7ff0a6bd6.json)

- **先完成** [Implement client interactions for 发起处方外配申请，开启一个有截止时间的履约窗口](#implementation-task-f2731f02c7da739fd83ff01c8b672ac720f9fe5d326e890a9a1023b109dd6f0b)
- **调用入口** `GET /transfer-requests/{transferRequestId}`
- **业务场景** [`read.context-outpatient-91c162fa6a8b#get-7`](interactions.md#cap-read-route-read-4d53db4c-842c-5beb-a385--3997538f696ac9b3dbc637416ab96d980693f8839a463ee9ccd049a7ff0a6bd6--interaction-3b518c847a8a07bf625e19c6dc10b393e1e8d120f15deb0ff8bf7d4b6709ca4b--4d9deac20355f8e21ae90a2dfd80c5c88132150174b92da3c355baded586d4f2) · [`read.context-outpatient-91c162fa6a8b#get-8`](interactions.md#cap-read-route-read-4d53db4c-842c-5beb-a385--3997538f696ac9b3dbc637416ab96d980693f8839a463ee9ccd049a7ff0a6bd6--interaction-9becc2a809b7bb46d256e5f6c7cb4921097eb06e406d1cc817a8e8b5646cbef2--aed23e2339016e7f99c2182d2a4c19cb4345e8f01f128ff20c7c8adb37c640b6)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-1f902c1fa44844c3f5a2af405ea175a2a6d47187b107bcedc7388576797344d0"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-4d53db4c-842c-5beb-a385--3997538f696ac9b3dbc637416ab96d980693f8839a463ee9ccd049a7ff0a6bd6.json)

- **先完成** [Implement 登记外配流转回执](#implementation-task-1cecd066efda3c559dfdd3e23deae3d372a445fbc30f87f40652380503d77b35) · [Implement 发起处方外配申请，开启一个有截止时间的履约窗口](#implementation-task-ef9f0755e1863bf36f6c65e994c2377213e896199b8c3de7b71b10b3fb854032)
- **调用入口** `GET /transfer-requests/{transferRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-4d53db4c-842c-5beb-a385--3997538f696ac9b3dbc637416ab96d980693f8839a463ee9ccd049a7ff0a6bd6)
- **关联验收** [1371 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-ed62afb986994692d30bfd05a4d2e041838277e54c7b38deefd8b1dbfc3bdd9f"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-4d53db4c-842c-5beb-a385--3997538f696ac9b3dbc637416ab96d980693f8839a463ee9ccd049a7ff0a6bd6.json)

- **先完成** [Implement 读取资源详情](#implementation-task-1f902c1fa44844c3f5a2af405ea175a2a6d47187b107bcedc7388576797344d0)
- **调用入口** `GET /transfer-requests/{transferRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-4d53db4c-842c-5beb-a385--3997538f696ac9b3dbc637416ab96d980693f8839a463ee9ccd049a7ff0a6bd6)
- **完成判据** [1371 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 28 批

### 前端对接

<a id="implementation-task-e33fce6396d9c1551eab402d8e4e0d6663221c47a40864194ec65de79b871191"></a>

#### [Implement client interactions for 发起到店取药申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-fa530356-54a2-54c3-9-d68ae1bab73b8309f2a2f0fb2e5cc4a70927efef493e87d546e5b025603635dc.json)

- **先完成** [Implement client interactions for 登记个人支付回执](#implementation-task-8fbfc7f3515e3fd86a9d3d34e3b92aff2e7d4f31cb31af1531e6cb0d1310d3a4)
- **调用入口** `POST /purchases/{contractId}/dispense`
- **业务场景** [`insured-pickup` / `pharmacy-purchase#collect`](interactions.md#cap-write-route-request-fa530356-54a2-54c3-9-d68ae1bab73b8309f2a2f0fb2e5cc4a70927efef493e87d546e5b025603635dc--interaction-f58428aecf32937ced58cffb061fd83da474e19d146831ac34f3114fc22420d3--e7634d9e95b7bb0aa1d55b8f307f71edd69178c0ff4ea8087cf7f5eefbe686ce) · [`read.context-insurance-e2067c39a564` / `pharmacy-purchase#collect`](interactions.md#cap-write-route-request-fa530356-54a2-54c3-9-d68ae1bab73b8309f2a2f0fb2e5cc4a70927efef493e87d546e5b025603635dc--interaction-f58428aecf32937ced58cffb061fd83da474e19d146831ac34f3114fc22420d3--b17bda978af08cac180fe1656ab84caddd4b0901603875b6af52f499c06270e8) · [`read.context-pharmacy-e2067c39a564` / `pharmacy-purchase#collect`](interactions.md#cap-write-route-request-fa530356-54a2-54c3-9-d68ae1bab73b8309f2a2f0fb2e5cc4a70927efef493e87d546e5b025603635dc--interaction-f58428aecf32937ced58cffb061fd83da474e19d146831ac34f3114fc22420d3--bb49c8b21cc530fbaf00f2944ccb040838ac8254b68edae6c35f08d70d472625)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-7cc28654c8698f8fd3cfe724b5473a218d164a8de33b06e3b4ae1140dbe7d35f"></a>

#### [Implement 发起到店取药申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-fa530356-54a2-54c3-9-d68ae1bab73b8309f2a2f0fb2e5cc4a70927efef493e87d546e5b025603635dc.json)

- **先完成** [Implement 登记个人支付回执](#implementation-task-bf136ab676a7cdd0ad965a99906dbd678dd0d0946e1fd582c6026f32bf8ff2af)
- **调用入口** `POST /purchases/{contractId}/dispense`
- **业务场景** [发起到店取药申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-fa530356-54a2-54c3-9-d68ae1bab73b8309f2a2f0fb2e5cc4a70927efef493e87d546e5b025603635dc)
- **关联验收** [305 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-11c7cdfef641314747ff1ec24b289aa5f2136b2afad672011c559175c231ea98"></a>

#### [Verify 发起到店取药申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-fa530356-54a2-54c3-9-d68ae1bab73b8309f2a2f0fb2e5cc4a70927efef493e87d546e5b025603635dc.json)

- **先完成** [Implement 发起到店取药申请，开启一个有截止时间的履约窗口](#implementation-task-7cc28654c8698f8fd3cfe724b5473a218d164a8de33b06e3b4ae1140dbe7d35f)
- **调用入口** `POST /purchases/{contractId}/dispense`
- **业务场景** [发起到店取药申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-fa530356-54a2-54c3-9-d68ae1bab73b8309f2a2f0fb2e5cc4a70927efef493e87d546e5b025603635dc)
- **完成判据** [305 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 29 批

### 前端对接

<a id="implementation-task-875b6f15c6f0c8b4550ef07a94f0f98631d9eb1bd71775b021144d08bd33426c"></a>

#### [Implement client interactions for 登记药店发药回执](slices/cap-write-route-confirm-751fde5e-2835-5563-a-87ffc3a655b1ffa078db78844a69a8140ddb0e48579596ba7ab222d6655e633d.json)

- **先完成** [Implement client interactions for 发起到店取药申请，开启一个有截止时间的履约窗口](#implementation-task-e33fce6396d9c1551eab402d8e4e0d6663221c47a40864194ec65de79b871191)
- **调用入口** `POST /purchases/{contractId}/dispense/confirmation`
- **业务场景** [`insured-pickup` / `pharmacy-purchase#issued`](interactions.md#cap-write-route-confirm-751fde5e-2835-5563-a-87ffc3a655b1ffa078db78844a69a8140ddb0e48579596ba7ab222d6655e633d--interaction-4ffad7533c90d3412ae12ef26447b56afd1c0f370e642c4b1bb21da860e47563--48b3d4bd6e71d10d155c5555cf04768e5dbe405cde97f9984dd958d5788e22fe) · [`read.context-insurance-e2067c39a564` / `pharmacy-purchase#issued`](interactions.md#cap-write-route-confirm-751fde5e-2835-5563-a-87ffc3a655b1ffa078db78844a69a8140ddb0e48579596ba7ab222d6655e633d--interaction-4ffad7533c90d3412ae12ef26447b56afd1c0f370e642c4b1bb21da860e47563--0c8a2cd867b7eb8ee443852d642c81914c94585873980feead4c4b847a0d8e63) · [`read.context-pharmacy-e2067c39a564` / `pharmacy-purchase#issued`](interactions.md#cap-write-route-confirm-751fde5e-2835-5563-a-87ffc3a655b1ffa078db78844a69a8140ddb0e48579596ba7ab222d6655e633d--interaction-4ffad7533c90d3412ae12ef26447b56afd1c0f370e642c4b1bb21da860e47563--e05d36f74cbb297bdc5de4b71beafc62ee33787cc7a5dcbc36d048a408e5295f)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-18250b28e56237bcc10198d944dbccfbf7704f82552221d27083f70e2a1e0f05"></a>

#### [Implement 登记药店发药回执](slices/cap-write-route-confirm-751fde5e-2835-5563-a-87ffc3a655b1ffa078db78844a69a8140ddb0e48579596ba7ab222d6655e633d.json)

- **先完成** [Implement 发起到店取药申请，开启一个有截止时间的履约窗口](#implementation-task-7cc28654c8698f8fd3cfe724b5473a218d164a8de33b06e3b4ae1140dbe7d35f)
- **调用入口** `POST /purchases/{contractId}/dispense/confirmation`
- **业务场景** [登记药店发药回执](interactions.md#cap-write-route-confirm-751fde5e-2835-5563-a-87ffc3a655b1ffa078db78844a69a8140ddb0e48579596ba7ab222d6655e633d)
- **关联验收** [223 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-0dd53c0bf8c9a811f01fe9f72e9c3c7f20731110956edc867a063eb422057285"></a>

#### [Verify 登记药店发药回执](slices/cap-write-route-confirm-751fde5e-2835-5563-a-87ffc3a655b1ffa078db78844a69a8140ddb0e48579596ba7ab222d6655e633d.json)

- **先完成** [Implement 登记药店发药回执](#implementation-task-18250b28e56237bcc10198d944dbccfbf7704f82552221d27083f70e2a1e0f05)
- **调用入口** `POST /purchases/{contractId}/dispense/confirmation`
- **业务场景** [登记药店发药回执](interactions.md#cap-write-route-confirm-751fde5e-2835-5563-a-87ffc3a655b1ffa078db78844a69a8140ddb0e48579596ba7ab222d6655e633d)
- **完成判据** [223 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 30 批

### 前端对接

<a id="implementation-task-5cd00bac59e69e0d50d921e00acd916ec7b94a6e72267a818203799002233720"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-751fde5e-2835-5563-a289--ce446348c1f83ebd5582be3407549d231572f063b5e267ff5e22385bab5e2ef5.json)

- **先完成** [Implement client interactions for 登记药店发药回执](#implementation-task-875b6f15c6f0c8b4550ef07a94f0f98631d9eb1bd71775b021144d08bd33426c)
- **调用入口** `GET /dispense-confirmations/{dispenseConfirmationId}`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-19`](interactions.md#cap-read-route-read-751fde5e-2835-5563-a289--ce446348c1f83ebd5582be3407549d231572f063b5e267ff5e22385bab5e2ef5--interaction-7dd16e2f504b5022a20e7957c8604db782b6873206643a6c259c4b55a8678522--2ac447b3f032b72175b9357533c647665bd3973433a6ea8e57aa60a3d834d989) · [`read.context-pharmacy-e2067c39a564#get-20`](interactions.md#cap-read-route-read-751fde5e-2835-5563-a289--ce446348c1f83ebd5582be3407549d231572f063b5e267ff5e22385bab5e2ef5--interaction-b533fd2d0bff2d6bd9530b6486bd8908cae318ad72f1c6d2176a81bf43bab54b--9cb7a85d8988cb59b9d19d85bcba26a98b81ef7f7b65ee224a75e55743df9a72)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-ae924961b11055e69a5627c7922078274e5863c64c002a1885c0d9aad77bd6aa"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-751fde5e-2835-5563-a289--ce446348c1f83ebd5582be3407549d231572f063b5e267ff5e22385bab5e2ef5.json)

- **先完成** [Implement 登记药店发药回执](#implementation-task-18250b28e56237bcc10198d944dbccfbf7704f82552221d27083f70e2a1e0f05)
- **调用入口** `GET /dispense-confirmations/{dispenseConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-751fde5e-2835-5563-a289--ce446348c1f83ebd5582be3407549d231572f063b5e267ff5e22385bab5e2ef5)
- **关联验收** [26 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-4b9f642e47bde56fc0d9fa732493a33cd1058ee39dc71f7b1176d797a23fd163"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-751fde5e-2835-5563-a289--ce446348c1f83ebd5582be3407549d231572f063b5e267ff5e22385bab5e2ef5.json)

- **先完成** [Implement 读取资源详情](#implementation-task-ae924961b11055e69a5627c7922078274e5863c64c002a1885c0d9aad77bd6aa)
- **调用入口** `GET /dispense-confirmations/{dispenseConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-751fde5e-2835-5563-a289--ce446348c1f83ebd5582be3407549d231572f063b5e267ff5e22385bab5e2ef5)
- **完成判据** [26 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 31 批

### 前端对接

<a id="implementation-task-5999ea9f95d7ea7ac6ace6b93415a1551aeaa0763b5c898f9de9e1cbaeee05e2"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-83983f5e-9983-5f49-96e7--8c51d212d2b6795268bb501adb14e0fac6a3e81f1cacdafa5a3dbd56b7a8981a.json)

- **先完成** [Implement client interactions for 发起处方送审单，开启一个有截止时间的履约窗口](#implementation-task-1baf2506b4eb87c15e82b2ca3f1f1688252d247f6ca8f4b097bedcf08d90b32e)
- **调用入口** `GET /review-requests/{reviewRequestId}`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-28`](interactions.md#cap-read-route-read-83983f5e-9983-5f49-96e7--8c51d212d2b6795268bb501adb14e0fac6a3e81f1cacdafa5a3dbd56b7a8981a--interaction-47602282696addb0c95572d126b526db8ea3191283869ccfc9064e8f644491fd--9aad9457312dd007258d66ef8f9d0f972fb0e5f7a71f02a17dd9a856ad34f0d1) · [`read.context-outpatient-c2ac70644773#get-27`](interactions.md#cap-read-route-read-83983f5e-9983-5f49-96e7--8c51d212d2b6795268bb501adb14e0fac6a3e81f1cacdafa5a3dbd56b7a8981a--interaction-a0800e33e0d1dde571ea5b982bc43d2f0eb41c387a0496233532dcfebecb573d--2de6259c6f5a7cb1c6e3e6fe49c6ed672624c7bf5c6bee66b02441d150f7e575)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-8f7ced08b037506b1bbcd51195b359e53b14a608b711e75a3979da4338892920"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-83983f5e-9983-5f49-96e7--8c51d212d2b6795268bb501adb14e0fac6a3e81f1cacdafa5a3dbd56b7a8981a.json)

- **先完成** [Implement 登记药师审方意见](#implementation-task-34c694766cf35513d28a22a6e2bdd7b3b7074db53b282fc1940f736860baabe8) · [Implement 发起处方送审单，开启一个有截止时间的履约窗口](#implementation-task-7a122a07e08630d180c904bc56ded52431df97bf4aca4431e349cfaa5ff67d6a)
- **调用入口** `GET /review-requests/{reviewRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-83983f5e-9983-5f49-96e7--8c51d212d2b6795268bb501adb14e0fac6a3e81f1cacdafa5a3dbd56b7a8981a)
- **关联验收** [2235 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-e93d47db51db74b562f2809831ccd6a88c4b7604017951be5fc93a7e857cf1ad"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-83983f5e-9983-5f49-96e7--8c51d212d2b6795268bb501adb14e0fac6a3e81f1cacdafa5a3dbd56b7a8981a.json)

- **先完成** [Implement 读取资源详情](#implementation-task-8f7ced08b037506b1bbcd51195b359e53b14a608b711e75a3979da4338892920)
- **调用入口** `GET /review-requests/{reviewRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-83983f5e-9983-5f49-96e7--8c51d212d2b6795268bb501adb14e0fac6a3e81f1cacdafa5a3dbd56b7a8981a)
- **完成判据** [2235 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 32 批

### 前端对接

<a id="implementation-task-4367c5430e0dfc889bec463177a9f2c64ad2739402555cfca847ce369eae0b54"></a>

#### [Implement client interactions for 发起药费缴费单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-d44bf37a-5f65-5196-8-7de44268ae2209aa9fdfa5d67d0bd10080ed19d259d6107becbdbb06710dc137.json)

- **先完成** [Implement client interactions for 登记药师审方意见](#implementation-task-bb59c519efdac2e2804ca79e33f1dd49f9adf7591250221337e34e318779ef31)
- **调用入口** `POST /visits/{contractId}/drug-fee`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1` / `visit-to-pickup#drug-fee`](interactions.md#cap-write-route-request-d44bf37a-5f65-5196-8-7de44268ae2209aa9fdfa5d67d0bd10080ed19d259d6107becbdbb06710dc137--interaction-5405928c794dfcc7730d9d186ee75df2c9e70c718116a4f7d02c589443be3307--9e51b8be9f66635f94c49403aa0cd2d9bdb1c28c541042693bbf175c9e95d7aa) · [`visit-to-pickup#drug-fee`](interactions.md#cap-write-route-request-d44bf37a-5f65-5196-8-7de44268ae2209aa9fdfa5d67d0bd10080ed19d259d6107becbdbb06710dc137--interaction-5405928c794dfcc7730d9d186ee75df2c9e70c718116a4f7d02c589443be3307--966e7ed62feed8f315797bcfa677396f893add0d4fe107b7b4a32122e4d2fcaa)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-6d643bcfc523543d08870a5e442cf211f3876cc38cb415e21e310a158ebad7ff"></a>

#### [Implement 发起药费缴费单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-d44bf37a-5f65-5196-8-7de44268ae2209aa9fdfa5d67d0bd10080ed19d259d6107becbdbb06710dc137.json)

- **先完成** [Implement 登记药师审方意见](#implementation-task-34c694766cf35513d28a22a6e2bdd7b3b7074db53b282fc1940f736860baabe8)
- **调用入口** `POST /visits/{contractId}/drug-fee`
- **业务场景** [发起药费缴费单，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-d44bf37a-5f65-5196-8-7de44268ae2209aa9fdfa5d67d0bd10080ed19d259d6107becbdbb06710dc137)
- **关联验收** [413 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-124981b7cde2a2f2bdd94b39eb21619db3d5fd6d3d8277caa1c912bc161e4ea7"></a>

#### [Verify 发起药费缴费单，开启一个有截止时间的履约窗口](slices/cap-write-route-request-d44bf37a-5f65-5196-8-7de44268ae2209aa9fdfa5d67d0bd10080ed19d259d6107becbdbb06710dc137.json)

- **先完成** [Implement 发起药费缴费单，开启一个有截止时间的履约窗口](#implementation-task-6d643bcfc523543d08870a5e442cf211f3876cc38cb415e21e310a158ebad7ff)
- **调用入口** `POST /visits/{contractId}/drug-fee`
- **业务场景** [发起药费缴费单，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-d44bf37a-5f65-5196-8-7de44268ae2209aa9fdfa5d67d0bd10080ed19d259d6107becbdbb06710dc137)
- **完成判据** [413 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 33 批

### 前端对接

<a id="implementation-task-b3b56bc9782cfcbea2ec2e14fc1be50b14aabb550f1db49b63db7f0d769f585a"></a>

#### [Implement client interactions for 登记药费回执](slices/cap-write-route-confirm-ff6a2641-2020-5bf4-8-e22f5edb70472a985bf138e4d100f65bc64f3e094bbc8d0d5cdbeaf9669e6ea9.json)

- **先完成** [Implement client interactions for 发起药费缴费单，开启一个有截止时间的履约窗口](#implementation-task-4367c5430e0dfc889bec463177a9f2c64ad2739402555cfca847ce369eae0b54)
- **调用入口** `POST /visits/{contractId}/drug-fee/confirmation`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1` / `visit-to-pickup#drug-paid`](interactions.md#cap-write-route-confirm-ff6a2641-2020-5bf4-8-e22f5edb70472a985bf138e4d100f65bc64f3e094bbc8d0d5cdbeaf9669e6ea9--interaction-422ccd9ba76ea85c37becd3001c6889ea8899cc14e2bc7d21b28cee7ce7d45e2--cd5afaed58b302317f6511e029816cbf94595a5ab5b0aa0861e52ab5d8a0563e) · [`visit-to-pickup#drug-paid`](interactions.md#cap-write-route-confirm-ff6a2641-2020-5bf4-8-e22f5edb70472a985bf138e4d100f65bc64f3e094bbc8d0d5cdbeaf9669e6ea9--interaction-422ccd9ba76ea85c37becd3001c6889ea8899cc14e2bc7d21b28cee7ce7d45e2--9507dc2146080345c13c1a9614efc4088e644366d321ffad4c845e3bb86e7b35)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-53da1cec0a3a244be0419aa4c7f8aa35c3ed5bc20f29ce09e35e109df46dbff3"></a>

#### [Implement 登记药费回执](slices/cap-write-route-confirm-ff6a2641-2020-5bf4-8-e22f5edb70472a985bf138e4d100f65bc64f3e094bbc8d0d5cdbeaf9669e6ea9.json)

- **先完成** [Implement 发起药费缴费单，开启一个有截止时间的履约窗口](#implementation-task-6d643bcfc523543d08870a5e442cf211f3876cc38cb415e21e310a158ebad7ff)
- **调用入口** `POST /visits/{contractId}/drug-fee/confirmation`
- **业务场景** [登记药费回执](interactions.md#cap-write-route-confirm-ff6a2641-2020-5bf4-8-e22f5edb70472a985bf138e4d100f65bc64f3e094bbc8d0d5cdbeaf9669e6ea9)
- **关联验收** [327 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-1c13a06c1d4bfe76aebe1c612e2e38a26f3043926ae69416f2de369e48ca7931"></a>

#### [Verify 登记药费回执](slices/cap-write-route-confirm-ff6a2641-2020-5bf4-8-e22f5edb70472a985bf138e4d100f65bc64f3e094bbc8d0d5cdbeaf9669e6ea9.json)

- **先完成** [Implement 登记药费回执](#implementation-task-53da1cec0a3a244be0419aa4c7f8aa35c3ed5bc20f29ce09e35e109df46dbff3)
- **调用入口** `POST /visits/{contractId}/drug-fee/confirmation`
- **业务场景** [登记药费回执](interactions.md#cap-write-route-confirm-ff6a2641-2020-5bf4-8-e22f5edb70472a985bf138e4d100f65bc64f3e094bbc8d0d5cdbeaf9669e6ea9)
- **完成判据** [327 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 34 批

### 前端对接

<a id="implementation-task-fbe9dd9c54e66888ada3a265467245dc5b7fc6ec493e31827437b0fe77917c98"></a>

#### [Implement client interactions for 发起取药申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-8558c132-e012-579a-9-4508ed410ce659c626378a7876f955b124091d3c1daeed8e94cced1d3d0c0233.json)

- **先完成** [Implement client interactions for 登记药师审方意见](#implementation-task-bb59c519efdac2e2804ca79e33f1dd49f9adf7591250221337e34e318779ef31) · [Implement client interactions for 登记药费回执](#implementation-task-b3b56bc9782cfcbea2ec2e14fc1be50b14aabb550f1db49b63db7f0d769f585a)
- **调用入口** `POST /visits/{contractId}/pickup`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1` / `visit-to-pickup#pickup`](interactions.md#cap-write-route-request-8558c132-e012-579a-9-4508ed410ce659c626378a7876f955b124091d3c1daeed8e94cced1d3d0c0233--interaction-80c4d923a692b999f02563ddbfa0783d6b1316785837ea570330d799c88c00ba--b4c718c5c186459df864310d91d02f7ae03b4481aac9a3053f6d3ac231b55876) · [`visit-to-pickup#pickup`](interactions.md#cap-write-route-request-8558c132-e012-579a-9-4508ed410ce659c626378a7876f955b124091d3c1daeed8e94cced1d3d0c0233--interaction-80c4d923a692b999f02563ddbfa0783d6b1316785837ea570330d799c88c00ba--9d4dc09ea5ec5255de2b0805a239639fea233bb2221c531fc63cdd0fa4156342)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-6fc04201613e1aa0e064a225e52a86ef094eee1be4084ed022c235faaa715333"></a>

#### [Implement 发起取药申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-8558c132-e012-579a-9-4508ed410ce659c626378a7876f955b124091d3c1daeed8e94cced1d3d0c0233.json)

- **先完成** [Implement 登记药师审方意见](#implementation-task-34c694766cf35513d28a22a6e2bdd7b3b7074db53b282fc1940f736860baabe8) · [Implement 登记药费回执](#implementation-task-53da1cec0a3a244be0419aa4c7f8aa35c3ed5bc20f29ce09e35e109df46dbff3)
- **调用入口** `POST /visits/{contractId}/pickup`
- **业务场景** [发起取药申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-8558c132-e012-579a-9-4508ed410ce659c626378a7876f955b124091d3c1daeed8e94cced1d3d0c0233)
- **关联验收** [245 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-1382a540ff62eb970b2fc4432aa8b2b022594b4196fa1863a6c887f951e13e46"></a>

#### [Verify 发起取药申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-8558c132-e012-579a-9-4508ed410ce659c626378a7876f955b124091d3c1daeed8e94cced1d3d0c0233.json)

- **先完成** [Implement 发起取药申请，开启一个有截止时间的履约窗口](#implementation-task-6fc04201613e1aa0e064a225e52a86ef094eee1be4084ed022c235faaa715333)
- **调用入口** `POST /visits/{contractId}/pickup`
- **业务场景** [发起取药申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-8558c132-e012-579a-9-4508ed410ce659c626378a7876f955b124091d3c1daeed8e94cced1d3d0c0233)
- **完成判据** [245 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 35 批

### 前端对接

<a id="implementation-task-98166e7ab8c74c1bf4b32678b3bb3671be42abd2bd4b8dc038bb8121938f3d0c"></a>

#### [Implement client interactions for 登记药品出库单](slices/cap-write-route-confirm-953d642b-c4f5-5227-9-6e9051b9be444c3090715c57ff54e3d46d311c2bc608c588388729fd0a382375.json)

- **先完成** [Implement client interactions for 发起取药申请，开启一个有截止时间的履约窗口](#implementation-task-fbe9dd9c54e66888ada3a265467245dc5b7fc6ec493e31827437b0fe77917c98)
- **调用入口** `POST /visits/{contractId}/pickup/confirmation`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1` / `visit-to-pickup#dispensed`](interactions.md#cap-write-route-confirm-953d642b-c4f5-5227-9-6e9051b9be444c3090715c57ff54e3d46d311c2bc608c588388729fd0a382375--interaction-d91860d382b5e2075d19b83fd6c1dc10c5105e60b8d164351994d01eff801108--f6c34643653681695ed13dfb83c8f5a77b0ca9f36a17e234e50f371ed95ec370) · [`visit-to-pickup#dispensed`](interactions.md#cap-write-route-confirm-953d642b-c4f5-5227-9-6e9051b9be444c3090715c57ff54e3d46d311c2bc608c588388729fd0a382375--interaction-d91860d382b5e2075d19b83fd6c1dc10c5105e60b8d164351994d01eff801108--5791c558268aba5e9f3f26b8caa82a0c8f34e0a3598ab64e91dfd2b570de6219)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-2168ad46fb6c2dd481327f0424f30fd7cf0d4e95f1bd2d26e3d3c79919dcfcfb"></a>

#### [Implement 登记药品出库单](slices/cap-write-route-confirm-953d642b-c4f5-5227-9-6e9051b9be444c3090715c57ff54e3d46d311c2bc608c588388729fd0a382375.json)

- **先完成** [Implement 发起取药申请，开启一个有截止时间的履约窗口](#implementation-task-6fc04201613e1aa0e064a225e52a86ef094eee1be4084ed022c235faaa715333)
- **调用入口** `POST /visits/{contractId}/pickup/confirmation`
- **业务场景** [登记药品出库单](interactions.md#cap-write-route-confirm-953d642b-c4f5-5227-9-6e9051b9be444c3090715c57ff54e3d46d311c2bc608c588388729fd0a382375)
- **关联验收** [158 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-2abcd94ce7c55c8701b4ed34af34f20b790072526826173973219517b6d2080d"></a>

#### [Verify 登记药品出库单](slices/cap-write-route-confirm-953d642b-c4f5-5227-9-6e9051b9be444c3090715c57ff54e3d46d311c2bc608c588388729fd0a382375.json)

- **先完成** [Implement 登记药品出库单](#implementation-task-2168ad46fb6c2dd481327f0424f30fd7cf0d4e95f1bd2d26e3d3c79919dcfcfb)
- **调用入口** `POST /visits/{contractId}/pickup/confirmation`
- **业务场景** [登记药品出库单](interactions.md#cap-write-route-confirm-953d642b-c4f5-5227-9-6e9051b9be444c3090715c57ff54e3d46d311c2bc608c588388729fd0a382375)
- **完成判据** [158 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 36 批

### 前端对接

<a id="implementation-task-ae316883ee3cf3ddfe5a8b5a9b34aef9e64804fb4cf9d70345b1c51d2d250cf2"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-8558c132-e012-579a-9c9e--61a1cf4b58e57246162d1ef611ba1dd85ff0872c51e33f0d483217bd994f1ee0.json)

- **先完成** [Implement client interactions for 发起取药申请，开启一个有截止时间的履约窗口](#implementation-task-fbe9dd9c54e66888ada3a265467245dc5b7fc6ec493e31827437b0fe77917c98)
- **调用入口** `GET /pickup-requests/{pickupRequestId}`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1#get-16`](interactions.md#cap-read-route-read-8558c132-e012-579a-9c9e--61a1cf4b58e57246162d1ef611ba1dd85ff0872c51e33f0d483217bd994f1ee0--interaction-4dde7800450e02c8a585b101453ee56d03c657e026f976839416c2abe9a5695b--eceb029ab7ef546e29202d42369a45ec9e5aa14b37ffee1de5e3ac4925e98847) · [`read.context-outpatient-cc16fb38cdf1#get-15`](interactions.md#cap-read-route-read-8558c132-e012-579a-9c9e--61a1cf4b58e57246162d1ef611ba1dd85ff0872c51e33f0d483217bd994f1ee0--interaction-c06da52db67bace14fad7821c3de2f1aef4cf59380cc66e5fdf371151239b9d4--f6fd68b1269c915e4f7e5ac38037f3b4f581ca099d84d9615fc2b4692bf16b21)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-6d6febf44003ce09884aff88bf8b25c4d4da9c4b9ebc876bd5e49de449f81b39"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-8558c132-e012-579a-9c9e--61a1cf4b58e57246162d1ef611ba1dd85ff0872c51e33f0d483217bd994f1ee0.json)

- **先完成** [Implement 登记药品出库单](#implementation-task-2168ad46fb6c2dd481327f0424f30fd7cf0d4e95f1bd2d26e3d3c79919dcfcfb) · [Implement 发起取药申请，开启一个有截止时间的履约窗口](#implementation-task-6fc04201613e1aa0e064a225e52a86ef094eee1be4084ed022c235faaa715333)
- **调用入口** `GET /pickup-requests/{pickupRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-8558c132-e012-579a-9c9e--61a1cf4b58e57246162d1ef611ba1dd85ff0872c51e33f0d483217bd994f1ee0)
- **关联验收** [155 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-7feaba70f1f0719882b2e7cb1aea55da893e32a5249f41b9e26f57acb7a0a0b6"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-8558c132-e012-579a-9c9e--61a1cf4b58e57246162d1ef611ba1dd85ff0872c51e33f0d483217bd994f1ee0.json)

- **先完成** [Implement 读取资源详情](#implementation-task-6d6febf44003ce09884aff88bf8b25c4d4da9c4b9ebc876bd5e49de449f81b39)
- **调用入口** `GET /pickup-requests/{pickupRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-8558c132-e012-579a-9c9e--61a1cf4b58e57246162d1ef611ba1dd85ff0872c51e33f0d483217bd994f1ee0)
- **完成判据** [155 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 37 批

### 前端对接

<a id="implementation-task-94d13c54c4fcc6d7f3f053dcc8fa89a40d6288d16ca134cffe4edb168fb3a52b"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-8848b62d-8f84-5843-8bab--5176008487eea59d3defa829d190cd76d093b9b544ca7b7da1cabac760538d10.json)

- **先完成** [Implement client interactions for 发起到店核验申请，开启一个有截止时间的履约窗口](#implementation-task-736a49c353f89720f00c98064f33629b81233efc50a51bdb9c53f3f368892624)
- **调用入口** `GET /verification-requests/{verificationRequestId}`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-32`](interactions.md#cap-read-route-read-8848b62d-8f84-5843-8bab--5176008487eea59d3defa829d190cd76d093b9b544ca7b7da1cabac760538d10--interaction-174990e4305b0d6c86da91b2c1c5b0d3c5ab147e230f4988d9ca4e035956ffee--a3a6afece643376fcf074a0c7dcbee06dccc15c866dcaede591f3720d50a049d) · [`read.context-pharmacy-e2067c39a564#get-31`](interactions.md#cap-read-route-read-8848b62d-8f84-5843-8bab--5176008487eea59d3defa829d190cd76d093b9b544ca7b7da1cabac760538d10--interaction-746976e0b6e3f289c906ee4f9e0bc8bb56aafe342188a6c19b64f9dc4cc9bf30--b2577050918572f4d4e708cafb6f28288ea291328b0566e03f401d22896726e6)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-e7037f15cda29daf51a7e86a951ff35d17803ac110344d96df417596536cce33"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-8848b62d-8f84-5843-8bab--5176008487eea59d3defa829d190cd76d093b9b544ca7b7da1cabac760538d10.json)

- **先完成** [Implement 登记药店复核意见](#implementation-task-d22e80733ffce6eb256ebd076165c81bdf8f20c33e02b9a53100fa0d5adc0e90) · [Implement 发起到店核验申请，开启一个有截止时间的履约窗口](#implementation-task-dc9d779ae7e52f44a144f1fdb2cf7251e18a64d6309adcc09daed78f79b4c63c)
- **调用入口** `GET /verification-requests/{verificationRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-8848b62d-8f84-5843-8bab--5176008487eea59d3defa829d190cd76d093b9b544ca7b7da1cabac760538d10)
- **关联验收** [1003 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-50b1f509ef528bce0f43e750606570b837fd964b942d05947e634015babedf80"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-8848b62d-8f84-5843-8bab--5176008487eea59d3defa829d190cd76d093b9b544ca7b7da1cabac760538d10.json)

- **先完成** [Implement 读取资源详情](#implementation-task-e7037f15cda29daf51a7e86a951ff35d17803ac110344d96df417596536cce33)
- **调用入口** `GET /verification-requests/{verificationRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-8848b62d-8f84-5843-8bab--5176008487eea59d3defa829d190cd76d093b9b544ca7b7da1cabac760538d10)
- **完成判据** [1003 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 38 批

### 前端对接

<a id="implementation-task-922f9dd3e721c64881e3f7a9f686886425b865238659e2fcf4b125901e6b815f"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-8d82a66c-2600-5c79-b98c--a827e167d3d34f16a8df8b755237c090444fe8dce2bf22391aaefce37f4eb204.json)

- **先完成** [Implement client interactions for 发起检查申请，开启一个有截止时间的履约窗口](#implementation-task-a48829e4c7e5292ad5dd3eebe51dae7433cb0ce83028723c6fdc46121a7b1059)
- **调用入口** `GET /exam-requests/{examRequestId}`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-23`](interactions.md#cap-read-route-read-8d82a66c-2600-5c79-b98c--a827e167d3d34f16a8df8b755237c090444fe8dce2bf22391aaefce37f4eb204--interaction-2e038d339d43795405a38ac9c20c47a30fca6159aae711d5b5c37a5201ac6ade--6fb4221e9c0ab8bfa2841f3895df37944db2e9900399501106d3c6da89a9994b) · [`read.context-outpatient-c2ac70644773#get-24`](interactions.md#cap-read-route-read-8d82a66c-2600-5c79-b98c--a827e167d3d34f16a8df8b755237c090444fe8dce2bf22391aaefce37f4eb204--interaction-f7d46d5f85c8ce21f409d35c36fd49be834f26ed3ea0022dff3fb03cce49dafb--b1c628bba0625ba69ad780823acfee22c7d0b83a742c4546f5a26181612b39c9)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-fbbf9c8e30858d37da7d756ac519e57a10c843beabb7d144ec8646a3ba782d6c"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-8d82a66c-2600-5c79-b98c--a827e167d3d34f16a8df8b755237c090444fe8dce2bf22391aaefce37f4eb204.json)

- **先完成** [Implement 登记检查报告](#implementation-task-58a388294938109c311050c37c9f277dbc9d9abc4154ed814b95ba2274f555b8) · [Implement 发起检查申请，开启一个有截止时间的履约窗口](#implementation-task-aab506058af85e0028727c8d24f445bfab8635040a6941861ac50cbb44c6b1fa)
- **调用入口** `GET /exam-requests/{examRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-8d82a66c-2600-5c79-b98c--a827e167d3d34f16a8df8b755237c090444fe8dce2bf22391aaefce37f4eb204)
- **关联验收** [2443 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-d95560eac309329eb5552e6b079292bd957e5a87195eae81f61d327101bd7aa6"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-8d82a66c-2600-5c79-b98c--a827e167d3d34f16a8df8b755237c090444fe8dce2bf22391aaefce37f4eb204.json)

- **先完成** [Implement 读取资源详情](#implementation-task-fbbf9c8e30858d37da7d756ac519e57a10c843beabb7d144ec8646a3ba782d6c)
- **调用入口** `GET /exam-requests/{examRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-8d82a66c-2600-5c79-b98c--a827e167d3d34f16a8df8b755237c090444fe8dce2bf22391aaefce37f4eb204)
- **完成判据** [2443 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 39 批

### 前端对接

<a id="implementation-task-e45092b9010b962615bd00b016e497205d010ca5d2f6501e8f12385a6a61e6ce"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-8e3b898f-ecd7-59d7-982b--5deb58fcbd6cc6071d1a1bfb6587d03e67dbbf28e9059f833627876a1d3a1ed2.json)

- **先完成** [Implement client interactions for 登记检查报告](#implementation-task-62c6f8bb0f33d14ecec99948ecf0ca2a4dc5d4c99c9519e21513836b0b554964)
- **调用入口** `GET /exam-confirmations/{examConfirmationId}`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-16`](interactions.md#cap-read-route-read-8e3b898f-ecd7-59d7-982b--5deb58fcbd6cc6071d1a1bfb6587d03e67dbbf28e9059f833627876a1d3a1ed2--interaction-33f2106b36ff784ebf48cff72695a5206f96588e12d3141156317541e84a3892--e8bad377fec7c4fa53c0490f2349a24cb8a3ecd691531b52209af997ccb3964b) · [`read.context-outpatient-c2ac70644773#get-15`](interactions.md#cap-read-route-read-8e3b898f-ecd7-59d7-982b--5deb58fcbd6cc6071d1a1bfb6587d03e67dbbf28e9059f833627876a1d3a1ed2--interaction-657a2df12c5df28488bb5431047b5556c79e5cd1e42555dbb5976df1aa5fd0f2--424a2ea96632752ff5437d5356c86ed1f0d46e547ffbbb3a918feecd4fadaaa5)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-5d23ed73dbce17c53d0971ab7f99eb66b28009a3bb14ab711a3afc0b2656f094"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-8e3b898f-ecd7-59d7-982b--5deb58fcbd6cc6071d1a1bfb6587d03e67dbbf28e9059f833627876a1d3a1ed2.json)

- **先完成** [Implement 登记检查报告](#implementation-task-58a388294938109c311050c37c9f277dbc9d9abc4154ed814b95ba2274f555b8)
- **调用入口** `GET /exam-confirmations/{examConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-8e3b898f-ecd7-59d7-982b--5deb58fcbd6cc6071d1a1bfb6587d03e67dbbf28e9059f833627876a1d3a1ed2)
- **关联验收** [1076 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-0e4885e3cc8109250ca3df217b798df44580cb33410f558a467def96034aa714"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-8e3b898f-ecd7-59d7-982b--5deb58fcbd6cc6071d1a1bfb6587d03e67dbbf28e9059f833627876a1d3a1ed2.json)

- **先完成** [Implement 读取资源详情](#implementation-task-5d23ed73dbce17c53d0971ab7f99eb66b28009a3bb14ab711a3afc0b2656f094)
- **调用入口** `GET /exam-confirmations/{examConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-8e3b898f-ecd7-59d7-982b--5deb58fcbd6cc6071d1a1bfb6587d03e67dbbf28e9059f833627876a1d3a1ed2)
- **完成判据** [1076 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 40 批

### 前端对接

<a id="implementation-task-b1bb40c8211f9b08da1507375e7b5d2de3025f153d16091028c3adbecad9d134"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-8f2d282b-215b-5f20-8ba3--17753eab898b3efbdd8a99e0c316b0bd85867f08e1665869052b092f08f346a2.json)

- **先完成** [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-22`](interactions.md#cap-read-route-read-8f2d282b-215b-5f20-8ba3--17753eab898b3efbdd8a99e0c316b0bd85867f08e1665869052b092f08f346a2--interaction-abeb506306e31fd979410640b64be2f51f4839c7146d98581ef26eb9a32eb6a3--3edeb7ab8c72819b6c2be15a4a104a150bc9e3ba4ef8ff54211bd2e9d9c4e480) · [`read.context-outpatient-c2ac70644773#get-21`](interactions.md#cap-read-route-read-8f2d282b-215b-5f20-8ba3--17753eab898b3efbdd8a99e0c316b0bd85867f08e1665869052b092f08f346a2--interaction-bd40cbab4a1ef17438053158a57e6f0aa9de3fcdfe726a17784e2896f9b8e7c8--c2cb2804ae93b24e54dfc4f38f99f951313d99c4e3bd3f50aa4033f7897c650b)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-019021475d9118a17319ef5f750ad82eea8247a6ad0118a1c0d70ab38157dd6c"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-8f2d282b-215b-5f20-8ba3--17753eab898b3efbdd8a99e0c316b0bd85867f08e1665869052b092f08f346a2.json)

- **先完成** [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-8f2d282b-215b-5f20-8ba3--17753eab898b3efbdd8a99e0c316b0bd85867f08e1665869052b092f08f346a2)
- **关联验收** [1944 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-2729d9efba6795ee27fee925488972681892179f9dfeac8e42f576b893e33fc5"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-8f2d282b-215b-5f20-8ba3--17753eab898b3efbdd8a99e0c316b0bd85867f08e1665869052b092f08f346a2.json)

- **先完成** [Implement 读取资源详情](#implementation-task-019021475d9118a17319ef5f750ad82eea8247a6ad0118a1c0d70ab38157dd6c)
- **调用入口** `GET /visits/{contractId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-8f2d282b-215b-5f20-8ba3--17753eab898b3efbdd8a99e0c316b0bd85867f08e1665869052b092f08f346a2)
- **完成判据** [1944 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 41 批

### 前端对接

<a id="implementation-task-965c316129bc03ec28ca2d16445e8d11ae836fc8f8bdead247752a25f800e60e"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-953d642b-c4f5-5227-968d--582ceab882860d4b6ac648fb4d568084322824f70506847b772d82031c1cf4e3.json)

- **先完成** [Implement client interactions for 登记药品出库单](#implementation-task-98166e7ab8c74c1bf4b32678b3bb3671be42abd2bd4b8dc038bb8121938f3d0c)
- **调用入口** `GET /pickup-confirmations/{pickupConfirmationId}`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1#get-11`](interactions.md#cap-read-route-read-953d642b-c4f5-5227-968d--582ceab882860d4b6ac648fb4d568084322824f70506847b772d82031c1cf4e3--interaction-991ab86b72b75ca9913ec50b23dd4ddcc88f88e0f56c281425e99dfa60a98988--650743446c44ec87908af3958d510d391ca0e0d628cddc1b7ef1b180c69b2c85) · [`read.context-outpatient-cc16fb38cdf1#get-12`](interactions.md#cap-read-route-read-953d642b-c4f5-5227-968d--582ceab882860d4b6ac648fb4d568084322824f70506847b772d82031c1cf4e3--interaction-9cc712b06341108fb7518eb39f31915ccbc2acca33a6e4ac9771f8447aec5f3c--a891946429aca34a1826e4e9ec13fcad986dbaa613055cb0e894e86db6e57956)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-573670584704d5bd06896d65342a3b3fcfc709b763b81d7d62136398d040da97"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-953d642b-c4f5-5227-968d--582ceab882860d4b6ac648fb4d568084322824f70506847b772d82031c1cf4e3.json)

- **先完成** [Implement 登记药品出库单](#implementation-task-2168ad46fb6c2dd481327f0424f30fd7cf0d4e95f1bd2d26e3d3c79919dcfcfb)
- **调用入口** `GET /pickup-confirmations/{pickupConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-953d642b-c4f5-5227-968d--582ceab882860d4b6ac648fb4d568084322824f70506847b772d82031c1cf4e3)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-753739033abd5ecd162f7412633f8d1694ca300fa5a6c49c34269df1d1677d88"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-953d642b-c4f5-5227-968d--582ceab882860d4b6ac648fb4d568084322824f70506847b772d82031c1cf4e3.json)

- **先完成** [Implement 读取资源详情](#implementation-task-573670584704d5bd06896d65342a3b3fcfc709b763b81d7d62136398d040da97)
- **调用入口** `GET /pickup-confirmations/{pickupConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-953d642b-c4f5-5227-968d--582ceab882860d4b6ac648fb4d568084322824f70506847b772d82031c1cf4e3)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 42 批

### 前端对接

<a id="implementation-task-d989efb3ec019f259b0ca8eca338efa6edd46e5a0edb4784d9e19f855ef52c70"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-a66a86cd-4b01-5672-b88c--c5ad357f5d48a4da472bcf1dcbf6e5a4c600888889c5fc5ef335ee6b02f918f6.json)

- **先完成** [Implement client interactions for 登记外配流转回执](#implementation-task-5d9ad67547c19471241d363add2afe770b82200c4af75df3fa3808905c22ffa7)
- **调用入口** `GET /transfer-confirmations/{transferConfirmationId}`
- **业务场景** [`read.context-outpatient-91c162fa6a8b#get-6`](interactions.md#cap-read-route-read-a66a86cd-4b01-5672-b88c--c5ad357f5d48a4da472bcf1dcbf6e5a4c600888889c5fc5ef335ee6b02f918f6--interaction-167145e8a155cd0b8aad9c286853a06def43f5cf8c750618640a384daf4501ce--a88c6e3bfe394bdbe5794b6c81bb810349443b482815017d74e639e8ad130b21) · [`read.context-outpatient-91c162fa6a8b#get-5`](interactions.md#cap-read-route-read-a66a86cd-4b01-5672-b88c--c5ad357f5d48a4da472bcf1dcbf6e5a4c600888889c5fc5ef335ee6b02f918f6--interaction-ec7aa4fccaf49f3abe8ff2ad09679eab8dac6d5e84e120e8cacf2131f72945fa--13aafb20eff7b743d866162fd85e9f37f1832d64bcf5990118a3ea5a7aabd23f)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-e90f58dff55d6536f4ccfcbcc96ee2ec9a7eb8c91c750091bb9ccd03683bc316"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-a66a86cd-4b01-5672-b88c--c5ad357f5d48a4da472bcf1dcbf6e5a4c600888889c5fc5ef335ee6b02f918f6.json)

- **先完成** [Implement 登记外配流转回执](#implementation-task-1cecd066efda3c559dfdd3e23deae3d372a445fbc30f87f40652380503d77b35)
- **调用入口** `GET /transfer-confirmations/{transferConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-a66a86cd-4b01-5672-b88c--c5ad357f5d48a4da472bcf1dcbf6e5a4c600888889c5fc5ef335ee6b02f918f6)
- **关联验收** [21 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-2a7f444ec7378e13ad3caf409d07dac47b577ff740dab23f63fa89ef9d03b2e3"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-a66a86cd-4b01-5672-b88c--c5ad357f5d48a4da472bcf1dcbf6e5a4c600888889c5fc5ef335ee6b02f918f6.json)

- **先完成** [Implement 读取资源详情](#implementation-task-e90f58dff55d6536f4ccfcbcc96ee2ec9a7eb8c91c750091bb9ccd03683bc316)
- **调用入口** `GET /transfer-confirmations/{transferConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-a66a86cd-4b01-5672-b88c--c5ad357f5d48a4da472bcf1dcbf6e5a4c600888889c5fc5ef335ee6b02f918f6)
- **完成判据** [21 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 43 批

### 前端对接

<a id="implementation-task-a79d159adb4220eb0d9449bc0c63c45b2ea2bc42f3a32fd358f3168bd3293ddf"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-a95d9a05-0356-5552-8b2f--fb67d7a66c5e642c584874164f6504d154792c320f67c4745160f01a310ad144.json)

- **先完成** [Implement client interactions for 登记药师审方意见](#implementation-task-bb59c519efdac2e2804ca79e33f1dd49f9adf7591250221337e34e318779ef31)
- **调用入口** `GET /review-confirmations/{reviewConfirmationId}`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-20`](interactions.md#cap-read-route-read-a95d9a05-0356-5552-8b2f--fb67d7a66c5e642c584874164f6504d154792c320f67c4745160f01a310ad144--interaction-431ae8661db37c3788267a97bcdf174dcb3e88bcd95f385292b0390f0b4f7839--e72260b9cff650023575725c679f7917f2f8a23f6246be5f43a4fd24990b12e7) · [`read.context-outpatient-c2ac70644773#get-19`](interactions.md#cap-read-route-read-a95d9a05-0356-5552-8b2f--fb67d7a66c5e642c584874164f6504d154792c320f67c4745160f01a310ad144--interaction-e07f10421c6a440d65d8b13bd5620177e44824eff33ad99a92ec104be89b112b--09c842952e1a421c66d0319e3f1c3a3fc55e01519c0c858eeb1d061356775ee2)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-24aecc6ed8fcdefc1fb3fe1622a6b01a135bc4c94d8ff4b3fbb50ef037b6b3f7"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-a95d9a05-0356-5552-8b2f--fb67d7a66c5e642c584874164f6504d154792c320f67c4745160f01a310ad144.json)

- **先完成** [Implement 登记药师审方意见](#implementation-task-34c694766cf35513d28a22a6e2bdd7b3b7074db53b282fc1940f736860baabe8)
- **调用入口** `GET /review-confirmations/{reviewConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-a95d9a05-0356-5552-8b2f--fb67d7a66c5e642c584874164f6504d154792c320f67c4745160f01a310ad144)
- **关联验收** [22 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-2a9cb63f58ce93b5f4c8d25130a636f5961816fae887f6b5b3863a55cb68c88d"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-a95d9a05-0356-5552-8b2f--fb67d7a66c5e642c584874164f6504d154792c320f67c4745160f01a310ad144.json)

- **先完成** [Implement 读取资源详情](#implementation-task-24aecc6ed8fcdefc1fb3fe1622a6b01a135bc4c94d8ff4b3fbb50ef037b6b3f7)
- **调用入口** `GET /review-confirmations/{reviewConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-a95d9a05-0356-5552-8b2f--fb67d7a66c5e642c584874164f6504d154792c320f67c4745160f01a310ad144)
- **完成判据** [22 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 44 批

### 前端对接

<a id="implementation-task-65a706959284343a5726eff2467deb581b857fa85be2e81dbef4b1efc9b0ed36"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-acae3bc7-a19c-5122-9e54--035312ebd614e8b011409054bfee2beff3603f7d8b5ae70dd06c6ba09c68f09e.json)

- **先完成** [Implement client interactions for 登记检查费回执](#implementation-task-24a44f01e507b5fe583c597e0ea7a729d476ec8bf63fe7355d4df58ceaea62da)
- **调用入口** `GET /exam-fee-confirmations/{examFeeConfirmationId}`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-17`](interactions.md#cap-read-route-read-acae3bc7-a19c-5122-9e54--035312ebd614e8b011409054bfee2beff3603f7d8b5ae70dd06c6ba09c68f09e--interaction-b4a6aa6523865c5712ec6be9e6953c6fc6852d90044230f9425f24cf1f651d33--8a474d1d2f984dd91f60d8843d2f6184fbec8d2a269bf99c3a8b3cf914792b4e) · [`read.context-outpatient-c2ac70644773#get-18`](interactions.md#cap-read-route-read-acae3bc7-a19c-5122-9e54--035312ebd614e8b011409054bfee2beff3603f7d8b5ae70dd06c6ba09c68f09e--interaction-df691817c13347b15ec4b6a103fad07b01479b46626eda6f49b2fcedcd2dca9c--f6a7eec37549973a33b257a8752409e5f5d900b49095c1173961631b261cbe81)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-37a92c92255c93e0c1efb1afeaf58371e2715d200c4b42ae4f51a8c5cdd74d45"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-acae3bc7-a19c-5122-9e54--035312ebd614e8b011409054bfee2beff3603f7d8b5ae70dd06c6ba09c68f09e.json)

- **先完成** [Implement 登记检查费回执](#implementation-task-ce229c9171dfd243d1763b6feb42b84a4d0b11fd7348e9eadb3564613869a46b)
- **调用入口** `GET /exam-fee-confirmations/{examFeeConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-acae3bc7-a19c-5122-9e54--035312ebd614e8b011409054bfee2beff3603f7d8b5ae70dd06c6ba09c68f09e)
- **关联验收** [26 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-98685ce015b7c92aa3f1967f41fe25fbf54f5b66d925fa223aa7d7279cf1817d"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-acae3bc7-a19c-5122-9e54--035312ebd614e8b011409054bfee2beff3603f7d8b5ae70dd06c6ba09c68f09e.json)

- **先完成** [Implement 读取资源详情](#implementation-task-37a92c92255c93e0c1efb1afeaf58371e2715d200c4b42ae4f51a8c5cdd74d45)
- **调用入口** `GET /exam-fee-confirmations/{examFeeConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-acae3bc7-a19c-5122-9e54--035312ebd614e8b011409054bfee2beff3603f7d8b5ae70dd06c6ba09c68f09e)
- **完成判据** [26 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 45 批

### 前端对接

<a id="implementation-task-aec15b3e6eba1c17c11cf542d9dac96ecb66e023fc9b8e74e03aa2fe6e4c99f2"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-acded193-0b5a-55a8-9634--853547afe627dad49250cd03bc496238da38831d26b596e8da7cd7a0f7928e22.json)

- **先完成** [Implement client interactions for 发起费用分担申请，开启一个有截止时间的履约窗口](#implementation-task-d9ad35dcfa3b442cb3c933c15a417c9d486b19aab8bb2b1577bc178fa6fe1d72)
- **调用入口** `GET /coverages/{coverageId}`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-27`](interactions.md#cap-read-route-read-acded193-0b5a-55a8-9634--853547afe627dad49250cd03bc496238da38831d26b596e8da7cd7a0f7928e22--interaction-ddb588df215d4a53ea377cc7f200f2b0ba26f7c620d50bdcf2d22b9d242f6d0c--c55ff676723ebd7943c2d96652171108035164f61444dd6e6848704ae7b312d7) · [`read.context-pharmacy-e2067c39a564#get-28`](interactions.md#cap-read-route-read-acded193-0b5a-55a8-9634--853547afe627dad49250cd03bc496238da38831d26b596e8da7cd7a0f7928e22--interaction-f48d0ff09b80c0dda240dff360271ac3ef4c9ec1eccfb023aaf7b7ce41cc8921--db924145c4942103330810b8df8ffc07a2a2c3a74ca9825e7a79ce270642da0c)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-f4b830c0a03360235562597c69ee23fe530e43e89a7166659307e3f22074713a"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-acded193-0b5a-55a8-9634--853547afe627dad49250cd03bc496238da38831d26b596e8da7cd7a0f7928e22.json)

- **先完成** [Implement 登记医保结算回执](#implementation-task-af631d99319a8b4199068e74669396b582eacca4c6a1fde1daf90d3f7076943d) · [Implement 发起费用分担申请，开启一个有截止时间的履约窗口](#implementation-task-c4c23c7c22fa59d5b9cf857617038786552dcf1ece1321fdd84c19ccdd612859)
- **调用入口** `GET /coverages/{coverageId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-acded193-0b5a-55a8-9634--853547afe627dad49250cd03bc496238da38831d26b596e8da7cd7a0f7928e22)
- **关联验收** [641 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-ae99b164d5d617c00571bbf67cc7610595f38e6a6cc905a40fa0404eb734b531"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-acded193-0b5a-55a8-9634--853547afe627dad49250cd03bc496238da38831d26b596e8da7cd7a0f7928e22.json)

- **先完成** [Implement 读取资源详情](#implementation-task-f4b830c0a03360235562597c69ee23fe530e43e89a7166659307e3f22074713a)
- **调用入口** `GET /coverages/{coverageId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-acded193-0b5a-55a8-9634--853547afe627dad49250cd03bc496238da38831d26b596e8da7cd7a0f7928e22)
- **完成判据** [641 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 46 批

### 前端对接

<a id="implementation-task-7b9debeef5addb6a147585bddae178672693f7537ede9b016f80e3116ae53bf2"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-b5130965-fbe9-5d5e-bada--0e57473bb8ea443dc669e3cee1bff27773aef9cc687122aeac28ea3ba62bee50.json)

- **先完成** [Implement client interactions for 签署外配购药单，双方权责自此成立](#implementation-task-333d6254df83f52e7cde71d683af7ac352d2dd369ba374b9cba6a157949af30c)
- **调用入口** `GET /purchases/{contractId}`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-24`](interactions.md#cap-read-route-read-b5130965-fbe9-5d5e-bada--0e57473bb8ea443dc669e3cee1bff27773aef9cc687122aeac28ea3ba62bee50--interaction-0f73bb2d0d5e3b5d908522ee5956b9da950f134dc2364cc712bceace525b9e31--75a552da83fe868020ad39e5994227ba0ea018408ad62bba9e7fe709e3937789) · [`read.context-pharmacy-e2067c39a564#get-23`](interactions.md#cap-read-route-read-b5130965-fbe9-5d5e-bada--0e57473bb8ea443dc669e3cee1bff27773aef9cc687122aeac28ea3ba62bee50--interaction-30674439831ccbb0e0254db5fb6a272726c928ec24c6fc4f50a29a557d098d71--90a62c0dac0607e323a8d6ef5dcc4ae5ad56057f398ae42efddd34ff18b8eaed)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-62e16b804b6a6ba7b5050acea14582489a2832e46cabad627fbf2a3cac321659"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-b5130965-fbe9-5d5e-bada--0e57473bb8ea443dc669e3cee1bff27773aef9cc687122aeac28ea3ba62bee50.json)

- **先完成** [Implement 签署外配购药单，双方权责自此成立](#implementation-task-ceb816188077bb5acac67f7cb8e2289aa23e22e64af4172c7c933e5137e0753d)
- **调用入口** `GET /purchases/{contractId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-b5130965-fbe9-5d5e-bada--0e57473bb8ea443dc669e3cee1bff27773aef9cc687122aeac28ea3ba62bee50)
- **关联验收** [17 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-884882dfe655043dbb34aeca71d36323e3cd4affb10894fd8e171683b11bdd37"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-b5130965-fbe9-5d5e-bada--0e57473bb8ea443dc669e3cee1bff27773aef9cc687122aeac28ea3ba62bee50.json)

- **先完成** [Implement 读取资源详情](#implementation-task-62e16b804b6a6ba7b5050acea14582489a2832e46cabad627fbf2a3cac321659)
- **调用入口** `GET /purchases/{contractId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-b5130965-fbe9-5d5e-bada--0e57473bb8ea443dc669e3cee1bff27773aef9cc687122aeac28ea3ba62bee50)
- **完成判据** [17 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 47 批

### 前端对接

<a id="implementation-task-63bd4bcb2be932639dfa4090735db65b73785b148b54a2115359de0e0e020319"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-b618e78a-8544-5287-9d8b--d35e7ec5af90ac2eed696ad567b7ee33e72455acf830e3e11fecc5fd1b5ebc3f.json)

- **先完成** [Implement client interactions for 发起医保费用申报，开启一个有截止时间的履约窗口](#implementation-task-0d7ec630d1e5e9661809b55d868519b42d547511df55d534b6962e7f12231a04)
- **调用入口** `GET /claim-requests/{claimRequestId}`
- **业务场景** [`read.context-insurance-e2067c39a564#get-8`](interactions.md#cap-read-route-read-b618e78a-8544-5287-9d8b--d35e7ec5af90ac2eed696ad567b7ee33e72455acf830e3e11fecc5fd1b5ebc3f--interaction-5e9c7cb54f5631075d77c9a0c9bc59957ce3c6c5a4919e77231bdee18e421409--4e5af19478a683a8e52d7578a42f0d1f860a933cfaa915dd31327b134e33a11d) · [`read.context-insurance-e2067c39a564#get-7`](interactions.md#cap-read-route-read-b618e78a-8544-5287-9d8b--d35e7ec5af90ac2eed696ad567b7ee33e72455acf830e3e11fecc5fd1b5ebc3f--interaction-62e4aea4c8b2a0b0698b5b3e719c3da62f8bd2e126d25a8bf88b4655a0550339--73f376096fe2b824c06a80afaf219e9d2307cdb1fceecb9c9bd7740787eb0588)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-f221129c3c8f55935c9ee10751d67d940af07c14286928baf8afb414b96ae43e"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-b618e78a-8544-5287-9d8b--d35e7ec5af90ac2eed696ad567b7ee33e72455acf830e3e11fecc5fd1b5ebc3f.json)

- **先完成** [Implement 登记医保结算回执](#implementation-task-af631d99319a8b4199068e74669396b582eacca4c6a1fde1daf90d3f7076943d) · [Implement 发起医保费用申报，开启一个有截止时间的履约窗口](#implementation-task-8bf9645354626f0016198ad10d99926122ce6455ee0481179affe6ae600b7ba6)
- **调用入口** `GET /claim-requests/{claimRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-b618e78a-8544-5287-9d8b--d35e7ec5af90ac2eed696ad567b7ee33e72455acf830e3e11fecc5fd1b5ebc3f)
- **关联验收** [690 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-5707779911dcc53245a1021d1ee756eef4db4304b4149ffdc92bfb8e84ebb183"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-b618e78a-8544-5287-9d8b--d35e7ec5af90ac2eed696ad567b7ee33e72455acf830e3e11fecc5fd1b5ebc3f.json)

- **先完成** [Implement 读取资源详情](#implementation-task-f221129c3c8f55935c9ee10751d67d940af07c14286928baf8afb414b96ae43e)
- **调用入口** `GET /claim-requests/{claimRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-b618e78a-8544-5287-9d8b--d35e7ec5af90ac2eed696ad567b7ee33e72455acf830e3e11fecc5fd1b5ebc3f)
- **完成判据** [690 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 48 批

### 前端对接

<a id="implementation-task-6555280d2ad888fb3dd818b5b4b985997e0f5400ca7cafe46ef6ca823d7b9d57"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-d44bf37a-5f65-5196-84f7--826a917d8ef42174635bef6772c2aa8cc27179bfcef1b6c5af04cfc2a1de5a17.json)

- **先完成** [Implement client interactions for 发起药费缴费单，开启一个有截止时间的履约窗口](#implementation-task-4367c5430e0dfc889bec463177a9f2c64ad2739402555cfca847ce369eae0b54)
- **调用入口** `GET /drug-fee-requests/{drugFeeRequestId}`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1#get-14`](interactions.md#cap-read-route-read-d44bf37a-5f65-5196-84f7--826a917d8ef42174635bef6772c2aa8cc27179bfcef1b6c5af04cfc2a1de5a17--interaction-6557ae7f7c72aa3f5e571e0efbd3d6c2488d8938709a7dc135345cd1614133e9--330239b36b65e02d4ee377f24cf57619c800932ec655133f0846be1e45c6bd6c) · [`read.context-outpatient-cc16fb38cdf1#get-13`](interactions.md#cap-read-route-read-d44bf37a-5f65-5196-84f7--826a917d8ef42174635bef6772c2aa8cc27179bfcef1b6c5af04cfc2a1de5a17--interaction-e9fe336d7226ea588f893e588e8c7d0dc01ef5faf07d32072394ad61b3f8ea74--9e5438ac107d333b79b62308d542c37424eeb3234166d093103fcc2259831735)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-fff3dafc78e91d0c7d093dbfac35fb6bf7d5a277ef547f6f356dcf5254dceeff"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-d44bf37a-5f65-5196-84f7--826a917d8ef42174635bef6772c2aa8cc27179bfcef1b6c5af04cfc2a1de5a17.json)

- **先完成** [Implement 登记药费回执](#implementation-task-53da1cec0a3a244be0419aa4c7f8aa35c3ed5bc20f29ce09e35e109df46dbff3) · [Implement 发起药费缴费单，开启一个有截止时间的履约窗口](#implementation-task-6d643bcfc523543d08870a5e442cf211f3876cc38cb415e21e310a158ebad7ff)
- **调用入口** `GET /drug-fee-requests/{drugFeeRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-d44bf37a-5f65-5196-84f7--826a917d8ef42174635bef6772c2aa8cc27179bfcef1b6c5af04cfc2a1de5a17)
- **关联验收** [363 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-86778286d13db8b4a7c3762c9e301b391793f32e38d26b9d60c83ae9e2e750e4"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-d44bf37a-5f65-5196-84f7--826a917d8ef42174635bef6772c2aa8cc27179bfcef1b6c5af04cfc2a1de5a17.json)

- **先完成** [Implement 读取资源详情](#implementation-task-fff3dafc78e91d0c7d093dbfac35fb6bf7d5a277ef547f6f356dcf5254dceeff)
- **调用入口** `GET /drug-fee-requests/{drugFeeRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-d44bf37a-5f65-5196-84f7--826a917d8ef42174635bef6772c2aa8cc27179bfcef1b6c5af04cfc2a1de5a17)
- **完成判据** [363 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 49 批

### 前端对接

<a id="implementation-task-d4c82239b2719739d90befad32b99d5aaf962d4232ee6022205a976c2734d72f"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-edaeb375-58a5-5a94-82d2--d1db0e0638642355dee737a321030d55f8626ee4341b5d26917660bd18460339.json)

- **先完成** [Implement client interactions for 登记医保结算回执](#implementation-task-10159bd7abd2dd364faeb7b0eb95242d6215e936bc0c86d93d8a6ef554d24763)
- **调用入口** `GET /claim-confirmations/{claimConfirmationId}`
- **业务场景** [`read.context-insurance-e2067c39a564#get-5`](interactions.md#cap-read-route-read-edaeb375-58a5-5a94-82d2--d1db0e0638642355dee737a321030d55f8626ee4341b5d26917660bd18460339--interaction-0126076edfd3c78fda91cbcf239791e294d3bc056671758ef3ff0330f512abe8--31275f4b9800cf4b97ed606a9a2f305c3907b76d9ea14188a2dc503c93b02768) · [`read.context-insurance-e2067c39a564#get-6`](interactions.md#cap-read-route-read-edaeb375-58a5-5a94-82d2--d1db0e0638642355dee737a321030d55f8626ee4341b5d26917660bd18460339--interaction-20c16f8f3f978678b13fa0823dc4b43099f036d6bd4907f097396e398c4d2321--3955895253bea50269f8db7d5190eb26d7c2e65e848b0c36f68a1cab54774d08)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-7e88c7301b90d95514f9bf544ac1e0be699aac1e73870605cae456e4e00ca4c1"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-edaeb375-58a5-5a94-82d2--d1db0e0638642355dee737a321030d55f8626ee4341b5d26917660bd18460339.json)

- **先完成** [Implement 登记医保结算回执](#implementation-task-af631d99319a8b4199068e74669396b582eacca4c6a1fde1daf90d3f7076943d)
- **调用入口** `GET /claim-confirmations/{claimConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-edaeb375-58a5-5a94-82d2--d1db0e0638642355dee737a321030d55f8626ee4341b5d26917660bd18460339)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-47971598d7425cc4cd55434ef9095601bd5d66ac9ea1586e9716f9d288872a50"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-edaeb375-58a5-5a94-82d2--d1db0e0638642355dee737a321030d55f8626ee4341b5d26917660bd18460339.json)

- **先完成** [Implement 读取资源详情](#implementation-task-7e88c7301b90d95514f9bf544ac1e0be699aac1e73870605cae456e4e00ca4c1)
- **调用入口** `GET /claim-confirmations/{claimConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-edaeb375-58a5-5a94-82d2--d1db0e0638642355dee737a321030d55f8626ee4341b5d26917660bd18460339)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 50 批

### 前端对接

<a id="implementation-task-2ea7c1e4d69087736c25641282d4741b89020ea03a44984977f60b1836fb6d5f"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-efcefaf8-4957-5183-9db4--c357678235a03247842033bc3acaa3d961e933a4134fefbbaeb1ea10b1de64aa.json)

- **先完成** [Implement client interactions for 发起个人缴费单，开启一个有截止时间的履约窗口](#implementation-task-d21ff70c9190cf954498c76fbaddf63796ba9ff639b9792e1d77dfe475118ce5)
- **调用入口** `GET /copay-requests/{copayRequestId}`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-26`](interactions.md#cap-read-route-read-efcefaf8-4957-5183-9db4--c357678235a03247842033bc3acaa3d961e933a4134fefbbaeb1ea10b1de64aa--interaction-2193e2774401efb38542abea5a387e26950a5446ddfedb6332ac93529947a563--c4a1518546a85491a16d2007231b0ce7d096604153114911942648023e55c9cc) · [`read.context-pharmacy-e2067c39a564#get-25`](interactions.md#cap-read-route-read-efcefaf8-4957-5183-9db4--c357678235a03247842033bc3acaa3d961e933a4134fefbbaeb1ea10b1de64aa--interaction-6592bbc0610a7b25c3bd63b68447ce5f9819f210a6288b6fd2ba7ff7b51e988d--7327bf6878fedffd429d75b25792edebc038657ad5a128c70805ef2e02f7c390)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-3746d3ec557227cb7051ee432b8c0869efd9a31d065044c04532e3985df74c4e"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-efcefaf8-4957-5183-9db4--c357678235a03247842033bc3acaa3d961e933a4134fefbbaeb1ea10b1de64aa.json)

- **先完成** [Implement 登记个人支付回执](#implementation-task-bf136ab676a7cdd0ad965a99906dbd678dd0d0946e1fd582c6026f32bf8ff2af) · [Implement 发起个人缴费单，开启一个有截止时间的履约窗口](#implementation-task-f8494569f4dc685c90aa2127de1324b1bacc9dc625c49f66c46910cf4462c6a8)
- **调用入口** `GET /copay-requests/{copayRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-efcefaf8-4957-5183-9db4--c357678235a03247842033bc3acaa3d961e933a4134fefbbaeb1ea10b1de64aa)
- **关联验收** [450 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-28a3ac91812b47b48f86450067656039dfeb4e3b8039c34ed40aea5f851dab7e"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-efcefaf8-4957-5183-9db4--c357678235a03247842033bc3acaa3d961e933a4134fefbbaeb1ea10b1de64aa.json)

- **先完成** [Implement 读取资源详情](#implementation-task-3746d3ec557227cb7051ee432b8c0869efd9a31d065044c04532e3985df74c4e)
- **调用入口** `GET /copay-requests/{copayRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-efcefaf8-4957-5183-9db4--c357678235a03247842033bc3acaa3d961e933a4134fefbbaeb1ea10b1de64aa)
- **完成判据** [450 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 51 批

### 前端对接

<a id="implementation-task-443b4d45c68b6b509fdf467906708e622147f3bad169545aa025ff92717226d2"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-fa530356-54a2-54c3-9a10--5d2d0887080428ab836588eae65b4310becb29b4352048c568c350b112a106c9.json)

- **先完成** [Implement client interactions for 发起到店取药申请，开启一个有截止时间的履约窗口](#implementation-task-e33fce6396d9c1551eab402d8e4e0d6663221c47a40864194ec65de79b871191)
- **调用入口** `GET /dispense-requests/{dispenseRequestId}`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-30`](interactions.md#cap-read-route-read-fa530356-54a2-54c3-9a10--5d2d0887080428ab836588eae65b4310becb29b4352048c568c350b112a106c9--interaction-56c3491ce8a6b94df2699dfb4c200a1a0c3662c1e9b50caf386a3c3c7986229c--bea0637280394b8d332196b9dba860bc496494f12dc2047842e170262806fd89) · [`read.context-pharmacy-e2067c39a564#get-29`](interactions.md#cap-read-route-read-fa530356-54a2-54c3-9a10--5d2d0887080428ab836588eae65b4310becb29b4352048c568c350b112a106c9--interaction-bf1601948be3dcd90187c39d5e5cc832260802c1d7bff5249b0379c9667fc0f4--7d4376ab87e6dab08b2aa6d9c4bb77db13f771079e5cba32a1d8002e20107b15)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-e05226760f56ac045310d83873b4915750605d73b31eb28a95b544e2856a722a"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-fa530356-54a2-54c3-9a10--5d2d0887080428ab836588eae65b4310becb29b4352048c568c350b112a106c9.json)

- **先完成** [Implement 登记药店发药回执](#implementation-task-18250b28e56237bcc10198d944dbccfbf7704f82552221d27083f70e2a1e0f05) · [Implement 发起到店取药申请，开启一个有截止时间的履约窗口](#implementation-task-7cc28654c8698f8fd3cfe724b5473a218d164a8de33b06e3b4ae1140dbe7d35f)
- **调用入口** `GET /dispense-requests/{dispenseRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-fa530356-54a2-54c3-9a10--5d2d0887080428ab836588eae65b4310becb29b4352048c568c350b112a106c9)
- **关联验收** [235 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-400a756bfba39f6669271b1ff83376f6958494d2e8c18627056236b2a12c55a9"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-fa530356-54a2-54c3-9a10--5d2d0887080428ab836588eae65b4310becb29b4352048c568c350b112a106c9.json)

- **先完成** [Implement 读取资源详情](#implementation-task-e05226760f56ac045310d83873b4915750605d73b31eb28a95b544e2856a722a)
- **调用入口** `GET /dispense-requests/{dispenseRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-fa530356-54a2-54c3-9a10--5d2d0887080428ab836588eae65b4310becb29b4352048c568c350b112a106c9)
- **完成判据** [235 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 52 批

### 前端对接

<a id="implementation-task-b1ea907aac570c97da109835b3bbbaedc0fcece211ab2d2571a8755ec7830bd4"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-ff6a2641-2020-5bf4-8ecf--7e4186f88bddb17bd250fd83a6c7de32bf90c771cbba9b28a8b2d9c820c2ce8c.json)

- **先完成** [Implement client interactions for 登记药费回执](#implementation-task-b3b56bc9782cfcbea2ec2e14fc1be50b14aabb550f1db49b63db7f0d769f585a)
- **调用入口** `GET /drug-fee-confirmations/{drugFeeConfirmationId}`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1#get-10`](interactions.md#cap-read-route-read-ff6a2641-2020-5bf4-8ecf--7e4186f88bddb17bd250fd83a6c7de32bf90c771cbba9b28a8b2d9c820c2ce8c--interaction-a59388d0e6303847c3fe81ebba2cbf8cd79a6082be02fdc335e0afe44ca3e926--63bfab57381d739fec7256f951e27345c7895cc1aaa8b14047b5362b5c69588a) · [`read.context-outpatient-cc16fb38cdf1#get-9`](interactions.md#cap-read-route-read-ff6a2641-2020-5bf4-8ecf--7e4186f88bddb17bd250fd83a6c7de32bf90c771cbba9b28a8b2d9c820c2ce8c--interaction-d3da12e0ddffaedd15c9251df593df9372d7dd6727d8510d56543d822e3bbee5--643f450ad9101afc278a4cfc53319915ce531cb4c82d41a5a5a617ff6beb7c55)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-aaa91e9a4563bb99154ebf0cd67b897e0274d1b00b05abb4a0f22ca3b76daffe"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-ff6a2641-2020-5bf4-8ecf--7e4186f88bddb17bd250fd83a6c7de32bf90c771cbba9b28a8b2d9c820c2ce8c.json)

- **先完成** [Implement 登记药费回执](#implementation-task-53da1cec0a3a244be0419aa4c7f8aa35c3ed5bc20f29ce09e35e109df46dbff3)
- **调用入口** `GET /drug-fee-confirmations/{drugFeeConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-ff6a2641-2020-5bf4-8ecf--7e4186f88bddb17bd250fd83a6c7de32bf90c771cbba9b28a8b2d9c820c2ce8c)
- **关联验收** [26 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-fcdd18876a70e12e28dc407ac7a2616b55f44023ebc70fdf4d2421588ab5d9d5"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-ff6a2641-2020-5bf4-8ecf--7e4186f88bddb17bd250fd83a6c7de32bf90c771cbba9b28a8b2d9c820c2ce8c.json)

- **先完成** [Implement 读取资源详情](#implementation-task-aaa91e9a4563bb99154ebf0cd67b897e0274d1b00b05abb4a0f22ca3b76daffe)
- **调用入口** `GET /drug-fee-confirmations/{drugFeeConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-ff6a2641-2020-5bf4-8ecf--7e4186f88bddb17bd250fd83a6c7de32bf90c771cbba9b28a8b2d9c820c2ce8c)
- **完成判据** [26 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 53 批

### 前端对接

<a id="implementation-task-88dc0ee9a2453a8189518a6f170f0956c7f8f4ed975f64d0781a5244c9e3708c"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-11ad046d-af35-58f7--15c1ba99273b7f76d525a1f41fc0e80304b70ef5685219b2685640e2f52b86e9.json)

- **先完成** [Implement client interactions for 登记检查费回执](#implementation-task-24a44f01e507b5fe583c597e0ea7a729d476ec8bf63fe7355d4df58ceaea62da) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}/exam-fee/confirmation`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-10`](interactions.md#cap-read-route-read-from-11ad046d-af35-58f7--15c1ba99273b7f76d525a1f41fc0e80304b70ef5685219b2685640e2f52b86e9--interaction-aeb6ca4ac43820cd444c640417f6ed5b3f950695d7e5f5dff55b160a2240f467--5ccfd990c4e252c775867546fc8c3834c670ff65c2fe57512c85f6e2545be25c) · [`read.context-outpatient-c2ac70644773#get-9`](interactions.md#cap-read-route-read-from-11ad046d-af35-58f7--15c1ba99273b7f76d525a1f41fc0e80304b70ef5685219b2685640e2f52b86e9--interaction-b6c1fef4d20a3473473e025740776877e6298dfc181023dcf8d37190b01ee33c--4849205bdcfcaaad80fe267b8b338c3222e140bc3354db0fdfafe89a2d493cd6)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-d3c27858866319ab101ef4461efa6793c100b43fdb9f305b3be8fba825489a33"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-11ad046d-af35-58f7--15c1ba99273b7f76d525a1f41fc0e80304b70ef5685219b2685640e2f52b86e9.json)

- **先完成** [Implement 登记检查费回执](#implementation-task-ce229c9171dfd243d1763b6feb42b84a4d0b11fd7348e9eadb3564613869a46b) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}/exam-fee/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-11ad046d-af35-58f7--15c1ba99273b7f76d525a1f41fc0e80304b70ef5685219b2685640e2f52b86e9)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-878039aecdb022405223dd1fa72453f541918cb00a23c273e188a1333c119243"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-11ad046d-af35-58f7--15c1ba99273b7f76d525a1f41fc0e80304b70ef5685219b2685640e2f52b86e9.json)

- **先完成** [Implement 读取资源详情](#implementation-task-d3c27858866319ab101ef4461efa6793c100b43fdb9f305b3be8fba825489a33)
- **调用入口** `GET /visits/{contractId}/exam-fee/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-11ad046d-af35-58f7--15c1ba99273b7f76d525a1f41fc0e80304b70ef5685219b2685640e2f52b86e9)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 54 批

### 前端对接

<a id="implementation-task-6dbd9550d03839b936cdf6834aaeeadf035742eff2c55bc290fefe08424bec93"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-4d53db4c-842c-5beb--46f5b3326fac0a954f8b6a2d62035b4b16c99675972ac1f1b9348593ad1fd342.json)

- **先完成** [Implement client interactions for 登记外配流转回执](#implementation-task-5d9ad67547c19471241d363add2afe770b82200c4af75df3fa3808905c22ffa7) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}/transfer/confirmation`
- **业务场景** [`read.context-outpatient-91c162fa6a8b#get-4`](interactions.md#cap-read-route-read-from-4d53db4c-842c-5beb--46f5b3326fac0a954f8b6a2d62035b4b16c99675972ac1f1b9348593ad1fd342--interaction-b1ba3c1791a0df08674b589713edacaf1a9a4213ad3f3ee3824194d7391e53f0--dfcd1118dcaa43488cad372c0c171f35a72566a9bf4531e43120e6f3c3f952f8) · [`read.context-outpatient-91c162fa6a8b#get-3`](interactions.md#cap-read-route-read-from-4d53db4c-842c-5beb--46f5b3326fac0a954f8b6a2d62035b4b16c99675972ac1f1b9348593ad1fd342--interaction-f40f4b6a5539393fb558be964e31a2b7d0f3207e75f482d11f3d4d69e455cf23--607aba01c156454490701e232846988ca217c6e63432a3115b8b06990a510706)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-1509499cbabc795dc55e9f4599b8b40f09958dfde78ec406e6cd48238f14a96f"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-4d53db4c-842c-5beb--46f5b3326fac0a954f8b6a2d62035b4b16c99675972ac1f1b9348593ad1fd342.json)

- **先完成** [Implement 登记外配流转回执](#implementation-task-1cecd066efda3c559dfdd3e23deae3d372a445fbc30f87f40652380503d77b35) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}/transfer/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-4d53db4c-842c-5beb--46f5b3326fac0a954f8b6a2d62035b4b16c99675972ac1f1b9348593ad1fd342)
- **关联验收** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-68799d3a84e66d097fc09a2815c31f0bcbf6066842f2431ccee3989ae8282a27"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-4d53db4c-842c-5beb--46f5b3326fac0a954f8b6a2d62035b4b16c99675972ac1f1b9348593ad1fd342.json)

- **先完成** [Implement 读取资源详情](#implementation-task-1509499cbabc795dc55e9f4599b8b40f09958dfde78ec406e6cd48238f14a96f)
- **调用入口** `GET /visits/{contractId}/transfer/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-4d53db4c-842c-5beb--46f5b3326fac0a954f8b6a2d62035b4b16c99675972ac1f1b9348593ad1fd342)
- **完成判据** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 55 批

### 前端对接

<a id="implementation-task-c9d694debf49579cef9f8f4738eba040e86c5b26a59ee4d88ec4e3e13468abc8"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-83983f5e-9983-5f49--9d1772cec71df1b0584b70c2623a55180a6ac0d57e5fd2caefb98e0e827af342.json)

- **先完成** [Implement client interactions for 登记药师审方意见](#implementation-task-bb59c519efdac2e2804ca79e33f1dd49f9adf7591250221337e34e318779ef31) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}/review/confirmation`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-13`](interactions.md#cap-read-route-read-from-83983f5e-9983-5f49--9d1772cec71df1b0584b70c2623a55180a6ac0d57e5fd2caefb98e0e827af342--interaction-77394fe287e3c8e1e6c75d164f11855b5f433397c980d5b86f01dd9e6b7f388d--3e05a8d85651ee4b1d9a2ec81f11b8d80ede1e6b31ae3290a3826f455569d1a8) · [`read.context-outpatient-c2ac70644773#get-14`](interactions.md#cap-read-route-read-from-83983f5e-9983-5f49--9d1772cec71df1b0584b70c2623a55180a6ac0d57e5fd2caefb98e0e827af342--interaction-a6d5b0a8697138b6f1e229bcfbd7c73b86a1b1d215b641250675c7ded40c35ee--9585728ddb114c50486c7b41ebc3418a212e56524bbcc0b5d93495d3ce8c22ce)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-81703b209e37a4391f277f659df7ce2eff8a546f4b9a2e2a27019336de975a89"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-83983f5e-9983-5f49--9d1772cec71df1b0584b70c2623a55180a6ac0d57e5fd2caefb98e0e827af342.json)

- **先完成** [Implement 登记药师审方意见](#implementation-task-34c694766cf35513d28a22a6e2bdd7b3b7074db53b282fc1940f736860baabe8) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}/review/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-83983f5e-9983-5f49--9d1772cec71df1b0584b70c2623a55180a6ac0d57e5fd2caefb98e0e827af342)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-255083e788fd5b3dfb7fbafe6c1395c2bc6c70ef4bfbe48ea065caad619baf89"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-83983f5e-9983-5f49--9d1772cec71df1b0584b70c2623a55180a6ac0d57e5fd2caefb98e0e827af342.json)

- **先完成** [Implement 读取资源详情](#implementation-task-81703b209e37a4391f277f659df7ce2eff8a546f4b9a2e2a27019336de975a89)
- **调用入口** `GET /visits/{contractId}/review/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-83983f5e-9983-5f49--9d1772cec71df1b0584b70c2623a55180a6ac0d57e5fd2caefb98e0e827af342)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 56 批

### 前端对接

<a id="implementation-task-10ded3551db4a8d65be68770cf1c227e7451b9d5d390e5055628a1d9b37c22e6"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-8558c132-e012-579a--00fdeea8b4e79d55dd59937cd9b742bd1e1a0f80194ed4cca7b4a68780de9817.json)

- **先完成** [Implement client interactions for 登记药品出库单](#implementation-task-98166e7ab8c74c1bf4b32678b3bb3671be42abd2bd4b8dc038bb8121938f3d0c) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}/pickup/confirmation`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1#get-8`](interactions.md#cap-read-route-read-from-8558c132-e012-579a--00fdeea8b4e79d55dd59937cd9b742bd1e1a0f80194ed4cca7b4a68780de9817--interaction-a962eb9c1b1f7ef0ccc18bdffa6d49526dce283779f76d52f5d455711afdc221--396b66e0ea9043e447bfab72c75a61ed6c9f61510cd198ad821093a3f323b105) · [`read.context-outpatient-cc16fb38cdf1#get-7`](interactions.md#cap-read-route-read-from-8558c132-e012-579a--00fdeea8b4e79d55dd59937cd9b742bd1e1a0f80194ed4cca7b4a68780de9817--interaction-f9513a5a2e5ea5bb8f9186fa0da9f180a7600154216bf9bb0953a3a7b0c411be--26744c09828dbf9cd03c2ace30f7537e021239fd6cc6e12fae67587e98bd4682)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-90b963375730af5948fd357aa17205d48a3d12dce6c61bfaba783be5ccad15ac"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-8558c132-e012-579a--00fdeea8b4e79d55dd59937cd9b742bd1e1a0f80194ed4cca7b4a68780de9817.json)

- **先完成** [Implement 登记药品出库单](#implementation-task-2168ad46fb6c2dd481327f0424f30fd7cf0d4e95f1bd2d26e3d3c79919dcfcfb) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}/pickup/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8558c132-e012-579a--00fdeea8b4e79d55dd59937cd9b742bd1e1a0f80194ed4cca7b4a68780de9817)
- **关联验收** [16 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-8b3df9470ae56a6e09a8146cbbdf740f6a71503bc876d071d1da5000bf9f1a65"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-8558c132-e012-579a--00fdeea8b4e79d55dd59937cd9b742bd1e1a0f80194ed4cca7b4a68780de9817.json)

- **先完成** [Implement 读取资源详情](#implementation-task-90b963375730af5948fd357aa17205d48a3d12dce6c61bfaba783be5ccad15ac)
- **调用入口** `GET /visits/{contractId}/pickup/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8558c132-e012-579a--00fdeea8b4e79d55dd59937cd9b742bd1e1a0f80194ed4cca7b4a68780de9817)
- **完成判据** [16 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 57 批

### 前端对接

<a id="implementation-task-a45b6bceb293374472ad735d39a6f7b6587a7c229b5299d433d37dd24a9d8424"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-8848b62d-8f84-5843--eba7657de0f5d31aaa2d293974447cc142eb1bd8a37d07ae83367a34a81835e0.json)

- **先完成** [Implement client interactions for 签署外配购药单，双方权责自此成立](#implementation-task-333d6254df83f52e7cde71d683af7ac352d2dd369ba374b9cba6a157949af30c)
- **调用入口** `GET /purchases/{contractId}/verification/confirmation`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-16`](interactions.md#cap-read-route-read-from-8848b62d-8f84-5843--eba7657de0f5d31aaa2d293974447cc142eb1bd8a37d07ae83367a34a81835e0--interaction-ba76c57f28b12701e66ee96c317c6a4b78ac1385404817c97825d3b878324f03--2da9566ba64d060cf29cec2b8e4e83835657d7a8c6bf2f7a0ba760a0d900a7da) · [`read.context-pharmacy-e2067c39a564#get-15`](interactions.md#cap-read-route-read-from-8848b62d-8f84-5843--eba7657de0f5d31aaa2d293974447cc142eb1bd8a37d07ae83367a34a81835e0--interaction-cb08406e6193bffdee7ad0fadfd5919ed55693612559d8ca147276d7a3029a82--b724bf7ab4c6c41af16278961d5587f1585b483f71fe482c72508dc68b3c3f28)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-a9fa333f443a8e4f22c3f5e974a5ae48097c9b458dd654e9fc7a60f7cb76df4d"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-8848b62d-8f84-5843--eba7657de0f5d31aaa2d293974447cc142eb1bd8a37d07ae83367a34a81835e0.json)

- **先完成** [Implement 签署外配购药单，双方权责自此成立](#implementation-task-ceb816188077bb5acac67f7cb8e2289aa23e22e64af4172c7c933e5137e0753d)
- **调用入口** `GET /purchases/{contractId}/verification/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8848b62d-8f84-5843--eba7657de0f5d31aaa2d293974447cc142eb1bd8a37d07ae83367a34a81835e0)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-d618b7144a6e6a48624483222c2ae68520c2b50b965dde10d1319a954944e138"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-8848b62d-8f84-5843--eba7657de0f5d31aaa2d293974447cc142eb1bd8a37d07ae83367a34a81835e0.json)

- **先完成** [Implement 读取资源详情](#implementation-task-a9fa333f443a8e4f22c3f5e974a5ae48097c9b458dd654e9fc7a60f7cb76df4d)
- **调用入口** `GET /purchases/{contractId}/verification/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8848b62d-8f84-5843--eba7657de0f5d31aaa2d293974447cc142eb1bd8a37d07ae83367a34a81835e0)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 58 批

### 前端对接

<a id="implementation-task-8c36419f19c1283c4ddda8726bbaf6e5267a658add7a4d2fa498e43833ccfb73"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-8d82a66c-2600-5c79--cb16c7c2c8ae3b9cd3e53551d793fb10d71852e6b0f77598633f703e6ac13961.json)

- **先完成** [Implement client interactions for 登记检查报告](#implementation-task-62c6f8bb0f33d14ecec99948ecf0ca2a4dc5d4c99c9519e21513836b0b554964) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}/exam/confirmation`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-11`](interactions.md#cap-read-route-read-from-8d82a66c-2600-5c79--cb16c7c2c8ae3b9cd3e53551d793fb10d71852e6b0f77598633f703e6ac13961--interaction-f0e4c62af84c37f38eb5e140c293f10fcf73b76f43934f0abc3924d9b29463ab--5733e2e102d83ffee6c19437e3df84e64b00924d0ef8d2b9c13122cac9b0abc0) · [`read.context-outpatient-c2ac70644773#get-12`](interactions.md#cap-read-route-read-from-8d82a66c-2600-5c79--cb16c7c2c8ae3b9cd3e53551d793fb10d71852e6b0f77598633f703e6ac13961--interaction-f66f484dc1e0198969eb2e7ef4cd0943cb596ceba1993b6071ecc95f71ebce3a--a156513f154263c97be8b590d8bc9b6231773e37e5aeadd92c578d11acd9cf2a)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-7d56e3d2406881a6732e71bf21eab7c559b2a754c46f63b0d8ae24a09b54d693"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-8d82a66c-2600-5c79--cb16c7c2c8ae3b9cd3e53551d793fb10d71852e6b0f77598633f703e6ac13961.json)

- **先完成** [Implement 登记检查报告](#implementation-task-58a388294938109c311050c37c9f277dbc9d9abc4154ed814b95ba2274f555b8) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}/exam/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8d82a66c-2600-5c79--cb16c7c2c8ae3b9cd3e53551d793fb10d71852e6b0f77598633f703e6ac13961)
- **关联验收** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-f35623efffaa8ee4418030812a3dd03420d15b5d68484ab85f4d9004733d4674"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-8d82a66c-2600-5c79--cb16c7c2c8ae3b9cd3e53551d793fb10d71852e6b0f77598633f703e6ac13961.json)

- **先完成** [Implement 读取资源详情](#implementation-task-7d56e3d2406881a6732e71bf21eab7c559b2a754c46f63b0d8ae24a09b54d693)
- **调用入口** `GET /visits/{contractId}/exam/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8d82a66c-2600-5c79--cb16c7c2c8ae3b9cd3e53551d793fb10d71852e6b0f77598633f703e6ac13961)
- **完成判据** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 59 批

### 前端对接

<a id="implementation-task-0774e7f4ad91c8bdfb0f28a027a03b81034bc924ca624684d23e49f31a59fdee"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--25f6540714c5bb95e65e0ce7c76877f50ccb62e680c31e9d53094544d03ee551.json)

- **先完成** [Implement client interactions for 发起检查申请，开启一个有截止时间的履约窗口](#implementation-task-a48829e4c7e5292ad5dd3eebe51dae7433cb0ce83028723c6fdc46121a7b1059) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}/exam`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-3`](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--25f6540714c5bb95e65e0ce7c76877f50ccb62e680c31e9d53094544d03ee551--interaction-9f8b23139a02c84fd1d287cb959c50d347f20e1df6737f50b20fba3d63180c82--b4faa7e9ec6760c700a7715c48cce48d0f4434738cb11f95174e92688f3fc86f) · [`read.context-outpatient-c2ac70644773#get-4`](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--25f6540714c5bb95e65e0ce7c76877f50ccb62e680c31e9d53094544d03ee551--interaction-d10878e3f5d558b8cbaae46e9b970b09d84813f291d1d305a7d80a219344eb97--7580f46ab305233ffe3c162321d1f254e66888cef8f127c355f35f98ae8a7325)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-bc418481bf3fd608bfc44d66bb59097f9f70c4e661dea0b1772b47672a01b7f1"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--25f6540714c5bb95e65e0ce7c76877f50ccb62e680c31e9d53094544d03ee551.json)

- **先完成** [Implement 发起检查申请，开启一个有截止时间的履约窗口](#implementation-task-aab506058af85e0028727c8d24f445bfab8635040a6941861ac50cbb44c6b1fa) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}/exam`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--25f6540714c5bb95e65e0ce7c76877f50ccb62e680c31e9d53094544d03ee551)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-fd48f3a8b368d753d8b08d47c1b4e0da5f13025599445eb614fee13fd7959984"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--25f6540714c5bb95e65e0ce7c76877f50ccb62e680c31e9d53094544d03ee551.json)

- **先完成** [Implement 读取资源详情](#implementation-task-bc418481bf3fd608bfc44d66bb59097f9f70c4e661dea0b1772b47672a01b7f1)
- **调用入口** `GET /visits/{contractId}/exam`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--25f6540714c5bb95e65e0ce7c76877f50ccb62e680c31e9d53094544d03ee551)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 60 批

### 前端对接

<a id="implementation-task-0823ac8b118c706a620172ff98ebacbe0bbde19ce87de42092657d4324eb47b4"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--289c56677a828ac00a437faf253ba6e3f1b74b0eb922040c6ed4996fad33bfe2.json)

- **先完成** [Implement client interactions for 发起处方外配申请，开启一个有截止时间的履约窗口](#implementation-task-f2731f02c7da739fd83ff01c8b672ac720f9fe5d326e890a9a1023b109dd6f0b) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}/transfer`
- **业务场景** [`read.context-outpatient-91c162fa6a8b#get-2`](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--289c56677a828ac00a437faf253ba6e3f1b74b0eb922040c6ed4996fad33bfe2--interaction-c16889098b9cbf192a79f62b405d6df4ba7513a937f415d175857836fc6ae8b7--2ca1c9ac5d6a2ec5de98c272ef73449a5b9a0efc3dba7f040c7930d095363bfd) · [`read.context-outpatient-91c162fa6a8b#get-1`](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--289c56677a828ac00a437faf253ba6e3f1b74b0eb922040c6ed4996fad33bfe2--interaction-cba83ab3c16d08ee4fa5bf4580609b3b0c3d162b02d1d317bec7c9a5e78aacd7--95f72021077baaa91dbd0f82925da29d6da00f99e23e8a6a6e51c3549c166fd3)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-283feb7b693b66a0dbd019fa68ff138b4fb7e5228b75b8c225f99668bd5342fc"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--289c56677a828ac00a437faf253ba6e3f1b74b0eb922040c6ed4996fad33bfe2.json)

- **先完成** [Implement 发起处方外配申请，开启一个有截止时间的履约窗口](#implementation-task-ef9f0755e1863bf36f6c65e994c2377213e896199b8c3de7b71b10b3fb854032) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}/transfer`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--289c56677a828ac00a437faf253ba6e3f1b74b0eb922040c6ed4996fad33bfe2)
- **关联验收** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-21c1e0b1a2f96de7041141d64c9ec0c5611423d221a50855f4b6d496c30c4fa8"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--289c56677a828ac00a437faf253ba6e3f1b74b0eb922040c6ed4996fad33bfe2.json)

- **先完成** [Implement 读取资源详情](#implementation-task-283feb7b693b66a0dbd019fa68ff138b4fb7e5228b75b8c225f99668bd5342fc)
- **调用入口** `GET /visits/{contractId}/transfer`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--289c56677a828ac00a437faf253ba6e3f1b74b0eb922040c6ed4996fad33bfe2)
- **完成判据** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 61 批

### 前端对接

<a id="implementation-task-34e803b925fc2f94d8408e353d7b1d32877f9fa008c9e474ab4b9ba349857df7"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--2d3abd61c2b78bb230f937e4b516d8ff299a6403162cfe7542f5deff820cf9df.json)

- **先完成** [Implement client interactions for 发起处方送审单，开启一个有截止时间的履约窗口](#implementation-task-1baf2506b4eb87c15e82b2ca3f1f1688252d247f6ca8f4b097bedcf08d90b32e) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}/review`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-8`](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--2d3abd61c2b78bb230f937e4b516d8ff299a6403162cfe7542f5deff820cf9df--interaction-3a425da12ec015928060a43dc86d52cca53199e30c88d0a44ecc980574aa73b3--e0b1eead95dff7d181f7a90c876d4d95f449b988bb653b7a773033034ffe593a) · [`read.context-outpatient-c2ac70644773#get-7`](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--2d3abd61c2b78bb230f937e4b516d8ff299a6403162cfe7542f5deff820cf9df--interaction-410c6deef7b4cd54582a96db371582c8a7b76ceedd7cb4f6b57a7fe1875ca978--831af7a293d539ba9e9afa80dc81cd6bcbf5a9893fa3f9106e1f01ec0e46a9a8)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-9ccd6506616a20fbfb57691a1edaea4f429d2603df4e6d2b5f107fc81194f97d"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--2d3abd61c2b78bb230f937e4b516d8ff299a6403162cfe7542f5deff820cf9df.json)

- **先完成** [Implement 发起处方送审单，开启一个有截止时间的履约窗口](#implementation-task-7a122a07e08630d180c904bc56ded52431df97bf4aca4431e349cfaa5ff67d6a) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}/review`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--2d3abd61c2b78bb230f937e4b516d8ff299a6403162cfe7542f5deff820cf9df)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-712bcfdc4a77e2011d2458f5cd47b8e4153e2fc737e47aaae669b82479bce3df"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--2d3abd61c2b78bb230f937e4b516d8ff299a6403162cfe7542f5deff820cf9df.json)

- **先完成** [Implement 读取资源详情](#implementation-task-9ccd6506616a20fbfb57691a1edaea4f429d2603df4e6d2b5f107fc81194f97d)
- **调用入口** `GET /visits/{contractId}/review`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--2d3abd61c2b78bb230f937e4b516d8ff299a6403162cfe7542f5deff820cf9df)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 62 批

### 前端对接

<a id="implementation-task-fba2f5f63b57f93407df563e449597489386f96bf10b0239e9dbb07fa6aedb64"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--3781dde3141e4678dddb0bbaf84ec4fa071e2f85a66be51683edaaac12339bb6.json)

- **先完成** [Implement client interactions for 发起药费缴费单，开启一个有截止时间的履约窗口](#implementation-task-4367c5430e0dfc889bec463177a9f2c64ad2739402555cfca847ce369eae0b54) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}/drug-fee`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1#get-2`](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--3781dde3141e4678dddb0bbaf84ec4fa071e2f85a66be51683edaaac12339bb6--interaction-9840a0924d806bfcabe46d76a999bd3155c5e29a69ac7b07aaeb5ae2457855b4--7ff3c0241056a1bfd07a48e5f9ec1d494f2b66c867a2cc5c356f7e5d63b610f8) · [`read.context-outpatient-cc16fb38cdf1#get-1`](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--3781dde3141e4678dddb0bbaf84ec4fa071e2f85a66be51683edaaac12339bb6--interaction-d3b6157ecb4515d8bce7e35a2cfa7ca8cd0a0db358eb10a01f04c7cab871c641--e3d4962f78ea57e786d505dff1ee9bad156658a594e69a4d157995785ccdc0f9)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-c44bd9c7e02efc405ac5be104edb936e23963a0d0e8040e2a79138219edce6f9"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--3781dde3141e4678dddb0bbaf84ec4fa071e2f85a66be51683edaaac12339bb6.json)

- **先完成** [Implement 发起药费缴费单，开启一个有截止时间的履约窗口](#implementation-task-6d643bcfc523543d08870a5e442cf211f3876cc38cb415e21e310a158ebad7ff) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}/drug-fee`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--3781dde3141e4678dddb0bbaf84ec4fa071e2f85a66be51683edaaac12339bb6)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-3d21b45712800e894a8f56b0401abc3caae6f8794a2ad2d00793d71dfd8c2dfc"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--3781dde3141e4678dddb0bbaf84ec4fa071e2f85a66be51683edaaac12339bb6.json)

- **先完成** [Implement 读取资源详情](#implementation-task-c44bd9c7e02efc405ac5be104edb936e23963a0d0e8040e2a79138219edce6f9)
- **调用入口** `GET /visits/{contractId}/drug-fee`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--3781dde3141e4678dddb0bbaf84ec4fa071e2f85a66be51683edaaac12339bb6)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 63 批

### 前端对接

<a id="implementation-task-bc1016b5d5a2ab175517f264615e0795f4e5c1d7d9cdf055a75526fe0b31e5b6"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--5f586938d81d08bf0976256d3eb3b7180d2c93ff73fb2d0b9e4f0a5eb6dca84d.json)

- **先完成** [Implement client interactions for 发起取药申请，开启一个有截止时间的履约窗口](#implementation-task-fbe9dd9c54e66888ada3a265467245dc5b7fc6ec493e31827437b0fe77917c98) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}/pickup`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1#get-4`](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--5f586938d81d08bf0976256d3eb3b7180d2c93ff73fb2d0b9e4f0a5eb6dca84d--interaction-ab6c3ad27ae848a728994adaafe05171e3df0a28e45fa702799b71a991b19d34--62817878c360c97cc3d67868ed477b3edf151bcb646fd58f2fbce90d1b825de1) · [`read.context-outpatient-cc16fb38cdf1#get-3`](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--5f586938d81d08bf0976256d3eb3b7180d2c93ff73fb2d0b9e4f0a5eb6dca84d--interaction-ead037aca7e18a4ef0081dbaac1e0e05dfb288110d8e772a98d5becbbca459cf--27a32a9f1513bd5b3a8fe8f6f824f7c4342034382dc0924a763feb2300034808)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-099eab776e45b09cbd805c2c54445bfceeb6c1968cd3c8b99d72fad359cfc759"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--5f586938d81d08bf0976256d3eb3b7180d2c93ff73fb2d0b9e4f0a5eb6dca84d.json)

- **先完成** [Implement 发起取药申请，开启一个有截止时间的履约窗口](#implementation-task-6fc04201613e1aa0e064a225e52a86ef094eee1be4084ed022c235faaa715333) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}/pickup`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--5f586938d81d08bf0976256d3eb3b7180d2c93ff73fb2d0b9e4f0a5eb6dca84d)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-6630d2e7a1cf80f09bd8997ef4342b2e71e06cb446ac773c7c166d72eb6ef1de"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--5f586938d81d08bf0976256d3eb3b7180d2c93ff73fb2d0b9e4f0a5eb6dca84d.json)

- **先完成** [Implement 读取资源详情](#implementation-task-099eab776e45b09cbd805c2c54445bfceeb6c1968cd3c8b99d72fad359cfc759)
- **调用入口** `GET /visits/{contractId}/pickup`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--5f586938d81d08bf0976256d3eb3b7180d2c93ff73fb2d0b9e4f0a5eb6dca84d)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 64 批

### 前端对接

<a id="implementation-task-4c16c6dc202bbe9b33e6c4d34b4237ea4c380d3668f70ad37d7a8df362768188"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--ee8d882e006724bfb5a3da540c8f8120bd9c4345288f68567f63438af1d11664.json)

- **先完成** [Implement client interactions for 发起检查缴费单，开启一个有截止时间的履约窗口](#implementation-task-6312b14d52592124d5025d75f5a230e433ea4dc697c4c9bdcbbe57d3215f8aa8) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}/exam-fee`
- **业务场景** [`read.context-outpatient-c2ac70644773#get-6`](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--ee8d882e006724bfb5a3da540c8f8120bd9c4345288f68567f63438af1d11664--interaction-75a75f090607eb0a6eadc3b4defd5f8e94272bc68c411a7f3179437ac1f4251e--74355d3af6e3a4cf3d1beee513fbe8bf0921fa16e80df6472395d5304d84d706) · [`read.context-outpatient-c2ac70644773#get-5`](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--ee8d882e006724bfb5a3da540c8f8120bd9c4345288f68567f63438af1d11664--interaction-d6211880972571a47d69c851fc4ac8475f366c489c270cb536c342436bcc65bc--36925fa829beb6a9c95c22a12a9cbfa68eae9ac043db2e61bc59eec40842a9bd)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-9c1bef3dce730e514d49a0aa7238e5243e958081fe86c69c33c6616065c1f00b"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--ee8d882e006724bfb5a3da540c8f8120bd9c4345288f68567f63438af1d11664.json)

- **先完成** [Implement 发起检查缴费单，开启一个有截止时间的履约窗口](#implementation-task-9978158123caf309dc5e7fd260433356e55a094707b24a694f8a6f51ba7accd6) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}/exam-fee`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--ee8d882e006724bfb5a3da540c8f8120bd9c4345288f68567f63438af1d11664)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-67b572839e6f52152018b3947be2fc770b71f079394149434c2ebec80b33fe3f"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-8f2d282b-215b-5f20--ee8d882e006724bfb5a3da540c8f8120bd9c4345288f68567f63438af1d11664.json)

- **先完成** [Implement 读取资源详情](#implementation-task-9c1bef3dce730e514d49a0aa7238e5243e958081fe86c69c33c6616065c1f00b)
- **调用入口** `GET /visits/{contractId}/exam-fee`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-8f2d282b-215b-5f20--ee8d882e006724bfb5a3da540c8f8120bd9c4345288f68567f63438af1d11664)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 65 批

### 前端对接

<a id="implementation-task-a21f3ba76d915ecf1ce2c496db3caf9f29559d519d651e6e61ab7b9b9a5d59d8"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-b5130965-fbe9-5d5e--028f8347c68caf31f2348198171f10e8709d0ff3aa1e42113077764ac1c51a74.json)

- **先完成** [Implement client interactions for 签署外配购药单，双方权责自此成立](#implementation-task-333d6254df83f52e7cde71d683af7ac352d2dd369ba374b9cba6a157949af30c)
- **调用入口** `GET /purchases/{contractId}/coverage`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-5`](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--028f8347c68caf31f2348198171f10e8709d0ff3aa1e42113077764ac1c51a74--interaction-0c10a616cccb59686e162a4d4ef73d52dc18d4ce76a60e83b962097595eea55e--ffe6590a55054dc330d893394097b8934b73f1036efef5e2e3e9b42619da0bbd) · [`read.context-pharmacy-e2067c39a564#get-6`](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--028f8347c68caf31f2348198171f10e8709d0ff3aa1e42113077764ac1c51a74--interaction-6cb3c88d71186bfa1be5ad54ac78ef8c2732b75256eca34840d753d15020eb37--e92ba75f680d1d0c7dffc69b5ff6e114167c150d8b653e899ec90a242e373b45)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-8f64481005bd8b89b6b097f5a5071c0f6c12d15de80816570af23fcd07dc7bb7"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-b5130965-fbe9-5d5e--028f8347c68caf31f2348198171f10e8709d0ff3aa1e42113077764ac1c51a74.json)

- **先完成** [Implement 签署外配购药单，双方权责自此成立](#implementation-task-ceb816188077bb5acac67f7cb8e2289aa23e22e64af4172c7c933e5137e0753d)
- **调用入口** `GET /purchases/{contractId}/coverage`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--028f8347c68caf31f2348198171f10e8709d0ff3aa1e42113077764ac1c51a74)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-c5f41be139be7c9d4e8c5478ee20ae75dd8a68164a76456e577b66555b35d88d"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-b5130965-fbe9-5d5e--028f8347c68caf31f2348198171f10e8709d0ff3aa1e42113077764ac1c51a74.json)

- **先完成** [Implement 读取资源详情](#implementation-task-8f64481005bd8b89b6b097f5a5071c0f6c12d15de80816570af23fcd07dc7bb7)
- **调用入口** `GET /purchases/{contractId}/coverage`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--028f8347c68caf31f2348198171f10e8709d0ff3aa1e42113077764ac1c51a74)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 66 批

### 前端对接

<a id="implementation-task-e5be78385c8634c4194e1c46840b404a732f1be2be4670eb5a58c9a6adf682d3"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-b5130965-fbe9-5d5e--46d04f06d3d356bcbe8c3250f0c5602b6b4baac7354599a2a4ab9a38ba441c3b.json)

- **先完成** [Implement client interactions for 签署外配购药单，双方权责自此成立](#implementation-task-333d6254df83f52e7cde71d683af7ac352d2dd369ba374b9cba6a157949af30c)
- **调用入口** `GET /purchases/{contractId}/copay`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-4`](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--46d04f06d3d356bcbe8c3250f0c5602b6b4baac7354599a2a4ab9a38ba441c3b--interaction-752d6b40bd0f1346f9f861caca2b516c708dcf554777dca2ab720e71f265beb6--f6eb1ef83807f4e3ad3c6cc4bf7af3a79f6a188572392cf3bad5ed61f2dd8a94) · [`read.context-pharmacy-e2067c39a564#get-3`](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--46d04f06d3d356bcbe8c3250f0c5602b6b4baac7354599a2a4ab9a38ba441c3b--interaction-d3d30d8c1cf6531bd0554df925f1099e5fbef90a03c99d604bbadf93ed738d6b--3498625b01a43dd2eaa8d2ce4480f34439298df2bfff54a5853ed96c2544f2ef)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-df689dc2a1e71fa2a51c99c5ab58d1f02dcb1e940bd75466780ecae4b1e1c653"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-b5130965-fbe9-5d5e--46d04f06d3d356bcbe8c3250f0c5602b6b4baac7354599a2a4ab9a38ba441c3b.json)

- **先完成** [Implement 签署外配购药单，双方权责自此成立](#implementation-task-ceb816188077bb5acac67f7cb8e2289aa23e22e64af4172c7c933e5137e0753d)
- **调用入口** `GET /purchases/{contractId}/copay`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--46d04f06d3d356bcbe8c3250f0c5602b6b4baac7354599a2a4ab9a38ba441c3b)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-aed4e1e9daa5fb9cb829764a21a64b02ee3cd8a100918fb8058ec0a33f608763"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-b5130965-fbe9-5d5e--46d04f06d3d356bcbe8c3250f0c5602b6b4baac7354599a2a4ab9a38ba441c3b.json)

- **先完成** [Implement 读取资源详情](#implementation-task-df689dc2a1e71fa2a51c99c5ab58d1f02dcb1e940bd75466780ecae4b1e1c653)
- **调用入口** `GET /purchases/{contractId}/copay`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--46d04f06d3d356bcbe8c3250f0c5602b6b4baac7354599a2a4ab9a38ba441c3b)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 67 批

### 前端对接

<a id="implementation-task-d70b504877716c7febd18c6de9dea0138e9741f2382a74a117053e791718b22f"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-b5130965-fbe9-5d5e--6f40ddb76474fa489002bd79c6d541fa9db259f44082c63ea2b317359599da86.json)

- **先完成** [Implement client interactions for 签署外配购药单，双方权责自此成立](#implementation-task-333d6254df83f52e7cde71d683af7ac352d2dd369ba374b9cba6a157949af30c)
- **调用入口** `GET /purchases/{contractId}/verification`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-10`](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--6f40ddb76474fa489002bd79c6d541fa9db259f44082c63ea2b317359599da86--interaction-19173903e2457cfb8f02af5bbeefbba4853b71d73d0f44fa2ee462f8408c595b--668509222fc984b69902db645e3cbd731c6ef91f390b6c0d157ec3d660f9ac5c) · [`read.context-pharmacy-e2067c39a564#get-9`](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--6f40ddb76474fa489002bd79c6d541fa9db259f44082c63ea2b317359599da86--interaction-81ede5b34d0ed28cf29e333243f775a4a0bf4d7d576066bf894f7629bcdc3227--c2a7b115128244acc2a9cd793d6aa600c261b6728ded6fe59e3cfc69de0af32a)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-2c721908691ca1a47cf2dccb6eb20ef8eaf6f5bca266afc18e8a3eb449390b05"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-b5130965-fbe9-5d5e--6f40ddb76474fa489002bd79c6d541fa9db259f44082c63ea2b317359599da86.json)

- **先完成** [Implement 签署外配购药单，双方权责自此成立](#implementation-task-ceb816188077bb5acac67f7cb8e2289aa23e22e64af4172c7c933e5137e0753d)
- **调用入口** `GET /purchases/{contractId}/verification`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--6f40ddb76474fa489002bd79c6d541fa9db259f44082c63ea2b317359599da86)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-789514418c8e65c29cddc1edd78c34a9b793933bfec70f8ce148b0e926b329b5"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-b5130965-fbe9-5d5e--6f40ddb76474fa489002bd79c6d541fa9db259f44082c63ea2b317359599da86.json)

- **先完成** [Implement 读取资源详情](#implementation-task-2c721908691ca1a47cf2dccb6eb20ef8eaf6f5bca266afc18e8a3eb449390b05)
- **调用入口** `GET /purchases/{contractId}/verification`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--6f40ddb76474fa489002bd79c6d541fa9db259f44082c63ea2b317359599da86)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 68 批

### 前端对接

<a id="implementation-task-92477fcdae26a6679e727804af45c70ae492a4fabf556a6675f276047ceb83cb"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-b5130965-fbe9-5d5e--c758f4ebdb79cc170cb867cb900b2400a022ae05016f7167395e7b19f499716b.json)

- **先完成** [Implement client interactions for 签署外配购药单，双方权责自此成立](#implementation-task-333d6254df83f52e7cde71d683af7ac352d2dd369ba374b9cba6a157949af30c)
- **调用入口** `GET /purchases/{contractId}/dispense`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-8`](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--c758f4ebdb79cc170cb867cb900b2400a022ae05016f7167395e7b19f499716b--interaction-a6901bfcdab0d53087c0e66087b596abbf9c0c93ac77e556234c6867c3141576--5d63a2f4d13b2a2c8d545a754d7aca5187534e79fdba49b7a17af8979fe6edd6) · [`read.context-pharmacy-e2067c39a564#get-7`](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--c758f4ebdb79cc170cb867cb900b2400a022ae05016f7167395e7b19f499716b--interaction-de0a10489e236213b1613fca3bfae44257ab058525eabd38d64381fe7fb48b2b--7e66d9d5ff013bee031387c9671d1a9e91a8b8f908112a16c3296454c20ccb70)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-48aa406378088cbd1aacc2da3e9f5c48c7db4dd3c3d02669a6a932e7f454cf5b"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-b5130965-fbe9-5d5e--c758f4ebdb79cc170cb867cb900b2400a022ae05016f7167395e7b19f499716b.json)

- **先完成** [Implement 签署外配购药单，双方权责自此成立](#implementation-task-ceb816188077bb5acac67f7cb8e2289aa23e22e64af4172c7c933e5137e0753d)
- **调用入口** `GET /purchases/{contractId}/dispense`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--c758f4ebdb79cc170cb867cb900b2400a022ae05016f7167395e7b19f499716b)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-39966dd6db51405f170b10e7ec8d08457ea82fcfb74a93b3b0967ea9d87222c4"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-b5130965-fbe9-5d5e--c758f4ebdb79cc170cb867cb900b2400a022ae05016f7167395e7b19f499716b.json)

- **先完成** [Implement 读取资源详情](#implementation-task-48aa406378088cbd1aacc2da3e9f5c48c7db4dd3c3d02669a6a932e7f454cf5b)
- **调用入口** `GET /purchases/{contractId}/dispense`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-b5130965-fbe9-5d5e--c758f4ebdb79cc170cb867cb900b2400a022ae05016f7167395e7b19f499716b)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 69 批

### 前端对接

<a id="implementation-task-8087538deac5cd529fbd37a249666db2447e37f4c29c7cd59f2893a760e99d29"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-b618e78a-8544-5287--dc858f8735cf63c42622b289553f38cfda1025fa97047021d5c16cac2b4bf69d.json)

- **先完成** [Implement client interactions for 发起医保费用申报，开启一个有截止时间的履约窗口](#implementation-task-0d7ec630d1e5e9661809b55d868519b42d547511df55d534b6962e7f12231a04)
- **调用入口** `GET /claim-requests/{claimRequestId}/confirmation`
- **业务场景** [`read.context-insurance-e2067c39a564#get-4`](interactions.md#cap-read-route-read-from-b618e78a-8544-5287--dc858f8735cf63c42622b289553f38cfda1025fa97047021d5c16cac2b4bf69d--interaction-1aaec7f36347dcde04bd2c201ff62e3f7ca6be97166d5affb35f58e2f659671a--dee33c31a06a595109b732dcd3f6e184fcfeba974fa14acc31dbbe828753bbf4) · [`read.context-insurance-e2067c39a564#get-3`](interactions.md#cap-read-route-read-from-b618e78a-8544-5287--dc858f8735cf63c42622b289553f38cfda1025fa97047021d5c16cac2b4bf69d--interaction-8fb56f17363f87a24ae018e9c1f046f1f8bea29e0a16decc162ee1fe56cdbb33--cd666d32868b1448067ca4d00350e48937f46317c918ebe364124be6067881d2)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-5cb7735068f8aa9ae2c9515e9b5f7d506aa8654ffe42486a3c8c961e8b8c0e47"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-b618e78a-8544-5287--dc858f8735cf63c42622b289553f38cfda1025fa97047021d5c16cac2b4bf69d.json)

- **先完成** [Implement 发起医保费用申报，开启一个有截止时间的履约窗口](#implementation-task-8bf9645354626f0016198ad10d99926122ce6455ee0481179affe6ae600b7ba6)
- **调用入口** `GET /claim-requests/{claimRequestId}/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-b618e78a-8544-5287--dc858f8735cf63c42622b289553f38cfda1025fa97047021d5c16cac2b4bf69d)
- **关联验收** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-6656ac3aefc4b8a25a0ab5cdbf29c2feee3cf1832c45de87fcfcb9446c58d949"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-b618e78a-8544-5287--dc858f8735cf63c42622b289553f38cfda1025fa97047021d5c16cac2b4bf69d.json)

- **先完成** [Implement 读取资源详情](#implementation-task-5cb7735068f8aa9ae2c9515e9b5f7d506aa8654ffe42486a3c8c961e8b8c0e47)
- **调用入口** `GET /claim-requests/{claimRequestId}/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-b618e78a-8544-5287--dc858f8735cf63c42622b289553f38cfda1025fa97047021d5c16cac2b4bf69d)
- **完成判据** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 70 批

### 前端对接

<a id="implementation-task-241306bc618a07b79d52a07abc2615853e0339e7ea646be76bc43e0254a2cf03"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-d44bf37a-5f65-5196--9083369636a4c3c0605be1450426476817ab5403c9e92efb05ada4b29ee1c005.json)

- **先完成** [Implement client interactions for 登记药费回执](#implementation-task-b3b56bc9782cfcbea2ec2e14fc1be50b14aabb550f1db49b63db7f0d769f585a) · [Implement client interactions for 签署门诊挂号单，双方权责自此成立](#implementation-task-5499c34efdb043ccf3e1ed821efca38aa6e88c3f9f422c65b4ea41da282739b8)
- **调用入口** `GET /visits/{contractId}/drug-fee/confirmation`
- **业务场景** [`read.context-outpatient-cc16fb38cdf1#get-6`](interactions.md#cap-read-route-read-from-d44bf37a-5f65-5196--9083369636a4c3c0605be1450426476817ab5403c9e92efb05ada4b29ee1c005--interaction-11adf133eb9eca4ff07b17af81874aede29bb820753e7a22f840a34095929782--233330e6388352ef8c7e59c672ce098c4cef8d4fdd56235a85fed2a1c0dd38e3) · [`read.context-outpatient-cc16fb38cdf1#get-5`](interactions.md#cap-read-route-read-from-d44bf37a-5f65-5196--9083369636a4c3c0605be1450426476817ab5403c9e92efb05ada4b29ee1c005--interaction-24aff475a19f587272388c8653828bbe8c674c6de00e48b833e46b7efdb67d02--91061dfd030ea23cc8c1e400a13f8edb9de4b3e3285d086872d1ea0a335213f4)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-a7af0cabce66aa3193758107f08d2524157dcca06328e181e5866c843c0c03ef"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-d44bf37a-5f65-5196--9083369636a4c3c0605be1450426476817ab5403c9e92efb05ada4b29ee1c005.json)

- **先完成** [Implement 登记药费回执](#implementation-task-53da1cec0a3a244be0419aa4c7f8aa35c3ed5bc20f29ce09e35e109df46dbff3) · [Implement 签署门诊挂号单，双方权责自此成立](#implementation-task-c0826b339da03550f0b54324adeb03cf2c99a731bd86672db8a5eb9163c02407)
- **调用入口** `GET /visits/{contractId}/drug-fee/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-d44bf37a-5f65-5196--9083369636a4c3c0605be1450426476817ab5403c9e92efb05ada4b29ee1c005)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-0f64e752c5dbc7bf515c6ec9e0e88870639c80bab6a4dfb24dc916e953f5d220"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-d44bf37a-5f65-5196--9083369636a4c3c0605be1450426476817ab5403c9e92efb05ada4b29ee1c005.json)

- **先完成** [Implement 读取资源详情](#implementation-task-a7af0cabce66aa3193758107f08d2524157dcca06328e181e5866c843c0c03ef)
- **调用入口** `GET /visits/{contractId}/drug-fee/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-d44bf37a-5f65-5196--9083369636a4c3c0605be1450426476817ab5403c9e92efb05ada4b29ee1c005)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 71 批

### 前端对接

<a id="implementation-task-1d048371630bd66bb0eef58ab9ff970554ce326ecc85ad49e98ef75aec68e253"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-efcefaf8-4957-5183--0cd20850208e1935f2214d7270d2992048aa2ff16a34885a32e5794efab91daf.json)

- **先完成** [Implement client interactions for 签署外配购药单，双方权责自此成立](#implementation-task-333d6254df83f52e7cde71d683af7ac352d2dd369ba374b9cba6a157949af30c)
- **调用入口** `GET /purchases/{contractId}/copay/confirmation`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-11`](interactions.md#cap-read-route-read-from-efcefaf8-4957-5183--0cd20850208e1935f2214d7270d2992048aa2ff16a34885a32e5794efab91daf--interaction-cba06e977692341c565f17821850cf4f90083c1bcb2bdbde5308ce6b8efe3093--c510776411bb91248ee48d7bb2a1a98a45ccf21ad1ba0767f6fd81979276dbd3) · [`read.context-pharmacy-e2067c39a564#get-12`](interactions.md#cap-read-route-read-from-efcefaf8-4957-5183--0cd20850208e1935f2214d7270d2992048aa2ff16a34885a32e5794efab91daf--interaction-f2fa822d8edfb4cc6973fb86c03dd3e7f9c8ab3ee189c00fba7ebdf120283bc3--6eb8f6e49c39cfa1c7b56b4fe94ef48bdac242e6ca5badfc237388ced9093731)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-433f070c937cdeb4dda72d259d55b12b6585b78a3ca5be7559ed78b596c6eff3"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-efcefaf8-4957-5183--0cd20850208e1935f2214d7270d2992048aa2ff16a34885a32e5794efab91daf.json)

- **先完成** [Implement 签署外配购药单，双方权责自此成立](#implementation-task-ceb816188077bb5acac67f7cb8e2289aa23e22e64af4172c7c933e5137e0753d)
- **调用入口** `GET /purchases/{contractId}/copay/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-efcefaf8-4957-5183--0cd20850208e1935f2214d7270d2992048aa2ff16a34885a32e5794efab91daf)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-e48765141df1b45761035cc69b31b686b121d92a9720cfcbeb1e9c23b7054819"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-efcefaf8-4957-5183--0cd20850208e1935f2214d7270d2992048aa2ff16a34885a32e5794efab91daf.json)

- **先完成** [Implement 读取资源详情](#implementation-task-433f070c937cdeb4dda72d259d55b12b6585b78a3ca5be7559ed78b596c6eff3)
- **调用入口** `GET /purchases/{contractId}/copay/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-efcefaf8-4957-5183--0cd20850208e1935f2214d7270d2992048aa2ff16a34885a32e5794efab91daf)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 72 批

### 前端对接

<a id="implementation-task-ee4e9c16675a24c0fb401a032299ae5c8f7f1e66a5b28d9376199865f3b91fe1"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-fa530356-54a2-54c3--f99cc4765c3e54bacc1c43c44e600f59a0a15910a68a15db08491102b2c19259.json)

- **先完成** [Implement client interactions for 签署外配购药单，双方权责自此成立](#implementation-task-333d6254df83f52e7cde71d683af7ac352d2dd369ba374b9cba6a157949af30c)
- **调用入口** `GET /purchases/{contractId}/dispense/confirmation`
- **业务场景** [`read.context-pharmacy-e2067c39a564#get-13`](interactions.md#cap-read-route-read-from-fa530356-54a2-54c3--f99cc4765c3e54bacc1c43c44e600f59a0a15910a68a15db08491102b2c19259--interaction-00159999e645a3cc15d3851868743eed6a7c18242123156a901b2b187df7cdbd--1e84f3f42e99e11c2b7aa83d78bd12da937b0ece3e742a5d11dfbfbfd88203bc) · [`read.context-pharmacy-e2067c39a564#get-14`](interactions.md#cap-read-route-read-from-fa530356-54a2-54c3--f99cc4765c3e54bacc1c43c44e600f59a0a15910a68a15db08491102b2c19259--interaction-4bf3e3608d60f7f049e6328f1cbb020833a3af5816981ef4064c95be9c0f263c--24e1ac9e52964ffe64ec3d400955e92f61721e4de48eb163df2584e2b8b8779e)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-af0e7020e3fdf7266bc923595fd175871eebce99b5ef47023ca780a1ef058744"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-fa530356-54a2-54c3--f99cc4765c3e54bacc1c43c44e600f59a0a15910a68a15db08491102b2c19259.json)

- **先完成** [Implement 签署外配购药单，双方权责自此成立](#implementation-task-ceb816188077bb5acac67f7cb8e2289aa23e22e64af4172c7c933e5137e0753d)
- **调用入口** `GET /purchases/{contractId}/dispense/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-fa530356-54a2-54c3--f99cc4765c3e54bacc1c43c44e600f59a0a15910a68a15db08491102b2c19259)
- **关联验收** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-dc3a242606ab3e77334cc43d585b0b264aa88a6e87c78c6ebd43df0b2b73eb14"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-fa530356-54a2-54c3--f99cc4765c3e54bacc1c43c44e600f59a0a15910a68a15db08491102b2c19259.json)

- **先完成** [Implement 读取资源详情](#implementation-task-af0e7020e3fdf7266bc923595fd175871eebce99b5ef47023ca780a1ef058744)
- **调用入口** `GET /purchases/{contractId}/dispense/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-fa530356-54a2-54c3--f99cc4765c3e54bacc1c43c44e600f59a0a15910a68a15db08491102b2c19259)
- **完成判据** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 计划缺口

- Story step claim-processing#claim is fragment.
- Story step claim-processing#settled is fragment.
- Story step pharmacy-purchase#agreement is fragment.
- Story step pharmacy-purchase#visit is fragment.
- Story step pharmacy-purchase#exam-fee is fragment.
- Story step pharmacy-purchase#exam-paid is fragment.
- Story step pharmacy-purchase#exam is fragment.
- Story step pharmacy-purchase#report is fragment.
- Story step pharmacy-purchase#review is fragment.
- Story step pharmacy-purchase#reviewed is fragment.
- Story step pharmacy-purchase#transfer is fragment.
- Story step pharmacy-purchase#transferred is fragment.
- Story step pharmacy-purchase#purchase is fragment.
- Story step pharmacy-purchase#verify is fragment.
- Story step pharmacy-purchase#verified is fragment.
- Story step pharmacy-purchase#coverage is fragment.
- Story step pharmacy-purchase#proof is fragment.
- Story step pharmacy-purchase#copay is fragment.
- Story step pharmacy-purchase#paid is fragment.
- Story step pharmacy-purchase#collect is fragment.
- Story step pharmacy-purchase#issued is fragment.
- Service discovery has no separate domain implementation.
