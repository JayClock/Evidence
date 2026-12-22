# 研发任务

[实现计划](plan.json) · [业务调用说明](interactions.md) · [HTTP 验收计划](../../acceptance/evidence-acceptance.json) · [执行说明](../../acceptance/README.md)

## 第 1 批

### 前端对接

<a id="implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a"></a>

#### [Implement client interactions for 签署场地预订合同，双方权责自此成立](slices/cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73.json)

- **调用入口** `POST /venue-bookings`
- **业务场景** [`oversell-upgrade-compensation` / `standard-check-in#book`](interactions.md#cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-0b2d5e926fac6c255999e1841c8d6fab4b7f84bdffde16d1d9b219cd953aec50--656d06aa6efa8f36ca1b9acadf4ec61be320393d382ea1ec831a316b755178d9) · [`read.context-venue-booking-03a4890bf08c` / `standard-check-in#book`](interactions.md#cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-0b2d5e926fac6c255999e1841c8d6fab4b7f84bdffde16d1d9b219cd953aec50--7c461f058c4d4534e1b99de664341d4e226100b542acbc37149c66cb23773925) · [`late-cancel-within-24h#book`](interactions.md#cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-1b2a6b4d37266a5fddfae7c9bcf80efd4979de3de693c11a8382b0c9188f5ba3--baca075c293f4966985fc7951b4a6c099790251740fc6221290613db094be3ae) · [`half-charge-at-24h#book`](interactions.md#cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-1f6e3d43f962d3696424bee20a0d6743e69ac2980bba5967af7fe623643f0469--3d560df325cdd6e796e36d405cd8bed949904ef75eea761b88621fa4859306be) · [`free-cancel-before-72h#book`](interactions.md#cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-793ef9eb4254d2a11426eebfba08edcf173211cdcd1c5a22093e1e0cf0f15ef4--80c2c1efc639e5c88427070cb78a662aa8f9be973f155f53920d66aa90093d1f) · [`read.context-venue-booking-e5a0cd4bef2f` / `free-cancel-before-72h#book`](interactions.md#cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-793ef9eb4254d2a11426eebfba08edcf173211cdcd1c5a22093e1e0cf0f15ef4--7af1b7923cf7d4d167ee0251c6a28e33e0c6937eb5c788fc26390b8486b67a1f) · [`read.context-venue-booking-50df38d5e080` / `standard-check-in#book`](interactions.md#cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-945f55ea394bbf65ba27b1c42e8ca08db20baf631f6efb27188f30a1cd6f79e1--ab1dbd837d0a18cf019686149aa3269301c2e054922ac12d3e5c50ea94fb5e9e) · [`standard-check-in#book`](interactions.md#cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-945f55ea394bbf65ba27b1c42e8ca08db20baf631f6efb27188f30a1cd6f79e1--5ce33f2477e1cc8efc069609c58d6b4947ea2bc23548597818e4961eaf7a10d2) · [`late-cancel-within-24h#prior-book`](interactions.md#cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-b4ad35779a7444dddf4cec51b23f540faa7dfd3bf4c1fa093ab77b5f09990823--86e37c3bddefad9e487e1b39018f5ef4d6578008d1fe646a39c3d3c784a8a41a) · [`no-show#book`](interactions.md#cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-baa57d5d9897a9a82618a2ed34ecffdf8100eea84b82c8261eac247922b1d87e--8ad227e06cba0b9dd239e89cc43a1c03d0eb0a6b6cf6b62c62a38ae4afd99d4b)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e"></a>

#### [Implement 签署场地预订合同，双方权责自此成立](slices/cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73.json)

- **调用入口** `POST /venue-bookings`
- **业务场景** [签署场地预订合同，双方权责自此成立](interactions.md#cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73)
- **关联验收** [1099 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262"></a>

#### [Verify 签署场地预订合同，双方权责自此成立](slices/cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73.json)

- **先完成** [Implement 签署场地预订合同，双方权责自此成立](#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e)
- **调用入口** `POST /venue-bookings`
- **业务场景** [签署场地预订合同，双方权责自此成立](interactions.md#cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73)
- **完成判据** [1099 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 2 批

### 前端对接

<a id="implementation-task-33402993fd9b4a1eb862a23e068f939c200cdce3533efa39280ac9ec7c91b768"></a>

#### [Implement client interactions for 场地预订合同列表](slices/cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3.json)

- **先完成** [Implement client interactions for 签署场地预订合同，双方权责自此成立](#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a)
- **调用入口** `GET /venue-bookings`
- **业务场景** [`read.context-venue-booking-e5a0cd4bef2f#get-1`](interactions.md#cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3--interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33--cad5898671a3aa7dd01239459fad3c567b8aac19fa3b59e25afe56092f59432d) · [`read.context-venue-booking-e5a0cd4bef2f#get-2`](interactions.md#cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3--interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518--9cd32208e2abab820ac912b2b67833799534bf487bc7eb4c3d42ceeaf7a2d0ca)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-ab604c506380cf94644cb44404d45aa56af811ec13490cf4a8b626af2373f809"></a>

#### [Implement 场地预订合同列表](slices/cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3.json)

- **先完成** [Implement 签署场地预订合同，双方权责自此成立](#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e)
- **调用入口** `GET /venue-bookings`
- **业务场景** [场地预订合同列表](interactions.md#cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-23fcaeba0097e5981df4e688488e5e2259bfdc79468136293d176624fe2a27d0"></a>

#### [Verify 场地预订合同列表](slices/cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3.json)

- **先完成** [Implement 场地预订合同列表](#implementation-task-ab604c506380cf94644cb44404d45aa56af811ec13490cf4a8b626af2373f809)
- **调用入口** `GET /venue-bookings`
- **业务场景** [场地预订合同列表](interactions.md#cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 3 批

### 前端对接

<a id="implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d"></a>

#### [Implement client interactions for 发起押金支付申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9.json)

- **先完成** [Implement client interactions for 签署场地预订合同，双方权责自此成立](#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a)
- **调用入口** `POST /venue-bookings/{contractId}/deposit`
- **业务场景** [`half-charge-at-24h#deposit`](interactions.md#cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-1b92ee5c04eb031e89aaced1b1c22d6dac5bd8cea14f1cbccbabb59d1c0c6423--ec41a03ac53e1db673367fac80fee52d4acc4dedf3bee9413957bc954ffed6fa) · [`late-cancel-within-24h#deposit`](interactions.md#cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-2e897f16703df077924b8d40c1e843794f28b83104b96e9e0c69109a4b9aeb9d--7d1689a066f3828a5e25908f4b6d4d39fd6e131b6640d87a55a63c87dbe35399) · [`free-cancel-before-72h#deposit`](interactions.md#cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-3fa0b2dcc8aebf406c11c7336e4316e83cf77864425da6651ee186e558de9a46--2177a7b71d26640ede55563094f18e56d4975ea6416f79d7f843e8e65066907a) · [`read.context-venue-booking-e5a0cd4bef2f` / `free-cancel-before-72h#deposit`](interactions.md#cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-3fa0b2dcc8aebf406c11c7336e4316e83cf77864425da6651ee186e558de9a46--5550f71a1ab22579aea34a29b639f3d4bb044e7bf9f61e3616836533fae951e5) · [`late-cancel-within-24h#prior-deposit`](interactions.md#cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-70b2a0f1b06763ad484e188f7897d14d3ecff0e9385d758ff23384c6d2b554fb--a3b812f66ba6908490c43e86ea89525ebf71b0b96baf7505eceeeeabb798c2b0) · [`read.context-venue-booking-50df38d5e080` / `standard-check-in#deposit`](interactions.md#cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-8d13fdb9cd1f4ca20d11c24ee752edfdc08018c10c4aebae78b45b615f54d653--a851d409c292a5cd3baa7b22c114e67b9f2d326f662089fb2e4c42423392b79f) · [`standard-check-in#deposit`](interactions.md#cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-8d13fdb9cd1f4ca20d11c24ee752edfdc08018c10c4aebae78b45b615f54d653--ca94f4da26beb9effaaad45271747d67aa4ee6dd0eec321412012d1c27bdd155) · [`no-show#deposit`](interactions.md#cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-b86df75adc738412f449e1460f1299dfd1f7aa4265a1968ea5d03570f6acac48--a4637a7cb39e5e3cbb7dfcbdfb0182a64851743c7570688527c97a6fd5edc39a) · [`oversell-upgrade-compensation` / `standard-check-in#deposit`](interactions.md#cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-d555045759ee2f54a96efc6a0c5df5cdeeb21b260d01bea3cdbeaa521e756726--2db6b8d9cc55549a872ed02e9add07889535cc17eb7bd99c7a318d075d927fa3) · [`read.context-venue-booking-03a4890bf08c` / `standard-check-in#deposit`](interactions.md#cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-d555045759ee2f54a96efc6a0c5df5cdeeb21b260d01bea3cdbeaa521e756726--9318cc12dc274d8fe7df4fb2e28ccece5062ab4fa6593a90a615b7328b366b57)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43"></a>

#### [Implement 发起押金支付申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9.json)

- **先完成** [Implement 签署场地预订合同，双方权责自此成立](#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e)
- **调用入口** `POST /venue-bookings/{contractId}/deposit`
- **业务场景** [发起押金支付申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9)
- **关联验收** [714 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad"></a>

#### [Verify 发起押金支付申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9.json)

- **先完成** [Implement 发起押金支付申请，开启一个有截止时间的履约窗口](#implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43)
- **调用入口** `POST /venue-bookings/{contractId}/deposit`
- **业务场景** [发起押金支付申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9)
- **完成判据** [714 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 4 批

### 前端对接

<a id="implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5"></a>

#### [Implement client interactions for 登记押金到账回执](slices/cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9.json)

- **先完成** [Implement client interactions for 发起押金支付申请，开启一个有截止时间的履约窗口](#implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d)
- **调用入口** `POST /venue-bookings/{contractId}/deposit/confirmation`
- **业务场景** [`half-charge-at-24h#paid`](interactions.md#cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-149117a273b607ce155985254b9080bae89f7dde44e9c21f0d39d814c795e1cd--b2eda1d526647ee8f9567a368cbb0b6766d7191472548d85347008d2bda06b41) · [`late-cancel-within-24h#paid`](interactions.md#cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-2d9c2dc037baa712c0c5c0486c49f779d7f12d1afe1fb42e08dca3e3c3ff7e0a--7be5c26e8f8fa9f72f7b7349f78b81f92a050d38a6be0f3c7d10a6a32cfdd131) · [`no-show#paid`](interactions.md#cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-3063e7265f4b2613560d30e7213fac11a7fd35a06c7756a984ee2331f9a69a40--a8d55b09d0ebe23c1dce44a1b10bc5e96ff2abb448ed454a0067912677bb2902) · [`oversell-upgrade-compensation` / `standard-check-in#paid`](interactions.md#cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-41402e85906ffbde8e7522278f2f6a74c4fb7e6fa06314a691aaabfc7ebb765b--036de0101dd796cfc9fa37d11eb98f72379dbf2f7ea39ef7d95ba8a462ac5c4d) · [`read.context-venue-booking-03a4890bf08c` / `standard-check-in#paid`](interactions.md#cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-41402e85906ffbde8e7522278f2f6a74c4fb7e6fa06314a691aaabfc7ebb765b--24b927e61f2d14d0287cf7f011c0861e7094fabd127ca78f740257310151e1d6) · [`free-cancel-before-72h#paid`](interactions.md#cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-589914a10d5645c1956b292a89791c2a91ef301dbcab3994a0e2ccef3749c4e0--c843f841b5dad3f58b59ca33c1589f99ac81854cd9d46a2f5ab12c30bb4772e2) · [`read.context-venue-booking-e5a0cd4bef2f` / `free-cancel-before-72h#paid`](interactions.md#cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-589914a10d5645c1956b292a89791c2a91ef301dbcab3994a0e2ccef3749c4e0--7a2dfd5ccf3e39d1eb92af80910b9adf1ea7a80d85a898e72884c5f224093d8f) · [`late-cancel-within-24h#prior-paid`](interactions.md#cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-5ceffa142bd5b61d0f9e3ea3e19d5991b7aa8a094be6acf71b861c103df2c2b1--32ed3350fae6cdf8e21e2c3cfad6f377be6b9f600892a05fbcbed05324142e8a) · [`read.context-venue-booking-50df38d5e080` / `standard-check-in#paid`](interactions.md#cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-dba13f1a5130e5ad77052015771ae2f954d6bfc785a430fe43b39a50e9489a25--82eb8f705bc929053a4804743d4139ef1f3bdbf5bda8101dda0983a00a48fa66) · [`standard-check-in#paid`](interactions.md#cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-dba13f1a5130e5ad77052015771ae2f954d6bfc785a430fe43b39a50e9489a25--6a8cb6f6b1ecf2deea79110d92c1e505f789331a5ccedd64d4ee69c2e4c32261)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478"></a>

#### [Implement 登记押金到账回执](slices/cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9.json)

- **先完成** [Implement 发起押金支付申请，开启一个有截止时间的履约窗口](#implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43)
- **调用入口** `POST /venue-bookings/{contractId}/deposit/confirmation`
- **业务场景** [登记押金到账回执](interactions.md#cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9)
- **关联验收** [770 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47"></a>

#### [Verify 登记押金到账回执](slices/cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9.json)

- **先完成** [Implement 登记押金到账回执](#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478)
- **调用入口** `POST /venue-bookings/{contractId}/deposit/confirmation`
- **业务场景** [登记押金到账回执](interactions.md#cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9)
- **完成判据** [770 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 5 批

### 前端对接

<a id="implementation-task-e508a2d33b20a93685938856848aba307c821f281cfa0cf8d88549641ddca012"></a>

#### [Implement client interactions for 发起场地核销申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6.json)

- **先完成** [Implement client interactions for 登记押金到账回执](#implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5)
- **调用入口** `POST /venue-bookings/{contractId}/check-in`
- **业务场景** [`oversell-upgrade-compensation` / `standard-check-in#visit`](interactions.md#cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-a36159117289f5c6668485a9a599fb22b9646962253d94597d2011e154ba28f5--c00868881e297ea34d17168118ab0fb4df558de096914724d0e0dbceb8d9f4a2) · [`read.context-venue-booking-03a4890bf08c` / `standard-check-in#visit`](interactions.md#cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-a36159117289f5c6668485a9a599fb22b9646962253d94597d2011e154ba28f5--8617704732f1dbf6e7167ee5937bd0267b330ff73ab642d12afcd86e108b819c) · [`read.context-venue-booking-50df38d5e080` / `standard-check-in#visit`](interactions.md#cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-a59d94d8af1ce52acfcbc0d4f38588c2a1bb95df04a150c92bf5d0d7d01db104--203962bb600913149dd9c5e68bf3e847dbe3af786e4dd80d4879a75278d54931) · [`standard-check-in#visit`](interactions.md#cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-a59d94d8af1ce52acfcbc0d4f38588c2a1bb95df04a150c92bf5d0d7d01db104--1538fc9008f4aa1aa2451be26327188bbfa328b9bff83a31167c44fc631ef40b) · [`late-cancel-within-24h#prior-visit`](interactions.md#cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-fa58437932d33e1f66af3d74b8cd39cb0c3b106e89202f176105310345bf3cd6--92ef4857ff1982119a06f330bcbf0e01e1e5a6950b1ddf237a00ffacfa63d451)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-3be8be0fc8dd8e8c4615d2c518c79fb396183b2a3bf4c5220c6778ee76cca66e"></a>

#### [Implement 发起场地核销申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6.json)

- **先完成** [Implement 登记押金到账回执](#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478)
- **调用入口** `POST /venue-bookings/{contractId}/check-in`
- **业务场景** [发起场地核销申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6)
- **关联验收** [416 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-93e083f5ba6dc3fcfdc87fc67ee755d1bb65dd531af276507a5078f88838d70b"></a>

#### [Verify 发起场地核销申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6.json)

- **先完成** [Implement 发起场地核销申请，开启一个有截止时间的履约窗口](#implementation-task-3be8be0fc8dd8e8c4615d2c518c79fb396183b2a3bf4c5220c6778ee76cca66e)
- **调用入口** `POST /venue-bookings/{contractId}/check-in`
- **业务场景** [发起场地核销申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6)
- **完成判据** [416 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 6 批

### 前端对接

<a id="implementation-task-914e1845153dfb0c3bee9462df4da48abe11ee6db8e3f8aa74672fb0f830782a"></a>

#### [Implement client interactions for 发起超售升级补偿申请](slices/cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f.json)

- **先完成** [Implement client interactions for 发起场地核销申请，开启一个有截止时间的履约窗口](#implementation-task-e508a2d33b20a93685938856848aba307c821f281cfa0cf8d88549641ddca012)
- **调用入口** `POST /venue-bookings/{contractId}/check-in/compensations/upgrade`
- **业务场景** [`oversell-upgrade-compensation#upgrade`](interactions.md#cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f--interaction-60b187b0df26fed6fbd20b49377a205a84f16eb4f9cda6bc12574c05f9df1798--cc4581bfa8dbddc1c1cc55a29b8d5a41c28c8718ced7d7c86b3b690cb12bdf97) · [`read.context-venue-booking-03a4890bf08c` / `oversell-upgrade-compensation#upgrade`](interactions.md#cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f--interaction-60b187b0df26fed6fbd20b49377a205a84f16eb4f9cda6bc12574c05f9df1798--3c90142532639fdb342fa19021dfd2660330949d53298317109bf29787390777)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-41920a2af2fda556c436f320a207f3d73225aa66cc97a2f3bfcdf22cb8a17de8"></a>

#### [Implement 发起超售升级补偿申请](slices/cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f.json)

- **先完成** [Implement 发起场地核销申请，开启一个有截止时间的履约窗口](#implementation-task-3be8be0fc8dd8e8c4615d2c518c79fb396183b2a3bf4c5220c6778ee76cca66e)
- **调用入口** `POST /venue-bookings/{contractId}/check-in/compensations/upgrade`
- **业务场景** [发起超售升级补偿申请](interactions.md#cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f)
- **关联验收** [221 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-15366ddb8fb57c2af6a390606da7978636cd3168d8944b4fe69f96562fe6846f"></a>

#### [Verify 发起超售升级补偿申请](slices/cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f.json)

- **先完成** [Implement 发起超售升级补偿申请](#implementation-task-41920a2af2fda556c436f320a207f3d73225aa66cc97a2f3bfcdf22cb8a17de8)
- **调用入口** `POST /venue-bookings/{contractId}/check-in/compensations/upgrade`
- **业务场景** [发起超售升级补偿申请](interactions.md#cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f)
- **完成判据** [221 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 7 批

### 前端对接

<a id="implementation-task-bfd418c160123a7658016f3460f011a38b140852269f288362e8e309cc107443"></a>

#### [Implement client interactions for 登记到场核销回执](slices/cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01.json)

- **先完成** [Implement client interactions for 发起场地核销申请，开启一个有截止时间的履约窗口](#implementation-task-e508a2d33b20a93685938856848aba307c821f281cfa0cf8d88549641ddca012)
- **调用入口** `POST /venue-bookings/{contractId}/check-in/confirmation`
- **业务场景** [`read.context-venue-booking-50df38d5e080` / `standard-check-in#used`](interactions.md#cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01--interaction-9d687ef2952c374704e21f8d4cda837f8d4e013486ac7c09d59036844cc875b7--9695d491681f897d24e0f038f76027b67eacfab100a7afc9765eb974c8beb148) · [`standard-check-in#used`](interactions.md#cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01--interaction-9d687ef2952c374704e21f8d4cda837f8d4e013486ac7c09d59036844cc875b7--c8dfb0a5255254b6c7a42f0f1b39890c32bfa641cc6f7c258c4e598483042f5f) · [`late-cancel-within-24h#prior-used`](interactions.md#cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01--interaction-bcd3a5ac5913e581674f3521625a7683f7fa9f1d1bdc95a94c5e5b79efe399c1--ebbc3bca78fa2ad90d4367c035aaa7edda77eec8d324a0472a0118d53d450cb7)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-c3116bc1aa92c979f2299d7106fe38dbe59145f2613eaa1f59934f568709b2c0"></a>

#### [Implement 登记到场核销回执](slices/cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01.json)

- **先完成** [Implement 发起场地核销申请，开启一个有截止时间的履约窗口](#implementation-task-3be8be0fc8dd8e8c4615d2c518c79fb396183b2a3bf4c5220c6778ee76cca66e)
- **调用入口** `POST /venue-bookings/{contractId}/check-in/confirmation`
- **业务场景** [登记到场核销回执](interactions.md#cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01)
- **关联验收** [132 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-e005a0de37dcff0ae0e8d4c174062c28bb085f2e5aba4be2b7d9dd21497cb538"></a>

#### [Verify 登记到场核销回执](slices/cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01.json)

- **先完成** [Implement 登记到场核销回执](#implementation-task-c3116bc1aa92c979f2299d7106fe38dbe59145f2613eaa1f59934f568709b2c0)
- **调用入口** `POST /venue-bookings/{contractId}/check-in/confirmation`
- **业务场景** [登记到场核销回执](interactions.md#cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01)
- **完成判据** [132 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 8 批

### 前端对接

<a id="implementation-task-f1bc5a89c025ad064de6e4e24c28da56327d761d6cdeb5dda6a6e52ea811b18c"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93.json)

- **先完成** [Implement client interactions for 发起场地核销申请，开启一个有截止时间的履约窗口](#implementation-task-e508a2d33b20a93685938856848aba307c821f281cfa0cf8d88549641ddca012)
- **调用入口** `GET /check-in-requests/{checkInRequestId}`
- **业务场景** [`read.context-venue-booking-50df38d5e080#get-8`](interactions.md#cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93--interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb--e92f2160ce8ebdb1f27672281fb6cc15047f272778aafc7943d203d48b2d0da2) · [`read.context-venue-booking-50df38d5e080#get-7`](interactions.md#cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93--interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd--7d5569957764ab8c46cbe4d34f4b0feaf88fc0b8b33e013aad2b55743c6fe787)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-b27b611dc5a23c61de51bdd3a76e8171ee6faab66670a852bde69c1bddb4450c"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93.json)

- **先完成** [Implement 发起超售升级补偿申请](#implementation-task-41920a2af2fda556c436f320a207f3d73225aa66cc97a2f3bfcdf22cb8a17de8) · [Implement 登记到场核销回执](#implementation-task-c3116bc1aa92c979f2299d7106fe38dbe59145f2613eaa1f59934f568709b2c0) · [Implement 发起场地核销申请，开启一个有截止时间的履约窗口](#implementation-task-3be8be0fc8dd8e8c4615d2c518c79fb396183b2a3bf4c5220c6778ee76cca66e)
- **调用入口** `GET /check-in-requests/{checkInRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93)
- **关联验收** [392 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-b434afd64fb8df87f0f48415b32c18aef2e9c4a14e6e73bb54738be5d3ce4eff"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93.json)

- **先完成** [Implement 读取资源详情](#implementation-task-b27b611dc5a23c61de51bdd3a76e8171ee6faab66670a852bde69c1bddb4450c)
- **调用入口** `GET /check-in-requests/{checkInRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93)
- **完成判据** [392 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 9 批

### 前端对接

<a id="implementation-task-55a5fddbf53afe38fa55867f28b3694fdf39583807e3a1cad400ab52431abd9c"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7.json)

- **先完成** [Implement client interactions for 签署场地预订合同，双方权责自此成立](#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a)
- **调用入口** `GET /venue-bookings/{contractId}`
- **业务场景** [`read.context-venue-booking-e5a0cd4bef2f#get-15`](interactions.md#cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7--interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed--55d74d674e4c61f22dc378c0fcb203d033d5d3a831ac90ca057e6cba71678dea) · [`read.context-venue-booking-e5a0cd4bef2f#get-16`](interactions.md#cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7--interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f--cd1315cdd0733049cc0b84044ac376ac68fdb86bf94433042d2d351bfa6a8896)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-f90ec628f11eb43e3dc19d262d20310824a94dea5651d772194178af09382125"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7.json)

- **先完成** [Implement 签署场地预订合同，双方权责自此成立](#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e)
- **调用入口** `GET /venue-bookings/{contractId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7)
- **关联验收** [529 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-e64b3a788189ad8ce11af832a46d5ac05fcd3086c4c92b69dc9cbbff9fd30a0a"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7.json)

- **先完成** [Implement 读取资源详情](#implementation-task-f90ec628f11eb43e3dc19d262d20310824a94dea5651d772194178af09382125)
- **调用入口** `GET /venue-bookings/{contractId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7)
- **完成判据** [529 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 10 批

### 前端对接

<a id="implementation-task-17e6bf8a756a6c7b567e96774533f70b08904208ae0eeef5cb105bd230f93d2e"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110.json)

- **先完成** [Implement client interactions for 发起超售升级补偿申请](#implementation-task-914e1845153dfb0c3bee9462df4da48abe11ee6db8e3f8aa74672fb0f830782a)
- **调用入口** `GET /upgrade-requests/{upgradeRequestId}`
- **业务场景** [`read.context-venue-booking-03a4890bf08c#get-8`](interactions.md#cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110--interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd--c897d331fc2165f7440ae1f2eca8cc0b8b6d684a784f25e527aea76469542a6c) · [`read.context-venue-booking-03a4890bf08c#get-7`](interactions.md#cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110--interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c--155e9459a7486ba6ee9c295b4178c75fc16b537e03e732dc51389f3b4db76d7e)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-9c2397829f6c46d6cb4f654ead31426bac4c8ea3a6596fde18c000cb1c4c78a4"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110.json)

- **先完成** [Implement 发起超售升级补偿申请](#implementation-task-41920a2af2fda556c436f320a207f3d73225aa66cc97a2f3bfcdf22cb8a17de8)
- **调用入口** `GET /upgrade-requests/{upgradeRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110)
- **关联验收** [97 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-44b493d654d9c4c4142cf9e9fbedc67563c58b6e1400e1cfdedc18f4a58658f0"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110.json)

- **先完成** [Implement 读取资源详情](#implementation-task-9c2397829f6c46d6cb4f654ead31426bac4c8ea3a6596fde18c000cb1c4c78a4)
- **调用入口** `GET /upgrade-requests/{upgradeRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110)
- **完成判据** [97 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 11 批

### 前端对接

<a id="implementation-task-282c1ab3fe64ce1bf1b3a747327eff7b52e814ee3b1d5efccbf2cc3cdf7f6892"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e.json)

- **先完成** [Implement client interactions for 发起押金支付申请，开启一个有截止时间的履约窗口](#implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d)
- **调用入口** `GET /deposit-requests/{depositRequestId}`
- **业务场景** [`read.context-venue-booking-e5a0cd4bef2f#get-20`](interactions.md#cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e--interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9--79396d1e8b62e4d34b345d0ca35ffae9a44353b8eee1c4fc8d091e40b4a768b6) · [`read.context-venue-booking-e5a0cd4bef2f#get-19`](interactions.md#cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e--interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae--e1ca683e37f8fdfc07c39b07ccdbf80faceb276c4c2340c35db43bd74464d109)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-de877b47f9713dd979aed47e81002fd23ffa98b75ff3b60a0454f6c0df6c058f"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e.json)

- **先完成** [Implement 登记押金到账回执](#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478) · [Implement 发起押金支付申请，开启一个有截止时间的履约窗口](#implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43)
- **调用入口** `GET /deposit-requests/{depositRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e)
- **关联验收** [916 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-d1fc69437ba8463f3b28c0523becf135aadc09226ed2beefa5eaf27fa2cd0631"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e.json)

- **先完成** [Implement 读取资源详情](#implementation-task-de877b47f9713dd979aed47e81002fd23ffa98b75ff3b60a0454f6c0df6c058f)
- **调用入口** `GET /deposit-requests/{depositRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e)
- **完成判据** [916 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 12 批

### 前端对接

<a id="implementation-task-4b105a64dcc4543ceb37cb9cc1da0762f0b3171f0fc8ba9fb3a920ba3260acc8"></a>

#### [Implement client interactions for 发起预订退改申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17.json)

- **先完成** [Implement client interactions for 登记押金到账回执](#implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5)
- **调用入口** `POST /venue-bookings/{contractId}/cancellation`
- **业务场景** [`no-show#cancel`](interactions.md#cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-3872aee57e249e1209d14f031a9c3ff58b184c5fd1aae4e83eb09245564b859d--1f22026d980571e1445f53e0f409b5faf688cab360d3402ba41d4e8eb117a390) · [`free-cancel-before-72h#cancel`](interactions.md#cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-43e00f62ee7246e45668631440b0c9d2aedd233956f8418798089a44d2db117d--e151ea50be41ab02800eb399b28f4e2e1cb3496223ca1e92fefbe0ca33c8df0d) · [`read.context-venue-booking-e5a0cd4bef2f` / `free-cancel-before-72h#cancel`](interactions.md#cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-43e00f62ee7246e45668631440b0c9d2aedd233956f8418798089a44d2db117d--4b7d9ad7cd5e5bbb3fef4a0f1ef92af1157ff059a7899890af4fb4479d22e296) · [`late-cancel-within-24h#cancel`](interactions.md#cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-c4bd8c86991a1e597aa7ad5050ebb6425cf13d097c6b55b3605d25788a2d219d--bdaa1cc6576e4b64b77454026c97bf62e1292d77731b526a5aa79985b0dbf1d7) · [`half-charge-at-24h#cancel`](interactions.md#cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-f230193dd047881e9490c1ded0922eebae05c1a474a77ef764a9d196706c7484--d682b664cad8e67ce841a1b79d03dbf46adddb359b31cc2ac364723b08ac04a1)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f"></a>

#### [Implement 发起预订退改申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17.json)

- **先完成** [Implement 登记押金到账回执](#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478)
- **调用入口** `POST /venue-bookings/{contractId}/cancellation`
- **业务场景** [发起预订退改申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17)
- **关联验收** [258 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-3ea2ea6ec39fac56a91e02f8401c2d578ed0133d4371cc15b3f64058a1e061a5"></a>

#### [Verify 发起预订退改申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17.json)

- **先完成** [Implement 发起预订退改申请，开启一个有截止时间的履约窗口](#implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f)
- **调用入口** `POST /venue-bookings/{contractId}/cancellation`
- **业务场景** [发起预订退改申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17)
- **完成判据** [258 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 13 批

### 前端对接

<a id="implementation-task-46d5bfaa9baea45177992b49b234c9e435ffb46c8dbfdfe7cde4cfebfd137b2a"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6.json)

- **先完成** [Implement client interactions for 发起预订退改申请，开启一个有截止时间的履约窗口](#implementation-task-4b105a64dcc4543ceb37cb9cc1da0762f0b3171f0fc8ba9fb3a920ba3260acc8)
- **调用入口** `GET /cancellation-requests/{cancellationRequestId}`
- **业务场景** [`read.context-venue-booking-e5a0cd4bef2f#get-18`](interactions.md#cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6--interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7--611d0631bff0f3e096d360c4de555a47ac2ac40726ededd208a07f2efc8b9e3f) · [`read.context-venue-booking-e5a0cd4bef2f#get-17`](interactions.md#cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6--interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994--20c443a212f8b9b3a4234704b5ef2fdd43d9b27bd6a89b221ab938bfc27c4084)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-83f1b13f72a019472be4d3cbec188f1ea4cd32dce9620862713cca59c7533246"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6.json)

- **先完成** [Implement 发起预订退改申请，开启一个有截止时间的履约窗口](#implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f)
- **调用入口** `GET /cancellation-requests/{cancellationRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6)
- **关联验收** [115 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-20177fd9a529ed7a421ac169e1ee9b1252d2afe0e81b07289b95f1bcc1a0c882"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6.json)

- **先完成** [Implement 读取资源详情](#implementation-task-83f1b13f72a019472be4d3cbec188f1ea4cd32dce9620862713cca59c7533246)
- **调用入口** `GET /cancellation-requests/{cancellationRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6)
- **完成判据** [115 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 14 批

### 前端对接

<a id="implementation-task-52cf1a794d16f995092a148145fecd749b31dbc3c8984cad05da0ba7842e0930"></a>

#### [Implement client interactions for 登记升级与差价赔付回执](slices/cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b.json)

- **先完成** [Implement client interactions for 发起超售升级补偿申请](#implementation-task-914e1845153dfb0c3bee9462df4da48abe11ee6db8e3f8aa74672fb0f830782a)
- **调用入口** `POST /upgrade-requests/{upgradeRequestId}/confirmation`
- **业务场景** [`oversell-upgrade-compensation#compensated`](interactions.md#cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b--interaction-37e786ae503d23de93bfcad358aa5e80e50a9e30052e5222a76bba4b0fa5e698--444351d57ce6eaa2550f73e79cf339fab1f9314cf37107005d09bf381bcde86a) · [`read.context-venue-booking-03a4890bf08c` / `oversell-upgrade-compensation#compensated`](interactions.md#cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b--interaction-37e786ae503d23de93bfcad358aa5e80e50a9e30052e5222a76bba4b0fa5e698--39eb6bdda1f9c14f8e207ab367272e3f19bba1a6c0cd30b0cbda527f744dca90)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-315659d47cc38bd9b048aaad5d2c4015d9f7561a9f3a3c6b6f0d01e20037e876"></a>

#### [Implement 登记升级与差价赔付回执](slices/cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b.json)

- **先完成** [Implement 发起超售升级补偿申请](#implementation-task-41920a2af2fda556c436f320a207f3d73225aa66cc97a2f3bfcdf22cb8a17de8)
- **调用入口** `POST /upgrade-requests/{upgradeRequestId}/confirmation`
- **业务场景** [登记升级与差价赔付回执](interactions.md#cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b)
- **关联验收** [126 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-1691c5a88b16c20d8b2f31a311726294fb9a0eb9bd6dbea6cbc25ba770a442a4"></a>

#### [Verify 登记升级与差价赔付回执](slices/cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b.json)

- **先完成** [Implement 登记升级与差价赔付回执](#implementation-task-315659d47cc38bd9b048aaad5d2c4015d9f7561a9f3a3c6b6f0d01e20037e876)
- **调用入口** `POST /upgrade-requests/{upgradeRequestId}/confirmation`
- **业务场景** [登记升级与差价赔付回执](interactions.md#cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b)
- **完成判据** [126 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 15 批

### 前端对接

<a id="implementation-task-70b99effd91b5484e31655538741ccdc908373690281170814b6a99f0cfcfe13"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3.json)

- **先完成** [Implement client interactions for 登记升级与差价赔付回执](#implementation-task-52cf1a794d16f995092a148145fecd749b31dbc3c8984cad05da0ba7842e0930)
- **调用入口** `GET /upgrade-confirmations/{upgradeConfirmationId}`
- **业务场景** [`read.context-venue-booking-03a4890bf08c#get-6`](interactions.md#cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3--interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d--4b52d8b77c78ba206904cecf5b504fe5c60e7463408d187d1042e8d9494dee11) · [`read.context-venue-booking-03a4890bf08c#get-5`](interactions.md#cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3--interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db--095e9d7b53f09d1dd9617962352435654bb43fcf5fda0e7f3bed12246226300c)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-90ac61d8d0c96df477c87c5a89b792378c061bfcde0a8b93468f67beef703f0f"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3.json)

- **先完成** [Implement 登记升级与差价赔付回执](#implementation-task-315659d47cc38bd9b048aaad5d2c4015d9f7561a9f3a3c6b6f0d01e20037e876)
- **调用入口** `GET /upgrade-confirmations/{upgradeConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-26f098ff7b55dab261092259d9d7f7193db920209391ee09f45a7d6abe6e7f7f"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3.json)

- **先完成** [Implement 读取资源详情](#implementation-task-90ac61d8d0c96df477c87c5a89b792378c061bfcde0a8b93468f67beef703f0f)
- **调用入口** `GET /upgrade-confirmations/{upgradeConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 16 批

### 前端对接

<a id="implementation-task-e224e5a8aa2c976f19de68ee35d5948ccef415c4095ada98478fef3b5598dac1"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce.json)

- **先完成** [Implement client interactions for 登记到场核销回执](#implementation-task-bfd418c160123a7658016f3460f011a38b140852269f288362e8e309cc107443)
- **调用入口** `GET /check-in-confirmations/{checkInConfirmationId}`
- **业务场景** [`read.context-venue-booking-50df38d5e080#get-5`](interactions.md#cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce--interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67--d71609eb62fffa8a41ebbdbc63bd142c617fbe0c7dd5e657cb16531550304b74) · [`read.context-venue-booking-50df38d5e080#get-6`](interactions.md#cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce--interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14--7175f8dd8bc8a652735a9509b0be9c81b34eb1718ae1d52e6ad35c780cb361c6)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-959bdd673e3b285e08d0210dea90f6f8f7f5ca38b0efdaecde804dce9ddbc9f0"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce.json)

- **先完成** [Implement 登记到场核销回执](#implementation-task-c3116bc1aa92c979f2299d7106fe38dbe59145f2613eaa1f59934f568709b2c0)
- **调用入口** `GET /check-in-confirmations/{checkInConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-c13b2127985675fe27c16f53914d66358413ef7a8e96ce66e7dc6fd46d04b54e"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce.json)

- **先完成** [Implement 读取资源详情](#implementation-task-959bdd673e3b285e08d0210dea90f6f8f7f5ca38b0efdaecde804dce9ddbc9f0)
- **调用入口** `GET /check-in-confirmations/{checkInConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 17 批

### 前端对接

<a id="implementation-task-9dad9f2e8dcfd3f4882255384f3224d4c9cdf62176e9b1b53b30c7496309a50f"></a>

#### [Implement client interactions for 登记退改结算凭证](slices/cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6.json)

- **先完成** [Implement client interactions for 发起预订退改申请，开启一个有截止时间的履约窗口](#implementation-task-4b105a64dcc4543ceb37cb9cc1da0762f0b3171f0fc8ba9fb3a920ba3260acc8)
- **调用入口** `POST /venue-bookings/{contractId}/cancellation/confirmation`
- **业务场景** [`free-cancel-before-72h#refunded`](interactions.md#cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-4bc8e78ebf4b8ce8e37efd0eed3ff261dbbd38d3f08d7c369c6056dbb5801f9c--6cba315d91dc54551ad25739e23c9b470046c46a535db572dfbe88215df47837) · [`read.context-venue-booking-e5a0cd4bef2f` / `free-cancel-before-72h#refunded`](interactions.md#cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-4bc8e78ebf4b8ce8e37efd0eed3ff261dbbd38d3f08d7c369c6056dbb5801f9c--fb328354e739df9bb92055fb45b086e302de1dcc552083f676d5a37b563b8f97) · [`half-charge-at-24h#refunded`](interactions.md#cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-55eddec768184cb3fd4742286a709907cccee9400b0d15f22460897257b60fa6--feadc5835aab91f8a2b4d193d6e976cf8faa7f9723d68f04348f9c86cfe44272) · [`no-show#refunded`](interactions.md#cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-8a606d01f3aa5adcecd3eee3eab4d084deb5865cb285364dd459b3e8bd655111--0c9ce908a980ad3852ba75f8b70e8ec530145f59286a2fc5e0e25290f01701cd) · [`late-cancel-within-24h#refunded`](interactions.md#cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-9aee8567591cce15448dd6fc8439bb25a271e063c044d74b632517bc6f505702--86f7b893e9c1c2ab38d1bfde57efc89273944617852f8657ba338976082424c0)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-b31099b62a04573f2594a5371f8aa7cc92e4d29c5f00028f56d0145fb4640207"></a>

#### [Implement 登记退改结算凭证](slices/cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6.json)

- **先完成** [Implement 发起预订退改申请，开启一个有截止时间的履约窗口](#implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f)
- **调用入口** `POST /venue-bookings/{contractId}/cancellation/confirmation`
- **业务场景** [登记退改结算凭证](interactions.md#cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6)
- **关联验收** [174 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-2a460d5d5c023cf8f590aeb3ea5fe696a2e834fb297aa26aed86722c08d501b7"></a>

#### [Verify 登记退改结算凭证](slices/cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6.json)

- **先完成** [Implement 登记退改结算凭证](#implementation-task-b31099b62a04573f2594a5371f8aa7cc92e4d29c5f00028f56d0145fb4640207)
- **调用入口** `POST /venue-bookings/{contractId}/cancellation/confirmation`
- **业务场景** [登记退改结算凭证](interactions.md#cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6)
- **完成判据** [174 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 18 批

### 前端对接

<a id="implementation-task-8fba1655f4260106730bcfb384d01ad2e2fac2afc24035d003ab83ec08ec5138"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3.json)

- **先完成** [Implement client interactions for 登记退改结算凭证](#implementation-task-9dad9f2e8dcfd3f4882255384f3224d4c9cdf62176e9b1b53b30c7496309a50f)
- **调用入口** `GET /cancellation-confirmations/{cancellationConfirmationId}`
- **业务场景** [`read.context-venue-booking-e5a0cd4bef2f#get-11`](interactions.md#cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3--interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661--284c87ef9caeb0e992198f8a63d3a721e3ae7dbb3e500e847ffb2cef5af2752f) · [`read.context-venue-booking-e5a0cd4bef2f#get-12`](interactions.md#cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3--interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e--f46f1a1c4438beb5e5219cef0aeee558c40e5462e5f55958c02f1cb9c405bb8a)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-a5691de56b47a6eca4453a4af98a516b3377e8b809b08061d5a8a11f700c26fc"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3.json)

- **先完成** [Implement 登记退改结算凭证](#implementation-task-b31099b62a04573f2594a5371f8aa7cc92e4d29c5f00028f56d0145fb4640207)
- **调用入口** `GET /cancellation-confirmations/{cancellationConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3)
- **关联验收** [26 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-3c1531410238637c9d734970a6e049b5904814896e1b2e23803ddfb753b6ae71"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3.json)

- **先完成** [Implement 读取资源详情](#implementation-task-a5691de56b47a6eca4453a4af98a516b3377e8b809b08061d5a8a11f700c26fc)
- **调用入口** `GET /cancellation-confirmations/{cancellationConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3)
- **完成判据** [26 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 19 批

### 前端对接

<a id="implementation-task-4076fe748319dc4fb921975809b0e1ebd6822641bfa36809177c94a3b75881ee"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff.json)

- **先完成** [Implement client interactions for 登记押金到账回执](#implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5)
- **调用入口** `GET /deposit-confirmations/{depositConfirmationId}`
- **业务场景** [`read.context-venue-booking-e5a0cd4bef2f#get-14`](interactions.md#cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff--interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e--c520b6f9b11d4152f81c66b79046a574328fd5ca33dc510c6a595a681ff34312) · [`read.context-venue-booking-e5a0cd4bef2f#get-13`](interactions.md#cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff--interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82--b55ce2addb3d9b48fe998eac25e81e171a83b2380b7d37b5f767b1e4bf202e34)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-1a8cf48a613b0ce8986aa9286d4a41aa1a70cf46e4ec679b6e05682c3d7ce217"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff.json)

- **先完成** [Implement 登记押金到账回执](#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478)
- **调用入口** `GET /deposit-confirmations/{depositConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-a187a49cb43e6b0ed8f576e9fd7f8723bb1281b143304b154346b4b205fbb115"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff.json)

- **先完成** [Implement 读取资源详情](#implementation-task-1a8cf48a613b0ce8986aa9286d4a41aa1a70cf46e4ec679b6e05682c3d7ce217)
- **调用入口** `GET /deposit-confirmations/{depositConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 20 批

### 前端对接

<a id="implementation-task-dddace406c51160a8d8c7fb6d0ee1a3cf11594869c8ca3d97f2d7007156dde4e"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b.json)

- **先完成** [Implement client interactions for 登记到场核销回执](#implementation-task-bfd418c160123a7658016f3460f011a38b140852269f288362e8e309cc107443) · [Implement client interactions for 签署场地预订合同，双方权责自此成立](#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a)
- **调用入口** `GET /venue-bookings/{contractId}/check-in/confirmation`
- **业务场景** [`read.context-venue-booking-50df38d5e080#get-3`](interactions.md#cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b--interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78--0fd415ed412a18ff07ded20c6900d250a4f094d98239e7ca5c13c34ca607a8be) · [`read.context-venue-booking-50df38d5e080#get-4`](interactions.md#cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b--interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f--1d050a535096f0cfb0d1d622a37dc1e8ebe77b887f0ac762d4d5d2c7ac5eded4)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-f5802fb0c3b9c46f117e1954062f24de5179dece265f3ae484a42a5b6f194a82"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b.json)

- **先完成** [Implement 登记到场核销回执](#implementation-task-c3116bc1aa92c979f2299d7106fe38dbe59145f2613eaa1f59934f568709b2c0) · [Implement 签署场地预订合同，双方权责自此成立](#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e)
- **调用入口** `GET /venue-bookings/{contractId}/check-in/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b)
- **关联验收** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-2a4ed384063d5a1a80b872c2358824b815090bf8d0c0b0d7fe828eeb6febb72d"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b.json)

- **先完成** [Implement 读取资源详情](#implementation-task-f5802fb0c3b9c46f117e1954062f24de5179dece265f3ae484a42a5b6f194a82)
- **调用入口** `GET /venue-bookings/{contractId}/check-in/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b)
- **完成判据** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 21 批

### 前端对接

<a id="implementation-task-55a0f76fa7cd0e564d7f28532cc4d82aaaa21fb1a63fd944435960bf7deac322"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609.json)

- **先完成** [Implement client interactions for 发起超售升级补偿申请](#implementation-task-914e1845153dfb0c3bee9462df4da48abe11ee6db8e3f8aa74672fb0f830782a) · [Implement client interactions for 签署场地预订合同，双方权责自此成立](#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a)
- **调用入口** `GET /venue-bookings/{contractId}/check-in/compensations/upgrade`
- **业务场景** [`read.context-venue-booking-03a4890bf08c#get-2`](interactions.md#cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609--interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0--d80590b84e4e8eb843c9953899792ac9baa71b0bf60b2651d4512ab622a7757d) · [`read.context-venue-booking-03a4890bf08c#get-1`](interactions.md#cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609--interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370--215e035e18ebe3ba02490a7d13a09e7ebabe88215ec0fb0f79c2c5d7be488aa0)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-e92835b67bac3937e8cc18a5ce730db8edeedbda46d9a5e9848b6dd710cfe161"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609.json)

- **先完成** [Implement 发起超售升级补偿申请](#implementation-task-41920a2af2fda556c436f320a207f3d73225aa66cc97a2f3bfcdf22cb8a17de8) · [Implement 签署场地预订合同，双方权责自此成立](#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e)
- **调用入口** `GET /venue-bookings/{contractId}/check-in/compensations/upgrade`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609)
- **关联验收** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-d209d21ed9002e53af673d111e00f0fae33507d5ca86c48c0475b0e5bb147aa1"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609.json)

- **先完成** [Implement 读取资源详情](#implementation-task-e92835b67bac3937e8cc18a5ce730db8edeedbda46d9a5e9848b6dd710cfe161)
- **调用入口** `GET /venue-bookings/{contractId}/check-in/compensations/upgrade`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609)
- **完成判据** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 22 批

### 前端对接

<a id="implementation-task-f35261a05b41e5211df389feec6df6d09f2771a16857b37d30ad08666161c652"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371.json)

- **先完成** [Implement client interactions for 发起押金支付申请，开启一个有截止时间的履约窗口](#implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d) · [Implement client interactions for 签署场地预订合同，双方权责自此成立](#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a)
- **调用入口** `GET /venue-bookings/{contractId}/deposit`
- **业务场景** [`read.context-venue-booking-e5a0cd4bef2f#get-6`](interactions.md#cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371--interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6--c1b720ee4edb26410350270e8627e79c57ab1094c6587a5293bc20bd1ba3a0dc) · [`read.context-venue-booking-e5a0cd4bef2f#get-5`](interactions.md#cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371--interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d--f44f5a8e1f21bd4140f4b7185d841f307025538f6b4dfefa8d0fbb8476932d34)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-07f53b1354a24aa7e420e18d4ed36d971586483eec1774ce098f3fcf1cc92b34"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371.json)

- **先完成** [Implement 发起押金支付申请，开启一个有截止时间的履约窗口](#implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43) · [Implement 签署场地预订合同，双方权责自此成立](#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e)
- **调用入口** `GET /venue-bookings/{contractId}/deposit`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-9121e5b0cd5878900e975655df5cd4802ce15a7dc57dfecea766e8e9ce7319c9"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371.json)

- **先完成** [Implement 读取资源详情](#implementation-task-07f53b1354a24aa7e420e18d4ed36d971586483eec1774ce098f3fcf1cc92b34)
- **调用入口** `GET /venue-bookings/{contractId}/deposit`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 23 批

### 前端对接

<a id="implementation-task-6d8d3e49f5263a26a5dc66ff19c1a8ec5535d503d082263b47ff4226fd62f61f"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4.json)

- **先完成** [Implement client interactions for 发起场地核销申请，开启一个有截止时间的履约窗口](#implementation-task-e508a2d33b20a93685938856848aba307c821f281cfa0cf8d88549641ddca012) · [Implement client interactions for 签署场地预订合同，双方权责自此成立](#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a)
- **调用入口** `GET /venue-bookings/{contractId}/check-in`
- **业务场景** [`read.context-venue-booking-50df38d5e080#get-2`](interactions.md#cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4--interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1--81d5690fa71ec44b4e759286d94872c921b784685f373562de75fcbd0beba078) · [`read.context-venue-booking-50df38d5e080#get-1`](interactions.md#cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4--interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a--f5f288722d689727c529a1daa3f2e8a5a2e23b16d10c54ca7bc4071d62d52ad2)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-d7b65a80d2beee4aa1049240e7dc0f70424df7a1d9f5c68cdb3d167a7f7a19d7"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4.json)

- **先完成** [Implement 发起场地核销申请，开启一个有截止时间的履约窗口](#implementation-task-3be8be0fc8dd8e8c4615d2c518c79fb396183b2a3bf4c5220c6778ee76cca66e) · [Implement 签署场地预订合同，双方权责自此成立](#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e)
- **调用入口** `GET /venue-bookings/{contractId}/check-in`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4)
- **关联验收** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-4bee635b4f268f200ee566baf332a90d359f3e48e002d3174326ff47193c4474"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4.json)

- **先完成** [Implement 读取资源详情](#implementation-task-d7b65a80d2beee4aa1049240e7dc0f70424df7a1d9f5c68cdb3d167a7f7a19d7)
- **调用入口** `GET /venue-bookings/{contractId}/check-in`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4)
- **完成判据** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 24 批

### 前端对接

<a id="implementation-task-7af9504b23575a88c1297c09c0314ef4db473f1d3cb58e46134dfafd039c4fa0"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85.json)

- **先完成** [Implement client interactions for 发起预订退改申请，开启一个有截止时间的履约窗口](#implementation-task-4b105a64dcc4543ceb37cb9cc1da0762f0b3171f0fc8ba9fb3a920ba3260acc8) · [Implement client interactions for 签署场地预订合同，双方权责自此成立](#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a)
- **调用入口** `GET /venue-bookings/{contractId}/cancellation`
- **业务场景** [`read.context-venue-booking-e5a0cd4bef2f#get-4`](interactions.md#cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85--interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db--1e6372430cb87dd752acdf4618661248bdb23fef042f6272fbfabe94fa6d5e05) · [`read.context-venue-booking-e5a0cd4bef2f#get-3`](interactions.md#cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85--interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e--5f718fd27d43e62a4d66e47b01481f003081759ec8f13ebedb0e3bee289932c3)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-89870f4643d91391432d007745afc83edef3e0a636d194d5129b737f7e82cf82"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85.json)

- **先完成** [Implement 发起预订退改申请，开启一个有截止时间的履约窗口](#implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f) · [Implement 签署场地预订合同，双方权责自此成立](#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e)
- **调用入口** `GET /venue-bookings/{contractId}/cancellation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-97a5a64ee7de9d8da50d6e7135707377ccd30c25ec357fb16404edb15013ccfa"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85.json)

- **先完成** [Implement 读取资源详情](#implementation-task-89870f4643d91391432d007745afc83edef3e0a636d194d5129b737f7e82cf82)
- **调用入口** `GET /venue-bookings/{contractId}/cancellation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 25 批

### 前端对接

<a id="implementation-task-00ee652115699a130bfedc0b8967395f227ee6c99b460e981a0eca2366e20052"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2.json)

- **先完成** [Implement client interactions for 登记升级与差价赔付回执](#implementation-task-52cf1a794d16f995092a148145fecd749b31dbc3c8984cad05da0ba7842e0930) · [Implement client interactions for 发起超售升级补偿申请](#implementation-task-914e1845153dfb0c3bee9462df4da48abe11ee6db8e3f8aa74672fb0f830782a)
- **调用入口** `GET /upgrade-requests/{upgradeRequestId}/confirmation`
- **业务场景** [`read.context-venue-booking-03a4890bf08c#get-3`](interactions.md#cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2--interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337--6c4bb13e1b8dbadb01cc776486f7ffc0f7e7176eea3e03d40f14ab47361e32c5) · [`read.context-venue-booking-03a4890bf08c#get-4`](interactions.md#cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2--interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16--9083b586eca6f7d2aea0de9f8e71452eadd6f64d73a365b67285be8ba0cd8e7b)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-d7b7fb7bfbcd7b0fa959f7739e8f874c59ca046b510db4d8514abeb28fd592ae"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2.json)

- **先完成** [Implement 发起超售升级补偿申请](#implementation-task-41920a2af2fda556c436f320a207f3d73225aa66cc97a2f3bfcdf22cb8a17de8) · [Implement 登记升级与差价赔付回执](#implementation-task-315659d47cc38bd9b048aaad5d2c4015d9f7561a9f3a3c6b6f0d01e20037e876)
- **调用入口** `GET /upgrade-requests/{upgradeRequestId}/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2)
- **关联验收** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-1b63a39d62091f6b994675194f3ae367d2cae57393809c4087d3da57aff528aa"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2.json)

- **先完成** [Implement 读取资源详情](#implementation-task-d7b7fb7bfbcd7b0fa959f7739e8f874c59ca046b510db4d8514abeb28fd592ae)
- **调用入口** `GET /upgrade-requests/{upgradeRequestId}/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2)
- **完成判据** [12 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 26 批

### 前端对接

<a id="implementation-task-c1fe52d99d3f27a3dcfe3b40c93b11545dce141146c5e172b442577b76bca96f"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc.json)

- **先完成** [Implement client interactions for 登记押金到账回执](#implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5) · [Implement client interactions for 签署场地预订合同，双方权责自此成立](#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a)
- **调用入口** `GET /venue-bookings/{contractId}/deposit/confirmation`
- **业务场景** [`read.context-venue-booking-e5a0cd4bef2f#get-9`](interactions.md#cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc--interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab--866318bd0dcd50f34c5293137028c7609eace7f751c2b506faae9c08a26c577e) · [`read.context-venue-booking-e5a0cd4bef2f#get-10`](interactions.md#cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc--interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503--9b617840bc82bcbcae3b46ff20f4f2e672f09a1c67ce07dfee89e35131f67b4b)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-d23bfb460a4ae6b229dad60b2d67532f69418e8f90ca81f0e36381bb0306dee6"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc.json)

- **先完成** [Implement 登记押金到账回执](#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478) · [Implement 签署场地预订合同，双方权责自此成立](#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e)
- **调用入口** `GET /venue-bookings/{contractId}/deposit/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc)
- **关联验收** [16 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-386d308dbba8ce8d8156acc0b2abd8cdfb466bab9790bdec4579d9e418e61c44"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc.json)

- **先完成** [Implement 读取资源详情](#implementation-task-d23bfb460a4ae6b229dad60b2d67532f69418e8f90ca81f0e36381bb0306dee6)
- **调用入口** `GET /venue-bookings/{contractId}/deposit/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc)
- **完成判据** [16 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 27 批

### 前端对接

<a id="implementation-task-c90c18e8177454c085a6ffe067237847b6dabfeb5f40293b9cd993217544574b"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774.json)

- **先完成** [Implement client interactions for 登记退改结算凭证](#implementation-task-9dad9f2e8dcfd3f4882255384f3224d4c9cdf62176e9b1b53b30c7496309a50f) · [Implement client interactions for 签署场地预订合同，双方权责自此成立](#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a)
- **调用入口** `GET /venue-bookings/{contractId}/cancellation/confirmation`
- **业务场景** [`read.context-venue-booking-e5a0cd4bef2f#get-8`](interactions.md#cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774--interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882--5458c79e8326520f722ff0918d79e84fbf1ac69460a0bf2ff0d85cb701900ebf) · [`read.context-venue-booking-e5a0cd4bef2f#get-7`](interactions.md#cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774--interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a--52b61b91f375905ac6e681426f5387c53c1aa09b62462cbe72da201a4f3ee1ea)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-afebb9540b11b05cc95061e473bb6f0f8cd01dea81e87f988fc6020cd139248e"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774.json)

- **先完成** [Implement 登记退改结算凭证](#implementation-task-b31099b62a04573f2594a5371f8aa7cc92e4d29c5f00028f56d0145fb4640207) · [Implement 签署场地预订合同，双方权责自此成立](#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e)
- **调用入口** `GET /venue-bookings/{contractId}/cancellation/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-8f72199f875b9d5c66a7212053689169a1c605a469f63adb626a31a6427ec421"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774.json)

- **先完成** [Implement 读取资源详情](#implementation-task-afebb9540b11b05cc95061e473bb6f0f8cd01dea81e87f988fc6020cd139248e)
- **调用入口** `GET /venue-bookings/{contractId}/cancellation/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 计划缺口

- Service discovery has no separate domain implementation.
