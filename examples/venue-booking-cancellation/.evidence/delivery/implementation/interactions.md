# 客户端交互

[研发任务](tasks.md) · [客户端验收](../../acceptance/interaction-acceptance.json) · [客户端绑定模板](../../acceptance/client-binding.example.json)

<a id="cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3"></a>

## 场地预订合同列表

能力卡 [`cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3`](slices/cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3.json)

<a id="cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3--interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33"></a>

### listContractVenueBooking

场地预订合同列表

- **交互** `interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `free-cancel-before-72h#book`
- **关联任务** [`implementation-task-ab604c506380cf94644cb44404d45aa56af811ec13490cf4a8b626af2373f809`](tasks.md#implementation-task-ab604c506380cf94644cb44404d45aa56af811ec13490cf4a8b626af2373f809) · [`implementation-task-33402993fd9b4a1eb862a23e068f939c200cdce3533efa39280ac9ec7c91b768`](tasks.md#implementation-task-33402993fd9b4a1eb862a23e068f939c200cdce3533efa39280ac9ec7c91b768) · [`implementation-task-23fcaeba0097e5981df4e688488e5e2259bfdc79468136293d176624fe2a27d0`](tasks.md#implementation-task-23fcaeba0097e5981df4e688488e5e2259bfdc79468136293d176624fe2a27d0)
- **关联操作** `listContractVenueBooking`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/0` · `implementation` `route.list.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/get`
- **任务缺口** `missing-source` No authored client observation for listContractVenueBooking.（`cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3`、`interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-1"]`、`["interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-1"]`） · `missing-source` No authored client observation for listContractVenueBooking.（`cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3`、`interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-2"]`、`["interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-2"]`）
- **任务缺口** `missing-source` No authored client observation for listContractVenueBooking.（`cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3`、`interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-1"]`、`["interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-1"]`） · `missing-source` No authored client observation for listContractVenueBooking.（`cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3`、`interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-2"]`、`["interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-2"]`）
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.id` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.signed_at` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.slot_id` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.check_in_at` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.deposit_minor` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.hold_id` · 来源 `service`

<a id="cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3--interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33--cad5898671a3aa7dd01239459fad3c567b8aac19fa3b59e25afe56092f59432d"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-1`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-1`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `listContractVenueBooking` · `GET /venue-bookings` · `#/paths/~1venue-bookings/get`
- **场景前置** `free-cancel-before-72h#book`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-1/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-1/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3--interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518"></a>

### listContractVenueBooking

场地预订合同列表

- **交互** `interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `free-cancel-before-72h#book`
- **关联任务** [`implementation-task-ab604c506380cf94644cb44404d45aa56af811ec13490cf4a8b626af2373f809`](tasks.md#implementation-task-ab604c506380cf94644cb44404d45aa56af811ec13490cf4a8b626af2373f809) · [`implementation-task-33402993fd9b4a1eb862a23e068f939c200cdce3533efa39280ac9ec7c91b768`](tasks.md#implementation-task-33402993fd9b4a1eb862a23e068f939c200cdce3533efa39280ac9ec7c91b768) · [`implementation-task-23fcaeba0097e5981df4e688488e5e2259bfdc79468136293d176624fe2a27d0`](tasks.md#implementation-task-23fcaeba0097e5981df4e688488e5e2259bfdc79468136293d176624fe2a27d0)
- **关联操作** `listContractVenueBooking`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/1` · `implementation` `route.list.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/get`
- **任务缺口** `missing-source` No authored client observation for listContractVenueBooking.（`cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3`、`interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-1"]`、`["interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-1"]`） · `missing-source` No authored client observation for listContractVenueBooking.（`cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3`、`interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-2"]`、`["interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-2"]`）
- **任务缺口** `missing-source` No authored client observation for listContractVenueBooking.（`cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3`、`interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-1"]`、`["interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-1"]`） · `missing-source` No authored client observation for listContractVenueBooking.（`cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3`、`interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-2"]`、`["interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-2"]`）
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.id` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.signed_at` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.slot_id` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.check_in_at` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.deposit_minor` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.hold_id` · 来源 `service`

<a id="cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3--interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518--9cd32208e2abab820ac912b2b67833799534bf487bc7eb4c3d42ceeaf7a2d0ca"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-2`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-2`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `listContractVenueBooking` · `GET /venue-bookings` · `#/paths/~1venue-bookings/get`
- **场景前置** `free-cancel-before-72h#book`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-2/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-2/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93`](slices/cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93.json)

<a id="cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93--interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb"></a>

### readRequestCheckIn

读取资源详情

- **交互** `interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `standard-check-in#visit`
- **关联任务** [`implementation-task-b27b611dc5a23c61de51bdd3a76e8171ee6faab66670a852bde69c1bddb4450c`](tasks.md#implementation-task-b27b611dc5a23c61de51bdd3a76e8171ee6faab66670a852bde69c1bddb4450c) · [`implementation-task-f1bc5a89c025ad064de6e4e24c28da56327d761d6cdeb5dda6a6e52ea811b18c`](tasks.md#implementation-task-f1bc5a89c025ad064de6e4e24c28da56327d761d6cdeb5dda6a6e52ea811b18c) · [`implementation-task-b434afd64fb8df87f0f48415b32c18aef2e9c4a14e6e73bb54738be5d3ce4eff`](tasks.md#implementation-task-b434afd64fb8df87f0f48415b32c18aef2e9c4a14e6e73bb54738be5d3ce4eff)
- **关联操作** `readRequestCheckIn`
- **来源** `story` `read.context-venue-booking-50df38d5e080` `#/steps/7` · `implementation` `route.read.09524520-f28d-5838-a312-ff4045219d8b` `#/paths/~1check-in-requests~1%7BcheckInRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestCheckIn.（`cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93`、`interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-8"]`、`["interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-8"]`） · `missing-source` No authored client observation for readRequestCheckIn.（`cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93`、`interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-7"]`、`["interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-7"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestCheckIn.（`cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93`、`interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-8"]`、`["interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-8"]`） · `missing-source` No authored client observation for readRequestCheckIn.（`cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93`、`interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-7"]`、`["interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-7"]`）
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b` · 来源 `service`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.id` · 来源 `service`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.started_at` · 来源 `service`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.expired_at` · 来源 `service`

<a id="cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93--interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb--e92f2160ce8ebdb1f27672281fb6cc15047f272778aafc7943d203d48b2d0da2"></a>

#### `read.context-venue-booking-50df38d5e080` / `read.context-venue-booking-50df38d5e080#get-8`

- **故事步骤** `read.context-venue-booking-50df38d5e080` · `get-8`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `readRequestCheckIn` · `GET /check-in-requests/{checkInRequestId}` · `#/paths/~1check-in-requests~1%7BcheckInRequestId%7D/get`
- **场景前置** `standard-check-in#visit`
- **资源绑定** `checkInRequestId` 来自 `standard-check-in_capture_7_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.checked-in` · `open` → `breached` · `on_deadline` · `rule.oversold-slot`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-8/link/self` · `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-8/schema` · `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-8/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93--interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd"></a>

### readRequestCheckIn

读取资源详情

- **交互** `interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `standard-check-in#visit`
- **关联任务** [`implementation-task-b27b611dc5a23c61de51bdd3a76e8171ee6faab66670a852bde69c1bddb4450c`](tasks.md#implementation-task-b27b611dc5a23c61de51bdd3a76e8171ee6faab66670a852bde69c1bddb4450c) · [`implementation-task-f1bc5a89c025ad064de6e4e24c28da56327d761d6cdeb5dda6a6e52ea811b18c`](tasks.md#implementation-task-f1bc5a89c025ad064de6e4e24c28da56327d761d6cdeb5dda6a6e52ea811b18c) · [`implementation-task-b434afd64fb8df87f0f48415b32c18aef2e9c4a14e6e73bb54738be5d3ce4eff`](tasks.md#implementation-task-b434afd64fb8df87f0f48415b32c18aef2e9c4a14e6e73bb54738be5d3ce4eff)
- **关联操作** `readRequestCheckIn`
- **来源** `story` `read.context-venue-booking-50df38d5e080` `#/steps/6` · `implementation` `route.read.09524520-f28d-5838-a312-ff4045219d8b` `#/paths/~1check-in-requests~1%7BcheckInRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestCheckIn.（`cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93`、`interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-8"]`、`["interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-8"]`） · `missing-source` No authored client observation for readRequestCheckIn.（`cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93`、`interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-7"]`、`["interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-7"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestCheckIn.（`cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93`、`interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-8"]`、`["interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-8"]`） · `missing-source` No authored client observation for readRequestCheckIn.（`cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93`、`interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-7"]`、`["interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-7"]`）
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b` · 来源 `service`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.id` · 来源 `service`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.started_at` · 来源 `service`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.expired_at` · 来源 `service`

<a id="cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93--interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd--7d5569957764ab8c46cbe4d34f4b0feaf88fc0b8b33e013aad2b55743c6fe787"></a>

#### `read.context-venue-booking-50df38d5e080` / `read.context-venue-booking-50df38d5e080#get-7`

- **故事步骤** `read.context-venue-booking-50df38d5e080` · `get-7`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `readRequestCheckIn` · `GET /check-in-requests/{checkInRequestId}` · `#/paths/~1check-in-requests~1%7BcheckInRequestId%7D/get`
- **场景前置** `standard-check-in#visit`
- **资源绑定** `checkInRequestId` 来自 `standard-check-in_capture_7_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.checked-in` · `open` → `breached` · `on_deadline` · `rule.oversold-slot`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-7/link/self` · `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-7/schema` · `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-7/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7`](slices/cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7.json)

<a id="cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7--interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed"></a>

### readContractVenueBooking

读取资源详情

- **交互** `interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `free-cancel-before-72h#book`
- **关联任务** [`implementation-task-f90ec628f11eb43e3dc19d262d20310824a94dea5651d772194178af09382125`](tasks.md#implementation-task-f90ec628f11eb43e3dc19d262d20310824a94dea5651d772194178af09382125) · [`implementation-task-55a5fddbf53afe38fa55867f28b3694fdf39583807e3a1cad400ab52431abd9c`](tasks.md#implementation-task-55a5fddbf53afe38fa55867f28b3694fdf39583807e3a1cad400ab52431abd9c) · [`implementation-task-e64b3a788189ad8ce11af832a46d5ac05fcd3086c4c92b69dc9cbbff9fd30a0a`](tasks.md#implementation-task-e64b3a788189ad8ce11af832a46d5ac05fcd3086c4c92b69dc9cbbff9fd30a0a)
- **关联操作** `readContractVenueBooking`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/14` · `implementation` `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readContractVenueBooking.（`cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7`、`interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-15"]`、`["interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-15"]`） · `missing-source` No authored client observation for readContractVenueBooking.（`cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7`、`interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-16"]`、`["interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-16"]`）
- **任务缺口** `missing-source` No authored client observation for readContractVenueBooking.（`cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7`、`interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-15"]`、`["interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-15"]`） · `missing-source` No authored client observation for readContractVenueBooking.（`cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7`、`interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-16"]`、`["interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-16"]`）
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.id` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.signed_at` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.slot_id` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.check_in_at` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.deposit_minor` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.hold_id` · 来源 `service`

<a id="cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7--interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed--55d74d674e4c61f22dc378c0fcb203d033d5d3a831ac90ca057e6cba71678dea"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-15`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-15`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `readContractVenueBooking` · `GET /venue-bookings/{contractId}` · `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **场景前置** `free-cancel-before-72h#book`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-15/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-15/schema` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-15/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7--interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f"></a>

### readContractVenueBooking

读取资源详情

- **交互** `interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `free-cancel-before-72h#book`
- **关联任务** [`implementation-task-f90ec628f11eb43e3dc19d262d20310824a94dea5651d772194178af09382125`](tasks.md#implementation-task-f90ec628f11eb43e3dc19d262d20310824a94dea5651d772194178af09382125) · [`implementation-task-55a5fddbf53afe38fa55867f28b3694fdf39583807e3a1cad400ab52431abd9c`](tasks.md#implementation-task-55a5fddbf53afe38fa55867f28b3694fdf39583807e3a1cad400ab52431abd9c) · [`implementation-task-e64b3a788189ad8ce11af832a46d5ac05fcd3086c4c92b69dc9cbbff9fd30a0a`](tasks.md#implementation-task-e64b3a788189ad8ce11af832a46d5ac05fcd3086c4c92b69dc9cbbff9fd30a0a)
- **关联操作** `readContractVenueBooking`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/15` · `implementation` `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readContractVenueBooking.（`cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7`、`interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-15"]`、`["interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-15"]`） · `missing-source` No authored client observation for readContractVenueBooking.（`cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7`、`interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-16"]`、`["interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-16"]`）
- **任务缺口** `missing-source` No authored client observation for readContractVenueBooking.（`cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7`、`interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-15"]`、`["interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-15"]`） · `missing-source` No authored client observation for readContractVenueBooking.（`cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7`、`interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-16"]`、`["interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-16"]`）
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.id` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.signed_at` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.slot_id` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.check_in_at` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.deposit_minor` · 来源 `service`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.hold_id` · 来源 `service`

<a id="cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7--interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f--cd1315cdd0733049cc0b84044ac376ac68fdb86bf94433042d2d351bfa6a8896"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-16`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-16`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `readContractVenueBooking` · `GET /venue-bookings/{contractId}` · `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **场景前置** `free-cancel-before-72h#book`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-16/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-16/schema` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-16/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110`](slices/cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110.json)

<a id="cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110--interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd"></a>

### readRequestUpgrade

读取资源详情

- **交互** `interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `oversell-upgrade-compensation#upgrade`
- **关联任务** [`implementation-task-9c2397829f6c46d6cb4f654ead31426bac4c8ea3a6596fde18c000cb1c4c78a4`](tasks.md#implementation-task-9c2397829f6c46d6cb4f654ead31426bac4c8ea3a6596fde18c000cb1c4c78a4) · [`implementation-task-17e6bf8a756a6c7b567e96774533f70b08904208ae0eeef5cb105bd230f93d2e`](tasks.md#implementation-task-17e6bf8a756a6c7b567e96774533f70b08904208ae0eeef5cb105bd230f93d2e) · [`implementation-task-44b493d654d9c4c4142cf9e9fbedc67563c58b6e1400e1cfdedc18f4a58658f0`](tasks.md#implementation-task-44b493d654d9c4c4142cf9e9fbedc67563c58b6e1400e1cfdedc18f4a58658f0)
- **关联操作** `readRequestUpgrade`
- **来源** `story` `read.context-venue-booking-03a4890bf08c` `#/steps/7` · `implementation` `route.read.3bef52ba-7b96-5810-a845-02bb50a1fb70` `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestUpgrade.（`cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110`、`interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-8"]`、`["interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-8"]`） · `missing-source` No authored client observation for readRequestUpgrade.（`cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110`、`interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-7"]`、`["interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-7"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestUpgrade.（`cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110`、`interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-8"]`、`["interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-8"]`） · `missing-source` No authored client observation for readRequestUpgrade.（`cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110`、`interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-7"]`、`["interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-7"]`）
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.id` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.started_at` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.expired_at` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.upgrade_rate_minor` · 来源 `service`

<a id="cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110--interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd--c897d331fc2165f7440ae1f2eca8cc0b8b6d684a784f25e527aea76469542a6c"></a>

#### `read.context-venue-booking-03a4890bf08c` / `read.context-venue-booking-03a4890bf08c#get-8`

- **故事步骤** `read.context-venue-booking-03a4890bf08c` · `get-8`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `readRequestUpgrade` · `GET /upgrade-requests/{upgradeRequestId}` · `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D/get`
- **场景前置** `oversell-upgrade-compensation#upgrade`
- **资源绑定** `upgradeRequestId` 来自 `oversell-upgrade-compensation_capture_9_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-8/link/self` · `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-8/schema` · `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-8/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110--interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c"></a>

### readRequestUpgrade

读取资源详情

- **交互** `interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `oversell-upgrade-compensation#upgrade`
- **关联任务** [`implementation-task-9c2397829f6c46d6cb4f654ead31426bac4c8ea3a6596fde18c000cb1c4c78a4`](tasks.md#implementation-task-9c2397829f6c46d6cb4f654ead31426bac4c8ea3a6596fde18c000cb1c4c78a4) · [`implementation-task-17e6bf8a756a6c7b567e96774533f70b08904208ae0eeef5cb105bd230f93d2e`](tasks.md#implementation-task-17e6bf8a756a6c7b567e96774533f70b08904208ae0eeef5cb105bd230f93d2e) · [`implementation-task-44b493d654d9c4c4142cf9e9fbedc67563c58b6e1400e1cfdedc18f4a58658f0`](tasks.md#implementation-task-44b493d654d9c4c4142cf9e9fbedc67563c58b6e1400e1cfdedc18f4a58658f0)
- **关联操作** `readRequestUpgrade`
- **来源** `story` `read.context-venue-booking-03a4890bf08c` `#/steps/6` · `implementation` `route.read.3bef52ba-7b96-5810-a845-02bb50a1fb70` `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestUpgrade.（`cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110`、`interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-8"]`、`["interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-8"]`） · `missing-source` No authored client observation for readRequestUpgrade.（`cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110`、`interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-7"]`、`["interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-7"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestUpgrade.（`cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110`、`interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-8"]`、`["interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-8"]`） · `missing-source` No authored client observation for readRequestUpgrade.（`cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110`、`interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-7"]`、`["interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-7"]`）
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.id` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.started_at` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.expired_at` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.upgrade_rate_minor` · 来源 `service`

<a id="cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110--interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c--155e9459a7486ba6ee9c295b4178c75fc16b537e03e732dc51389f3b4db76d7e"></a>

#### `read.context-venue-booking-03a4890bf08c` / `read.context-venue-booking-03a4890bf08c#get-7`

- **故事步骤** `read.context-venue-booking-03a4890bf08c` · `get-7`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `readRequestUpgrade` · `GET /upgrade-requests/{upgradeRequestId}` · `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D/get`
- **场景前置** `oversell-upgrade-compensation#upgrade`
- **资源绑定** `upgradeRequestId` 来自 `oversell-upgrade-compensation_capture_9_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-7/link/self` · `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-7/schema` · `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-7/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e`](slices/cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e.json)

<a id="cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e--interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9"></a>

### readRequestDeposit

读取资源详情

- **交互** `interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `free-cancel-before-72h#deposit`
- **关联任务** [`implementation-task-de877b47f9713dd979aed47e81002fd23ffa98b75ff3b60a0454f6c0df6c058f`](tasks.md#implementation-task-de877b47f9713dd979aed47e81002fd23ffa98b75ff3b60a0454f6c0df6c058f) · [`implementation-task-282c1ab3fe64ce1bf1b3a747327eff7b52e814ee3b1d5efccbf2cc3cdf7f6892`](tasks.md#implementation-task-282c1ab3fe64ce1bf1b3a747327eff7b52e814ee3b1d5efccbf2cc3cdf7f6892) · [`implementation-task-d1fc69437ba8463f3b28c0523becf135aadc09226ed2beefa5eaf27fa2cd0631`](tasks.md#implementation-task-d1fc69437ba8463f3b28c0523becf135aadc09226ed2beefa5eaf27fa2cd0631)
- **关联操作** `readRequestDeposit`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/19` · `implementation` `route.read.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestDeposit.（`cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e`、`interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-20"]`、`["interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-20"]`） · `missing-source` No authored client observation for readRequestDeposit.（`cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e`、`interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-19"]`、`["interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-19"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestDeposit.（`cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e`、`interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-20"]`、`["interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-20"]`） · `missing-source` No authored client observation for readRequestDeposit.（`cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e`、`interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-19"]`、`["interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-19"]`）
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c` · 来源 `service`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.id` · 来源 `service`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.started_at` · 来源 `service`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.expired_at` · 来源 `service`

<a id="cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e--interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9--79396d1e8b62e4d34b345d0ca35ffae9a44353b8eee1c4fc8d091e40b4a768b6"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-20`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-20`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}` · `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **场景前置** `free-cancel-before-72h#deposit`
- **资源绑定** `depositRequestId` 来自 `free-cancel-before-72h_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-20/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-20/schema` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-20/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e--interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae"></a>

### readRequestDeposit

读取资源详情

- **交互** `interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `free-cancel-before-72h#deposit`
- **关联任务** [`implementation-task-de877b47f9713dd979aed47e81002fd23ffa98b75ff3b60a0454f6c0df6c058f`](tasks.md#implementation-task-de877b47f9713dd979aed47e81002fd23ffa98b75ff3b60a0454f6c0df6c058f) · [`implementation-task-282c1ab3fe64ce1bf1b3a747327eff7b52e814ee3b1d5efccbf2cc3cdf7f6892`](tasks.md#implementation-task-282c1ab3fe64ce1bf1b3a747327eff7b52e814ee3b1d5efccbf2cc3cdf7f6892) · [`implementation-task-d1fc69437ba8463f3b28c0523becf135aadc09226ed2beefa5eaf27fa2cd0631`](tasks.md#implementation-task-d1fc69437ba8463f3b28c0523becf135aadc09226ed2beefa5eaf27fa2cd0631)
- **关联操作** `readRequestDeposit`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/18` · `implementation` `route.read.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestDeposit.（`cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e`、`interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-20"]`、`["interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-20"]`） · `missing-source` No authored client observation for readRequestDeposit.（`cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e`、`interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-19"]`、`["interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-19"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestDeposit.（`cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e`、`interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-20"]`、`["interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-20"]`） · `missing-source` No authored client observation for readRequestDeposit.（`cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e`、`interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-19"]`、`["interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-19"]`）
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c` · 来源 `service`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.id` · 来源 `service`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.started_at` · 来源 `service`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.expired_at` · 来源 `service`

<a id="cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e--interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae--e1ca683e37f8fdfc07c39b07ccdbf80faceb276c4c2340c35db43bd74464d109"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-19`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-19`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}` · `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **场景前置** `free-cancel-before-72h#deposit`
- **资源绑定** `depositRequestId` 来自 `free-cancel-before-72h_capture_3_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-19/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-19/schema` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-19/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6`](slices/cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6.json)

<a id="cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6--interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7"></a>

### readRequestCancellation

读取资源详情

- **交互** `interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `free-cancel-before-72h#cancel`
- **关联任务** [`implementation-task-83f1b13f72a019472be4d3cbec188f1ea4cd32dce9620862713cca59c7533246`](tasks.md#implementation-task-83f1b13f72a019472be4d3cbec188f1ea4cd32dce9620862713cca59c7533246) · [`implementation-task-46d5bfaa9baea45177992b49b234c9e435ffb46c8dbfdfe7cde4cfebfd137b2a`](tasks.md#implementation-task-46d5bfaa9baea45177992b49b234c9e435ffb46c8dbfdfe7cde4cfebfd137b2a) · [`implementation-task-20177fd9a529ed7a421ac169e1ee9b1252d2afe0e81b07289b95f1bcc1a0c882`](tasks.md#implementation-task-20177fd9a529ed7a421ac169e1ee9b1252d2afe0e81b07289b95f1bcc1a0c882)
- **关联操作** `readRequestCancellation`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/17` · `implementation` `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1cancellation-requests~1%7BcancellationRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestCancellation.（`cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6`、`interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-18"]`、`["interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-18"]`） · `missing-source` No authored client observation for readRequestCancellation.（`cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6`、`interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-17"]`、`["interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-17"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestCancellation.（`cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6`、`interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-18"]`、`["interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-18"]`） · `missing-source` No authored client observation for readRequestCancellation.（`cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6`、`interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-17"]`、`["interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-17"]`）
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.id` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.started_at` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.expired_at` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.no_show` · 来源 `service`

<a id="cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6--interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7--611d0631bff0f3e096d360c4de555a47ac2ac40726ededd208a07f2efc8b9e3f"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-18`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-18`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `readRequestCancellation` · `GET /cancellation-requests/{cancellationRequestId}` · `#/paths/~1cancellation-requests~1%7BcancellationRequestId%7D/get`
- **场景前置** `free-cancel-before-72h#cancel`
- **资源绑定** `cancellationRequestId` 来自 `free-cancel-before-72h_capture_7_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-18/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-18/schema` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-18/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6--interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994"></a>

### readRequestCancellation

读取资源详情

- **交互** `interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `free-cancel-before-72h#cancel`
- **关联任务** [`implementation-task-83f1b13f72a019472be4d3cbec188f1ea4cd32dce9620862713cca59c7533246`](tasks.md#implementation-task-83f1b13f72a019472be4d3cbec188f1ea4cd32dce9620862713cca59c7533246) · [`implementation-task-46d5bfaa9baea45177992b49b234c9e435ffb46c8dbfdfe7cde4cfebfd137b2a`](tasks.md#implementation-task-46d5bfaa9baea45177992b49b234c9e435ffb46c8dbfdfe7cde4cfebfd137b2a) · [`implementation-task-20177fd9a529ed7a421ac169e1ee9b1252d2afe0e81b07289b95f1bcc1a0c882`](tasks.md#implementation-task-20177fd9a529ed7a421ac169e1ee9b1252d2afe0e81b07289b95f1bcc1a0c882)
- **关联操作** `readRequestCancellation`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/16` · `implementation` `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1cancellation-requests~1%7BcancellationRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestCancellation.（`cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6`、`interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-18"]`、`["interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-18"]`） · `missing-source` No authored client observation for readRequestCancellation.（`cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6`、`interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-17"]`、`["interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-17"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestCancellation.（`cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6`、`interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-18"]`、`["interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-18"]`） · `missing-source` No authored client observation for readRequestCancellation.（`cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6`、`interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-17"]`、`["interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-17"]`）
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.id` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.started_at` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.expired_at` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.no_show` · 来源 `service`

<a id="cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6--interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994--20c443a212f8b9b3a4234704b5ef2fdd43d9b27bd6a89b221ab938bfc27c4084"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-17`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-17`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `readRequestCancellation` · `GET /cancellation-requests/{cancellationRequestId}` · `#/paths/~1cancellation-requests~1%7BcancellationRequestId%7D/get`
- **场景前置** `free-cancel-before-72h#cancel`
- **资源绑定** `cancellationRequestId` 来自 `free-cancel-before-72h_capture_7_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-17/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-17/schema` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-17/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3`](slices/cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3.json)

<a id="cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3--interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d"></a>

### readConfirmationUpgrade

读取资源详情

- **交互** `interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `oversell-upgrade-compensation#compensated`
- **关联任务** [`implementation-task-90ac61d8d0c96df477c87c5a89b792378c061bfcde0a8b93468f67beef703f0f`](tasks.md#implementation-task-90ac61d8d0c96df477c87c5a89b792378c061bfcde0a8b93468f67beef703f0f) · [`implementation-task-70b99effd91b5484e31655538741ccdc908373690281170814b6a99f0cfcfe13`](tasks.md#implementation-task-70b99effd91b5484e31655538741ccdc908373690281170814b6a99f0cfcfe13) · [`implementation-task-26f098ff7b55dab261092259d9d7f7193db920209391ee09f45a7d6abe6e7f7f`](tasks.md#implementation-task-26f098ff7b55dab261092259d9d7f7193db920209391ee09f45a7d6abe6e7f7f)
- **关联操作** `readConfirmationUpgrade`
- **来源** `story` `read.context-venue-booking-03a4890bf08c` `#/steps/5` · `implementation` `route.read.5d224393-6b0e-5799-a83e-593302b19cd7` `#/paths/~1upgrade-confirmations~1%7BupgradeConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationUpgrade.（`cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3`、`interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-6"]`、`["interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-6"]`） · `missing-source` No authored client observation for readConfirmationUpgrade.（`cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3`、`interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-5"]`、`["interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-5"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationUpgrade.（`cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3`、`interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-6"]`、`["interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-6"]`） · `missing-source` No authored client observation for readConfirmationUpgrade.（`cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3`、`interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-5"]`、`["interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-5"]`）
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.id` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.confirmed_at` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.replacement_slot` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.compensation_minor` · 来源 `service`

<a id="cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3--interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d--4b52d8b77c78ba206904cecf5b504fe5c60e7463408d187d1042e8d9494dee11"></a>

#### `read.context-venue-booking-03a4890bf08c` / `read.context-venue-booking-03a4890bf08c#get-6`

- **故事步骤** `read.context-venue-booking-03a4890bf08c` · `get-6`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `readConfirmationUpgrade` · `GET /upgrade-confirmations/{upgradeConfirmationId}` · `#/paths/~1upgrade-confirmations~1%7BupgradeConfirmationId%7D/get`
- **场景前置** `oversell-upgrade-compensation#compensated`
- **资源绑定** `upgradeConfirmationId` 来自 `read_11_upgradeConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-6/link/self` · `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-6/schema` · `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-6/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3--interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db"></a>

### readConfirmationUpgrade

读取资源详情

- **交互** `interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `oversell-upgrade-compensation#compensated`
- **关联任务** [`implementation-task-90ac61d8d0c96df477c87c5a89b792378c061bfcde0a8b93468f67beef703f0f`](tasks.md#implementation-task-90ac61d8d0c96df477c87c5a89b792378c061bfcde0a8b93468f67beef703f0f) · [`implementation-task-70b99effd91b5484e31655538741ccdc908373690281170814b6a99f0cfcfe13`](tasks.md#implementation-task-70b99effd91b5484e31655538741ccdc908373690281170814b6a99f0cfcfe13) · [`implementation-task-26f098ff7b55dab261092259d9d7f7193db920209391ee09f45a7d6abe6e7f7f`](tasks.md#implementation-task-26f098ff7b55dab261092259d9d7f7193db920209391ee09f45a7d6abe6e7f7f)
- **关联操作** `readConfirmationUpgrade`
- **来源** `story` `read.context-venue-booking-03a4890bf08c` `#/steps/4` · `implementation` `route.read.5d224393-6b0e-5799-a83e-593302b19cd7` `#/paths/~1upgrade-confirmations~1%7BupgradeConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationUpgrade.（`cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3`、`interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-6"]`、`["interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-6"]`） · `missing-source` No authored client observation for readConfirmationUpgrade.（`cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3`、`interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-5"]`、`["interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-5"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationUpgrade.（`cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3`、`interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-6"]`、`["interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-6"]`） · `missing-source` No authored client observation for readConfirmationUpgrade.（`cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3`、`interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-5"]`、`["interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-5"]`）
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.id` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.confirmed_at` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.replacement_slot` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.compensation_minor` · 来源 `service`

<a id="cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3--interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db--095e9d7b53f09d1dd9617962352435654bb43fcf5fda0e7f3bed12246226300c"></a>

#### `read.context-venue-booking-03a4890bf08c` / `read.context-venue-booking-03a4890bf08c#get-5`

- **故事步骤** `read.context-venue-booking-03a4890bf08c` · `get-5`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `readConfirmationUpgrade` · `GET /upgrade-confirmations/{upgradeConfirmationId}` · `#/paths/~1upgrade-confirmations~1%7BupgradeConfirmationId%7D/get`
- **场景前置** `oversell-upgrade-compensation#compensated`
- **资源绑定** `upgradeConfirmationId` 来自 `read_11_upgradeConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-5/link/self` · `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-5/schema` · `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-5/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce`](slices/cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce.json)

<a id="cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce--interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67"></a>

### readConfirmationCheckIn

读取资源详情

- **交互** `interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `standard-check-in#used`
- **关联任务** [`implementation-task-959bdd673e3b285e08d0210dea90f6f8f7f5ca38b0efdaecde804dce9ddbc9f0`](tasks.md#implementation-task-959bdd673e3b285e08d0210dea90f6f8f7f5ca38b0efdaecde804dce9ddbc9f0) · [`implementation-task-e224e5a8aa2c976f19de68ee35d5948ccef415c4095ada98478fef3b5598dac1`](tasks.md#implementation-task-e224e5a8aa2c976f19de68ee35d5948ccef415c4095ada98478fef3b5598dac1) · [`implementation-task-c13b2127985675fe27c16f53914d66358413ef7a8e96ce66e7dc6fd46d04b54e`](tasks.md#implementation-task-c13b2127985675fe27c16f53914d66358413ef7a8e96ce66e7dc6fd46d04b54e)
- **关联操作** `readConfirmationCheckIn`
- **来源** `story` `read.context-venue-booking-50df38d5e080` `#/steps/4` · `implementation` `route.read.a5a471d1-9e7f-525e-a026-138a1e5e04ee` `#/paths/~1check-in-confirmations~1%7BcheckInConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationCheckIn.（`cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce`、`interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-5"]`、`["interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-5"]`） · `missing-source` No authored client observation for readConfirmationCheckIn.（`cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce`、`interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-6"]`、`["interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-6"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationCheckIn.（`cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce`、`interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-5"]`、`["interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-5"]`） · `missing-source` No authored client observation for readConfirmationCheckIn.（`cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce`、`interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-6"]`、`["interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-6"]`）
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee` · 来源 `service`
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee.id` · 来源 `service`
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee.confirmed_at` · 来源 `service`

<a id="cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce--interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67--d71609eb62fffa8a41ebbdbc63bd142c617fbe0c7dd5e657cb16531550304b74"></a>

#### `read.context-venue-booking-50df38d5e080` / `read.context-venue-booking-50df38d5e080#get-5`

- **故事步骤** `read.context-venue-booking-50df38d5e080` · `get-5`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `readConfirmationCheckIn` · `GET /check-in-confirmations/{checkInConfirmationId}` · `#/paths/~1check-in-confirmations~1%7BcheckInConfirmationId%7D/get`
- **场景前置** `standard-check-in#used`
- **资源绑定** `checkInConfirmationId` 来自 `read_8_checkInConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-5/link/self` · `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-5/schema` · `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-5/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce--interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14"></a>

### readConfirmationCheckIn

读取资源详情

- **交互** `interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `standard-check-in#used`
- **关联任务** [`implementation-task-959bdd673e3b285e08d0210dea90f6f8f7f5ca38b0efdaecde804dce9ddbc9f0`](tasks.md#implementation-task-959bdd673e3b285e08d0210dea90f6f8f7f5ca38b0efdaecde804dce9ddbc9f0) · [`implementation-task-e224e5a8aa2c976f19de68ee35d5948ccef415c4095ada98478fef3b5598dac1`](tasks.md#implementation-task-e224e5a8aa2c976f19de68ee35d5948ccef415c4095ada98478fef3b5598dac1) · [`implementation-task-c13b2127985675fe27c16f53914d66358413ef7a8e96ce66e7dc6fd46d04b54e`](tasks.md#implementation-task-c13b2127985675fe27c16f53914d66358413ef7a8e96ce66e7dc6fd46d04b54e)
- **关联操作** `readConfirmationCheckIn`
- **来源** `story` `read.context-venue-booking-50df38d5e080` `#/steps/5` · `implementation` `route.read.a5a471d1-9e7f-525e-a026-138a1e5e04ee` `#/paths/~1check-in-confirmations~1%7BcheckInConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationCheckIn.（`cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce`、`interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-5"]`、`["interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-5"]`） · `missing-source` No authored client observation for readConfirmationCheckIn.（`cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce`、`interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-6"]`、`["interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-6"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationCheckIn.（`cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce`、`interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-5"]`、`["interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-5"]`） · `missing-source` No authored client observation for readConfirmationCheckIn.（`cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce`、`interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-6"]`、`["interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-6"]`）
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee` · 来源 `service`
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee.id` · 来源 `service`
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee.confirmed_at` · 来源 `service`

<a id="cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce--interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14--7175f8dd8bc8a652735a9509b0be9c81b34eb1718ae1d52e6ad35c780cb361c6"></a>

#### `read.context-venue-booking-50df38d5e080` / `read.context-venue-booking-50df38d5e080#get-6`

- **故事步骤** `read.context-venue-booking-50df38d5e080` · `get-6`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `readConfirmationCheckIn` · `GET /check-in-confirmations/{checkInConfirmationId}` · `#/paths/~1check-in-confirmations~1%7BcheckInConfirmationId%7D/get`
- **场景前置** `standard-check-in#used`
- **资源绑定** `checkInConfirmationId` 来自 `read_8_checkInConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-6/link/self` · `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-6/schema` · `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-6/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3`](slices/cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3.json)

<a id="cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3--interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661"></a>

### readConfirmationCancellation

读取资源详情

- **交互** `interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `free-cancel-before-72h#refunded`
- **关联任务** [`implementation-task-a5691de56b47a6eca4453a4af98a516b3377e8b809b08061d5a8a11f700c26fc`](tasks.md#implementation-task-a5691de56b47a6eca4453a4af98a516b3377e8b809b08061d5a8a11f700c26fc) · [`implementation-task-8fba1655f4260106730bcfb384d01ad2e2fac2afc24035d003ab83ec08ec5138`](tasks.md#implementation-task-8fba1655f4260106730bcfb384d01ad2e2fac2afc24035d003ab83ec08ec5138) · [`implementation-task-3c1531410238637c9d734970a6e049b5904814896e1b2e23803ddfb753b6ae71`](tasks.md#implementation-task-3c1531410238637c9d734970a6e049b5904814896e1b2e23803ddfb753b6ae71)
- **关联操作** `readConfirmationCancellation`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/10` · `implementation` `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1cancellation-confirmations~1%7BcancellationConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationCancellation.（`cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3`、`interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-11"]`、`["interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-11"]`） · `missing-source` No authored client observation for readConfirmationCancellation.（`cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3`、`interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-12"]`、`["interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-12"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationCancellation.（`cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3`、`interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-11"]`、`["interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-11"]`） · `missing-source` No authored client observation for readConfirmationCancellation.（`cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3`、`interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-12"]`、`["interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-12"]`）
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.id` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.confirmed_at` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.charge_minor` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.refund_minor` · 来源 `service`

<a id="cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3--interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661--284c87ef9caeb0e992198f8a63d3a721e3ae7dbb3e500e847ffb2cef5af2752f"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-11`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-11`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `readConfirmationCancellation` · `GET /cancellation-confirmations/{cancellationConfirmationId}` · `#/paths/~1cancellation-confirmations~1%7BcancellationConfirmationId%7D/get`
- **场景前置** `free-cancel-before-72h#refunded`
- **资源绑定** `cancellationConfirmationId` 来自 `read_8_cancellationConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-11/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-11/schema` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-11/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3--interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e"></a>

### readConfirmationCancellation

读取资源详情

- **交互** `interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `free-cancel-before-72h#refunded`
- **关联任务** [`implementation-task-a5691de56b47a6eca4453a4af98a516b3377e8b809b08061d5a8a11f700c26fc`](tasks.md#implementation-task-a5691de56b47a6eca4453a4af98a516b3377e8b809b08061d5a8a11f700c26fc) · [`implementation-task-8fba1655f4260106730bcfb384d01ad2e2fac2afc24035d003ab83ec08ec5138`](tasks.md#implementation-task-8fba1655f4260106730bcfb384d01ad2e2fac2afc24035d003ab83ec08ec5138) · [`implementation-task-3c1531410238637c9d734970a6e049b5904814896e1b2e23803ddfb753b6ae71`](tasks.md#implementation-task-3c1531410238637c9d734970a6e049b5904814896e1b2e23803ddfb753b6ae71)
- **关联操作** `readConfirmationCancellation`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/11` · `implementation` `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1cancellation-confirmations~1%7BcancellationConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationCancellation.（`cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3`、`interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-11"]`、`["interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-11"]`） · `missing-source` No authored client observation for readConfirmationCancellation.（`cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3`、`interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-12"]`、`["interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-12"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationCancellation.（`cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3`、`interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-11"]`、`["interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-11"]`） · `missing-source` No authored client observation for readConfirmationCancellation.（`cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3`、`interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-12"]`、`["interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-12"]`）
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.id` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.confirmed_at` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.charge_minor` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.refund_minor` · 来源 `service`

<a id="cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3--interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e--f46f1a1c4438beb5e5219cef0aeee558c40e5462e5f55958c02f1cb9c405bb8a"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-12`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-12`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `readConfirmationCancellation` · `GET /cancellation-confirmations/{cancellationConfirmationId}` · `#/paths/~1cancellation-confirmations~1%7BcancellationConfirmationId%7D/get`
- **场景前置** `free-cancel-before-72h#refunded`
- **资源绑定** `cancellationConfirmationId` 来自 `read_8_cancellationConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-12/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-12/schema` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-12/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff`](slices/cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff.json)

<a id="cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff--interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e"></a>

### readConfirmationDeposit

读取资源详情

- **交互** `interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `free-cancel-before-72h#paid`
- **关联任务** [`implementation-task-1a8cf48a613b0ce8986aa9286d4a41aa1a70cf46e4ec679b6e05682c3d7ce217`](tasks.md#implementation-task-1a8cf48a613b0ce8986aa9286d4a41aa1a70cf46e4ec679b6e05682c3d7ce217) · [`implementation-task-4076fe748319dc4fb921975809b0e1ebd6822641bfa36809177c94a3b75881ee`](tasks.md#implementation-task-4076fe748319dc4fb921975809b0e1ebd6822641bfa36809177c94a3b75881ee) · [`implementation-task-a187a49cb43e6b0ed8f576e9fd7f8723bb1281b143304b154346b4b205fbb115`](tasks.md#implementation-task-a187a49cb43e6b0ed8f576e9fd7f8723bb1281b143304b154346b4b205fbb115)
- **关联操作** `readConfirmationDeposit`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/13` · `implementation` `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationDeposit.（`cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff`、`interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-14"]`、`["interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-14"]`） · `missing-source` No authored client observation for readConfirmationDeposit.（`cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff`、`interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-13"]`、`["interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-13"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationDeposit.（`cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff`、`interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-14"]`、`["interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-14"]`） · `missing-source` No authored client observation for readConfirmationDeposit.（`cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff`、`interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-13"]`、`["interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-13"]`）
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0` · 来源 `service`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.id` · 来源 `service`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.confirmed_at` · 来源 `service`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.paid_minor` · 来源 `service`

<a id="cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff--interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e--c520b6f9b11d4152f81c66b79046a574328fd5ca33dc510c6a595a681ff34312"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-14`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-14`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}` · `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **场景前置** `free-cancel-before-72h#paid`
- **资源绑定** `depositConfirmationId` 来自 `read_4_depositConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-14/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-14/schema` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-14/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff--interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82"></a>

### readConfirmationDeposit

读取资源详情

- **交互** `interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `free-cancel-before-72h#paid`
- **关联任务** [`implementation-task-1a8cf48a613b0ce8986aa9286d4a41aa1a70cf46e4ec679b6e05682c3d7ce217`](tasks.md#implementation-task-1a8cf48a613b0ce8986aa9286d4a41aa1a70cf46e4ec679b6e05682c3d7ce217) · [`implementation-task-4076fe748319dc4fb921975809b0e1ebd6822641bfa36809177c94a3b75881ee`](tasks.md#implementation-task-4076fe748319dc4fb921975809b0e1ebd6822641bfa36809177c94a3b75881ee) · [`implementation-task-a187a49cb43e6b0ed8f576e9fd7f8723bb1281b143304b154346b4b205fbb115`](tasks.md#implementation-task-a187a49cb43e6b0ed8f576e9fd7f8723bb1281b143304b154346b4b205fbb115)
- **关联操作** `readConfirmationDeposit`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/12` · `implementation` `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationDeposit.（`cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff`、`interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-14"]`、`["interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-14"]`） · `missing-source` No authored client observation for readConfirmationDeposit.（`cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff`、`interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-13"]`、`["interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-13"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationDeposit.（`cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff`、`interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-14"]`、`["interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-14"]`） · `missing-source` No authored client observation for readConfirmationDeposit.（`cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff`、`interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-13"]`、`["interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-13"]`）
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0` · 来源 `service`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.id` · 来源 `service`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.confirmed_at` · 来源 `service`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.paid_minor` · 来源 `service`

<a id="cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff--interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82--b55ce2addb3d9b48fe998eac25e81e171a83b2380b7d37b5f767b1e4bf202e34"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-13`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-13`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}` · `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **场景前置** `free-cancel-before-72h#paid`
- **资源绑定** `depositConfirmationId` 来自 `read_4_depositConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-13/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-13/schema` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-13/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b`](slices/cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b.json)

<a id="cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b--interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78"></a>

### read-from-request.check-inConfirmationCheckIn

读取资源详情

- **交互** `interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `standard-check-in#used` · `standard-check-in#book`
- **关联任务** [`implementation-task-f5802fb0c3b9c46f117e1954062f24de5179dece265f3ae484a42a5b6f194a82`](tasks.md#implementation-task-f5802fb0c3b9c46f117e1954062f24de5179dece265f3ae484a42a5b6f194a82) · [`implementation-task-dddace406c51160a8d8c7fb6d0ee1a3cf11594869c8ca3d97f2d7007156dde4e`](tasks.md#implementation-task-dddace406c51160a8d8c7fb6d0ee1a3cf11594869c8ca3d97f2d7007156dde4e) · [`implementation-task-2a4ed384063d5a1a80b872c2358824b815090bf8d0c0b0d7fe828eeb6febb72d`](tasks.md#implementation-task-2a4ed384063d5a1a80b872c2358824b815090bf8d0c0b0d7fe828eeb6febb72d)
- **关联操作** `read-from-request.check-inConfirmationCheckIn`
- **来源** `story` `read.context-venue-booking-50df38d5e080` `#/steps/2` · `implementation` `route.read-from-09524520-f28d-5838-a312-ff4045219d8b.a5a471d1-9e7f-525e-a026-138a1e5e04ee` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.check-inConfirmationCheckIn.（`cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b`、`interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-3"]`、`["interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-3"]`） · `missing-source` No authored client observation for read-from-request.check-inConfirmationCheckIn.（`cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b`、`interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-4"]`、`["interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-4"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.check-inConfirmationCheckIn.（`cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b`、`interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-3"]`、`["interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-3"]`） · `missing-source` No authored client observation for read-from-request.check-inConfirmationCheckIn.（`cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b`、`interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-4"]`、`["interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-4"]`）
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee` · 来源 `service`
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee.id` · 来源 `service`
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee.confirmed_at` · 来源 `service`

<a id="cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b--interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78--0fd415ed412a18ff07ded20c6900d250a4f094d98239e7ca5c13c34ca607a8be"></a>

#### `read.context-venue-booking-50df38d5e080` / `read.context-venue-booking-50df38d5e080#get-3`

- **故事步骤** `read.context-venue-booking-50df38d5e080` · `get-3`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `read-from-request.check-inConfirmationCheckIn` · `GET /venue-bookings/{contractId}/check-in/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/get`
- **场景前置** `standard-check-in#used` · `standard-check-in#book`
- **资源绑定** `contractId` 来自 `standard-check-in_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-3/link/self` · `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-3/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b--interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f"></a>

### read-from-request.check-inConfirmationCheckIn

读取资源详情

- **交互** `interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `standard-check-in#used` · `standard-check-in#book`
- **关联任务** [`implementation-task-f5802fb0c3b9c46f117e1954062f24de5179dece265f3ae484a42a5b6f194a82`](tasks.md#implementation-task-f5802fb0c3b9c46f117e1954062f24de5179dece265f3ae484a42a5b6f194a82) · [`implementation-task-dddace406c51160a8d8c7fb6d0ee1a3cf11594869c8ca3d97f2d7007156dde4e`](tasks.md#implementation-task-dddace406c51160a8d8c7fb6d0ee1a3cf11594869c8ca3d97f2d7007156dde4e) · [`implementation-task-2a4ed384063d5a1a80b872c2358824b815090bf8d0c0b0d7fe828eeb6febb72d`](tasks.md#implementation-task-2a4ed384063d5a1a80b872c2358824b815090bf8d0c0b0d7fe828eeb6febb72d)
- **关联操作** `read-from-request.check-inConfirmationCheckIn`
- **来源** `story` `read.context-venue-booking-50df38d5e080` `#/steps/3` · `implementation` `route.read-from-09524520-f28d-5838-a312-ff4045219d8b.a5a471d1-9e7f-525e-a026-138a1e5e04ee` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.check-inConfirmationCheckIn.（`cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b`、`interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-3"]`、`["interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-3"]`） · `missing-source` No authored client observation for read-from-request.check-inConfirmationCheckIn.（`cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b`、`interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-4"]`、`["interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-4"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.check-inConfirmationCheckIn.（`cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b`、`interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-3"]`、`["interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-3"]`） · `missing-source` No authored client observation for read-from-request.check-inConfirmationCheckIn.（`cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b`、`interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-4"]`、`["interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-4"]`）
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee` · 来源 `service`
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee.id` · 来源 `service`
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee.confirmed_at` · 来源 `service`

<a id="cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b--interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f--1d050a535096f0cfb0d1d622a37dc1e8ebe77b887f0ac762d4d5d2c7ac5eded4"></a>

#### `read.context-venue-booking-50df38d5e080` / `read.context-venue-booking-50df38d5e080#get-4`

- **故事步骤** `read.context-venue-booking-50df38d5e080` · `get-4`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `read-from-request.check-inConfirmationCheckIn` · `GET /venue-bookings/{contractId}/check-in/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/get`
- **场景前置** `standard-check-in#used` · `standard-check-in#book`
- **资源绑定** `contractId` 来自 `standard-check-in_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-4/link/self` · `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-4/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609`](slices/cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609.json)

<a id="cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609--interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0"></a>

### read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade

读取资源详情

- **交互** `interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `oversell-upgrade-compensation#upgrade` · `standard-check-in#book`
- **关联任务** [`implementation-task-e92835b67bac3937e8cc18a5ce730db8edeedbda46d9a5e9848b6dd710cfe161`](tasks.md#implementation-task-e92835b67bac3937e8cc18a5ce730db8edeedbda46d9a5e9848b6dd710cfe161) · [`implementation-task-55a0f76fa7cd0e564d7f28532cc4d82aaaa21fb1a63fd944435960bf7deac322`](tasks.md#implementation-task-55a0f76fa7cd0e564d7f28532cc4d82aaaa21fb1a63fd944435960bf7deac322) · [`implementation-task-d209d21ed9002e53af673d111e00f0fae33507d5ca86c48c0475b0e5bb147aa1`](tasks.md#implementation-task-d209d21ed9002e53af673d111e00f0fae33507d5ca86c48c0475b0e5bb147aa1)
- **关联操作** `read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade`
- **来源** `story` `read.context-venue-booking-03a4890bf08c` `#/steps/1` · `implementation` `route.read-from-09524520-f28d-5838-a312-ff4045219d8b-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1compensations~1upgrade/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade.（`cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609`、`interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-2"]`、`["interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-2"]`） · `missing-source` No authored client observation for read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade.（`cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609`、`interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-1"]`、`["interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-1"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade.（`cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609`、`interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-2"]`、`["interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-2"]`） · `missing-source` No authored client observation for read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade.（`cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609`、`interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-1"]`、`["interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-1"]`）
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.id` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.started_at` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.expired_at` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.upgrade_rate_minor` · 来源 `service`

<a id="cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609--interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0--d80590b84e4e8eb843c9953899792ac9baa71b0bf60b2651d4512ab622a7757d"></a>

#### `read.context-venue-booking-03a4890bf08c` / `read.context-venue-booking-03a4890bf08c#get-2`

- **故事步骤** `read.context-venue-booking-03a4890bf08c` · `get-2`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade` · `GET /venue-bookings/{contractId}/check-in/compensations/upgrade` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1compensations~1upgrade/get`
- **场景前置** `oversell-upgrade-compensation#upgrade` · `standard-check-in#book`
- **资源绑定** `contractId` 来自 `oversell-upgrade-compensation_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-2/link/self` · `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-2/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609--interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370"></a>

### read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade

读取资源详情

- **交互** `interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `oversell-upgrade-compensation#upgrade` · `standard-check-in#book`
- **关联任务** [`implementation-task-e92835b67bac3937e8cc18a5ce730db8edeedbda46d9a5e9848b6dd710cfe161`](tasks.md#implementation-task-e92835b67bac3937e8cc18a5ce730db8edeedbda46d9a5e9848b6dd710cfe161) · [`implementation-task-55a0f76fa7cd0e564d7f28532cc4d82aaaa21fb1a63fd944435960bf7deac322`](tasks.md#implementation-task-55a0f76fa7cd0e564d7f28532cc4d82aaaa21fb1a63fd944435960bf7deac322) · [`implementation-task-d209d21ed9002e53af673d111e00f0fae33507d5ca86c48c0475b0e5bb147aa1`](tasks.md#implementation-task-d209d21ed9002e53af673d111e00f0fae33507d5ca86c48c0475b0e5bb147aa1)
- **关联操作** `read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade`
- **来源** `story` `read.context-venue-booking-03a4890bf08c` `#/steps/0` · `implementation` `route.read-from-09524520-f28d-5838-a312-ff4045219d8b-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1compensations~1upgrade/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade.（`cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609`、`interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-2"]`、`["interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-2"]`） · `missing-source` No authored client observation for read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade.（`cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609`、`interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-1"]`、`["interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-1"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade.（`cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609`、`interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-2"]`、`["interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-2"]`） · `missing-source` No authored client observation for read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade.（`cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609`、`interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-1"]`、`["interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-1"]`）
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.id` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.started_at` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.expired_at` · 来源 `service`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.upgrade_rate_minor` · 来源 `service`

<a id="cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609--interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370--215e035e18ebe3ba02490a7d13a09e7ebabe88215ec0fb0f79c2c5d7be488aa0"></a>

#### `read.context-venue-booking-03a4890bf08c` / `read.context-venue-booking-03a4890bf08c#get-1`

- **故事步骤** `read.context-venue-booking-03a4890bf08c` · `get-1`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade` · `GET /venue-bookings/{contractId}/check-in/compensations/upgrade` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1compensations~1upgrade/get`
- **场景前置** `oversell-upgrade-compensation#upgrade` · `standard-check-in#book`
- **资源绑定** `contractId` 来自 `oversell-upgrade-compensation_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-1/link/self` · `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-1/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371`](slices/cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371.json)

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371--interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6"></a>

### read-from-contract.venue-bookingRequestDeposit

读取资源详情

- **交互** `interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `free-cancel-before-72h#deposit` · `free-cancel-before-72h#book`
- **关联任务** [`implementation-task-07f53b1354a24aa7e420e18d4ed36d971586483eec1774ce098f3fcf1cc92b34`](tasks.md#implementation-task-07f53b1354a24aa7e420e18d4ed36d971586483eec1774ce098f3fcf1cc92b34) · [`implementation-task-f35261a05b41e5211df389feec6df6d09f2771a16857b37d30ad08666161c652`](tasks.md#implementation-task-f35261a05b41e5211df389feec6df6d09f2771a16857b37d30ad08666161c652) · [`implementation-task-9121e5b0cd5878900e975655df5cd4802ce15a7dc57dfecea766e8e9ce7319c9`](tasks.md#implementation-task-9121e5b0cd5878900e975655df5cd4802ce15a7dc57dfecea766e8e9ce7319c9)
- **关联操作** `read-from-contract.venue-bookingRequestDeposit`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/5` · `implementation` `route.read-from-351bebaa-63ad-53cb-a866-66e24ea3bcd4.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.venue-bookingRequestDeposit.（`cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371`、`interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-6"]`、`["interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-6"]`） · `missing-source` No authored client observation for read-from-contract.venue-bookingRequestDeposit.（`cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371`、`interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-5"]`、`["interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-5"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.venue-bookingRequestDeposit.（`cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371`、`interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-6"]`、`["interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-6"]`） · `missing-source` No authored client observation for read-from-contract.venue-bookingRequestDeposit.（`cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371`、`interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-5"]`、`["interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-5"]`）
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c` · 来源 `service`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.id` · 来源 `service`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.started_at` · 来源 `service`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371--interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6--c1b720ee4edb26410350270e8627e79c57ab1094c6587a5293bc20bd1ba3a0dc"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-6`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-6`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `read-from-contract.venue-bookingRequestDeposit` · `GET /venue-bookings/{contractId}/deposit` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/get`
- **场景前置** `free-cancel-before-72h#deposit` · `free-cancel-before-72h#book`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-6/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-6/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371--interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d"></a>

### read-from-contract.venue-bookingRequestDeposit

读取资源详情

- **交互** `interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `free-cancel-before-72h#deposit` · `free-cancel-before-72h#book`
- **关联任务** [`implementation-task-07f53b1354a24aa7e420e18d4ed36d971586483eec1774ce098f3fcf1cc92b34`](tasks.md#implementation-task-07f53b1354a24aa7e420e18d4ed36d971586483eec1774ce098f3fcf1cc92b34) · [`implementation-task-f35261a05b41e5211df389feec6df6d09f2771a16857b37d30ad08666161c652`](tasks.md#implementation-task-f35261a05b41e5211df389feec6df6d09f2771a16857b37d30ad08666161c652) · [`implementation-task-9121e5b0cd5878900e975655df5cd4802ce15a7dc57dfecea766e8e9ce7319c9`](tasks.md#implementation-task-9121e5b0cd5878900e975655df5cd4802ce15a7dc57dfecea766e8e9ce7319c9)
- **关联操作** `read-from-contract.venue-bookingRequestDeposit`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/4` · `implementation` `route.read-from-351bebaa-63ad-53cb-a866-66e24ea3bcd4.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.venue-bookingRequestDeposit.（`cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371`、`interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-6"]`、`["interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-6"]`） · `missing-source` No authored client observation for read-from-contract.venue-bookingRequestDeposit.（`cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371`、`interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-5"]`、`["interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-5"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.venue-bookingRequestDeposit.（`cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371`、`interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-6"]`、`["interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-6"]`） · `missing-source` No authored client observation for read-from-contract.venue-bookingRequestDeposit.（`cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371`、`interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-5"]`、`["interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-5"]`）
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c` · 来源 `service`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.id` · 来源 `service`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.started_at` · 来源 `service`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371--interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d--f44f5a8e1f21bd4140f4b7185d841f307025538f6b4dfefa8d0fbb8476932d34"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-5`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-5`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `read-from-contract.venue-bookingRequestDeposit` · `GET /venue-bookings/{contractId}/deposit` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/get`
- **场景前置** `free-cancel-before-72h#deposit` · `free-cancel-before-72h#book`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-5/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-5/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4`](slices/cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4.json)

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4--interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1"></a>

### read-from-contract.venue-bookingRequestCheckIn

读取资源详情

- **交互** `interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `standard-check-in#visit` · `standard-check-in#book`
- **关联任务** [`implementation-task-d7b65a80d2beee4aa1049240e7dc0f70424df7a1d9f5c68cdb3d167a7f7a19d7`](tasks.md#implementation-task-d7b65a80d2beee4aa1049240e7dc0f70424df7a1d9f5c68cdb3d167a7f7a19d7) · [`implementation-task-6d8d3e49f5263a26a5dc66ff19c1a8ec5535d503d082263b47ff4226fd62f61f`](tasks.md#implementation-task-6d8d3e49f5263a26a5dc66ff19c1a8ec5535d503d082263b47ff4226fd62f61f) · [`implementation-task-4bee635b4f268f200ee566baf332a90d359f3e48e002d3174326ff47193c4474`](tasks.md#implementation-task-4bee635b4f268f200ee566baf332a90d359f3e48e002d3174326ff47193c4474)
- **关联操作** `read-from-contract.venue-bookingRequestCheckIn`
- **来源** `story` `read.context-venue-booking-50df38d5e080` `#/steps/1` · `implementation` `route.read-from-351bebaa-63ad-53cb-a866-66e24ea3bcd4.09524520-f28d-5838-a312-ff4045219d8b` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCheckIn.（`cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4`、`interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-2"]`、`["interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-2"]`） · `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCheckIn.（`cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4`、`interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-1"]`、`["interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-1"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCheckIn.（`cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4`、`interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-2"]`、`["interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-2"]`） · `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCheckIn.（`cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4`、`interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-1"]`、`["interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-1"]`）
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b` · 来源 `service`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.id` · 来源 `service`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.started_at` · 来源 `service`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4--interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1--81d5690fa71ec44b4e759286d94872c921b784685f373562de75fcbd0beba078"></a>

#### `read.context-venue-booking-50df38d5e080` / `read.context-venue-booking-50df38d5e080#get-2`

- **故事步骤** `read.context-venue-booking-50df38d5e080` · `get-2`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `read-from-contract.venue-bookingRequestCheckIn` · `GET /venue-bookings/{contractId}/check-in` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/get`
- **场景前置** `standard-check-in#visit` · `standard-check-in#book`
- **资源绑定** `contractId` 来自 `standard-check-in_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.checked-in` · `open` → `breached` · `on_deadline` · `rule.oversold-slot`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-2/link/self` · `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-2/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4--interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a"></a>

### read-from-contract.venue-bookingRequestCheckIn

读取资源详情

- **交互** `interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `standard-check-in#visit` · `standard-check-in#book`
- **关联任务** [`implementation-task-d7b65a80d2beee4aa1049240e7dc0f70424df7a1d9f5c68cdb3d167a7f7a19d7`](tasks.md#implementation-task-d7b65a80d2beee4aa1049240e7dc0f70424df7a1d9f5c68cdb3d167a7f7a19d7) · [`implementation-task-6d8d3e49f5263a26a5dc66ff19c1a8ec5535d503d082263b47ff4226fd62f61f`](tasks.md#implementation-task-6d8d3e49f5263a26a5dc66ff19c1a8ec5535d503d082263b47ff4226fd62f61f) · [`implementation-task-4bee635b4f268f200ee566baf332a90d359f3e48e002d3174326ff47193c4474`](tasks.md#implementation-task-4bee635b4f268f200ee566baf332a90d359f3e48e002d3174326ff47193c4474)
- **关联操作** `read-from-contract.venue-bookingRequestCheckIn`
- **来源** `story` `read.context-venue-booking-50df38d5e080` `#/steps/0` · `implementation` `route.read-from-351bebaa-63ad-53cb-a866-66e24ea3bcd4.09524520-f28d-5838-a312-ff4045219d8b` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCheckIn.（`cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4`、`interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-2"]`、`["interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-2"]`） · `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCheckIn.（`cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4`、`interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-1"]`、`["interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-1"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCheckIn.（`cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4`、`interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-2"]`、`["interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-2"]`） · `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCheckIn.（`cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4`、`interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-1"]`、`["interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-1"]`）
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b` · 来源 `service`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.id` · 来源 `service`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.started_at` · 来源 `service`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4--interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a--f5f288722d689727c529a1daa3f2e8a5a2e23b16d10c54ca7bc4071d62d52ad2"></a>

#### `read.context-venue-booking-50df38d5e080` / `read.context-venue-booking-50df38d5e080#get-1`

- **故事步骤** `read.context-venue-booking-50df38d5e080` · `get-1`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `read-from-contract.venue-bookingRequestCheckIn` · `GET /venue-bookings/{contractId}/check-in` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/get`
- **场景前置** `standard-check-in#visit` · `standard-check-in#book`
- **资源绑定** `contractId` 来自 `standard-check-in_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.checked-in` · `open` → `breached` · `on_deadline` · `rule.oversold-slot`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-1/link/self` · `read.context-venue-booking-50df38d5e080/read.context-venue-booking-50df38d5e080%23get-1/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85`](slices/cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85.json)

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85--interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db"></a>

### read-from-contract.venue-bookingRequestCancellation

读取资源详情

- **交互** `interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `free-cancel-before-72h#cancel` · `free-cancel-before-72h#book`
- **关联任务** [`implementation-task-89870f4643d91391432d007745afc83edef3e0a636d194d5129b737f7e82cf82`](tasks.md#implementation-task-89870f4643d91391432d007745afc83edef3e0a636d194d5129b737f7e82cf82) · [`implementation-task-7af9504b23575a88c1297c09c0314ef4db473f1d3cb58e46134dfafd039c4fa0`](tasks.md#implementation-task-7af9504b23575a88c1297c09c0314ef4db473f1d3cb58e46134dfafd039c4fa0) · [`implementation-task-97a5a64ee7de9d8da50d6e7135707377ccd30c25ec357fb16404edb15013ccfa`](tasks.md#implementation-task-97a5a64ee7de9d8da50d6e7135707377ccd30c25ec357fb16404edb15013ccfa)
- **关联操作** `read-from-contract.venue-bookingRequestCancellation`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/3` · `implementation` `route.read-from-351bebaa-63ad-53cb-a866-66e24ea3bcd4.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCancellation.（`cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85`、`interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-4"]`、`["interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-4"]`） · `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCancellation.（`cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85`、`interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-3"]`、`["interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-3"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCancellation.（`cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85`、`interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-4"]`、`["interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-4"]`） · `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCancellation.（`cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85`、`interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-3"]`、`["interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-3"]`）
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.id` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.started_at` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.expired_at` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.no_show` · 来源 `service`

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85--interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db--1e6372430cb87dd752acdf4618661248bdb23fef042f6272fbfabe94fa6d5e05"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-4`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-4`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `read-from-contract.venue-bookingRequestCancellation` · `GET /venue-bookings/{contractId}/cancellation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/get`
- **场景前置** `free-cancel-before-72h#cancel` · `free-cancel-before-72h#book`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-4/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-4/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85--interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e"></a>

### read-from-contract.venue-bookingRequestCancellation

读取资源详情

- **交互** `interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `free-cancel-before-72h#cancel` · `free-cancel-before-72h#book`
- **关联任务** [`implementation-task-89870f4643d91391432d007745afc83edef3e0a636d194d5129b737f7e82cf82`](tasks.md#implementation-task-89870f4643d91391432d007745afc83edef3e0a636d194d5129b737f7e82cf82) · [`implementation-task-7af9504b23575a88c1297c09c0314ef4db473f1d3cb58e46134dfafd039c4fa0`](tasks.md#implementation-task-7af9504b23575a88c1297c09c0314ef4db473f1d3cb58e46134dfafd039c4fa0) · [`implementation-task-97a5a64ee7de9d8da50d6e7135707377ccd30c25ec357fb16404edb15013ccfa`](tasks.md#implementation-task-97a5a64ee7de9d8da50d6e7135707377ccd30c25ec357fb16404edb15013ccfa)
- **关联操作** `read-from-contract.venue-bookingRequestCancellation`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/2` · `implementation` `route.read-from-351bebaa-63ad-53cb-a866-66e24ea3bcd4.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCancellation.（`cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85`、`interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-4"]`、`["interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-4"]`） · `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCancellation.（`cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85`、`interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-3"]`、`["interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-3"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCancellation.（`cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85`、`interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-4"]`、`["interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-4"]`） · `missing-source` No authored client observation for read-from-contract.venue-bookingRequestCancellation.（`cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85`、`interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-3"]`、`["interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-3"]`）
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.id` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.started_at` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.expired_at` · 来源 `service`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.no_show` · 来源 `service`

<a id="cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85--interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e--5f718fd27d43e62a4d66e47b01481f003081759ec8f13ebedb0e3bee289932c3"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-3`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-3`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `read-from-contract.venue-bookingRequestCancellation` · `GET /venue-bookings/{contractId}/cancellation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/get`
- **场景前置** `free-cancel-before-72h#cancel` · `free-cancel-before-72h#book`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-3/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-3/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2`](slices/cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2.json)

<a id="cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2--interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337"></a>

### read-from-request.upgradeConfirmationUpgrade

读取资源详情

- **交互** `interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `oversell-upgrade-compensation#compensated` · `oversell-upgrade-compensation#upgrade`
- **关联任务** [`implementation-task-d7b7fb7bfbcd7b0fa959f7739e8f874c59ca046b510db4d8514abeb28fd592ae`](tasks.md#implementation-task-d7b7fb7bfbcd7b0fa959f7739e8f874c59ca046b510db4d8514abeb28fd592ae) · [`implementation-task-00ee652115699a130bfedc0b8967395f227ee6c99b460e981a0eca2366e20052`](tasks.md#implementation-task-00ee652115699a130bfedc0b8967395f227ee6c99b460e981a0eca2366e20052) · [`implementation-task-1b63a39d62091f6b994675194f3ae367d2cae57393809c4087d3da57aff528aa`](tasks.md#implementation-task-1b63a39d62091f6b994675194f3ae367d2cae57393809c4087d3da57aff528aa)
- **关联操作** `read-from-request.upgradeConfirmationUpgrade`
- **来源** `story` `read.context-venue-booking-03a4890bf08c` `#/steps/2` · `implementation` `route.read-from-3bef52ba-7b96-5810-a845-02bb50a1fb70.5d224393-6b0e-5799-a83e-593302b19cd7` `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.upgradeConfirmationUpgrade.（`cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2`、`interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-3"]`、`["interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-3"]`） · `missing-source` No authored client observation for read-from-request.upgradeConfirmationUpgrade.（`cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2`、`interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-4"]`、`["interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-4"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.upgradeConfirmationUpgrade.（`cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2`、`interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-3"]`、`["interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-3"]`） · `missing-source` No authored client observation for read-from-request.upgradeConfirmationUpgrade.（`cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2`、`interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-4"]`、`["interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-4"]`）
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.id` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.confirmed_at` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.replacement_slot` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.compensation_minor` · 来源 `service`

<a id="cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2--interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337--6c4bb13e1b8dbadb01cc776486f7ffc0f7e7176eea3e03d40f14ab47361e32c5"></a>

#### `read.context-venue-booking-03a4890bf08c` / `read.context-venue-booking-03a4890bf08c#get-3`

- **故事步骤** `read.context-venue-booking-03a4890bf08c` · `get-3`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `read-from-request.upgradeConfirmationUpgrade` · `GET /upgrade-requests/{upgradeRequestId}/confirmation` · `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D~1confirmation/get`
- **场景前置** `oversell-upgrade-compensation#compensated` · `oversell-upgrade-compensation#upgrade`
- **资源绑定** `upgradeRequestId` 来自 `oversell-upgrade-compensation_capture_9_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-3/link/self` · `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-3/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2--interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16"></a>

### read-from-request.upgradeConfirmationUpgrade

读取资源详情

- **交互** `interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `oversell-upgrade-compensation#compensated` · `oversell-upgrade-compensation#upgrade`
- **关联任务** [`implementation-task-d7b7fb7bfbcd7b0fa959f7739e8f874c59ca046b510db4d8514abeb28fd592ae`](tasks.md#implementation-task-d7b7fb7bfbcd7b0fa959f7739e8f874c59ca046b510db4d8514abeb28fd592ae) · [`implementation-task-00ee652115699a130bfedc0b8967395f227ee6c99b460e981a0eca2366e20052`](tasks.md#implementation-task-00ee652115699a130bfedc0b8967395f227ee6c99b460e981a0eca2366e20052) · [`implementation-task-1b63a39d62091f6b994675194f3ae367d2cae57393809c4087d3da57aff528aa`](tasks.md#implementation-task-1b63a39d62091f6b994675194f3ae367d2cae57393809c4087d3da57aff528aa)
- **关联操作** `read-from-request.upgradeConfirmationUpgrade`
- **来源** `story` `read.context-venue-booking-03a4890bf08c` `#/steps/3` · `implementation` `route.read-from-3bef52ba-7b96-5810-a845-02bb50a1fb70.5d224393-6b0e-5799-a83e-593302b19cd7` `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.upgradeConfirmationUpgrade.（`cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2`、`interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-3"]`、`["interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-3"]`） · `missing-source` No authored client observation for read-from-request.upgradeConfirmationUpgrade.（`cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2`、`interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-4"]`、`["interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-4"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.upgradeConfirmationUpgrade.（`cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2`、`interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-3"]`、`["interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-3"]`） · `missing-source` No authored client observation for read-from-request.upgradeConfirmationUpgrade.（`cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2`、`interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-4"]`、`["interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-4"]`）
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.id` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.confirmed_at` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.replacement_slot` · 来源 `service`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.compensation_minor` · 来源 `service`

<a id="cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2--interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16--9083b586eca6f7d2aea0de9f8e71452eadd6f64d73a365b67285be8ba0cd8e7b"></a>

#### `read.context-venue-booking-03a4890bf08c` / `read.context-venue-booking-03a4890bf08c#get-4`

- **故事步骤** `read.context-venue-booking-03a4890bf08c` · `get-4`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `read-from-request.upgradeConfirmationUpgrade` · `GET /upgrade-requests/{upgradeRequestId}/confirmation` · `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D~1confirmation/get`
- **场景前置** `oversell-upgrade-compensation#compensated` · `oversell-upgrade-compensation#upgrade`
- **资源绑定** `upgradeRequestId` 来自 `oversell-upgrade-compensation_capture_9_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-4/link/self` · `read.context-venue-booking-03a4890bf08c/read.context-venue-booking-03a4890bf08c%23get-4/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc`](slices/cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc.json)

<a id="cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc--interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab"></a>

### read-from-request.depositConfirmationDeposit

读取资源详情

- **交互** `interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `free-cancel-before-72h#paid` · `free-cancel-before-72h#book`
- **关联任务** [`implementation-task-d23bfb460a4ae6b229dad60b2d67532f69418e8f90ca81f0e36381bb0306dee6`](tasks.md#implementation-task-d23bfb460a4ae6b229dad60b2d67532f69418e8f90ca81f0e36381bb0306dee6) · [`implementation-task-c1fe52d99d3f27a3dcfe3b40c93b11545dce141146c5e172b442577b76bca96f`](tasks.md#implementation-task-c1fe52d99d3f27a3dcfe3b40c93b11545dce141146c5e172b442577b76bca96f) · [`implementation-task-386d308dbba8ce8d8156acc0b2abd8cdfb466bab9790bdec4579d9e418e61c44`](tasks.md#implementation-task-386d308dbba8ce8d8156acc0b2abd8cdfb466bab9790bdec4579d9e418e61c44)
- **关联操作** `read-from-request.depositConfirmationDeposit`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/8` · `implementation` `route.read-from-4a753228-c420-5c82-af74-684f9833900c.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.depositConfirmationDeposit.（`cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc`、`interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-9"]`、`["interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-9"]`） · `missing-source` No authored client observation for read-from-request.depositConfirmationDeposit.（`cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc`、`interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-10"]`、`["interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-10"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.depositConfirmationDeposit.（`cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc`、`interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-9"]`、`["interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-9"]`） · `missing-source` No authored client observation for read-from-request.depositConfirmationDeposit.（`cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc`、`interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-10"]`、`["interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-10"]`）
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0` · 来源 `service`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.id` · 来源 `service`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.confirmed_at` · 来源 `service`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.paid_minor` · 来源 `service`

<a id="cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc--interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab--866318bd0dcd50f34c5293137028c7609eace7f751c2b506faae9c08a26c577e"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-9`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-9`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `read-from-request.depositConfirmationDeposit` · `GET /venue-bookings/{contractId}/deposit/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/get`
- **场景前置** `free-cancel-before-72h#paid` · `free-cancel-before-72h#book`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-9/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-9/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc--interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503"></a>

### read-from-request.depositConfirmationDeposit

读取资源详情

- **交互** `interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `free-cancel-before-72h#paid` · `free-cancel-before-72h#book`
- **关联任务** [`implementation-task-d23bfb460a4ae6b229dad60b2d67532f69418e8f90ca81f0e36381bb0306dee6`](tasks.md#implementation-task-d23bfb460a4ae6b229dad60b2d67532f69418e8f90ca81f0e36381bb0306dee6) · [`implementation-task-c1fe52d99d3f27a3dcfe3b40c93b11545dce141146c5e172b442577b76bca96f`](tasks.md#implementation-task-c1fe52d99d3f27a3dcfe3b40c93b11545dce141146c5e172b442577b76bca96f) · [`implementation-task-386d308dbba8ce8d8156acc0b2abd8cdfb466bab9790bdec4579d9e418e61c44`](tasks.md#implementation-task-386d308dbba8ce8d8156acc0b2abd8cdfb466bab9790bdec4579d9e418e61c44)
- **关联操作** `read-from-request.depositConfirmationDeposit`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/9` · `implementation` `route.read-from-4a753228-c420-5c82-af74-684f9833900c.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.depositConfirmationDeposit.（`cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc`、`interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-9"]`、`["interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-9"]`） · `missing-source` No authored client observation for read-from-request.depositConfirmationDeposit.（`cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc`、`interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-10"]`、`["interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-10"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.depositConfirmationDeposit.（`cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc`、`interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-9"]`、`["interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-9"]`） · `missing-source` No authored client observation for read-from-request.depositConfirmationDeposit.（`cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc`、`interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-10"]`、`["interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-10"]`）
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0` · 来源 `service`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.id` · 来源 `service`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.confirmed_at` · 来源 `service`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.paid_minor` · 来源 `service`

<a id="cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc--interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503--9b617840bc82bcbcae3b46ff20f4f2e672f09a1c67ce07dfee89e35131f67b4b"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-10`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-10`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `read-from-request.depositConfirmationDeposit` · `GET /venue-bookings/{contractId}/deposit/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/get`
- **场景前置** `free-cancel-before-72h#paid` · `free-cancel-before-72h#book`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-10/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-10/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774`](slices/cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774.json)

<a id="cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774--interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882"></a>

### read-from-request.cancellationConfirmationCancellation

读取资源详情

- **交互** `interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `free-cancel-before-72h#refunded` · `free-cancel-before-72h#book`
- **关联任务** [`implementation-task-afebb9540b11b05cc95061e473bb6f0f8cd01dea81e87f988fc6020cd139248e`](tasks.md#implementation-task-afebb9540b11b05cc95061e473bb6f0f8cd01dea81e87f988fc6020cd139248e) · [`implementation-task-c90c18e8177454c085a6ffe067237847b6dabfeb5f40293b9cd993217544574b`](tasks.md#implementation-task-c90c18e8177454c085a6ffe067237847b6dabfeb5f40293b9cd993217544574b) · [`implementation-task-8f72199f875b9d5c66a7212053689169a1c605a469f63adb626a31a6427ec421`](tasks.md#implementation-task-8f72199f875b9d5c66a7212053689169a1c605a469f63adb626a31a6427ec421)
- **关联操作** `read-from-request.cancellationConfirmationCancellation`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/7` · `implementation` `route.read-from-57a65853-3b10-507d-ae3f-6bcfce95aaa1.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.cancellationConfirmationCancellation.（`cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774`、`interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-8"]`、`["interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-8"]`） · `missing-source` No authored client observation for read-from-request.cancellationConfirmationCancellation.（`cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774`、`interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-7"]`、`["interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-7"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.cancellationConfirmationCancellation.（`cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774`、`interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-8"]`、`["interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-8"]`） · `missing-source` No authored client observation for read-from-request.cancellationConfirmationCancellation.（`cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774`、`interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-7"]`、`["interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-7"]`）
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.id` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.confirmed_at` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.charge_minor` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.refund_minor` · 来源 `service`

<a id="cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774--interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882--5458c79e8326520f722ff0918d79e84fbf1ac69460a0bf2ff0d85cb701900ebf"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-8`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-8`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `read-from-request.cancellationConfirmationCancellation` · `GET /venue-bookings/{contractId}/cancellation/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/get`
- **场景前置** `free-cancel-before-72h#refunded` · `free-cancel-before-72h#book`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-8/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-8/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774--interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a"></a>

### read-from-request.cancellationConfirmationCancellation

读取资源详情

- **交互** `interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `free-cancel-before-72h#refunded` · `free-cancel-before-72h#book`
- **关联任务** [`implementation-task-afebb9540b11b05cc95061e473bb6f0f8cd01dea81e87f988fc6020cd139248e`](tasks.md#implementation-task-afebb9540b11b05cc95061e473bb6f0f8cd01dea81e87f988fc6020cd139248e) · [`implementation-task-c90c18e8177454c085a6ffe067237847b6dabfeb5f40293b9cd993217544574b`](tasks.md#implementation-task-c90c18e8177454c085a6ffe067237847b6dabfeb5f40293b9cd993217544574b) · [`implementation-task-8f72199f875b9d5c66a7212053689169a1c605a469f63adb626a31a6427ec421`](tasks.md#implementation-task-8f72199f875b9d5c66a7212053689169a1c605a469f63adb626a31a6427ec421)
- **关联操作** `read-from-request.cancellationConfirmationCancellation`
- **来源** `story` `read.context-venue-booking-e5a0cd4bef2f` `#/steps/6` · `implementation` `route.read-from-57a65853-3b10-507d-ae3f-6bcfce95aaa1.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.cancellationConfirmationCancellation.（`cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774`、`interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-8"]`、`["interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-8"]`） · `missing-source` No authored client observation for read-from-request.cancellationConfirmationCancellation.（`cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774`、`interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-7"]`、`["interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-7"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.cancellationConfirmationCancellation.（`cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774`、`interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-8"]`、`["interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-8"]`） · `missing-source` No authored client observation for read-from-request.cancellationConfirmationCancellation.（`cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774`、`interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-7"]`、`["interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-7"]`）
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.id` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.confirmed_at` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.charge_minor` · 来源 `service`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.refund_minor` · 来源 `service`

<a id="cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774--interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a--52b61b91f375905ac6e681426f5387c53c1aa09b62462cbe72da201a4f3ee1ea"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `read.context-venue-booking-e5a0cd4bef2f#get-7`

- **故事步骤** `read.context-venue-booking-e5a0cd4bef2f` · `get-7`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `read-from-request.cancellationConfirmationCancellation` · `GET /venue-bookings/{contractId}/cancellation/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/get`
- **场景前置** `free-cancel-before-72h#refunded` · `free-cancel-before-72h#book`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-7/link/self` · `read.context-venue-booking-e5a0cd4bef2f/read.context-venue-booking-e5a0cd4bef2f%23get-7/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f"></a>

## 发起超售升级补偿申请

能力卡 [`cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f`](slices/cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f.json)

<a id="cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f--interaction-60b187b0df26fed6fbd20b49377a205a84f16eb4f9cda6bc12574c05f9df1798"></a>

### branch-relation.request.upgrade-request.check-inRequestUpgrade

核销窗口结束仍无可用档期。预订人要求升级：替换档期价为 1000 元。

- **交互** `interaction-60b187b0df26fed6fbd20b49377a205a84f16eb4f9cda6bc12574c05f9df1798`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `standard-check-in#visit` · `oversell-upgrade-compensation#upgrade#discover`
- **关联任务** [`implementation-task-41920a2af2fda556c436f320a207f3d73225aa66cc97a2f3bfcdf22cb8a17de8`](tasks.md#implementation-task-41920a2af2fda556c436f320a207f3d73225aa66cc97a2f3bfcdf22cb8a17de8) · [`implementation-task-914e1845153dfb0c3bee9462df4da48abe11ee6db8e3f8aa74672fb0f830782a`](tasks.md#implementation-task-914e1845153dfb0c3bee9462df4da48abe11ee6db8e3f8aa74672fb0f830782a) · [`implementation-task-15366ddb8fb57c2af6a390606da7978636cd3168d8944b4fe69f96562fe6846f`](tasks.md#implementation-task-15366ddb8fb57c2af6a390606da7978636cd3168d8944b4fe69f96562fe6846f)
- **关联操作** `branch-relation.request.upgrade-request.check-inRequestUpgrade`
- **来源** `story` `oversell-upgrade-compensation` `#/steps/0` · `implementation` `route.branch-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1compensations~1upgrade/post` · `acceptance` `["oversell-upgrade-compensation__http__upgrade__route.branch-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70__auth-unauthenticated","oversell-upgrade-compensation__http__upgrade__route.branch-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70__auth-unauthenticated#check"]` · `acceptance` `["oversell-upgrade-compensation__neg__upgrade__input-missing-required-upgrade_rate_minor","oversell-upgrade-compensation__neg__upgrade__input-missing-required-upgrade_rate_minor#reject"]` · `acceptance` `["oversell-upgrade-compensation__neg__upgrade__state-duplicate-singleton","oversell-upgrade-compensation__neg__upgrade__state-duplicate-singleton#reject"]`
- **输入责任** `upgrade_rate_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70` · 来源 `service` · 详情读取 `route.read.3bef52ba-7b96-5810-a845-02bb50a1fb70`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.id` · 来源 `service` · 详情读取 `route.read.3bef52ba-7b96-5810-a845-02bb50a1fb70`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.started_at` · 来源 `service` · 详情读取 `route.read.3bef52ba-7b96-5810-a845-02bb50a1fb70`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.expired_at` · 来源 `service` · 详情读取 `route.read.3bef52ba-7b96-5810-a845-02bb50a1fb70`
- **结果** `accepted` · `3bef52ba-7b96-5810-a845-02bb50a1fb70.upgrade_rate_minor` · 来源 `service` · 详情读取 `route.read.3bef52ba-7b96-5810-a845-02bb50a1fb70`
- **失败与恢复** `authorization` · `["oversell-upgrade-compensation__http__upgrade__route.branch-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70__auth-unauthenticated","oversell-upgrade-compensation__http__upgrade__route.branch-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["oversell-upgrade-compensation__neg__upgrade__input-missing-required-upgrade_rate_minor","oversell-upgrade-compensation__neg__upgrade__input-missing-required-upgrade_rate_minor#reject"]` · input.missing\_required · 字段 `/upgrade_rate_minor` · 停止当前操作
- **失败与恢复** `conflict` · `["oversell-upgrade-compensation__neg__upgrade__state-duplicate-singleton","oversell-upgrade-compensation__neg__upgrade__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f--interaction-60b187b0df26fed6fbd20b49377a205a84f16eb4f9cda6bc12574c05f9df1798--cc4581bfa8dbddc1c1cc55a29b8d5a41c28c8718ced7d7c86b3b690cb12bdf97"></a>

#### `oversell-upgrade-compensation` / `oversell-upgrade-compensation#upgrade`

- **故事步骤** `oversell-upgrade-compensation` · `upgrade`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `branch-relation.request.upgrade-request.check-inRequestUpgrade` · `POST /venue-bookings/{contractId}/check-in/compensations/upgrade` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1compensations~1upgrade/post`
- **入口资格** 从 `oversell-upgrade-compensation#upgrade#discover` 提供的当前关系 `ev:compensate-upgrade` 进入
- **场景前置** `standard-check-in#visit` · `oversell-upgrade-compensation#upgrade#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **用例请求值** `upgrade_rate_minor` = `100000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:breached-request` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-upgrade`
- **详情读取** `readRequestUpgrade` · `GET /upgrade-requests/{upgradeRequestId}` · `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-07T12:00:00Z"` · `derived` · `$["id"]` = `"oversell-upgrade-compensation-upgrade"` · `service-id` · `$["started_at"]` = `"2026-09-06T12:00:00Z"` · `service-time` · `$["upgrade_rate_minor"]` = `100000` · `caller`
- **HTTP 义务** `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/identity` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/json-equal/%24%5B%22expired_at%22%5D` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/json-equal/%24%5B%22id%22%5D` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/json-equal/%24%5B%22started_at%22%5D` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/json-equal/%24%5B%22upgrade_rate_minor%22%5D` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/link/curies` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/link/ev%3Abreached-request` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/link/ev%3Aconfirm-upgrade` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/link/ev%3Acontract` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/link/self` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/location` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/schema` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/status`
- **客户端验收场景** `["interaction-60b187b0df26fed6fbd20b49377a205a84f16eb4f9cda6bc12574c05f9df1798","oversell-upgrade-compensation","oversell-upgrade-compensation#upgrade"]` · `story` `oversell-upgrade-compensation` `#/steps/0` · `implementation` `route.branch-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1compensations~1upgrade/post` · `acceptance` `["oversell-upgrade-compensation__http__upgrade__route.branch-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70__auth-unauthenticated","oversell-upgrade-compensation__http__upgrade__route.branch-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70__auth-unauthenticated#check"]` · `acceptance` `["oversell-upgrade-compensation__neg__upgrade__input-missing-required-upgrade_rate_minor","oversell-upgrade-compensation__neg__upgrade__input-missing-required-upgrade_rate_minor#reject"]` · `acceptance` `["oversell-upgrade-compensation__neg__upgrade__state-duplicate-singleton","oversell-upgrade-compensation__neg__upgrade__state-duplicate-singleton#reject"]` · `acceptance` `["oversell-upgrade-compensation","oversell-upgrade-compensation#upgrade"]`
- **验收步骤** 提供 `upgrade_rate_minor` → 执行 `branch-relation.request.upgrade-request.check-inRequestUpgrade` → 观察 `client-obligation-1798ade0b9ded123da58458ae68d68d1262bf15c3e047b17d23e0bd121ba5d13`
- **停止条件** `3bef52ba-7b96-5810-a845-02bb50a1fb70`
- **客户端义务** `client-obligation-1798ade0b9ded123da58458ae68d68d1262bf15c3e047b17d23e0bd121ba5d13` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `branch-relation.request.upgrade-request.check-inRequestUpgrade` · `real-client` · 预期 `{"fields":{"upgrade_rate_minor":100000},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `oversell-upgrade-compensation/oversell-upgrade-compensation%23upgrade/status`
- **待确认** `expired_at`、`id`、`started_at`、`upgrade_rate_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-branch-relation-request-upgr-6eb18f0633b372c90bc7317f62c21c82e1f361a88d869de9bf09bc07e4f9831f--interaction-60b187b0df26fed6fbd20b49377a205a84f16eb4f9cda6bc12574c05f9df1798--3c90142532639fdb342fa19021dfd2660330949d53298317109bf29787390777"></a>

#### `read.context-venue-booking-03a4890bf08c` / `oversell-upgrade-compensation#upgrade`

- **故事步骤** `oversell-upgrade-compensation` · `upgrade`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `branch-relation.request.upgrade-request.check-inRequestUpgrade` · `POST /venue-bookings/{contractId}/check-in/compensations/upgrade` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1compensations~1upgrade/post`
- **入口资格** 从 `oversell-upgrade-compensation#upgrade#discover` 提供的当前关系 `ev:compensate-upgrade` 进入
- **场景前置** `standard-check-in#visit` · `oversell-upgrade-compensation#upgrade#discover`
- **资源绑定** `contractId` 来自 `oversell-upgrade-compensation_capture_1_0`
- **用例请求值** `upgrade_rate_minor` = `100000`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:breached-request` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-upgrade`
- **详情读取** `readRequestUpgrade` · `GET /upgrade-requests/{upgradeRequestId}` · `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-07T12:00:00Z"` · `derived` · `$["id"]` = `"oversell-upgrade-compensation-upgrade"` · `service-id` · `$["started_at"]` = `"2026-09-06T12:00:00Z"` · `service-time` · `$["upgrade_rate_minor"]` = `100000` · `caller`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/identity` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/json-equal/%24%5B%22expired_at%22%5D` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/json-equal/%24%5B%22started_at%22%5D` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/json-equal/%24%5B%22upgrade_rate_minor%22%5D` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/link/curies` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/link/ev%3Abreached-request` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/link/ev%3Aconfirm-upgrade` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/link/ev%3Acontract` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/link/self` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/location` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/schema` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/status`
- **客户端验收场景** `["interaction-60b187b0df26fed6fbd20b49377a205a84f16eb4f9cda6bc12574c05f9df1798","read.context-venue-booking-03a4890bf08c","oversell-upgrade-compensation#upgrade"]` · `story` `oversell-upgrade-compensation` `#/steps/0` · `implementation` `route.branch-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1compensations~1upgrade/post` · `acceptance` `["oversell-upgrade-compensation__http__upgrade__route.branch-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70__auth-unauthenticated","oversell-upgrade-compensation__http__upgrade__route.branch-relation.request.upgrade-request.check-in.3bef52ba-7b96-5810-a845-02bb50a1fb70__auth-unauthenticated#check"]` · `acceptance` `["oversell-upgrade-compensation__neg__upgrade__input-missing-required-upgrade_rate_minor","oversell-upgrade-compensation__neg__upgrade__input-missing-required-upgrade_rate_minor#reject"]` · `acceptance` `["oversell-upgrade-compensation__neg__upgrade__state-duplicate-singleton","oversell-upgrade-compensation__neg__upgrade__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-venue-booking-03a4890bf08c","oversell-upgrade-compensation#upgrade"]`
- **验收步骤** 提供 `upgrade_rate_minor` → 执行 `branch-relation.request.upgrade-request.check-inRequestUpgrade` → 观察 `client-obligation-4fd1a3a16f023446ba12bfacdc1883fa13457aecc06d6544199529c4d5f649de`
- **停止条件** `3bef52ba-7b96-5810-a845-02bb50a1fb70`
- **客户端义务** `client-obligation-4fd1a3a16f023446ba12bfacdc1883fa13457aecc06d6544199529c4d5f649de` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `branch-relation.request.upgrade-request.check-inRequestUpgrade` · `real-client` · 预期 `{"fields":{"upgrade_rate_minor":100000},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23upgrade/status`
- **待确认** `expired_at`、`id`、`started_at`、`upgrade_rate_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b"></a>

## 登记升级与差价赔付回执

能力卡 [`cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b`](slices/cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b.json)

<a id="cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b--interaction-37e786ae503d23de93bfcad358aa5e80e50a9e30052e5222a76bba4b0fa5e698"></a>

### confirmConfirmationUpgrade

场地方提供备用档期并承担 200 元差价。

- **交互** `interaction-37e786ae503d23de93bfcad358aa5e80e50a9e30052e5222a76bba4b0fa5e698`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `oversell-upgrade-compensation#upgrade` · `oversell-upgrade-compensation#compensated#discover`
- **关联任务** [`implementation-task-315659d47cc38bd9b048aaad5d2c4015d9f7561a9f3a3c6b6f0d01e20037e876`](tasks.md#implementation-task-315659d47cc38bd9b048aaad5d2c4015d9f7561a9f3a3c6b6f0d01e20037e876) · [`implementation-task-52cf1a794d16f995092a148145fecd749b31dbc3c8984cad05da0ba7842e0930`](tasks.md#implementation-task-52cf1a794d16f995092a148145fecd749b31dbc3c8984cad05da0ba7842e0930) · [`implementation-task-1691c5a88b16c20d8b2f31a311726294fb9a0eb9bd6dbea6cbc25ba770a442a4`](tasks.md#implementation-task-1691c5a88b16c20d8b2f31a311726294fb9a0eb9bd6dbea6cbc25ba770a442a4)
- **关联操作** `confirmConfirmationUpgrade`
- **来源** `story` `oversell-upgrade-compensation` `#/steps/1` · `implementation` `route.confirm.5d224393-6b0e-5799-a83e-593302b19cd7` `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D~1confirmation/post` · `acceptance` `["oversell-upgrade-compensation__http__compensated__route.confirm.5d224393-6b0e-5799-a83e-593302b19cd7__auth-unauthenticated","oversell-upgrade-compensation__http__compensated__route.confirm.5d224393-6b0e-5799-a83e-593302b19cd7__auth-unauthenticated#check"]` · `acceptance` `["oversell-upgrade-compensation__neg__compensated__input-missing-required-replacement_slot","oversell-upgrade-compensation__neg__compensated__input-missing-required-replacement_slot#reject"]` · `acceptance` `["oversell-upgrade-compensation__neg__compensated__state-duplicate-singleton","oversell-upgrade-compensation__neg__compensated__state-duplicate-singleton#reject"]`
- **输入责任** `replacement_slot` · `user` · `id` · 可写 · 必填
- **输入责任** `compensation_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7` · 来源 `service` · 详情读取 `route.read.5d224393-6b0e-5799-a83e-593302b19cd7`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.id` · 来源 `service` · 详情读取 `route.read.5d224393-6b0e-5799-a83e-593302b19cd7`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.confirmed_at` · 来源 `service` · 详情读取 `route.read.5d224393-6b0e-5799-a83e-593302b19cd7`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.replacement_slot` · 来源 `service` · 详情读取 `route.read.5d224393-6b0e-5799-a83e-593302b19cd7`
- **结果** `accepted` · `5d224393-6b0e-5799-a83e-593302b19cd7.compensation_minor` · 来源 `service` · 详情读取 `route.read.5d224393-6b0e-5799-a83e-593302b19cd7`
- **失败与恢复** `authorization` · `["oversell-upgrade-compensation__http__compensated__route.confirm.5d224393-6b0e-5799-a83e-593302b19cd7__auth-unauthenticated","oversell-upgrade-compensation__http__compensated__route.confirm.5d224393-6b0e-5799-a83e-593302b19cd7__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["oversell-upgrade-compensation__neg__compensated__input-missing-required-replacement_slot","oversell-upgrade-compensation__neg__compensated__input-missing-required-replacement_slot#reject"]` · input.missing\_required · 字段 `/replacement_slot` · 停止当前操作
- **失败与恢复** `conflict` · `["oversell-upgrade-compensation__neg__compensated__state-duplicate-singleton","oversell-upgrade-compensation__neg__compensated__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b--interaction-37e786ae503d23de93bfcad358aa5e80e50a9e30052e5222a76bba4b0fa5e698--444351d57ce6eaa2550f73e79cf339fab1f9314cf37107005d09bf381bcde86a"></a>

#### `oversell-upgrade-compensation` / `oversell-upgrade-compensation#compensated`

- **故事步骤** `oversell-upgrade-compensation` · `compensated`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `confirmConfirmationUpgrade` · `POST /upgrade-requests/{upgradeRequestId}/confirmation` · `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D~1confirmation/post`
- **入口资格** 从 `oversell-upgrade-compensation#compensated#discover` 提供的当前关系 `ev:confirm-upgrade` 进入
- **场景前置** `oversell-upgrade-compensation#upgrade` · `oversell-upgrade-compensation#compensated#discover`
- **资源绑定** `upgradeRequestId` 来自 `capture_9_0`
- **用例请求值** `replacement_slot` = `"slot-upgraded"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationUpgrade` · `GET /upgrade-confirmations/{upgradeConfirmationId}` · `#/paths/~1upgrade-confirmations~1%7BupgradeConfirmationId%7D/get`
- **可读取的响应事实** `$["compensation_minor"]` = `20000` · `derived` · `$["confirmed_at"]` = `"2026-09-06T13:00:00Z"` · `service-time` · `$["id"]` = `"oversell-upgrade-compensation-compensated"` · `service-id` · `$["replacement_slot"]` = `"slot-upgraded"` · `caller`
- **HTTP 义务** `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/identity` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/json-equal/%24%5B%22compensation_minor%22%5D` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/json-equal/%24%5B%22confirmed_at%22%5D` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/json-equal/%24%5B%22id%22%5D` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/json-equal/%24%5B%22replacement_slot%22%5D` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/link/curies` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/link/ev%3Acontract` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/link/ev%3Arequest` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/link/self` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/location` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/schema` · `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/status`
- **客户端验收场景** `["interaction-37e786ae503d23de93bfcad358aa5e80e50a9e30052e5222a76bba4b0fa5e698","oversell-upgrade-compensation","oversell-upgrade-compensation#compensated"]` · `story` `oversell-upgrade-compensation` `#/steps/1` · `implementation` `route.confirm.5d224393-6b0e-5799-a83e-593302b19cd7` `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D~1confirmation/post` · `acceptance` `["oversell-upgrade-compensation__http__compensated__route.confirm.5d224393-6b0e-5799-a83e-593302b19cd7__auth-unauthenticated","oversell-upgrade-compensation__http__compensated__route.confirm.5d224393-6b0e-5799-a83e-593302b19cd7__auth-unauthenticated#check"]` · `acceptance` `["oversell-upgrade-compensation__neg__compensated__input-missing-required-replacement_slot","oversell-upgrade-compensation__neg__compensated__input-missing-required-replacement_slot#reject"]` · `acceptance` `["oversell-upgrade-compensation__neg__compensated__state-duplicate-singleton","oversell-upgrade-compensation__neg__compensated__state-duplicate-singleton#reject"]` · `acceptance` `["oversell-upgrade-compensation","oversell-upgrade-compensation#compensated"]`
- **验收步骤** 提供 `replacement_slot` → 执行 `confirmConfirmationUpgrade` → 观察 `client-obligation-8b9cea5e420c4a420ec3889910cb74ccda9563717a52d095e04b042e09682d2a`
- **停止条件** `5d224393-6b0e-5799-a83e-593302b19cd7`
- **客户端义务** `client-obligation-8b9cea5e420c4a420ec3889910cb74ccda9563717a52d095e04b042e09682d2a` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `confirmConfirmationUpgrade` · `real-client` · 预期 `{"fields":{"replacement_slot":"slot-upgraded"},"forbidden":["compensation_minor","confirmed_at","id"]}` · 来源 HTTP 义务 `oversell-upgrade-compensation/oversell-upgrade-compensation%23compensated/status`
- **待确认** `compensation_minor`、`confirmed_at`、`id`、`replacement_slot` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-5d224393-6b0e-5799-a-d6118e6cb87892727dcc4f6b7c434753b9dcb4465b077d0ed07cf001b284895b--interaction-37e786ae503d23de93bfcad358aa5e80e50a9e30052e5222a76bba4b0fa5e698--39eb6bdda1f9c14f8e207ab367272e3f19bba1a6c0cd30b0cbda527f744dca90"></a>

#### `read.context-venue-booking-03a4890bf08c` / `oversell-upgrade-compensation#compensated`

- **故事步骤** `oversell-upgrade-compensation` · `compensated`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `confirmConfirmationUpgrade` · `POST /upgrade-requests/{upgradeRequestId}/confirmation` · `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D~1confirmation/post`
- **入口资格** 从 `oversell-upgrade-compensation#compensated#discover` 提供的当前关系 `ev:confirm-upgrade` 进入
- **场景前置** `oversell-upgrade-compensation#upgrade` · `oversell-upgrade-compensation#compensated#discover`
- **资源绑定** `upgradeRequestId` 来自 `oversell-upgrade-compensation_capture_9_0`
- **用例请求值** `replacement_slot` = `"slot-upgraded"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationUpgrade` · `GET /upgrade-confirmations/{upgradeConfirmationId}` · `#/paths/~1upgrade-confirmations~1%7BupgradeConfirmationId%7D/get`
- **可读取的响应事实** `$["compensation_minor"]` = `20000` · `derived` · `$["confirmed_at"]` = `"2026-09-06T13:00:00Z"` · `service-time` · `$["id"]` = `"oversell-upgrade-compensation-compensated"` · `service-id` · `$["replacement_slot"]` = `"slot-upgraded"` · `caller`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/identity` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/json-equal/%24%5B%22compensation_minor%22%5D` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/json-equal/%24%5B%22replacement_slot%22%5D` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/link/curies` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/link/ev%3Acontract` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/link/ev%3Arequest` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/link/self` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/location` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/schema` · `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/status`
- **客户端验收场景** `["interaction-37e786ae503d23de93bfcad358aa5e80e50a9e30052e5222a76bba4b0fa5e698","read.context-venue-booking-03a4890bf08c","oversell-upgrade-compensation#compensated"]` · `story` `oversell-upgrade-compensation` `#/steps/1` · `implementation` `route.confirm.5d224393-6b0e-5799-a83e-593302b19cd7` `#/paths/~1upgrade-requests~1%7BupgradeRequestId%7D~1confirmation/post` · `acceptance` `["oversell-upgrade-compensation__http__compensated__route.confirm.5d224393-6b0e-5799-a83e-593302b19cd7__auth-unauthenticated","oversell-upgrade-compensation__http__compensated__route.confirm.5d224393-6b0e-5799-a83e-593302b19cd7__auth-unauthenticated#check"]` · `acceptance` `["oversell-upgrade-compensation__neg__compensated__input-missing-required-replacement_slot","oversell-upgrade-compensation__neg__compensated__input-missing-required-replacement_slot#reject"]` · `acceptance` `["oversell-upgrade-compensation__neg__compensated__state-duplicate-singleton","oversell-upgrade-compensation__neg__compensated__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-venue-booking-03a4890bf08c","oversell-upgrade-compensation#compensated"]`
- **验收步骤** 提供 `replacement_slot` → 执行 `confirmConfirmationUpgrade` → 观察 `client-obligation-54dd993136757bd2f556628c580ff10c208d51a70d5e622ef001de9b654c7e60`
- **停止条件** `5d224393-6b0e-5799-a83e-593302b19cd7`
- **客户端义务** `client-obligation-54dd993136757bd2f556628c580ff10c208d51a70d5e622ef001de9b654c7e60` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `confirmConfirmationUpgrade` · `real-client` · 预期 `{"fields":{"replacement_slot":"slot-upgraded"},"forbidden":["compensation_minor","confirmed_at","id"]}` · 来源 HTTP 义务 `read.context-venue-booking-03a4890bf08c/oversell-upgrade-compensation%23compensated/status`
- **待确认** `compensation_minor`、`confirmed_at`、`id`、`replacement_slot` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01"></a>

## 登记到场核销回执

能力卡 [`cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01`](slices/cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01.json)

<a id="cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01--interaction-9d687ef2952c374704e21f8d4cda837f8d4e013486ac7c09d59036844cc875b7"></a>

### confirmConfirmationCheckIn

场地方交付场地并核销到场。

- **交互** `interaction-9d687ef2952c374704e21f8d4cda837f8d4e013486ac7c09d59036844cc875b7`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `standard-check-in#visit` · `standard-check-in#used#discover`
- **关联任务** [`implementation-task-c3116bc1aa92c979f2299d7106fe38dbe59145f2613eaa1f59934f568709b2c0`](tasks.md#implementation-task-c3116bc1aa92c979f2299d7106fe38dbe59145f2613eaa1f59934f568709b2c0) · [`implementation-task-bfd418c160123a7658016f3460f011a38b140852269f288362e8e309cc107443`](tasks.md#implementation-task-bfd418c160123a7658016f3460f011a38b140852269f288362e8e309cc107443) · [`implementation-task-e005a0de37dcff0ae0e8d4c174062c28bb085f2e5aba4be2b7d9dd21497cb538`](tasks.md#implementation-task-e005a0de37dcff0ae0e8d4c174062c28bb085f2e5aba4be2b7d9dd21497cb538)
- **关联操作** `confirmConfirmationCheckIn`
- **来源** `story` `standard-check-in` `#/steps/4` · `implementation` `route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/post` · `acceptance` `["standard-check-in__http__used__route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee__auth-unauthenticated","standard-check-in__http__used__route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee__auth-unauthenticated#check"]` · `acceptance` `["standard-check-in__neg__used__state-deadline-expired","standard-check-in__neg__used__state-deadline-expired#reject"]` · `acceptance` `["standard-check-in__neg__used__state-duplicate-singleton","standard-check-in__neg__used__state-duplicate-singleton#reject"]`
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee` · 来源 `service` · 详情读取 `route.read.a5a471d1-9e7f-525e-a026-138a1e5e04ee`
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee.id` · 来源 `service` · 详情读取 `route.read.a5a471d1-9e7f-525e-a026-138a1e5e04ee`
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee.confirmed_at` · 来源 `service` · 详情读取 `route.read.a5a471d1-9e7f-525e-a026-138a1e5e04ee`
- **失败与恢复** `authorization` · `["standard-check-in__http__used__route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee__auth-unauthenticated","standard-check-in__http__used__route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["standard-check-in__neg__used__state-deadline-expired","standard-check-in__neg__used__state-deadline-expired#reject"]` · state.deadline\_expired · 停止当前操作
- **失败与恢复** `conflict` · `["standard-check-in__neg__used__state-duplicate-singleton","standard-check-in__neg__used__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01--interaction-9d687ef2952c374704e21f8d4cda837f8d4e013486ac7c09d59036844cc875b7--9695d491681f897d24e0f038f76027b67eacfab100a7afc9765eb974c8beb148"></a>

#### `read.context-venue-booking-50df38d5e080` / `standard-check-in#used`

- **故事步骤** `standard-check-in` · `used`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `confirmConfirmationCheckIn` · `POST /venue-bookings/{contractId}/check-in/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/post`
- **入口资格** 从 `standard-check-in#used#discover` 提供的当前关系 `ev:confirm-check-in` 进入
- **场景前置** `standard-check-in#visit` · `standard-check-in#used#discover`
- **资源绑定** `contractId` 来自 `standard-check-in_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationCheckIn` · `GET /check-in-confirmations/{checkInConfirmationId}` · `#/paths/~1check-in-confirmations~1%7BcheckInConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-06T10:00:00Z"` · `service-time` · `$["id"]` = `"standard-check-in-used"` · `service-id`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/standard-check-in%23used/identity` · `read.context-venue-booking-50df38d5e080/standard-check-in%23used/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23used/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23used/link/curies` · `read.context-venue-booking-50df38d5e080/standard-check-in%23used/link/ev%3Acontract` · `read.context-venue-booking-50df38d5e080/standard-check-in%23used/link/ev%3Arequest` · `read.context-venue-booking-50df38d5e080/standard-check-in%23used/link/self` · `read.context-venue-booking-50df38d5e080/standard-check-in%23used/location` · `read.context-venue-booking-50df38d5e080/standard-check-in%23used/schema` · `read.context-venue-booking-50df38d5e080/standard-check-in%23used/status`
- **客户端验收场景** `["interaction-9d687ef2952c374704e21f8d4cda837f8d4e013486ac7c09d59036844cc875b7","read.context-venue-booking-50df38d5e080","standard-check-in#used"]` · `story` `standard-check-in` `#/steps/4` · `implementation` `route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/post` · `acceptance` `["standard-check-in__http__used__route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee__auth-unauthenticated","standard-check-in__http__used__route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee__auth-unauthenticated#check"]` · `acceptance` `["standard-check-in__neg__used__state-deadline-expired","standard-check-in__neg__used__state-deadline-expired#reject"]` · `acceptance` `["standard-check-in__neg__used__state-duplicate-singleton","standard-check-in__neg__used__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-venue-booking-50df38d5e080","standard-check-in#used"]`
- **验收步骤** 执行 `confirmConfirmationCheckIn` → 观察 `client-obligation-1c9e1d69287dd1f643536ab804f3bcb13ce60208b7453c99fd3e05d9438cbb9e`
- **停止条件** `a5a471d1-9e7f-525e-a026-138a1e5e04ee`
- **客户端义务** `client-obligation-1c9e1d69287dd1f643536ab804f3bcb13ce60208b7453c99fd3e05d9438cbb9e` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `confirmConfirmationCheckIn` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `read.context-venue-booking-50df38d5e080/standard-check-in%23used/status`
- **待确认** `confirmed_at`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01--interaction-9d687ef2952c374704e21f8d4cda837f8d4e013486ac7c09d59036844cc875b7--c8dfb0a5255254b6c7a42f0f1b39890c32bfa641cc6f7c258c4e598483042f5f"></a>

#### `standard-check-in` / `standard-check-in#used`

- **故事步骤** `standard-check-in` · `used`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `confirmConfirmationCheckIn` · `POST /venue-bookings/{contractId}/check-in/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/post`
- **入口资格** 从 `standard-check-in#used#discover` 提供的当前关系 `ev:confirm-check-in` 进入
- **场景前置** `standard-check-in#visit` · `standard-check-in#used#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationCheckIn` · `GET /check-in-confirmations/{checkInConfirmationId}` · `#/paths/~1check-in-confirmations~1%7BcheckInConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-06T10:00:00Z"` · `service-time` · `$["id"]` = `"standard-check-in-used"` · `service-id`
- **HTTP 义务** `standard-check-in/standard-check-in%23used/identity` · `standard-check-in/standard-check-in%23used/json-equal/%24%5B%22confirmed_at%22%5D` · `standard-check-in/standard-check-in%23used/json-equal/%24%5B%22id%22%5D` · `standard-check-in/standard-check-in%23used/link/curies` · `standard-check-in/standard-check-in%23used/link/ev%3Acontract` · `standard-check-in/standard-check-in%23used/link/ev%3Arequest` · `standard-check-in/standard-check-in%23used/link/self` · `standard-check-in/standard-check-in%23used/location` · `standard-check-in/standard-check-in%23used/schema` · `standard-check-in/standard-check-in%23used/status`
- **客户端验收场景** `["interaction-9d687ef2952c374704e21f8d4cda837f8d4e013486ac7c09d59036844cc875b7","standard-check-in","standard-check-in#used"]` · `story` `standard-check-in` `#/steps/4` · `implementation` `route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/post` · `acceptance` `["standard-check-in__http__used__route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee__auth-unauthenticated","standard-check-in__http__used__route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee__auth-unauthenticated#check"]` · `acceptance` `["standard-check-in__neg__used__state-deadline-expired","standard-check-in__neg__used__state-deadline-expired#reject"]` · `acceptance` `["standard-check-in__neg__used__state-duplicate-singleton","standard-check-in__neg__used__state-duplicate-singleton#reject"]` · `acceptance` `["standard-check-in","standard-check-in#used"]`
- **验收步骤** 执行 `confirmConfirmationCheckIn` → 观察 `client-obligation-f68664d68d7bf1856f4b7393d27f6110a7e456c70f109d1b1209c95aca8a7156`
- **停止条件** `a5a471d1-9e7f-525e-a026-138a1e5e04ee`
- **客户端义务** `client-obligation-f68664d68d7bf1856f4b7393d27f6110a7e456c70f109d1b1209c95aca8a7156` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `confirmConfirmationCheckIn` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `standard-check-in/standard-check-in%23used/status`
- **待确认** `confirmed_at`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01--interaction-bcd3a5ac5913e581674f3521625a7683f7fa9f1d1bdc95a94c5e5b79efe399c1"></a>

### confirmConfirmationCheckIn

场地方交付场地并核销到场。

- **交互** `interaction-bcd3a5ac5913e581674f3521625a7683f7fa9f1d1bdc95a94c5e5b79efe399c1`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `late-cancel-within-24h#prior-visit` · `late-cancel-within-24h#prior-used#discover`
- **关联任务** [`implementation-task-c3116bc1aa92c979f2299d7106fe38dbe59145f2613eaa1f59934f568709b2c0`](tasks.md#implementation-task-c3116bc1aa92c979f2299d7106fe38dbe59145f2613eaa1f59934f568709b2c0) · [`implementation-task-bfd418c160123a7658016f3460f011a38b140852269f288362e8e309cc107443`](tasks.md#implementation-task-bfd418c160123a7658016f3460f011a38b140852269f288362e8e309cc107443) · [`implementation-task-e005a0de37dcff0ae0e8d4c174062c28bb085f2e5aba4be2b7d9dd21497cb538`](tasks.md#implementation-task-e005a0de37dcff0ae0e8d4c174062c28bb085f2e5aba4be2b7d9dd21497cb538)
- **关联操作** `confirmConfirmationCheckIn`
- **来源** `story` `late-cancel-within-24h` `#/steps/4` · `implementation` `route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/post`
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee` · 来源 `service` · 详情读取 `route.read.a5a471d1-9e7f-525e-a026-138a1e5e04ee`
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee.id` · 来源 `service` · 详情读取 `route.read.a5a471d1-9e7f-525e-a026-138a1e5e04ee`
- **结果** `accepted` · `a5a471d1-9e7f-525e-a026-138a1e5e04ee.confirmed_at` · 来源 `service` · 详情读取 `route.read.a5a471d1-9e7f-525e-a026-138a1e5e04ee`

<a id="cap-write-route-confirm-a5a471d1-9e7f-525e-a-b131ccb0d8b342f78041e4eaa1604fa21dc562571a0872aa06e1a16c37916f01--interaction-bcd3a5ac5913e581674f3521625a7683f7fa9f1d1bdc95a94c5e5b79efe399c1--ebbc3bca78fa2ad90d4367c035aaa7edda77eec8d324a0472a0118d53d450cb7"></a>

#### `late-cancel-within-24h` / `late-cancel-within-24h#prior-used`

- **故事步骤** `late-cancel-within-24h` · `prior-used`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `confirmConfirmationCheckIn` · `POST /venue-bookings/{contractId}/check-in/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/post`
- **入口资格** 从 `late-cancel-within-24h#prior-used#discover` 提供的当前关系 `ev:confirm-check-in` 进入
- **场景前置** `late-cancel-within-24h#prior-visit` · `late-cancel-within-24h#prior-used#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationCheckIn` · `GET /check-in-confirmations/{checkInConfirmationId}` · `#/paths/~1check-in-confirmations~1%7BcheckInConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-02T10:00:00Z"` · `service-time` · `$["id"]` = `"late-cancel-within-24h-prior-used"` · `service-id`
- **HTTP 义务** `late-cancel-within-24h/late-cancel-within-24h%23prior-used/identity` · `late-cancel-within-24h/late-cancel-within-24h%23prior-used/json-equal/%24%5B%22confirmed_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-used/json-equal/%24%5B%22id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-used/link/curies` · `late-cancel-within-24h/late-cancel-within-24h%23prior-used/link/ev%3Acontract` · `late-cancel-within-24h/late-cancel-within-24h%23prior-used/link/ev%3Arequest` · `late-cancel-within-24h/late-cancel-within-24h%23prior-used/link/self` · `late-cancel-within-24h/late-cancel-within-24h%23prior-used/location` · `late-cancel-within-24h/late-cancel-within-24h%23prior-used/schema` · `late-cancel-within-24h/late-cancel-within-24h%23prior-used/status`
- **客户端验收场景** `["interaction-bcd3a5ac5913e581674f3521625a7683f7fa9f1d1bdc95a94c5e5b79efe399c1","late-cancel-within-24h","late-cancel-within-24h#prior-used"]` · `story` `late-cancel-within-24h` `#/steps/4` · `implementation` `route.confirm.a5a471d1-9e7f-525e-a026-138a1e5e04ee` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in~1confirmation/post` · `acceptance` `["late-cancel-within-24h","late-cancel-within-24h#prior-used"]`
- **验收步骤** 执行 `confirmConfirmationCheckIn` → 观察 `client-obligation-c6de54032b9c22c4088be4f1737fa93514cb753816225e5344cb8fdd9fd4149c`
- **停止条件** `a5a471d1-9e7f-525e-a026-138a1e5e04ee`
- **客户端义务** `client-obligation-c6de54032b9c22c4088be4f1737fa93514cb753816225e5344cb8fdd9fd4149c` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `confirmConfirmationCheckIn` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `late-cancel-within-24h/late-cancel-within-24h%23prior-used/status`
- **待确认** `confirmed_at`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6"></a>

## 登记退改结算凭证

能力卡 [`cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6`](slices/cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6.json)

<a id="cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-4bc8e78ebf4b8ce8e37efd0eed3ff261dbbd38d3f08d7c369c6056dbb5801f9c"></a>

### confirmConfirmationCancellation

场地方按取消时间对应的档位核算扣款和退款。

- **交互** `interaction-4bc8e78ebf4b8ce8e37efd0eed3ff261dbbd38d3f08d7c369c6056dbb5801f9c`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `free-cancel-before-72h#cancel` · `free-cancel-before-72h#refunded#discover`
- **关联任务** [`implementation-task-b31099b62a04573f2594a5371f8aa7cc92e4d29c5f00028f56d0145fb4640207`](tasks.md#implementation-task-b31099b62a04573f2594a5371f8aa7cc92e4d29c5f00028f56d0145fb4640207) · [`implementation-task-9dad9f2e8dcfd3f4882255384f3224d4c9cdf62176e9b1b53b30c7496309a50f`](tasks.md#implementation-task-9dad9f2e8dcfd3f4882255384f3224d4c9cdf62176e9b1b53b30c7496309a50f) · [`implementation-task-2a460d5d5c023cf8f590aeb3ea5fe696a2e834fb297aa26aed86722c08d501b7`](tasks.md#implementation-task-2a460d5d5c023cf8f590aeb3ea5fe696a2e834fb297aa26aed86722c08d501b7)
- **关联操作** `confirmConfirmationCancellation`
- **来源** `story` `free-cancel-before-72h` `#/steps/4` · `implementation` `route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post` · `acceptance` `["free-cancel-before-72h__http__refunded__route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784__auth-unauthenticated","free-cancel-before-72h__http__refunded__route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__refunded__state-duplicate-singleton","free-cancel-before-72h__neg__refunded__state-duplicate-singleton#reject"]`
- **输入责任** `charge_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `refund_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.id` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.confirmed_at` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.charge_minor` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.refund_minor` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **失败与恢复** `authorization` · `["free-cancel-before-72h__http__refunded__route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784__auth-unauthenticated","free-cancel-before-72h__http__refunded__route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["free-cancel-before-72h__neg__refunded__state-duplicate-singleton","free-cancel-before-72h__neg__refunded__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-4bc8e78ebf4b8ce8e37efd0eed3ff261dbbd38d3f08d7c369c6056dbb5801f9c--6cba315d91dc54551ad25739e23c9b470046c46a535db572dfbe88215df47837"></a>

#### `free-cancel-before-72h` / `free-cancel-before-72h#refunded`

- **故事步骤** `free-cancel-before-72h` · `refunded`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `confirmConfirmationCancellation` · `POST /venue-bookings/{contractId}/cancellation/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post`
- **入口资格** 从 `free-cancel-before-72h#refunded#discover` 提供的当前关系 `ev:confirm-cancellation` 进入
- **场景前置** `free-cancel-before-72h#cancel` · `free-cancel-before-72h#refunded#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationCancellation` · `GET /cancellation-confirmations/{cancellationConfirmationId}` · `#/paths/~1cancellation-confirmations~1%7BcancellationConfirmationId%7D/get`
- **可读取的响应事实** `$["charge_minor"]` = `0` · `derived` · `$["confirmed_at"]` = `"2026-09-03T09:00:00Z"` · `service-time` · `$["id"]` = `"free-cancel-before-72h-refunded"` · `service-id` · `$["refund_minor"]` = `80000` · `derived`
- **HTTP 义务** `free-cancel-before-72h/free-cancel-before-72h%23refunded/identity` · `free-cancel-before-72h/free-cancel-before-72h%23refunded/json-equal/%24%5B%22charge_minor%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23refunded/json-equal/%24%5B%22confirmed_at%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23refunded/json-equal/%24%5B%22id%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23refunded/json-equal/%24%5B%22refund_minor%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23refunded/link/curies` · `free-cancel-before-72h/free-cancel-before-72h%23refunded/link/ev%3Acontract` · `free-cancel-before-72h/free-cancel-before-72h%23refunded/link/ev%3Arequest` · `free-cancel-before-72h/free-cancel-before-72h%23refunded/link/self` · `free-cancel-before-72h/free-cancel-before-72h%23refunded/location` · `free-cancel-before-72h/free-cancel-before-72h%23refunded/schema` · `free-cancel-before-72h/free-cancel-before-72h%23refunded/status`
- **客户端验收场景** `["interaction-4bc8e78ebf4b8ce8e37efd0eed3ff261dbbd38d3f08d7c369c6056dbb5801f9c","free-cancel-before-72h","free-cancel-before-72h#refunded"]` · `story` `free-cancel-before-72h` `#/steps/4` · `implementation` `route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post` · `acceptance` `["free-cancel-before-72h__http__refunded__route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784__auth-unauthenticated","free-cancel-before-72h__http__refunded__route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__refunded__state-duplicate-singleton","free-cancel-before-72h__neg__refunded__state-duplicate-singleton#reject"]` · `acceptance` `["free-cancel-before-72h","free-cancel-before-72h#refunded"]`
- **验收步骤** 执行 `confirmConfirmationCancellation` → 观察 `client-obligation-00e8e7d41f80b6b4d07cfe01afaf4ec39aa9eb53c0a889a4996bd29125e4aa65`
- **停止条件** `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **客户端义务** `client-obligation-00e8e7d41f80b6b4d07cfe01afaf4ec39aa9eb53c0a889a4996bd29125e4aa65` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `confirmConfirmationCancellation` · `real-client` · 预期 `{"fields":{},"forbidden":["charge_minor","confirmed_at","id","refund_minor"]}` · 来源 HTTP 义务 `free-cancel-before-72h/free-cancel-before-72h%23refunded/status`
- **待确认** `charge_minor`、`confirmed_at`、`id`、`refund_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-4bc8e78ebf4b8ce8e37efd0eed3ff261dbbd38d3f08d7c369c6056dbb5801f9c--fb328354e739df9bb92055fb45b086e302de1dcc552083f676d5a37b563b8f97"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `free-cancel-before-72h#refunded`

- **故事步骤** `free-cancel-before-72h` · `refunded`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `confirmConfirmationCancellation` · `POST /venue-bookings/{contractId}/cancellation/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post`
- **入口资格** 从 `free-cancel-before-72h#refunded#discover` 提供的当前关系 `ev:confirm-cancellation` 进入
- **场景前置** `free-cancel-before-72h#cancel` · `free-cancel-before-72h#refunded#discover`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationCancellation` · `GET /cancellation-confirmations/{cancellationConfirmationId}` · `#/paths/~1cancellation-confirmations~1%7BcancellationConfirmationId%7D/get`
- **可读取的响应事实** `$["charge_minor"]` = `0` · `derived` · `$["confirmed_at"]` = `"2026-09-03T09:00:00Z"` · `service-time` · `$["id"]` = `"free-cancel-before-72h-refunded"` · `service-id` · `$["refund_minor"]` = `80000` · `derived`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/identity` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/json-equal/%24%5B%22charge_minor%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/json-equal/%24%5B%22refund_minor%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/link/curies` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/link/ev%3Acontract` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/link/ev%3Arequest` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/link/self` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/location` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/schema` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/status`
- **客户端验收场景** `["interaction-4bc8e78ebf4b8ce8e37efd0eed3ff261dbbd38d3f08d7c369c6056dbb5801f9c","read.context-venue-booking-e5a0cd4bef2f","free-cancel-before-72h#refunded"]` · `story` `free-cancel-before-72h` `#/steps/4` · `implementation` `route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post` · `acceptance` `["free-cancel-before-72h__http__refunded__route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784__auth-unauthenticated","free-cancel-before-72h__http__refunded__route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__refunded__state-duplicate-singleton","free-cancel-before-72h__neg__refunded__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-venue-booking-e5a0cd4bef2f","free-cancel-before-72h#refunded"]`
- **验收步骤** 执行 `confirmConfirmationCancellation` → 观察 `client-obligation-a67a69a026bff8664298de4698fc1fc0bbac40c546cada69f0f0eb2765690ec7`
- **停止条件** `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **客户端义务** `client-obligation-a67a69a026bff8664298de4698fc1fc0bbac40c546cada69f0f0eb2765690ec7` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `confirmConfirmationCancellation` · `real-client` · 预期 `{"fields":{},"forbidden":["charge_minor","confirmed_at","id","refund_minor"]}` · 来源 HTTP 义务 `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23refunded/status`
- **待确认** `charge_minor`、`confirmed_at`、`id`、`refund_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-55eddec768184cb3fd4742286a709907cccee9400b0d15f22460897257b60fa6"></a>

### confirmConfirmationCancellation

场地方按取消时间对应的档位核算扣款和退款。

- **交互** `interaction-55eddec768184cb3fd4742286a709907cccee9400b0d15f22460897257b60fa6`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `half-charge-at-24h#cancel` · `half-charge-at-24h#refunded#discover`
- **关联任务** [`implementation-task-b31099b62a04573f2594a5371f8aa7cc92e4d29c5f00028f56d0145fb4640207`](tasks.md#implementation-task-b31099b62a04573f2594a5371f8aa7cc92e4d29c5f00028f56d0145fb4640207) · [`implementation-task-9dad9f2e8dcfd3f4882255384f3224d4c9cdf62176e9b1b53b30c7496309a50f`](tasks.md#implementation-task-9dad9f2e8dcfd3f4882255384f3224d4c9cdf62176e9b1b53b30c7496309a50f) · [`implementation-task-2a460d5d5c023cf8f590aeb3ea5fe696a2e834fb297aa26aed86722c08d501b7`](tasks.md#implementation-task-2a460d5d5c023cf8f590aeb3ea5fe696a2e834fb297aa26aed86722c08d501b7)
- **关联操作** `confirmConfirmationCancellation`
- **来源** `story` `half-charge-at-24h` `#/steps/4` · `implementation` `route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post`
- **输入责任** `charge_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `refund_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.id` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.confirmed_at` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.charge_minor` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.refund_minor` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`

<a id="cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-55eddec768184cb3fd4742286a709907cccee9400b0d15f22460897257b60fa6--feadc5835aab91f8a2b4d193d6e976cf8faa7f9723d68f04348f9c86cfe44272"></a>

#### `half-charge-at-24h` / `half-charge-at-24h#refunded`

- **故事步骤** `half-charge-at-24h` · `refunded`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `confirmConfirmationCancellation` · `POST /venue-bookings/{contractId}/cancellation/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post`
- **入口资格** 从 `half-charge-at-24h#refunded#discover` 提供的当前关系 `ev:confirm-cancellation` 进入
- **场景前置** `half-charge-at-24h#cancel` · `half-charge-at-24h#refunded#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationCancellation` · `GET /cancellation-confirmations/{cancellationConfirmationId}` · `#/paths/~1cancellation-confirmations~1%7BcancellationConfirmationId%7D/get`
- **可读取的响应事实** `$["charge_minor"]` = `40000` · `derived` · `$["confirmed_at"]` = `"2026-09-05T09:00:00Z"` · `service-time` · `$["id"]` = `"half-charge-at-24h-refunded"` · `service-id` · `$["refund_minor"]` = `40000` · `derived`
- **HTTP 义务** `half-charge-at-24h/half-charge-at-24h%23refunded/identity` · `half-charge-at-24h/half-charge-at-24h%23refunded/json-equal/%24%5B%22charge_minor%22%5D` · `half-charge-at-24h/half-charge-at-24h%23refunded/json-equal/%24%5B%22confirmed_at%22%5D` · `half-charge-at-24h/half-charge-at-24h%23refunded/json-equal/%24%5B%22id%22%5D` · `half-charge-at-24h/half-charge-at-24h%23refunded/json-equal/%24%5B%22refund_minor%22%5D` · `half-charge-at-24h/half-charge-at-24h%23refunded/link/curies` · `half-charge-at-24h/half-charge-at-24h%23refunded/link/ev%3Acontract` · `half-charge-at-24h/half-charge-at-24h%23refunded/link/ev%3Arequest` · `half-charge-at-24h/half-charge-at-24h%23refunded/link/self` · `half-charge-at-24h/half-charge-at-24h%23refunded/location` · `half-charge-at-24h/half-charge-at-24h%23refunded/schema` · `half-charge-at-24h/half-charge-at-24h%23refunded/status`
- **客户端验收场景** `["interaction-55eddec768184cb3fd4742286a709907cccee9400b0d15f22460897257b60fa6","half-charge-at-24h","half-charge-at-24h#refunded"]` · `story` `half-charge-at-24h` `#/steps/4` · `implementation` `route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post` · `acceptance` `["half-charge-at-24h","half-charge-at-24h#refunded"]`
- **验收步骤** 执行 `confirmConfirmationCancellation` → 观察 `client-obligation-d7b291a2207161c7f9e7eb9c274ee86d5f9c62eae4d664b1eca7f2cd78924d10`
- **停止条件** `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **客户端义务** `client-obligation-d7b291a2207161c7f9e7eb9c274ee86d5f9c62eae4d664b1eca7f2cd78924d10` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `confirmConfirmationCancellation` · `real-client` · 预期 `{"fields":{},"forbidden":["charge_minor","confirmed_at","id","refund_minor"]}` · 来源 HTTP 义务 `half-charge-at-24h/half-charge-at-24h%23refunded/status`
- **待确认** `charge_minor`、`confirmed_at`、`id`、`refund_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-8a606d01f3aa5adcecd3eee3eab4d084deb5865cb285364dd459b3e8bd655111"></a>

### confirmConfirmationCancellation

场地方按取消时间对应的档位核算扣款和退款。

- **交互** `interaction-8a606d01f3aa5adcecd3eee3eab4d084deb5865cb285364dd459b3e8bd655111`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `no-show#cancel` · `no-show#refunded#discover`
- **关联任务** [`implementation-task-b31099b62a04573f2594a5371f8aa7cc92e4d29c5f00028f56d0145fb4640207`](tasks.md#implementation-task-b31099b62a04573f2594a5371f8aa7cc92e4d29c5f00028f56d0145fb4640207) · [`implementation-task-9dad9f2e8dcfd3f4882255384f3224d4c9cdf62176e9b1b53b30c7496309a50f`](tasks.md#implementation-task-9dad9f2e8dcfd3f4882255384f3224d4c9cdf62176e9b1b53b30c7496309a50f) · [`implementation-task-2a460d5d5c023cf8f590aeb3ea5fe696a2e834fb297aa26aed86722c08d501b7`](tasks.md#implementation-task-2a460d5d5c023cf8f590aeb3ea5fe696a2e834fb297aa26aed86722c08d501b7)
- **关联操作** `confirmConfirmationCancellation`
- **来源** `story` `no-show` `#/steps/4` · `implementation` `route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post`
- **输入责任** `charge_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `refund_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.id` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.confirmed_at` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.charge_minor` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.refund_minor` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`

<a id="cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-8a606d01f3aa5adcecd3eee3eab4d084deb5865cb285364dd459b3e8bd655111--0c9ce908a980ad3852ba75f8b70e8ec530145f59286a2fc5e0e25290f01701cd"></a>

#### `no-show` / `no-show#refunded`

- **故事步骤** `no-show` · `refunded`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `confirmConfirmationCancellation` · `POST /venue-bookings/{contractId}/cancellation/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post`
- **入口资格** 从 `no-show#refunded#discover` 提供的当前关系 `ev:confirm-cancellation` 进入
- **场景前置** `no-show#cancel` · `no-show#refunded#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationCancellation` · `GET /cancellation-confirmations/{cancellationConfirmationId}` · `#/paths/~1cancellation-confirmations~1%7BcancellationConfirmationId%7D/get`
- **可读取的响应事实** `$["charge_minor"]` = `80000` · `derived` · `$["confirmed_at"]` = `"2026-09-06T12:00:00Z"` · `service-time` · `$["id"]` = `"no-show-refunded"` · `service-id` · `$["refund_minor"]` = `0` · `derived`
- **HTTP 义务** `no-show/no-show%23refunded/identity` · `no-show/no-show%23refunded/json-equal/%24%5B%22charge_minor%22%5D` · `no-show/no-show%23refunded/json-equal/%24%5B%22confirmed_at%22%5D` · `no-show/no-show%23refunded/json-equal/%24%5B%22id%22%5D` · `no-show/no-show%23refunded/json-equal/%24%5B%22refund_minor%22%5D` · `no-show/no-show%23refunded/link/curies` · `no-show/no-show%23refunded/link/ev%3Acontract` · `no-show/no-show%23refunded/link/ev%3Arequest` · `no-show/no-show%23refunded/link/self` · `no-show/no-show%23refunded/location` · `no-show/no-show%23refunded/schema` · `no-show/no-show%23refunded/status`
- **客户端验收场景** `["interaction-8a606d01f3aa5adcecd3eee3eab4d084deb5865cb285364dd459b3e8bd655111","no-show","no-show#refunded"]` · `story` `no-show` `#/steps/4` · `implementation` `route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post` · `acceptance` `["no-show","no-show#refunded"]`
- **验收步骤** 执行 `confirmConfirmationCancellation` → 观察 `client-obligation-c9d4d404f2473f72d23d60075d9b07709b043cd773ed453495d2ce00ca476bd9`
- **停止条件** `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **客户端义务** `client-obligation-c9d4d404f2473f72d23d60075d9b07709b043cd773ed453495d2ce00ca476bd9` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `confirmConfirmationCancellation` · `real-client` · 预期 `{"fields":{},"forbidden":["charge_minor","confirmed_at","id","refund_minor"]}` · 来源 HTTP 义务 `no-show/no-show%23refunded/status`
- **待确认** `charge_minor`、`confirmed_at`、`id`、`refund_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-9aee8567591cce15448dd6fc8439bb25a271e063c044d74b632517bc6f505702"></a>

### confirmConfirmationCancellation

场地方按取消时间对应的档位核算扣款和退款。

- **交互** `interaction-9aee8567591cce15448dd6fc8439bb25a271e063c044d74b632517bc6f505702`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `late-cancel-within-24h#cancel` · `late-cancel-within-24h#refunded#discover`
- **关联任务** [`implementation-task-b31099b62a04573f2594a5371f8aa7cc92e4d29c5f00028f56d0145fb4640207`](tasks.md#implementation-task-b31099b62a04573f2594a5371f8aa7cc92e4d29c5f00028f56d0145fb4640207) · [`implementation-task-9dad9f2e8dcfd3f4882255384f3224d4c9cdf62176e9b1b53b30c7496309a50f`](tasks.md#implementation-task-9dad9f2e8dcfd3f4882255384f3224d4c9cdf62176e9b1b53b30c7496309a50f) · [`implementation-task-2a460d5d5c023cf8f590aeb3ea5fe696a2e834fb297aa26aed86722c08d501b7`](tasks.md#implementation-task-2a460d5d5c023cf8f590aeb3ea5fe696a2e834fb297aa26aed86722c08d501b7)
- **关联操作** `confirmConfirmationCancellation`
- **来源** `story` `late-cancel-within-24h` `#/steps/9` · `implementation` `route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post`
- **输入责任** `charge_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `refund_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.id` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.confirmed_at` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.charge_minor` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **结果** `accepted` · `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784.refund_minor` · 来源 `service` · 详情读取 `route.read.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`

<a id="cap-write-route-confirm-a6ba7b1e-4ca9-592c-a-cc3b052b9241935036988c9eb48a9a3e56e6e710e139eed446a6a437322990b6--interaction-9aee8567591cce15448dd6fc8439bb25a271e063c044d74b632517bc6f505702--86f7b893e9c1c2ab38d1bfde57efc89273944617852f8657ba338976082424c0"></a>

#### `late-cancel-within-24h` / `late-cancel-within-24h#refunded`

- **故事步骤** `late-cancel-within-24h` · `refunded`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `confirmConfirmationCancellation` · `POST /venue-bookings/{contractId}/cancellation/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post`
- **入口资格** 从 `late-cancel-within-24h#refunded#discover` 提供的当前关系 `ev:confirm-cancellation` 进入
- **场景前置** `late-cancel-within-24h#cancel` · `late-cancel-within-24h#refunded#discover`
- **资源绑定** `contractId` 来自 `capture_11_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationCancellation` · `GET /cancellation-confirmations/{cancellationConfirmationId}` · `#/paths/~1cancellation-confirmations~1%7BcancellationConfirmationId%7D/get`
- **可读取的响应事实** `$["charge_minor"]` = `80000` · `derived` · `$["confirmed_at"]` = `"2026-09-05T20:00:00Z"` · `service-time` · `$["id"]` = `"late-cancel-within-24h-refunded"` · `service-id` · `$["refund_minor"]` = `0` · `derived`
- **HTTP 义务** `late-cancel-within-24h/late-cancel-within-24h%23refunded/identity` · `late-cancel-within-24h/late-cancel-within-24h%23refunded/json-equal/%24%5B%22charge_minor%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23refunded/json-equal/%24%5B%22confirmed_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23refunded/json-equal/%24%5B%22id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23refunded/json-equal/%24%5B%22refund_minor%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23refunded/link/curies` · `late-cancel-within-24h/late-cancel-within-24h%23refunded/link/ev%3Acontract` · `late-cancel-within-24h/late-cancel-within-24h%23refunded/link/ev%3Arequest` · `late-cancel-within-24h/late-cancel-within-24h%23refunded/link/self` · `late-cancel-within-24h/late-cancel-within-24h%23refunded/location` · `late-cancel-within-24h/late-cancel-within-24h%23refunded/schema` · `late-cancel-within-24h/late-cancel-within-24h%23refunded/status`
- **客户端验收场景** `["interaction-9aee8567591cce15448dd6fc8439bb25a271e063c044d74b632517bc6f505702","late-cancel-within-24h","late-cancel-within-24h#refunded"]` · `story` `late-cancel-within-24h` `#/steps/9` · `implementation` `route.confirm.a6ba7b1e-4ca9-592c-a257-af3ac3ffd784` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation~1confirmation/post` · `acceptance` `["late-cancel-within-24h","late-cancel-within-24h#refunded"]`
- **验收步骤** 执行 `confirmConfirmationCancellation` → 观察 `client-obligation-647d47664bbe4ae128db3c9e079c462628dab76025923a7747141e2223df4719`
- **停止条件** `a6ba7b1e-4ca9-592c-a257-af3ac3ffd784`
- **客户端义务** `client-obligation-647d47664bbe4ae128db3c9e079c462628dab76025923a7747141e2223df4719` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `confirmConfirmationCancellation` · `real-client` · 预期 `{"fields":{},"forbidden":["charge_minor","confirmed_at","id","refund_minor"]}` · 来源 HTTP 义务 `late-cancel-within-24h/late-cancel-within-24h%23refunded/status`
- **待确认** `charge_minor`、`confirmed_at`、`id`、`refund_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9"></a>

## 登记押金到账回执

能力卡 [`cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9`](slices/cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9.json)

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-149117a273b607ce155985254b9080bae89f7dde44e9c21f0d39d814c795e1cd"></a>

### confirmConfirmationDeposit

预订人付款并登记 800 元到账回执。

- **交互** `interaction-149117a273b607ce155985254b9080bae89f7dde44e9c21f0d39d814c795e1cd`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `half-charge-at-24h#deposit` · `half-charge-at-24h#paid#discover`
- **关联任务** [`implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478`](tasks.md#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478) · [`implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5`](tasks.md#implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5) · [`implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47`](tasks.md#implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47)
- **关联操作** `confirmConfirmationDeposit`
- **来源** `story` `half-charge-at-24h` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.id` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.confirmed_at` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.paid_minor` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-149117a273b607ce155985254b9080bae89f7dde44e9c21f0d39d814c795e1cd--b2eda1d526647ee8f9567a368cbb0b6766d7191472548d85347008d2bda06b41"></a>

#### `half-charge-at-24h` / `half-charge-at-24h#paid`

- **故事步骤** `half-charge-at-24h` · `paid`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `confirmConfirmationDeposit` · `POST /venue-bookings/{contractId}/deposit/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **入口资格** 从 `half-charge-at-24h#paid#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `half-charge-at-24h#deposit` · `half-charge-at-24h#paid#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cancellation` · `ev:request-check-in`
- **详情读取** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}` · `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-01T11:00:00Z"` · `service-time` · `$["id"]` = `"half-charge-at-24h-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `half-charge-at-24h/half-charge-at-24h%23paid/identity` · `half-charge-at-24h/half-charge-at-24h%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `half-charge-at-24h/half-charge-at-24h%23paid/json-equal/%24%5B%22id%22%5D` · `half-charge-at-24h/half-charge-at-24h%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `half-charge-at-24h/half-charge-at-24h%23paid/link/curies` · `half-charge-at-24h/half-charge-at-24h%23paid/link/ev%3Acontract` · `half-charge-at-24h/half-charge-at-24h%23paid/link/ev%3Arequest` · `half-charge-at-24h/half-charge-at-24h%23paid/link/ev%3Arequest-cancellation` · `half-charge-at-24h/half-charge-at-24h%23paid/link/ev%3Arequest-check-in` · `half-charge-at-24h/half-charge-at-24h%23paid/link/self` · `half-charge-at-24h/half-charge-at-24h%23paid/location` · `half-charge-at-24h/half-charge-at-24h%23paid/schema` · `half-charge-at-24h/half-charge-at-24h%23paid/status`
- **客户端验收场景** `["interaction-149117a273b607ce155985254b9080bae89f7dde44e9c21f0d39d814c795e1cd","half-charge-at-24h","half-charge-at-24h#paid"]` · `story` `half-charge-at-24h` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post` · `acceptance` `["half-charge-at-24h","half-charge-at-24h#paid"]`
- **验收步骤** 执行 `confirmConfirmationDeposit` → 观察 `client-obligation-cbfbc5d012e443dc240db5f72fdcc6acd91f0518134d964c9b7fde473cd3e386`
- **停止条件** `a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **客户端义务** `client-obligation-cbfbc5d012e443dc240db5f72fdcc6acd91f0518134d964c9b7fde473cd3e386` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `confirmConfirmationDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `half-charge-at-24h/half-charge-at-24h%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-2d9c2dc037baa712c0c5c0486c49f779d7f12d1afe1fb42e08dca3e3c3ff7e0a"></a>

### confirmConfirmationDeposit

预订人付款并登记 800 元到账回执。

- **交互** `interaction-2d9c2dc037baa712c0c5c0486c49f779d7f12d1afe1fb42e08dca3e3c3ff7e0a`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `late-cancel-within-24h#deposit` · `late-cancel-within-24h#paid#discover`
- **关联任务** [`implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478`](tasks.md#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478) · [`implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5`](tasks.md#implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5) · [`implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47`](tasks.md#implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47)
- **关联操作** `confirmConfirmationDeposit`
- **来源** `story` `late-cancel-within-24h` `#/steps/7` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.id` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.confirmed_at` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.paid_minor` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-2d9c2dc037baa712c0c5c0486c49f779d7f12d1afe1fb42e08dca3e3c3ff7e0a--7be5c26e8f8fa9f72f7b7349f78b81f92a050d38a6be0f3c7d10a6a32cfdd131"></a>

#### `late-cancel-within-24h` / `late-cancel-within-24h#paid`

- **故事步骤** `late-cancel-within-24h` · `paid`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `confirmConfirmationDeposit` · `POST /venue-bookings/{contractId}/deposit/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **入口资格** 从 `late-cancel-within-24h#paid#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `late-cancel-within-24h#deposit` · `late-cancel-within-24h#paid#discover`
- **资源绑定** `contractId` 来自 `capture_11_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cancellation` · `ev:request-check-in`
- **详情读取** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}` · `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-03T11:00:00Z"` · `service-time` · `$["id"]` = `"late-cancel-within-24h-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `late-cancel-within-24h/late-cancel-within-24h%23paid/identity` · `late-cancel-within-24h/late-cancel-within-24h%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23paid/json-equal/%24%5B%22id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23paid/link/curies` · `late-cancel-within-24h/late-cancel-within-24h%23paid/link/ev%3Acontract` · `late-cancel-within-24h/late-cancel-within-24h%23paid/link/ev%3Arequest` · `late-cancel-within-24h/late-cancel-within-24h%23paid/link/ev%3Arequest-cancellation` · `late-cancel-within-24h/late-cancel-within-24h%23paid/link/ev%3Arequest-check-in` · `late-cancel-within-24h/late-cancel-within-24h%23paid/link/self` · `late-cancel-within-24h/late-cancel-within-24h%23paid/location` · `late-cancel-within-24h/late-cancel-within-24h%23paid/schema` · `late-cancel-within-24h/late-cancel-within-24h%23paid/status`
- **客户端验收场景** `["interaction-2d9c2dc037baa712c0c5c0486c49f779d7f12d1afe1fb42e08dca3e3c3ff7e0a","late-cancel-within-24h","late-cancel-within-24h#paid"]` · `story` `late-cancel-within-24h` `#/steps/7` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post` · `acceptance` `["late-cancel-within-24h","late-cancel-within-24h#paid"]`
- **验收步骤** 执行 `confirmConfirmationDeposit` → 观察 `client-obligation-c3c597423795efaa5c5e0505c631876e19685d3269317fbc849806e98ec92f4b`
- **停止条件** `a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **客户端义务** `client-obligation-c3c597423795efaa5c5e0505c631876e19685d3269317fbc849806e98ec92f4b` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `confirmConfirmationDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `late-cancel-within-24h/late-cancel-within-24h%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-3063e7265f4b2613560d30e7213fac11a7fd35a06c7756a984ee2331f9a69a40"></a>

### confirmConfirmationDeposit

预订人付款并登记 800 元到账回执。

- **交互** `interaction-3063e7265f4b2613560d30e7213fac11a7fd35a06c7756a984ee2331f9a69a40`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `no-show#deposit` · `no-show#paid#discover`
- **关联任务** [`implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478`](tasks.md#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478) · [`implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5`](tasks.md#implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5) · [`implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47`](tasks.md#implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47)
- **关联操作** `confirmConfirmationDeposit`
- **来源** `story` `no-show` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.id` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.confirmed_at` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.paid_minor` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-3063e7265f4b2613560d30e7213fac11a7fd35a06c7756a984ee2331f9a69a40--a8d55b09d0ebe23c1dce44a1b10bc5e96ff2abb448ed454a0067912677bb2902"></a>

#### `no-show` / `no-show#paid`

- **故事步骤** `no-show` · `paid`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `confirmConfirmationDeposit` · `POST /venue-bookings/{contractId}/deposit/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **入口资格** 从 `no-show#paid#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `no-show#deposit` · `no-show#paid#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cancellation` · `ev:request-check-in`
- **详情读取** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}` · `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-01T11:00:00Z"` · `service-time` · `$["id"]` = `"no-show-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `no-show/no-show%23paid/identity` · `no-show/no-show%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `no-show/no-show%23paid/json-equal/%24%5B%22id%22%5D` · `no-show/no-show%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `no-show/no-show%23paid/link/curies` · `no-show/no-show%23paid/link/ev%3Acontract` · `no-show/no-show%23paid/link/ev%3Arequest` · `no-show/no-show%23paid/link/ev%3Arequest-cancellation` · `no-show/no-show%23paid/link/ev%3Arequest-check-in` · `no-show/no-show%23paid/link/self` · `no-show/no-show%23paid/location` · `no-show/no-show%23paid/schema` · `no-show/no-show%23paid/status`
- **客户端验收场景** `["interaction-3063e7265f4b2613560d30e7213fac11a7fd35a06c7756a984ee2331f9a69a40","no-show","no-show#paid"]` · `story` `no-show` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post` · `acceptance` `["no-show","no-show#paid"]`
- **验收步骤** 执行 `confirmConfirmationDeposit` → 观察 `client-obligation-21e4316c731a1c2916a9ebe9b8e882bdb780e36ab10711e207b1e978171014c9`
- **停止条件** `a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **客户端义务** `client-obligation-21e4316c731a1c2916a9ebe9b8e882bdb780e36ab10711e207b1e978171014c9` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `confirmConfirmationDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `no-show/no-show%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-41402e85906ffbde8e7522278f2f6a74c4fb7e6fa06314a691aaabfc7ebb765b"></a>

### confirmConfirmationDeposit

预订人付款并登记 800 元到账回执。

- **交互** `interaction-41402e85906ffbde8e7522278f2f6a74c4fb7e6fa06314a691aaabfc7ebb765b`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `standard-check-in#deposit` · `standard-check-in#paid#discover`
- **关联任务** [`implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478`](tasks.md#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478) · [`implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5`](tasks.md#implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5) · [`implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47`](tasks.md#implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47)
- **关联操作** `confirmConfirmationDeposit`
- **来源** `story` `standard-check-in` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.id` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.confirmed_at` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.paid_minor` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-41402e85906ffbde8e7522278f2f6a74c4fb7e6fa06314a691aaabfc7ebb765b--036de0101dd796cfc9fa37d11eb98f72379dbf2f7ea39ef7d95ba8a462ac5c4d"></a>

#### `oversell-upgrade-compensation` / `standard-check-in#paid`

- **故事步骤** `standard-check-in` · `paid`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `confirmConfirmationDeposit` · `POST /venue-bookings/{contractId}/deposit/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **入口资格** 从 `standard-check-in#paid#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `standard-check-in#deposit` · `standard-check-in#paid#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cancellation` · `ev:request-check-in`
- **详情读取** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}` · `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-01T11:00:00Z"` · `service-time` · `$["id"]` = `"standard-check-in-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `oversell-upgrade-compensation/standard-check-in%23paid/identity` · `oversell-upgrade-compensation/standard-check-in%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `oversell-upgrade-compensation/standard-check-in%23paid/json-equal/%24%5B%22id%22%5D` · `oversell-upgrade-compensation/standard-check-in%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `oversell-upgrade-compensation/standard-check-in%23paid/link/curies` · `oversell-upgrade-compensation/standard-check-in%23paid/link/ev%3Acontract` · `oversell-upgrade-compensation/standard-check-in%23paid/link/ev%3Arequest` · `oversell-upgrade-compensation/standard-check-in%23paid/link/ev%3Arequest-cancellation` · `oversell-upgrade-compensation/standard-check-in%23paid/link/ev%3Arequest-check-in` · `oversell-upgrade-compensation/standard-check-in%23paid/link/self` · `oversell-upgrade-compensation/standard-check-in%23paid/location` · `oversell-upgrade-compensation/standard-check-in%23paid/schema` · `oversell-upgrade-compensation/standard-check-in%23paid/status`
- **客户端验收场景** `["interaction-41402e85906ffbde8e7522278f2f6a74c4fb7e6fa06314a691aaabfc7ebb765b","oversell-upgrade-compensation","standard-check-in#paid"]` · `story` `standard-check-in` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post` · `acceptance` `["oversell-upgrade-compensation","standard-check-in#paid"]`
- **验收步骤** 执行 `confirmConfirmationDeposit` → 观察 `client-obligation-e746baaa92a1ea7eccd4b74c9d95699654fc3cde3c93a4c5449802c5379bca29`
- **停止条件** `a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **客户端义务** `client-obligation-e746baaa92a1ea7eccd4b74c9d95699654fc3cde3c93a4c5449802c5379bca29` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `confirmConfirmationDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `oversell-upgrade-compensation/standard-check-in%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-41402e85906ffbde8e7522278f2f6a74c4fb7e6fa06314a691aaabfc7ebb765b--24b927e61f2d14d0287cf7f011c0861e7094fabd127ca78f740257310151e1d6"></a>

#### `read.context-venue-booking-03a4890bf08c` / `standard-check-in#paid`

- **故事步骤** `standard-check-in` · `paid`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `confirmConfirmationDeposit` · `POST /venue-bookings/{contractId}/deposit/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **入口资格** 从 `standard-check-in#paid#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `standard-check-in#deposit` · `standard-check-in#paid#discover`
- **资源绑定** `contractId` 来自 `oversell-upgrade-compensation_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cancellation` · `ev:request-check-in`
- **详情读取** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}` · `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-01T11:00:00Z"` · `service-time` · `$["id"]` = `"standard-check-in-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/identity` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/link/curies` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/link/ev%3Acontract` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/link/ev%3Arequest` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/link/ev%3Arequest-cancellation` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/link/ev%3Arequest-check-in` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/link/self` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/location` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/schema` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/status`
- **客户端验收场景** `["interaction-41402e85906ffbde8e7522278f2f6a74c4fb7e6fa06314a691aaabfc7ebb765b","read.context-venue-booking-03a4890bf08c","standard-check-in#paid"]` · `story` `standard-check-in` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post` · `acceptance` `["read.context-venue-booking-03a4890bf08c","standard-check-in#paid"]`
- **验收步骤** 执行 `confirmConfirmationDeposit` → 观察 `client-obligation-bb35f7c3c6f757311db6526a17984177e96bef4df85e90af4261e410cc02bb82`
- **停止条件** `a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **客户端义务** `client-obligation-bb35f7c3c6f757311db6526a17984177e96bef4df85e90af4261e410cc02bb82` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `confirmConfirmationDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `read.context-venue-booking-03a4890bf08c/standard-check-in%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-589914a10d5645c1956b292a89791c2a91ef301dbcab3994a0e2ccef3749c4e0"></a>

### confirmConfirmationDeposit

预订人付款并登记 800 元到账回执。

- **交互** `interaction-589914a10d5645c1956b292a89791c2a91ef301dbcab3994a0e2ccef3749c4e0`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `free-cancel-before-72h#deposit` · `free-cancel-before-72h#paid#discover`
- **关联任务** [`implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478`](tasks.md#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478) · [`implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5`](tasks.md#implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5) · [`implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47`](tasks.md#implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47)
- **关联操作** `confirmConfirmationDeposit`
- **来源** `story` `free-cancel-before-72h` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post` · `acceptance` `["free-cancel-before-72h__http__paid__route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0__auth-unauthenticated","free-cancel-before-72h__http__paid__route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__paid__state-duplicate-singleton","free-cancel-before-72h__neg__paid__state-duplicate-singleton#reject"]`
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.id` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.confirmed_at` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.paid_minor` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **失败与恢复** `authorization` · `["free-cancel-before-72h__http__paid__route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0__auth-unauthenticated","free-cancel-before-72h__http__paid__route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["free-cancel-before-72h__neg__paid__state-duplicate-singleton","free-cancel-before-72h__neg__paid__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-589914a10d5645c1956b292a89791c2a91ef301dbcab3994a0e2ccef3749c4e0--c843f841b5dad3f58b59ca33c1589f99ac81854cd9d46a2f5ab12c30bb4772e2"></a>

#### `free-cancel-before-72h` / `free-cancel-before-72h#paid`

- **故事步骤** `free-cancel-before-72h` · `paid`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `confirmConfirmationDeposit` · `POST /venue-bookings/{contractId}/deposit/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **入口资格** 从 `free-cancel-before-72h#paid#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `free-cancel-before-72h#deposit` · `free-cancel-before-72h#paid#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cancellation` · `ev:request-check-in`
- **详情读取** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}` · `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-01T11:00:00Z"` · `service-time` · `$["id"]` = `"free-cancel-before-72h-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `free-cancel-before-72h/free-cancel-before-72h%23paid/identity` · `free-cancel-before-72h/free-cancel-before-72h%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23paid/json-equal/%24%5B%22id%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23paid/link/curies` · `free-cancel-before-72h/free-cancel-before-72h%23paid/link/ev%3Acontract` · `free-cancel-before-72h/free-cancel-before-72h%23paid/link/ev%3Arequest` · `free-cancel-before-72h/free-cancel-before-72h%23paid/link/ev%3Arequest-cancellation` · `free-cancel-before-72h/free-cancel-before-72h%23paid/link/ev%3Arequest-check-in` · `free-cancel-before-72h/free-cancel-before-72h%23paid/link/self` · `free-cancel-before-72h/free-cancel-before-72h%23paid/location` · `free-cancel-before-72h/free-cancel-before-72h%23paid/schema` · `free-cancel-before-72h/free-cancel-before-72h%23paid/status`
- **客户端验收场景** `["interaction-589914a10d5645c1956b292a89791c2a91ef301dbcab3994a0e2ccef3749c4e0","free-cancel-before-72h","free-cancel-before-72h#paid"]` · `story` `free-cancel-before-72h` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post` · `acceptance` `["free-cancel-before-72h__http__paid__route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0__auth-unauthenticated","free-cancel-before-72h__http__paid__route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__paid__state-duplicate-singleton","free-cancel-before-72h__neg__paid__state-duplicate-singleton#reject"]` · `acceptance` `["free-cancel-before-72h","free-cancel-before-72h#paid"]`
- **验收步骤** 执行 `confirmConfirmationDeposit` → 观察 `client-obligation-a21d618d0bc61557b1e6ce1c9f2726825ff5c7c7e125c8c9cf3cc752ba8a6022`
- **停止条件** `a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **客户端义务** `client-obligation-a21d618d0bc61557b1e6ce1c9f2726825ff5c7c7e125c8c9cf3cc752ba8a6022` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `confirmConfirmationDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `free-cancel-before-72h/free-cancel-before-72h%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-589914a10d5645c1956b292a89791c2a91ef301dbcab3994a0e2ccef3749c4e0--7a2dfd5ccf3e39d1eb92af80910b9adf1ea7a80d85a898e72884c5f224093d8f"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `free-cancel-before-72h#paid`

- **故事步骤** `free-cancel-before-72h` · `paid`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `confirmConfirmationDeposit` · `POST /venue-bookings/{contractId}/deposit/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **入口资格** 从 `free-cancel-before-72h#paid#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `free-cancel-before-72h#deposit` · `free-cancel-before-72h#paid#discover`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cancellation` · `ev:request-check-in`
- **详情读取** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}` · `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-01T11:00:00Z"` · `service-time` · `$["id"]` = `"free-cancel-before-72h-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/identity` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/link/curies` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/link/ev%3Acontract` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/link/ev%3Arequest` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/link/ev%3Arequest-cancellation` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/link/ev%3Arequest-check-in` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/link/self` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/location` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/schema` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/status`
- **客户端验收场景** `["interaction-589914a10d5645c1956b292a89791c2a91ef301dbcab3994a0e2ccef3749c4e0","read.context-venue-booking-e5a0cd4bef2f","free-cancel-before-72h#paid"]` · `story` `free-cancel-before-72h` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post` · `acceptance` `["free-cancel-before-72h__http__paid__route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0__auth-unauthenticated","free-cancel-before-72h__http__paid__route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__paid__state-duplicate-singleton","free-cancel-before-72h__neg__paid__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-venue-booking-e5a0cd4bef2f","free-cancel-before-72h#paid"]`
- **验收步骤** 执行 `confirmConfirmationDeposit` → 观察 `client-obligation-bc54a5cc6bd8f7d00af8e4aa91b9be516e2ab9d43fc22f2877c5046e8f498cc4`
- **停止条件** `a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **客户端义务** `client-obligation-bc54a5cc6bd8f7d00af8e4aa91b9be516e2ab9d43fc22f2877c5046e8f498cc4` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `confirmConfirmationDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-5ceffa142bd5b61d0f9e3ea3e19d5991b7aa8a094be6acf71b861c103df2c2b1"></a>

### confirmConfirmationDeposit

预订人付款并登记 800 元到账回执。

- **交互** `interaction-5ceffa142bd5b61d0f9e3ea3e19d5991b7aa8a094be6acf71b861c103df2c2b1`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `late-cancel-within-24h#prior-deposit` · `late-cancel-within-24h#prior-paid#discover`
- **关联任务** [`implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478`](tasks.md#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478) · [`implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5`](tasks.md#implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5) · [`implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47`](tasks.md#implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47)
- **关联操作** `confirmConfirmationDeposit`
- **来源** `story` `late-cancel-within-24h` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.id` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.confirmed_at` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.paid_minor` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-5ceffa142bd5b61d0f9e3ea3e19d5991b7aa8a094be6acf71b861c103df2c2b1--32ed3350fae6cdf8e21e2c3cfad6f377be6b9f600892a05fbcbed05324142e8a"></a>

#### `late-cancel-within-24h` / `late-cancel-within-24h#prior-paid`

- **故事步骤** `late-cancel-within-24h` · `prior-paid`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `confirmConfirmationDeposit` · `POST /venue-bookings/{contractId}/deposit/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **入口资格** 从 `late-cancel-within-24h#prior-paid#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `late-cancel-within-24h#prior-deposit` · `late-cancel-within-24h#prior-paid#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cancellation` · `ev:request-check-in`
- **详情读取** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}` · `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-01T11:00:00Z"` · `service-time` · `$["id"]` = `"late-cancel-within-24h-prior-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/identity` · `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/json-equal/%24%5B%22confirmed_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/json-equal/%24%5B%22id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/json-equal/%24%5B%22paid_minor%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/link/curies` · `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/link/ev%3Acontract` · `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/link/ev%3Arequest` · `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/link/ev%3Arequest-cancellation` · `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/link/ev%3Arequest-check-in` · `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/link/self` · `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/location` · `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/schema` · `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/status`
- **客户端验收场景** `["interaction-5ceffa142bd5b61d0f9e3ea3e19d5991b7aa8a094be6acf71b861c103df2c2b1","late-cancel-within-24h","late-cancel-within-24h#prior-paid"]` · `story` `late-cancel-within-24h` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post` · `acceptance` `["late-cancel-within-24h","late-cancel-within-24h#prior-paid"]`
- **验收步骤** 执行 `confirmConfirmationDeposit` → 观察 `client-obligation-0529b28be7e629e94e3ad502778737f8cc18fc170f8f38eab39969481588e5db`
- **停止条件** `a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **客户端义务** `client-obligation-0529b28be7e629e94e3ad502778737f8cc18fc170f8f38eab39969481588e5db` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `confirmConfirmationDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `late-cancel-within-24h/late-cancel-within-24h%23prior-paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-dba13f1a5130e5ad77052015771ae2f954d6bfc785a430fe43b39a50e9489a25"></a>

### confirmConfirmationDeposit

预订人付款并登记 800 元到账回执。

- **交互** `interaction-dba13f1a5130e5ad77052015771ae2f954d6bfc785a430fe43b39a50e9489a25`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `standard-check-in#deposit` · `standard-check-in#paid#discover`
- **关联任务** [`implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478`](tasks.md#implementation-task-02ba06d09801032115481cda84ce140fbf18f311dcf2e71d830a4e79903fd478) · [`implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5`](tasks.md#implementation-task-15d21ca6c85f4fdfbed6e44f101bd02a4124d688135cfba7bd4d39ee2c7f85b5) · [`implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47`](tasks.md#implementation-task-1dbe9aa38409f73dbdc1e286aee9791bc064ebd3f568602550e1d7b8fff0cf47)
- **关联操作** `confirmConfirmationDeposit`
- **来源** `story` `standard-check-in` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **输入责任** `paid_minor` · `service` · `int` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.id` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.confirmed_at` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **结果** `accepted` · `a8da6f79-008f-503c-a084-bcc73af0c4e0.paid_minor` · 来源 `service` · 详情读取 `route.read.a8da6f79-008f-503c-a084-bcc73af0c4e0`

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-dba13f1a5130e5ad77052015771ae2f954d6bfc785a430fe43b39a50e9489a25--82eb8f705bc929053a4804743d4139ef1f3bdbf5bda8101dda0983a00a48fa66"></a>

#### `read.context-venue-booking-50df38d5e080` / `standard-check-in#paid`

- **故事步骤** `standard-check-in` · `paid`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `confirmConfirmationDeposit` · `POST /venue-bookings/{contractId}/deposit/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **入口资格** 从 `standard-check-in#paid#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `standard-check-in#deposit` · `standard-check-in#paid#discover`
- **资源绑定** `contractId` 来自 `standard-check-in_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cancellation` · `ev:request-check-in`
- **详情读取** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}` · `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-01T11:00:00Z"` · `service-time` · `$["id"]` = `"standard-check-in-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/identity` · `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/link/curies` · `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/link/ev%3Acontract` · `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/link/ev%3Arequest` · `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/link/ev%3Arequest-cancellation` · `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/link/ev%3Arequest-check-in` · `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/link/self` · `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/location` · `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/schema` · `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/status`
- **客户端验收场景** `["interaction-dba13f1a5130e5ad77052015771ae2f954d6bfc785a430fe43b39a50e9489a25","read.context-venue-booking-50df38d5e080","standard-check-in#paid"]` · `story` `standard-check-in` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post` · `acceptance` `["read.context-venue-booking-50df38d5e080","standard-check-in#paid"]`
- **验收步骤** 执行 `confirmConfirmationDeposit` → 观察 `client-obligation-be6845f079f1640d4970c65d0149e357a2c67d1381dda85bda412d42435bdcad`
- **停止条件** `a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **客户端义务** `client-obligation-be6845f079f1640d4970c65d0149e357a2c67d1381dda85bda412d42435bdcad` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `confirmConfirmationDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `read.context-venue-booking-50df38d5e080/standard-check-in%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-a8da6f79-008f-503c-a-c32096565ef4d52c46f0f0f7e84abe0b9aa1820548332ff966c750560ca390e9--interaction-dba13f1a5130e5ad77052015771ae2f954d6bfc785a430fe43b39a50e9489a25--6a8cb6f6b1ecf2deea79110d92c1e505f789331a5ccedd64d4ee69c2e4c32261"></a>

#### `standard-check-in` / `standard-check-in#paid`

- **故事步骤** `standard-check-in` · `paid`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `confirmConfirmationDeposit` · `POST /venue-bookings/{contractId}/deposit/confirmation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post`
- **入口资格** 从 `standard-check-in#paid#discover` 提供的当前关系 `ev:confirm-deposit` 进入
- **场景前置** `standard-check-in#deposit` · `standard-check-in#paid#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:request-cancellation` · `ev:request-check-in`
- **详情读取** `readConfirmationDeposit` · `GET /deposit-confirmations/{depositConfirmationId}` · `#/paths/~1deposit-confirmations~1%7BdepositConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-09-01T11:00:00Z"` · `service-time` · `$["id"]` = `"standard-check-in-paid"` · `service-id` · `$["paid_minor"]` = `80000` · `derived`
- **HTTP 义务** `standard-check-in/standard-check-in%23paid/identity` · `standard-check-in/standard-check-in%23paid/json-equal/%24%5B%22confirmed_at%22%5D` · `standard-check-in/standard-check-in%23paid/json-equal/%24%5B%22id%22%5D` · `standard-check-in/standard-check-in%23paid/json-equal/%24%5B%22paid_minor%22%5D` · `standard-check-in/standard-check-in%23paid/link/curies` · `standard-check-in/standard-check-in%23paid/link/ev%3Acontract` · `standard-check-in/standard-check-in%23paid/link/ev%3Arequest` · `standard-check-in/standard-check-in%23paid/link/ev%3Arequest-cancellation` · `standard-check-in/standard-check-in%23paid/link/ev%3Arequest-check-in` · `standard-check-in/standard-check-in%23paid/link/self` · `standard-check-in/standard-check-in%23paid/location` · `standard-check-in/standard-check-in%23paid/schema` · `standard-check-in/standard-check-in%23paid/status`
- **客户端验收场景** `["interaction-dba13f1a5130e5ad77052015771ae2f954d6bfc785a430fe43b39a50e9489a25","standard-check-in","standard-check-in#paid"]` · `story` `standard-check-in` `#/steps/2` · `implementation` `route.confirm.a8da6f79-008f-503c-a084-bcc73af0c4e0` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit~1confirmation/post` · `acceptance` `["standard-check-in","standard-check-in#paid"]`
- **验收步骤** 执行 `confirmConfirmationDeposit` → 观察 `client-obligation-86949395dc281cb2e0582d6166d341fab61d8cb02c711a1d8e24cdd7e45f4a41`
- **停止条件** `a8da6f79-008f-503c-a084-bcc73af0c4e0`
- **客户端义务** `client-obligation-86949395dc281cb2e0582d6166d341fab61d8cb02c711a1d8e24cdd7e45f4a41` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `confirmConfirmationDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","paid_minor"]}` · 来源 HTTP 义务 `standard-check-in/standard-check-in%23paid/status`
- **待确认** `confirmed_at`、`id`、`paid_minor` 的界面展示要求尚未声明。

<a id="cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6"></a>

## 发起场地核销申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6`](slices/cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6.json)

<a id="cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-a36159117289f5c6668485a9a599fb22b9646962253d94597d2011e154ba28f5"></a>

### requestRequestCheckIn

预订人按约定时间到场，申请核销。

- **交互** `interaction-a36159117289f5c6668485a9a599fb22b9646962253d94597d2011e154ba28f5`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `standard-check-in#paid`
- **关联任务** [`implementation-task-3be8be0fc8dd8e8c4615d2c518c79fb396183b2a3bf4c5220c6778ee76cca66e`](tasks.md#implementation-task-3be8be0fc8dd8e8c4615d2c518c79fb396183b2a3bf4c5220c6778ee76cca66e) · [`implementation-task-e508a2d33b20a93685938856848aba307c821f281cfa0cf8d88549641ddca012`](tasks.md#implementation-task-e508a2d33b20a93685938856848aba307c821f281cfa0cf8d88549641ddca012) · [`implementation-task-93e083f5ba6dc3fcfdc87fc67ee755d1bb65dd531af276507a5078f88838d70b`](tasks.md#implementation-task-93e083f5ba6dc3fcfdc87fc67ee755d1bb65dd531af276507a5078f88838d70b)
- **关联操作** `requestRequestCheckIn`
- **来源** `story` `standard-check-in` `#/steps/3` · `implementation` `route.request.09524520-f28d-5838-a312-ff4045219d8b` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b` · 来源 `service` · 详情读取 `route.read.09524520-f28d-5838-a312-ff4045219d8b`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.id` · 来源 `service` · 详情读取 `route.read.09524520-f28d-5838-a312-ff4045219d8b`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.started_at` · 来源 `service` · 详情读取 `route.read.09524520-f28d-5838-a312-ff4045219d8b`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.expired_at` · 来源 `service` · 详情读取 `route.read.09524520-f28d-5838-a312-ff4045219d8b`

<a id="cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-a36159117289f5c6668485a9a599fb22b9646962253d94597d2011e154ba28f5--c00868881e297ea34d17168118ab0fb4df558de096914724d0e0dbceb8d9f4a2"></a>

#### `oversell-upgrade-compensation` / `standard-check-in#visit`

- **故事步骤** `standard-check-in` · `visit`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `requestRequestCheckIn` · `POST /venue-bookings/{contractId}/check-in` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post`
- **入口资格** 从 `standard-check-in#paid` 提供的当前关系 `ev:request-check-in` 进入
- **场景前置** `standard-check-in#paid`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:compensate-upgrade` · `ev:confirm-check-in`
- **详情读取** `readRequestCheckIn` · `GET /check-in-requests/{checkInRequestId}` · `#/paths/~1check-in-requests~1%7BcheckInRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.checked-in` · `open` → `breached` · `on_deadline` · `rule.oversold-slot`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-06T11:00:00Z"` · `derived` · `$["id"]` = `"standard-check-in-visit"` · `service-id` · `$["started_at"]` = `"2026-09-06T09:00:00Z"` · `service-time`
- **HTTP 义务** `oversell-upgrade-compensation/standard-check-in%23visit/identity` · `oversell-upgrade-compensation/standard-check-in%23visit/json-equal/%24%5B%22expired_at%22%5D` · `oversell-upgrade-compensation/standard-check-in%23visit/json-equal/%24%5B%22id%22%5D` · `oversell-upgrade-compensation/standard-check-in%23visit/json-equal/%24%5B%22started_at%22%5D` · `oversell-upgrade-compensation/standard-check-in%23visit/link/curies` · `oversell-upgrade-compensation/standard-check-in%23visit/link/ev%3Acompensate-upgrade` · `oversell-upgrade-compensation/standard-check-in%23visit/link/ev%3Aconfirm-check-in` · `oversell-upgrade-compensation/standard-check-in%23visit/link/ev%3Acontract` · `oversell-upgrade-compensation/standard-check-in%23visit/link/self` · `oversell-upgrade-compensation/standard-check-in%23visit/location` · `oversell-upgrade-compensation/standard-check-in%23visit/schema` · `oversell-upgrade-compensation/standard-check-in%23visit/status`
- **客户端验收场景** `["interaction-a36159117289f5c6668485a9a599fb22b9646962253d94597d2011e154ba28f5","oversell-upgrade-compensation","standard-check-in#visit"]` · `story` `standard-check-in` `#/steps/3` · `implementation` `route.request.09524520-f28d-5838-a312-ff4045219d8b` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post` · `acceptance` `["oversell-upgrade-compensation","standard-check-in#visit"]`
- **验收步骤** 执行 `requestRequestCheckIn` → 观察 `client-obligation-13aa3b142a4165318e7c8a2586851e6100ec7b64b5c44403f41477f841f8c7e0`
- **停止条件** `09524520-f28d-5838-a312-ff4045219d8b`
- **客户端义务** `client-obligation-13aa3b142a4165318e7c8a2586851e6100ec7b64b5c44403f41477f841f8c7e0` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `requestRequestCheckIn` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `oversell-upgrade-compensation/standard-check-in%23visit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-a36159117289f5c6668485a9a599fb22b9646962253d94597d2011e154ba28f5--8617704732f1dbf6e7167ee5937bd0267b330ff73ab642d12afcd86e108b819c"></a>

#### `read.context-venue-booking-03a4890bf08c` / `standard-check-in#visit`

- **故事步骤** `standard-check-in` · `visit`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `requestRequestCheckIn` · `POST /venue-bookings/{contractId}/check-in` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post`
- **入口资格** 从 `standard-check-in#paid` 提供的当前关系 `ev:request-check-in` 进入
- **场景前置** `standard-check-in#paid`
- **资源绑定** `contractId` 来自 `oversell-upgrade-compensation_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:compensate-upgrade` · `ev:confirm-check-in`
- **详情读取** `readRequestCheckIn` · `GET /check-in-requests/{checkInRequestId}` · `#/paths/~1check-in-requests~1%7BcheckInRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.checked-in` · `open` → `breached` · `on_deadline` · `rule.oversold-slot`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-06T11:00:00Z"` · `derived` · `$["id"]` = `"standard-check-in-visit"` · `service-id` · `$["started_at"]` = `"2026-09-06T09:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/identity` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/json-equal/%24%5B%22expired_at%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/json-equal/%24%5B%22started_at%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/link/curies` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/link/ev%3Acompensate-upgrade` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/link/ev%3Aconfirm-check-in` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/link/ev%3Acontract` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/link/self` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/location` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/schema` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/status`
- **客户端验收场景** `["interaction-a36159117289f5c6668485a9a599fb22b9646962253d94597d2011e154ba28f5","read.context-venue-booking-03a4890bf08c","standard-check-in#visit"]` · `story` `standard-check-in` `#/steps/3` · `implementation` `route.request.09524520-f28d-5838-a312-ff4045219d8b` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post` · `acceptance` `["read.context-venue-booking-03a4890bf08c","standard-check-in#visit"]`
- **验收步骤** 执行 `requestRequestCheckIn` → 观察 `client-obligation-8c41521c9e0d1589d44c468f517dae9b80581d020a7b9f731d31f6806c6a2747`
- **停止条件** `09524520-f28d-5838-a312-ff4045219d8b`
- **客户端义务** `client-obligation-8c41521c9e0d1589d44c468f517dae9b80581d020a7b9f731d31f6806c6a2747` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `requestRequestCheckIn` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-venue-booking-03a4890bf08c/standard-check-in%23visit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-a59d94d8af1ce52acfcbc0d4f38588c2a1bb95df04a150c92bf5d0d7d01db104"></a>

### requestRequestCheckIn

预订人按约定时间到场，申请核销。

- **交互** `interaction-a59d94d8af1ce52acfcbc0d4f38588c2a1bb95df04a150c92bf5d0d7d01db104`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `standard-check-in#paid`
- **关联任务** [`implementation-task-3be8be0fc8dd8e8c4615d2c518c79fb396183b2a3bf4c5220c6778ee76cca66e`](tasks.md#implementation-task-3be8be0fc8dd8e8c4615d2c518c79fb396183b2a3bf4c5220c6778ee76cca66e) · [`implementation-task-e508a2d33b20a93685938856848aba307c821f281cfa0cf8d88549641ddca012`](tasks.md#implementation-task-e508a2d33b20a93685938856848aba307c821f281cfa0cf8d88549641ddca012) · [`implementation-task-93e083f5ba6dc3fcfdc87fc67ee755d1bb65dd531af276507a5078f88838d70b`](tasks.md#implementation-task-93e083f5ba6dc3fcfdc87fc67ee755d1bb65dd531af276507a5078f88838d70b)
- **关联操作** `requestRequestCheckIn`
- **来源** `story` `standard-check-in` `#/steps/3` · `implementation` `route.request.09524520-f28d-5838-a312-ff4045219d8b` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post` · `acceptance` `["standard-check-in__http__visit__route.request.09524520-f28d-5838-a312-ff4045219d8b__auth-unauthenticated","standard-check-in__http__visit__route.request.09524520-f28d-5838-a312-ff4045219d8b__auth-unauthenticated#check"]` · `acceptance` `["standard-check-in__neg__visit__state-duplicate-singleton","standard-check-in__neg__visit__state-duplicate-singleton#reject"]`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b` · 来源 `service` · 详情读取 `route.read.09524520-f28d-5838-a312-ff4045219d8b`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.id` · 来源 `service` · 详情读取 `route.read.09524520-f28d-5838-a312-ff4045219d8b`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.started_at` · 来源 `service` · 详情读取 `route.read.09524520-f28d-5838-a312-ff4045219d8b`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.expired_at` · 来源 `service` · 详情读取 `route.read.09524520-f28d-5838-a312-ff4045219d8b`
- **失败与恢复** `authorization` · `["standard-check-in__http__visit__route.request.09524520-f28d-5838-a312-ff4045219d8b__auth-unauthenticated","standard-check-in__http__visit__route.request.09524520-f28d-5838-a312-ff4045219d8b__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["standard-check-in__neg__visit__state-duplicate-singleton","standard-check-in__neg__visit__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-a59d94d8af1ce52acfcbc0d4f38588c2a1bb95df04a150c92bf5d0d7d01db104--203962bb600913149dd9c5e68bf3e847dbe3af786e4dd80d4879a75278d54931"></a>

#### `read.context-venue-booking-50df38d5e080` / `standard-check-in#visit`

- **故事步骤** `standard-check-in` · `visit`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `requestRequestCheckIn` · `POST /venue-bookings/{contractId}/check-in` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post`
- **入口资格** 从 `standard-check-in#paid` 提供的当前关系 `ev:request-check-in` 进入
- **场景前置** `standard-check-in#paid`
- **资源绑定** `contractId` 来自 `standard-check-in_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:compensate-upgrade` · `ev:confirm-check-in`
- **详情读取** `readRequestCheckIn` · `GET /check-in-requests/{checkInRequestId}` · `#/paths/~1check-in-requests~1%7BcheckInRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.checked-in` · `open` → `breached` · `on_deadline` · `rule.oversold-slot`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-06T11:00:00Z"` · `derived` · `$["id"]` = `"standard-check-in-visit"` · `service-id` · `$["started_at"]` = `"2026-09-06T09:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/identity` · `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/json-equal/%24%5B%22expired_at%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/json-equal/%24%5B%22started_at%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/link/curies` · `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/link/ev%3Acompensate-upgrade` · `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/link/ev%3Aconfirm-check-in` · `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/link/ev%3Acontract` · `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/link/self` · `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/location` · `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/schema` · `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/status`
- **客户端验收场景** `["interaction-a59d94d8af1ce52acfcbc0d4f38588c2a1bb95df04a150c92bf5d0d7d01db104","read.context-venue-booking-50df38d5e080","standard-check-in#visit"]` · `story` `standard-check-in` `#/steps/3` · `implementation` `route.request.09524520-f28d-5838-a312-ff4045219d8b` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post` · `acceptance` `["standard-check-in__http__visit__route.request.09524520-f28d-5838-a312-ff4045219d8b__auth-unauthenticated","standard-check-in__http__visit__route.request.09524520-f28d-5838-a312-ff4045219d8b__auth-unauthenticated#check"]` · `acceptance` `["standard-check-in__neg__visit__state-duplicate-singleton","standard-check-in__neg__visit__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-venue-booking-50df38d5e080","standard-check-in#visit"]`
- **验收步骤** 执行 `requestRequestCheckIn` → 观察 `client-obligation-22a14e73efda38dbe0494c60085a2fb5f44e1a9d7d75d33fd13fc199217182c2`
- **停止条件** `09524520-f28d-5838-a312-ff4045219d8b`
- **客户端义务** `client-obligation-22a14e73efda38dbe0494c60085a2fb5f44e1a9d7d75d33fd13fc199217182c2` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `requestRequestCheckIn` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-venue-booking-50df38d5e080/standard-check-in%23visit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-a59d94d8af1ce52acfcbc0d4f38588c2a1bb95df04a150c92bf5d0d7d01db104--1538fc9008f4aa1aa2451be26327188bbfa328b9bff83a31167c44fc631ef40b"></a>

#### `standard-check-in` / `standard-check-in#visit`

- **故事步骤** `standard-check-in` · `visit`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `requestRequestCheckIn` · `POST /venue-bookings/{contractId}/check-in` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post`
- **入口资格** 从 `standard-check-in#paid` 提供的当前关系 `ev:request-check-in` 进入
- **场景前置** `standard-check-in#paid`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:compensate-upgrade` · `ev:confirm-check-in`
- **详情读取** `readRequestCheckIn` · `GET /check-in-requests/{checkInRequestId}` · `#/paths/~1check-in-requests~1%7BcheckInRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.checked-in` · `open` → `breached` · `on_deadline` · `rule.oversold-slot`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-06T11:00:00Z"` · `derived` · `$["id"]` = `"standard-check-in-visit"` · `service-id` · `$["started_at"]` = `"2026-09-06T09:00:00Z"` · `service-time`
- **HTTP 义务** `standard-check-in/standard-check-in%23visit/identity` · `standard-check-in/standard-check-in%23visit/json-equal/%24%5B%22expired_at%22%5D` · `standard-check-in/standard-check-in%23visit/json-equal/%24%5B%22id%22%5D` · `standard-check-in/standard-check-in%23visit/json-equal/%24%5B%22started_at%22%5D` · `standard-check-in/standard-check-in%23visit/link/curies` · `standard-check-in/standard-check-in%23visit/link/ev%3Acompensate-upgrade` · `standard-check-in/standard-check-in%23visit/link/ev%3Aconfirm-check-in` · `standard-check-in/standard-check-in%23visit/link/ev%3Acontract` · `standard-check-in/standard-check-in%23visit/link/self` · `standard-check-in/standard-check-in%23visit/location` · `standard-check-in/standard-check-in%23visit/schema` · `standard-check-in/standard-check-in%23visit/status`
- **客户端验收场景** `["interaction-a59d94d8af1ce52acfcbc0d4f38588c2a1bb95df04a150c92bf5d0d7d01db104","standard-check-in","standard-check-in#visit"]` · `story` `standard-check-in` `#/steps/3` · `implementation` `route.request.09524520-f28d-5838-a312-ff4045219d8b` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post` · `acceptance` `["standard-check-in__http__visit__route.request.09524520-f28d-5838-a312-ff4045219d8b__auth-unauthenticated","standard-check-in__http__visit__route.request.09524520-f28d-5838-a312-ff4045219d8b__auth-unauthenticated#check"]` · `acceptance` `["standard-check-in__neg__visit__state-duplicate-singleton","standard-check-in__neg__visit__state-duplicate-singleton#reject"]` · `acceptance` `["standard-check-in","standard-check-in#visit"]`
- **验收步骤** 执行 `requestRequestCheckIn` → 观察 `client-obligation-c56599ddc0bde340edb62063f403587eabadbcb4bc90447c8058caa80f449234`
- **停止条件** `09524520-f28d-5838-a312-ff4045219d8b`
- **客户端义务** `client-obligation-c56599ddc0bde340edb62063f403587eabadbcb4bc90447c8058caa80f449234` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `requestRequestCheckIn` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `standard-check-in/standard-check-in%23visit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-fa58437932d33e1f66af3d74b8cd39cb0c3b106e89202f176105310345bf3cd6"></a>

### requestRequestCheckIn

预订人按约定时间到场，申请核销。

- **交互** `interaction-fa58437932d33e1f66af3d74b8cd39cb0c3b106e89202f176105310345bf3cd6`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `late-cancel-within-24h#prior-paid`
- **关联任务** [`implementation-task-3be8be0fc8dd8e8c4615d2c518c79fb396183b2a3bf4c5220c6778ee76cca66e`](tasks.md#implementation-task-3be8be0fc8dd8e8c4615d2c518c79fb396183b2a3bf4c5220c6778ee76cca66e) · [`implementation-task-e508a2d33b20a93685938856848aba307c821f281cfa0cf8d88549641ddca012`](tasks.md#implementation-task-e508a2d33b20a93685938856848aba307c821f281cfa0cf8d88549641ddca012) · [`implementation-task-93e083f5ba6dc3fcfdc87fc67ee755d1bb65dd531af276507a5078f88838d70b`](tasks.md#implementation-task-93e083f5ba6dc3fcfdc87fc67ee755d1bb65dd531af276507a5078f88838d70b)
- **关联操作** `requestRequestCheckIn`
- **来源** `story` `late-cancel-within-24h` `#/steps/3` · `implementation` `route.request.09524520-f28d-5838-a312-ff4045219d8b` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b` · 来源 `service` · 详情读取 `route.read.09524520-f28d-5838-a312-ff4045219d8b`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.id` · 来源 `service` · 详情读取 `route.read.09524520-f28d-5838-a312-ff4045219d8b`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.started_at` · 来源 `service` · 详情读取 `route.read.09524520-f28d-5838-a312-ff4045219d8b`
- **结果** `accepted` · `09524520-f28d-5838-a312-ff4045219d8b.expired_at` · 来源 `service` · 详情读取 `route.read.09524520-f28d-5838-a312-ff4045219d8b`

<a id="cap-write-route-request-09524520-f28d-5838-a-d5cb6267fa498d04ed4b46f2fa343eb01718a3f5b56b27e3a7be63e2b35877b6--interaction-fa58437932d33e1f66af3d74b8cd39cb0c3b106e89202f176105310345bf3cd6--92ef4857ff1982119a06f330bcbf0e01e1e5a6950b1ddf237a00ffacfa63d451"></a>

#### `late-cancel-within-24h` / `late-cancel-within-24h#prior-visit`

- **故事步骤** `late-cancel-within-24h` · `prior-visit`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `requestRequestCheckIn` · `POST /venue-bookings/{contractId}/check-in` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post`
- **入口资格** 从 `late-cancel-within-24h#prior-paid` 提供的当前关系 `ev:request-check-in` 进入
- **场景前置** `late-cancel-within-24h#prior-paid`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:compensate-upgrade` · `ev:confirm-check-in`
- **详情读取** `readRequestCheckIn` · `GET /check-in-requests/{checkInRequestId}` · `#/paths/~1check-in-requests~1%7BcheckInRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.checked-in` · `open` → `breached` · `on_deadline` · `rule.oversold-slot`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-02T11:00:00Z"` · `derived` · `$["id"]` = `"late-cancel-within-24h-prior-visit"` · `service-id` · `$["started_at"]` = `"2026-09-02T09:00:00Z"` · `service-time`
- **HTTP 义务** `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/identity` · `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/json-equal/%24%5B%22expired_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/json-equal/%24%5B%22id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/json-equal/%24%5B%22started_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/link/curies` · `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/link/ev%3Acompensate-upgrade` · `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/link/ev%3Aconfirm-check-in` · `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/link/ev%3Acontract` · `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/link/self` · `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/location` · `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/schema` · `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/status`
- **客户端验收场景** `["interaction-fa58437932d33e1f66af3d74b8cd39cb0c3b106e89202f176105310345bf3cd6","late-cancel-within-24h","late-cancel-within-24h#prior-visit"]` · `story` `late-cancel-within-24h` `#/steps/3` · `implementation` `route.request.09524520-f28d-5838-a312-ff4045219d8b` `#/paths/~1venue-bookings~1%7BcontractId%7D~1check-in/post` · `acceptance` `["late-cancel-within-24h","late-cancel-within-24h#prior-visit"]`
- **验收步骤** 执行 `requestRequestCheckIn` → 观察 `client-obligation-5ad0fe18d0884b5dae01cd09fa774ea3539c97e02870fa1dd6a988e6806cab45`
- **停止条件** `09524520-f28d-5838-a312-ff4045219d8b`
- **客户端义务** `client-obligation-5ad0fe18d0884b5dae01cd09fa774ea3539c97e02870fa1dd6a988e6806cab45` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `requestRequestCheckIn` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-cancel-within-24h/late-cancel-within-24h%23prior-visit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9"></a>

## 发起押金支付申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9`](slices/cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9.json)

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-1b92ee5c04eb031e89aaced1b1c22d6dac5bd8cea14f1cbccbabb59d1c0c6423"></a>

### requestRequestDeposit

场地方按合同发出押金支付申请。

- **交互** `interaction-1b92ee5c04eb031e89aaced1b1c22d6dac5bd8cea14f1cbccbabb59d1c0c6423`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `half-charge-at-24h#book` · `half-charge-at-24h#deposit#discover`
- **关联任务** [`implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43`](tasks.md#implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43) · [`implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d`](tasks.md#implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d) · [`implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad`](tasks.md#implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad)
- **关联操作** `requestRequestDeposit`
- **来源** `story` `half-charge-at-24h` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.id` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.started_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.expired_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-1b92ee5c04eb031e89aaced1b1c22d6dac5bd8cea14f1cbccbabb59d1c0c6423--ec41a03ac53e1db673367fac80fee52d4acc4dedf3bee9413957bc954ffed6fa"></a>

#### `half-charge-at-24h` / `half-charge-at-24h#deposit`

- **故事步骤** `half-charge-at-24h` · `deposit`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `requestRequestDeposit` · `POST /venue-bookings/{contractId}/deposit` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **入口资格** 从 `half-charge-at-24h#deposit#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `half-charge-at-24h#book` · `half-charge-at-24h#deposit#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}` · `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-02T10:00:00Z"` · `derived` · `$["id"]` = `"half-charge-at-24h-deposit"` · `service-id` · `$["started_at"]` = `"2026-09-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `half-charge-at-24h/half-charge-at-24h%23deposit/identity` · `half-charge-at-24h/half-charge-at-24h%23deposit/json-equal/%24%5B%22expired_at%22%5D` · `half-charge-at-24h/half-charge-at-24h%23deposit/json-equal/%24%5B%22id%22%5D` · `half-charge-at-24h/half-charge-at-24h%23deposit/json-equal/%24%5B%22started_at%22%5D` · `half-charge-at-24h/half-charge-at-24h%23deposit/link/curies` · `half-charge-at-24h/half-charge-at-24h%23deposit/link/ev%3Aconfirm-deposit` · `half-charge-at-24h/half-charge-at-24h%23deposit/link/ev%3Acontract` · `half-charge-at-24h/half-charge-at-24h%23deposit/link/self` · `half-charge-at-24h/half-charge-at-24h%23deposit/location` · `half-charge-at-24h/half-charge-at-24h%23deposit/schema` · `half-charge-at-24h/half-charge-at-24h%23deposit/status`
- **客户端验收场景** `["interaction-1b92ee5c04eb031e89aaced1b1c22d6dac5bd8cea14f1cbccbabb59d1c0c6423","half-charge-at-24h","half-charge-at-24h#deposit"]` · `story` `half-charge-at-24h` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post` · `acceptance` `["half-charge-at-24h","half-charge-at-24h#deposit"]`
- **验收步骤** 执行 `requestRequestDeposit` → 观察 `client-obligation-b379f7285783c88ddeae2deaffe7f7cfadefb43bc14245ab24290c50c8e9d278`
- **停止条件** `4a753228-c420-5c82-af74-684f9833900c`
- **客户端义务** `client-obligation-b379f7285783c88ddeae2deaffe7f7cfadefb43bc14245ab24290c50c8e9d278` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `requestRequestDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `half-charge-at-24h/half-charge-at-24h%23deposit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-2e897f16703df077924b8d40c1e843794f28b83104b96e9e0c69109a4b9aeb9d"></a>

### requestRequestDeposit

场地方按合同发出押金支付申请。

- **交互** `interaction-2e897f16703df077924b8d40c1e843794f28b83104b96e9e0c69109a4b9aeb9d`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `late-cancel-within-24h#book` · `late-cancel-within-24h#deposit#discover`
- **关联任务** [`implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43`](tasks.md#implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43) · [`implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d`](tasks.md#implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d) · [`implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad`](tasks.md#implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad)
- **关联操作** `requestRequestDeposit`
- **来源** `story` `late-cancel-within-24h` `#/steps/6` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.id` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.started_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.expired_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-2e897f16703df077924b8d40c1e843794f28b83104b96e9e0c69109a4b9aeb9d--7d1689a066f3828a5e25908f4b6d4d39fd6e131b6640d87a55a63c87dbe35399"></a>

#### `late-cancel-within-24h` / `late-cancel-within-24h#deposit`

- **故事步骤** `late-cancel-within-24h` · `deposit`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `requestRequestDeposit` · `POST /venue-bookings/{contractId}/deposit` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **入口资格** 从 `late-cancel-within-24h#deposit#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `late-cancel-within-24h#book` · `late-cancel-within-24h#deposit#discover`
- **资源绑定** `contractId` 来自 `capture_11_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}` · `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-04T10:00:00Z"` · `derived` · `$["id"]` = `"late-cancel-within-24h-deposit"` · `service-id` · `$["started_at"]` = `"2026-09-03T10:00:00Z"` · `service-time`
- **HTTP 义务** `late-cancel-within-24h/late-cancel-within-24h%23deposit/identity` · `late-cancel-within-24h/late-cancel-within-24h%23deposit/json-equal/%24%5B%22expired_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23deposit/json-equal/%24%5B%22id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23deposit/json-equal/%24%5B%22started_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23deposit/link/curies` · `late-cancel-within-24h/late-cancel-within-24h%23deposit/link/ev%3Aconfirm-deposit` · `late-cancel-within-24h/late-cancel-within-24h%23deposit/link/ev%3Acontract` · `late-cancel-within-24h/late-cancel-within-24h%23deposit/link/self` · `late-cancel-within-24h/late-cancel-within-24h%23deposit/location` · `late-cancel-within-24h/late-cancel-within-24h%23deposit/schema` · `late-cancel-within-24h/late-cancel-within-24h%23deposit/status`
- **客户端验收场景** `["interaction-2e897f16703df077924b8d40c1e843794f28b83104b96e9e0c69109a4b9aeb9d","late-cancel-within-24h","late-cancel-within-24h#deposit"]` · `story` `late-cancel-within-24h` `#/steps/6` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post` · `acceptance` `["late-cancel-within-24h","late-cancel-within-24h#deposit"]`
- **验收步骤** 执行 `requestRequestDeposit` → 观察 `client-obligation-0e76805e1ec491217248f029afb3eeb97d97681ea2313a89388b0ff8451273f7`
- **停止条件** `4a753228-c420-5c82-af74-684f9833900c`
- **客户端义务** `client-obligation-0e76805e1ec491217248f029afb3eeb97d97681ea2313a89388b0ff8451273f7` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `requestRequestDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-cancel-within-24h/late-cancel-within-24h%23deposit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-3fa0b2dcc8aebf406c11c7336e4316e83cf77864425da6651ee186e558de9a46"></a>

### requestRequestDeposit

场地方按合同发出押金支付申请。

- **交互** `interaction-3fa0b2dcc8aebf406c11c7336e4316e83cf77864425da6651ee186e558de9a46`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `free-cancel-before-72h#book` · `free-cancel-before-72h#deposit#discover`
- **关联任务** [`implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43`](tasks.md#implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43) · [`implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d`](tasks.md#implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d) · [`implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad`](tasks.md#implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad)
- **关联操作** `requestRequestDeposit`
- **来源** `story` `free-cancel-before-72h` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post` · `acceptance` `["free-cancel-before-72h__http__deposit__route.request.4a753228-c420-5c82-af74-684f9833900c__auth-unauthenticated","free-cancel-before-72h__http__deposit__route.request.4a753228-c420-5c82-af74-684f9833900c__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__deposit__state-duplicate-singleton","free-cancel-before-72h__neg__deposit__state-duplicate-singleton#reject"]`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.id` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.started_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.expired_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **失败与恢复** `authorization` · `["free-cancel-before-72h__http__deposit__route.request.4a753228-c420-5c82-af74-684f9833900c__auth-unauthenticated","free-cancel-before-72h__http__deposit__route.request.4a753228-c420-5c82-af74-684f9833900c__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["free-cancel-before-72h__neg__deposit__state-duplicate-singleton","free-cancel-before-72h__neg__deposit__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-3fa0b2dcc8aebf406c11c7336e4316e83cf77864425da6651ee186e558de9a46--2177a7b71d26640ede55563094f18e56d4975ea6416f79d7f843e8e65066907a"></a>

#### `free-cancel-before-72h` / `free-cancel-before-72h#deposit`

- **故事步骤** `free-cancel-before-72h` · `deposit`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `requestRequestDeposit` · `POST /venue-bookings/{contractId}/deposit` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **入口资格** 从 `free-cancel-before-72h#deposit#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `free-cancel-before-72h#book` · `free-cancel-before-72h#deposit#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}` · `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-02T10:00:00Z"` · `derived` · `$["id"]` = `"free-cancel-before-72h-deposit"` · `service-id` · `$["started_at"]` = `"2026-09-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `free-cancel-before-72h/free-cancel-before-72h%23deposit/identity` · `free-cancel-before-72h/free-cancel-before-72h%23deposit/json-equal/%24%5B%22expired_at%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23deposit/json-equal/%24%5B%22id%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23deposit/json-equal/%24%5B%22started_at%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23deposit/link/curies` · `free-cancel-before-72h/free-cancel-before-72h%23deposit/link/ev%3Aconfirm-deposit` · `free-cancel-before-72h/free-cancel-before-72h%23deposit/link/ev%3Acontract` · `free-cancel-before-72h/free-cancel-before-72h%23deposit/link/self` · `free-cancel-before-72h/free-cancel-before-72h%23deposit/location` · `free-cancel-before-72h/free-cancel-before-72h%23deposit/schema` · `free-cancel-before-72h/free-cancel-before-72h%23deposit/status`
- **客户端验收场景** `["interaction-3fa0b2dcc8aebf406c11c7336e4316e83cf77864425da6651ee186e558de9a46","free-cancel-before-72h","free-cancel-before-72h#deposit"]` · `story` `free-cancel-before-72h` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post` · `acceptance` `["free-cancel-before-72h__http__deposit__route.request.4a753228-c420-5c82-af74-684f9833900c__auth-unauthenticated","free-cancel-before-72h__http__deposit__route.request.4a753228-c420-5c82-af74-684f9833900c__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__deposit__state-duplicate-singleton","free-cancel-before-72h__neg__deposit__state-duplicate-singleton#reject"]` · `acceptance` `["free-cancel-before-72h","free-cancel-before-72h#deposit"]`
- **验收步骤** 执行 `requestRequestDeposit` → 观察 `client-obligation-7d5ccde73a54fe71ea073b65e6cd5e25b95ab189b43f353d462fe015cc5cd55e`
- **停止条件** `4a753228-c420-5c82-af74-684f9833900c`
- **客户端义务** `client-obligation-7d5ccde73a54fe71ea073b65e6cd5e25b95ab189b43f353d462fe015cc5cd55e` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `requestRequestDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `free-cancel-before-72h/free-cancel-before-72h%23deposit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-3fa0b2dcc8aebf406c11c7336e4316e83cf77864425da6651ee186e558de9a46--5550f71a1ab22579aea34a29b639f3d4bb044e7bf9f61e3616836533fae951e5"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `free-cancel-before-72h#deposit`

- **故事步骤** `free-cancel-before-72h` · `deposit`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `requestRequestDeposit` · `POST /venue-bookings/{contractId}/deposit` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **入口资格** 从 `free-cancel-before-72h#deposit#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `free-cancel-before-72h#book` · `free-cancel-before-72h#deposit#discover`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}` · `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-02T10:00:00Z"` · `derived` · `$["id"]` = `"free-cancel-before-72h-deposit"` · `service-id` · `$["started_at"]` = `"2026-09-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23deposit/identity` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23deposit/json-equal/%24%5B%22expired_at%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23deposit/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23deposit/json-equal/%24%5B%22started_at%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23deposit/link/curies` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23deposit/link/ev%3Aconfirm-deposit` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23deposit/link/ev%3Acontract` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23deposit/link/self` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23deposit/location` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23deposit/schema` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23deposit/status`
- **客户端验收场景** `["interaction-3fa0b2dcc8aebf406c11c7336e4316e83cf77864425da6651ee186e558de9a46","read.context-venue-booking-e5a0cd4bef2f","free-cancel-before-72h#deposit"]` · `story` `free-cancel-before-72h` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post` · `acceptance` `["free-cancel-before-72h__http__deposit__route.request.4a753228-c420-5c82-af74-684f9833900c__auth-unauthenticated","free-cancel-before-72h__http__deposit__route.request.4a753228-c420-5c82-af74-684f9833900c__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__deposit__state-duplicate-singleton","free-cancel-before-72h__neg__deposit__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-venue-booking-e5a0cd4bef2f","free-cancel-before-72h#deposit"]`
- **验收步骤** 执行 `requestRequestDeposit` → 观察 `client-obligation-8ebd5454e1c2e65485d2f324182ac68e0c934e56edf6ff5c5782eb7d35be5909`
- **停止条件** `4a753228-c420-5c82-af74-684f9833900c`
- **客户端义务** `client-obligation-8ebd5454e1c2e65485d2f324182ac68e0c934e56edf6ff5c5782eb7d35be5909` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `requestRequestDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23deposit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-70b2a0f1b06763ad484e188f7897d14d3ecff0e9385d758ff23384c6d2b554fb"></a>

### requestRequestDeposit

场地方按合同发出押金支付申请。

- **交互** `interaction-70b2a0f1b06763ad484e188f7897d14d3ecff0e9385d758ff23384c6d2b554fb`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `late-cancel-within-24h#prior-book` · `late-cancel-within-24h#prior-deposit#discover`
- **关联任务** [`implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43`](tasks.md#implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43) · [`implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d`](tasks.md#implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d) · [`implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad`](tasks.md#implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad)
- **关联操作** `requestRequestDeposit`
- **来源** `story` `late-cancel-within-24h` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.id` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.started_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.expired_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-70b2a0f1b06763ad484e188f7897d14d3ecff0e9385d758ff23384c6d2b554fb--a3b812f66ba6908490c43e86ea89525ebf71b0b96baf7505eceeeeabb798c2b0"></a>

#### `late-cancel-within-24h` / `late-cancel-within-24h#prior-deposit`

- **故事步骤** `late-cancel-within-24h` · `prior-deposit`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `requestRequestDeposit` · `POST /venue-bookings/{contractId}/deposit` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **入口资格** 从 `late-cancel-within-24h#prior-deposit#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `late-cancel-within-24h#prior-book` · `late-cancel-within-24h#prior-deposit#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}` · `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-02T10:00:00Z"` · `derived` · `$["id"]` = `"late-cancel-within-24h-prior-deposit"` · `service-id` · `$["started_at"]` = `"2026-09-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `late-cancel-within-24h/late-cancel-within-24h%23prior-deposit/identity` · `late-cancel-within-24h/late-cancel-within-24h%23prior-deposit/json-equal/%24%5B%22expired_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-deposit/json-equal/%24%5B%22id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-deposit/json-equal/%24%5B%22started_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-deposit/link/curies` · `late-cancel-within-24h/late-cancel-within-24h%23prior-deposit/link/ev%3Aconfirm-deposit` · `late-cancel-within-24h/late-cancel-within-24h%23prior-deposit/link/ev%3Acontract` · `late-cancel-within-24h/late-cancel-within-24h%23prior-deposit/link/self` · `late-cancel-within-24h/late-cancel-within-24h%23prior-deposit/location` · `late-cancel-within-24h/late-cancel-within-24h%23prior-deposit/schema` · `late-cancel-within-24h/late-cancel-within-24h%23prior-deposit/status`
- **客户端验收场景** `["interaction-70b2a0f1b06763ad484e188f7897d14d3ecff0e9385d758ff23384c6d2b554fb","late-cancel-within-24h","late-cancel-within-24h#prior-deposit"]` · `story` `late-cancel-within-24h` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post` · `acceptance` `["late-cancel-within-24h","late-cancel-within-24h#prior-deposit"]`
- **验收步骤** 执行 `requestRequestDeposit` → 观察 `client-obligation-01f16372e4f889dbf0714c4c085ab52950592c289896c3f1614910bf58e36d1a`
- **停止条件** `4a753228-c420-5c82-af74-684f9833900c`
- **客户端义务** `client-obligation-01f16372e4f889dbf0714c4c085ab52950592c289896c3f1614910bf58e36d1a` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `requestRequestDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-cancel-within-24h/late-cancel-within-24h%23prior-deposit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-8d13fdb9cd1f4ca20d11c24ee752edfdc08018c10c4aebae78b45b615f54d653"></a>

### requestRequestDeposit

场地方按合同发出押金支付申请。

- **交互** `interaction-8d13fdb9cd1f4ca20d11c24ee752edfdc08018c10c4aebae78b45b615f54d653`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `standard-check-in#book` · `standard-check-in#deposit#discover`
- **关联任务** [`implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43`](tasks.md#implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43) · [`implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d`](tasks.md#implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d) · [`implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad`](tasks.md#implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad)
- **关联操作** `requestRequestDeposit`
- **来源** `story` `standard-check-in` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.id` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.started_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.expired_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-8d13fdb9cd1f4ca20d11c24ee752edfdc08018c10c4aebae78b45b615f54d653--a851d409c292a5cd3baa7b22c114e67b9f2d326f662089fb2e4c42423392b79f"></a>

#### `read.context-venue-booking-50df38d5e080` / `standard-check-in#deposit`

- **故事步骤** `standard-check-in` · `deposit`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `requestRequestDeposit` · `POST /venue-bookings/{contractId}/deposit` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **入口资格** 从 `standard-check-in#deposit#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `standard-check-in#book` · `standard-check-in#deposit#discover`
- **资源绑定** `contractId` 来自 `standard-check-in_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}` · `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-02T10:00:00Z"` · `derived` · `$["id"]` = `"standard-check-in-deposit"` · `service-id` · `$["started_at"]` = `"2026-09-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/standard-check-in%23deposit/identity` · `read.context-venue-booking-50df38d5e080/standard-check-in%23deposit/json-equal/%24%5B%22expired_at%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23deposit/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23deposit/json-equal/%24%5B%22started_at%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23deposit/link/curies` · `read.context-venue-booking-50df38d5e080/standard-check-in%23deposit/link/ev%3Aconfirm-deposit` · `read.context-venue-booking-50df38d5e080/standard-check-in%23deposit/link/ev%3Acontract` · `read.context-venue-booking-50df38d5e080/standard-check-in%23deposit/link/self` · `read.context-venue-booking-50df38d5e080/standard-check-in%23deposit/location` · `read.context-venue-booking-50df38d5e080/standard-check-in%23deposit/schema` · `read.context-venue-booking-50df38d5e080/standard-check-in%23deposit/status`
- **客户端验收场景** `["interaction-8d13fdb9cd1f4ca20d11c24ee752edfdc08018c10c4aebae78b45b615f54d653","read.context-venue-booking-50df38d5e080","standard-check-in#deposit"]` · `story` `standard-check-in` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post` · `acceptance` `["read.context-venue-booking-50df38d5e080","standard-check-in#deposit"]`
- **验收步骤** 执行 `requestRequestDeposit` → 观察 `client-obligation-a0c66b60d74b1a01ffa1c89d9b6de9480f2b7d9c8426a54dedc82bc4d1cfec3c`
- **停止条件** `4a753228-c420-5c82-af74-684f9833900c`
- **客户端义务** `client-obligation-a0c66b60d74b1a01ffa1c89d9b6de9480f2b7d9c8426a54dedc82bc4d1cfec3c` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `requestRequestDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-venue-booking-50df38d5e080/standard-check-in%23deposit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-8d13fdb9cd1f4ca20d11c24ee752edfdc08018c10c4aebae78b45b615f54d653--ca94f4da26beb9effaaad45271747d67aa4ee6dd0eec321412012d1c27bdd155"></a>

#### `standard-check-in` / `standard-check-in#deposit`

- **故事步骤** `standard-check-in` · `deposit`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `requestRequestDeposit` · `POST /venue-bookings/{contractId}/deposit` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **入口资格** 从 `standard-check-in#deposit#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `standard-check-in#book` · `standard-check-in#deposit#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}` · `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-02T10:00:00Z"` · `derived` · `$["id"]` = `"standard-check-in-deposit"` · `service-id` · `$["started_at"]` = `"2026-09-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `standard-check-in/standard-check-in%23deposit/identity` · `standard-check-in/standard-check-in%23deposit/json-equal/%24%5B%22expired_at%22%5D` · `standard-check-in/standard-check-in%23deposit/json-equal/%24%5B%22id%22%5D` · `standard-check-in/standard-check-in%23deposit/json-equal/%24%5B%22started_at%22%5D` · `standard-check-in/standard-check-in%23deposit/link/curies` · `standard-check-in/standard-check-in%23deposit/link/ev%3Aconfirm-deposit` · `standard-check-in/standard-check-in%23deposit/link/ev%3Acontract` · `standard-check-in/standard-check-in%23deposit/link/self` · `standard-check-in/standard-check-in%23deposit/location` · `standard-check-in/standard-check-in%23deposit/schema` · `standard-check-in/standard-check-in%23deposit/status`
- **客户端验收场景** `["interaction-8d13fdb9cd1f4ca20d11c24ee752edfdc08018c10c4aebae78b45b615f54d653","standard-check-in","standard-check-in#deposit"]` · `story` `standard-check-in` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post` · `acceptance` `["standard-check-in","standard-check-in#deposit"]`
- **验收步骤** 执行 `requestRequestDeposit` → 观察 `client-obligation-5e23799e56ab23d89856f14982e12035131cc7273554e70731038d4dcfb1126b`
- **停止条件** `4a753228-c420-5c82-af74-684f9833900c`
- **客户端义务** `client-obligation-5e23799e56ab23d89856f14982e12035131cc7273554e70731038d4dcfb1126b` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `requestRequestDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `standard-check-in/standard-check-in%23deposit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-b86df75adc738412f449e1460f1299dfd1f7aa4265a1968ea5d03570f6acac48"></a>

### requestRequestDeposit

场地方按合同发出押金支付申请。

- **交互** `interaction-b86df75adc738412f449e1460f1299dfd1f7aa4265a1968ea5d03570f6acac48`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `no-show#book` · `no-show#deposit#discover`
- **关联任务** [`implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43`](tasks.md#implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43) · [`implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d`](tasks.md#implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d) · [`implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad`](tasks.md#implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad)
- **关联操作** `requestRequestDeposit`
- **来源** `story` `no-show` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.id` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.started_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.expired_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-b86df75adc738412f449e1460f1299dfd1f7aa4265a1968ea5d03570f6acac48--a4637a7cb39e5e3cbb7dfcbdfb0182a64851743c7570688527c97a6fd5edc39a"></a>

#### `no-show` / `no-show#deposit`

- **故事步骤** `no-show` · `deposit`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `requestRequestDeposit` · `POST /venue-bookings/{contractId}/deposit` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **入口资格** 从 `no-show#deposit#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `no-show#book` · `no-show#deposit#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}` · `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-02T10:00:00Z"` · `derived` · `$["id"]` = `"no-show-deposit"` · `service-id` · `$["started_at"]` = `"2026-09-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `no-show/no-show%23deposit/identity` · `no-show/no-show%23deposit/json-equal/%24%5B%22expired_at%22%5D` · `no-show/no-show%23deposit/json-equal/%24%5B%22id%22%5D` · `no-show/no-show%23deposit/json-equal/%24%5B%22started_at%22%5D` · `no-show/no-show%23deposit/link/curies` · `no-show/no-show%23deposit/link/ev%3Aconfirm-deposit` · `no-show/no-show%23deposit/link/ev%3Acontract` · `no-show/no-show%23deposit/link/self` · `no-show/no-show%23deposit/location` · `no-show/no-show%23deposit/schema` · `no-show/no-show%23deposit/status`
- **客户端验收场景** `["interaction-b86df75adc738412f449e1460f1299dfd1f7aa4265a1968ea5d03570f6acac48","no-show","no-show#deposit"]` · `story` `no-show` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post` · `acceptance` `["no-show","no-show#deposit"]`
- **验收步骤** 执行 `requestRequestDeposit` → 观察 `client-obligation-009cf8f2d0e1dc948e2014f53ce5e4bc186c235d5fc05dfcd119d278b1a7faa7`
- **停止条件** `4a753228-c420-5c82-af74-684f9833900c`
- **客户端义务** `client-obligation-009cf8f2d0e1dc948e2014f53ce5e4bc186c235d5fc05dfcd119d278b1a7faa7` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `requestRequestDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `no-show/no-show%23deposit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-d555045759ee2f54a96efc6a0c5df5cdeeb21b260d01bea3cdbeaa521e756726"></a>

### requestRequestDeposit

场地方按合同发出押金支付申请。

- **交互** `interaction-d555045759ee2f54a96efc6a0c5df5cdeeb21b260d01bea3cdbeaa521e756726`
- **角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **业务前置** `standard-check-in#book` · `standard-check-in#deposit#discover`
- **关联任务** [`implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43`](tasks.md#implementation-task-e773941b3f6831c5e363b1596a453ba29f1cf566326981003a6704e0a8bdcc43) · [`implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d`](tasks.md#implementation-task-aec3ce5544cac1a314079363f7e09c9da9d6937f0d43afc15dd381728f102c0d) · [`implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad`](tasks.md#implementation-task-d9d8d4e6b73eaec496cc6cf85a6dd3c924b115302a0c83016f3aa9d8008a32ad)
- **关联操作** `requestRequestDeposit`
- **来源** `story` `standard-check-in` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.id` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.started_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`
- **结果** `accepted` · `4a753228-c420-5c82-af74-684f9833900c.expired_at` · 来源 `service` · 详情读取 `route.read.4a753228-c420-5c82-af74-684f9833900c`

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-d555045759ee2f54a96efc6a0c5df5cdeeb21b260d01bea3cdbeaa521e756726--2db6b8d9cc55549a872ed02e9add07889535cc17eb7bd99c7a318d075d927fa3"></a>

#### `oversell-upgrade-compensation` / `standard-check-in#deposit`

- **故事步骤** `standard-check-in` · `deposit`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `requestRequestDeposit` · `POST /venue-bookings/{contractId}/deposit` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **入口资格** 从 `standard-check-in#deposit#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `standard-check-in#book` · `standard-check-in#deposit#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}` · `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-02T10:00:00Z"` · `derived` · `$["id"]` = `"standard-check-in-deposit"` · `service-id` · `$["started_at"]` = `"2026-09-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `oversell-upgrade-compensation/standard-check-in%23deposit/identity` · `oversell-upgrade-compensation/standard-check-in%23deposit/json-equal/%24%5B%22expired_at%22%5D` · `oversell-upgrade-compensation/standard-check-in%23deposit/json-equal/%24%5B%22id%22%5D` · `oversell-upgrade-compensation/standard-check-in%23deposit/json-equal/%24%5B%22started_at%22%5D` · `oversell-upgrade-compensation/standard-check-in%23deposit/link/curies` · `oversell-upgrade-compensation/standard-check-in%23deposit/link/ev%3Aconfirm-deposit` · `oversell-upgrade-compensation/standard-check-in%23deposit/link/ev%3Acontract` · `oversell-upgrade-compensation/standard-check-in%23deposit/link/self` · `oversell-upgrade-compensation/standard-check-in%23deposit/location` · `oversell-upgrade-compensation/standard-check-in%23deposit/schema` · `oversell-upgrade-compensation/standard-check-in%23deposit/status`
- **客户端验收场景** `["interaction-d555045759ee2f54a96efc6a0c5df5cdeeb21b260d01bea3cdbeaa521e756726","oversell-upgrade-compensation","standard-check-in#deposit"]` · `story` `standard-check-in` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post` · `acceptance` `["oversell-upgrade-compensation","standard-check-in#deposit"]`
- **验收步骤** 执行 `requestRequestDeposit` → 观察 `client-obligation-58c9974120636e4b7f2c37d8d01ac0901dc8096b7eb362d4c17ca23f62296e33`
- **停止条件** `4a753228-c420-5c82-af74-684f9833900c`
- **客户端义务** `client-obligation-58c9974120636e4b7f2c37d8d01ac0901dc8096b7eb362d4c17ca23f62296e33` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `requestRequestDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `oversell-upgrade-compensation/standard-check-in%23deposit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-4a753228-c420-5c82-a-c40abc32c41aa4ac9c75ecb297eb3fa7c07f0c2fb6212a0f16647ba3633dbab9--interaction-d555045759ee2f54a96efc6a0c5df5cdeeb21b260d01bea3cdbeaa521e756726--9318cc12dc274d8fe7df4fb2e28ccece5062ab4fa6593a90a615b7328b366b57"></a>

#### `read.context-venue-booking-03a4890bf08c` / `standard-check-in#deposit`

- **故事步骤** `standard-check-in` · `deposit`
- **执行角色** `a8359a02-949a-5476-a85d-ee02bf3d5750`
- **入口操作** `requestRequestDeposit` · `POST /venue-bookings/{contractId}/deposit` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post`
- **入口资格** 从 `standard-check-in#deposit#discover` 提供的当前关系 `ev:request-deposit` 进入
- **场景前置** `standard-check-in#book` · `standard-check-in#deposit#discover`
- **资源绑定** `contractId` 来自 `oversell-upgrade-compensation_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-deposit`
- **详情读取** `readRequestDeposit` · `GET /deposit-requests/{depositRequestId}` · `#/paths/~1deposit-requests~1%7BdepositRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.deposit-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-02T10:00:00Z"` · `derived` · `$["id"]` = `"standard-check-in-deposit"` · `service-id` · `$["started_at"]` = `"2026-09-01T10:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/standard-check-in%23deposit/identity` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23deposit/json-equal/%24%5B%22expired_at%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23deposit/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23deposit/json-equal/%24%5B%22started_at%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23deposit/link/curies` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23deposit/link/ev%3Aconfirm-deposit` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23deposit/link/ev%3Acontract` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23deposit/link/self` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23deposit/location` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23deposit/schema` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23deposit/status`
- **客户端验收场景** `["interaction-d555045759ee2f54a96efc6a0c5df5cdeeb21b260d01bea3cdbeaa521e756726","read.context-venue-booking-03a4890bf08c","standard-check-in#deposit"]` · `story` `standard-check-in` `#/steps/1` · `implementation` `route.request.4a753228-c420-5c82-af74-684f9833900c` `#/paths/~1venue-bookings~1%7BcontractId%7D~1deposit/post` · `acceptance` `["read.context-venue-booking-03a4890bf08c","standard-check-in#deposit"]`
- **验收步骤** 执行 `requestRequestDeposit` → 观察 `client-obligation-335bcb71f8bdc030da7f85b507ed138b12b9745275550122188aa65523254a15`
- **停止条件** `4a753228-c420-5c82-af74-684f9833900c`
- **客户端义务** `client-obligation-335bcb71f8bdc030da7f85b507ed138b12b9745275550122188aa65523254a15` · `a8359a02-949a-5476-a85d-ee02bf3d5750` · `after-action` · `request` · `requestRequestDeposit` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-venue-booking-03a4890bf08c/standard-check-in%23deposit/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17"></a>

## 发起预订退改申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17`](slices/cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17.json)

<a id="cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-3872aee57e249e1209d14f031a9c3ff58b184c5fd1aae4e83eb09245564b859d"></a>

### requestRequestCancellation

预约时间已过且未到场，登记未到场结算。

- **交互** `interaction-3872aee57e249e1209d14f031a9c3ff58b184c5fd1aae4e83eb09245564b859d`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `no-show#paid`
- **关联任务** [`implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f`](tasks.md#implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f) · [`implementation-task-4b105a64dcc4543ceb37cb9cc1da0762f0b3171f0fc8ba9fb3a920ba3260acc8`](tasks.md#implementation-task-4b105a64dcc4543ceb37cb9cc1da0762f0b3171f0fc8ba9fb3a920ba3260acc8) · [`implementation-task-3ea2ea6ec39fac56a91e02f8401c2d578ed0133d4371cc15b3f64058a1e061a5`](tasks.md#implementation-task-3ea2ea6ec39fac56a91e02f8401c2d578ed0133d4371cc15b3f64058a1e061a5)
- **关联操作** `requestRequestCancellation`
- **来源** `story` `no-show` `#/steps/3` · `implementation` `route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post`
- **输入责任** `no_show` · `user` · `bool` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.id` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.started_at` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.expired_at` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.no_show` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`

<a id="cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-3872aee57e249e1209d14f031a9c3ff58b184c5fd1aae4e83eb09245564b859d--1f22026d980571e1445f53e0f409b5faf688cab360d3402ba41d4e8eb117a390"></a>

#### `no-show` / `no-show#cancel`

- **故事步骤** `no-show` · `cancel`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `requestRequestCancellation` · `POST /venue-bookings/{contractId}/cancellation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post`
- **入口资格** 从 `no-show#paid` 提供的当前关系 `ev:request-cancellation` 进入
- **场景前置** `no-show#paid`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **用例请求值** `no_show` = `true`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cancellation`
- **详情读取** `readRequestCancellation` · `GET /cancellation-requests/{cancellationRequestId}` · `#/paths/~1cancellation-requests~1%7BcancellationRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-07T12:00:00Z"` · `derived` · `$["id"]` = `"no-show-cancel"` · `service-id` · `$["no_show"]` = `true` · `caller` · `$["started_at"]` = `"2026-09-06T12:00:00Z"` · `service-time`
- **HTTP 义务** `no-show/no-show%23cancel/identity` · `no-show/no-show%23cancel/json-equal/%24%5B%22expired_at%22%5D` · `no-show/no-show%23cancel/json-equal/%24%5B%22id%22%5D` · `no-show/no-show%23cancel/json-equal/%24%5B%22no_show%22%5D` · `no-show/no-show%23cancel/json-equal/%24%5B%22started_at%22%5D` · `no-show/no-show%23cancel/link/curies` · `no-show/no-show%23cancel/link/ev%3Aconfirm-cancellation` · `no-show/no-show%23cancel/link/ev%3Acontract` · `no-show/no-show%23cancel/link/self` · `no-show/no-show%23cancel/location` · `no-show/no-show%23cancel/schema` · `no-show/no-show%23cancel/status`
- **客户端验收场景** `["interaction-3872aee57e249e1209d14f031a9c3ff58b184c5fd1aae4e83eb09245564b859d","no-show","no-show#cancel"]` · `story` `no-show` `#/steps/3` · `implementation` `route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post` · `acceptance` `["no-show","no-show#cancel"]`
- **验收步骤** 提供 `no_show` → 执行 `requestRequestCancellation` → 观察 `client-obligation-543d1476fe35a9f0913cf5b26d620a6a4137aa41b2ed9ec4d5c79373d3bdc6ec`
- **停止条件** `57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **客户端义务** `client-obligation-543d1476fe35a9f0913cf5b26d620a6a4137aa41b2ed9ec4d5c79373d3bdc6ec` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `requestRequestCancellation` · `real-client` · 预期 `{"fields":{"no_show":true},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `no-show/no-show%23cancel/status`
- **待确认** `expired_at`、`id`、`no_show`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-43e00f62ee7246e45668631440b0c9d2aedd233956f8418798089a44d2db117d"></a>

### requestRequestCancellation

预订人申请退改，引用这笔预订的押金回执。

- **交互** `interaction-43e00f62ee7246e45668631440b0c9d2aedd233956f8418798089a44d2db117d`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `free-cancel-before-72h#paid`
- **关联任务** [`implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f`](tasks.md#implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f) · [`implementation-task-4b105a64dcc4543ceb37cb9cc1da0762f0b3171f0fc8ba9fb3a920ba3260acc8`](tasks.md#implementation-task-4b105a64dcc4543ceb37cb9cc1da0762f0b3171f0fc8ba9fb3a920ba3260acc8) · [`implementation-task-3ea2ea6ec39fac56a91e02f8401c2d578ed0133d4371cc15b3f64058a1e061a5`](tasks.md#implementation-task-3ea2ea6ec39fac56a91e02f8401c2d578ed0133d4371cc15b3f64058a1e061a5)
- **关联操作** `requestRequestCancellation`
- **来源** `story` `free-cancel-before-72h` `#/steps/3` · `implementation` `route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post` · `acceptance` `["free-cancel-before-72h__http__cancel__route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1__auth-unauthenticated","free-cancel-before-72h__http__cancel__route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__cancel__input-missing-required-no_show","free-cancel-before-72h__neg__cancel__input-missing-required-no_show#reject"]` · `acceptance` `["free-cancel-before-72h__neg__cancel__state-duplicate-singleton","free-cancel-before-72h__neg__cancel__state-duplicate-singleton#reject"]`
- **输入责任** `no_show` · `user` · `bool` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.id` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.started_at` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.expired_at` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.no_show` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **失败与恢复** `authorization` · `["free-cancel-before-72h__http__cancel__route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1__auth-unauthenticated","free-cancel-before-72h__http__cancel__route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["free-cancel-before-72h__neg__cancel__input-missing-required-no_show","free-cancel-before-72h__neg__cancel__input-missing-required-no_show#reject"]` · input.missing\_required · 字段 `/no_show` · 停止当前操作
- **失败与恢复** `conflict` · `["free-cancel-before-72h__neg__cancel__state-duplicate-singleton","free-cancel-before-72h__neg__cancel__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-43e00f62ee7246e45668631440b0c9d2aedd233956f8418798089a44d2db117d--e151ea50be41ab02800eb399b28f4e2e1cb3496223ca1e92fefbe0ca33c8df0d"></a>

#### `free-cancel-before-72h` / `free-cancel-before-72h#cancel`

- **故事步骤** `free-cancel-before-72h` · `cancel`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `requestRequestCancellation` · `POST /venue-bookings/{contractId}/cancellation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post`
- **入口资格** 从 `free-cancel-before-72h#paid` 提供的当前关系 `ev:request-cancellation` 进入
- **场景前置** `free-cancel-before-72h#paid`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **用例请求值** `no_show` = `false`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cancellation`
- **详情读取** `readRequestCancellation` · `GET /cancellation-requests/{cancellationRequestId}` · `#/paths/~1cancellation-requests~1%7BcancellationRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-04T09:00:00Z"` · `derived` · `$["id"]` = `"free-cancel-before-72h-cancel"` · `service-id` · `$["no_show"]` = `false` · `caller` · `$["started_at"]` = `"2026-09-03T09:00:00Z"` · `service-time`
- **HTTP 义务** `free-cancel-before-72h/free-cancel-before-72h%23cancel/identity` · `free-cancel-before-72h/free-cancel-before-72h%23cancel/json-equal/%24%5B%22expired_at%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23cancel/json-equal/%24%5B%22id%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23cancel/json-equal/%24%5B%22no_show%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23cancel/json-equal/%24%5B%22started_at%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23cancel/link/curies` · `free-cancel-before-72h/free-cancel-before-72h%23cancel/link/ev%3Aconfirm-cancellation` · `free-cancel-before-72h/free-cancel-before-72h%23cancel/link/ev%3Acontract` · `free-cancel-before-72h/free-cancel-before-72h%23cancel/link/self` · `free-cancel-before-72h/free-cancel-before-72h%23cancel/location` · `free-cancel-before-72h/free-cancel-before-72h%23cancel/schema` · `free-cancel-before-72h/free-cancel-before-72h%23cancel/status`
- **客户端验收场景** `["interaction-43e00f62ee7246e45668631440b0c9d2aedd233956f8418798089a44d2db117d","free-cancel-before-72h","free-cancel-before-72h#cancel"]` · `story` `free-cancel-before-72h` `#/steps/3` · `implementation` `route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post` · `acceptance` `["free-cancel-before-72h__http__cancel__route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1__auth-unauthenticated","free-cancel-before-72h__http__cancel__route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__cancel__input-missing-required-no_show","free-cancel-before-72h__neg__cancel__input-missing-required-no_show#reject"]` · `acceptance` `["free-cancel-before-72h__neg__cancel__state-duplicate-singleton","free-cancel-before-72h__neg__cancel__state-duplicate-singleton#reject"]` · `acceptance` `["free-cancel-before-72h","free-cancel-before-72h#cancel"]`
- **验收步骤** 提供 `no_show` → 执行 `requestRequestCancellation` → 观察 `client-obligation-6ed47a530edad5aa26b5d965ae618043879b8f7da8f14ca460a52290343acee5`
- **停止条件** `57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **客户端义务** `client-obligation-6ed47a530edad5aa26b5d965ae618043879b8f7da8f14ca460a52290343acee5` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `requestRequestCancellation` · `real-client` · 预期 `{"fields":{"no_show":false},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `free-cancel-before-72h/free-cancel-before-72h%23cancel/status`
- **待确认** `expired_at`、`id`、`no_show`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-43e00f62ee7246e45668631440b0c9d2aedd233956f8418798089a44d2db117d--4b7d9ad7cd5e5bbb3fef4a0f1ef92af1157ff059a7899890af4fb4479d22e296"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `free-cancel-before-72h#cancel`

- **故事步骤** `free-cancel-before-72h` · `cancel`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `requestRequestCancellation` · `POST /venue-bookings/{contractId}/cancellation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post`
- **入口资格** 从 `free-cancel-before-72h#paid` 提供的当前关系 `ev:request-cancellation` 进入
- **场景前置** `free-cancel-before-72h#paid`
- **资源绑定** `contractId` 来自 `free-cancel-before-72h_capture_1_0`
- **用例请求值** `no_show` = `false`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cancellation`
- **详情读取** `readRequestCancellation` · `GET /cancellation-requests/{cancellationRequestId}` · `#/paths/~1cancellation-requests~1%7BcancellationRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-04T09:00:00Z"` · `derived` · `$["id"]` = `"free-cancel-before-72h-cancel"` · `service-id` · `$["no_show"]` = `false` · `caller` · `$["started_at"]` = `"2026-09-03T09:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/identity` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/json-equal/%24%5B%22expired_at%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/json-equal/%24%5B%22no_show%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/json-equal/%24%5B%22started_at%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/link/curies` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/link/ev%3Aconfirm-cancellation` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/link/ev%3Acontract` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/link/self` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/location` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/schema` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/status`
- **客户端验收场景** `["interaction-43e00f62ee7246e45668631440b0c9d2aedd233956f8418798089a44d2db117d","read.context-venue-booking-e5a0cd4bef2f","free-cancel-before-72h#cancel"]` · `story` `free-cancel-before-72h` `#/steps/3` · `implementation` `route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post` · `acceptance` `["free-cancel-before-72h__http__cancel__route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1__auth-unauthenticated","free-cancel-before-72h__http__cancel__route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__cancel__input-missing-required-no_show","free-cancel-before-72h__neg__cancel__input-missing-required-no_show#reject"]` · `acceptance` `["free-cancel-before-72h__neg__cancel__state-duplicate-singleton","free-cancel-before-72h__neg__cancel__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-venue-booking-e5a0cd4bef2f","free-cancel-before-72h#cancel"]`
- **验收步骤** 提供 `no_show` → 执行 `requestRequestCancellation` → 观察 `client-obligation-2f22586ab891b2cb8254bd4e6e2351e7fb7d15f46f7735d6ff6718f5c82091fe`
- **停止条件** `57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **客户端义务** `client-obligation-2f22586ab891b2cb8254bd4e6e2351e7fb7d15f46f7735d6ff6718f5c82091fe` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `requestRequestCancellation` · `real-client` · 预期 `{"fields":{"no_show":false},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23cancel/status`
- **待确认** `expired_at`、`id`、`no_show`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-c4bd8c86991a1e597aa7ad5050ebb6425cf13d097c6b55b3605d25788a2d219d"></a>

### requestRequestCancellation

预订人申请退改，引用这笔预订的押金回执。

- **交互** `interaction-c4bd8c86991a1e597aa7ad5050ebb6425cf13d097c6b55b3605d25788a2d219d`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `late-cancel-within-24h#paid`
- **关联任务** [`implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f`](tasks.md#implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f) · [`implementation-task-4b105a64dcc4543ceb37cb9cc1da0762f0b3171f0fc8ba9fb3a920ba3260acc8`](tasks.md#implementation-task-4b105a64dcc4543ceb37cb9cc1da0762f0b3171f0fc8ba9fb3a920ba3260acc8) · [`implementation-task-3ea2ea6ec39fac56a91e02f8401c2d578ed0133d4371cc15b3f64058a1e061a5`](tasks.md#implementation-task-3ea2ea6ec39fac56a91e02f8401c2d578ed0133d4371cc15b3f64058a1e061a5)
- **关联操作** `requestRequestCancellation`
- **来源** `story` `late-cancel-within-24h` `#/steps/8` · `implementation` `route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post` · `acceptance` `["rule__rule.cancel-before-checkin__already-checked-in","rule__rule.cancel-before-checkin__already-checked-in#reject"]`
- **输入责任** `no_show` · `user` · `bool` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.id` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.started_at` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.expired_at` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.no_show` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **失败与恢复** `conflict` · `["rule__rule.cancel-before-checkin__already-checked-in","rule__rule.cancel-before-checkin__already-checked-in#reject"]` · rule.cancel-before-checkin · 停止当前操作

<a id="cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-c4bd8c86991a1e597aa7ad5050ebb6425cf13d097c6b55b3605d25788a2d219d--bdaa1cc6576e4b64b77454026c97bf62e1292d77731b526a5aa79985b0dbf1d7"></a>

#### `late-cancel-within-24h` / `late-cancel-within-24h#cancel`

- **故事步骤** `late-cancel-within-24h` · `cancel`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `requestRequestCancellation` · `POST /venue-bookings/{contractId}/cancellation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post`
- **入口资格** 从 `late-cancel-within-24h#paid` 提供的当前关系 `ev:request-cancellation` 进入
- **场景前置** `late-cancel-within-24h#paid`
- **资源绑定** `contractId` 来自 `capture_11_0`
- **用例请求值** `no_show` = `false`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cancellation`
- **详情读取** `readRequestCancellation` · `GET /cancellation-requests/{cancellationRequestId}` · `#/paths/~1cancellation-requests~1%7BcancellationRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-06T20:00:00Z"` · `derived` · `$["id"]` = `"late-cancel-within-24h-cancel"` · `service-id` · `$["no_show"]` = `false` · `caller` · `$["started_at"]` = `"2026-09-05T20:00:00Z"` · `service-time`
- **HTTP 义务** `late-cancel-within-24h/late-cancel-within-24h%23cancel/identity` · `late-cancel-within-24h/late-cancel-within-24h%23cancel/json-equal/%24%5B%22expired_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23cancel/json-equal/%24%5B%22id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23cancel/json-equal/%24%5B%22no_show%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23cancel/json-equal/%24%5B%22started_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23cancel/link/curies` · `late-cancel-within-24h/late-cancel-within-24h%23cancel/link/ev%3Aconfirm-cancellation` · `late-cancel-within-24h/late-cancel-within-24h%23cancel/link/ev%3Acontract` · `late-cancel-within-24h/late-cancel-within-24h%23cancel/link/self` · `late-cancel-within-24h/late-cancel-within-24h%23cancel/location` · `late-cancel-within-24h/late-cancel-within-24h%23cancel/schema` · `late-cancel-within-24h/late-cancel-within-24h%23cancel/status`
- **客户端验收场景** `["interaction-c4bd8c86991a1e597aa7ad5050ebb6425cf13d097c6b55b3605d25788a2d219d","late-cancel-within-24h","late-cancel-within-24h#cancel"]` · `story` `late-cancel-within-24h` `#/steps/8` · `implementation` `route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post` · `acceptance` `["rule__rule.cancel-before-checkin__already-checked-in","rule__rule.cancel-before-checkin__already-checked-in#reject"]` · `acceptance` `["late-cancel-within-24h","late-cancel-within-24h#cancel"]`
- **验收步骤** 提供 `no_show` → 执行 `requestRequestCancellation` → 观察 `client-obligation-99f0bfe6208f4c80d7c85c2aba30628168e9dbcca4a49c902405213b7d2e6e30`
- **停止条件** `57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **客户端义务** `client-obligation-99f0bfe6208f4c80d7c85c2aba30628168e9dbcca4a49c902405213b7d2e6e30` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `requestRequestCancellation` · `real-client` · 预期 `{"fields":{"no_show":false},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `late-cancel-within-24h/late-cancel-within-24h%23cancel/status`
- **待确认** `expired_at`、`id`、`no_show`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-f230193dd047881e9490c1ded0922eebae05c1a474a77ef764a9d196706c7484"></a>

### requestRequestCancellation

预订人申请退改，引用这笔预订的押金回执。

- **交互** `interaction-f230193dd047881e9490c1ded0922eebae05c1a474a77ef764a9d196706c7484`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **业务前置** `half-charge-at-24h#paid`
- **关联任务** [`implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f`](tasks.md#implementation-task-8a1013f7d18939dc5eb1a32a2d8f38e43abad12799644f8e8fe7704f4e269d4f) · [`implementation-task-4b105a64dcc4543ceb37cb9cc1da0762f0b3171f0fc8ba9fb3a920ba3260acc8`](tasks.md#implementation-task-4b105a64dcc4543ceb37cb9cc1da0762f0b3171f0fc8ba9fb3a920ba3260acc8) · [`implementation-task-3ea2ea6ec39fac56a91e02f8401c2d578ed0133d4371cc15b3f64058a1e061a5`](tasks.md#implementation-task-3ea2ea6ec39fac56a91e02f8401c2d578ed0133d4371cc15b3f64058a1e061a5)
- **关联操作** `requestRequestCancellation`
- **来源** `story` `half-charge-at-24h` `#/steps/3` · `implementation` `route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post`
- **输入责任** `no_show` · `user` · `bool` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.id` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.started_at` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.expired_at` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **结果** `accepted` · `57a65853-3b10-507d-ae3f-6bcfce95aaa1.no_show` · 来源 `service` · 详情读取 `route.read.57a65853-3b10-507d-ae3f-6bcfce95aaa1`

<a id="cap-write-route-request-57a65853-3b10-507d-a-5254c654441848d6ea509581ba2a5be90f9889bd33a3d07048a8bac69859fe17--interaction-f230193dd047881e9490c1ded0922eebae05c1a474a77ef764a9d196706c7484--d682b664cad8e67ce841a1b79d03dbf46adddb359b31cc2ac364723b08ac04a1"></a>

#### `half-charge-at-24h` / `half-charge-at-24h#cancel`

- **故事步骤** `half-charge-at-24h` · `cancel`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `requestRequestCancellation` · `POST /venue-bookings/{contractId}/cancellation` · `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post`
- **入口资格** 从 `half-charge-at-24h#paid` 提供的当前关系 `ev:request-cancellation` 进入
- **场景前置** `half-charge-at-24h#paid`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **用例请求值** `no_show` = `false`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-cancellation`
- **详情读取** `readRequestCancellation` · `GET /cancellation-requests/{cancellationRequestId}` · `#/paths/~1cancellation-requests~1%7BcancellationRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-09-06T09:00:00Z"` · `derived` · `$["id"]` = `"half-charge-at-24h-cancel"` · `service-id` · `$["no_show"]` = `false` · `caller` · `$["started_at"]` = `"2026-09-05T09:00:00Z"` · `service-time`
- **HTTP 义务** `half-charge-at-24h/half-charge-at-24h%23cancel/identity` · `half-charge-at-24h/half-charge-at-24h%23cancel/json-equal/%24%5B%22expired_at%22%5D` · `half-charge-at-24h/half-charge-at-24h%23cancel/json-equal/%24%5B%22id%22%5D` · `half-charge-at-24h/half-charge-at-24h%23cancel/json-equal/%24%5B%22no_show%22%5D` · `half-charge-at-24h/half-charge-at-24h%23cancel/json-equal/%24%5B%22started_at%22%5D` · `half-charge-at-24h/half-charge-at-24h%23cancel/link/curies` · `half-charge-at-24h/half-charge-at-24h%23cancel/link/ev%3Aconfirm-cancellation` · `half-charge-at-24h/half-charge-at-24h%23cancel/link/ev%3Acontract` · `half-charge-at-24h/half-charge-at-24h%23cancel/link/self` · `half-charge-at-24h/half-charge-at-24h%23cancel/location` · `half-charge-at-24h/half-charge-at-24h%23cancel/schema` · `half-charge-at-24h/half-charge-at-24h%23cancel/status`
- **客户端验收场景** `["interaction-f230193dd047881e9490c1ded0922eebae05c1a474a77ef764a9d196706c7484","half-charge-at-24h","half-charge-at-24h#cancel"]` · `story` `half-charge-at-24h` `#/steps/3` · `implementation` `route.request.57a65853-3b10-507d-ae3f-6bcfce95aaa1` `#/paths/~1venue-bookings~1%7BcontractId%7D~1cancellation/post` · `acceptance` `["half-charge-at-24h","half-charge-at-24h#cancel"]`
- **验收步骤** 提供 `no_show` → 执行 `requestRequestCancellation` → 观察 `client-obligation-cee7534734fbe74e4078d48d3002a5e6a80c4f7e95777d9ac2a8abb5bec86c08`
- **停止条件** `57a65853-3b10-507d-ae3f-6bcfce95aaa1`
- **客户端义务** `client-obligation-cee7534734fbe74e4078d48d3002a5e6a80c4f7e95777d9ac2a8abb5bec86c08` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `requestRequestCancellation` · `real-client` · 预期 `{"fields":{"no_show":false},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `half-charge-at-24h/half-charge-at-24h%23cancel/status`
- **待确认** `expired_at`、`id`、`no_show`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73"></a>

## 签署场地预订合同，双方权责自此成立

能力卡 [`cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73`](slices/cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73.json)

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-0b2d5e926fac6c255999e1841c8d6fab4b7f84bdffde16d1d9b219cd953aec50"></a>

### signContractVenueBooking

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

- **交互** `interaction-0b2d5e926fac6c255999e1841c8d6fab4b7f84bdffde16d1d9b219cd953aec50`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **关联任务** [`implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e`](tasks.md#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e) · [`implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a`](tasks.md#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a) · [`implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262`](tasks.md#implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262)
- **关联操作** `signContractVenueBooking`
- **来源** `story` `standard-check-in` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post`
- **输入责任** `slot_id` · `user` · `id` · 可写 · 必填
- **输入责任** `check_in_at` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `deposit_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **输入责任** `hold_id` · `service` · `id` · 禁填 · 选填 · service-value
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.signed_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.slot_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.check_in_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.deposit_minor` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.hold_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-0b2d5e926fac6c255999e1841c8d6fab4b7f84bdffde16d1d9b219cd953aec50--656d06aa6efa8f36ca1b9acadf4ec61be320393d382ea1ec831a316b755178d9"></a>

#### `oversell-upgrade-compensation` / `standard-check-in#book`

- **故事步骤** `standard-check-in` · `book`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `signContractVenueBooking` · `POST /venue-bookings` · `#/paths/~1venue-bookings/post`
- **用例请求值** `check_in_at` = `"2026-09-06T09:00:00Z"` · `deposit_minor` = `80000` · `slot_id` = `"slot-main-6"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:request-cancellation` · `ev:request-check-in`
- **响应中不可用的关系** `ev:request-deposit`
- **详情读取** `readContractVenueBooking` · `GET /venue-bookings/{contractId}` · `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["check_in_at"]` = `"2026-09-06T09:00:00Z"` · `caller` · `$["deposit_minor"]` = `80000` · `caller` · `$["hold_id"]` = `"hold-main-6"` · `service-value` · `$["id"]` = `"standard-check-in-book"` · `service-id` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `service-time` · `$["slot_id"]` = `"slot-main-6"` · `caller`
- **HTTP 义务** `oversell-upgrade-compensation/standard-check-in%23book/identity` · `oversell-upgrade-compensation/standard-check-in%23book/json-equal/%24%5B%22check_in_at%22%5D` · `oversell-upgrade-compensation/standard-check-in%23book/json-equal/%24%5B%22deposit_minor%22%5D` · `oversell-upgrade-compensation/standard-check-in%23book/json-equal/%24%5B%22hold_id%22%5D` · `oversell-upgrade-compensation/standard-check-in%23book/json-equal/%24%5B%22id%22%5D` · `oversell-upgrade-compensation/standard-check-in%23book/json-equal/%24%5B%22signed_at%22%5D` · `oversell-upgrade-compensation/standard-check-in%23book/json-equal/%24%5B%22slot_id%22%5D` · `oversell-upgrade-compensation/standard-check-in%23book/link/collection` · `oversell-upgrade-compensation/standard-check-in%23book/link/curies` · `oversell-upgrade-compensation/standard-check-in%23book/link/ev%3Arequest-cancellation` · `oversell-upgrade-compensation/standard-check-in%23book/link/ev%3Arequest-check-in` · `oversell-upgrade-compensation/standard-check-in%23book/link/ev%3Arequest-deposit` · `oversell-upgrade-compensation/standard-check-in%23book/link/self` · `oversell-upgrade-compensation/standard-check-in%23book/location` · `oversell-upgrade-compensation/standard-check-in%23book/schema` · `oversell-upgrade-compensation/standard-check-in%23book/status`
- **客户端验收场景** `["interaction-0b2d5e926fac6c255999e1841c8d6fab4b7f84bdffde16d1d9b219cd953aec50","oversell-upgrade-compensation","standard-check-in#book"]` · `story` `standard-check-in` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post` · `acceptance` `["oversell-upgrade-compensation","standard-check-in#book"]`
- **验收步骤** 提供 `check_in_at` → 提供 `deposit_minor` → 提供 `slot_id` → 执行 `signContractVenueBooking` → 观察 `client-obligation-2e98541e273ca6f758a475c25562776303e70e59d283afc794be084da3884dba`
- **停止条件** `351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **客户端义务** `client-obligation-2e98541e273ca6f758a475c25562776303e70e59d283afc794be084da3884dba` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `signContractVenueBooking` · `real-client` · 预期 `{"fields":{"check_in_at":"2026-09-06T09:00:00Z","deposit_minor":80000,"slot_id":"slot-main-6"},"forbidden":["hold_id","id","signed_at"]}` · 来源 HTTP 义务 `oversell-upgrade-compensation/standard-check-in%23book/status`
- **待确认** `check_in_at`、`deposit_minor`、`hold_id`、`id`、`signed_at`、`slot_id` 的界面展示要求尚未声明。

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-0b2d5e926fac6c255999e1841c8d6fab4b7f84bdffde16d1d9b219cd953aec50--7c461f058c4d4534e1b99de664341d4e226100b542acbc37149c66cb23773925"></a>

#### `read.context-venue-booking-03a4890bf08c` / `standard-check-in#book`

- **故事步骤** `standard-check-in` · `book`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `signContractVenueBooking` · `POST /venue-bookings` · `#/paths/~1venue-bookings/post`
- **用例请求值** `check_in_at` = `"2026-09-06T09:00:00Z"` · `deposit_minor` = `80000` · `slot_id` = `"slot-main-6"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:request-cancellation` · `ev:request-check-in`
- **响应中不可用的关系** `ev:request-deposit`
- **详情读取** `readContractVenueBooking` · `GET /venue-bookings/{contractId}` · `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["check_in_at"]` = `"2026-09-06T09:00:00Z"` · `caller` · `$["deposit_minor"]` = `80000` · `caller` · `$["hold_id"]` = `"hold-main-6"` · `service-value` · `$["id"]` = `"standard-check-in-book"` · `service-id` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `service-time` · `$["slot_id"]` = `"slot-main-6"` · `caller`
- **HTTP 义务** `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/identity` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/json-equal/%24%5B%22check_in_at%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/json-equal/%24%5B%22deposit_minor%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/json-equal/%24%5B%22hold_id%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/json-equal/%24%5B%22signed_at%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/json-equal/%24%5B%22slot_id%22%5D` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/link/collection` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/link/curies` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/link/ev%3Arequest-cancellation` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/link/ev%3Arequest-check-in` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/link/ev%3Arequest-deposit` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/link/self` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/location` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/schema` · `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/status`
- **客户端验收场景** `["interaction-0b2d5e926fac6c255999e1841c8d6fab4b7f84bdffde16d1d9b219cd953aec50","read.context-venue-booking-03a4890bf08c","standard-check-in#book"]` · `story` `standard-check-in` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post` · `acceptance` `["read.context-venue-booking-03a4890bf08c","standard-check-in#book"]`
- **验收步骤** 提供 `check_in_at` → 提供 `deposit_minor` → 提供 `slot_id` → 执行 `signContractVenueBooking` → 观察 `client-obligation-e2ea72db35e7177e2577c4d93391ecf9d3533ac3739aea6d60f55aa47e411451`
- **停止条件** `351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **客户端义务** `client-obligation-e2ea72db35e7177e2577c4d93391ecf9d3533ac3739aea6d60f55aa47e411451` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `signContractVenueBooking` · `real-client` · 预期 `{"fields":{"check_in_at":"2026-09-06T09:00:00Z","deposit_minor":80000,"slot_id":"slot-main-6"},"forbidden":["hold_id","id","signed_at"]}` · 来源 HTTP 义务 `read.context-venue-booking-03a4890bf08c/standard-check-in%23book/status`
- **待确认** `check_in_at`、`deposit_minor`、`hold_id`、`id`、`signed_at`、`slot_id` 的界面展示要求尚未声明。

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-1b2a6b4d37266a5fddfae7c9bcf80efd4979de3de693c11a8382b0c9188f5ba3"></a>

### signContractVenueBooking

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

- **交互** `interaction-1b2a6b4d37266a5fddfae7c9bcf80efd4979de3de693c11a8382b0c9188f5ba3`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **关联任务** [`implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e`](tasks.md#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e) · [`implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a`](tasks.md#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a) · [`implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262`](tasks.md#implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262)
- **关联操作** `signContractVenueBooking`
- **来源** `story` `late-cancel-within-24h` `#/steps/5` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post`
- **输入责任** `slot_id` · `user` · `id` · 可写 · 必填
- **输入责任** `check_in_at` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `deposit_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **输入责任** `hold_id` · `service` · `id` · 禁填 · 选填 · service-value
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.signed_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.slot_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.check_in_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.deposit_minor` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.hold_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-1b2a6b4d37266a5fddfae7c9bcf80efd4979de3de693c11a8382b0c9188f5ba3--baca075c293f4966985fc7951b4a6c099790251740fc6221290613db094be3ae"></a>

#### `late-cancel-within-24h` / `late-cancel-within-24h#book`

- **故事步骤** `late-cancel-within-24h` · `book`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `signContractVenueBooking` · `POST /venue-bookings` · `#/paths/~1venue-bookings/post`
- **用例请求值** `check_in_at` = `"2026-09-06T09:00:00Z"` · `deposit_minor` = `80000` · `slot_id` = `"slot-main-6"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:request-cancellation` · `ev:request-check-in`
- **响应中不可用的关系** `ev:request-deposit`
- **详情读取** `readContractVenueBooking` · `GET /venue-bookings/{contractId}` · `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["check_in_at"]` = `"2026-09-06T09:00:00Z"` · `caller` · `$["deposit_minor"]` = `80000` · `caller` · `$["hold_id"]` = `"hold-main-6"` · `service-value` · `$["id"]` = `"late-cancel-within-24h-book"` · `service-id` · `$["signed_at"]` = `"2026-09-03T09:00:00Z"` · `service-time` · `$["slot_id"]` = `"slot-main-6"` · `caller`
- **HTTP 义务** `late-cancel-within-24h/late-cancel-within-24h%23book/identity` · `late-cancel-within-24h/late-cancel-within-24h%23book/json-equal/%24%5B%22check_in_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23book/json-equal/%24%5B%22deposit_minor%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23book/json-equal/%24%5B%22hold_id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23book/json-equal/%24%5B%22id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23book/json-equal/%24%5B%22signed_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23book/json-equal/%24%5B%22slot_id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23book/link/collection` · `late-cancel-within-24h/late-cancel-within-24h%23book/link/curies` · `late-cancel-within-24h/late-cancel-within-24h%23book/link/ev%3Arequest-cancellation` · `late-cancel-within-24h/late-cancel-within-24h%23book/link/ev%3Arequest-check-in` · `late-cancel-within-24h/late-cancel-within-24h%23book/link/ev%3Arequest-deposit` · `late-cancel-within-24h/late-cancel-within-24h%23book/link/self` · `late-cancel-within-24h/late-cancel-within-24h%23book/location` · `late-cancel-within-24h/late-cancel-within-24h%23book/schema` · `late-cancel-within-24h/late-cancel-within-24h%23book/status`
- **客户端验收场景** `["interaction-1b2a6b4d37266a5fddfae7c9bcf80efd4979de3de693c11a8382b0c9188f5ba3","late-cancel-within-24h","late-cancel-within-24h#book"]` · `story` `late-cancel-within-24h` `#/steps/5` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post` · `acceptance` `["late-cancel-within-24h","late-cancel-within-24h#book"]`
- **验收步骤** 提供 `check_in_at` → 提供 `deposit_minor` → 提供 `slot_id` → 执行 `signContractVenueBooking` → 观察 `client-obligation-88f9a7e508951edd73885e6f20f38c15796d501d18d0a1e90d60e04829e584cc`
- **停止条件** `351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **客户端义务** `client-obligation-88f9a7e508951edd73885e6f20f38c15796d501d18d0a1e90d60e04829e584cc` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `signContractVenueBooking` · `real-client` · 预期 `{"fields":{"check_in_at":"2026-09-06T09:00:00Z","deposit_minor":80000,"slot_id":"slot-main-6"},"forbidden":["hold_id","id","signed_at"]}` · 来源 HTTP 义务 `late-cancel-within-24h/late-cancel-within-24h%23book/status`
- **待确认** `check_in_at`、`deposit_minor`、`hold_id`、`id`、`signed_at`、`slot_id` 的界面展示要求尚未声明。

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-1f6e3d43f962d3696424bee20a0d6743e69ac2980bba5967af7fe623643f0469"></a>

### signContractVenueBooking

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

- **交互** `interaction-1f6e3d43f962d3696424bee20a0d6743e69ac2980bba5967af7fe623643f0469`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **关联任务** [`implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e`](tasks.md#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e) · [`implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a`](tasks.md#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a) · [`implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262`](tasks.md#implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262)
- **关联操作** `signContractVenueBooking`
- **来源** `story` `half-charge-at-24h` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post`
- **输入责任** `slot_id` · `user` · `id` · 可写 · 必填
- **输入责任** `check_in_at` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `deposit_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **输入责任** `hold_id` · `service` · `id` · 禁填 · 选填 · service-value
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.signed_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.slot_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.check_in_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.deposit_minor` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.hold_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-1f6e3d43f962d3696424bee20a0d6743e69ac2980bba5967af7fe623643f0469--3d560df325cdd6e796e36d405cd8bed949904ef75eea761b88621fa4859306be"></a>

#### `half-charge-at-24h` / `half-charge-at-24h#book`

- **故事步骤** `half-charge-at-24h` · `book`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `signContractVenueBooking` · `POST /venue-bookings` · `#/paths/~1venue-bookings/post`
- **用例请求值** `check_in_at` = `"2026-09-06T09:00:00Z"` · `deposit_minor` = `80000` · `slot_id` = `"slot-main-6"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:request-cancellation` · `ev:request-check-in`
- **响应中不可用的关系** `ev:request-deposit`
- **详情读取** `readContractVenueBooking` · `GET /venue-bookings/{contractId}` · `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["check_in_at"]` = `"2026-09-06T09:00:00Z"` · `caller` · `$["deposit_minor"]` = `80000` · `caller` · `$["hold_id"]` = `"hold-main-6"` · `service-value` · `$["id"]` = `"half-charge-at-24h-book"` · `service-id` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `service-time` · `$["slot_id"]` = `"slot-main-6"` · `caller`
- **HTTP 义务** `half-charge-at-24h/half-charge-at-24h%23book/identity` · `half-charge-at-24h/half-charge-at-24h%23book/json-equal/%24%5B%22check_in_at%22%5D` · `half-charge-at-24h/half-charge-at-24h%23book/json-equal/%24%5B%22deposit_minor%22%5D` · `half-charge-at-24h/half-charge-at-24h%23book/json-equal/%24%5B%22hold_id%22%5D` · `half-charge-at-24h/half-charge-at-24h%23book/json-equal/%24%5B%22id%22%5D` · `half-charge-at-24h/half-charge-at-24h%23book/json-equal/%24%5B%22signed_at%22%5D` · `half-charge-at-24h/half-charge-at-24h%23book/json-equal/%24%5B%22slot_id%22%5D` · `half-charge-at-24h/half-charge-at-24h%23book/link/collection` · `half-charge-at-24h/half-charge-at-24h%23book/link/curies` · `half-charge-at-24h/half-charge-at-24h%23book/link/ev%3Arequest-cancellation` · `half-charge-at-24h/half-charge-at-24h%23book/link/ev%3Arequest-check-in` · `half-charge-at-24h/half-charge-at-24h%23book/link/ev%3Arequest-deposit` · `half-charge-at-24h/half-charge-at-24h%23book/link/self` · `half-charge-at-24h/half-charge-at-24h%23book/location` · `half-charge-at-24h/half-charge-at-24h%23book/schema` · `half-charge-at-24h/half-charge-at-24h%23book/status`
- **客户端验收场景** `["interaction-1f6e3d43f962d3696424bee20a0d6743e69ac2980bba5967af7fe623643f0469","half-charge-at-24h","half-charge-at-24h#book"]` · `story` `half-charge-at-24h` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post` · `acceptance` `["half-charge-at-24h","half-charge-at-24h#book"]`
- **验收步骤** 提供 `check_in_at` → 提供 `deposit_minor` → 提供 `slot_id` → 执行 `signContractVenueBooking` → 观察 `client-obligation-e4d344d0c9a17257f04a08a28cf46800249c067d4f5bfb358d9039ca4a49fad8`
- **停止条件** `351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **客户端义务** `client-obligation-e4d344d0c9a17257f04a08a28cf46800249c067d4f5bfb358d9039ca4a49fad8` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `signContractVenueBooking` · `real-client` · 预期 `{"fields":{"check_in_at":"2026-09-06T09:00:00Z","deposit_minor":80000,"slot_id":"slot-main-6"},"forbidden":["hold_id","id","signed_at"]}` · 来源 HTTP 义务 `half-charge-at-24h/half-charge-at-24h%23book/status`
- **待确认** `check_in_at`、`deposit_minor`、`hold_id`、`id`、`signed_at`、`slot_id` 的界面展示要求尚未声明。

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-793ef9eb4254d2a11426eebfba08edcf173211cdcd1c5a22093e1e0cf0f15ef4"></a>

### signContractVenueBooking

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

- **交互** `interaction-793ef9eb4254d2a11426eebfba08edcf173211cdcd1c5a22093e1e0cf0f15ef4`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **关联任务** [`implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e`](tasks.md#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e) · [`implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a`](tasks.md#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a) · [`implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262`](tasks.md#implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262)
- **关联操作** `signContractVenueBooking`
- **来源** `story` `free-cancel-before-72h` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post` · `acceptance` `["free-cancel-before-72h__http__book__route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4__auth-unauthenticated","free-cancel-before-72h__http__book__route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__book__capability-error-role.availability-allocator.hold_slot.SLOT_UNAVAILABLE","free-cancel-before-72h__neg__book__capability-error-role.availability-allocator.hold_slot.SLOT_UNAVAILABLE#reject"]` · `acceptance` `["free-cancel-before-72h__neg__book__input-missing-required-check_in_at","free-cancel-before-72h__neg__book__input-missing-required-check_in_at#reject"]`
- **输入责任** `slot_id` · `user` · `id` · 可写 · 必填
- **输入责任** `check_in_at` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `deposit_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **输入责任** `hold_id` · `service` · `id` · 禁填 · 选填 · service-value
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.signed_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.slot_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.check_in_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.deposit_minor` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.hold_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **失败与恢复** `authorization` · `["free-cancel-before-72h__http__book__route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4__auth-unauthenticated","free-cancel-before-72h__http__book__route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["free-cancel-before-72h__neg__book__capability-error-role.availability-allocator.hold_slot.SLOT_UNAVAILABLE","free-cancel-before-72h__neg__book__capability-error-role.availability-allocator.hold_slot.SLOT_UNAVAILABLE#reject"]` · capability.error · 停止当前操作
- **失败与恢复** `field` · `["free-cancel-before-72h__neg__book__input-missing-required-check_in_at","free-cancel-before-72h__neg__book__input-missing-required-check_in_at#reject"]` · input.missing\_required · 字段 `/check_in_at` · 停止当前操作

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-793ef9eb4254d2a11426eebfba08edcf173211cdcd1c5a22093e1e0cf0f15ef4--80c2c1efc639e5c88427070cb78a662aa8f9be973f155f53920d66aa90093d1f"></a>

#### `free-cancel-before-72h` / `free-cancel-before-72h#book`

- **故事步骤** `free-cancel-before-72h` · `book`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `signContractVenueBooking` · `POST /venue-bookings` · `#/paths/~1venue-bookings/post`
- **用例请求值** `check_in_at` = `"2026-09-06T09:00:00Z"` · `deposit_minor` = `80000` · `slot_id` = `"slot-main-6"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:request-cancellation` · `ev:request-check-in`
- **响应中不可用的关系** `ev:request-deposit`
- **详情读取** `readContractVenueBooking` · `GET /venue-bookings/{contractId}` · `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["check_in_at"]` = `"2026-09-06T09:00:00Z"` · `caller` · `$["deposit_minor"]` = `80000` · `caller` · `$["hold_id"]` = `"hold-main-6"` · `service-value` · `$["id"]` = `"free-cancel-before-72h-book"` · `service-id` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `service-time` · `$["slot_id"]` = `"slot-main-6"` · `caller`
- **HTTP 义务** `free-cancel-before-72h/free-cancel-before-72h%23book/identity` · `free-cancel-before-72h/free-cancel-before-72h%23book/json-equal/%24%5B%22check_in_at%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23book/json-equal/%24%5B%22deposit_minor%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23book/json-equal/%24%5B%22hold_id%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23book/json-equal/%24%5B%22id%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23book/json-equal/%24%5B%22signed_at%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23book/json-equal/%24%5B%22slot_id%22%5D` · `free-cancel-before-72h/free-cancel-before-72h%23book/link/collection` · `free-cancel-before-72h/free-cancel-before-72h%23book/link/curies` · `free-cancel-before-72h/free-cancel-before-72h%23book/link/ev%3Arequest-cancellation` · `free-cancel-before-72h/free-cancel-before-72h%23book/link/ev%3Arequest-check-in` · `free-cancel-before-72h/free-cancel-before-72h%23book/link/ev%3Arequest-deposit` · `free-cancel-before-72h/free-cancel-before-72h%23book/link/self` · `free-cancel-before-72h/free-cancel-before-72h%23book/location` · `free-cancel-before-72h/free-cancel-before-72h%23book/schema` · `free-cancel-before-72h/free-cancel-before-72h%23book/status`
- **客户端验收场景** `["interaction-793ef9eb4254d2a11426eebfba08edcf173211cdcd1c5a22093e1e0cf0f15ef4","free-cancel-before-72h","free-cancel-before-72h#book"]` · `story` `free-cancel-before-72h` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post` · `acceptance` `["free-cancel-before-72h__http__book__route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4__auth-unauthenticated","free-cancel-before-72h__http__book__route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__book__capability-error-role.availability-allocator.hold_slot.SLOT_UNAVAILABLE","free-cancel-before-72h__neg__book__capability-error-role.availability-allocator.hold_slot.SLOT_UNAVAILABLE#reject"]` · `acceptance` `["free-cancel-before-72h__neg__book__input-missing-required-check_in_at","free-cancel-before-72h__neg__book__input-missing-required-check_in_at#reject"]` · `acceptance` `["free-cancel-before-72h","free-cancel-before-72h#book"]`
- **验收步骤** 提供 `check_in_at` → 提供 `deposit_minor` → 提供 `slot_id` → 执行 `signContractVenueBooking` → 观察 `client-obligation-8d1d4a862304b9a9ae67ec4ba166e03fc2ea3b2492e5569e330262f5fee99399`
- **停止条件** `351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **客户端义务** `client-obligation-8d1d4a862304b9a9ae67ec4ba166e03fc2ea3b2492e5569e330262f5fee99399` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `signContractVenueBooking` · `real-client` · 预期 `{"fields":{"check_in_at":"2026-09-06T09:00:00Z","deposit_minor":80000,"slot_id":"slot-main-6"},"forbidden":["hold_id","id","signed_at"]}` · 来源 HTTP 义务 `free-cancel-before-72h/free-cancel-before-72h%23book/status`
- **待确认** `check_in_at`、`deposit_minor`、`hold_id`、`id`、`signed_at`、`slot_id` 的界面展示要求尚未声明。

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-793ef9eb4254d2a11426eebfba08edcf173211cdcd1c5a22093e1e0cf0f15ef4--7af1b7923cf7d4d167ee0251c6a28e33e0c6937eb5c788fc26390b8486b67a1f"></a>

#### `read.context-venue-booking-e5a0cd4bef2f` / `free-cancel-before-72h#book`

- **故事步骤** `free-cancel-before-72h` · `book`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `signContractVenueBooking` · `POST /venue-bookings` · `#/paths/~1venue-bookings/post`
- **用例请求值** `check_in_at` = `"2026-09-06T09:00:00Z"` · `deposit_minor` = `80000` · `slot_id` = `"slot-main-6"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:request-cancellation` · `ev:request-check-in`
- **响应中不可用的关系** `ev:request-deposit`
- **详情读取** `readContractVenueBooking` · `GET /venue-bookings/{contractId}` · `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["check_in_at"]` = `"2026-09-06T09:00:00Z"` · `caller` · `$["deposit_minor"]` = `80000` · `caller` · `$["hold_id"]` = `"hold-main-6"` · `service-value` · `$["id"]` = `"free-cancel-before-72h-book"` · `service-id` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `service-time` · `$["slot_id"]` = `"slot-main-6"` · `caller`
- **HTTP 义务** `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/identity` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/json-equal/%24%5B%22check_in_at%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/json-equal/%24%5B%22deposit_minor%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/json-equal/%24%5B%22hold_id%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/json-equal/%24%5B%22signed_at%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/json-equal/%24%5B%22slot_id%22%5D` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/link/collection` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/link/curies` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/link/ev%3Arequest-cancellation` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/link/ev%3Arequest-check-in` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/link/ev%3Arequest-deposit` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/link/self` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/location` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/schema` · `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/status`
- **客户端验收场景** `["interaction-793ef9eb4254d2a11426eebfba08edcf173211cdcd1c5a22093e1e0cf0f15ef4","read.context-venue-booking-e5a0cd4bef2f","free-cancel-before-72h#book"]` · `story` `free-cancel-before-72h` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post` · `acceptance` `["free-cancel-before-72h__http__book__route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4__auth-unauthenticated","free-cancel-before-72h__http__book__route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4__auth-unauthenticated#check"]` · `acceptance` `["free-cancel-before-72h__neg__book__capability-error-role.availability-allocator.hold_slot.SLOT_UNAVAILABLE","free-cancel-before-72h__neg__book__capability-error-role.availability-allocator.hold_slot.SLOT_UNAVAILABLE#reject"]` · `acceptance` `["free-cancel-before-72h__neg__book__input-missing-required-check_in_at","free-cancel-before-72h__neg__book__input-missing-required-check_in_at#reject"]` · `acceptance` `["read.context-venue-booking-e5a0cd4bef2f","free-cancel-before-72h#book"]`
- **验收步骤** 提供 `check_in_at` → 提供 `deposit_minor` → 提供 `slot_id` → 执行 `signContractVenueBooking` → 观察 `client-obligation-7b3d3479aff7b5071e2d2ce6ce983f80aa4f3db2f1db7720d6eb51de862760d7`
- **停止条件** `351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **客户端义务** `client-obligation-7b3d3479aff7b5071e2d2ce6ce983f80aa4f3db2f1db7720d6eb51de862760d7` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `signContractVenueBooking` · `real-client` · 预期 `{"fields":{"check_in_at":"2026-09-06T09:00:00Z","deposit_minor":80000,"slot_id":"slot-main-6"},"forbidden":["hold_id","id","signed_at"]}` · 来源 HTTP 义务 `read.context-venue-booking-e5a0cd4bef2f/free-cancel-before-72h%23book/status`
- **待确认** `check_in_at`、`deposit_minor`、`hold_id`、`id`、`signed_at`、`slot_id` 的界面展示要求尚未声明。

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-945f55ea394bbf65ba27b1c42e8ca08db20baf631f6efb27188f30a1cd6f79e1"></a>

### signContractVenueBooking

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

- **交互** `interaction-945f55ea394bbf65ba27b1c42e8ca08db20baf631f6efb27188f30a1cd6f79e1`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **关联任务** [`implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e`](tasks.md#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e) · [`implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a`](tasks.md#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a) · [`implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262`](tasks.md#implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262)
- **关联操作** `signContractVenueBooking`
- **来源** `story` `standard-check-in` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post`
- **输入责任** `slot_id` · `user` · `id` · 可写 · 必填
- **输入责任** `check_in_at` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `deposit_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **输入责任** `hold_id` · `service` · `id` · 禁填 · 选填 · service-value
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.signed_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.slot_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.check_in_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.deposit_minor` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.hold_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-945f55ea394bbf65ba27b1c42e8ca08db20baf631f6efb27188f30a1cd6f79e1--ab1dbd837d0a18cf019686149aa3269301c2e054922ac12d3e5c50ea94fb5e9e"></a>

#### `read.context-venue-booking-50df38d5e080` / `standard-check-in#book`

- **故事步骤** `standard-check-in` · `book`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `signContractVenueBooking` · `POST /venue-bookings` · `#/paths/~1venue-bookings/post`
- **用例请求值** `check_in_at` = `"2026-09-06T09:00:00Z"` · `deposit_minor` = `80000` · `slot_id` = `"slot-main-6"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:request-cancellation` · `ev:request-check-in`
- **响应中不可用的关系** `ev:request-deposit`
- **详情读取** `readContractVenueBooking` · `GET /venue-bookings/{contractId}` · `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["check_in_at"]` = `"2026-09-06T09:00:00Z"` · `caller` · `$["deposit_minor"]` = `80000` · `caller` · `$["hold_id"]` = `"hold-main-6"` · `service-value` · `$["id"]` = `"standard-check-in-book"` · `service-id` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `service-time` · `$["slot_id"]` = `"slot-main-6"` · `caller`
- **HTTP 义务** `read.context-venue-booking-50df38d5e080/standard-check-in%23book/identity` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/json-equal/%24%5B%22check_in_at%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/json-equal/%24%5B%22deposit_minor%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/json-equal/%24%5B%22hold_id%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/json-equal/%24%5B%22id%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/json-equal/%24%5B%22signed_at%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/json-equal/%24%5B%22slot_id%22%5D` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/link/collection` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/link/curies` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/link/ev%3Arequest-cancellation` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/link/ev%3Arequest-check-in` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/link/ev%3Arequest-deposit` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/link/self` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/location` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/schema` · `read.context-venue-booking-50df38d5e080/standard-check-in%23book/status`
- **客户端验收场景** `["interaction-945f55ea394bbf65ba27b1c42e8ca08db20baf631f6efb27188f30a1cd6f79e1","read.context-venue-booking-50df38d5e080","standard-check-in#book"]` · `story` `standard-check-in` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post` · `acceptance` `["read.context-venue-booking-50df38d5e080","standard-check-in#book"]`
- **验收步骤** 提供 `check_in_at` → 提供 `deposit_minor` → 提供 `slot_id` → 执行 `signContractVenueBooking` → 观察 `client-obligation-1b44034af14d9875e2133675abf54ec28b1112bebfd7d2b3077c0ec2bae8f0ce`
- **停止条件** `351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **客户端义务** `client-obligation-1b44034af14d9875e2133675abf54ec28b1112bebfd7d2b3077c0ec2bae8f0ce` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `signContractVenueBooking` · `real-client` · 预期 `{"fields":{"check_in_at":"2026-09-06T09:00:00Z","deposit_minor":80000,"slot_id":"slot-main-6"},"forbidden":["hold_id","id","signed_at"]}` · 来源 HTTP 义务 `read.context-venue-booking-50df38d5e080/standard-check-in%23book/status`
- **待确认** `check_in_at`、`deposit_minor`、`hold_id`、`id`、`signed_at`、`slot_id` 的界面展示要求尚未声明。

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-945f55ea394bbf65ba27b1c42e8ca08db20baf631f6efb27188f30a1cd6f79e1--5ce33f2477e1cc8efc069609c58d6b4947ea2bc23548597818e4961eaf7a10d2"></a>

#### `standard-check-in` / `standard-check-in#book`

- **故事步骤** `standard-check-in` · `book`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `signContractVenueBooking` · `POST /venue-bookings` · `#/paths/~1venue-bookings/post`
- **用例请求值** `check_in_at` = `"2026-09-06T09:00:00Z"` · `deposit_minor` = `80000` · `slot_id` = `"slot-main-6"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:request-cancellation` · `ev:request-check-in`
- **响应中不可用的关系** `ev:request-deposit`
- **详情读取** `readContractVenueBooking` · `GET /venue-bookings/{contractId}` · `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["check_in_at"]` = `"2026-09-06T09:00:00Z"` · `caller` · `$["deposit_minor"]` = `80000` · `caller` · `$["hold_id"]` = `"hold-main-6"` · `service-value` · `$["id"]` = `"standard-check-in-book"` · `service-id` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `service-time` · `$["slot_id"]` = `"slot-main-6"` · `caller`
- **HTTP 义务** `standard-check-in/standard-check-in%23book/identity` · `standard-check-in/standard-check-in%23book/json-equal/%24%5B%22check_in_at%22%5D` · `standard-check-in/standard-check-in%23book/json-equal/%24%5B%22deposit_minor%22%5D` · `standard-check-in/standard-check-in%23book/json-equal/%24%5B%22hold_id%22%5D` · `standard-check-in/standard-check-in%23book/json-equal/%24%5B%22id%22%5D` · `standard-check-in/standard-check-in%23book/json-equal/%24%5B%22signed_at%22%5D` · `standard-check-in/standard-check-in%23book/json-equal/%24%5B%22slot_id%22%5D` · `standard-check-in/standard-check-in%23book/link/collection` · `standard-check-in/standard-check-in%23book/link/curies` · `standard-check-in/standard-check-in%23book/link/ev%3Arequest-cancellation` · `standard-check-in/standard-check-in%23book/link/ev%3Arequest-check-in` · `standard-check-in/standard-check-in%23book/link/ev%3Arequest-deposit` · `standard-check-in/standard-check-in%23book/link/self` · `standard-check-in/standard-check-in%23book/location` · `standard-check-in/standard-check-in%23book/schema` · `standard-check-in/standard-check-in%23book/status`
- **客户端验收场景** `["interaction-945f55ea394bbf65ba27b1c42e8ca08db20baf631f6efb27188f30a1cd6f79e1","standard-check-in","standard-check-in#book"]` · `story` `standard-check-in` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post` · `acceptance` `["standard-check-in","standard-check-in#book"]`
- **验收步骤** 提供 `check_in_at` → 提供 `deposit_minor` → 提供 `slot_id` → 执行 `signContractVenueBooking` → 观察 `client-obligation-e04ffdf7f1722e21e9a151b4f033f51c4230ed54d501e8be507601139aa36037`
- **停止条件** `351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **客户端义务** `client-obligation-e04ffdf7f1722e21e9a151b4f033f51c4230ed54d501e8be507601139aa36037` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `signContractVenueBooking` · `real-client` · 预期 `{"fields":{"check_in_at":"2026-09-06T09:00:00Z","deposit_minor":80000,"slot_id":"slot-main-6"},"forbidden":["hold_id","id","signed_at"]}` · 来源 HTTP 义务 `standard-check-in/standard-check-in%23book/status`
- **待确认** `check_in_at`、`deposit_minor`、`hold_id`、`id`、`signed_at`、`slot_id` 的界面展示要求尚未声明。

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-b4ad35779a7444dddf4cec51b23f540faa7dfd3bf4c1fa093ab77b5f09990823"></a>

### signContractVenueBooking

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

- **交互** `interaction-b4ad35779a7444dddf4cec51b23f540faa7dfd3bf4c1fa093ab77b5f09990823`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **关联任务** [`implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e`](tasks.md#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e) · [`implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a`](tasks.md#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a) · [`implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262`](tasks.md#implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262)
- **关联操作** `signContractVenueBooking`
- **来源** `story` `late-cancel-within-24h` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post`
- **输入责任** `slot_id` · `user` · `id` · 可写 · 必填
- **输入责任** `check_in_at` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `deposit_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **输入责任** `hold_id` · `service` · `id` · 禁填 · 选填 · service-value
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.signed_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.slot_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.check_in_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.deposit_minor` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.hold_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-b4ad35779a7444dddf4cec51b23f540faa7dfd3bf4c1fa093ab77b5f09990823--86e37c3bddefad9e487e1b39018f5ef4d6578008d1fe646a39c3d3c784a8a41a"></a>

#### `late-cancel-within-24h` / `late-cancel-within-24h#prior-book`

- **故事步骤** `late-cancel-within-24h` · `prior-book`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `signContractVenueBooking` · `POST /venue-bookings` · `#/paths/~1venue-bookings/post`
- **用例请求值** `check_in_at` = `"2026-09-02T09:00:00Z"` · `deposit_minor` = `80000` · `slot_id` = `"slot-prior-2"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:request-cancellation` · `ev:request-check-in`
- **响应中不可用的关系** `ev:request-deposit`
- **详情读取** `readContractVenueBooking` · `GET /venue-bookings/{contractId}` · `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["check_in_at"]` = `"2026-09-02T09:00:00Z"` · `caller` · `$["deposit_minor"]` = `80000` · `caller` · `$["hold_id"]` = `"hold-prior-2"` · `service-value` · `$["id"]` = `"late-cancel-within-24h-prior-book"` · `service-id` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `service-time` · `$["slot_id"]` = `"slot-prior-2"` · `caller`
- **HTTP 义务** `late-cancel-within-24h/late-cancel-within-24h%23prior-book/identity` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/json-equal/%24%5B%22check_in_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/json-equal/%24%5B%22deposit_minor%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/json-equal/%24%5B%22hold_id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/json-equal/%24%5B%22id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/json-equal/%24%5B%22signed_at%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/json-equal/%24%5B%22slot_id%22%5D` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/link/collection` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/link/curies` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/link/ev%3Arequest-cancellation` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/link/ev%3Arequest-check-in` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/link/ev%3Arequest-deposit` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/link/self` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/location` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/schema` · `late-cancel-within-24h/late-cancel-within-24h%23prior-book/status`
- **客户端验收场景** `["interaction-b4ad35779a7444dddf4cec51b23f540faa7dfd3bf4c1fa093ab77b5f09990823","late-cancel-within-24h","late-cancel-within-24h#prior-book"]` · `story` `late-cancel-within-24h` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post` · `acceptance` `["late-cancel-within-24h","late-cancel-within-24h#prior-book"]`
- **验收步骤** 提供 `check_in_at` → 提供 `deposit_minor` → 提供 `slot_id` → 执行 `signContractVenueBooking` → 观察 `client-obligation-c64532632fecf473061019cb5fc49383c2d5eb1304a80b58100a30185e65ebfd`
- **停止条件** `351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **客户端义务** `client-obligation-c64532632fecf473061019cb5fc49383c2d5eb1304a80b58100a30185e65ebfd` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `signContractVenueBooking` · `real-client` · 预期 `{"fields":{"check_in_at":"2026-09-02T09:00:00Z","deposit_minor":80000,"slot_id":"slot-prior-2"},"forbidden":["hold_id","id","signed_at"]}` · 来源 HTTP 义务 `late-cancel-within-24h/late-cancel-within-24h%23prior-book/status`
- **待确认** `check_in_at`、`deposit_minor`、`hold_id`、`id`、`signed_at`、`slot_id` 的界面展示要求尚未声明。

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-baa57d5d9897a9a82618a2ed34ecffdf8100eea84b82c8261eac247922b1d87e"></a>

### signContractVenueBooking

预订人签署合同，库存分配器锁定场地档期，押金为 800 元。

- **交互** `interaction-baa57d5d9897a9a82618a2ed34ecffdf8100eea84b82c8261eac247922b1d87e`
- **角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **关联任务** [`implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e`](tasks.md#implementation-task-67c720e2857ad0e45f34b7211ca1a60f3fe25aef05a1174d6eded6da7f151f2e) · [`implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a`](tasks.md#implementation-task-76f0ece7e4bf45199482c37c319e2cc3d0f9ea4f557000ef21fd9513b573201a) · [`implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262`](tasks.md#implementation-task-c063855ef072717417f8f8565fa628299a5b6d851798292d81a6b83eb5919262)
- **关联操作** `signContractVenueBooking`
- **来源** `story` `no-show` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post`
- **输入责任** `slot_id` · `user` · `id` · 可写 · 必填
- **输入责任** `check_in_at` · `user` · `timestamp` · 可写 · 必填
- **输入责任** `deposit_minor` · `user` · `int` · 可写 · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **输入责任** `hold_id` · `service` · `id` · 禁填 · 选填 · service-value
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.signed_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.slot_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.check_in_at` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.deposit_minor` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **结果** `accepted` · `351bebaa-63ad-53cb-a866-66e24ea3bcd4.hold_id` · 来源 `service` · 详情读取 `route.read.351bebaa-63ad-53cb-a866-66e24ea3bcd4`

<a id="cap-write-sign-351bebaa-63ad-53cb-a866-66e24-8d5bd59170cc22ed9440175d5a30187a7dcf524a69f9fced1b60661f9d819c73--interaction-baa57d5d9897a9a82618a2ed34ecffdf8100eea84b82c8261eac247922b1d87e--8ad227e06cba0b9dd239e89cc43a1c03d0eb0a6b6cf6b62c62a38ae4afd99d4b"></a>

#### `no-show` / `no-show#book`

- **故事步骤** `no-show` · `book`
- **执行角色** `03c3b18c-5024-5299-a35a-e9b0d740ee33`
- **入口操作** `signContractVenueBooking` · `POST /venue-bookings` · `#/paths/~1venue-bookings/post`
- **用例请求值** `check_in_at` = `"2026-09-06T09:00:00Z"` · `deposit_minor` = `80000` · `slot_id` = `"slot-main-6"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:request-cancellation` · `ev:request-check-in`
- **响应中不可用的关系** `ev:request-deposit`
- **详情读取** `readContractVenueBooking` · `GET /venue-bookings/{contractId}` · `#/paths/~1venue-bookings~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["check_in_at"]` = `"2026-09-06T09:00:00Z"` · `caller` · `$["deposit_minor"]` = `80000` · `caller` · `$["hold_id"]` = `"hold-main-6"` · `service-value` · `$["id"]` = `"no-show-book"` · `service-id` · `$["signed_at"]` = `"2026-09-01T09:00:00Z"` · `service-time` · `$["slot_id"]` = `"slot-main-6"` · `caller`
- **HTTP 义务** `no-show/no-show%23book/identity` · `no-show/no-show%23book/json-equal/%24%5B%22check_in_at%22%5D` · `no-show/no-show%23book/json-equal/%24%5B%22deposit_minor%22%5D` · `no-show/no-show%23book/json-equal/%24%5B%22hold_id%22%5D` · `no-show/no-show%23book/json-equal/%24%5B%22id%22%5D` · `no-show/no-show%23book/json-equal/%24%5B%22signed_at%22%5D` · `no-show/no-show%23book/json-equal/%24%5B%22slot_id%22%5D` · `no-show/no-show%23book/link/collection` · `no-show/no-show%23book/link/curies` · `no-show/no-show%23book/link/ev%3Arequest-cancellation` · `no-show/no-show%23book/link/ev%3Arequest-check-in` · `no-show/no-show%23book/link/ev%3Arequest-deposit` · `no-show/no-show%23book/link/self` · `no-show/no-show%23book/location` · `no-show/no-show%23book/schema` · `no-show/no-show%23book/status`
- **客户端验收场景** `["interaction-baa57d5d9897a9a82618a2ed34ecffdf8100eea84b82c8261eac247922b1d87e","no-show","no-show#book"]` · `story` `no-show` `#/steps/0` · `implementation` `route.sign.351bebaa-63ad-53cb-a866-66e24ea3bcd4` `#/paths/~1venue-bookings/post` · `acceptance` `["no-show","no-show#book"]`
- **验收步骤** 提供 `check_in_at` → 提供 `deposit_minor` → 提供 `slot_id` → 执行 `signContractVenueBooking` → 观察 `client-obligation-4f3e34bb4f7e3ffcd5a4433c71a040cad8ceaf6d1acbf0dad5511afe03c926ed`
- **停止条件** `351bebaa-63ad-53cb-a866-66e24ea3bcd4`
- **客户端义务** `client-obligation-4f3e34bb4f7e3ffcd5a4433c71a040cad8ceaf6d1acbf0dad5511afe03c926ed` · `03c3b18c-5024-5299-a35a-e9b0d740ee33` · `after-action` · `request` · `signContractVenueBooking` · `real-client` · 预期 `{"fields":{"check_in_at":"2026-09-06T09:00:00Z","deposit_minor":80000,"slot_id":"slot-main-6"},"forbidden":["hold_id","id","signed_at"]}` · 来源 HTTP 义务 `no-show/no-show%23book/status`
- **待确认** `check_in_at`、`deposit_minor`、`hold_id`、`id`、`signed_at`、`slot_id` 的界面展示要求尚未声明。

## 待确认与未编译

- `unsupported` Service discovery has no separate domain implementation.（`api.root`、`getApiRoot`）
- `missing-observation` No authored client observation for listContractVenueBooking.（`cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3`、`interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-1"]`、`["interaction-41eb502ac45fc8c9bdeedd3be768ff895224142302a28be76c0d64a8991a1a33","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-1"]`）
- `missing-observation` No authored client observation for listContractVenueBooking.（`cap-read-route-list-351bebaa-63ad-53cb-a866--776db336f6987fa7d0fe34f019c0226d4009831df51bcd494447cb5ad6dee8e3`、`interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-2"]`、`["interaction-53327886cf03d3b8f66e2aa52f4f366d688af286d0a14506419e53baf7bc2518","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-2"]`）
- `missing-observation` No authored client observation for readRequestCheckIn.（`cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93`、`interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-8"]`、`["interaction-0928d384e260fd051c583db980522cf5d3cfc39a282b9a82ae9d60908375c8cb","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-8"]`）
- `missing-observation` No authored client observation for readRequestCheckIn.（`cap-read-route-read-09524520-f28d-5838-a312--94978eb2e3b52532a6f7c4cadd45a8a971f9c7e75c2c94c61dc3100f9544cc93`、`interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-7"]`、`["interaction-a1e66cef73dd38ab880f608813adf4707c44e3a0aae59529f12b9ce1dbb36bdd","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-7"]`）
- `missing-observation` No authored client observation for readContractVenueBooking.（`cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7`、`interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-15"]`、`["interaction-8cf635d653335f2ee31666101346e2f0e328603feb13c2e93c9c931a3a3db9ed","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-15"]`）
- `missing-observation` No authored client observation for readContractVenueBooking.（`cap-read-route-read-351bebaa-63ad-53cb-a866--809554755f9d1e54f4130d42089ccc823d0849b7caf142f2b87af09b970605e7`、`interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-16"]`、`["interaction-c84fe3effa1197c67f9d17f8b170b09ca8f46924e1c50cd97d2fcd1ef80b382f","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-16"]`）
- `missing-observation` No authored client observation for readRequestUpgrade.（`cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110`、`interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-8"]`、`["interaction-22c5777017c971c0dea0c2b6ba4d70a7b2c522fd4d8ec9fec994a06ccc682edd","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-8"]`）
- `missing-observation` No authored client observation for readRequestUpgrade.（`cap-read-route-read-3bef52ba-7b96-5810-a845--926e7ade65129c1c98a0bcb08279bab76c03d014f9e5bf6a83b642bc2e8eb110`、`interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-7"]`、`["interaction-44155c266e4fbb77f38a8986961a8a102c48987234c631517c47475a0f38d76c","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-7"]`）
- `missing-observation` No authored client observation for readRequestDeposit.（`cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e`、`interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-20"]`、`["interaction-a1f3bad5fccbde7fdb4aadd672bb7b81e1d3787403406288298e211b6437eeb9","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-20"]`）
- `missing-observation` No authored client observation for readRequestDeposit.（`cap-read-route-read-4a753228-c420-5c82-af74--72667cec6fff6828d265d917b691531ace6f4ae0e8c92633a7d83d2f53e35e2e`、`interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-19"]`、`["interaction-c41decfba8bdccf72901ffadf984cc8e3113e92f5dc09824e3dd9625108496ae","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-19"]`）
- `missing-observation` No authored client observation for readRequestCancellation.（`cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6`、`interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-18"]`、`["interaction-25a1a16313f603c3cb57cefb3758c3d2f27d2b000d0cfec0af0487f09ecc0ae7","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-18"]`）
- `missing-observation` No authored client observation for readRequestCancellation.（`cap-read-route-read-57a65853-3b10-507d-ae3f--0f002713ce04ad5bf8e0c1c2c94336358f822c247ded5ff54b0a198b0575a6b6`、`interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-17"]`、`["interaction-e3403f4682dc2971b9aa508aecc02babffbade674b63d2ec81a9db1bf461b994","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-17"]`）
- `missing-observation` No authored client observation for readConfirmationUpgrade.（`cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3`、`interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-6"]`、`["interaction-b982a9439ddced11458ab32a3252310b4987d0c94dd975e7f85d1237100cf81d","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-6"]`）
- `missing-observation` No authored client observation for readConfirmationUpgrade.（`cap-read-route-read-5d224393-6b0e-5799-a83e--de09db386a96706e44855dda0be436d68fe26580ed72d022f48dcbdb3c6316a3`、`interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-5"]`、`["interaction-e128594304a71472e472799d87e553e1d89f520e38a0e908014f9593352026db","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-5"]`）
- `missing-observation` No authored client observation for readConfirmationCheckIn.（`cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce`、`interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-5"]`、`["interaction-10e8b770e94a2cb1a0b047d002ec0c593acba568b0a4bda3d16c217b30a1ee67","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-5"]`）
- `missing-observation` No authored client observation for readConfirmationCheckIn.（`cap-read-route-read-a5a471d1-9e7f-525e-a026--8bb358a58d2f6151030f6f2c460bde6c5cdc4c802650fe481a8e08dbd7e377ce`、`interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-6"]`、`["interaction-8e19d85dbb9b3604df4844202557f9447d2b704a9ed35c009a27778c6045aa14","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-6"]`）
- `missing-observation` No authored client observation for readConfirmationCancellation.（`cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3`、`interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-11"]`、`["interaction-4101acf0c15abfb942e5874c0183993af2fc4beef6ea914000fcf6f844a68661","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-11"]`）
- `missing-observation` No authored client observation for readConfirmationCancellation.（`cap-read-route-read-a6ba7b1e-4ca9-592c-a257--683ac395ab2a3a3a1f3d73f08af7378c051a2caebde453210e7ce8d9387b88d3`、`interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-12"]`、`["interaction-93b0de754b4fb7021fbbf668647a4a62c0099ec1e865dfab56bd28d7a04d8f6e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-12"]`）
- `missing-observation` No authored client observation for readConfirmationDeposit.（`cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff`、`interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-14"]`、`["interaction-40aa9efb4ab3f50e4b07ad208ed81fab76236ffad4844864ab6ff46ee4dc792e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-14"]`）
- `missing-observation` No authored client observation for readConfirmationDeposit.（`cap-read-route-read-a8da6f79-008f-503c-a084--8b60cc2b08d39c93a1ef8d93f26d05ef91c5d7bdfac990d75fc784dffd845aff`、`interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-13"]`、`["interaction-eef1aa55a7f430449a1a056b420a0685717c693b92521b9b04953d167d319c82","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-13"]`）
- `missing-observation` No authored client observation for read-from-request.check-inConfirmationCheckIn.（`cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b`、`interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-3"]`、`["interaction-5e24d6d78ae465f5bea3a96f6e884238e8f9e564462b99937d5b0e7220119e78","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-3"]`）
- `missing-observation` No authored client observation for read-from-request.check-inConfirmationCheckIn.（`cap-read-route-read-from-09524520-f28d-5838--a7397e7b2a22a20979ea7102ac156b37ceb536cdf93bf622724555be85dafe7b`、`interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-4"]`、`["interaction-afc9cf25a1bbb70ab6647e9b426824c72f1ae2e0eb45694669f6b446946c2b0f","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-4"]`）
- `missing-observation` No authored client observation for read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade.（`cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609`、`interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-2"]`、`["interaction-0aa1aea047a445a9830322ea06fedbdf08f496e0eacf2ee23e30c995bd9031f0","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-2"]`）
- `missing-observation` No authored client observation for read-from-request.check-in-relation.request.upgrade-request.check-inRequestUpgrade.（`cap-read-route-read-from-09524520-f28d-5838--f360d65fa5a3c560f28d72afe701794498e35a786e7db12f821a1fc686e2e609`、`interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-1"]`、`["interaction-93db0b788e7fac51639ddb445f134ebc91fece336a03c874531ea69fac648370","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-1"]`）
- `missing-observation` No authored client observation for read-from-contract.venue-bookingRequestDeposit.（`cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371`、`interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-6"]`、`["interaction-5632b73f3f69121e539f6ea067edc06ab08baa1f34cf53b0b4d6f485ab9489a6","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-6"]`）
- `missing-observation` No authored client observation for read-from-contract.venue-bookingRequestDeposit.（`cap-read-route-read-from-351bebaa-63ad-53cb--859b2fb13220feb9171eea2e506d4877c3bbac61311e2940e72f9e9454862371`、`interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-5"]`、`["interaction-bc04db9136c645ab0cf1ebbc1693bb4b436a0795773c3efad8982bd049e17f8d","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-5"]`）
- `missing-observation` No authored client observation for read-from-contract.venue-bookingRequestCheckIn.（`cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4`、`interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-2"]`、`["interaction-51ab8d46b72c4efcf4e5fe28ed79f1cac87d00f33ba2a900b37f616764f143b1","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-2"]`）
- `missing-observation` No authored client observation for read-from-contract.venue-bookingRequestCheckIn.（`cap-read-route-read-from-351bebaa-63ad-53cb--cef8d8fe22152ff9bdc0adc66c0c0110819c2eb1a243b508cec23d5e6d1f64c4`、`interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a`、`["read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-1"]`、`["interaction-6cf8707ce2bd96fa3fb09dde7fad000635928e25505b816bbc0e527b08d0ed4a","read.context-venue-booking-50df38d5e080","read.context-venue-booking-50df38d5e080#get-1"]`）
- `missing-observation` No authored client observation for read-from-contract.venue-bookingRequestCancellation.（`cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85`、`interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-4"]`、`["interaction-141cb60ba0bbad352dcbeaf6de26ecf4c322010ccfc838fe11aeaddb1c4bd9db","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-4"]`）
- `missing-observation` No authored client observation for read-from-contract.venue-bookingRequestCancellation.（`cap-read-route-read-from-351bebaa-63ad-53cb--e988e2de745718735d0a74479d1c4d82e53bbeeb897f3bd6c6ba493e232fbc85`、`interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-3"]`、`["interaction-3a34b4e26b5be6e1f9d7c891111c40eb2e58db730d806ee762ccbba30bc2c68e","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-3"]`）
- `missing-observation` No authored client observation for read-from-request.upgradeConfirmationUpgrade.（`cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2`、`interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-3"]`、`["interaction-762c0be9fa5de1bce925b039c2813bdc878fa63eef3ab017e5c2f5383f392337","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-3"]`）
- `missing-observation` No authored client observation for read-from-request.upgradeConfirmationUpgrade.（`cap-read-route-read-from-3bef52ba-7b96-5810--2d70df840e8bbcd5a95953b4b9cd327fe7a9c42b4b9380b337f14b5639c930b2`、`interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16`、`["read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-4"]`、`["interaction-c9f5dc23a04ad5bd3779a391ec72c7274dbbcfe0aac83614302d8a13ba3c9a16","read.context-venue-booking-03a4890bf08c","read.context-venue-booking-03a4890bf08c#get-4"]`）
- `missing-observation` No authored client observation for read-from-request.depositConfirmationDeposit.（`cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc`、`interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-9"]`、`["interaction-105e422df5fd86f177eaecccaa4f751236139122c0820f578cbcb4234c132cab","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-9"]`）
- `missing-observation` No authored client observation for read-from-request.depositConfirmationDeposit.（`cap-read-route-read-from-4a753228-c420-5c82--0d0b73e658683b1dc92a08bb1284fec781b51f8852e5060e277e314a471fe1cc`、`interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-10"]`、`["interaction-21d269b39fd969815a5fc1d3e7529432b619819761f18f57e7a70d7a99bf6503","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-10"]`）
- `missing-observation` No authored client observation for read-from-request.cancellationConfirmationCancellation.（`cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774`、`interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-8"]`、`["interaction-04f20b05576af7f171545ed44fd37b8ff4d8d1ad3b1663f4d0b0254383a5c882","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-8"]`）
- `missing-observation` No authored client observation for read-from-request.cancellationConfirmationCancellation.（`cap-read-route-read-from-57a65853-3b10-507d--7afacf27b697fd5ffaf8a3f90023a1ff02a96d15dfc7c32d27f038067844b774`、`interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a`、`["read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-7"]`、`["interaction-73684ba7e52fb06cff24fd3b90d622f19cd87cfde515b7358e90f72fe1e4ce4a","read.context-venue-booking-e5a0cd4bef2f","read.context-venue-booking-e5a0cd4bef2f#get-7"]`）
