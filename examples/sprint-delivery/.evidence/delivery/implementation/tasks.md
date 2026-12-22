# 研发任务

[实现计划](plan.json) · [业务调用说明](interactions.md) · [HTTP 验收计划](../../acceptance/evidence-acceptance.json) · [执行说明](../../acceptance/README.md)

## 第 1 批

### 前端对接

<a id="implementation-task-efb4b7cff9f340583538ea220c2acd70e018702462705c9bd09abfcda031d1e9"></a>

#### [Implement client interactions for 签署迭代计划，双方权责自此成立](slices/cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee.json)

- **调用入口** `POST /sprint-plans`
- **业务场景** [`complete-sprint-stories#plan`](interactions.md#cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee--interaction-55a5c1452ad48a227673db72d2399adc27880e2b4de3f7e1d0085a82f637d864--c991e60c75e026a13cf74e5ec10c93c2a0425f213e2f91af6fe7b92fb873cf7f) · [`read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#plan`](interactions.md#cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee--interaction-55a5c1452ad48a227673db72d2399adc27880e2b4de3f7e1d0085a82f637d864--6390ee3404149f72007a329147e40166d39cb80ab6ff3672610bced3350df173)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-4fd95cce14757157b47039e95fa19b70500cda576875f30169b8e455db206a2f"></a>

#### [Implement 签署迭代计划，双方权责自此成立](slices/cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee.json)

- **调用入口** `POST /sprint-plans`
- **业务场景** [签署迭代计划，双方权责自此成立](interactions.md#cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee)
- **关联验收** [465 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-370150c329b384e55b6727159e0219abaa8199a6142d4c93f97fe697c065bc4c"></a>

#### [Verify 签署迭代计划，双方权责自此成立](slices/cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee.json)

- **先完成** [Implement 签署迭代计划，双方权责自此成立](#implementation-task-4fd95cce14757157b47039e95fa19b70500cda576875f30169b8e455db206a2f)
- **调用入口** `POST /sprint-plans`
- **业务场景** [签署迭代计划，双方权责自此成立](interactions.md#cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee)
- **完成判据** [465 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 2 批

### 前端对接

<a id="implementation-task-069e4a2a1b72697a0e844aed8ac2393516635cc675ca8deb8d915f1e0d745b01"></a>

#### [Implement client interactions for 发起代办清单申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee.json)

- **先完成** [Implement client interactions for 签署迭代计划，双方权责自此成立](#implementation-task-efb4b7cff9f340583538ea220c2acd70e018702462705c9bd09abfcda031d1e9)
- **调用入口** `POST /sprint-plans/{contractId}/backlog`
- **业务场景** [`complete-sprint-stories#backlog`](interactions.md#cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee--interaction-5a0ec80bf969c538d11517e443f32ce5d49c8d3e63db317180671d3314461544--508bd3b0ff22fcbd2a64f2610768007cf699d6a686e1bc144499c80f3da05d20) · [`read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#backlog`](interactions.md#cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee--interaction-5a0ec80bf969c538d11517e443f32ce5d49c8d3e63db317180671d3314461544--52ec25f63fc4c3882351b69755dcc3a454756cc6963c42e278c08a8efaf36ca4)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-ceac75a1e12f6ab9d25b7a437e0bceb6b45d2c20dc99633612cb49669109ba4a"></a>

#### [Implement 发起代办清单申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee.json)

- **先完成** [Implement 签署迭代计划，双方权责自此成立](#implementation-task-4fd95cce14757157b47039e95fa19b70500cda576875f30169b8e455db206a2f)
- **调用入口** `POST /sprint-plans/{contractId}/backlog`
- **业务场景** [发起代办清单申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee)
- **关联验收** [445 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-267959d4eca3c16291d695a137b403a545b24bfbe77d60c0c1e92024a95b39f9"></a>

#### [Verify 发起代办清单申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee.json)

- **先完成** [Implement 发起代办清单申请，开启一个有截止时间的履约窗口](#implementation-task-ceac75a1e12f6ab9d25b7a437e0bceb6b45d2c20dc99633612cb49669109ba4a)
- **调用入口** `POST /sprint-plans/{contractId}/backlog`
- **业务场景** [发起代办清单申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee)
- **完成判据** [445 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 3 批

### 前端对接

<a id="implementation-task-7c0e2e2a839ae802e8f959cba24191a9c4c24a6d9d3e9cae79698ddbef4be37e"></a>

#### [Implement client interactions for 登记代办清单确认](slices/cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440.json)

- **先完成** [Implement client interactions for 发起代办清单申请，开启一个有截止时间的履约窗口](#implementation-task-069e4a2a1b72697a0e844aed8ac2393516635cc675ca8deb8d915f1e0d745b01)
- **调用入口** `POST /sprint-plans/{contractId}/backlog/confirmation`
- **业务场景** [`complete-sprint-stories#committed`](interactions.md#cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440--interaction-41290fa3df7dcd6e22730e02b5b9879ba1bda9037c9c0c8a44c0a65d54212cc5--20491029e0ed02f783cc9a453e6baabfb5b801b934f0b9bf97a0e6eb43a36b90) · [`read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#committed`](interactions.md#cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440--interaction-41290fa3df7dcd6e22730e02b5b9879ba1bda9037c9c0c8a44c0a65d54212cc5--69b49237fcd03f337ac745a2bb83c1f8667895e42720487ee879426138cea0af)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-63766ce61c05aff52de56f6e069118dd912d9e9f5978c056d7db7a930f02db5e"></a>

#### [Implement 登记代办清单确认](slices/cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440.json)

- **先完成** [Implement 发起代办清单申请，开启一个有截止时间的履约窗口](#implementation-task-ceac75a1e12f6ab9d25b7a437e0bceb6b45d2c20dc99633612cb49669109ba4a)
- **调用入口** `POST /sprint-plans/{contractId}/backlog/confirmation`
- **业务场景** [登记代办清单确认](interactions.md#cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440)
- **关联验收** [342 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-56750a355eaac855c88a207297b316cf12ee19c9366d383d8215e0c071662d56"></a>

#### [Verify 登记代办清单确认](slices/cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440.json)

- **先完成** [Implement 登记代办清单确认](#implementation-task-63766ce61c05aff52de56f6e069118dd912d9e9f5978c056d7db7a930f02db5e)
- **调用入口** `POST /sprint-plans/{contractId}/backlog/confirmation`
- **业务场景** [登记代办清单确认](interactions.md#cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440)
- **完成判据** [342 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 4 批

### 前端对接

<a id="implementation-task-adc13bdb8776525bcd342257d912c40de85218361706a0f956aad5ba38d44183"></a>

#### [Implement client interactions for 登记用户故事确认](slices/cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a.json)

- **先完成** [Implement client interactions for 登记代办清单确认](#implementation-task-7c0e2e2a839ae802e8f959cba24191a9c4c24a6d9d3e9cae79698ddbef4be37e)
- **调用入口** `POST /sprint-plans/{contractId}/user-stories`
- **业务场景** [`complete-sprint-stories#save`](interactions.md#cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a--interaction-5f8186c39f8c9110714befa9386632d3043befa9db1d6c4ab09611141ca2ff32--01010391603d4ff2f47497993687874ce51bb352d00f5e61d1f1bba7159e498a) · [`read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#save`](interactions.md#cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a--interaction-5f8186c39f8c9110714befa9386632d3043befa9db1d6c4ab09611141ca2ff32--1e134d8c81ec4edd5fe45a5205b02db4ffba86d392100f6dfda74b504286e961) · [`complete-sprint-stories#search`](interactions.md#cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a--interaction-693fb4b9dd779b7c0afe62bbcd485da09373c4869e4b418606395c1f82cc49fc--4b2057ecdb04f109c0ccfd1d65213bfa1d4e24354a93dc81e87317aa82a7a01b) · [`read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#search`](interactions.md#cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a--interaction-693fb4b9dd779b7c0afe62bbcd485da09373c4869e4b418606395c1f82cc49fc--4452fe381966d54688acc40fe6a38318ced188ec99b347fc7d284a4ecfba724d)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-eb0a2ac6d67b4b4493093523c2388c8f469a9a1c8dcc220c3b2887858aa04b8f"></a>

#### [Implement 登记用户故事确认](slices/cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a.json)

- **先完成** [Implement 登记代办清单确认](#implementation-task-63766ce61c05aff52de56f6e069118dd912d9e9f5978c056d7db7a930f02db5e)
- **调用入口** `POST /sprint-plans/{contractId}/user-stories`
- **业务场景** [登记用户故事确认](interactions.md#cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a)
- **关联验收** [562 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-4771d0bd10c5ea81ee931563c7289d9ad263bf2487a0aed5603682cdc08cd8f4"></a>

#### [Verify 登记用户故事确认](slices/cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a.json)

- **先完成** [Implement 登记用户故事确认](#implementation-task-eb0a2ac6d67b4b4493093523c2388c8f469a9a1c8dcc220c3b2887858aa04b8f)
- **调用入口** `POST /sprint-plans/{contractId}/user-stories`
- **业务场景** [登记用户故事确认](interactions.md#cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a)
- **完成判据** [562 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 5 批

### 前端对接

<a id="implementation-task-d5da8ab67f2d90c4b34cfa154c9ecfe576cc2911c0afca896789f21997b49a9b"></a>

#### [Implement client interactions for 读取资源集合](slices/cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26.json)

- **先完成** [Implement client interactions for 登记用户故事确认](#implementation-task-adc13bdb8776525bcd342257d912c40de85218361706a0f956aad5ba38d44183) · [Implement client interactions for 签署迭代计划，双方权责自此成立](#implementation-task-efb4b7cff9f340583538ea220c2acd70e018702462705c9bd09abfcda031d1e9)
- **调用入口** `GET /sprint-plans/{contractId}/user-stories`
- **业务场景** [`read.context-sprint-plan-803f22a58171#get-1`](interactions.md#cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26--interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623--8bad631b705e12f0f54246ab7634720f0eb7a29febae611cca75aac2744f80aa) · [`read.context-sprint-plan-803f22a58171#get-2`](interactions.md#cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26--interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace--4b739f49ef396496d98d17d69bb3540f107dc7bf353648b7df905dbe40f22f85)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-81e6987be09c2d0fa11aa8e817f18fb34dab7764ca53b1b8f8424b4f0975f15b"></a>

#### [Implement 读取资源集合](slices/cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26.json)

- **先完成** [Implement 登记用户故事确认](#implementation-task-eb0a2ac6d67b4b4493093523c2388c8f469a9a1c8dcc220c3b2887858aa04b8f) · [Implement 签署迭代计划，双方权责自此成立](#implementation-task-4fd95cce14757157b47039e95fa19b70500cda576875f30169b8e455db206a2f)
- **调用入口** `GET /sprint-plans/{contractId}/user-stories`
- **业务场景** [读取资源集合](interactions.md#cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26)
- **关联验收** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-32076d34d903c90dc3e40b266f4c2fdcecc99b1c2bae5a85e0d94cf61ff0d3db"></a>

#### [Verify 读取资源集合](slices/cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26.json)

- **先完成** [Implement 读取资源集合](#implementation-task-81e6987be09c2d0fa11aa8e817f18fb34dab7764ca53b1b8f8424b4f0975f15b)
- **调用入口** `GET /sprint-plans/{contractId}/user-stories`
- **业务场景** [读取资源集合](interactions.md#cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26)
- **完成判据** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 6 批

### 前端对接

<a id="implementation-task-1e7e0a5eed16740275d32261e1fb37a9ab9af95f90635dfb5c59cbf4542606d1"></a>

#### [Implement client interactions for 迭代计划列表](slices/cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e.json)

- **先完成** [Implement client interactions for 签署迭代计划，双方权责自此成立](#implementation-task-efb4b7cff9f340583538ea220c2acd70e018702462705c9bd09abfcda031d1e9)
- **调用入口** `GET /sprint-plans`
- **业务场景** [`read.context-sprint-plan-803f22a58171#get-4`](interactions.md#cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e--interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89--a20d2c51cb549da6f222c8f62d88dbec2b69850b606e75a037b26a1d098074f8) · [`read.context-sprint-plan-803f22a58171#get-3`](interactions.md#cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e--interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143--ecfdfa0cd8d27baebd652936f8dff072098b4336772c51ff9e2db95aced7d696)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-cf37f530ef99b85d2ad15bd62ad67b54a85996abb66c1e5b5339cc6baeda21e9"></a>

#### [Implement 迭代计划列表](slices/cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e.json)

- **先完成** [Implement 签署迭代计划，双方权责自此成立](#implementation-task-4fd95cce14757157b47039e95fa19b70500cda576875f30169b8e455db206a2f)
- **调用入口** `GET /sprint-plans`
- **业务场景** [迭代计划列表](interactions.md#cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e)
- **关联验收** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-ea1538a9a7ae176ab7427f116a37549ab36c3e493910d50381f89f571403a66e"></a>

#### [Verify 迭代计划列表](slices/cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e.json)

- **先完成** [Implement 迭代计划列表](#implementation-task-cf37f530ef99b85d2ad15bd62ad67b54a85996abb66c1e5b5339cc6baeda21e9)
- **调用入口** `GET /sprint-plans`
- **业务场景** [迭代计划列表](interactions.md#cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e)
- **完成判据** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 7 批

### 前端对接

<a id="implementation-task-5b2e8ac0748476dec6fd81854d542c0ece4d239d9758fd173d41479232048947"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd.json)

- **先完成** [Implement client interactions for 登记用户故事确认](#implementation-task-adc13bdb8776525bcd342257d912c40de85218361706a0f956aad5ba38d44183)
- **调用入口** `GET /user-stories/{userStoryId}`
- **业务场景** [`read.context-sprint-plan-803f22a58171#get-17`](interactions.md#cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd--interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0--c9092b0d9726b091b6511ebf33966084c97139a990278340a4d8749f71c56a21) · [`read.context-sprint-plan-803f22a58171#get-18`](interactions.md#cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd--interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4--8ee6a5ccaf6f08ab61438c148071cd73a10c280316aa3f6204369c8eda388288)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-34c1b9a708aacfff594f94cbe76316517217f726c1d7c7e9bfa1fd021ad6e2bc"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd.json)

- **先完成** [Implement 登记用户故事确认](#implementation-task-eb0a2ac6d67b4b4493093523c2388c8f469a9a1c8dcc220c3b2887858aa04b8f)
- **调用入口** `GET /user-stories/{userStoryId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-e8ba081a1f115b471dca937a4575a2efbcd2ef7deffbdfd422bc316af9de3ccd"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd.json)

- **先完成** [Implement 读取资源详情](#implementation-task-34c1b9a708aacfff594f94cbe76316517217f726c1d7c7e9bfa1fd021ad6e2bc)
- **调用入口** `GET /user-stories/{userStoryId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 8 批

### 前端对接

<a id="implementation-task-38df5f5ecc267d11555cf5bdad98961f1513a1e4d5ae913d4367b6146a4a4a7a"></a>

#### [Implement client interactions for 发起验收评审申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6.json)

- **先完成** [Implement client interactions for 登记用户故事确认](#implementation-task-adc13bdb8776525bcd342257d912c40de85218361706a0f956aad5ba38d44183)
- **调用入口** `POST /sprint-plans/{contractId}/sprint-review`
- **业务场景** [`complete-sprint-stories#review`](interactions.md#cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6--interaction-c0bada32d5d2827b893663ffd6bb1bf440cf30b14e7290eaf0c1eb72fe116de0--d091a8d4c46929a40ed98f62e4b5c557508890e390e423198bc764eb9940ccee) · [`read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#review`](interactions.md#cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6--interaction-c0bada32d5d2827b893663ffd6bb1bf440cf30b14e7290eaf0c1eb72fe116de0--516329179011e0f2237673268f8d212c672b75fcb1947af6276a0fe4979ccf65)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-4d6a4cc79fbf0ccdc4d57ce27fdab6705fd79790df22b9fea06207b0302d3b5e"></a>

#### [Implement 发起验收评审申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6.json)

- **先完成** [Implement 登记用户故事确认](#implementation-task-eb0a2ac6d67b4b4493093523c2388c8f469a9a1c8dcc220c3b2887858aa04b8f)
- **调用入口** `POST /sprint-plans/{contractId}/sprint-review`
- **业务场景** [发起验收评审申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6)
- **关联验收** [208 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-a1a9adc781c42b1ab7b774ec18f02ee8254285e206e0c67e0a24434698d07c11"></a>

#### [Verify 发起验收评审申请，开启一个有截止时间的履约窗口](slices/cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6.json)

- **先完成** [Implement 发起验收评审申请，开启一个有截止时间的履约窗口](#implementation-task-4d6a4cc79fbf0ccdc4d57ce27fdab6705fd79790df22b9fea06207b0302d3b5e)
- **调用入口** `POST /sprint-plans/{contractId}/sprint-review`
- **业务场景** [发起验收评审申请，开启一个有截止时间的履约窗口](interactions.md#cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6)
- **完成判据** [208 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 9 批

### 前端对接

<a id="implementation-task-9fab68afb2be15c7dec69ad4f4db00de63025564a8cd29dae73597fc8793a541"></a>

#### [Implement client interactions for 登记验收评审确认](slices/cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a.json)

- **先完成** [Implement client interactions for 发起验收评审申请，开启一个有截止时间的履约窗口](#implementation-task-38df5f5ecc267d11555cf5bdad98961f1513a1e4d5ae913d4367b6146a4a4a7a)
- **调用入口** `POST /sprint-plans/{contractId}/sprint-review/confirmation`
- **业务场景** [`complete-sprint-stories#accepted`](interactions.md#cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a--interaction-e29d7a418cc8e9b9dcddb7b2958854f9064a966ccf468d1405b8947990c2b541--f0d0c457b9cf83cd80319c8399d1954206ddf60eed3bffc30b4145e625ed849d) · [`read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#accepted`](interactions.md#cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a--interaction-e29d7a418cc8e9b9dcddb7b2958854f9064a966ccf468d1405b8947990c2b541--e0fa07825c79026b14bab3e0f2b6a7ff8f827a2e1836750293c9b385f85a8dde)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-0cdb8f862a5e07d26570645cb3637d60d5233d984ba6a384f03e5978159d3d7e"></a>

#### [Implement 登记验收评审确认](slices/cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a.json)

- **先完成** [Implement 发起验收评审申请，开启一个有截止时间的履约窗口](#implementation-task-4d6a4cc79fbf0ccdc4d57ce27fdab6705fd79790df22b9fea06207b0302d3b5e)
- **调用入口** `POST /sprint-plans/{contractId}/sprint-review/confirmation`
- **业务场景** [登记验收评审确认](interactions.md#cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a)
- **关联验收** [153 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-ebe149e048adbb6cfca577e4224b70eb24daf2004e1cc6bfc692b36dd0374b16"></a>

#### [Verify 登记验收评审确认](slices/cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a.json)

- **先完成** [Implement 登记验收评审确认](#implementation-task-0cdb8f862a5e07d26570645cb3637d60d5233d984ba6a384f03e5978159d3d7e)
- **调用入口** `POST /sprint-plans/{contractId}/sprint-review/confirmation`
- **业务场景** [登记验收评审确认](interactions.md#cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a)
- **完成判据** [153 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 10 批

### 前端对接

<a id="implementation-task-521b3ed2262f184fca9a8134e0a1f260ff1c95538c45a0b38192e9055d90dd66"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32.json)

- **先完成** [Implement client interactions for 登记验收评审确认](#implementation-task-9fab68afb2be15c7dec69ad4f4db00de63025564a8cd29dae73597fc8793a541)
- **调用入口** `GET /sprint-review-confirmations/{sprintReviewConfirmationId}`
- **业务场景** [`read.context-sprint-plan-803f22a58171#get-15`](interactions.md#cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32--interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03--c0bf599fea037574aad4bb5db28c43b04af3d39afb8dd87960a46282ce3b7b04) · [`read.context-sprint-plan-803f22a58171#get-16`](interactions.md#cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32--interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647--87813eb32d7cbe0259464775c5af7ce86ed5c2877a24844cfcab368b0cf8e616)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-73e7021975f8b6b42acd000677885ae8e088039693b2cb6efe5b1cb965620d4b"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32.json)

- **先完成** [Implement 登记验收评审确认](#implementation-task-0cdb8f862a5e07d26570645cb3637d60d5233d984ba6a384f03e5978159d3d7e)
- **调用入口** `GET /sprint-review-confirmations/{sprintReviewConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32)
- **关联验收** [26 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-2ccacc0517426fee354cee19f7d1f1aa443323fedeca2d6c4f9e30c631a4cbec"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32.json)

- **先完成** [Implement 读取资源详情](#implementation-task-73e7021975f8b6b42acd000677885ae8e088039693b2cb6efe5b1cb965620d4b)
- **调用入口** `GET /sprint-review-confirmations/{sprintReviewConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32)
- **完成判据** [26 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 11 批

### 前端对接

<a id="implementation-task-031aa2a4edbd95cefbe53a58bb7b51f1f3d5d14c5c6ac72440d476c9bbe67be7"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8.json)

- **先完成** [Implement client interactions for 登记代办清单确认](#implementation-task-7c0e2e2a839ae802e8f959cba24191a9c4c24a6d9d3e9cae79698ddbef4be37e)
- **调用入口** `GET /backlog-confirmations/{backlogConfirmationId}`
- **业务场景** [`read.context-sprint-plan-803f22a58171#get-14`](interactions.md#cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8--interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc--ead735d0ff0184728f04ddf107761b5a23a4cd36fc79175044b818c77b8d3776) · [`read.context-sprint-plan-803f22a58171#get-13`](interactions.md#cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8--interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10--bc776b5fa291792682a9a56202374af16e15760bc14e7b79ab21d3df59f76566)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-85a2b2bd888fe93d0819798c45fc38b00b207d84eba5c1e2a5d42b174c28f550"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8.json)

- **先完成** [Implement 登记代办清单确认](#implementation-task-63766ce61c05aff52de56f6e069118dd912d9e9f5978c056d7db7a930f02db5e)
- **调用入口** `GET /backlog-confirmations/{backlogConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8)
- **关联验收** [32 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-23c7059c2a52fee26fc667ab0cb3a992f04491a3485e0c5711a9356acb0e6e90"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8.json)

- **先完成** [Implement 读取资源详情](#implementation-task-85a2b2bd888fe93d0819798c45fc38b00b207d84eba5c1e2a5d42b174c28f550)
- **调用入口** `GET /backlog-confirmations/{backlogConfirmationId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8)
- **完成判据** [32 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 12 批

### 前端对接

<a id="implementation-task-fcbc624a0062b34831fe0c39f69207b158db1d2d561b041e7e4b6b99f2f2ca05"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b.json)

- **先完成** [Implement client interactions for 发起代办清单申请，开启一个有截止时间的履约窗口](#implementation-task-069e4a2a1b72697a0e844aed8ac2393516635cc675ca8deb8d915f1e0d745b01)
- **调用入口** `GET /backlog-requests/{backlogRequestId}`
- **业务场景** [`read.context-sprint-plan-803f22a58171#get-22`](interactions.md#cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b--interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b--3f0337638900fac976503eff260c66ffdb43a64dbf288963189dd702a1863f31) · [`read.context-sprint-plan-803f22a58171#get-21`](interactions.md#cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b--interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d--2de3732ec80845f02b68bfcb671847375f28856029f5460fbc7ec16009aa891c)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-fb27ae3471ff38d995b0145cbd123a7e894c1f7b54f13d64ee30c9fe9776f2ff"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b.json)

- **先完成** [Implement 登记用户故事确认](#implementation-task-eb0a2ac6d67b4b4493093523c2388c8f469a9a1c8dcc220c3b2887858aa04b8f) · [Implement 发起代办清单申请，开启一个有截止时间的履约窗口](#implementation-task-ceac75a1e12f6ab9d25b7a437e0bceb6b45d2c20dc99633612cb49669109ba4a)
- **调用入口** `GET /backlog-requests/{backlogRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b)
- **关联验收** [403 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-25a3b82c125e17cae1a9aa1a0e5ee8636cc9cc4a266e804facaa7ebf45273a1b"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b.json)

- **先完成** [Implement 读取资源详情](#implementation-task-fb27ae3471ff38d995b0145cbd123a7e894c1f7b54f13d64ee30c9fe9776f2ff)
- **调用入口** `GET /backlog-requests/{backlogRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b)
- **完成判据** [403 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 13 批

### 前端对接

<a id="implementation-task-4e17c48e5930eacd0f0de7ebcea15785b09fc5786afb9bc44d60d2329aff1e30"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7.json)

- **先完成** [Implement client interactions for 签署迭代计划，双方权责自此成立](#implementation-task-efb4b7cff9f340583538ea220c2acd70e018702462705c9bd09abfcda031d1e9)
- **调用入口** `GET /sprint-plans/{contractId}`
- **业务场景** [`read.context-sprint-plan-803f22a58171#get-20`](interactions.md#cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7--interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac--cb1a71f9c0ccde60bc19506f342694c807c3a14632a9451d386cc9ec0bd10d38) · [`read.context-sprint-plan-803f22a58171#get-19`](interactions.md#cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7--interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115--523c2298f9fc9e20f95c0d16c0afb166098068246f6674f9d5fc6502acf5477e)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-0327ca4e0d8e20cf9463c669808e6a66edc249084d08aca429db45eab6d49a55"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7.json)

- **先完成** [Implement 签署迭代计划，双方权责自此成立](#implementation-task-4fd95cce14757157b47039e95fa19b70500cda576875f30169b8e455db206a2f)
- **调用入口** `GET /sprint-plans/{contractId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7)
- **关联验收** [17 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-52f27ae6d59731968f34de694879a558a4303f3b74ddcd1118549cbed10074a7"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7.json)

- **先完成** [Implement 读取资源详情](#implementation-task-0327ca4e0d8e20cf9463c669808e6a66edc249084d08aca429db45eab6d49a55)
- **调用入口** `GET /sprint-plans/{contractId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7)
- **完成判据** [17 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 14 批

### 前端对接

<a id="implementation-task-8cd5ae5b979d1815bf5fbe7a9a45d71cb8374217b726e47185bc8b8e0bdabb13"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc.json)

- **先完成** [Implement client interactions for 发起验收评审申请，开启一个有截止时间的履约窗口](#implementation-task-38df5f5ecc267d11555cf5bdad98961f1513a1e4d5ae913d4367b6146a4a4a7a)
- **调用入口** `GET /sprint-review-requests/{sprintReviewRequestId}`
- **业务场景** [`read.context-sprint-plan-803f22a58171#get-24`](interactions.md#cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc--interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965--5cd6efa7b741178fef132b9e362df4b0881ce40b65aec561442e05f50adf37ea) · [`read.context-sprint-plan-803f22a58171#get-23`](interactions.md#cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc--interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b--76fd8be5f942cc6143bc6d601d049c4fc05e3c35fac1706cadb08873ab461d0a)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-389721c4c3cbd1994341ca20e3be10a0c19953a027cca6134c1368fce27a44ff"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc.json)

- **先完成** [Implement 发起验收评审申请，开启一个有截止时间的履约窗口](#implementation-task-4d6a4cc79fbf0ccdc4d57ce27fdab6705fd79790df22b9fea06207b0302d3b5e)
- **调用入口** `GET /sprint-review-requests/{sprintReviewRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc)
- **关联验收** [108 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-187167debc63d5cec9987a86cc1a41fd69906199e0f0b621704d552256960744"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc.json)

- **先完成** [Implement 读取资源详情](#implementation-task-389721c4c3cbd1994341ca20e3be10a0c19953a027cca6134c1368fce27a44ff)
- **调用入口** `GET /sprint-review-requests/{sprintReviewRequestId}`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc)
- **完成判据** [108 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 15 批

### 前端对接

<a id="implementation-task-c73a7ef83a7eefeca3f88aa6b405788966e0ac73e688476b6a909ce55cdc7e47"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c.json)

- **先完成** [Implement client interactions for 登记代办清单确认](#implementation-task-7c0e2e2a839ae802e8f959cba24191a9c4c24a6d9d3e9cae79698ddbef4be37e) · [Implement client interactions for 签署迭代计划，双方权责自此成立](#implementation-task-efb4b7cff9f340583538ea220c2acd70e018702462705c9bd09abfcda031d1e9)
- **调用入口** `GET /sprint-plans/{contractId}/backlog/confirmation`
- **业务场景** [`read.context-sprint-plan-803f22a58171#get-10`](interactions.md#cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c--interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6--8cf0555f2cad598370e8247c2fd0774cb067deb2981ea19f0228a44d6c01a89f) · [`read.context-sprint-plan-803f22a58171#get-9`](interactions.md#cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c--interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318--3cacd9b3566a821f79cb5e93f9803be6216036ea2d9f8cdf246d7645e7cb7655)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-fd12b9bd296f8bbabc4c2f95ac1846e86ceca293c9af18f651fe42285c708db6"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c.json)

- **先完成** [Implement 登记代办清单确认](#implementation-task-63766ce61c05aff52de56f6e069118dd912d9e9f5978c056d7db7a930f02db5e) · [Implement 签署迭代计划，双方权责自此成立](#implementation-task-4fd95cce14757157b47039e95fa19b70500cda576875f30169b8e455db206a2f)
- **调用入口** `GET /sprint-plans/{contractId}/backlog/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c)
- **关联验收** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-702f3fd8a5da2547166e5d2e31022656d31d8c8d6ad87ef99cb5713d36fdb521"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c.json)

- **先完成** [Implement 读取资源详情](#implementation-task-fd12b9bd296f8bbabc4c2f95ac1846e86ceca293c9af18f651fe42285c708db6)
- **调用入口** `GET /sprint-plans/{contractId}/backlog/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c)
- **完成判据** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 16 批

### 前端对接

<a id="implementation-task-f3157cb67bd976b515e92ad84e86fb79a8949011cd3efd3f1d3c12489cc78b9c"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53.json)

- **先完成** [Implement client interactions for 发起代办清单申请，开启一个有截止时间的履约窗口](#implementation-task-069e4a2a1b72697a0e844aed8ac2393516635cc675ca8deb8d915f1e0d745b01) · [Implement client interactions for 签署迭代计划，双方权责自此成立](#implementation-task-efb4b7cff9f340583538ea220c2acd70e018702462705c9bd09abfcda031d1e9)
- **调用入口** `GET /sprint-plans/{contractId}/backlog`
- **业务场景** [`read.context-sprint-plan-803f22a58171#get-5`](interactions.md#cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53--interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28--1b3f9d9e7174e5f77f4bf8e26e605146e473933dae1b64ded9b613bbbcb2a27f) · [`read.context-sprint-plan-803f22a58171#get-6`](interactions.md#cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53--interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e--1db4c5c611f56ca4e44b956d378a029ea04c3048392c5391a5f191b6f1ef255b)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-75f461c10d717a81987d9e61665095fadc5e46e9f9c4f4db12b38bc49d0d5f6a"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53.json)

- **先完成** [Implement 发起代办清单申请，开启一个有截止时间的履约窗口](#implementation-task-ceac75a1e12f6ab9d25b7a437e0bceb6b45d2c20dc99633612cb49669109ba4a) · [Implement 签署迭代计划，双方权责自此成立](#implementation-task-4fd95cce14757157b47039e95fa19b70500cda576875f30169b8e455db206a2f)
- **调用入口** `GET /sprint-plans/{contractId}/backlog`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53)
- **关联验收** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-408cf0cfa3099e118f4eccdce7efe4a2329fe174e4c09c805d6302194318a447"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53.json)

- **先完成** [Implement 读取资源详情](#implementation-task-75f461c10d717a81987d9e61665095fadc5e46e9f9c4f4db12b38bc49d0d5f6a)
- **调用入口** `GET /sprint-plans/{contractId}/backlog`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53)
- **完成判据** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 17 批

### 前端对接

<a id="implementation-task-2069b5deb9f436a63e1a57a47f9c1b9b5ff1e05f4650c04014c4b847bd7e2d9a"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd.json)

- **先完成** [Implement client interactions for 发起验收评审申请，开启一个有截止时间的履约窗口](#implementation-task-38df5f5ecc267d11555cf5bdad98961f1513a1e4d5ae913d4367b6146a4a4a7a) · [Implement client interactions for 签署迭代计划，双方权责自此成立](#implementation-task-efb4b7cff9f340583538ea220c2acd70e018702462705c9bd09abfcda031d1e9)
- **调用入口** `GET /sprint-plans/{contractId}/sprint-review`
- **业务场景** [`read.context-sprint-plan-803f22a58171#get-8`](interactions.md#cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd--interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534--735c32b9b9af81f7abbb0bdbb345163e7fa3d0307c33282c75688eab071843cf) · [`read.context-sprint-plan-803f22a58171#get-7`](interactions.md#cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd--interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad--b0851ff2f147b8df9a040916d3bc0d34d5d7307b3a689201fdf1e3cbb041de6c)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-beada37081bb4230ecccca6673cf6ac0970319335d041db686db486d74a79fe7"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd.json)

- **先完成** [Implement 发起验收评审申请，开启一个有截止时间的履约窗口](#implementation-task-4d6a4cc79fbf0ccdc4d57ce27fdab6705fd79790df22b9fea06207b0302d3b5e) · [Implement 签署迭代计划，双方权责自此成立](#implementation-task-4fd95cce14757157b47039e95fa19b70500cda576875f30169b8e455db206a2f)
- **调用入口** `GET /sprint-plans/{contractId}/sprint-review`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd)
- **关联验收** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-8364b199ca3725ba13e42c43fcbf532454a098a41b42f51a1ba4ec896e401571"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd.json)

- **先完成** [Implement 读取资源详情](#implementation-task-beada37081bb4230ecccca6673cf6ac0970319335d041db686db486d74a79fe7)
- **调用入口** `GET /sprint-plans/{contractId}/sprint-review`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd)
- **完成判据** [24 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 第 18 批

### 前端对接

<a id="implementation-task-590354dfd42721109318231a359b7e535f44254698c2667ba7cabacc40111ba4"></a>

#### [Implement client interactions for 读取资源详情](slices/cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0.json)

- **先完成** [Implement client interactions for 登记验收评审确认](#implementation-task-9fab68afb2be15c7dec69ad4f4db00de63025564a8cd29dae73597fc8793a541) · [Implement client interactions for 签署迭代计划，双方权责自此成立](#implementation-task-efb4b7cff9f340583538ea220c2acd70e018702462705c9bd09abfcda031d1e9)
- **调用入口** `GET /sprint-plans/{contractId}/sprint-review/confirmation`
- **业务场景** [`read.context-sprint-plan-803f22a58171#get-11`](interactions.md#cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0--interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9--86ce8c21aadf7491469908a7cb631a5ccadfc38bcd1e6a6bcdc45a50b1675aa9) · [`read.context-sprint-plan-803f22a58171#get-12`](interactions.md#cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0--interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a--4a8e71eeb00fb33506caedad9a464d67c61e3a06fe9df31a7faf361e5077a9ce)
- **完成判据** 按场景中的角色、前置和字段责任发起调用，处理可读取的结果与拒绝响应。

### 服务端

<a id="implementation-task-c0d38cef27d18aa9e571d2124b48041ef1b405e1ed97da42d99cdbc03ef797fd"></a>

#### [Implement 读取资源详情](slices/cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0.json)

- **先完成** [Implement 登记验收评审确认](#implementation-task-0cdb8f862a5e07d26570645cb3637d60d5233d984ba6a384f03e5978159d3d7e) · [Implement 签署迭代计划，双方权责自此成立](#implementation-task-4fd95cce14757157b47039e95fa19b70500cda576875f30169b8e455db206a2f)
- **调用入口** `GET /sprint-plans/{contractId}/sprint-review/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0)
- **关联验收** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)
- **完成判据** 按能力卡实现上述操作的请求、响应与拒绝条件。

### HTTP 验收

<a id="implementation-task-b8080d19727e77ff3dd2804fbb2cac54a391b132474b9cc766c9abd832a57f76"></a>

#### [Verify 读取资源详情](slices/cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0.json)

- **先完成** [Implement 读取资源详情](#implementation-task-c0d38cef27d18aa9e571d2124b48041ef1b405e1ed97da42d99cdbc03ef797fd)
- **调用入口** `GET /sprint-plans/{contractId}/sprint-review/confirmation`
- **业务场景** [读取资源详情](interactions.md#cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0)
- **完成判据** [20 项 HTTP 断言](../../acceptance/evidence-acceptance.json)全部通过。

## 计划缺口

- Service discovery has no separate domain implementation.
