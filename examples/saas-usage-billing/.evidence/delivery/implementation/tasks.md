# 研发任务

[实现计划](plan.json) · [业务调用说明](interactions.md) · [HTTP 验收计划](../../acceptance/evidence-acceptance.json) · [执行说明](../../acceptance/README.md)

## 第 1 批

### 前端对接

<a id="implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de"></a>

#### [Implement client interactions for 签署企业用量订阅，双方权责自此成立](slices/cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df.json)

- **调用入口** `POST /api-subscriptions`
- **业务场景** [`within-quota-and-overage-paid#subscribe`](interactions.md#cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df--interaction-6d861d4e74a669bba0ab244d701193dfee9672da456ac76131b983841e0e1e51--70c15bdfbafd9291413f6dd8e188cfe13b23005ccd15ea36b1e5f06cd7d3d0d8) · [`read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#subscribe`](interactions.md#cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df--interaction-6d861d4e74a669bba0ab244d701193dfee9672da456ac76131b983841e0e1e51--1b455fb9af7bc3f2ad8805377325f1da2e02c820fa94bb99b12413a3f45090b6) · [`delinquent-suspend-and-restore` / `within-quota-and-overage-paid#subscribe`](interactions.md#cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df--interaction-d561ff605bcb6a33fae4ffd0976175813dc1b7e9779c0da2a70e7330e088f066--f5aec4c3db50b70f56f166ac18d7273b810bec2159c163ade3f87b259e5320de) · [`read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#subscribe`](interactions.md#cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df--interaction-d561ff605bcb6a33fae4ffd0976175813dc1b7e9779c0da2a70e7330e088f066--94439b33bad6fd53aaaf0bfe58dfd4bab168650b64ed1899f015fed0e2bc99dc)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933"></a>

#### [Implement 签署企业用量订阅，双方权责自此成立](slices/cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df.json)

- **调用入口** `POST /api-subscriptions`
- **业务场景** [签署企业用量订阅，双方权责自此成立](interactions.md#cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df)
- **关联验收** [1677 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-9905e8e8e4e2a51e16c8d12ef390f36e95652dc1b37bca1676b2854479283f4d"></a>

#### [Verify 签署企业用量订阅，双方权责自此成立](slices/cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df.json)

- **先完成** [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `POST /api-subscriptions`
- **业务场景** [签署企业用量订阅，双方权责自此成立](interactions.md#cap-write-sign-c7596d5f-63ca-5493-ae49-26788-4b0364af894222a1450b52f1f1f76c73210d6b07aaba3bb75ca7e4e2a2f484df)
- **完成判据** [1677 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 2 批

### 前端对接

<a id="implementation-task-a4e5c316fa6c791ee2f081268a53e599dbba8c743555aac4f1c364e776d898c3"></a>

#### [Implement client interactions for 发起欠费冻结通知](slices/cap-write-route-branch-relation-request-susp-2954ac8e14df206c4a2e2811741544b5a9b8a9f0e7e63790680f50568846f26d.json)

- **先完成** [Implement client interactions for 发起账单付款申请，开启一个有截止时间的履约窗口](#implementation-task-07d7050ff3b2dba3cb6c55130794a0a46541a2a105ec207c2b509973aa95fc7d)
- **调用入口** `POST /api-subscriptions/{contractId}/usage-payment/compensations/suspension`
- **业务场景** [`delinquent-suspend-and-restore#freeze`](interactions.md#cap-write-route-branch-relation-request-susp-2954ac8e14df206c4a2e2811741544b5a9b8a9f0e7e63790680f50568846f26d--interaction-799da401133b1372fbc733d0ef9a6d0d37d3a2ddd5cbb94dc7d0f8ff4e6744b5--4be7d524e0c58732aed70324cc7932eef05d0b6bf37a35b8e21a1e218c9e6aef) · [`read.context-api-subscription-a6caed745066` / `delinquent-suspend-and-restore#freeze`](interactions.md#cap-write-route-branch-relation-request-susp-2954ac8e14df206c4a2e2811741544b5a9b8a9f0e7e63790680f50568846f26d--interaction-799da401133b1372fbc733d0ef9a6d0d37d3a2ddd5cbb94dc7d0f8ff4e6744b5--9480bb2d0c563a91bb52938241728b7b950d179bac0f6ec591ba373d727e65bb)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

<a id="implementation-task-46679514934e0e05f5b4617bfe1c473b39aa403c26d6382eef1ff3f3e8a97a37"></a>

#### [Implement client interactions for 登记用量凭证](slices/cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08.json)

- **先完成** [Implement client interactions for 发起额度申请，开启一个有截止时间的履约窗口](#implementation-task-ddc9f32174e0874ffe98ef7a580ec149bfd4fede750728b32658e030b5483c30)
- **调用入口** `POST /usage-grants/{usageGrantId}/confirmation`
- **业务场景** [`delinquent-suspend-and-restore` / `within-quota-and-overage-paid#used-extra`](interactions.md#cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-1aa7a61e3a16a81f969a7cc2a692303e8a7cfb656b5d2dbaac92b025f3097b8e--d6ae9bee175dcf021653ed0fbc9c49b17b65309317ccb7fb306aa435e4476949) · [`read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#used-extra`](interactions.md#cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-1aa7a61e3a16a81f969a7cc2a692303e8a7cfb656b5d2dbaac92b025f3097b8e--e742924ae72b66fa5ea0ea89ee08ccdbbdd7788824393019b612147799f431e3) · [`within-quota-and-overage-paid#used-base`](interactions.md#cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-25f4475d3e0403e6b99cb25f4249af8eeddf3131aabe0167b1f4fe54bb0715d0--4c99e92a25410f6b7428ddb5a5484b4b503031784e8f6cd6c543acc656a82625) · [`read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#used-base`](interactions.md#cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-25f4475d3e0403e6b99cb25f4249af8eeddf3131aabe0167b1f4fe54bb0715d0--3923955624563f0fe72bacdc02e381a6493d504770e212948f2ddd154c9cf814) · [`within-quota-and-overage-paid#used-extra`](interactions.md#cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-9f1ca2b35805538425dd0ad2135e9183fd426ef5398c7269b78951852cbff82b--b87430e6b03c938b0b5cc4b6ffe6602b4469abad685cc1ee9be4829026feb54a) · [`read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#used-extra`](interactions.md#cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-9f1ca2b35805538425dd0ad2135e9183fd426ef5398c7269b78951852cbff82b--40ee87fda0ca74fe7918ffc3ffa9f0b8bb52e41eddf08d5ccb74059c0194a5fd) · [`delinquent-suspend-and-restore` / `within-quota-and-overage-paid#used-base`](interactions.md#cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-dddced03a8acae9fa7fbef8726e53bd99fea5a83271e3c8bc240c8d1f357248b--5125d37aa0fe638580e7d71d53955084c783d48b112bf3deb919f6b3f7190321) · [`read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#used-base`](interactions.md#cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08--interaction-dddced03a8acae9fa7fbef8726e53bd99fea5a83271e3c8bc240c8d1f357248b--227b6b735d8db420fc0115e8f84646468e9af517e1eb96427d8f56e192858f60)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

<a id="implementation-task-60b94eaac79f25eec8271a2ae5c6796bc9659641e66b39ce94ec244ad1939eed"></a>

#### [Implement client interactions for 登记订阅恢复回执](slices/cap-write-route-confirm-1abff0cb-95e9-5e09-a-dd6f052c967cf333068f6ac4fea25741f12250598c94dc74f8c0563e864e531f.json)

- **先完成** [Implement client interactions for 登记补缴到账回执](#implementation-task-6ecea3daba53be53908baf507f471ceb9070a32aeeb351a3a50d133df8edebca)
- **调用入口** `POST /api-subscriptions/{contractId}/arrears/confirmation/restoration`
- **业务场景** [`delinquent-suspend-and-restore#restore`](interactions.md#cap-write-route-confirm-1abff0cb-95e9-5e09-a-dd6f052c967cf333068f6ac4fea25741f12250598c94dc74f8c0563e864e531f--interaction-a730054e9798144b219f083b6a96b91cacbe8ff319a27a5d3d1527f9be98bb4a--e80d6635ec77053a102b8018f0826d810db8038f3569aba77bcd93acf4695878) · [`read.context-api-subscription-a6caed745066` / `delinquent-suspend-and-restore#restore`](interactions.md#cap-write-route-confirm-1abff0cb-95e9-5e09-a-dd6f052c967cf333068f6ac4fea25741f12250598c94dc74f8c0563e864e531f--interaction-a730054e9798144b219f083b6a96b91cacbe8ff319a27a5d3d1527f9be98bb4a--46c6d3b7482932bf57f1da4a0f6d96690f0af6c89d52e5319d0e4771ab5958bf)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

<a id="implementation-task-6ecea3daba53be53908baf507f471ceb9070a32aeeb351a3a50d133df8edebca"></a>

#### [Implement client interactions for 登记补缴到账回执](slices/cap-write-route-confirm-dc99c48e-681c-5ffe-a-ad2edecb328cd4ba9322b6a6f3ebe2443d18fc9cb7b9e03039f8191e8b52e1a7.json)

- **先完成** [Implement client interactions for 发起补缴申请，开启一个有截止时间的履约窗口](#implementation-task-c454f17425dfe43fca7c4d9c8f3108720bd45d377d1f04723f9eabf197217b61)
- **调用入口** `POST /api-subscriptions/{contractId}/arrears/confirmation/arrears`
- **业务场景** [`delinquent-suspend-and-restore#collected`](interactions.md#cap-write-route-confirm-dc99c48e-681c-5ffe-a-ad2edecb328cd4ba9322b6a6f3ebe2443d18fc9cb7b9e03039f8191e8b52e1a7--interaction-c2027fc4e97e7f1017300dce566fed238b455764a2944907a2783aa738684028--8933a6f9fd624cde36923a6392a166160fb4cd890badcaed1663a24730ad293c) · [`read.context-api-subscription-a6caed745066` / `delinquent-suspend-and-restore#collected`](interactions.md#cap-write-route-confirm-dc99c48e-681c-5ffe-a-ad2edecb328cd4ba9322b6a6f3ebe2443d18fc9cb7b9e03039f8191e8b52e1a7--interaction-c2027fc4e97e7f1017300dce566fed238b455764a2944907a2783aa738684028--2097233f640f9170c2c99623821d87925034ac63e29e0e4faed7d1f469f76c4e)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

<a id="implementation-task-5ee2f429309d86dab76a8192d1e9661aa5155e6d4cc62d255fae348c3c2212a8"></a>

#### [Implement client interactions for 登记用量账单](slices/cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9.json)

- **先完成** [Implement client interactions for 发起账期结算申请，开启一个有截止时间的履约窗口](#implementation-task-060651de8155b299a42117cb18c29a64a6bfe75ba9d66e4474a87f72eb39a9ce)
- **调用入口** `POST /billings/{billingId}/confirmation`
- **业务场景** [`delinquent-suspend-and-restore` / `within-quota-and-overage-paid#statement`](interactions.md#cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9--interaction-5da2f189fc9a7f1365a9e09923109821ec5c9cf80a99b96220c02955764193ff--4ae8f36bf0bfefa60cbce2337804c9176b76ce75c98fc702508551fa0cdc0fca) · [`read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#statement`](interactions.md#cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9--interaction-5da2f189fc9a7f1365a9e09923109821ec5c9cf80a99b96220c02955764193ff--27001644f3192bf92d64c397e0fbf6b09e0c54b5e3cd2514cd79cbfab149a8a3) · [`within-quota-and-overage-paid#statement`](interactions.md#cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9--interaction-ddf3e74c1f9dce81ab22e8ec5b48c2d42915e38c4a31682ce3e68b1c63825f17--378b4e90b1fc087162ae72fca594e071f7ff354e278011c4969b8536ec50b5f7) · [`read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#statement`](interactions.md#cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9--interaction-ddf3e74c1f9dce81ab22e8ec5b48c2d42915e38c4a31682ce3e68b1c63825f17--39ba91d4f179b3e223a691afa8f5f7d41fb8b367b4618865cc07d1414b55f56f)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

<a id="implementation-task-060651de8155b299a42117cb18c29a64a6bfe75ba9d66e4474a87f72eb39a9ce"></a>

#### [Implement client interactions for 发起账期结算申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247.json)

- **先完成** [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de) · [Implement client interactions for 登记用量凭证](#implementation-task-46679514934e0e05f5b4617bfe1c473b39aa403c26d6382eef1ff3f3e8a97a37)
- **调用入口** `POST /api-subscriptions/{contractId}/billings`
- **业务场景** [`delinquent-suspend-and-restore` / `within-quota-and-overage-paid#billing`](interactions.md#cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247--interaction-a445ee8b87079680d12783269b322b35bdf3feee697cee8f8600e63c26774255--1753b495c2c5149b34cd0358d860b94b10097c49c75bdf3862ee662f75f493fc) · [`read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#billing`](interactions.md#cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247--interaction-a445ee8b87079680d12783269b322b35bdf3feee697cee8f8600e63c26774255--4eb54f7f62a8b14b85050f0d80a2c0bd259ef65f34a71b86063e0e2445fcaea3) · [`within-quota-and-overage-paid#billing`](interactions.md#cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247--interaction-ceff5c1e0ff0c682b505e32b8958cb8dcc312bea2680b8e40f089208711ac075--a25d6907c7d41859accaf8424d28433b846efc959fbfb038cf3c9a94a44c216d) · [`read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#billing`](interactions.md#cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247--interaction-ceff5c1e0ff0c682b505e32b8958cb8dcc312bea2680b8e40f089208711ac075--38f153f00a28a3c1bf53df31be2194367dd3de57403fdb675eb0023048fb2206)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

<a id="implementation-task-ddc9f32174e0874ffe98ef7a580ec149bfd4fede750728b32658e030b5483c30"></a>

#### [Implement client interactions for 发起额度申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7.json)

- **先完成** [Implement client interactions for 登记订阅恢复回执](#implementation-task-60b94eaac79f25eec8271a2ae5c6796bc9659641e66b39ce94ec244ad1939eed) · [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de) · [Implement client interactions for 登记用量凭证](#implementation-task-46679514934e0e05f5b4617bfe1c473b39aa403c26d6382eef1ff3f3e8a97a37)
- **调用入口** `POST /api-subscriptions/{contractId}/usage-grants`
- **业务场景** [`delinquent-suspend-and-restore#resume-use`](interactions.md#cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-1f644403447989233927d7b874dc45556fd384b39c91de2d528544a337831313--c6ae992c379fa32be4c582a12e9b508f5e099a7a3f58a41bbfb7c8a27dafb936) · [`read.context-api-subscription-a6caed745066` / `delinquent-suspend-and-restore#resume-use`](interactions.md#cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-1f644403447989233927d7b874dc45556fd384b39c91de2d528544a337831313--4cc13822e28e35218db62dad9892798988859e99811bf26ec30786f0f7daf9ea) · [`within-quota-and-overage-paid#grant-extra`](interactions.md#cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-4a31e4d655aae4ccb64e6d43ddae46751495e11b21ea828ad464be4e0cb24992--e5a70bf73ff470f5619726159d43416b464930befd58cfb35eacd623f14e8f77) · [`read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#grant-extra`](interactions.md#cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-4a31e4d655aae4ccb64e6d43ddae46751495e11b21ea828ad464be4e0cb24992--f57eb90501726d9412d407228a4f33c38b56ba4b5ed47bdb193e6b0f26049d4e) · [`delinquent-suspend-and-restore` / `within-quota-and-overage-paid#grant-extra`](interactions.md#cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-5df742c91865e4e992dbdcae414fb291f73e1bfc640dbe85adb1d9c388c7279a--07366051d895c9312fd313e83b53d6fdfc1015fcfc095d5d0223f13cc9e6463c) · [`read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#grant-extra`](interactions.md#cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-5df742c91865e4e992dbdcae414fb291f73e1bfc640dbe85adb1d9c388c7279a--405bbb2e7c730afc6dd144108411db8083abf2eeae05fecb53aa887282f04ca5) · [`delinquent-suspend-and-restore` / `within-quota-and-overage-paid#grant-base`](interactions.md#cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-6313a296d5dfe0839fd9430764f0f95c47649213e9f5b28f18553c4d19a78001--65b3020ee6c3e3d85c4ee7155c634f754181d2699039659abfb63bcddef4a0e1) · [`read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#grant-base`](interactions.md#cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-6313a296d5dfe0839fd9430764f0f95c47649213e9f5b28f18553c4d19a78001--2b8a4994bd746bcb6f7081fbe9c1c36961a1cae48fe603a079865b871ca0998a) · [`within-quota-and-overage-paid#grant-base`](interactions.md#cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-887961beed029858d10454594779aba40185085162f1554b5eaa843ebde295ed--c3022e9ba965b6a348155925c26e491890a8e355e0ba7ca138168015ef96d139) · [`read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#grant-base`](interactions.md#cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7--interaction-887961beed029858d10454594779aba40185085162f1554b5eaa843ebde295ed--966278249c248194d3e4e17da52ffb71a6a833c4e036149ec8d9228a0d74a808)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

<a id="implementation-task-07d7050ff3b2dba3cb6c55130794a0a46541a2a105ec207c2b509973aa95fc7d"></a>

#### [Implement client interactions for 发起账单付款申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369.json)

- **先完成** [Implement client interactions for 登记用量账单](#implementation-task-5ee2f429309d86dab76a8192d1e9661aa5155e6d4cc62d255fae348c3c2212a8)
- **调用入口** `POST /api-subscriptions/{contractId}/usage-payment`
- **业务场景** [`within-quota-and-overage-paid#charge`](interactions.md#cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369--interaction-2780374f413a12ab83e63d3bc85f0d280ac96f1b21b8fd9a8299f9a2abd20f17--6519f637a100ede6e0bde04f02b6b52a1c1ea3259b3bf25699bedb51dd8bc77b) · [`read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#charge`](interactions.md#cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369--interaction-2780374f413a12ab83e63d3bc85f0d280ac96f1b21b8fd9a8299f9a2abd20f17--c72dc8e350d4c082e795c8cdc7f8114149d66df8e47830578fc1d0c0a164518e) · [`delinquent-suspend-and-restore` / `within-quota-and-overage-paid#charge`](interactions.md#cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369--interaction-c2651daa60a34624f36fb393d74161cc22cec66d01736465f42b66035b663001--0ad4533b80c8b09951982c8a737ff97e84bb67b4404eedec7668843acab4aad1) · [`read.context-api-subscription-a6caed745066` / `within-quota-and-overage-paid#charge`](interactions.md#cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369--interaction-c2651daa60a34624f36fb393d74161cc22cec66d01736465f42b66035b663001--2460e728c63fe9e017456a4eb8eed268c97e026acb8949a11d94e2ca47d6430d)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

<a id="implementation-task-c454f17425dfe43fca7c4d9c8f3108720bd45d377d1f04723f9eabf197217b61"></a>

#### [Implement client interactions for 发起补缴申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-ccd0af2c-cfdf-540c-a-07ab8725088cfae37ff981b81958352dcadadfd3a6ccb7048f0320e4ce9a2267.json)

- **先完成** [Implement client interactions for 发起欠费冻结通知](#implementation-task-a4e5c316fa6c791ee2f081268a53e599dbba8c743555aac4f1c364e776d898c3) · [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de)
- **调用入口** `POST /api-subscriptions/{contractId}/arrears`
- **业务场景** [`delinquent-suspend-and-restore#arrears`](interactions.md#cap-write-route-request-ccd0af2c-cfdf-540c-a-07ab8725088cfae37ff981b81958352dcadadfd3a6ccb7048f0320e4ce9a2267--interaction-fe32d806e8be4a196d033488ea892e82e1ded2cd590449be44b3e737a837a4c1--544f63abe297240793381d97d0fdb467158a75ed74562c62dc3355a67e81b924) · [`read.context-api-subscription-a6caed745066` / `delinquent-suspend-and-restore#arrears`](interactions.md#cap-write-route-request-ccd0af2c-cfdf-540c-a-07ab8725088cfae37ff981b81958352dcadadfd3a6ccb7048f0320e4ce9a2267--interaction-fe32d806e8be4a196d033488ea892e82e1ded2cd590449be44b3e737a837a4c1--9e0d3a022b5cdb0af77981176cec88c6a6fe46986d8301cf2ed0fb7c3f08c256)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-3ac3ad3b35644ec783e96fb780402ffdc7228c42ee96fc5e237e0e82e470e8af"></a>

#### [Implement 发起欠费冻结通知](slices/cap-write-route-branch-relation-request-susp-2954ac8e14df206c4a2e2811741544b5a9b8a9f0e7e63790680f50568846f26d.json)

- **先完成** [Implement 发起账单付款申请，开启一个有截止时间的履约窗口](#implementation-task-9c9a10d43f8ac1b0430d99d41e2b5bee4bc1770cae77cdb4954f56f219839de3)
- **调用入口** `POST /api-subscriptions/{contractId}/usage-payment/compensations/suspension`
- **业务场景** [发起欠费冻结通知](interactions.md#cap-write-route-branch-relation-request-susp-2954ac8e14df206c4a2e2811741544b5a9b8a9f0e7e63790680f50568846f26d)
- **关联验收** [457 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

<a id="implementation-task-ee3b79d97289a32ff09b3214425f0d012798ebd090958d12c3edec94f1707f2c"></a>

#### [Implement 登记用量凭证](slices/cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08.json)

- **先完成** [Implement 发起额度申请，开启一个有截止时间的履约窗口](#implementation-task-349cd42f394223261a3f6687de39aa876a6434a5ff7799691a74c5be28aa0aae)
- **调用入口** `POST /usage-grants/{usageGrantId}/confirmation`
- **业务场景** [登记用量凭证](interactions.md#cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08)
- **关联验收** [1694 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

<a id="implementation-task-1bf73bde860e7cd49ed371c9c4d2604fea2dd1d583ec1b24977fe8d8a39aec3a"></a>

#### [Implement 登记订阅恢复回执](slices/cap-write-route-confirm-1abff0cb-95e9-5e09-a-dd6f052c967cf333068f6ac4fea25741f12250598c94dc74f8c0563e864e531f.json)

- **先完成** [Implement 登记补缴到账回执](#implementation-task-1794df12655ce9e95c8a77a5b5fd78e127029bd415229870fbf5526d90e099cd)
- **调用入口** `POST /api-subscriptions/{contractId}/arrears/confirmation/restoration`
- **业务场景** [登记订阅恢复回执](interactions.md#cap-write-route-confirm-1abff0cb-95e9-5e09-a-dd6f052c967cf333068f6ac4fea25741f12250598c94dc74f8c0563e864e531f)
- **关联验收** [152 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

<a id="implementation-task-1794df12655ce9e95c8a77a5b5fd78e127029bd415229870fbf5526d90e099cd"></a>

#### [Implement 登记补缴到账回执](slices/cap-write-route-confirm-dc99c48e-681c-5ffe-a-ad2edecb328cd4ba9322b6a6f3ebe2443d18fc9cb7b9e03039f8191e8b52e1a7.json)

- **先完成** [Implement 发起补缴申请，开启一个有截止时间的履约窗口](#implementation-task-590ede4e23d2e4f9fbeee0dabc600ca1dc4abb9df1ca1b8c7ab0a573c0af9a2c)
- **调用入口** `POST /api-subscriptions/{contractId}/arrears/confirmation/arrears`
- **业务场景** [登记补缴到账回执](interactions.md#cap-write-route-confirm-dc99c48e-681c-5ffe-a-ad2edecb328cd4ba9322b6a6f3ebe2443d18fc9cb7b9e03039f8191e8b52e1a7)
- **关联验收** [222 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

<a id="implementation-task-3dd36b91e8e166c41587390cec56cac2c47466e4702f14391a712bb92d16c6f8"></a>

#### [Implement 登记用量账单](slices/cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9.json)

- **先完成** [Implement 发起账期结算申请，开启一个有截止时间的履约窗口](#implementation-task-1176e7e26736c00fb51102c9e2722d94158b8e450949fdc989e7f8f141b6184b)
- **调用入口** `POST /billings/{billingId}/confirmation`
- **业务场景** [登记用量账单](interactions.md#cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9)
- **关联验收** [826 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

<a id="implementation-task-1176e7e26736c00fb51102c9e2722d94158b8e450949fdc989e7f8f141b6184b"></a>

#### [Implement 发起账期结算申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247.json)

- **先完成** [Implement 登记用量凭证](#implementation-task-ee3b79d97289a32ff09b3214425f0d012798ebd090958d12c3edec94f1707f2c) · [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `POST /api-subscriptions/{contractId}/billings`
- **业务场景** [发起账期结算申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247)
- **关联验收** [765 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

<a id="implementation-task-349cd42f394223261a3f6687de39aa876a6434a5ff7799691a74c5be28aa0aae"></a>

#### [Implement 发起额度申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7.json)

- **先完成** [Implement 登记用量凭证](#implementation-task-ee3b79d97289a32ff09b3214425f0d012798ebd090958d12c3edec94f1707f2c) · [Implement 登记订阅恢复回执](#implementation-task-1bf73bde860e7cd49ed371c9c4d2604fea2dd1d583ec1b24977fe8d8a39aec3a) · [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `POST /api-subscriptions/{contractId}/usage-grants`
- **业务场景** [发起额度申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7)
- **关联验收** [1939 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

<a id="implementation-task-9c9a10d43f8ac1b0430d99d41e2b5bee4bc1770cae77cdb4954f56f219839de3"></a>

#### [Implement 发起账单付款申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369.json)

- **先完成** [Implement 登记用量账单](#implementation-task-3dd36b91e8e166c41587390cec56cac2c47466e4702f14391a712bb92d16c6f8)
- **调用入口** `POST /api-subscriptions/{contractId}/usage-payment`
- **业务场景** [发起账单付款申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369)
- **关联验收** [656 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

<a id="implementation-task-590ede4e23d2e4f9fbeee0dabc600ca1dc4abb9df1ca1b8c7ab0a573c0af9a2c"></a>

#### [Implement 发起补缴申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-ccd0af2c-cfdf-540c-a-07ab8725088cfae37ff981b81958352dcadadfd3a6ccb7048f0320e4ce9a2267.json)

- **先完成** [Implement 发起欠费冻结通知](#implementation-task-3ac3ad3b35644ec783e96fb780402ffdc7228c42ee96fc5e237e0e82e470e8af) · [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `POST /api-subscriptions/{contractId}/arrears`
- **业务场景** [发起补缴申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-ccd0af2c-cfdf-540c-a-07ab8725088cfae37ff981b81958352dcadadfd3a6ccb7048f0320e4ce9a2267)
- **关联验收** [263 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-47c6381921e286a2193f02be4074f6a58834481d5b7417b31bd6e40e64a00173"></a>

#### [Verify 发起欠费冻结通知](slices/cap-write-route-branch-relation-request-susp-2954ac8e14df206c4a2e2811741544b5a9b8a9f0e7e63790680f50568846f26d.json)

- **先完成** [Implement 发起欠费冻结通知](#implementation-task-3ac3ad3b35644ec783e96fb780402ffdc7228c42ee96fc5e237e0e82e470e8af)
- **调用入口** `POST /api-subscriptions/{contractId}/usage-payment/compensations/suspension`
- **业务场景** [发起欠费冻结通知](interactions.md#cap-write-route-branch-relation-request-susp-2954ac8e14df206c4a2e2811741544b5a9b8a9f0e7e63790680f50568846f26d)
- **完成判据** [457 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

<a id="implementation-task-69adec083bffd2b35214831b6677022ec2d71e8cfb7b5bd19cfc20f36f165310"></a>

#### [Verify 登记用量凭证](slices/cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08.json)

- **先完成** [Implement 登记用量凭证](#implementation-task-ee3b79d97289a32ff09b3214425f0d012798ebd090958d12c3edec94f1707f2c)
- **调用入口** `POST /usage-grants/{usageGrantId}/confirmation`
- **业务场景** [登记用量凭证](interactions.md#cap-write-route-confirm-02aef249-c4dc-5ec5-a-7e2f552bada2e26b0ffa99263031d804ec74b9a95f1b0aa1e8ea5ab70edfdd08)
- **完成判据** [1694 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

<a id="implementation-task-a168cf3853f17e60e61475527fed5164016079ac083a8a0a606653eb053f8a81"></a>

#### [Verify 登记订阅恢复回执](slices/cap-write-route-confirm-1abff0cb-95e9-5e09-a-dd6f052c967cf333068f6ac4fea25741f12250598c94dc74f8c0563e864e531f.json)

- **先完成** [Implement 登记订阅恢复回执](#implementation-task-1bf73bde860e7cd49ed371c9c4d2604fea2dd1d583ec1b24977fe8d8a39aec3a)
- **调用入口** `POST /api-subscriptions/{contractId}/arrears/confirmation/restoration`
- **业务场景** [登记订阅恢复回执](interactions.md#cap-write-route-confirm-1abff0cb-95e9-5e09-a-dd6f052c967cf333068f6ac4fea25741f12250598c94dc74f8c0563e864e531f)
- **完成判据** [152 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

<a id="implementation-task-d5ea108d249c4713cbabd9fe8b55e74341c6c19591a79ea98d434766d859a6b5"></a>

#### [Verify 登记补缴到账回执](slices/cap-write-route-confirm-dc99c48e-681c-5ffe-a-ad2edecb328cd4ba9322b6a6f3ebe2443d18fc9cb7b9e03039f8191e8b52e1a7.json)

- **先完成** [Implement 登记补缴到账回执](#implementation-task-1794df12655ce9e95c8a77a5b5fd78e127029bd415229870fbf5526d90e099cd)
- **调用入口** `POST /api-subscriptions/{contractId}/arrears/confirmation/arrears`
- **业务场景** [登记补缴到账回执](interactions.md#cap-write-route-confirm-dc99c48e-681c-5ffe-a-ad2edecb328cd4ba9322b6a6f3ebe2443d18fc9cb7b9e03039f8191e8b52e1a7)
- **完成判据** [222 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

<a id="implementation-task-117e51a648fd249f29147e8cd4f25e0372de8ffc4eef98bdf2ae3d45d1fabedc"></a>

#### [Verify 登记用量账单](slices/cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9.json)

- **先完成** [Implement 登记用量账单](#implementation-task-3dd36b91e8e166c41587390cec56cac2c47466e4702f14391a712bb92d16c6f8)
- **调用入口** `POST /billings/{billingId}/confirmation`
- **业务场景** [登记用量账单](interactions.md#cap-write-route-confirm-e6239336-288f-59ed-a-397915492c4be1135d827597e49d24a7311ad80b6143a8c3ff9f5a786bfe8db9)
- **完成判据** [826 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

<a id="implementation-task-604c98b70893520c2c8f34459d7410b1edc80fb6f232f56c6f9a616cd0dc023e"></a>

#### [Verify 发起账期结算申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247.json)

- **先完成** [Implement 发起账期结算申请，开启一个有截止时间的履约窗口](#implementation-task-1176e7e26736c00fb51102c9e2722d94158b8e450949fdc989e7f8f141b6184b)
- **调用入口** `POST /api-subscriptions/{contractId}/billings`
- **业务场景** [发起账期结算申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-2d49a039-8655-52c2-a-de4f43fd549b174e259816aeff48d576ade0bb7c67776ff83484237c98d09247)
- **完成判据** [765 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

<a id="implementation-task-e3d89d035b38f766edbcb14199a62ecf605b85e9fb07f50408024f2b6e3188a9"></a>

#### [Verify 发起额度申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7.json)

- **先完成** [Implement 发起额度申请，开启一个有截止时间的履约窗口](#implementation-task-349cd42f394223261a3f6687de39aa876a6434a5ff7799691a74c5be28aa0aae)
- **调用入口** `POST /api-subscriptions/{contractId}/usage-grants`
- **业务场景** [发起额度申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-be7764ca-6a00-5394-a-396f3179766e99253d759c2ff012c05c49b6806293e7312c09a13fad54b659d7)
- **完成判据** [1939 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

<a id="implementation-task-d053d0524e57e7d7fb30566d192016e820c67fea0b607201556ab4bec6193751"></a>

#### [Verify 发起账单付款申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369.json)

- **先完成** [Implement 发起账单付款申请，开启一个有截止时间的履约窗口](#implementation-task-9c9a10d43f8ac1b0430d99d41e2b5bee4bc1770cae77cdb4954f56f219839de3)
- **调用入口** `POST /api-subscriptions/{contractId}/usage-payment`
- **业务场景** [发起账单付款申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-c65d40c2-240c-5a81-a-508bf4980a81999007e8361fd0908a5c6ffa013be0140fe5dab22ea8972e7369)
- **完成判据** [656 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

<a id="implementation-task-c1b589484878a5b7b7f025a1ebe35e5f2c1c8014fbbd313f4365980915db413b"></a>

#### [Verify 发起补缴申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-ccd0af2c-cfdf-540c-a-07ab8725088cfae37ff981b81958352dcadadfd3a6ccb7048f0320e4ce9a2267.json)

- **先完成** [Implement 发起补缴申请，开启一个有截止时间的履约窗口](#implementation-task-590ede4e23d2e4f9fbeee0dabc600ca1dc4abb9df1ca1b8c7ab0a573c0af9a2c)
- **调用入口** `POST /api-subscriptions/{contractId}/arrears`
- **业务场景** [发起补缴申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-ccd0af2c-cfdf-540c-a-07ab8725088cfae37ff981b81958352dcadadfd3a6ccb7048f0320e4ce9a2267)
- **完成判据** [263 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 3 批

### 前端对接

<a id="implementation-task-21e574d6d0778096d84593f5de5d657414face72bcc97fd91822e79cdca6b549"></a>

#### [Implement client interactions for 读取资源集合](slices/cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2.json)

- **先完成** [Implement client interactions for 发起账期结算申请，开启一个有截止时间的履约窗口](#implementation-task-060651de8155b299a42117cb18c29a64a6bfe75ba9d66e4474a87f72eb39a9ce) · [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de)
- **调用入口** `GET /api-subscriptions/{contractId}/billings`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-1`](interactions.md#cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2--interaction-aa242fc4bd6bef00fb677a791e1eaf7a888051bbbb375ac796ab91749cb2eef7--70753d2d3179f04cf1778d499e4f6ec36485e53dc68df8bde3619c01a4b20912) · [`read.context-api-subscription-1c3d4c629cda#get-2`](interactions.md#cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2--interaction-aefff435400da2c5c111a466f3d6a36feb5736ec913d179822ab477e91a06dd7--9119df2ae2c205f9efaf4970e36f3c5962b4069afb4f6bd76999b4f3f99ab825)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-87414ec71ea20cc9f54fa7cd518711e5fba19ec212e1c70228362e9b1dbaf8f9"></a>

#### [Implement 读取资源集合](slices/cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2.json)

- **先完成** [Implement 发起账期结算申请，开启一个有截止时间的履约窗口](#implementation-task-1176e7e26736c00fb51102c9e2722d94158b8e450949fdc989e7f8f141b6184b) · [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `GET /api-subscriptions/{contractId}/billings`
- **业务场景** [读取资源集合](interactions.md#cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-7b23777c1b236c02b3c0d48ce79bd8f46c722990596bfc59065f1c6291d07642"></a>

#### [Verify 读取资源集合](slices/cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2.json)

- **先完成** [Implement 读取资源集合](#implementation-task-87414ec71ea20cc9f54fa7cd518711e5fba19ec212e1c70228362e9b1dbaf8f9)
- **调用入口** `GET /api-subscriptions/{contractId}/billings`
- **业务场景** [读取资源集合](interactions.md#cap-read-route-ledger-2d49a039-8655-52c2-ad8-673f4d3b172ea64a1737934213aac95461a0a8481bb32551f86753e69a5971c2)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 4 批

### 前端对接

<a id="implementation-task-4adba72f468521ad1203308e08f1eb0a47fe87323c069c7426e8f117849bb178"></a>

#### [Implement client interactions for 读取资源集合](slices/cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120.json)

- **先完成** [Implement client interactions for 发起额度申请，开启一个有截止时间的履约窗口](#implementation-task-ddc9f32174e0874ffe98ef7a580ec149bfd4fede750728b32658e030b5483c30) · [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de)
- **调用入口** `GET /api-subscriptions/{contractId}/usage-grants`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-4`](interactions.md#cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120--interaction-40a40c92681371a8866b31f3d3b2229cad4bb4fa2d2c9eba8764c5afe319c56e--ba8c590ad40758e662a382a91017cfc0e6798486da32d2fcd59e5cb86f30942e) · [`read.context-api-subscription-1c3d4c629cda#get-3`](interactions.md#cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120--interaction-b05e166fa394ee5c24e55c73dffc0e6c4223f2a1c825f38c785c8be084f5388b--4f58ba0f53f33b38f69a014fce6f8eb26e7cd2c4d742a3e117fcc5ff413c2015)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-1b514b5a6f2193d4649e68a04bf24806f86f0e693f5eb0abac587729e62acd16"></a>

#### [Implement 读取资源集合](slices/cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120.json)

- **先完成** [Implement 发起额度申请，开启一个有截止时间的履约窗口](#implementation-task-349cd42f394223261a3f6687de39aa876a6434a5ff7799691a74c5be28aa0aae) · [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `GET /api-subscriptions/{contractId}/usage-grants`
- **业务场景** [读取资源集合](interactions.md#cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-7bcabbc3d182764ef675071a1e970b97a9305ee854996a6a2bdd9a6c043668cd"></a>

#### [Verify 读取资源集合](slices/cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120.json)

- **先完成** [Implement 读取资源集合](#implementation-task-1b514b5a6f2193d4649e68a04bf24806f86f0e693f5eb0abac587729e62acd16)
- **调用入口** `GET /api-subscriptions/{contractId}/usage-grants`
- **业务场景** [读取资源集合](interactions.md#cap-read-route-ledger-be7764ca-6a00-5394-ae3-738f2383f0f19d8661dd42380faf08d78777d3a7fc2cb7c6b08d6faaf900f120)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 5 批

### 前端对接

<a id="implementation-task-67f0e2f9bddbb63e8cb7b9ed96b25472c87e95c5065506df789dbda1d1bec4c2"></a>

#### [Implement client interactions for 企业用量订阅列表](slices/cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2.json)

- **先完成** [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de)
- **调用入口** `GET /api-subscriptions`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-6`](interactions.md#cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2--interaction-243c4b6cf182d92b8316e4b5a77bda26c453b5fb4fc9c6ee4b7d0eac6e97474c--ef49342de5f1d234b2940dc28079bcd3f10ee97c154c006fedaf28cd35415e86) · [`read.context-api-subscription-1c3d4c629cda#get-5`](interactions.md#cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2--interaction-58d237062494028c58f7f856affe8bb9cd6493d46341879d26ed24aee30c7f31--d88c8bc2d8459110197cf69c2607450523624efb30c4b5dd43b8d37af78e10ec)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-5864125fa9a5048a42e6f6d9c907f331a73d33790fc010602170f365118c3827"></a>

#### [Implement 企业用量订阅列表](slices/cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2.json)

- **先完成** [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `GET /api-subscriptions`
- **业务场景** [企业用量订阅列表](interactions.md#cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-f57aa7d19eaa663300c053c6e0979df596df649f03c795d2373abc970211141a"></a>

#### [Verify 企业用量订阅列表](slices/cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2.json)

- **先完成** [Implement 企业用量订阅列表](#implementation-task-5864125fa9a5048a42e6f6d9c907f331a73d33790fc010602170f365118c3827)
- **调用入口** `GET /api-subscriptions`
- **业务场景** [企业用量订阅列表](interactions.md#cap-read-route-list-c7596d5f-63ca-5493-ae49--71819035a116c40b7ad3a9b6b3444e78c913ffeb35f747f850c40b03a68303a2)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 6 批

### 前端对接

<a id="implementation-task-6ba561ddab1dbc0d9f9d6bb62947553fe31300723bc674bdd0fcbda7c0d3ee7c"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3.json)

- **先完成** [Implement client interactions for 登记用量凭证](#implementation-task-46679514934e0e05f5b4617bfe1c473b39aa403c26d6382eef1ff3f3e8a97a37)
- **调用入口** `GET /usages/{usageId}`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-17`](interactions.md#cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3--interaction-95f1be104b24cd739a0aa57af3f72d2a29a5ed08dba62b53a1702eb56891491b--221c0267c93995a68f6795050236e93a03fa1dbe66ff04fc7367a07724abf84f) · [`read.context-api-subscription-1c3d4c629cda#get-18`](interactions.md#cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3--interaction-e0671a28d80d311e84d2eede041ceeaa9a27fcafbe7b221a8bb25ab4cc63320c--cd87fe0b6e2637b75511f7e29f7311f41420a88e5cd8515b0f67434e881a22a3)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-ca3eca41f6fc3e8bd2c4e626de531245ec31796f968346120e4ffbba997c6934"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3.json)

- **先完成** [Implement 登记用量凭证](#implementation-task-ee3b79d97289a32ff09b3214425f0d012798ebd090958d12c3edec94f1707f2c)
- **调用入口** `GET /usages/{usageId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3)
- **关联验收** [27 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-ac32e008ede934c3d1deaf6ec6b54aebcade181873ac09f95e547ec5bbec6693"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3.json)

- **先完成** [Implement 读取资源详情](#implementation-task-ca3eca41f6fc3e8bd2c4e626de531245ec31796f968346120e4ffbba997c6934)
- **调用入口** `GET /usages/{usageId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-02aef249-c4dc-5ec5-aba3--53fc647e81d785d8a8d08276d9fd52afa09d14f3c0751b847f9de4dbd10805f3)
- **完成判据** [27 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 7 批

### 前端对接

<a id="implementation-task-ac5e604a588b54692d6474894126ad75928bb289e9729d577019f42055bc4414"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df.json)

- **先完成** [Implement client interactions for 登记订阅恢复回执](#implementation-task-60b94eaac79f25eec8271a2ae5c6796bc9659641e66b39ce94ec244ad1939eed)
- **调用入口** `GET /restorations/{restorationId}`
- **业务场景** [`read.context-api-subscription-a6caed745066#get-13`](interactions.md#cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df--interaction-99e775f4bff9b418e3956f28c38194f04c7e65d1b7c00436c9cb2b69d4169af4--85743f3156415416d6750bd827de37070de21058abd48964cbc85b7d2bbaadd0) · [`read.context-api-subscription-a6caed745066#get-14`](interactions.md#cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df--interaction-f7316107ea440eec4125d702e565c369799d1978e5ba7ee06819374ccbb39d07--c7c271d10c9490390d2fc601fe62fb76450f4d160825bb4d57e030beb756a419)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-abdecb9fa2413eab8ebff1485457582c0fe535fb32dc81fa7f1b34d33adb91b4"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df.json)

- **先完成** [Implement 登记订阅恢复回执](#implementation-task-1bf73bde860e7cd49ed371c9c4d2604fea2dd1d583ec1b24977fe8d8a39aec3a)
- **调用入口** `GET /restorations/{restorationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df)
- **关联验收** [26 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-387d7893a60ef39f059520b1eabcc61955a1bb792d552a6b77f3ea0b8bac654b"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df.json)

- **先完成** [Implement 读取资源详情](#implementation-task-abdecb9fa2413eab8ebff1485457582c0fe535fb32dc81fa7f1b34d33adb91b4)
- **调用入口** `GET /restorations/{restorationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-1abff0cb-95e9-5e09-a185--78c26e9ae196585a33c2f5e95607faf00cd33c86dc5cbe3dc5b01205494e33df)
- **完成判据** [26 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 8 批

### 前端对接

<a id="implementation-task-fc8e6d750ccf4321228a98809069881821020ebde3b5b488a43fc1e0ff7c3d4b"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5.json)

- **先完成** [Implement client interactions for 发起账期结算申请，开启一个有截止时间的履约窗口](#implementation-task-060651de8155b299a42117cb18c29a64a6bfe75ba9d66e4474a87f72eb39a9ce)
- **调用入口** `GET /billings/{billingId}`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-24`](interactions.md#cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5--interaction-0c260bb751f3f360a1281db39a4062593617cf550986eb7b2fefaf322c60efaa--5ec88b100e6e8eae9c5d48aa0feecd25921797edd948c0260781c2f8a636bd8d) · [`read.context-api-subscription-1c3d4c629cda#get-23`](interactions.md#cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5--interaction-6a1a4f354c2046741dc40da61a117b338688a4c50f83d02d36e3df3883d9fc32--b6eafbd74e023736daad8c6f235321aacfc13731f13db99e03a6a0fd67deda88)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-b4dee58faae97cee71e3bd1574fe46ead7ac0c34a3f068e408c79354933bc9d7"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5.json)

- **先完成** [Implement 发起账期结算申请，开启一个有截止时间的履约窗口](#implementation-task-1176e7e26736c00fb51102c9e2722d94158b8e450949fdc989e7f8f141b6184b)
- **调用入口** `GET /billings/{billingId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5)
- **关联验收** [430 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-6b3bcfcb286705583a13f6c8d9c24725d03937cf11ac9d924a85dbd3900522fc"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5.json)

- **先完成** [Implement 读取资源详情](#implementation-task-b4dee58faae97cee71e3bd1574fe46ead7ac0c34a3f068e408c79354933bc9d7)
- **调用入口** `GET /billings/{billingId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-2d49a039-8655-52c2-ad87--ad37c600e0b8b66e763fd330d35ba93a684baa07fd9ec0d6b4e4f7f89eb54dc5)
- **完成判据** [430 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 9 批

### 前端对接

<a id="implementation-task-79adf4dfd576be073867f349c075a5fd7978d71618726d40f06aed7fd1f1943b"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d.json)

- **先完成** [Implement client interactions for 发起额度申请，开启一个有截止时间的履约窗口](#implementation-task-ddc9f32174e0874ffe98ef7a580ec149bfd4fede750728b32658e030b5483c30)
- **调用入口** `GET /usage-grants/{usageGrantId}`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-25`](interactions.md#cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d--interaction-461943e53ce7c2dcd5fc4fddceca00f07b69e17a725680e73311f0511d4b86d0--64339eaa8edbe62f2de534676f337240be33576ad74951d8e13d28a7581d4c10) · [`read.context-api-subscription-1c3d4c629cda#get-26`](interactions.md#cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d--interaction-d7cee3850218ac6ccf68c272d6d32b4ebf9e0f40995554bf189a7fd8da175bac--4ee16735aa2bd190442af2ae98a13892beafa8bbd032d054a89620dc9e6735f9)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-c9fdd0cc6900b424a9b727d69e18e302d3afd669689c418810dd780579134868"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d.json)

- **先完成** [Implement 登记用量凭证](#implementation-task-ee3b79d97289a32ff09b3214425f0d012798ebd090958d12c3edec94f1707f2c) · [Implement 发起额度申请，开启一个有截止时间的履约窗口](#implementation-task-349cd42f394223261a3f6687de39aa876a6434a5ff7799691a74c5be28aa0aae)
- **调用入口** `GET /usage-grants/{usageGrantId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d)
- **关联验收** [1547 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-e7ee28be60a094df8503700a14d3979414172d10ee127286fd180bc90f6df559"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d.json)

- **先完成** [Implement 读取资源详情](#implementation-task-c9fdd0cc6900b424a9b727d69e18e302d3afd669689c418810dd780579134868)
- **调用入口** `GET /usage-grants/{usageGrantId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-be7764ca-6a00-5394-ae30--3b681f04e9f5672a04b83bbc9221aadd2b1375752cc2c5438071979547a63c3d)
- **完成判据** [1547 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 10 批

### 前端对接

<a id="implementation-task-c827ee60d9b90ed404fc4834e4c6c65cafcf76301bf16430b48b80c519592045"></a>

#### [Implement client interactions for 登记超额缴费回执](slices/cap-write-route-confirm-e3a59f9d-6245-5fe8-a-a25e2bd92c17eba6b2d0006b3d6321cb3ca94cfb3072d03e6201843c7c279f8e.json)

- **先完成** [Implement client interactions for 发起账单付款申请，开启一个有截止时间的履约窗口](#implementation-task-07d7050ff3b2dba3cb6c55130794a0a46541a2a105ec207c2b509973aa95fc7d)
- **调用入口** `POST /api-subscriptions/{contractId}/usage-payment/confirmation`
- **业务场景** [`within-quota-and-overage-paid#paid`](interactions.md#cap-write-route-confirm-e3a59f9d-6245-5fe8-a-a25e2bd92c17eba6b2d0006b3d6321cb3ca94cfb3072d03e6201843c7c279f8e--interaction-7a7ce8fbed6c8129d4a57f5d08df550bb4f41705beec92739598cc13b79e4ec1--a78edd4efaf37da10555d7f95e317c956b0462bf835bb474c77bb9b41f2e25fe) · [`read.context-api-subscription-1c3d4c629cda` / `within-quota-and-overage-paid#paid`](interactions.md#cap-write-route-confirm-e3a59f9d-6245-5fe8-a-a25e2bd92c17eba6b2d0006b3d6321cb3ca94cfb3072d03e6201843c7c279f8e--interaction-7a7ce8fbed6c8129d4a57f5d08df550bb4f41705beec92739598cc13b79e4ec1--90284a5553ecf0228167920a4e38717953aee7a10b40c700eddbca738a77f4ed)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-ceb9188989f3baf16d90d5c9b54ad65a69bffa64e9952e50f48dee61ae018b2e"></a>

#### [Implement 登记超额缴费回执](slices/cap-write-route-confirm-e3a59f9d-6245-5fe8-a-a25e2bd92c17eba6b2d0006b3d6321cb3ca94cfb3072d03e6201843c7c279f8e.json)

- **先完成** [Implement 发起账单付款申请，开启一个有截止时间的履约窗口](#implementation-task-9c9a10d43f8ac1b0430d99d41e2b5bee4bc1770cae77cdb4954f56f219839de3)
- **调用入口** `POST /api-subscriptions/{contractId}/usage-payment/confirmation`
- **业务场景** [登记超额缴费回执](interactions.md#cap-write-route-confirm-e3a59f9d-6245-5fe8-a-a25e2bd92c17eba6b2d0006b3d6321cb3ca94cfb3072d03e6201843c7c279f8e)
- **关联验收** [162 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-6d502b43b81554a4e07bb89ce81a5265c66bc75e0ce237d79833d4fcf372b9b3"></a>

#### [Verify 登记超额缴费回执](slices/cap-write-route-confirm-e3a59f9d-6245-5fe8-a-a25e2bd92c17eba6b2d0006b3d6321cb3ca94cfb3072d03e6201843c7c279f8e.json)

- **先完成** [Implement 登记超额缴费回执](#implementation-task-ceb9188989f3baf16d90d5c9b54ad65a69bffa64e9952e50f48dee61ae018b2e)
- **调用入口** `POST /api-subscriptions/{contractId}/usage-payment/confirmation`
- **业务场景** [登记超额缴费回执](interactions.md#cap-write-route-confirm-e3a59f9d-6245-5fe8-a-a25e2bd92c17eba6b2d0006b3d6321cb3ca94cfb3072d03e6201843c7c279f8e)
- **完成判据** [162 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 11 批

### 前端对接

<a id="implementation-task-f54d69bbb1efc7a8a7860bec4c9a62a217d435e9564d9a7efe72903e37aa50cd"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5.json)

- **先完成** [Implement client interactions for 发起账单付款申请，开启一个有截止时间的履约窗口](#implementation-task-07d7050ff3b2dba3cb6c55130794a0a46541a2a105ec207c2b509973aa95fc7d)
- **调用入口** `GET /usage-payment-requests/{usagePaymentRequestId}`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-27`](interactions.md#cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5--interaction-486b70c4e1237b292d6334023e0fac0adcf3c1cca0faf0b86d5387442c0865cd--5e2247766068ab22433c386df04c66d4846e21774a2d61c3d951b9f197988ad2) · [`read.context-api-subscription-1c3d4c629cda#get-28`](interactions.md#cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5--interaction-7bb2b951a8dde4a86c7c712b558f14584be6021b7e9a19cc1dcae4bd89d97ead--092a9eb352175cb2c61d79ad7c240d9b28806e4f88d523ca8127878e777e8bbe)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-7ac18bfc5a063a18a9452585b257abeb1ed91c528c474a4ac9c234303179b42a"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5.json)

- **先完成** [Implement 发起欠费冻结通知](#implementation-task-3ac3ad3b35644ec783e96fb780402ffdc7228c42ee96fc5e237e0e82e470e8af) · [Implement 登记超额缴费回执](#implementation-task-ceb9188989f3baf16d90d5c9b54ad65a69bffa64e9952e50f48dee61ae018b2e) · [Implement 发起账单付款申请，开启一个有截止时间的履约窗口](#implementation-task-9c9a10d43f8ac1b0430d99d41e2b5bee4bc1770cae77cdb4954f56f219839de3)
- **调用入口** `GET /usage-payment-requests/{usagePaymentRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5)
- **关联验收** [762 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-badd88b72ee76468d12a3372e98c5a5cf623e4e98e3291804edb0ef9976af12a"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5.json)

- **先完成** [Implement 读取资源详情](#implementation-task-7ac18bfc5a063a18a9452585b257abeb1ed91c528c474a4ac9c234303179b42a)
- **调用入口** `GET /usage-payment-requests/{usagePaymentRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-c65d40c2-240c-5a81-a194--439158ab5119e99fb79975f6fe4d0c6c2fb0b73afb32b8eeaf19adaec6071cd5)
- **完成判据** [762 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 12 批

### 前端对接

<a id="implementation-task-aeec22eb537ae2cfabe94794f4bb741763358a208a394e397669793469eb8ef4"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467.json)

- **先完成** [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de)
- **调用入口** `GET /api-subscriptions/{contractId}`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-21`](interactions.md#cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467--interaction-7ac57de85e9a1078f42e771bfc00bb477186c987e6b0c7c0b076ac80a1022633--6c29c7e0e5b9a84969b53a70743211a6695e094681bfaefc3fd521612808d215) · [`read.context-api-subscription-1c3d4c629cda#get-22`](interactions.md#cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467--interaction-f50836b8d377416f05e265df1ddc16ed35f3ba73619aaca9a0ade40617646743--5d182d2c11107793429cad57b8acb5c7db53539e16f3c1366019db3cbf4422b0)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-c165fdf66a1c8b22ac37e489107f467218465c91e0782544be778220ffcfa914"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467.json)

- **先完成** [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `GET /api-subscriptions/{contractId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467)
- **关联验收** [18 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-5904ef7d6af80b1f0733ead6f4a69735b768423e56346641908e99eaf2dedf50"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467.json)

- **先完成** [Implement 读取资源详情](#implementation-task-c165fdf66a1c8b22ac37e489107f467218465c91e0782544be778220ffcfa914)
- **调用入口** `GET /api-subscriptions/{contractId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-c7596d5f-63ca-5493-ae49--491cb45677b667bd973f15d9a660c331ab2994a1427205b3c4cba6b69dd08467)
- **完成判据** [18 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 13 批

### 前端对接

<a id="implementation-task-e5ccaaa13d53d73c176e53a46d3d2fe3079adfa56a24eedaad2647a5444ee544"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af.json)

- **先完成** [Implement client interactions for 发起补缴申请，开启一个有截止时间的履约窗口](#implementation-task-c454f17425dfe43fca7c4d9c8f3108720bd45d377d1f04723f9eabf197217b61)
- **调用入口** `GET /arrears-requests/{arrearsRequestId}`
- **业务场景** [`read.context-api-subscription-a6caed745066#get-17`](interactions.md#cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af--interaction-7a992a1dcb24f88a16c7547c41d5a27a9a4f9b8059d2ae2fdbc01828c924d9f6--5cd90a88f826951e7bdc6fb4c27fdea627f52739684eea33bbbfab4d56ae5a61) · [`read.context-api-subscription-a6caed745066#get-18`](interactions.md#cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af--interaction-966b52e39e94eac5476c23f3e4157b47b152dcf241fe064b72155b1b350753c0--f86249b4576abcfbcf1cf0caf821a1b569225b009b1242e6d62f0304a30e418b)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-4ec1ca3a3deba3b400f6f6d6553a5fd7ba88b5c91220042681be71d5d40f8fb5"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af.json)

- **先完成** [Implement 发起补缴申请，开启一个有截止时间的履约窗口](#implementation-task-590ede4e23d2e4f9fbeee0dabc600ca1dc4abb9df1ca1b8c7ab0a573c0af9a2c)
- **调用入口** `GET /arrears-requests/{arrearsRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af)
- **关联验收** [143 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-ed10fd12a556967dbdef18c87cd6ccdf9309780d3037245574e0ee7fc4cdab4d"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af.json)

- **先完成** [Implement 读取资源详情](#implementation-task-4ec1ca3a3deba3b400f6f6d6553a5fd7ba88b5c91220042681be71d5d40f8fb5)
- **调用入口** `GET /arrears-requests/{arrearsRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-ccd0af2c-cfdf-540c-a2f6--f1bda78962828eabd2963c18d2425a608eb4af8f54eb1ce0bea1ba5e911be2af)
- **完成判据** [143 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 14 批

### 前端对接

<a id="implementation-task-c7fd18ddb7936156cb63893ba4dbbf56d8a2554c96b7412df1012c0c62772e6f"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e.json)

- **先完成** [Implement client interactions for 登记补缴到账回执](#implementation-task-6ecea3daba53be53908baf507f471ceb9070a32aeeb351a3a50d133df8edebca)
- **调用入口** `GET /arrears-confirmations/{arrearsConfirmationId}`
- **业务场景** [`read.context-api-subscription-a6caed745066#get-12`](interactions.md#cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e--interaction-1fcd4e601084aa737a77e675edcc73ba4589faafb3ba612c0a71c50de0512861--c48b0564b9da13ea5724dbc426b43d3be7eaa2b2ba98c9b34167e87e560eb5cc) · [`read.context-api-subscription-a6caed745066#get-11`](interactions.md#cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e--interaction-f65218e23f45878f39ec07bf74e37d7912f98ff15d5bf8a5070e8de1d9a7754e--59e1808570f3e1e88b186b948b9208a5bab1d58a02f973789eab9c44f9ac5261)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-88d27252e862bdc4be2c3de1c9a727195e207fe04aa2ac804129e15648d6ca40"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e.json)

- **先完成** [Implement 登记补缴到账回执](#implementation-task-1794df12655ce9e95c8a77a5b5fd78e127029bd415229870fbf5526d90e099cd)
- **调用入口** `GET /arrears-confirmations/{arrearsConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e)
- **关联验收** [32 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-c7f14344542831f1db5aa87948bba4a8288b1311ec2d70385cb03af0302b55d2"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e.json)

- **先完成** [Implement 读取资源详情](#implementation-task-88d27252e862bdc4be2c3de1c9a727195e207fe04aa2ac804129e15648d6ca40)
- **调用入口** `GET /arrears-confirmations/{arrearsConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-dc99c48e-681c-5ffe-a0e1--4de52cc5be00fe4a57a652fb56186c4ea4861338784b60243da0efd29a81442e)
- **完成判据** [32 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 15 批

### 前端对接

<a id="implementation-task-4023870de42bbfe0f05031a96515356c73565132fc61785dc58e3a2813fc0016"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768.json)

- **先完成** [Implement client interactions for 登记超额缴费回执](#implementation-task-c827ee60d9b90ed404fc4834e4c6c65cafcf76301bf16430b48b80c519592045)
- **调用入口** `GET /usage-payment-confirmations/{usagePaymentConfirmationId}`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-20`](interactions.md#cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768--interaction-a297089ba276bc76d461375514767dcf5c156e1d36b1a8d33f3c728d654ea2f7--fc85e5c22086cd5681145636fe6ea3d0d29aa54b79893c0debbc7607bc1305db) · [`read.context-api-subscription-1c3d4c629cda#get-19`](interactions.md#cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768--interaction-a3c55ac14c7ae7892dc6d38bcb94d45406a2924a8303c873665876c43ac0dff1--041daad9d96b2267cded6ae0e73e3d3b2c26e26375333abb198fb13037580525)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-3057689e2b1d501fd743f62dece91faaffda42d193e32001fb8d41c1527678fc"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768.json)

- **先完成** [Implement 登记超额缴费回执](#implementation-task-ceb9188989f3baf16d90d5c9b54ad65a69bffa64e9952e50f48dee61ae018b2e)
- **调用入口** `GET /usage-payment-confirmations/{usagePaymentConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-e7756f9c05d56b39078770b65490ad6920490bfb89797951e04c168c1548357f"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768.json)

- **先完成** [Implement 读取资源详情](#implementation-task-3057689e2b1d501fd743f62dece91faaffda42d193e32001fb8d41c1527678fc)
- **调用入口** `GET /usage-payment-confirmations/{usagePaymentConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-e3a59f9d-6245-5fe8-a32d--6f17ee89b8558372fb16e2891a646ee80fb2bb09ded7c9fb435ff3730200a768)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 16 批

### 前端对接

<a id="implementation-task-cafaed1ddc3055f16434f61c64a6852eaed7021a6b4ad9a050a04f17a65fcd7c"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7.json)

- **先完成** [Implement client interactions for 登记用量账单](#implementation-task-5ee2f429309d86dab76a8192d1e9661aa5155e6d4cc62d255fae348c3c2212a8)
- **调用入口** `GET /statements/{statementId}`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-15`](interactions.md#cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7--interaction-5136428a5ba76192b985cd49b74419a00d8d0b8f61463a1e2ae9cda78d9d787c--3c459eaf0d6e875ce83eba54db86e9c6193f5c5bc24920f9e79cfeed2540a52e) · [`read.context-api-subscription-1c3d4c629cda#get-16`](interactions.md#cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7--interaction-f3884737e3d69459771c994a5f99154d51309e2bdb40c29b36306f1d5644150c--be2b1433129a6699d96c2b4974875f6facbdcdb72aeb18effddf9ffbb0eb5d87)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-5b8aa6dad3553b9c76c5357fd3a29d6585612b8b7f60c5865bf5f50696ad7ab9"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7.json)

- **先完成** [Implement 登记用量账单](#implementation-task-3dd36b91e8e166c41587390cec56cac2c47466e4702f14391a712bb92d16c6f8)
- **调用入口** `GET /statements/{statementId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7)
- **关联验收** [32 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-631ca4a138cdfa94c2def5b7c376ba8c71c2421e20d16f5deb9b1ace99344ef8"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7.json)

- **先完成** [Implement 读取资源详情](#implementation-task-5b8aa6dad3553b9c76c5357fd3a29d6585612b8b7f60c5865bf5f50696ad7ab9)
- **调用入口** `GET /statements/{statementId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-e6239336-288f-59ed-a143--87195db12d355ec3080372e877d0a1612f3262a39b52810cf0784281d3c4c4f7)
- **完成判据** [32 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 17 批

### 前端对接

<a id="implementation-task-2bda09dd59b7f05b506d42a341147b48009c217e8cf29d896757ed3e0e458a61"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210.json)

- **先完成** [Implement client interactions for 发起欠费冻结通知](#implementation-task-a4e5c316fa6c791ee2f081268a53e599dbba8c743555aac4f1c364e776d898c3)
- **调用入口** `GET /suspension-requests/{suspensionRequestId}`
- **业务场景** [`read.context-api-subscription-a6caed745066#get-20`](interactions.md#cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210--interaction-2c3a4b02778a72a0eb0946b913296eca992ff2e2497fbdbacb3ddd6d3d10e95e--2de5a80d88d01fe150806e5b5cdfa9d90fb35fc1ad3edb08a9e33a7606ad27ad) · [`read.context-api-subscription-a6caed745066#get-19`](interactions.md#cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210--interaction-dbcb1e0dba3f08ff8fb8f93119c455021b98617a374450d03ffeb020872a0765--0d8fa4003c23a73c653a14de445f96f76c4a13deab57cdaf54b853bdfeabc80d)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-f34508ed5e8602da70d558a6c62a2650dbd4feef1f939d3322bec2cfe9ea4b0e"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210.json)

- **先完成** [Implement 发起欠费冻结通知](#implementation-task-3ac3ad3b35644ec783e96fb780402ffdc7228c42ee96fc5e237e0e82e470e8af)
- **调用入口** `GET /suspension-requests/{suspensionRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210)
- **关联验收** [270 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-9ca69699ce71c8edd3a7de96f6f092b55ef973df8529e067a1851b8b8ccc5ef8"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210.json)

- **先完成** [Implement 读取资源详情](#implementation-task-f34508ed5e8602da70d558a6c62a2650dbd4feef1f939d3322bec2cfe9ea4b0e)
- **调用入口** `GET /suspension-requests/{suspensionRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-e8864ca3-4e1b-553e-ad4c--3f046481b9e5fe8ae7baf98157c24611d2419a9d081280a0d6807b372b100210)
- **完成判据** [270 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 18 批

### 前端对接

<a id="implementation-task-3bfc32f1f0c7bac17673a61532dc99b682332c2bb6656a900a65673a44c12606"></a>

#### [Implement client interactions for 登记订阅冻结回执](slices/cap-write-route-confirm-f312049b-acde-5e0a-a-6196b322e031c1e7477013da9ecd0c5366e0097b7e308efd24c0f4546d373da6.json)

- **先完成** [Implement client interactions for 发起欠费冻结通知](#implementation-task-a4e5c316fa6c791ee2f081268a53e599dbba8c743555aac4f1c364e776d898c3)
- **调用入口** `POST /suspension-requests/{suspensionRequestId}/confirmation`
- **业务场景** [`delinquent-suspend-and-restore#suspended`](interactions.md#cap-write-route-confirm-f312049b-acde-5e0a-a-6196b322e031c1e7477013da9ecd0c5366e0097b7e308efd24c0f4546d373da6--interaction-0c784625de82db394c63b58bf773edc03d8b9872931cb959e0266e9b7be48ea2--f0366a11a6eaf1b32bf0f1be0189253e1e442d9e1f45c707a3a7c9ef11d2c117) · [`read.context-api-subscription-a6caed745066` / `delinquent-suspend-and-restore#suspended`](interactions.md#cap-write-route-confirm-f312049b-acde-5e0a-a-6196b322e031c1e7477013da9ecd0c5366e0097b7e308efd24c0f4546d373da6--interaction-0c784625de82db394c63b58bf773edc03d8b9872931cb959e0266e9b7be48ea2--5268139bc52a811112acac1660c053d2b64673d3887960157e254bdb2f7056d5)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-6e28a54123df825f6ffd12fa6b1a28778aa134503fc26aa5ce3f115083e9e10d"></a>

#### [Implement 登记订阅冻结回执](slices/cap-write-route-confirm-f312049b-acde-5e0a-a-6196b322e031c1e7477013da9ecd0c5366e0097b7e308efd24c0f4546d373da6.json)

- **先完成** [Implement 发起欠费冻结通知](#implementation-task-3ac3ad3b35644ec783e96fb780402ffdc7228c42ee96fc5e237e0e82e470e8af)
- **调用入口** `POST /suspension-requests/{suspensionRequestId}/confirmation`
- **业务场景** [登记订阅冻结回执](interactions.md#cap-write-route-confirm-f312049b-acde-5e0a-a-6196b322e031c1e7477013da9ecd0c5366e0097b7e308efd24c0f4546d373da6)
- **关联验收** [292 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-1fe117982a4774016a913c7e7301ad2c836718f6bfea7f2f11e80f4eb8ef94c9"></a>

#### [Verify 登记订阅冻结回执](slices/cap-write-route-confirm-f312049b-acde-5e0a-a-6196b322e031c1e7477013da9ecd0c5366e0097b7e308efd24c0f4546d373da6.json)

- **先完成** [Implement 登记订阅冻结回执](#implementation-task-6e28a54123df825f6ffd12fa6b1a28778aa134503fc26aa5ce3f115083e9e10d)
- **调用入口** `POST /suspension-requests/{suspensionRequestId}/confirmation`
- **业务场景** [登记订阅冻结回执](interactions.md#cap-write-route-confirm-f312049b-acde-5e0a-a-6196b322e031c1e7477013da9ecd0c5366e0097b7e308efd24c0f4546d373da6)
- **完成判据** [292 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 19 批

### 前端对接

<a id="implementation-task-10ba8a40d9111fdec8b1275839aff5378cd96ad8381c29111f916b62f2d54598"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd.json)

- **先完成** [Implement client interactions for 登记订阅冻结回执](#implementation-task-3bfc32f1f0c7bac17673a61532dc99b682332c2bb6656a900a65673a44c12606)
- **调用入口** `GET /suspension-confirmations/{suspensionConfirmationId}`
- **业务场景** [`read.context-api-subscription-a6caed745066#get-16`](interactions.md#cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd--interaction-4cec62bb61bd027c11285530ac56fa8c67b7e17b1dda281b10cf8f650020a1c1--bc772e511d4f61748f09592a3a174ffcb6f753773f846911e4c35e147c506dc8) · [`read.context-api-subscription-a6caed745066#get-15`](interactions.md#cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd--interaction-8b4c385de70c53bc3a1dea1a73608c06eaf3948c9d9ff21a0690819f2dbd20c8--197c098f912aecc7fe6530ab38f154e273f35265616510dcffa20911d0216880)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-e96121dfd1fc224981f852fb663b368726328dc2a2d71de1447c77a452ef10d0"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd.json)

- **先完成** [Implement 登记订阅冻结回执](#implementation-task-6e28a54123df825f6ffd12fa6b1a28778aa134503fc26aa5ce3f115083e9e10d)
- **调用入口** `GET /suspension-confirmations/{suspensionConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-c8ccc4e008f53603962c3d84c3d61484ac535b7ef054a5bfb3f7d74b1799a98b"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd.json)

- **先完成** [Implement 读取资源详情](#implementation-task-e96121dfd1fc224981f852fb663b368726328dc2a2d71de1447c77a452ef10d0)
- **调用入口** `GET /suspension-confirmations/{suspensionConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-f312049b-acde-5e0a-a961--65af9854c673685946371d417165ce4e38661960dcfd2df90dd48df59275fecd)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 20 批

### 前端对接

<a id="implementation-task-8359064bf1ebda582496e7b732b08a1e021aeb5517f688de119768301f9c5624"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936.json)

- **先完成** [Implement client interactions for 登记用量账单](#implementation-task-5ee2f429309d86dab76a8192d1e9661aa5155e6d4cc62d255fae348c3c2212a8) · [Implement client interactions for 发起账期结算申请，开启一个有截止时间的履约窗口](#implementation-task-060651de8155b299a42117cb18c29a64a6bfe75ba9d66e4474a87f72eb39a9ce)
- **调用入口** `GET /billings/{billingId}/confirmation`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-9`](interactions.md#cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936--interaction-2197c4b201c115b376cb3e99c3a78ccd9790e218d33486a784cbc889dc9595ed--e6cecdfed6e180e86d2f3cd88780b05d453b25ca793927dc0e21c69c4321c7ad) · [`read.context-api-subscription-1c3d4c629cda#get-10`](interactions.md#cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936--interaction-35db4bd6dd65953850faa9b66f2a4f803ce1116b84d475ab7c1984016c7acb15--2a136ccc442b4a778106fed180ec092ced3a50d386cf759fb5ad58f45e23423b)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-cd55200f83b9e6da238e06ac6c97bd9231be25b55782a5ab78abc3bfb7e3f6a4"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936.json)

- **先完成** [Implement 登记用量账单](#implementation-task-3dd36b91e8e166c41587390cec56cac2c47466e4702f14391a712bb92d16c6f8) · [Implement 发起账期结算申请，开启一个有截止时间的履约窗口](#implementation-task-1176e7e26736c00fb51102c9e2722d94158b8e450949fdc989e7f8f141b6184b)
- **调用入口** `GET /billings/{billingId}/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-82474ca0cbce92524cd6f0a701c044d1bf708057ce9ef7ae37face9312ea0f92"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936.json)

- **先完成** [Implement 读取资源详情](#implementation-task-cd55200f83b9e6da238e06ac6c97bd9231be25b55782a5ab78abc3bfb7e3f6a4)
- **调用入口** `GET /billings/{billingId}/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-2d49a039-8655-52c2--731129bf096b786a7d0d3cd599db203d2abb2c67c97b3917647c43cff5bb6936)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 21 批

### 前端对接

<a id="implementation-task-faf9618ee7c3630dbfaefc03b2bc2195e1b9a7cc175ed81bbd4f5617e7df202a"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c.json)

- **先完成** [Implement client interactions for 登记用量凭证](#implementation-task-46679514934e0e05f5b4617bfe1c473b39aa403c26d6382eef1ff3f3e8a97a37) · [Implement client interactions for 发起额度申请，开启一个有截止时间的履约窗口](#implementation-task-ddc9f32174e0874ffe98ef7a580ec149bfd4fede750728b32658e030b5483c30)
- **调用入口** `GET /usage-grants/{usageGrantId}/confirmation`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-11`](interactions.md#cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c--interaction-74a766ad6a4bc8079eb1cca89dc276b135f702fa417aa06ddf1e8b02267bc97e--eae1b66d0a42d89d5c3e644a1f00e36f1ade00621557d8a6bf67ce267ead99e1) · [`read.context-api-subscription-1c3d4c629cda#get-12`](interactions.md#cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c--interaction-7d753500b591e18855da7609d153267a3d0d6dbe1f4d9acf09cc7c517262ab08--95f830298f8c9ebf688988fa65df1d5324eca836c537f90917083301cfd1eded)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-eb5d91db2de9293bca070add821f329f27d14c6ede575b5ca711ea3ac7003697"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c.json)

- **先完成** [Implement 登记用量凭证](#implementation-task-ee3b79d97289a32ff09b3214425f0d012798ebd090958d12c3edec94f1707f2c) · [Implement 发起额度申请，开启一个有截止时间的履约窗口](#implementation-task-349cd42f394223261a3f6687de39aa876a6434a5ff7799691a74c5be28aa0aae)
- **调用入口** `GET /usage-grants/{usageGrantId}/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c)
- **关联验收** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-300dcc03a76c3a0c9e092306c31e1775be65441e55fb781ce1d0527f6b9ff120"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c.json)

- **先完成** [Implement 读取资源详情](#implementation-task-eb5d91db2de9293bca070add821f329f27d14c6ede575b5ca711ea3ac7003697)
- **调用入口** `GET /usage-grants/{usageGrantId}/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-be7764ca-6a00-5394--e11944bee83bd1876307606b90dcf136b0c1d21b8e73bdc8da988d7a16b2207c)
- **完成判据** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 22 批

### 前端对接

<a id="implementation-task-5238adcd08747b2e6fdd643ff8e0dcb857fe1d93f81429b914f2a1bba59bcca5"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a.json)

- **先完成** [Implement client interactions for 登记超额缴费回执](#implementation-task-c827ee60d9b90ed404fc4834e4c6c65cafcf76301bf16430b48b80c519592045) · [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de)
- **调用入口** `GET /api-subscriptions/{contractId}/usage-payment/confirmation`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-13`](interactions.md#cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a--interaction-0e1cd4030fbea45c553d0af5b0199a37c2605a4c500a1cda8c440b20f51b1cdd--f87f689be536301a221d4915ae110f41c7747e7e3790e7b03d49f764789e48b9) · [`read.context-api-subscription-1c3d4c629cda#get-14`](interactions.md#cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a--interaction-9b01ba2034a79566c217d6ed31f7a6c52f84edf9a1a4e259f8695e0ccade2e77--c65b5c7fd0360936544f9bf280b400b0a7a83c3b9dd70488efefb19f41260015)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-bb00e214c6906aa6ca5168484f0f3962fda0bd5929838563651ef4c2ae5e1da0"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a.json)

- **先完成** [Implement 登记超额缴费回执](#implementation-task-ceb9188989f3baf16d90d5c9b54ad65a69bffa64e9952e50f48dee61ae018b2e) · [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `GET /api-subscriptions/{contractId}/usage-payment/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-a9e11fd4bab13463c95ddcd888a4a4023e397a99ab6fb923885f7cb7b3ee2e50"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a.json)

- **先完成** [Implement 读取资源详情](#implementation-task-bb00e214c6906aa6ca5168484f0f3962fda0bd5929838563651ef4c2ae5e1da0)
- **调用入口** `GET /api-subscriptions/{contractId}/usage-payment/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-c65d40c2-240c-5a81--6a6a66d760f073302b127d41eebb0697b21f3a990cec45799cfd06cc2dba151a)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 23 批

### 前端对接

<a id="implementation-task-927d6319ae23af022388a7e620121060a34331fc51a06375e0c703785a977736"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272.json)

- **先完成** [Implement client interactions for 发起欠费冻结通知](#implementation-task-a4e5c316fa6c791ee2f081268a53e599dbba8c743555aac4f1c364e776d898c3) · [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de)
- **调用入口** `GET /api-subscriptions/{contractId}/usage-payment/compensations/suspension`
- **业务场景** [`read.context-api-subscription-a6caed745066#get-10`](interactions.md#cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272--interaction-37627ef2ee7c748698c6661b7c8e82cde0020a0600402fc18e27f0619091328f--2782ce485ab2e3c2462ecdd689f29d51fc3056119526da3b80c4be9922df489d) · [`read.context-api-subscription-a6caed745066#get-9`](interactions.md#cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272--interaction-aa7b21cb01297be2a87b18d8f75d8b5ee25ee0c73430d34dc5947b65889d1cd4--f44a61a8131dc22184d49ca544a5dbb79752d31ba52f43343ec5e55f336fa137)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-ba892d6cb0f3fce4da19fb9bb56d612e7016bcb06d4a1e0be69e1d71fe9efbd4"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272.json)

- **先完成** [Implement 发起欠费冻结通知](#implementation-task-3ac3ad3b35644ec783e96fb780402ffdc7228c42ee96fc5e237e0e82e470e8af) · [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `GET /api-subscriptions/{contractId}/usage-payment/compensations/suspension`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272)
- **关联验收** [16 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-8a148c5232f7f49538003270e7e6ae9382288665b057a050e7d26c6675ec285f"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272.json)

- **先完成** [Implement 读取资源详情](#implementation-task-ba892d6cb0f3fce4da19fb9bb56d612e7016bcb06d4a1e0be69e1d71fe9efbd4)
- **调用入口** `GET /api-subscriptions/{contractId}/usage-payment/compensations/suspension`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-c65d40c2-240c-5a81--f2689499e758b93646562510f56d21f55df61eb73bf701265f3c691f1d4f5272)
- **完成判据** [16 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 24 批

### 前端对接

<a id="implementation-task-9b894158c1bf7558a51af7b318b6bf9dd73d786bb8a70ac7e63b83b45b25e79a"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5.json)

- **先完成** [Implement client interactions for 发起补缴申请，开启一个有截止时间的履约窗口](#implementation-task-c454f17425dfe43fca7c4d9c8f3108720bd45d377d1f04723f9eabf197217b61) · [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de)
- **调用入口** `GET /api-subscriptions/{contractId}/arrears`
- **业务场景** [`read.context-api-subscription-a6caed745066#get-2`](interactions.md#cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5--interaction-7ee52cfeaa1fa18c20045475cabbe693ab297f6b732ea161411e091e05348137--eba9dde41482ac996460e1ac27e167fd92c0822569e94c026048356865ce228f) · [`read.context-api-subscription-a6caed745066#get-1`](interactions.md#cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5--interaction-874a0b70b37816b6c5a295084e3725fead876c16b0d375adc4a1b4bde4ed0d72--f85ad5713ae5ef2a584d9ae5462b1243f22f38d3346dec3785bd694173ccf1ef)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-ca8645ae3aceae44478ace6d016323ce5d88444b7c8c950933d3dd01442fc984"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5.json)

- **先完成** [Implement 发起补缴申请，开启一个有截止时间的履约窗口](#implementation-task-590ede4e23d2e4f9fbeee0dabc600ca1dc4abb9df1ca1b8c7ab0a573c0af9a2c) · [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `GET /api-subscriptions/{contractId}/arrears`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-e517985cefbdd94ebe64f8d1995697f4b658a70d016caf911119004adf1a3b69"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5.json)

- **先完成** [Implement 读取资源详情](#implementation-task-ca8645ae3aceae44478ace6d016323ce5d88444b7c8c950933d3dd01442fc984)
- **调用入口** `GET /api-subscriptions/{contractId}/arrears`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-c7596d5f-63ca-5493--77eb98505545f68efb9d2fa9c1bd2996812b9b4ed59d22ab31f15b6ba60ae8e5)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 25 批

### 前端对接

<a id="implementation-task-6092d819bdac44262b5f19b49c2d3646c9df7f3f1f529300aff1fd80a22727b4"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436.json)

- **先完成** [Implement client interactions for 发起账单付款申请，开启一个有截止时间的履约窗口](#implementation-task-07d7050ff3b2dba3cb6c55130794a0a46541a2a105ec207c2b509973aa95fc7d) · [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de)
- **调用入口** `GET /api-subscriptions/{contractId}/usage-payment`
- **业务场景** [`read.context-api-subscription-1c3d4c629cda#get-8`](interactions.md#cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436--interaction-6e2066cc863977261b07a12d810d0c0a04da283421aa6dcb1138894f6c9b1189--892441960685a522a3917d60d0fdfe634e0e37fcb16628bb4ddb3e9b15eb1be9) · [`read.context-api-subscription-1c3d4c629cda#get-7`](interactions.md#cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436--interaction-ced8a0eea8c211e1f754a9f06d99b69c2df94ea5e7004d76a2206e1fb42cdc3e--6bf1dca65fb6c44dc8993366a7b4cfe1017fc7238460bfdf0119438967178b07)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-c17a3c180dd58be069f2a2b812b613ba44a5c1d4ffed34f22b29e86f7acaa9fc"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436.json)

- **先完成** [Implement 发起账单付款申请，开启一个有截止时间的履约窗口](#implementation-task-9c9a10d43f8ac1b0430d99d41e2b5bee4bc1770cae77cdb4954f56f219839de3) · [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `GET /api-subscriptions/{contractId}/usage-payment`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-c6989d39a6c49b1876a1e6ef17beddcb336634345b9f9c393925c2ad87dcaee3"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436.json)

- **先完成** [Implement 读取资源详情](#implementation-task-c17a3c180dd58be069f2a2b812b613ba44a5c1d4ffed34f22b29e86f7acaa9fc)
- **调用入口** `GET /api-subscriptions/{contractId}/usage-payment`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-c7596d5f-63ca-5493--9f3675f8ab5763b3dec9c75e7e0f080a11589f38e0ada3dd1c4b49e56b04b436)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 26 批

### 前端对接

<a id="implementation-task-c56f79fba6569bb10f2e8c4a3ebcccab7b5a98b3fe4e83a1a99530519bca8f60"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d.json)

- **先完成** [Implement client interactions for 登记补缴到账回执](#implementation-task-6ecea3daba53be53908baf507f471ceb9070a32aeeb351a3a50d133df8edebca) · [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de)
- **调用入口** `GET /api-subscriptions/{contractId}/arrears/confirmation/arrears`
- **业务场景** [`read.context-api-subscription-a6caed745066#get-4`](interactions.md#cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d--interaction-7d2118b2eac49db7e504e593b2713043d461376c4bf3256b483e641b2b00f8c0--236b6f51c4cdc6450a9fca6510e3be1081795e866a2e412fad1b7e37b9780cd1) · [`read.context-api-subscription-a6caed745066#get-3`](interactions.md#cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d--interaction-c3adfc4d96420354e3ed377bb752fea630d1bda52406df77e53a01e9b3f2c4e0--d0fb18b9f5f04e37c93498076a4b03c83e95378f26606a14d10f297184b31bf1)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-4e14eca1577447550fbe50abd83def1e88cb8aabbb3d81ce04ddb649281833e8"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d.json)

- **先完成** [Implement 登记补缴到账回执](#implementation-task-1794df12655ce9e95c8a77a5b5fd78e127029bd415229870fbf5526d90e099cd) · [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `GET /api-subscriptions/{contractId}/arrears/confirmation/arrears`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d)
- **关联验收** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-17c047978b97154b33fd323cc54aef863457d8b504224dce1c4239d10beaba92"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d.json)

- **先完成** [Implement 读取资源详情](#implementation-task-4e14eca1577447550fbe50abd83def1e88cb8aabbb3d81ce04ddb649281833e8)
- **调用入口** `GET /api-subscriptions/{contractId}/arrears/confirmation/arrears`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-ccd0af2c-cfdf-540c--62779e485d4a993f5c000e8d47814f1b2afa7ec85b2d03445eca6fdad32d478d)
- **完成判据** [28 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 27 批

### 前端对接

<a id="implementation-task-3d01d865b6ba0d168a303b43936131617d1de0ff40dbd5a1400ac338197b8ee9"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a.json)

- **先完成** [Implement client interactions for 登记订阅恢复回执](#implementation-task-60b94eaac79f25eec8271a2ae5c6796bc9659641e66b39ce94ec244ad1939eed) · [Implement client interactions for 签署企业用量订阅，双方权责自此成立](#implementation-task-653c5d14574ceedfd1829fb76619ed27ec62452292bcefc8a38ede3af71922de)
- **调用入口** `GET /api-subscriptions/{contractId}/arrears/confirmation/restoration`
- **业务场景** [`read.context-api-subscription-a6caed745066#get-5`](interactions.md#cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a--interaction-6afc05d5c50040ed1ae3748ddaaa3cba37df6136c75662c83b9450040c8a2901--ebce7a6959e71a96aed73b3e428a1149edeab11952e673699a11d110b9c519cd) · [`read.context-api-subscription-a6caed745066#get-6`](interactions.md#cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a--interaction-c106d494cb129fbc5c9e833213ac67ac04ae90c5bc4e65007a0bfdaead40fe1c--ffda95198687f70a96315a06b2e42fa8ef032a78ec6b0fd7c206b06e7ce77540)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-f88df7ef875dfc6dd01f50b8ea38e52acb5b98ba0b1b7d2604b0f06e9d274cef"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a.json)

- **先完成** [Implement 登记订阅恢复回执](#implementation-task-1bf73bde860e7cd49ed371c9c4d2604fea2dd1d583ec1b24977fe8d8a39aec3a) · [Implement 签署企业用量订阅，双方权责自此成立](#implementation-task-07fe77c488ce6eb03f6f38e56c9524721d2cd855885cc6a950e8bb00cc0df933)
- **调用入口** `GET /api-subscriptions/{contractId}/arrears/confirmation/restoration`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a)
- **关联验收** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-40d66bca393313bae74287aba181e671d00344aa4297e1b16f60d2d4ebd0caae"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a.json)

- **先完成** [Implement 读取资源详情](#implementation-task-f88df7ef875dfc6dd01f50b8ea38e52acb5b98ba0b1b7d2604b0f06e9d274cef)
- **调用入口** `GET /api-subscriptions/{contractId}/arrears/confirmation/restoration`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-ccd0af2c-cfdf-540c--9312977dd95f7691c2be6a17bf1ce8ae339fa4faacbd5e61ba617b1d549aec7a)
- **完成判据** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 28 批

### 前端对接

<a id="implementation-task-2947b1bc96e3816bce62b3b39086f79ffce07d1900daf90f5129e7d7a94dbc1e"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c.json)

- **先完成** [Implement client interactions for 登记订阅冻结回执](#implementation-task-3bfc32f1f0c7bac17673a61532dc99b682332c2bb6656a900a65673a44c12606) · [Implement client interactions for 发起欠费冻结通知](#implementation-task-a4e5c316fa6c791ee2f081268a53e599dbba8c743555aac4f1c364e776d898c3)
- **调用入口** `GET /suspension-requests/{suspensionRequestId}/confirmation`
- **业务场景** [`read.context-api-subscription-a6caed745066#get-7`](interactions.md#cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c--interaction-0f13341a2d8fe93f87f339df296c9e63f4320c976fa073c5289678b0efaf48f5--54bc6d1a86628a18868808ebf424d24de0310e3b5bd2ede4c40f39acaeafcbd5) · [`read.context-api-subscription-a6caed745066#get-8`](interactions.md#cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c--interaction-404be2632611e9223fc4c8677c0aa7055950e5b298ea846af2d097668643d370--489a9c8e922225f679371424ad4cdaab23b12284b7bf9eb6258fd53c34e22cc8)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-22fc3ca49eb125632762da7bea1d3f774a38210c23db834fa19fb3ee7064af5b"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c.json)

- **先完成** [Implement 发起欠费冻结通知](#implementation-task-3ac3ad3b35644ec783e96fb780402ffdc7228c42ee96fc5e237e0e82e470e8af) · [Implement 登记订阅冻结回执](#implementation-task-6e28a54123df825f6ffd12fa6b1a28778aa134503fc26aa5ce3f115083e9e10d)
- **调用入口** `GET /suspension-requests/{suspensionRequestId}/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-b40e5915233ad0ca320424ec8c8798a89d76b8ee3e837678d84fce9dacb55020"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c.json)

- **先完成** [Implement 读取资源详情](#implementation-task-22fc3ca49eb125632762da7bea1d3f774a38210c23db834fa19fb3ee7064af5b)
- **调用入口** `GET /suspension-requests/{suspensionRequestId}/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-e8864ca3-4e1b-553e--fae946fc35e01ce81eb5b4d3a7eb7ce46090dac031e5b587a29f426107a22e8c)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 计划缺口

- Service discovery has no separate domain implementation.
