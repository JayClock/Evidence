# 客户端交互

[研发任务](tasks.md) · [客户端验收](../../acceptance/interaction-acceptance.json) · [客户端绑定模板](../../acceptance/client-binding.example.json)

<a id="cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26"></a>

## 读取资源集合

能力卡 [`cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26`](slices/cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26.json)

<a id="cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26--interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623"></a>

### listConfirmationUserStory

读取资源集合

- **交互** `interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#search` · `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-81e6987be09c2d0fa11aa8e817f18fb34dab7764ca53b1b8f8424b4f0975f15b`](tasks.md#implementation-task-81e6987be09c2d0fa11aa8e817f18fb34dab7764ca53b1b8f8424b4f0975f15b) · [`implementation-task-d5da8ab67f2d90c4b34cfa154c9ecfe576cc2911c0afca896789f21997b49a9b`](tasks.md#implementation-task-d5da8ab67f2d90c4b34cfa154c9ecfe576cc2911c0afca896789f21997b49a9b) · [`implementation-task-32076d34d903c90dc3e40b266f4c2fdcecc99b1c2bae5a85e0d94cf61ff0d3db`](tasks.md#implementation-task-32076d34d903c90dc3e40b266f4c2fdcecc99b1c2bae5a85e0d94cf61ff0d3db)
- **关联操作** `listConfirmationUserStory`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/0` · `implementation` `route.list.4bd11717-b411-5def-9ecf-edaeb99ebafe` `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/get`
- **任务缺口** `missing-source` No authored client observation for listConfirmationUserStory.（`cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26`、`interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-1"]`、`["interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-1"]`） · `missing-source` No authored client observation for listConfirmationUserStory.（`cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26`、`interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-2"]`、`["interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-2"]`）
- **任务缺口** `missing-source` No authored client observation for listConfirmationUserStory.（`cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26`、`interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-1"]`、`["interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-1"]`） · `missing-source` No authored client observation for listConfirmationUserStory.（`cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26`、`interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-2"]`、`["interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-2"]`）
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.id` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.confirmed_at` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.story_key` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.backlog_id` · 来源 `service`

<a id="cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26--interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623--8bad631b705e12f0f54246ab7634720f0eb7a29febae611cca75aac2744f80aa"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-1`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-1`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `listConfirmationUserStory` · `GET /sprint-plans/{contractId}/user-stories` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/get`
- **场景前置** `complete-sprint-stories#search` · `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-1/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-1/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26--interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace"></a>

### listConfirmationUserStory

读取资源集合

- **交互** `interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#search` · `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-81e6987be09c2d0fa11aa8e817f18fb34dab7764ca53b1b8f8424b4f0975f15b`](tasks.md#implementation-task-81e6987be09c2d0fa11aa8e817f18fb34dab7764ca53b1b8f8424b4f0975f15b) · [`implementation-task-d5da8ab67f2d90c4b34cfa154c9ecfe576cc2911c0afca896789f21997b49a9b`](tasks.md#implementation-task-d5da8ab67f2d90c4b34cfa154c9ecfe576cc2911c0afca896789f21997b49a9b) · [`implementation-task-32076d34d903c90dc3e40b266f4c2fdcecc99b1c2bae5a85e0d94cf61ff0d3db`](tasks.md#implementation-task-32076d34d903c90dc3e40b266f4c2fdcecc99b1c2bae5a85e0d94cf61ff0d3db)
- **关联操作** `listConfirmationUserStory`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/1` · `implementation` `route.list.4bd11717-b411-5def-9ecf-edaeb99ebafe` `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/get`
- **任务缺口** `missing-source` No authored client observation for listConfirmationUserStory.（`cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26`、`interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-1"]`、`["interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-1"]`） · `missing-source` No authored client observation for listConfirmationUserStory.（`cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26`、`interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-2"]`、`["interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-2"]`）
- **任务缺口** `missing-source` No authored client observation for listConfirmationUserStory.（`cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26`、`interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-1"]`、`["interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-1"]`） · `missing-source` No authored client observation for listConfirmationUserStory.（`cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26`、`interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-2"]`、`["interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-2"]`）
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.id` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.confirmed_at` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.story_key` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.backlog_id` · 来源 `service`

<a id="cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26--interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace--4b739f49ef396496d98d17d69bb3540f107dc7bf353648b7df905dbe40f22f85"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-2`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-2`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `listConfirmationUserStory` · `GET /sprint-plans/{contractId}/user-stories` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/get`
- **场景前置** `complete-sprint-stories#search` · `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-2/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-2/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e"></a>

## 迭代计划列表

能力卡 [`cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e`](slices/cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e.json)

<a id="cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e--interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89"></a>

### listContractSprintPlan

迭代计划列表

- **交互** `interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-cf37f530ef99b85d2ad15bd62ad67b54a85996abb66c1e5b5339cc6baeda21e9`](tasks.md#implementation-task-cf37f530ef99b85d2ad15bd62ad67b54a85996abb66c1e5b5339cc6baeda21e9) · [`implementation-task-1e7e0a5eed16740275d32261e1fb37a9ab9af95f90635dfb5c59cbf4542606d1`](tasks.md#implementation-task-1e7e0a5eed16740275d32261e1fb37a9ab9af95f90635dfb5c59cbf4542606d1) · [`implementation-task-ea1538a9a7ae176ab7427f116a37549ab36c3e493910d50381f89f571403a66e`](tasks.md#implementation-task-ea1538a9a7ae176ab7427f116a37549ab36c3e493910d50381f89f571403a66e)
- **关联操作** `listContractSprintPlan`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/3` · `implementation` `route.list.add8c65a-297f-5e90-9c89-b9ee9a2df439` `#/paths/~1sprint-plans/get`
- **任务缺口** `missing-source` No authored client observation for listContractSprintPlan.（`cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e`、`interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-4"]`、`["interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-4"]`） · `missing-source` No authored client observation for listContractSprintPlan.（`cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e`、`interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-3"]`、`["interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-3"]`）
- **任务缺口** `missing-source` No authored client observation for listContractSprintPlan.（`cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e`、`interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-4"]`、`["interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-4"]`） · `missing-source` No authored client observation for listContractSprintPlan.（`cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e`、`interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-3"]`、`["interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-3"]`）
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439` · 来源 `service`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.id` · 来源 `service`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.signed_at` · 来源 `service`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.sprint_code` · 来源 `service`

<a id="cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e--interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89--a20d2c51cb549da6f222c8f62d88dbec2b69850b606e75a037b26a1d098074f8"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-4`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-4`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `listContractSprintPlan` · `GET /sprint-plans` · `#/paths/~1sprint-plans/get`
- **场景前置** `complete-sprint-stories#plan`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-4/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-4/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e--interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143"></a>

### listContractSprintPlan

迭代计划列表

- **交互** `interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-cf37f530ef99b85d2ad15bd62ad67b54a85996abb66c1e5b5339cc6baeda21e9`](tasks.md#implementation-task-cf37f530ef99b85d2ad15bd62ad67b54a85996abb66c1e5b5339cc6baeda21e9) · [`implementation-task-1e7e0a5eed16740275d32261e1fb37a9ab9af95f90635dfb5c59cbf4542606d1`](tasks.md#implementation-task-1e7e0a5eed16740275d32261e1fb37a9ab9af95f90635dfb5c59cbf4542606d1) · [`implementation-task-ea1538a9a7ae176ab7427f116a37549ab36c3e493910d50381f89f571403a66e`](tasks.md#implementation-task-ea1538a9a7ae176ab7427f116a37549ab36c3e493910d50381f89f571403a66e)
- **关联操作** `listContractSprintPlan`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/2` · `implementation` `route.list.add8c65a-297f-5e90-9c89-b9ee9a2df439` `#/paths/~1sprint-plans/get`
- **任务缺口** `missing-source` No authored client observation for listContractSprintPlan.（`cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e`、`interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-4"]`、`["interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-4"]`） · `missing-source` No authored client observation for listContractSprintPlan.（`cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e`、`interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-3"]`、`["interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-3"]`）
- **任务缺口** `missing-source` No authored client observation for listContractSprintPlan.（`cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e`、`interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-4"]`、`["interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-4"]`） · `missing-source` No authored client observation for listContractSprintPlan.（`cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e`、`interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-3"]`、`["interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-3"]`）
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439` · 来源 `service`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.id` · 来源 `service`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.signed_at` · 来源 `service`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.sprint_code` · 来源 `service`

<a id="cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e--interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143--ecfdfa0cd8d27baebd652936f8dff072098b4336772c51ff9e2db95aced7d696"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-3`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-3`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `listContractSprintPlan` · `GET /sprint-plans` · `#/paths/~1sprint-plans/get`
- **场景前置** `complete-sprint-stories#plan`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-3/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-3/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd`](slices/cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd.json)

<a id="cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd--interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0"></a>

### readConfirmationUserStory

读取资源详情

- **交互** `interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#search`
- **关联任务** [`implementation-task-34c1b9a708aacfff594f94cbe76316517217f726c1d7c7e9bfa1fd021ad6e2bc`](tasks.md#implementation-task-34c1b9a708aacfff594f94cbe76316517217f726c1d7c7e9bfa1fd021ad6e2bc) · [`implementation-task-5b2e8ac0748476dec6fd81854d542c0ece4d239d9758fd173d41479232048947`](tasks.md#implementation-task-5b2e8ac0748476dec6fd81854d542c0ece4d239d9758fd173d41479232048947) · [`implementation-task-e8ba081a1f115b471dca937a4575a2efbcd2ef7deffbdfd422bc316af9de3ccd`](tasks.md#implementation-task-e8ba081a1f115b471dca937a4575a2efbcd2ef7deffbdfd422bc316af9de3ccd)
- **关联操作** `readConfirmationUserStory`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/16` · `implementation` `route.read.4bd11717-b411-5def-9ecf-edaeb99ebafe` `#/paths/~1user-stories~1%7BuserStoryId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationUserStory.（`cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd`、`interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-17"]`、`["interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-17"]`） · `missing-source` No authored client observation for readConfirmationUserStory.（`cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd`、`interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-18"]`、`["interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-18"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationUserStory.（`cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd`、`interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-17"]`、`["interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-17"]`） · `missing-source` No authored client observation for readConfirmationUserStory.（`cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd`、`interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-18"]`、`["interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-18"]`）
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.id` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.confirmed_at` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.story_key` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.backlog_id` · 来源 `service`

<a id="cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd--interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0--c9092b0d9726b091b6511ebf33966084c97139a990278340a4d8749f71c56a21"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-17`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-17`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `readConfirmationUserStory` · `GET /user-stories/{userStoryId}` · `#/paths/~1user-stories~1%7BuserStoryId%7D/get`
- **场景前置** `complete-sprint-stories#search`
- **资源绑定** `userStoryId` 来自 `read_4_userStoryId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-17/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-17/schema` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-17/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd--interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4"></a>

### readConfirmationUserStory

读取资源详情

- **交互** `interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#search`
- **关联任务** [`implementation-task-34c1b9a708aacfff594f94cbe76316517217f726c1d7c7e9bfa1fd021ad6e2bc`](tasks.md#implementation-task-34c1b9a708aacfff594f94cbe76316517217f726c1d7c7e9bfa1fd021ad6e2bc) · [`implementation-task-5b2e8ac0748476dec6fd81854d542c0ece4d239d9758fd173d41479232048947`](tasks.md#implementation-task-5b2e8ac0748476dec6fd81854d542c0ece4d239d9758fd173d41479232048947) · [`implementation-task-e8ba081a1f115b471dca937a4575a2efbcd2ef7deffbdfd422bc316af9de3ccd`](tasks.md#implementation-task-e8ba081a1f115b471dca937a4575a2efbcd2ef7deffbdfd422bc316af9de3ccd)
- **关联操作** `readConfirmationUserStory`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/17` · `implementation` `route.read.4bd11717-b411-5def-9ecf-edaeb99ebafe` `#/paths/~1user-stories~1%7BuserStoryId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationUserStory.（`cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd`、`interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-17"]`、`["interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-17"]`） · `missing-source` No authored client observation for readConfirmationUserStory.（`cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd`、`interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-18"]`、`["interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-18"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationUserStory.（`cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd`、`interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-17"]`、`["interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-17"]`） · `missing-source` No authored client observation for readConfirmationUserStory.（`cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd`、`interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-18"]`、`["interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-18"]`）
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.id` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.confirmed_at` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.story_key` · 来源 `service`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.backlog_id` · 来源 `service`

<a id="cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd--interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4--8ee6a5ccaf6f08ab61438c148071cd73a10c280316aa3f6204369c8eda388288"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-18`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-18`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `readConfirmationUserStory` · `GET /user-stories/{userStoryId}` · `#/paths/~1user-stories~1%7BuserStoryId%7D/get`
- **场景前置** `complete-sprint-stories#search`
- **资源绑定** `userStoryId` 来自 `read_4_userStoryId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-18/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-18/schema` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-18/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32`](slices/cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32.json)

<a id="cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32--interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03"></a>

### readConfirmationSprintReview

读取资源详情

- **交互** `interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#accepted`
- **关联任务** [`implementation-task-73e7021975f8b6b42acd000677885ae8e088039693b2cb6efe5b1cb965620d4b`](tasks.md#implementation-task-73e7021975f8b6b42acd000677885ae8e088039693b2cb6efe5b1cb965620d4b) · [`implementation-task-521b3ed2262f184fca9a8134e0a1f260ff1c95538c45a0b38192e9055d90dd66`](tasks.md#implementation-task-521b3ed2262f184fca9a8134e0a1f260ff1c95538c45a0b38192e9055d90dd66) · [`implementation-task-2ccacc0517426fee354cee19f7d1f1aa443323fedeca2d6c4f9e30c631a4cbec`](tasks.md#implementation-task-2ccacc0517426fee354cee19f7d1f1aa443323fedeca2d6c4f9e30c631a4cbec)
- **关联操作** `readConfirmationSprintReview`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/14` · `implementation` `route.read.5e4ad518-150f-5d1b-a9d7-4b40b596b95f` `#/paths/~1sprint-review-confirmations~1%7BsprintReviewConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationSprintReview.（`cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32`、`interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-15"]`、`["interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-15"]`） · `missing-source` No authored client observation for readConfirmationSprintReview.（`cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32`、`interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-16"]`、`["interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-16"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationSprintReview.（`cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32`、`interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-15"]`、`["interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-15"]`） · `missing-source` No authored client observation for readConfirmationSprintReview.（`cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32`、`interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-16"]`、`["interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-16"]`）
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f` · 来源 `service`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.id` · 来源 `service`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.confirmed_at` · 来源 `service`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.accepted_count` · 来源 `service`

<a id="cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32--interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03--c0bf599fea037574aad4bb5db28c43b04af3d39afb8dd87960a46282ce3b7b04"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-15`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-15`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `readConfirmationSprintReview` · `GET /sprint-review-confirmations/{sprintReviewConfirmationId}` · `#/paths/~1sprint-review-confirmations~1%7BsprintReviewConfirmationId%7D/get`
- **场景前置** `complete-sprint-stories#accepted`
- **资源绑定** `sprintReviewConfirmationId` 来自 `read_9_sprintReviewConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-15/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-15/schema` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-15/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32--interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647"></a>

### readConfirmationSprintReview

读取资源详情

- **交互** `interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#accepted`
- **关联任务** [`implementation-task-73e7021975f8b6b42acd000677885ae8e088039693b2cb6efe5b1cb965620d4b`](tasks.md#implementation-task-73e7021975f8b6b42acd000677885ae8e088039693b2cb6efe5b1cb965620d4b) · [`implementation-task-521b3ed2262f184fca9a8134e0a1f260ff1c95538c45a0b38192e9055d90dd66`](tasks.md#implementation-task-521b3ed2262f184fca9a8134e0a1f260ff1c95538c45a0b38192e9055d90dd66) · [`implementation-task-2ccacc0517426fee354cee19f7d1f1aa443323fedeca2d6c4f9e30c631a4cbec`](tasks.md#implementation-task-2ccacc0517426fee354cee19f7d1f1aa443323fedeca2d6c4f9e30c631a4cbec)
- **关联操作** `readConfirmationSprintReview`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/15` · `implementation` `route.read.5e4ad518-150f-5d1b-a9d7-4b40b596b95f` `#/paths/~1sprint-review-confirmations~1%7BsprintReviewConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationSprintReview.（`cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32`、`interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-15"]`、`["interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-15"]`） · `missing-source` No authored client observation for readConfirmationSprintReview.（`cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32`、`interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-16"]`、`["interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-16"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationSprintReview.（`cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32`、`interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-15"]`、`["interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-15"]`） · `missing-source` No authored client observation for readConfirmationSprintReview.（`cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32`、`interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-16"]`、`["interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-16"]`）
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f` · 来源 `service`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.id` · 来源 `service`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.confirmed_at` · 来源 `service`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.accepted_count` · 来源 `service`

<a id="cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32--interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647--87813eb32d7cbe0259464775c5af7ce86ed5c2877a24844cfcab368b0cf8e616"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-16`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-16`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `readConfirmationSprintReview` · `GET /sprint-review-confirmations/{sprintReviewConfirmationId}` · `#/paths/~1sprint-review-confirmations~1%7BsprintReviewConfirmationId%7D/get`
- **场景前置** `complete-sprint-stories#accepted`
- **资源绑定** `sprintReviewConfirmationId` 来自 `read_9_sprintReviewConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-16/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-16/schema` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-16/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8`](slices/cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8.json)

<a id="cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8--interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc"></a>

### readConfirmationBacklog

读取资源详情

- **交互** `interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#committed`
- **关联任务** [`implementation-task-85a2b2bd888fe93d0819798c45fc38b00b207d84eba5c1e2a5d42b174c28f550`](tasks.md#implementation-task-85a2b2bd888fe93d0819798c45fc38b00b207d84eba5c1e2a5d42b174c28f550) · [`implementation-task-031aa2a4edbd95cefbe53a58bb7b51f1f3d5d14c5c6ac72440d476c9bbe67be7`](tasks.md#implementation-task-031aa2a4edbd95cefbe53a58bb7b51f1f3d5d14c5c6ac72440d476c9bbe67be7) · [`implementation-task-23c7059c2a52fee26fc667ab0cb3a992f04491a3485e0c5711a9356acb0e6e90`](tasks.md#implementation-task-23c7059c2a52fee26fc667ab0cb3a992f04491a3485e0c5711a9356acb0e6e90)
- **关联操作** `readConfirmationBacklog`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/13` · `implementation` `route.read.6532d0a5-1f5c-5ff1-b883-99ae4fccd044` `#/paths/~1backlog-confirmations~1%7BbacklogConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationBacklog.（`cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8`、`interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-14"]`、`["interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-14"]`） · `missing-source` No authored client observation for readConfirmationBacklog.（`cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8`、`interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-13"]`、`["interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-13"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationBacklog.（`cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8`、`interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-14"]`、`["interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-14"]`） · `missing-source` No authored client observation for readConfirmationBacklog.（`cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8`、`interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-13"]`、`["interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-13"]`）
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044` · 来源 `service`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.id` · 来源 `service`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.confirmed_at` · 来源 `service`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.request_id` · 来源 `service`

<a id="cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8--interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc--ead735d0ff0184728f04ddf107761b5a23a4cd36fc79175044b818c77b8d3776"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-14`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-14`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `readConfirmationBacklog` · `GET /backlog-confirmations/{backlogConfirmationId}` · `#/paths/~1backlog-confirmations~1%7BbacklogConfirmationId%7D/get`
- **场景前置** `complete-sprint-stories#committed`
- **资源绑定** `backlogConfirmationId` 来自 `read_3_backlogConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-14/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-14/schema` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-14/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8--interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10"></a>

### readConfirmationBacklog

读取资源详情

- **交互** `interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#committed`
- **关联任务** [`implementation-task-85a2b2bd888fe93d0819798c45fc38b00b207d84eba5c1e2a5d42b174c28f550`](tasks.md#implementation-task-85a2b2bd888fe93d0819798c45fc38b00b207d84eba5c1e2a5d42b174c28f550) · [`implementation-task-031aa2a4edbd95cefbe53a58bb7b51f1f3d5d14c5c6ac72440d476c9bbe67be7`](tasks.md#implementation-task-031aa2a4edbd95cefbe53a58bb7b51f1f3d5d14c5c6ac72440d476c9bbe67be7) · [`implementation-task-23c7059c2a52fee26fc667ab0cb3a992f04491a3485e0c5711a9356acb0e6e90`](tasks.md#implementation-task-23c7059c2a52fee26fc667ab0cb3a992f04491a3485e0c5711a9356acb0e6e90)
- **关联操作** `readConfirmationBacklog`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/12` · `implementation` `route.read.6532d0a5-1f5c-5ff1-b883-99ae4fccd044` `#/paths/~1backlog-confirmations~1%7BbacklogConfirmationId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readConfirmationBacklog.（`cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8`、`interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-14"]`、`["interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-14"]`） · `missing-source` No authored client observation for readConfirmationBacklog.（`cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8`、`interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-13"]`、`["interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-13"]`）
- **任务缺口** `missing-source` No authored client observation for readConfirmationBacklog.（`cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8`、`interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-14"]`、`["interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-14"]`） · `missing-source` No authored client observation for readConfirmationBacklog.（`cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8`、`interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-13"]`、`["interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-13"]`）
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044` · 来源 `service`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.id` · 来源 `service`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.confirmed_at` · 来源 `service`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.request_id` · 来源 `service`

<a id="cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8--interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10--bc776b5fa291792682a9a56202374af16e15760bc14e7b79ab21d3df59f76566"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-13`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-13`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `readConfirmationBacklog` · `GET /backlog-confirmations/{backlogConfirmationId}` · `#/paths/~1backlog-confirmations~1%7BbacklogConfirmationId%7D/get`
- **场景前置** `complete-sprint-stories#committed`
- **资源绑定** `backlogConfirmationId` 来自 `read_3_backlogConfirmationId`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-13/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-13/schema` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-13/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b`](slices/cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b.json)

<a id="cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b--interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b"></a>

### readRequestBacklog

读取资源详情

- **交互** `interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#backlog`
- **关联任务** [`implementation-task-fb27ae3471ff38d995b0145cbd123a7e894c1f7b54f13d64ee30c9fe9776f2ff`](tasks.md#implementation-task-fb27ae3471ff38d995b0145cbd123a7e894c1f7b54f13d64ee30c9fe9776f2ff) · [`implementation-task-fcbc624a0062b34831fe0c39f69207b158db1d2d561b041e7e4b6b99f2f2ca05`](tasks.md#implementation-task-fcbc624a0062b34831fe0c39f69207b158db1d2d561b041e7e4b6b99f2f2ca05) · [`implementation-task-25a3b82c125e17cae1a9aa1a0e5ee8636cc9cc4a266e804facaa7ebf45273a1b`](tasks.md#implementation-task-25a3b82c125e17cae1a9aa1a0e5ee8636cc9cc4a266e804facaa7ebf45273a1b)
- **关联操作** `readRequestBacklog`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/21` · `implementation` `route.read.87334273-f3cc-5d16-98ea-a9010014d457` `#/paths/~1backlog-requests~1%7BbacklogRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestBacklog.（`cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b`、`interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-22"]`、`["interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-22"]`） · `missing-source` No authored client observation for readRequestBacklog.（`cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b`、`interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-21"]`、`["interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-21"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestBacklog.（`cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b`、`interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-22"]`、`["interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-22"]`） · `missing-source` No authored client observation for readRequestBacklog.（`cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b`、`interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-21"]`、`["interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-21"]`）
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.id` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.started_at` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.expired_at` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.required_count` · 来源 `service`

<a id="cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b--interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b--3f0337638900fac976503eff260c66ffdb43a64dbf288963189dd702a1863f31"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-22`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-22`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `readRequestBacklog` · `GET /backlog-requests/{backlogRequestId}` · `#/paths/~1backlog-requests~1%7BbacklogRequestId%7D/get`
- **场景前置** `complete-sprint-stories#backlog`
- **资源绑定** `backlogRequestId` 来自 `complete-sprint-stories_capture_2_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.backlog-completed`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-22/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-22/schema` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-22/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b--interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d"></a>

### readRequestBacklog

读取资源详情

- **交互** `interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#backlog`
- **关联任务** [`implementation-task-fb27ae3471ff38d995b0145cbd123a7e894c1f7b54f13d64ee30c9fe9776f2ff`](tasks.md#implementation-task-fb27ae3471ff38d995b0145cbd123a7e894c1f7b54f13d64ee30c9fe9776f2ff) · [`implementation-task-fcbc624a0062b34831fe0c39f69207b158db1d2d561b041e7e4b6b99f2f2ca05`](tasks.md#implementation-task-fcbc624a0062b34831fe0c39f69207b158db1d2d561b041e7e4b6b99f2f2ca05) · [`implementation-task-25a3b82c125e17cae1a9aa1a0e5ee8636cc9cc4a266e804facaa7ebf45273a1b`](tasks.md#implementation-task-25a3b82c125e17cae1a9aa1a0e5ee8636cc9cc4a266e804facaa7ebf45273a1b)
- **关联操作** `readRequestBacklog`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/20` · `implementation` `route.read.87334273-f3cc-5d16-98ea-a9010014d457` `#/paths/~1backlog-requests~1%7BbacklogRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestBacklog.（`cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b`、`interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-22"]`、`["interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-22"]`） · `missing-source` No authored client observation for readRequestBacklog.（`cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b`、`interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-21"]`、`["interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-21"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestBacklog.（`cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b`、`interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-22"]`、`["interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-22"]`） · `missing-source` No authored client observation for readRequestBacklog.（`cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b`、`interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-21"]`、`["interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-21"]`）
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.id` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.started_at` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.expired_at` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.required_count` · 来源 `service`

<a id="cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b--interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d--2de3732ec80845f02b68bfcb671847375f28856029f5460fbc7ec16009aa891c"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-21`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-21`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `readRequestBacklog` · `GET /backlog-requests/{backlogRequestId}` · `#/paths/~1backlog-requests~1%7BbacklogRequestId%7D/get`
- **场景前置** `complete-sprint-stories#backlog`
- **资源绑定** `backlogRequestId` 来自 `complete-sprint-stories_capture_2_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.backlog-completed`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-21/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-21/schema` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-21/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7`](slices/cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7.json)

<a id="cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7--interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac"></a>

### readContractSprintPlan

读取资源详情

- **交互** `interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-0327ca4e0d8e20cf9463c669808e6a66edc249084d08aca429db45eab6d49a55`](tasks.md#implementation-task-0327ca4e0d8e20cf9463c669808e6a66edc249084d08aca429db45eab6d49a55) · [`implementation-task-4e17c48e5930eacd0f0de7ebcea15785b09fc5786afb9bc44d60d2329aff1e30`](tasks.md#implementation-task-4e17c48e5930eacd0f0de7ebcea15785b09fc5786afb9bc44d60d2329aff1e30) · [`implementation-task-52f27ae6d59731968f34de694879a558a4303f3b74ddcd1118549cbed10074a7`](tasks.md#implementation-task-52f27ae6d59731968f34de694879a558a4303f3b74ddcd1118549cbed10074a7)
- **关联操作** `readContractSprintPlan`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/19` · `implementation` `route.read.add8c65a-297f-5e90-9c89-b9ee9a2df439` `#/paths/~1sprint-plans~1%7BcontractId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readContractSprintPlan.（`cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7`、`interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-20"]`、`["interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-20"]`） · `missing-source` No authored client observation for readContractSprintPlan.（`cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7`、`interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-19"]`、`["interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-19"]`）
- **任务缺口** `missing-source` No authored client observation for readContractSprintPlan.（`cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7`、`interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-20"]`、`["interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-20"]`） · `missing-source` No authored client observation for readContractSprintPlan.（`cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7`、`interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-19"]`、`["interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-19"]`）
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439` · 来源 `service`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.id` · 来源 `service`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.signed_at` · 来源 `service`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.sprint_code` · 来源 `service`

<a id="cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7--interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac--cb1a71f9c0ccde60bc19506f342694c807c3a14632a9451d386cc9ec0bd10d38"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-20`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-20`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `readContractSprintPlan` · `GET /sprint-plans/{contractId}` · `#/paths/~1sprint-plans~1%7BcontractId%7D/get`
- **场景前置** `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-20/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-20/schema` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-20/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7--interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115"></a>

### readContractSprintPlan

读取资源详情

- **交互** `interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-0327ca4e0d8e20cf9463c669808e6a66edc249084d08aca429db45eab6d49a55`](tasks.md#implementation-task-0327ca4e0d8e20cf9463c669808e6a66edc249084d08aca429db45eab6d49a55) · [`implementation-task-4e17c48e5930eacd0f0de7ebcea15785b09fc5786afb9bc44d60d2329aff1e30`](tasks.md#implementation-task-4e17c48e5930eacd0f0de7ebcea15785b09fc5786afb9bc44d60d2329aff1e30) · [`implementation-task-52f27ae6d59731968f34de694879a558a4303f3b74ddcd1118549cbed10074a7`](tasks.md#implementation-task-52f27ae6d59731968f34de694879a558a4303f3b74ddcd1118549cbed10074a7)
- **关联操作** `readContractSprintPlan`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/18` · `implementation` `route.read.add8c65a-297f-5e90-9c89-b9ee9a2df439` `#/paths/~1sprint-plans~1%7BcontractId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readContractSprintPlan.（`cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7`、`interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-20"]`、`["interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-20"]`） · `missing-source` No authored client observation for readContractSprintPlan.（`cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7`、`interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-19"]`、`["interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-19"]`）
- **任务缺口** `missing-source` No authored client observation for readContractSprintPlan.（`cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7`、`interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-20"]`、`["interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-20"]`） · `missing-source` No authored client observation for readContractSprintPlan.（`cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7`、`interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-19"]`、`["interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-19"]`）
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439` · 来源 `service`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.id` · 来源 `service`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.signed_at` · 来源 `service`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.sprint_code` · 来源 `service`

<a id="cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7--interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115--523c2298f9fc9e20f95c0d16c0afb166098068246f6674f9d5fc6502acf5477e"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-19`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-19`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `readContractSprintPlan` · `GET /sprint-plans/{contractId}` · `#/paths/~1sprint-plans~1%7BcontractId%7D/get`
- **场景前置** `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-19/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-19/schema` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-19/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc`](slices/cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc.json)

<a id="cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc--interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965"></a>

### readRequestSprintReview

读取资源详情

- **交互** `interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#review`
- **关联任务** [`implementation-task-389721c4c3cbd1994341ca20e3be10a0c19953a027cca6134c1368fce27a44ff`](tasks.md#implementation-task-389721c4c3cbd1994341ca20e3be10a0c19953a027cca6134c1368fce27a44ff) · [`implementation-task-8cd5ae5b979d1815bf5fbe7a9a45d71cb8374217b726e47185bc8b8e0bdabb13`](tasks.md#implementation-task-8cd5ae5b979d1815bf5fbe7a9a45d71cb8374217b726e47185bc8b8e0bdabb13) · [`implementation-task-187167debc63d5cec9987a86cc1a41fd69906199e0f0b621704d552256960744`](tasks.md#implementation-task-187167debc63d5cec9987a86cc1a41fd69906199e0f0b621704d552256960744)
- **关联操作** `readRequestSprintReview`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/23` · `implementation` `route.read.b62ac868-edc7-5dd9-a788-711fdf29b5b6` `#/paths/~1sprint-review-requests~1%7BsprintReviewRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestSprintReview.（`cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc`、`interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-24"]`、`["interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-24"]`） · `missing-source` No authored client observation for readRequestSprintReview.（`cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc`、`interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-23"]`、`["interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-23"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestSprintReview.（`cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc`、`interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-24"]`、`["interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-24"]`） · `missing-source` No authored client observation for readRequestSprintReview.（`cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc`、`interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-23"]`、`["interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-23"]`）
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6` · 来源 `service`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.id` · 来源 `service`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.started_at` · 来源 `service`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.expired_at` · 来源 `service`

<a id="cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc--interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965--5cd6efa7b741178fef132b9e362df4b0881ce40b65aec561442e05f50adf37ea"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-24`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-24`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `readRequestSprintReview` · `GET /sprint-review-requests/{sprintReviewRequestId}` · `#/paths/~1sprint-review-requests~1%7BsprintReviewRequestId%7D/get`
- **场景前置** `complete-sprint-stories#review`
- **资源绑定** `sprintReviewRequestId` 来自 `complete-sprint-stories_capture_8_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-24/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-24/schema` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-24/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc--interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b"></a>

### readRequestSprintReview

读取资源详情

- **交互** `interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#review`
- **关联任务** [`implementation-task-389721c4c3cbd1994341ca20e3be10a0c19953a027cca6134c1368fce27a44ff`](tasks.md#implementation-task-389721c4c3cbd1994341ca20e3be10a0c19953a027cca6134c1368fce27a44ff) · [`implementation-task-8cd5ae5b979d1815bf5fbe7a9a45d71cb8374217b726e47185bc8b8e0bdabb13`](tasks.md#implementation-task-8cd5ae5b979d1815bf5fbe7a9a45d71cb8374217b726e47185bc8b8e0bdabb13) · [`implementation-task-187167debc63d5cec9987a86cc1a41fd69906199e0f0b621704d552256960744`](tasks.md#implementation-task-187167debc63d5cec9987a86cc1a41fd69906199e0f0b621704d552256960744)
- **关联操作** `readRequestSprintReview`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/22` · `implementation` `route.read.b62ac868-edc7-5dd9-a788-711fdf29b5b6` `#/paths/~1sprint-review-requests~1%7BsprintReviewRequestId%7D/get`
- **任务缺口** `missing-source` No authored client observation for readRequestSprintReview.（`cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc`、`interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-24"]`、`["interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-24"]`） · `missing-source` No authored client observation for readRequestSprintReview.（`cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc`、`interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-23"]`、`["interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-23"]`）
- **任务缺口** `missing-source` No authored client observation for readRequestSprintReview.（`cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc`、`interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-24"]`、`["interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-24"]`） · `missing-source` No authored client observation for readRequestSprintReview.（`cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc`、`interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-23"]`、`["interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-23"]`）
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6` · 来源 `service`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.id` · 来源 `service`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.started_at` · 来源 `service`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.expired_at` · 来源 `service`

<a id="cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc--interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b--76fd8be5f942cc6143bc6d601d049c4fc05e3c35fac1706cadb08873ab461d0a"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-23`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-23`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `readRequestSprintReview` · `GET /sprint-review-requests/{sprintReviewRequestId}` · `#/paths/~1sprint-review-requests~1%7BsprintReviewRequestId%7D/get`
- **场景前置** `complete-sprint-stories#review`
- **资源绑定** `sprintReviewRequestId` 来自 `complete-sprint-stories_capture_8_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-23/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-23/schema` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-23/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c`](slices/cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c.json)

<a id="cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c--interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6"></a>

### read-from-request.backlogConfirmationBacklog

读取资源详情

- **交互** `interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#committed` · `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-fd12b9bd296f8bbabc4c2f95ac1846e86ceca293c9af18f651fe42285c708db6`](tasks.md#implementation-task-fd12b9bd296f8bbabc4c2f95ac1846e86ceca293c9af18f651fe42285c708db6) · [`implementation-task-c73a7ef83a7eefeca3f88aa6b405788966e0ac73e688476b6a909ce55cdc7e47`](tasks.md#implementation-task-c73a7ef83a7eefeca3f88aa6b405788966e0ac73e688476b6a909ce55cdc7e47) · [`implementation-task-702f3fd8a5da2547166e5d2e31022656d31d8c8d6ad87ef99cb5713d36fdb521`](tasks.md#implementation-task-702f3fd8a5da2547166e5d2e31022656d31d8c8d6ad87ef99cb5713d36fdb521)
- **关联操作** `read-from-request.backlogConfirmationBacklog`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/9` · `implementation` `route.read-from-87334273-f3cc-5d16-98ea-a9010014d457.6532d0a5-1f5c-5ff1-b883-99ae4fccd044` `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.backlogConfirmationBacklog.（`cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c`、`interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-10"]`、`["interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-10"]`） · `missing-source` No authored client observation for read-from-request.backlogConfirmationBacklog.（`cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c`、`interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-9"]`、`["interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-9"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.backlogConfirmationBacklog.（`cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c`、`interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-10"]`、`["interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-10"]`） · `missing-source` No authored client observation for read-from-request.backlogConfirmationBacklog.（`cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c`、`interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-9"]`、`["interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-9"]`）
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044` · 来源 `service`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.id` · 来源 `service`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.confirmed_at` · 来源 `service`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.request_id` · 来源 `service`

<a id="cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c--interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6--8cf0555f2cad598370e8247c2fd0774cb067deb2981ea19f0228a44d6c01a89f"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-10`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-10`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `read-from-request.backlogConfirmationBacklog` · `GET /sprint-plans/{contractId}/backlog/confirmation` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog~1confirmation/get`
- **场景前置** `complete-sprint-stories#committed` · `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-10/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-10/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c--interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318"></a>

### read-from-request.backlogConfirmationBacklog

读取资源详情

- **交互** `interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#committed` · `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-fd12b9bd296f8bbabc4c2f95ac1846e86ceca293c9af18f651fe42285c708db6`](tasks.md#implementation-task-fd12b9bd296f8bbabc4c2f95ac1846e86ceca293c9af18f651fe42285c708db6) · [`implementation-task-c73a7ef83a7eefeca3f88aa6b405788966e0ac73e688476b6a909ce55cdc7e47`](tasks.md#implementation-task-c73a7ef83a7eefeca3f88aa6b405788966e0ac73e688476b6a909ce55cdc7e47) · [`implementation-task-702f3fd8a5da2547166e5d2e31022656d31d8c8d6ad87ef99cb5713d36fdb521`](tasks.md#implementation-task-702f3fd8a5da2547166e5d2e31022656d31d8c8d6ad87ef99cb5713d36fdb521)
- **关联操作** `read-from-request.backlogConfirmationBacklog`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/8` · `implementation` `route.read-from-87334273-f3cc-5d16-98ea-a9010014d457.6532d0a5-1f5c-5ff1-b883-99ae4fccd044` `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.backlogConfirmationBacklog.（`cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c`、`interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-10"]`、`["interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-10"]`） · `missing-source` No authored client observation for read-from-request.backlogConfirmationBacklog.（`cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c`、`interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-9"]`、`["interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-9"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.backlogConfirmationBacklog.（`cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c`、`interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-10"]`、`["interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-10"]`） · `missing-source` No authored client observation for read-from-request.backlogConfirmationBacklog.（`cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c`、`interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-9"]`、`["interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-9"]`）
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044` · 来源 `service`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.id` · 来源 `service`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.confirmed_at` · 来源 `service`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.request_id` · 来源 `service`

<a id="cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c--interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318--3cacd9b3566a821f79cb5e93f9803be6216036ea2d9f8cdf246d7645e7cb7655"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-9`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-9`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `read-from-request.backlogConfirmationBacklog` · `GET /sprint-plans/{contractId}/backlog/confirmation` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog~1confirmation/get`
- **场景前置** `complete-sprint-stories#committed` · `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-9/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-9/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53`](slices/cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53.json)

<a id="cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53--interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28"></a>

### read-from-contract.sprint-planRequestBacklog

读取资源详情

- **交互** `interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#backlog` · `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-75f461c10d717a81987d9e61665095fadc5e46e9f9c4f4db12b38bc49d0d5f6a`](tasks.md#implementation-task-75f461c10d717a81987d9e61665095fadc5e46e9f9c4f4db12b38bc49d0d5f6a) · [`implementation-task-f3157cb67bd976b515e92ad84e86fb79a8949011cd3efd3f1d3c12489cc78b9c`](tasks.md#implementation-task-f3157cb67bd976b515e92ad84e86fb79a8949011cd3efd3f1d3c12489cc78b9c) · [`implementation-task-408cf0cfa3099e118f4eccdce7efe4a2329fe174e4c09c805d6302194318a447`](tasks.md#implementation-task-408cf0cfa3099e118f4eccdce7efe4a2329fe174e4c09c805d6302194318a447)
- **关联操作** `read-from-contract.sprint-planRequestBacklog`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/4` · `implementation` `route.read-from-add8c65a-297f-5e90-9c89-b9ee9a2df439.87334273-f3cc-5d16-98ea-a9010014d457` `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.sprint-planRequestBacklog.（`cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53`、`interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-5"]`、`["interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-5"]`） · `missing-source` No authored client observation for read-from-contract.sprint-planRequestBacklog.（`cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53`、`interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-6"]`、`["interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-6"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.sprint-planRequestBacklog.（`cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53`、`interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-5"]`、`["interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-5"]`） · `missing-source` No authored client observation for read-from-contract.sprint-planRequestBacklog.（`cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53`、`interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-6"]`、`["interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-6"]`）
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.id` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.started_at` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.expired_at` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.required_count` · 来源 `service`

<a id="cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53--interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28--1b3f9d9e7174e5f77f4bf8e26e605146e473933dae1b64ded9b613bbbcb2a27f"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-5`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-5`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `read-from-contract.sprint-planRequestBacklog` · `GET /sprint-plans/{contractId}/backlog` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog/get`
- **场景前置** `complete-sprint-stories#backlog` · `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.backlog-completed`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-5/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-5/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53--interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e"></a>

### read-from-contract.sprint-planRequestBacklog

读取资源详情

- **交互** `interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#backlog` · `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-75f461c10d717a81987d9e61665095fadc5e46e9f9c4f4db12b38bc49d0d5f6a`](tasks.md#implementation-task-75f461c10d717a81987d9e61665095fadc5e46e9f9c4f4db12b38bc49d0d5f6a) · [`implementation-task-f3157cb67bd976b515e92ad84e86fb79a8949011cd3efd3f1d3c12489cc78b9c`](tasks.md#implementation-task-f3157cb67bd976b515e92ad84e86fb79a8949011cd3efd3f1d3c12489cc78b9c) · [`implementation-task-408cf0cfa3099e118f4eccdce7efe4a2329fe174e4c09c805d6302194318a447`](tasks.md#implementation-task-408cf0cfa3099e118f4eccdce7efe4a2329fe174e4c09c805d6302194318a447)
- **关联操作** `read-from-contract.sprint-planRequestBacklog`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/5` · `implementation` `route.read-from-add8c65a-297f-5e90-9c89-b9ee9a2df439.87334273-f3cc-5d16-98ea-a9010014d457` `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.sprint-planRequestBacklog.（`cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53`、`interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-5"]`、`["interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-5"]`） · `missing-source` No authored client observation for read-from-contract.sprint-planRequestBacklog.（`cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53`、`interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-6"]`、`["interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-6"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.sprint-planRequestBacklog.（`cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53`、`interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-5"]`、`["interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-5"]`） · `missing-source` No authored client observation for read-from-contract.sprint-planRequestBacklog.（`cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53`、`interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-6"]`、`["interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-6"]`）
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.id` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.started_at` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.expired_at` · 来源 `service`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.required_count` · 来源 `service`

<a id="cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53--interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e--1db4c5c611f56ca4e44b956d378a029ea04c3048392c5391a5f191b6f1ef255b"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-6`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-6`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `read-from-contract.sprint-planRequestBacklog` · `GET /sprint-plans/{contractId}/backlog` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog/get`
- **场景前置** `complete-sprint-stories#backlog` · `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.backlog-completed`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-6/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-6/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd`](slices/cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd.json)

<a id="cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd--interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534"></a>

### read-from-contract.sprint-planRequestSprintReview

读取资源详情

- **交互** `interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#review` · `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-beada37081bb4230ecccca6673cf6ac0970319335d041db686db486d74a79fe7`](tasks.md#implementation-task-beada37081bb4230ecccca6673cf6ac0970319335d041db686db486d74a79fe7) · [`implementation-task-2069b5deb9f436a63e1a57a47f9c1b9b5ff1e05f4650c04014c4b847bd7e2d9a`](tasks.md#implementation-task-2069b5deb9f436a63e1a57a47f9c1b9b5ff1e05f4650c04014c4b847bd7e2d9a) · [`implementation-task-8364b199ca3725ba13e42c43fcbf532454a098a41b42f51a1ba4ec896e401571`](tasks.md#implementation-task-8364b199ca3725ba13e42c43fcbf532454a098a41b42f51a1ba4ec896e401571)
- **关联操作** `read-from-contract.sprint-planRequestSprintReview`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/7` · `implementation` `route.read-from-add8c65a-297f-5e90-9c89-b9ee9a2df439.b62ac868-edc7-5dd9-a788-711fdf29b5b6` `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.sprint-planRequestSprintReview.（`cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd`、`interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-8"]`、`["interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-8"]`） · `missing-source` No authored client observation for read-from-contract.sprint-planRequestSprintReview.（`cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd`、`interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-7"]`、`["interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-7"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.sprint-planRequestSprintReview.（`cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd`、`interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-8"]`、`["interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-8"]`） · `missing-source` No authored client observation for read-from-contract.sprint-planRequestSprintReview.（`cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd`、`interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-7"]`、`["interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-7"]`）
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6` · 来源 `service`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.id` · 来源 `service`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.started_at` · 来源 `service`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd--interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534--735c32b9b9af81f7abbb0bdbb345163e7fa3d0307c33282c75688eab071843cf"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-8`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-8`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `read-from-contract.sprint-planRequestSprintReview` · `GET /sprint-plans/{contractId}/sprint-review` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review/get`
- **场景前置** `complete-sprint-stories#review` · `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-8/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-8/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd--interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad"></a>

### read-from-contract.sprint-planRequestSprintReview

读取资源详情

- **交互** `interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#review` · `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-beada37081bb4230ecccca6673cf6ac0970319335d041db686db486d74a79fe7`](tasks.md#implementation-task-beada37081bb4230ecccca6673cf6ac0970319335d041db686db486d74a79fe7) · [`implementation-task-2069b5deb9f436a63e1a57a47f9c1b9b5ff1e05f4650c04014c4b847bd7e2d9a`](tasks.md#implementation-task-2069b5deb9f436a63e1a57a47f9c1b9b5ff1e05f4650c04014c4b847bd7e2d9a) · [`implementation-task-8364b199ca3725ba13e42c43fcbf532454a098a41b42f51a1ba4ec896e401571`](tasks.md#implementation-task-8364b199ca3725ba13e42c43fcbf532454a098a41b42f51a1ba4ec896e401571)
- **关联操作** `read-from-contract.sprint-planRequestSprintReview`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/6` · `implementation` `route.read-from-add8c65a-297f-5e90-9c89-b9ee9a2df439.b62ac868-edc7-5dd9-a788-711fdf29b5b6` `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review/get`
- **任务缺口** `missing-source` No authored client observation for read-from-contract.sprint-planRequestSprintReview.（`cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd`、`interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-8"]`、`["interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-8"]`） · `missing-source` No authored client observation for read-from-contract.sprint-planRequestSprintReview.（`cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd`、`interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-7"]`、`["interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-7"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-contract.sprint-planRequestSprintReview.（`cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd`、`interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-8"]`、`["interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-8"]`） · `missing-source` No authored client observation for read-from-contract.sprint-planRequestSprintReview.（`cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd`、`interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-7"]`、`["interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-7"]`）
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6` · 来源 `service`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.id` · 来源 `service`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.started_at` · 来源 `service`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.expired_at` · 来源 `service`

<a id="cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd--interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad--b0851ff2f147b8df9a040916d3bc0d34d5d7307b3a689201fdf1e3cbb041de6c"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-7`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-7`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `read-from-contract.sprint-planRequestSprintReview` · `GET /sprint-plans/{contractId}/sprint-review` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review/get`
- **场景前置** `complete-sprint-stories#review` · `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-7/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-7/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0"></a>

## 读取资源详情

能力卡 [`cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0`](slices/cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0.json)

<a id="cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0--interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9"></a>

### read-from-request.sprint-reviewConfirmationSprintReview

读取资源详情

- **交互** `interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#accepted` · `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-c0d38cef27d18aa9e571d2124b48041ef1b405e1ed97da42d99cdbc03ef797fd`](tasks.md#implementation-task-c0d38cef27d18aa9e571d2124b48041ef1b405e1ed97da42d99cdbc03ef797fd) · [`implementation-task-590354dfd42721109318231a359b7e535f44254698c2667ba7cabacc40111ba4`](tasks.md#implementation-task-590354dfd42721109318231a359b7e535f44254698c2667ba7cabacc40111ba4) · [`implementation-task-b8080d19727e77ff3dd2804fbb2cac54a391b132474b9cc766c9abd832a57f76`](tasks.md#implementation-task-b8080d19727e77ff3dd2804fbb2cac54a391b132474b9cc766c9abd832a57f76)
- **关联操作** `read-from-request.sprint-reviewConfirmationSprintReview`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/10` · `implementation` `route.read-from-b62ac868-edc7-5dd9-a788-711fdf29b5b6.5e4ad518-150f-5d1b-a9d7-4b40b596b95f` `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.sprint-reviewConfirmationSprintReview.（`cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0`、`interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-11"]`、`["interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-11"]`） · `missing-source` No authored client observation for read-from-request.sprint-reviewConfirmationSprintReview.（`cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0`、`interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-12"]`、`["interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-12"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.sprint-reviewConfirmationSprintReview.（`cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0`、`interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-11"]`、`["interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-11"]`） · `missing-source` No authored client observation for read-from-request.sprint-reviewConfirmationSprintReview.（`cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0`、`interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-12"]`、`["interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-12"]`）
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f` · 来源 `service`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.id` · 来源 `service`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.confirmed_at` · 来源 `service`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.accepted_count` · 来源 `service`

<a id="cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0--interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9--86ce8c21aadf7491469908a7cb631a5ccadfc38bcd1e6a6bcdc45a50b1675aa9"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-11`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-11`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `read-from-request.sprint-reviewConfirmationSprintReview` · `GET /sprint-plans/{contractId}/sprint-review/confirmation` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review~1confirmation/get`
- **场景前置** `complete-sprint-stories#accepted` · `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-11/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-11/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0--interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a"></a>

### read-from-request.sprint-reviewConfirmationSprintReview

读取资源详情

- **交互** `interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#accepted` · `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-c0d38cef27d18aa9e571d2124b48041ef1b405e1ed97da42d99cdbc03ef797fd`](tasks.md#implementation-task-c0d38cef27d18aa9e571d2124b48041ef1b405e1ed97da42d99cdbc03ef797fd) · [`implementation-task-590354dfd42721109318231a359b7e535f44254698c2667ba7cabacc40111ba4`](tasks.md#implementation-task-590354dfd42721109318231a359b7e535f44254698c2667ba7cabacc40111ba4) · [`implementation-task-b8080d19727e77ff3dd2804fbb2cac54a391b132474b9cc766c9abd832a57f76`](tasks.md#implementation-task-b8080d19727e77ff3dd2804fbb2cac54a391b132474b9cc766c9abd832a57f76)
- **关联操作** `read-from-request.sprint-reviewConfirmationSprintReview`
- **来源** `story` `read.context-sprint-plan-803f22a58171` `#/steps/11` · `implementation` `route.read-from-b62ac868-edc7-5dd9-a788-711fdf29b5b6.5e4ad518-150f-5d1b-a9d7-4b40b596b95f` `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review~1confirmation/get`
- **任务缺口** `missing-source` No authored client observation for read-from-request.sprint-reviewConfirmationSprintReview.（`cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0`、`interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-11"]`、`["interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-11"]`） · `missing-source` No authored client observation for read-from-request.sprint-reviewConfirmationSprintReview.（`cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0`、`interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-12"]`、`["interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-12"]`）
- **任务缺口** `missing-source` No authored client observation for read-from-request.sprint-reviewConfirmationSprintReview.（`cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0`、`interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-11"]`、`["interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-11"]`） · `missing-source` No authored client observation for read-from-request.sprint-reviewConfirmationSprintReview.（`cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0`、`interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-12"]`、`["interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-12"]`）
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f` · 来源 `service`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.id` · 来源 `service`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.confirmed_at` · 来源 `service`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.accepted_count` · 来源 `service`

<a id="cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0--interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a--4a8e71eeb00fb33506caedad9a464d67c61e3a06fe9df31a7faf361e5077a9ce"></a>

#### `read.context-sprint-plan-803f22a58171` / `read.context-sprint-plan-803f22a58171#get-12`

- **故事步骤** `read.context-sprint-plan-803f22a58171` · `get-12`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `read-from-request.sprint-reviewConfirmationSprintReview` · `GET /sprint-plans/{contractId}/sprint-review/confirmation` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review~1confirmation/get`
- **场景前置** `complete-sprint-stories#accepted` · `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `200`
- **响应提供的关系** `self`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-12/link/self` · `read.context-sprint-plan-803f22a58171/read.context-sprint-plan-803f22a58171%23get-12/status`
- **客户端验收** 该实例没有可执行的客户端场景，界面观察仍可按关联缺口确认。

<a id="cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a"></a>

## 登记用户故事确认

能力卡 [`cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a`](slices/cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a.json)

<a id="cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a--interaction-5f8186c39f8c9110714befa9386632d3043befa9db1d6c4ab09611141ca2ff32"></a>

### confirmConfirmationUserStory

研发团队向产品负责人登记《用户故事确认》，确认 SAVE-08 已完成。这条完成记录引用了团队认领的《代办清单确认》。

- **交互** `interaction-5f8186c39f8c9110714befa9386632d3043befa9db1d6c4ab09611141ca2ff32`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#committed`
- **关联任务** [`implementation-task-eb0a2ac6d67b4b4493093523c2388c8f469a9a1c8dcc220c3b2887858aa04b8f`](tasks.md#implementation-task-eb0a2ac6d67b4b4493093523c2388c8f469a9a1c8dcc220c3b2887858aa04b8f) · [`implementation-task-adc13bdb8776525bcd342257d912c40de85218361706a0f956aad5ba38d44183`](tasks.md#implementation-task-adc13bdb8776525bcd342257d912c40de85218361706a0f956aad5ba38d44183) · [`implementation-task-4771d0bd10c5ea81ee931563c7289d9ad263bf2487a0aed5603682cdc08cd8f4`](tasks.md#implementation-task-4771d0bd10c5ea81ee931563c7289d9ad263bf2487a0aed5603682cdc08cd8f4)
- **关联操作** `confirmConfirmationUserStory`
- **来源** `story` `complete-sprint-stories` `#/steps/4` · `implementation` `route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe` `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/post`
- **输入责任** `story_key` · `user` · `string` · 可写 · 必填
- **输入责任** `backlog_id` · `service` · `id` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe` · 来源 `service` · 详情读取 `route.read.4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.id` · 来源 `service` · 详情读取 `route.read.4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.confirmed_at` · 来源 `service` · 详情读取 `route.read.4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.story_key` · 来源 `service` · 详情读取 `route.read.4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.backlog_id` · 来源 `service` · 详情读取 `route.read.4bd11717-b411-5def-9ecf-edaeb99ebafe`

<a id="cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a--interaction-5f8186c39f8c9110714befa9386632d3043befa9db1d6c4ab09611141ca2ff32--01010391603d4ff2f47497993687874ce51bb352d00f5e61d1f1bba7159e498a"></a>

#### `complete-sprint-stories` / `complete-sprint-stories#save`

- **故事步骤** `complete-sprint-stories` · `save`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `confirmConfirmationUserStory` · `POST /sprint-plans/{contractId}/user-stories` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/post`
- **入口资格** 从 `complete-sprint-stories#committed` 提供的当前关系 `ev:confirm-user-story` 进入
- **场景前置** `complete-sprint-stories#committed`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **用例请求值** `story_key` = `"SAVE-08"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream` · `ev:request-sprint-review`
- **详情读取** `readConfirmationUserStory` · `GET /user-stories/{userStoryId}` · `#/paths/~1user-stories~1%7BuserStoryId%7D/get`
- **可读取的响应事实** `$["backlog_id"]` = `"complete-sprint-stories-committed"` · `derived` · `$["confirmed_at"]` = `"2026-05-13T12:00:00Z"` · `service-time` · `$["id"]` = `"complete-sprint-stories-save"` · `service-id` · `$["story_key"]` = `"SAVE-08"` · `caller`
- **HTTP 义务** `complete-sprint-stories/complete-sprint-stories%23save/identity` · `complete-sprint-stories/complete-sprint-stories%23save/json-equal/%24%5B%22backlog_id%22%5D` · `complete-sprint-stories/complete-sprint-stories%23save/json-equal/%24%5B%22confirmed_at%22%5D` · `complete-sprint-stories/complete-sprint-stories%23save/json-equal/%24%5B%22id%22%5D` · `complete-sprint-stories/complete-sprint-stories%23save/json-equal/%24%5B%22story_key%22%5D` · `complete-sprint-stories/complete-sprint-stories%23save/link/curies` · `complete-sprint-stories/complete-sprint-stories%23save/link/ev%3Acontract` · `complete-sprint-stories/complete-sprint-stories%23save/link/ev%3Arequest` · `complete-sprint-stories/complete-sprint-stories%23save/link/ev%3Arequest-sprint-review` · `complete-sprint-stories/complete-sprint-stories%23save/link/ev%3Aupstream` · `complete-sprint-stories/complete-sprint-stories%23save/link/self` · `complete-sprint-stories/complete-sprint-stories%23save/location` · `complete-sprint-stories/complete-sprint-stories%23save/schema` · `complete-sprint-stories/complete-sprint-stories%23save/status`
- **客户端验收场景** `["interaction-5f8186c39f8c9110714befa9386632d3043befa9db1d6c4ab09611141ca2ff32","complete-sprint-stories","complete-sprint-stories#save"]` · `story` `complete-sprint-stories` `#/steps/4` · `implementation` `route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe` `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/post` · `acceptance` `["complete-sprint-stories","complete-sprint-stories#save"]`
- **验收步骤** 提供 `story_key` → 执行 `confirmConfirmationUserStory` → 观察 `client-obligation-146ddc345c917e0e257331eb58fea98d9e2d0b56a18b7c891033083c37de7f2a`
- **停止条件** `4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **客户端义务** `client-obligation-146ddc345c917e0e257331eb58fea98d9e2d0b56a18b7c891033083c37de7f2a` · `6d80047d-f18e-5648-8a0e-ed97af2a7ca5` · `after-action` · `request` · `confirmConfirmationUserStory` · `real-client` · 预期 `{"fields":{"story_key":"SAVE-08"},"forbidden":["backlog_id","confirmed_at","id"]}` · 来源 HTTP 义务 `complete-sprint-stories/complete-sprint-stories%23save/status`
- **待确认** `backlog_id`、`confirmed_at`、`id`、`story_key` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a--interaction-5f8186c39f8c9110714befa9386632d3043befa9db1d6c4ab09611141ca2ff32--1e134d8c81ec4edd5fe45a5205b02db4ffba86d392100f6dfda74b504286e961"></a>

#### `read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#save`

- **故事步骤** `complete-sprint-stories` · `save`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `confirmConfirmationUserStory` · `POST /sprint-plans/{contractId}/user-stories` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/post`
- **入口资格** 从 `complete-sprint-stories#committed` 提供的当前关系 `ev:confirm-user-story` 进入
- **场景前置** `complete-sprint-stories#committed`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **用例请求值** `story_key` = `"SAVE-08"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream` · `ev:request-sprint-review`
- **详情读取** `readConfirmationUserStory` · `GET /user-stories/{userStoryId}` · `#/paths/~1user-stories~1%7BuserStoryId%7D/get`
- **可读取的响应事实** `$["backlog_id"]` = `"complete-sprint-stories-committed"` · `derived` · `$["confirmed_at"]` = `"2026-05-13T12:00:00Z"` · `service-time` · `$["id"]` = `"complete-sprint-stories-save"` · `service-id` · `$["story_key"]` = `"SAVE-08"` · `caller`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/identity` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/json-equal/%24%5B%22backlog_id%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/json-equal/%24%5B%22id%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/json-equal/%24%5B%22story_key%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/link/curies` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/link/ev%3Acontract` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/link/ev%3Arequest` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/link/ev%3Arequest-sprint-review` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/link/ev%3Aupstream` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/link/self` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/location` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/schema` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/status`
- **客户端验收场景** `["interaction-5f8186c39f8c9110714befa9386632d3043befa9db1d6c4ab09611141ca2ff32","read.context-sprint-plan-803f22a58171","complete-sprint-stories#save"]` · `story` `complete-sprint-stories` `#/steps/4` · `implementation` `route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe` `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/post` · `acceptance` `["read.context-sprint-plan-803f22a58171","complete-sprint-stories#save"]`
- **验收步骤** 提供 `story_key` → 执行 `confirmConfirmationUserStory` → 观察 `client-obligation-815d16c0b7fa45b295476ceb9f747e495048860a342c57643541f37347ae0aa3`
- **停止条件** `4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **客户端义务** `client-obligation-815d16c0b7fa45b295476ceb9f747e495048860a342c57643541f37347ae0aa3` · `6d80047d-f18e-5648-8a0e-ed97af2a7ca5` · `after-action` · `request` · `confirmConfirmationUserStory` · `real-client` · 预期 `{"fields":{"story_key":"SAVE-08"},"forbidden":["backlog_id","confirmed_at","id"]}` · 来源 HTTP 义务 `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23save/status`
- **待确认** `backlog_id`、`confirmed_at`、`id`、`story_key` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a--interaction-693fb4b9dd779b7c0afe62bbcd485da09373c4869e4b418606395c1f82cc49fc"></a>

### confirmConfirmationUserStory

研发团队向产品负责人登记《用户故事确认》，确认 SEARCH-12 已完成。这条完成记录归在团队已认领的《代办清单确认》下。

- **交互** `interaction-693fb4b9dd779b7c0afe62bbcd485da09373c4869e4b418606395c1f82cc49fc`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#committed`
- **关联任务** [`implementation-task-eb0a2ac6d67b4b4493093523c2388c8f469a9a1c8dcc220c3b2887858aa04b8f`](tasks.md#implementation-task-eb0a2ac6d67b4b4493093523c2388c8f469a9a1c8dcc220c3b2887858aa04b8f) · [`implementation-task-adc13bdb8776525bcd342257d912c40de85218361706a0f956aad5ba38d44183`](tasks.md#implementation-task-adc13bdb8776525bcd342257d912c40de85218361706a0f956aad5ba38d44183) · [`implementation-task-4771d0bd10c5ea81ee931563c7289d9ad263bf2487a0aed5603682cdc08cd8f4`](tasks.md#implementation-task-4771d0bd10c5ea81ee931563c7289d9ad263bf2487a0aed5603682cdc08cd8f4)
- **关联操作** `confirmConfirmationUserStory`
- **来源** `story` `complete-sprint-stories` `#/steps/3` · `implementation` `route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe` `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/post` · `acceptance` `["complete-sprint-stories__http__search__route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe__auth-unauthenticated","complete-sprint-stories__http__search__route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__search__input-missing-required-story_key","complete-sprint-stories__neg__search__input-missing-required-story_key#reject"]`
- **输入责任** `story_key` · `user` · `string` · 可写 · 必填
- **输入责任** `backlog_id` · `service` · `id` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe` · 来源 `service` · 详情读取 `route.read.4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.id` · 来源 `service` · 详情读取 `route.read.4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.confirmed_at` · 来源 `service` · 详情读取 `route.read.4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.story_key` · 来源 `service` · 详情读取 `route.read.4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **结果** `accepted` · `4bd11717-b411-5def-9ecf-edaeb99ebafe.backlog_id` · 来源 `service` · 详情读取 `route.read.4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **失败与恢复** `authorization` · `["complete-sprint-stories__http__search__route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe__auth-unauthenticated","complete-sprint-stories__http__search__route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["complete-sprint-stories__neg__search__input-missing-required-story_key","complete-sprint-stories__neg__search__input-missing-required-story_key#reject"]` · input.missing\_required · 字段 `/story_key` · 停止当前操作

<a id="cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a--interaction-693fb4b9dd779b7c0afe62bbcd485da09373c4869e4b418606395c1f82cc49fc--4b2057ecdb04f109c0ccfd1d65213bfa1d4e24354a93dc81e87317aa82a7a01b"></a>

#### `complete-sprint-stories` / `complete-sprint-stories#search`

- **故事步骤** `complete-sprint-stories` · `search`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `confirmConfirmationUserStory` · `POST /sprint-plans/{contractId}/user-stories` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/post`
- **入口资格** 从 `complete-sprint-stories#committed` 提供的当前关系 `ev:confirm-user-story` 进入
- **场景前置** `complete-sprint-stories#committed`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **用例请求值** `story_key` = `"SEARCH-12"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream` · `ev:request-sprint-review`
- **详情读取** `readConfirmationUserStory` · `GET /user-stories/{userStoryId}` · `#/paths/~1user-stories~1%7BuserStoryId%7D/get`
- **可读取的响应事实** `$["backlog_id"]` = `"complete-sprint-stories-committed"` · `derived` · `$["confirmed_at"]` = `"2026-05-09T12:00:00Z"` · `service-time` · `$["id"]` = `"complete-sprint-stories-search"` · `service-id` · `$["story_key"]` = `"SEARCH-12"` · `caller`
- **HTTP 义务** `complete-sprint-stories/complete-sprint-stories%23search/identity` · `complete-sprint-stories/complete-sprint-stories%23search/json-equal/%24%5B%22backlog_id%22%5D` · `complete-sprint-stories/complete-sprint-stories%23search/json-equal/%24%5B%22confirmed_at%22%5D` · `complete-sprint-stories/complete-sprint-stories%23search/json-equal/%24%5B%22id%22%5D` · `complete-sprint-stories/complete-sprint-stories%23search/json-equal/%24%5B%22story_key%22%5D` · `complete-sprint-stories/complete-sprint-stories%23search/link/curies` · `complete-sprint-stories/complete-sprint-stories%23search/link/ev%3Acontract` · `complete-sprint-stories/complete-sprint-stories%23search/link/ev%3Arequest` · `complete-sprint-stories/complete-sprint-stories%23search/link/ev%3Arequest-sprint-review` · `complete-sprint-stories/complete-sprint-stories%23search/link/ev%3Aupstream` · `complete-sprint-stories/complete-sprint-stories%23search/link/self` · `complete-sprint-stories/complete-sprint-stories%23search/location` · `complete-sprint-stories/complete-sprint-stories%23search/schema` · `complete-sprint-stories/complete-sprint-stories%23search/status`
- **客户端验收场景** `["interaction-693fb4b9dd779b7c0afe62bbcd485da09373c4869e4b418606395c1f82cc49fc","complete-sprint-stories","complete-sprint-stories#search"]` · `story` `complete-sprint-stories` `#/steps/3` · `implementation` `route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe` `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/post` · `acceptance` `["complete-sprint-stories__http__search__route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe__auth-unauthenticated","complete-sprint-stories__http__search__route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__search__input-missing-required-story_key","complete-sprint-stories__neg__search__input-missing-required-story_key#reject"]` · `acceptance` `["complete-sprint-stories","complete-sprint-stories#search"]`
- **验收步骤** 提供 `story_key` → 执行 `confirmConfirmationUserStory` → 观察 `client-obligation-3e9139ea15093fec4240fb115acf8bd13d761311d5adae63b924820570b27b4f`
- **停止条件** `4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **客户端义务** `client-obligation-3e9139ea15093fec4240fb115acf8bd13d761311d5adae63b924820570b27b4f` · `6d80047d-f18e-5648-8a0e-ed97af2a7ca5` · `after-action` · `request` · `confirmConfirmationUserStory` · `real-client` · 预期 `{"fields":{"story_key":"SEARCH-12"},"forbidden":["backlog_id","confirmed_at","id"]}` · 来源 HTTP 义务 `complete-sprint-stories/complete-sprint-stories%23search/status`
- **待确认** `backlog_id`、`confirmed_at`、`id`、`story_key` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-4bd11717-b411-5def-9-2367915f801ee0716ccc0bc04198c149739bc303951d3c37f564af82df41868a--interaction-693fb4b9dd779b7c0afe62bbcd485da09373c4869e4b418606395c1f82cc49fc--4452fe381966d54688acc40fe6a38318ced188ec99b347fc7d284a4ecfba724d"></a>

#### `read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#search`

- **故事步骤** `complete-sprint-stories` · `search`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `confirmConfirmationUserStory` · `POST /sprint-plans/{contractId}/user-stories` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/post`
- **入口资格** 从 `complete-sprint-stories#committed` 提供的当前关系 `ev:confirm-user-story` 进入
- **场景前置** `complete-sprint-stories#committed`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **用例请求值** `story_key` = `"SEARCH-12"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:upstream` · `ev:request-sprint-review`
- **详情读取** `readConfirmationUserStory` · `GET /user-stories/{userStoryId}` · `#/paths/~1user-stories~1%7BuserStoryId%7D/get`
- **可读取的响应事实** `$["backlog_id"]` = `"complete-sprint-stories-committed"` · `derived` · `$["confirmed_at"]` = `"2026-05-09T12:00:00Z"` · `service-time` · `$["id"]` = `"complete-sprint-stories-search"` · `service-id` · `$["story_key"]` = `"SEARCH-12"` · `caller`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/identity` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/json-equal/%24%5B%22backlog_id%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/json-equal/%24%5B%22id%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/json-equal/%24%5B%22story_key%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/link/curies` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/link/ev%3Acontract` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/link/ev%3Arequest` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/link/ev%3Arequest-sprint-review` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/link/ev%3Aupstream` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/link/self` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/location` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/schema` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/status`
- **客户端验收场景** `["interaction-693fb4b9dd779b7c0afe62bbcd485da09373c4869e4b418606395c1f82cc49fc","read.context-sprint-plan-803f22a58171","complete-sprint-stories#search"]` · `story` `complete-sprint-stories` `#/steps/3` · `implementation` `route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe` `#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/post` · `acceptance` `["complete-sprint-stories__http__search__route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe__auth-unauthenticated","complete-sprint-stories__http__search__route.confirm.4bd11717-b411-5def-9ecf-edaeb99ebafe__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__search__input-missing-required-story_key","complete-sprint-stories__neg__search__input-missing-required-story_key#reject"]` · `acceptance` `["read.context-sprint-plan-803f22a58171","complete-sprint-stories#search"]`
- **验收步骤** 提供 `story_key` → 执行 `confirmConfirmationUserStory` → 观察 `client-obligation-189a391e9858428761c3e40965c5918bc94f0d4e2ed5b35c28317b221188cbc8`
- **停止条件** `4bd11717-b411-5def-9ecf-edaeb99ebafe`
- **客户端义务** `client-obligation-189a391e9858428761c3e40965c5918bc94f0d4e2ed5b35c28317b221188cbc8` · `6d80047d-f18e-5648-8a0e-ed97af2a7ca5` · `after-action` · `request` · `confirmConfirmationUserStory` · `real-client` · 预期 `{"fields":{"story_key":"SEARCH-12"},"forbidden":["backlog_id","confirmed_at","id"]}` · 来源 HTTP 义务 `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23search/status`
- **待确认** `backlog_id`、`confirmed_at`、`id`、`story_key` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a"></a>

## 登记验收评审确认

能力卡 [`cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a`](slices/cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a.json)

<a id="cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a--interaction-e29d7a418cc8e9b9dcddb7b2958854f9064a966ccf468d1405b8947990c2b541"></a>

### confirmConfirmationSprintReview

产品负责人按《验收评审申请》核对送审的用户故事，向研发团队出具《验收评审确认》。本次通过验收的故事共两个。

- **交互** `interaction-e29d7a418cc8e9b9dcddb7b2958854f9064a966ccf468d1405b8947990c2b541`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#review` · `complete-sprint-stories#accepted#discover`
- **关联任务** [`implementation-task-0cdb8f862a5e07d26570645cb3637d60d5233d984ba6a384f03e5978159d3d7e`](tasks.md#implementation-task-0cdb8f862a5e07d26570645cb3637d60d5233d984ba6a384f03e5978159d3d7e) · [`implementation-task-9fab68afb2be15c7dec69ad4f4db00de63025564a8cd29dae73597fc8793a541`](tasks.md#implementation-task-9fab68afb2be15c7dec69ad4f4db00de63025564a8cd29dae73597fc8793a541) · [`implementation-task-ebe149e048adbb6cfca577e4224b70eb24daf2004e1cc6bfc692b36dd0374b16`](tasks.md#implementation-task-ebe149e048adbb6cfca577e4224b70eb24daf2004e1cc6bfc692b36dd0374b16)
- **关联操作** `confirmConfirmationSprintReview`
- **来源** `story` `complete-sprint-stories` `#/steps/6` · `implementation` `route.confirm.5e4ad518-150f-5d1b-a9d7-4b40b596b95f` `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review~1confirmation/post` · `acceptance` `["complete-sprint-stories__http__accepted__route.confirm.5e4ad518-150f-5d1b-a9d7-4b40b596b95f__auth-unauthenticated","complete-sprint-stories__http__accepted__route.confirm.5e4ad518-150f-5d1b-a9d7-4b40b596b95f__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__accepted__input-missing-required-accepted_count","complete-sprint-stories__neg__accepted__input-missing-required-accepted_count#reject"]` · `acceptance` `["complete-sprint-stories__neg__accepted__state-duplicate-singleton","complete-sprint-stories__neg__accepted__state-duplicate-singleton#reject"]`
- **输入责任** `accepted_count` · `user` · `int` · 可写 · 必填
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f` · 来源 `service` · 详情读取 `route.read.5e4ad518-150f-5d1b-a9d7-4b40b596b95f`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.id` · 来源 `service` · 详情读取 `route.read.5e4ad518-150f-5d1b-a9d7-4b40b596b95f`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.confirmed_at` · 来源 `service` · 详情读取 `route.read.5e4ad518-150f-5d1b-a9d7-4b40b596b95f`
- **结果** `accepted` · `5e4ad518-150f-5d1b-a9d7-4b40b596b95f.accepted_count` · 来源 `service` · 详情读取 `route.read.5e4ad518-150f-5d1b-a9d7-4b40b596b95f`
- **失败与恢复** `authorization` · `["complete-sprint-stories__http__accepted__route.confirm.5e4ad518-150f-5d1b-a9d7-4b40b596b95f__auth-unauthenticated","complete-sprint-stories__http__accepted__route.confirm.5e4ad518-150f-5d1b-a9d7-4b40b596b95f__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["complete-sprint-stories__neg__accepted__input-missing-required-accepted_count","complete-sprint-stories__neg__accepted__input-missing-required-accepted_count#reject"]` · input.missing\_required · 字段 `/accepted_count` · 停止当前操作
- **失败与恢复** `conflict` · `["complete-sprint-stories__neg__accepted__state-duplicate-singleton","complete-sprint-stories__neg__accepted__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a--interaction-e29d7a418cc8e9b9dcddb7b2958854f9064a966ccf468d1405b8947990c2b541--f0d0c457b9cf83cd80319c8399d1954206ddf60eed3bffc30b4145e625ed849d"></a>

#### `complete-sprint-stories` / `complete-sprint-stories#accepted`

- **故事步骤** `complete-sprint-stories` · `accepted`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `confirmConfirmationSprintReview` · `POST /sprint-plans/{contractId}/sprint-review/confirmation` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review~1confirmation/post`
- **入口资格** 从 `complete-sprint-stories#accepted#discover` 提供的当前关系 `ev:confirm-sprint-review` 进入
- **场景前置** `complete-sprint-stories#review` · `complete-sprint-stories#accepted#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **用例请求值** `accepted_count` = `2`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationSprintReview` · `GET /sprint-review-confirmations/{sprintReviewConfirmationId}` · `#/paths/~1sprint-review-confirmations~1%7BsprintReviewConfirmationId%7D/get`
- **可读取的响应事实** `$["accepted_count"]` = `2` · `caller` · `$["confirmed_at"]` = `"2026-05-14T11:00:00Z"` · `service-time` · `$["id"]` = `"complete-sprint-stories-accepted"` · `service-id`
- **HTTP 义务** `complete-sprint-stories/complete-sprint-stories%23accepted/identity` · `complete-sprint-stories/complete-sprint-stories%23accepted/json-equal/%24%5B%22accepted_count%22%5D` · `complete-sprint-stories/complete-sprint-stories%23accepted/json-equal/%24%5B%22confirmed_at%22%5D` · `complete-sprint-stories/complete-sprint-stories%23accepted/json-equal/%24%5B%22id%22%5D` · `complete-sprint-stories/complete-sprint-stories%23accepted/link/curies` · `complete-sprint-stories/complete-sprint-stories%23accepted/link/ev%3Acontract` · `complete-sprint-stories/complete-sprint-stories%23accepted/link/ev%3Arequest` · `complete-sprint-stories/complete-sprint-stories%23accepted/link/self` · `complete-sprint-stories/complete-sprint-stories%23accepted/location` · `complete-sprint-stories/complete-sprint-stories%23accepted/schema` · `complete-sprint-stories/complete-sprint-stories%23accepted/status`
- **客户端验收场景** `["interaction-e29d7a418cc8e9b9dcddb7b2958854f9064a966ccf468d1405b8947990c2b541","complete-sprint-stories","complete-sprint-stories#accepted"]` · `story` `complete-sprint-stories` `#/steps/6` · `implementation` `route.confirm.5e4ad518-150f-5d1b-a9d7-4b40b596b95f` `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review~1confirmation/post` · `acceptance` `["complete-sprint-stories__http__accepted__route.confirm.5e4ad518-150f-5d1b-a9d7-4b40b596b95f__auth-unauthenticated","complete-sprint-stories__http__accepted__route.confirm.5e4ad518-150f-5d1b-a9d7-4b40b596b95f__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__accepted__input-missing-required-accepted_count","complete-sprint-stories__neg__accepted__input-missing-required-accepted_count#reject"]` · `acceptance` `["complete-sprint-stories__neg__accepted__state-duplicate-singleton","complete-sprint-stories__neg__accepted__state-duplicate-singleton#reject"]` · `acceptance` `["complete-sprint-stories","complete-sprint-stories#accepted"]`
- **验收步骤** 提供 `accepted_count` → 执行 `confirmConfirmationSprintReview` → 观察 `client-obligation-c43a8ad40f2f0e500301383a6aba0400fa73755488c133daf4e2745659cc6686`
- **停止条件** `5e4ad518-150f-5d1b-a9d7-4b40b596b95f`
- **客户端义务** `client-obligation-c43a8ad40f2f0e500301383a6aba0400fa73755488c133daf4e2745659cc6686` · `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db` · `after-action` · `request` · `confirmConfirmationSprintReview` · `real-client` · 预期 `{"fields":{"accepted_count":2},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `complete-sprint-stories/complete-sprint-stories%23accepted/status`
- **待确认** `accepted_count`、`confirmed_at`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-5e4ad518-150f-5d1b-a-ad6f2721cf4fcea4a50d84362000ae16a6892dd75ef3c9f1bc5bb3a1f757a68a--interaction-e29d7a418cc8e9b9dcddb7b2958854f9064a966ccf468d1405b8947990c2b541--e0fa07825c79026b14bab3e0f2b6a7ff8f827a2e1836750293c9b385f85a8dde"></a>

#### `read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#accepted`

- **故事步骤** `complete-sprint-stories` · `accepted`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `confirmConfirmationSprintReview` · `POST /sprint-plans/{contractId}/sprint-review/confirmation` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review~1confirmation/post`
- **入口资格** 从 `complete-sprint-stories#accepted#discover` 提供的当前关系 `ev:confirm-sprint-review` 进入
- **场景前置** `complete-sprint-stories#review` · `complete-sprint-stories#accepted#discover`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **用例请求值** `accepted_count` = `2`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request`
- **详情读取** `readConfirmationSprintReview` · `GET /sprint-review-confirmations/{sprintReviewConfirmationId}` · `#/paths/~1sprint-review-confirmations~1%7BsprintReviewConfirmationId%7D/get`
- **可读取的响应事实** `$["accepted_count"]` = `2` · `caller` · `$["confirmed_at"]` = `"2026-05-14T11:00:00Z"` · `service-time` · `$["id"]` = `"complete-sprint-stories-accepted"` · `service-id`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23accepted/identity` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23accepted/json-equal/%24%5B%22accepted_count%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23accepted/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23accepted/json-equal/%24%5B%22id%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23accepted/link/curies` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23accepted/link/ev%3Acontract` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23accepted/link/ev%3Arequest` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23accepted/link/self` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23accepted/location` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23accepted/schema` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23accepted/status`
- **客户端验收场景** `["interaction-e29d7a418cc8e9b9dcddb7b2958854f9064a966ccf468d1405b8947990c2b541","read.context-sprint-plan-803f22a58171","complete-sprint-stories#accepted"]` · `story` `complete-sprint-stories` `#/steps/6` · `implementation` `route.confirm.5e4ad518-150f-5d1b-a9d7-4b40b596b95f` `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review~1confirmation/post` · `acceptance` `["complete-sprint-stories__http__accepted__route.confirm.5e4ad518-150f-5d1b-a9d7-4b40b596b95f__auth-unauthenticated","complete-sprint-stories__http__accepted__route.confirm.5e4ad518-150f-5d1b-a9d7-4b40b596b95f__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__accepted__input-missing-required-accepted_count","complete-sprint-stories__neg__accepted__input-missing-required-accepted_count#reject"]` · `acceptance` `["complete-sprint-stories__neg__accepted__state-duplicate-singleton","complete-sprint-stories__neg__accepted__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-sprint-plan-803f22a58171","complete-sprint-stories#accepted"]`
- **验收步骤** 提供 `accepted_count` → 执行 `confirmConfirmationSprintReview` → 观察 `client-obligation-b7e8aecfcb83ec164bc832fae34a4785bcc44e593931b0beea65c5fb74450659`
- **停止条件** `5e4ad518-150f-5d1b-a9d7-4b40b596b95f`
- **客户端义务** `client-obligation-b7e8aecfcb83ec164bc832fae34a4785bcc44e593931b0beea65c5fb74450659` · `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db` · `after-action` · `request` · `confirmConfirmationSprintReview` · `real-client` · 预期 `{"fields":{"accepted_count":2},"forbidden":["confirmed_at","id"]}` · 来源 HTTP 义务 `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23accepted/status`
- **待确认** `accepted_count`、`confirmed_at`、`id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440"></a>

## 登记代办清单确认

能力卡 [`cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440`](slices/cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440.json)

<a id="cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440--interaction-41290fa3df7dcd6e22730e02b5b9879ba1bda9037c9c0c8a44c0a65d54212cc5"></a>

### confirmConfirmationBacklog

研发团队向产品负责人签发《代办清单确认》，认领《代办清单申请》中列出的工作。团队本轮承接两个用户故事。

- **交互** `interaction-41290fa3df7dcd6e22730e02b5b9879ba1bda9037c9c0c8a44c0a65d54212cc5`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#backlog` · `complete-sprint-stories#committed#discover`
- **关联任务** [`implementation-task-63766ce61c05aff52de56f6e069118dd912d9e9f5978c056d7db7a930f02db5e`](tasks.md#implementation-task-63766ce61c05aff52de56f6e069118dd912d9e9f5978c056d7db7a930f02db5e) · [`implementation-task-7c0e2e2a839ae802e8f959cba24191a9c4c24a6d9d3e9cae79698ddbef4be37e`](tasks.md#implementation-task-7c0e2e2a839ae802e8f959cba24191a9c4c24a6d9d3e9cae79698ddbef4be37e) · [`implementation-task-56750a355eaac855c88a207297b316cf12ee19c9366d383d8215e0c071662d56`](tasks.md#implementation-task-56750a355eaac855c88a207297b316cf12ee19c9366d383d8215e0c071662d56)
- **关联操作** `confirmConfirmationBacklog`
- **来源** `story` `complete-sprint-stories` `#/steps/2` · `implementation` `route.confirm.6532d0a5-1f5c-5ff1-b883-99ae4fccd044` `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog~1confirmation/post` · `acceptance` `["complete-sprint-stories__http__committed__route.confirm.6532d0a5-1f5c-5ff1-b883-99ae4fccd044__auth-unauthenticated","complete-sprint-stories__http__committed__route.confirm.6532d0a5-1f5c-5ff1-b883-99ae4fccd044__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__committed__state-duplicate-singleton","complete-sprint-stories__neg__committed__state-duplicate-singleton#reject"]`
- **输入责任** `request_id` · `service` · `id` · 禁填 · 选填 · derived
- **输入责任** `confirmed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044` · 来源 `service` · 详情读取 `route.read.6532d0a5-1f5c-5ff1-b883-99ae4fccd044`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.id` · 来源 `service` · 详情读取 `route.read.6532d0a5-1f5c-5ff1-b883-99ae4fccd044`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.confirmed_at` · 来源 `service` · 详情读取 `route.read.6532d0a5-1f5c-5ff1-b883-99ae4fccd044`
- **结果** `accepted` · `6532d0a5-1f5c-5ff1-b883-99ae4fccd044.request_id` · 来源 `service` · 详情读取 `route.read.6532d0a5-1f5c-5ff1-b883-99ae4fccd044`
- **失败与恢复** `authorization` · `["complete-sprint-stories__http__committed__route.confirm.6532d0a5-1f5c-5ff1-b883-99ae4fccd044__auth-unauthenticated","complete-sprint-stories__http__committed__route.confirm.6532d0a5-1f5c-5ff1-b883-99ae4fccd044__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["complete-sprint-stories__neg__committed__state-duplicate-singleton","complete-sprint-stories__neg__committed__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440--interaction-41290fa3df7dcd6e22730e02b5b9879ba1bda9037c9c0c8a44c0a65d54212cc5--20491029e0ed02f783cc9a453e6baabfb5b801b934f0b9bf97a0e6eb43a36b90"></a>

#### `complete-sprint-stories` / `complete-sprint-stories#committed`

- **故事步骤** `complete-sprint-stories` · `committed`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `confirmConfirmationBacklog` · `POST /sprint-plans/{contractId}/backlog/confirmation` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog~1confirmation/post`
- **入口资格** 从 `complete-sprint-stories#committed#discover` 提供的当前关系 `ev:confirm-backlog` 进入
- **场景前置** `complete-sprint-stories#backlog` · `complete-sprint-stories#committed#discover`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:confirm-user-story`
- **详情读取** `readConfirmationBacklog` · `GET /backlog-confirmations/{backlogConfirmationId}` · `#/paths/~1backlog-confirmations~1%7BbacklogConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-05-04T11:00:00Z"` · `service-time` · `$["id"]` = `"complete-sprint-stories-committed"` · `service-id` · `$["request_id"]` = `"complete-sprint-stories-backlog"` · `derived`
- **HTTP 义务** `complete-sprint-stories/complete-sprint-stories%23committed/identity` · `complete-sprint-stories/complete-sprint-stories%23committed/json-equal/%24%5B%22confirmed_at%22%5D` · `complete-sprint-stories/complete-sprint-stories%23committed/json-equal/%24%5B%22id%22%5D` · `complete-sprint-stories/complete-sprint-stories%23committed/json-equal/%24%5B%22request_id%22%5D` · `complete-sprint-stories/complete-sprint-stories%23committed/link/curies` · `complete-sprint-stories/complete-sprint-stories%23committed/link/ev%3Aconfirm-user-story` · `complete-sprint-stories/complete-sprint-stories%23committed/link/ev%3Acontract` · `complete-sprint-stories/complete-sprint-stories%23committed/link/ev%3Arequest` · `complete-sprint-stories/complete-sprint-stories%23committed/link/self` · `complete-sprint-stories/complete-sprint-stories%23committed/location` · `complete-sprint-stories/complete-sprint-stories%23committed/schema` · `complete-sprint-stories/complete-sprint-stories%23committed/status`
- **客户端验收场景** `["interaction-41290fa3df7dcd6e22730e02b5b9879ba1bda9037c9c0c8a44c0a65d54212cc5","complete-sprint-stories","complete-sprint-stories#committed"]` · `story` `complete-sprint-stories` `#/steps/2` · `implementation` `route.confirm.6532d0a5-1f5c-5ff1-b883-99ae4fccd044` `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog~1confirmation/post` · `acceptance` `["complete-sprint-stories__http__committed__route.confirm.6532d0a5-1f5c-5ff1-b883-99ae4fccd044__auth-unauthenticated","complete-sprint-stories__http__committed__route.confirm.6532d0a5-1f5c-5ff1-b883-99ae4fccd044__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__committed__state-duplicate-singleton","complete-sprint-stories__neg__committed__state-duplicate-singleton#reject"]` · `acceptance` `["complete-sprint-stories","complete-sprint-stories#committed"]`
- **验收步骤** 执行 `confirmConfirmationBacklog` → 观察 `client-obligation-2d65f934888686ec2934ac0084ee155cbda4332bb1ef1bacc4f8f54b310dffe2`
- **停止条件** `6532d0a5-1f5c-5ff1-b883-99ae4fccd044`
- **客户端义务** `client-obligation-2d65f934888686ec2934ac0084ee155cbda4332bb1ef1bacc4f8f54b310dffe2` · `6d80047d-f18e-5648-8a0e-ed97af2a7ca5` · `after-action` · `request` · `confirmConfirmationBacklog` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","request_id"]}` · 来源 HTTP 义务 `complete-sprint-stories/complete-sprint-stories%23committed/status`
- **待确认** `confirmed_at`、`id`、`request_id` 的界面展示要求尚未声明。

<a id="cap-write-route-confirm-6532d0a5-1f5c-5ff1-b-08963c81034bac37dd4769f6d91ddaa40f9ce2fc5521d096bc48dc52dd093440--interaction-41290fa3df7dcd6e22730e02b5b9879ba1bda9037c9c0c8a44c0a65d54212cc5--69b49237fcd03f337ac745a2bb83c1f8667895e42720487ee879426138cea0af"></a>

#### `read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#committed`

- **故事步骤** `complete-sprint-stories` · `committed`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `confirmConfirmationBacklog` · `POST /sprint-plans/{contractId}/backlog/confirmation` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog~1confirmation/post`
- **入口资格** 从 `complete-sprint-stories#committed#discover` 提供的当前关系 `ev:confirm-backlog` 进入
- **场景前置** `complete-sprint-stories#backlog` · `complete-sprint-stories#committed#discover`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract` · `ev:request` · `ev:confirm-user-story`
- **详情读取** `readConfirmationBacklog` · `GET /backlog-confirmations/{backlogConfirmationId}` · `#/paths/~1backlog-confirmations~1%7BbacklogConfirmationId%7D/get`
- **可读取的响应事实** `$["confirmed_at"]` = `"2026-05-04T11:00:00Z"` · `service-time` · `$["id"]` = `"complete-sprint-stories-committed"` · `service-id` · `$["request_id"]` = `"complete-sprint-stories-backlog"` · `derived`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/identity` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/json-equal/%24%5B%22confirmed_at%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/json-equal/%24%5B%22id%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/json-equal/%24%5B%22request_id%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/link/curies` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/link/ev%3Aconfirm-user-story` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/link/ev%3Acontract` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/link/ev%3Arequest` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/link/self` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/location` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/schema` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/status`
- **客户端验收场景** `["interaction-41290fa3df7dcd6e22730e02b5b9879ba1bda9037c9c0c8a44c0a65d54212cc5","read.context-sprint-plan-803f22a58171","complete-sprint-stories#committed"]` · `story` `complete-sprint-stories` `#/steps/2` · `implementation` `route.confirm.6532d0a5-1f5c-5ff1-b883-99ae4fccd044` `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog~1confirmation/post` · `acceptance` `["complete-sprint-stories__http__committed__route.confirm.6532d0a5-1f5c-5ff1-b883-99ae4fccd044__auth-unauthenticated","complete-sprint-stories__http__committed__route.confirm.6532d0a5-1f5c-5ff1-b883-99ae4fccd044__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__committed__state-duplicate-singleton","complete-sprint-stories__neg__committed__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-sprint-plan-803f22a58171","complete-sprint-stories#committed"]`
- **验收步骤** 执行 `confirmConfirmationBacklog` → 观察 `client-obligation-b89eaab28490ef73cdbb5a6211ec0085961eef87be07613633cd21258e099572`
- **停止条件** `6532d0a5-1f5c-5ff1-b883-99ae4fccd044`
- **客户端义务** `client-obligation-b89eaab28490ef73cdbb5a6211ec0085961eef87be07613633cd21258e099572` · `6d80047d-f18e-5648-8a0e-ed97af2a7ca5` · `after-action` · `request` · `confirmConfirmationBacklog` · `real-client` · 预期 `{"fields":{},"forbidden":["confirmed_at","id","request_id"]}` · 来源 HTTP 义务 `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23committed/status`
- **待确认** `confirmed_at`、`id`、`request_id` 的界面展示要求尚未声明。

<a id="cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee"></a>

## 发起代办清单申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee`](slices/cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee.json)

<a id="cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee--interaction-5a0ec80bf969c538d11517e443f32ce5d49c8d3e63db317180671d3314461544"></a>

### requestRequestBacklog

产品负责人按《迭代计划》向研发团队提交《代办清单申请》。本轮要求交付两个用户故事，截止时间为5月18日 10:00（UTC）。

- **交互** `interaction-5a0ec80bf969c538d11517e443f32ce5d49c8d3e63db317180671d3314461544`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **业务前置** `complete-sprint-stories#plan`
- **关联任务** [`implementation-task-ceac75a1e12f6ab9d25b7a437e0bceb6b45d2c20dc99633612cb49669109ba4a`](tasks.md#implementation-task-ceac75a1e12f6ab9d25b7a437e0bceb6b45d2c20dc99633612cb49669109ba4a) · [`implementation-task-069e4a2a1b72697a0e844aed8ac2393516635cc675ca8deb8d915f1e0d745b01`](tasks.md#implementation-task-069e4a2a1b72697a0e844aed8ac2393516635cc675ca8deb8d915f1e0d745b01) · [`implementation-task-267959d4eca3c16291d695a137b403a545b24bfbe77d60c0c1e92024a95b39f9`](tasks.md#implementation-task-267959d4eca3c16291d695a137b403a545b24bfbe77d60c0c1e92024a95b39f9)
- **关联操作** `requestRequestBacklog`
- **来源** `story` `complete-sprint-stories` `#/steps/1` · `implementation` `route.request.87334273-f3cc-5d16-98ea-a9010014d457` `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog/post` · `acceptance` `["complete-sprint-stories__http__backlog__route.request.87334273-f3cc-5d16-98ea-a9010014d457__auth-unauthenticated","complete-sprint-stories__http__backlog__route.request.87334273-f3cc-5d16-98ea-a9010014d457__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__backlog__input-missing-required-required_count","complete-sprint-stories__neg__backlog__input-missing-required-required_count#reject"]` · `acceptance` `["complete-sprint-stories__neg__backlog__state-duplicate-singleton","complete-sprint-stories__neg__backlog__state-duplicate-singleton#reject"]`
- **输入责任** `required_count` · `user` · `int` · 可写 · 必填
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457` · 来源 `service` · 详情读取 `route.read.87334273-f3cc-5d16-98ea-a9010014d457`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.id` · 来源 `service` · 详情读取 `route.read.87334273-f3cc-5d16-98ea-a9010014d457`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.started_at` · 来源 `service` · 详情读取 `route.read.87334273-f3cc-5d16-98ea-a9010014d457`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.expired_at` · 来源 `service` · 详情读取 `route.read.87334273-f3cc-5d16-98ea-a9010014d457`
- **结果** `accepted` · `87334273-f3cc-5d16-98ea-a9010014d457.required_count` · 来源 `service` · 详情读取 `route.read.87334273-f3cc-5d16-98ea-a9010014d457`
- **失败与恢复** `authorization` · `["complete-sprint-stories__http__backlog__route.request.87334273-f3cc-5d16-98ea-a9010014d457__auth-unauthenticated","complete-sprint-stories__http__backlog__route.request.87334273-f3cc-5d16-98ea-a9010014d457__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["complete-sprint-stories__neg__backlog__input-missing-required-required_count","complete-sprint-stories__neg__backlog__input-missing-required-required_count#reject"]` · input.missing\_required · 字段 `/required_count` · 停止当前操作
- **失败与恢复** `conflict` · `["complete-sprint-stories__neg__backlog__state-duplicate-singleton","complete-sprint-stories__neg__backlog__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee--interaction-5a0ec80bf969c538d11517e443f32ce5d49c8d3e63db317180671d3314461544--508bd3b0ff22fcbd2a64f2610768007cf699d6a686e1bc144499c80f3da05d20"></a>

#### `complete-sprint-stories` / `complete-sprint-stories#backlog`

- **故事步骤** `complete-sprint-stories` · `backlog`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `requestRequestBacklog` · `POST /sprint-plans/{contractId}/backlog` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog/post`
- **入口资格** 从 `complete-sprint-stories#plan` 提供的当前关系 `ev:request-backlog` 进入
- **场景前置** `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **用例请求值** `required_count` = `2`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-backlog`
- **详情读取** `readRequestBacklog` · `GET /backlog-requests/{backlogRequestId}` · `#/paths/~1backlog-requests~1%7BbacklogRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.backlog-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-05-18T10:00:00Z"` · `derived` · `$["id"]` = `"complete-sprint-stories-backlog"` · `service-id` · `$["required_count"]` = `2` · `caller` · `$["started_at"]` = `"2026-05-04T10:00:00Z"` · `service-time`
- **HTTP 义务** `complete-sprint-stories/complete-sprint-stories%23backlog/identity` · `complete-sprint-stories/complete-sprint-stories%23backlog/json-equal/%24%5B%22expired_at%22%5D` · `complete-sprint-stories/complete-sprint-stories%23backlog/json-equal/%24%5B%22id%22%5D` · `complete-sprint-stories/complete-sprint-stories%23backlog/json-equal/%24%5B%22required_count%22%5D` · `complete-sprint-stories/complete-sprint-stories%23backlog/json-equal/%24%5B%22started_at%22%5D` · `complete-sprint-stories/complete-sprint-stories%23backlog/link/curies` · `complete-sprint-stories/complete-sprint-stories%23backlog/link/ev%3Aconfirm-backlog` · `complete-sprint-stories/complete-sprint-stories%23backlog/link/ev%3Aconfirmations` · `complete-sprint-stories/complete-sprint-stories%23backlog/link/ev%3Acontract` · `complete-sprint-stories/complete-sprint-stories%23backlog/link/self` · `complete-sprint-stories/complete-sprint-stories%23backlog/location` · `complete-sprint-stories/complete-sprint-stories%23backlog/schema` · `complete-sprint-stories/complete-sprint-stories%23backlog/status`
- **客户端验收场景** `["interaction-5a0ec80bf969c538d11517e443f32ce5d49c8d3e63db317180671d3314461544","complete-sprint-stories","complete-sprint-stories#backlog"]` · `story` `complete-sprint-stories` `#/steps/1` · `implementation` `route.request.87334273-f3cc-5d16-98ea-a9010014d457` `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog/post` · `acceptance` `["complete-sprint-stories__http__backlog__route.request.87334273-f3cc-5d16-98ea-a9010014d457__auth-unauthenticated","complete-sprint-stories__http__backlog__route.request.87334273-f3cc-5d16-98ea-a9010014d457__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__backlog__input-missing-required-required_count","complete-sprint-stories__neg__backlog__input-missing-required-required_count#reject"]` · `acceptance` `["complete-sprint-stories__neg__backlog__state-duplicate-singleton","complete-sprint-stories__neg__backlog__state-duplicate-singleton#reject"]` · `acceptance` `["complete-sprint-stories","complete-sprint-stories#backlog"]`
- **验收步骤** 提供 `required_count` → 执行 `requestRequestBacklog` → 观察 `client-obligation-06d5cdde3729c62dc8f80b1e1d05c9abe68cafc3fec42bc73d08a8507c94524a`
- **停止条件** `87334273-f3cc-5d16-98ea-a9010014d457`
- **客户端义务** `client-obligation-06d5cdde3729c62dc8f80b1e1d05c9abe68cafc3fec42bc73d08a8507c94524a` · `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db` · `after-action` · `request` · `requestRequestBacklog` · `real-client` · 预期 `{"fields":{"required_count":2},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `complete-sprint-stories/complete-sprint-stories%23backlog/status`
- **待确认** `expired_at`、`id`、`required_count`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-87334273-f3cc-5d16-9-ad4d31251333f95b8386df11841f42561d2cd26443134e51f4c8c2d4125b6fee--interaction-5a0ec80bf969c538d11517e443f32ce5d49c8d3e63db317180671d3314461544--52ec25f63fc4c3882351b69755dcc3a454756cc6963c42e278c08a8efaf36ca4"></a>

#### `read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#backlog`

- **故事步骤** `complete-sprint-stories` · `backlog`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `requestRequestBacklog` · `POST /sprint-plans/{contractId}/backlog` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog/post`
- **入口资格** 从 `complete-sprint-stories#plan` 提供的当前关系 `ev:request-backlog` 进入
- **场景前置** `complete-sprint-stories#plan`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **用例请求值** `required_count` = `2`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:confirmations` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-backlog`
- **详情读取** `readRequestBacklog` · `GET /backlog-requests/{backlogRequestId}` · `#/paths/~1backlog-requests~1%7BbacklogRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **状态变化** `open` → `completed` · `on_emit` · `rule.backlog-completed`
- **可读取的响应事实** `$["expired_at"]` = `"2026-05-18T10:00:00Z"` · `derived` · `$["id"]` = `"complete-sprint-stories-backlog"` · `service-id` · `$["required_count"]` = `2` · `caller` · `$["started_at"]` = `"2026-05-04T10:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/identity` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/json-equal/%24%5B%22expired_at%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/json-equal/%24%5B%22id%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/json-equal/%24%5B%22required_count%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/json-equal/%24%5B%22started_at%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/link/curies` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/link/ev%3Aconfirm-backlog` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/link/ev%3Aconfirmations` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/link/ev%3Acontract` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/link/self` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/location` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/schema` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/status`
- **客户端验收场景** `["interaction-5a0ec80bf969c538d11517e443f32ce5d49c8d3e63db317180671d3314461544","read.context-sprint-plan-803f22a58171","complete-sprint-stories#backlog"]` · `story` `complete-sprint-stories` `#/steps/1` · `implementation` `route.request.87334273-f3cc-5d16-98ea-a9010014d457` `#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog/post` · `acceptance` `["complete-sprint-stories__http__backlog__route.request.87334273-f3cc-5d16-98ea-a9010014d457__auth-unauthenticated","complete-sprint-stories__http__backlog__route.request.87334273-f3cc-5d16-98ea-a9010014d457__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__backlog__input-missing-required-required_count","complete-sprint-stories__neg__backlog__input-missing-required-required_count#reject"]` · `acceptance` `["complete-sprint-stories__neg__backlog__state-duplicate-singleton","complete-sprint-stories__neg__backlog__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-sprint-plan-803f22a58171","complete-sprint-stories#backlog"]`
- **验收步骤** 提供 `required_count` → 执行 `requestRequestBacklog` → 观察 `client-obligation-7a8d7e82b38b9889cb4f79069c8d311efa2a61b363bb663fe55d33b038c7a1a0`
- **停止条件** `87334273-f3cc-5d16-98ea-a9010014d457`
- **客户端义务** `client-obligation-7a8d7e82b38b9889cb4f79069c8d311efa2a61b363bb663fe55d33b038c7a1a0` · `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db` · `after-action` · `request` · `requestRequestBacklog` · `real-client` · 预期 `{"fields":{"required_count":2},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23backlog/status`
- **待确认** `expired_at`、`id`、`required_count`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6"></a>

## 发起验收评审申请，开启一个有截止时间的履约窗口

能力卡 [`cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6`](slices/cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6.json)

<a id="cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6--interaction-c0bada32d5d2827b893663ffd6bb1bf440cf30b14e7290eaf0c1eb72fe116de0"></a>

### requestRequestSprintReview

研发团队凭 SEARCH-12 和 SAVE-08 的两份《用户故事确认》，向产品负责人提交《验收评审申请》。本次评审涵盖这两个故事，申请有效至5月15日 10:00（UTC）。

- **交互** `interaction-c0bada32d5d2827b893663ffd6bb1bf440cf30b14e7290eaf0c1eb72fe116de0`
- **角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **业务前置** `complete-sprint-stories#search` · `complete-sprint-stories#save`
- **关联任务** [`implementation-task-4d6a4cc79fbf0ccdc4d57ce27fdab6705fd79790df22b9fea06207b0302d3b5e`](tasks.md#implementation-task-4d6a4cc79fbf0ccdc4d57ce27fdab6705fd79790df22b9fea06207b0302d3b5e) · [`implementation-task-38df5f5ecc267d11555cf5bdad98961f1513a1e4d5ae913d4367b6146a4a4a7a`](tasks.md#implementation-task-38df5f5ecc267d11555cf5bdad98961f1513a1e4d5ae913d4367b6146a4a4a7a) · [`implementation-task-a1a9adc781c42b1ab7b774ec18f02ee8254285e206e0c67e0a24434698d07c11`](tasks.md#implementation-task-a1a9adc781c42b1ab7b774ec18f02ee8254285e206e0c67e0a24434698d07c11)
- **关联操作** `requestRequestSprintReview`
- **来源** `story` `complete-sprint-stories` `#/steps/5` · `implementation` `route.request.b62ac868-edc7-5dd9-a788-711fdf29b5b6` `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review/post` · `acceptance` `["complete-sprint-stories__http__review__route.request.b62ac868-edc7-5dd9-a788-711fdf29b5b6__auth-unauthenticated","complete-sprint-stories__http__review__route.request.b62ac868-edc7-5dd9-a788-711fdf29b5b6__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__review__state-duplicate-singleton","complete-sprint-stories__neg__review__state-duplicate-singleton#reject"]`
- **输入责任** `expired_at` · `service` · `timestamp` · 禁填 · 选填 · derived
- **输入责任** `started_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6` · 来源 `service` · 详情读取 `route.read.b62ac868-edc7-5dd9-a788-711fdf29b5b6`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.id` · 来源 `service` · 详情读取 `route.read.b62ac868-edc7-5dd9-a788-711fdf29b5b6`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.started_at` · 来源 `service` · 详情读取 `route.read.b62ac868-edc7-5dd9-a788-711fdf29b5b6`
- **结果** `accepted` · `b62ac868-edc7-5dd9-a788-711fdf29b5b6.expired_at` · 来源 `service` · 详情读取 `route.read.b62ac868-edc7-5dd9-a788-711fdf29b5b6`
- **失败与恢复** `authorization` · `["complete-sprint-stories__http__review__route.request.b62ac868-edc7-5dd9-a788-711fdf29b5b6__auth-unauthenticated","complete-sprint-stories__http__review__route.request.b62ac868-edc7-5dd9-a788-711fdf29b5b6__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `conflict` · `["complete-sprint-stories__neg__review__state-duplicate-singleton","complete-sprint-stories__neg__review__state-duplicate-singleton#reject"]` · state.duplicate\_singleton · 停止当前操作

<a id="cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6--interaction-c0bada32d5d2827b893663ffd6bb1bf440cf30b14e7290eaf0c1eb72fe116de0--d091a8d4c46929a40ed98f62e4b5c557508890e390e423198bc764eb9940ccee"></a>

#### `complete-sprint-stories` / `complete-sprint-stories#review`

- **故事步骤** `complete-sprint-stories` · `review`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `requestRequestSprintReview` · `POST /sprint-plans/{contractId}/sprint-review` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review/post`
- **入口资格** 从 `complete-sprint-stories#search` 提供的当前关系 `ev:request-sprint-review` 进入
- **场景前置** `complete-sprint-stories#search` · `complete-sprint-stories#save`
- **资源绑定** `contractId` 来自 `capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-sprint-review`
- **详情读取** `readRequestSprintReview` · `GET /sprint-review-requests/{sprintReviewRequestId}` · `#/paths/~1sprint-review-requests~1%7BsprintReviewRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-05-15T10:00:00Z"` · `derived` · `$["id"]` = `"complete-sprint-stories-review"` · `service-id` · `$["started_at"]` = `"2026-05-14T10:00:00Z"` · `service-time`
- **HTTP 义务** `complete-sprint-stories/complete-sprint-stories%23review/identity` · `complete-sprint-stories/complete-sprint-stories%23review/json-equal/%24%5B%22expired_at%22%5D` · `complete-sprint-stories/complete-sprint-stories%23review/json-equal/%24%5B%22id%22%5D` · `complete-sprint-stories/complete-sprint-stories%23review/json-equal/%24%5B%22started_at%22%5D` · `complete-sprint-stories/complete-sprint-stories%23review/link/curies` · `complete-sprint-stories/complete-sprint-stories%23review/link/ev%3Aconfirm-sprint-review` · `complete-sprint-stories/complete-sprint-stories%23review/link/ev%3Acontract` · `complete-sprint-stories/complete-sprint-stories%23review/link/self` · `complete-sprint-stories/complete-sprint-stories%23review/location` · `complete-sprint-stories/complete-sprint-stories%23review/schema` · `complete-sprint-stories/complete-sprint-stories%23review/status`
- **客户端验收场景** `["interaction-c0bada32d5d2827b893663ffd6bb1bf440cf30b14e7290eaf0c1eb72fe116de0","complete-sprint-stories","complete-sprint-stories#review"]` · `story` `complete-sprint-stories` `#/steps/5` · `implementation` `route.request.b62ac868-edc7-5dd9-a788-711fdf29b5b6` `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review/post` · `acceptance` `["complete-sprint-stories__http__review__route.request.b62ac868-edc7-5dd9-a788-711fdf29b5b6__auth-unauthenticated","complete-sprint-stories__http__review__route.request.b62ac868-edc7-5dd9-a788-711fdf29b5b6__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__review__state-duplicate-singleton","complete-sprint-stories__neg__review__state-duplicate-singleton#reject"]` · `acceptance` `["complete-sprint-stories","complete-sprint-stories#review"]`
- **验收步骤** 执行 `requestRequestSprintReview` → 观察 `client-obligation-7c7ad2ce8a7d9f9e0211ebb65c36b46d3a4647790fbccd953835a9694b0928af`
- **停止条件** `b62ac868-edc7-5dd9-a788-711fdf29b5b6`
- **客户端义务** `client-obligation-7c7ad2ce8a7d9f9e0211ebb65c36b46d3a4647790fbccd953835a9694b0928af` · `6d80047d-f18e-5648-8a0e-ed97af2a7ca5` · `after-action` · `request` · `requestRequestSprintReview` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `complete-sprint-stories/complete-sprint-stories%23review/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-route-request-b62ac868-edc7-5dd9-a-8b0dc6038352472943c0fa1df12e7738137dcc6a094978167cd73a497a665cf6--interaction-c0bada32d5d2827b893663ffd6bb1bf440cf30b14e7290eaf0c1eb72fe116de0--516329179011e0f2237673268f8d212c672b75fcb1947af6276a0fe4979ccf65"></a>

#### `read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#review`

- **故事步骤** `complete-sprint-stories` · `review`
- **执行角色** `6d80047d-f18e-5648-8a0e-ed97af2a7ca5`
- **入口操作** `requestRequestSprintReview` · `POST /sprint-plans/{contractId}/sprint-review` · `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review/post`
- **入口资格** 从 `complete-sprint-stories#search` 提供的当前关系 `ev:request-sprint-review` 进入
- **场景前置** `complete-sprint-stories#search` · `complete-sprint-stories#save`
- **资源绑定** `contractId` 来自 `complete-sprint-stories_capture_1_0`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `ev:contract`
- **响应中不可用的关系** `ev:confirm-sprint-review`
- **详情读取** `readRequestSprintReview` · `GET /sprint-review-requests/{sprintReviewRequestId}` · `#/paths/~1sprint-review-requests~1%7BsprintReviewRequestId%7D/get`
- **初始及终止状态** `requestState` · `open` · `completed` · `breached`
- **可读取的响应事实** `$["expired_at"]` = `"2026-05-15T10:00:00Z"` · `derived` · `$["id"]` = `"complete-sprint-stories-review"` · `service-id` · `$["started_at"]` = `"2026-05-14T10:00:00Z"` · `service-time`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23review/identity` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23review/json-equal/%24%5B%22expired_at%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23review/json-equal/%24%5B%22id%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23review/json-equal/%24%5B%22started_at%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23review/link/curies` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23review/link/ev%3Aconfirm-sprint-review` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23review/link/ev%3Acontract` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23review/link/self` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23review/location` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23review/schema` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23review/status`
- **客户端验收场景** `["interaction-c0bada32d5d2827b893663ffd6bb1bf440cf30b14e7290eaf0c1eb72fe116de0","read.context-sprint-plan-803f22a58171","complete-sprint-stories#review"]` · `story` `complete-sprint-stories` `#/steps/5` · `implementation` `route.request.b62ac868-edc7-5dd9-a788-711fdf29b5b6` `#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review/post` · `acceptance` `["complete-sprint-stories__http__review__route.request.b62ac868-edc7-5dd9-a788-711fdf29b5b6__auth-unauthenticated","complete-sprint-stories__http__review__route.request.b62ac868-edc7-5dd9-a788-711fdf29b5b6__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__review__state-duplicate-singleton","complete-sprint-stories__neg__review__state-duplicate-singleton#reject"]` · `acceptance` `["read.context-sprint-plan-803f22a58171","complete-sprint-stories#review"]`
- **验收步骤** 执行 `requestRequestSprintReview` → 观察 `client-obligation-14caa45d310498343ae295697b1881306c3505dfa4d9d8c0846451195880d3b9`
- **停止条件** `b62ac868-edc7-5dd9-a788-711fdf29b5b6`
- **客户端义务** `client-obligation-14caa45d310498343ae295697b1881306c3505dfa4d9d8c0846451195880d3b9` · `6d80047d-f18e-5648-8a0e-ed97af2a7ca5` · `after-action` · `request` · `requestRequestSprintReview` · `real-client` · 预期 `{"fields":{},"forbidden":["expired_at","id","started_at"]}` · 来源 HTTP 义务 `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23review/status`
- **待确认** `expired_at`、`id`、`started_at` 的界面展示要求尚未声明。

<a id="cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee"></a>

## 签署迭代计划，双方权责自此成立

能力卡 [`cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee`](slices/cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee.json)

<a id="cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee--interaction-55a5c1452ad48a227673db72d2399adc27880e2b4de3f7e1d0085a82f637d864"></a>

### signContractSprintPlan

产品负责人（产品经理）与研发团队（工程小组）在5月4日 09:00（UTC）签署《迭代计划》。双方将这轮迭代登记为 SPR-12。

- **交互** `interaction-55a5c1452ad48a227673db72d2399adc27880e2b4de3f7e1d0085a82f637d864`
- **角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **关联任务** [`implementation-task-4fd95cce14757157b47039e95fa19b70500cda576875f30169b8e455db206a2f`](tasks.md#implementation-task-4fd95cce14757157b47039e95fa19b70500cda576875f30169b8e455db206a2f) · [`implementation-task-efb4b7cff9f340583538ea220c2acd70e018702462705c9bd09abfcda031d1e9`](tasks.md#implementation-task-efb4b7cff9f340583538ea220c2acd70e018702462705c9bd09abfcda031d1e9) · [`implementation-task-370150c329b384e55b6727159e0219abaa8199a6142d4c93f97fe697c065bc4c`](tasks.md#implementation-task-370150c329b384e55b6727159e0219abaa8199a6142d4c93f97fe697c065bc4c)
- **关联操作** `signContractSprintPlan`
- **来源** `story` `complete-sprint-stories` `#/steps/0` · `implementation` `route.sign.add8c65a-297f-5e90-9c89-b9ee9a2df439` `#/paths/~1sprint-plans/post` · `acceptance` `["complete-sprint-stories__http__plan__route.sign.add8c65a-297f-5e90-9c89-b9ee9a2df439__auth-unauthenticated","complete-sprint-stories__http__plan__route.sign.add8c65a-297f-5e90-9c89-b9ee9a2df439__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__plan__input-missing-required-sprint_code","complete-sprint-stories__neg__plan__input-missing-required-sprint_code#reject"]`
- **输入责任** `sprint_code` · `user` · `string` · 可写 · 必填
- **输入责任** `signed_at` · `service` · `timestamp` · 禁填 · 选填 · service-time
- **输入责任** `id` · `service` · `id` · 禁填 · 选填 · service-id
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439` · 来源 `service` · 详情读取 `route.read.add8c65a-297f-5e90-9c89-b9ee9a2df439`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.id` · 来源 `service` · 详情读取 `route.read.add8c65a-297f-5e90-9c89-b9ee9a2df439`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.signed_at` · 来源 `service` · 详情读取 `route.read.add8c65a-297f-5e90-9c89-b9ee9a2df439`
- **结果** `accepted` · `add8c65a-297f-5e90-9c89-b9ee9a2df439.sprint_code` · 来源 `service` · 详情读取 `route.read.add8c65a-297f-5e90-9c89-b9ee9a2df439`
- **失败与恢复** `authorization` · `["complete-sprint-stories__http__plan__route.sign.add8c65a-297f-5e90-9c89-b9ee9a2df439__auth-unauthenticated","complete-sprint-stories__http__plan__route.sign.add8c65a-297f-5e90-9c89-b9ee9a2df439__auth-unauthenticated#check"]` · auth.unauthenticated · 停止当前操作
- **失败与恢复** `field` · `["complete-sprint-stories__neg__plan__input-missing-required-sprint_code","complete-sprint-stories__neg__plan__input-missing-required-sprint_code#reject"]` · input.missing\_required · 字段 `/sprint_code` · 停止当前操作

<a id="cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee--interaction-55a5c1452ad48a227673db72d2399adc27880e2b4de3f7e1d0085a82f637d864--c991e60c75e026a13cf74e5ec10c93c2a0425f213e2f91af6fe7b92fb873cf7f"></a>

#### `complete-sprint-stories` / `complete-sprint-stories#plan`

- **故事步骤** `complete-sprint-stories` · `plan`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `signContractSprintPlan` · `POST /sprint-plans` · `#/paths/~1sprint-plans/post`
- **用例请求值** `sprint_code` = `"SPR-12"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:request-backlog`
- **响应中不可用的关系** `ev:request-sprint-review`
- **详情读取** `readContractSprintPlan` · `GET /sprint-plans/{contractId}` · `#/paths/~1sprint-plans~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["id"]` = `"complete-sprint-stories-plan"` · `service-id` · `$["signed_at"]` = `"2026-05-04T09:00:00Z"` · `service-time` · `$["sprint_code"]` = `"SPR-12"` · `caller`
- **HTTP 义务** `complete-sprint-stories/complete-sprint-stories%23plan/identity` · `complete-sprint-stories/complete-sprint-stories%23plan/json-equal/%24%5B%22id%22%5D` · `complete-sprint-stories/complete-sprint-stories%23plan/json-equal/%24%5B%22signed_at%22%5D` · `complete-sprint-stories/complete-sprint-stories%23plan/json-equal/%24%5B%22sprint_code%22%5D` · `complete-sprint-stories/complete-sprint-stories%23plan/link/collection` · `complete-sprint-stories/complete-sprint-stories%23plan/link/curies` · `complete-sprint-stories/complete-sprint-stories%23plan/link/ev%3Arequest-backlog` · `complete-sprint-stories/complete-sprint-stories%23plan/link/ev%3Arequest-sprint-review` · `complete-sprint-stories/complete-sprint-stories%23plan/link/self` · `complete-sprint-stories/complete-sprint-stories%23plan/location` · `complete-sprint-stories/complete-sprint-stories%23plan/schema` · `complete-sprint-stories/complete-sprint-stories%23plan/status`
- **客户端验收场景** `["interaction-55a5c1452ad48a227673db72d2399adc27880e2b4de3f7e1d0085a82f637d864","complete-sprint-stories","complete-sprint-stories#plan"]` · `story` `complete-sprint-stories` `#/steps/0` · `implementation` `route.sign.add8c65a-297f-5e90-9c89-b9ee9a2df439` `#/paths/~1sprint-plans/post` · `acceptance` `["complete-sprint-stories__http__plan__route.sign.add8c65a-297f-5e90-9c89-b9ee9a2df439__auth-unauthenticated","complete-sprint-stories__http__plan__route.sign.add8c65a-297f-5e90-9c89-b9ee9a2df439__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__plan__input-missing-required-sprint_code","complete-sprint-stories__neg__plan__input-missing-required-sprint_code#reject"]` · `acceptance` `["complete-sprint-stories","complete-sprint-stories#plan"]`
- **验收步骤** 提供 `sprint_code` → 执行 `signContractSprintPlan` → 观察 `client-obligation-afc87cec1c4d3c63376562ef90efebc446d0c80762e1ec6f064d0a3b522c9cf3`
- **停止条件** `add8c65a-297f-5e90-9c89-b9ee9a2df439`
- **客户端义务** `client-obligation-afc87cec1c4d3c63376562ef90efebc446d0c80762e1ec6f064d0a3b522c9cf3` · `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db` · `after-action` · `request` · `signContractSprintPlan` · `real-client` · 预期 `{"fields":{"sprint_code":"SPR-12"},"forbidden":["id","signed_at"]}` · 来源 HTTP 义务 `complete-sprint-stories/complete-sprint-stories%23plan/status`
- **待确认** `id`、`signed_at`、`sprint_code` 的界面展示要求尚未声明。

<a id="cap-write-sign-add8c65a-297f-5e90-9c89-b9ee9-4f53e744f6501420ac96005b0a0f3ebc23f81efdea4076f8c69fcf97a5eb42ee--interaction-55a5c1452ad48a227673db72d2399adc27880e2b4de3f7e1d0085a82f637d864--6390ee3404149f72007a329147e40166d39cb80ab6ff3672610bced3350df173"></a>

#### `read.context-sprint-plan-803f22a58171` / `complete-sprint-stories#plan`

- **故事步骤** `complete-sprint-stories` · `plan`
- **执行角色** `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db`
- **入口操作** `signContractSprintPlan` · `POST /sprint-plans` · `#/paths/~1sprint-plans/post`
- **用例请求值** `sprint_code` = `"SPR-12"`
- **响应状态** `201`
- **响应提供的关系** `self` · `curies` · `collection` · `ev:request-backlog`
- **响应中不可用的关系** `ev:request-sprint-review`
- **详情读取** `readContractSprintPlan` · `GET /sprint-plans/{contractId}` · `#/paths/~1sprint-plans~1%7BcontractId%7D/get`
- **可读取的响应事实** `$["id"]` = `"complete-sprint-stories-plan"` · `service-id` · `$["signed_at"]` = `"2026-05-04T09:00:00Z"` · `service-time` · `$["sprint_code"]` = `"SPR-12"` · `caller`
- **HTTP 义务** `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/identity` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/json-equal/%24%5B%22id%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/json-equal/%24%5B%22signed_at%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/json-equal/%24%5B%22sprint_code%22%5D` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/link/collection` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/link/curies` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/link/ev%3Arequest-backlog` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/link/ev%3Arequest-sprint-review` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/link/self` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/location` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/schema` · `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/status`
- **客户端验收场景** `["interaction-55a5c1452ad48a227673db72d2399adc27880e2b4de3f7e1d0085a82f637d864","read.context-sprint-plan-803f22a58171","complete-sprint-stories#plan"]` · `story` `complete-sprint-stories` `#/steps/0` · `implementation` `route.sign.add8c65a-297f-5e90-9c89-b9ee9a2df439` `#/paths/~1sprint-plans/post` · `acceptance` `["complete-sprint-stories__http__plan__route.sign.add8c65a-297f-5e90-9c89-b9ee9a2df439__auth-unauthenticated","complete-sprint-stories__http__plan__route.sign.add8c65a-297f-5e90-9c89-b9ee9a2df439__auth-unauthenticated#check"]` · `acceptance` `["complete-sprint-stories__neg__plan__input-missing-required-sprint_code","complete-sprint-stories__neg__plan__input-missing-required-sprint_code#reject"]` · `acceptance` `["read.context-sprint-plan-803f22a58171","complete-sprint-stories#plan"]`
- **验收步骤** 提供 `sprint_code` → 执行 `signContractSprintPlan` → 观察 `client-obligation-f2a1959b98793cc83fd1ed3cc6d5ad3801d2e38a12e4cd3db43f400be25bd86e`
- **停止条件** `add8c65a-297f-5e90-9c89-b9ee9a2df439`
- **客户端义务** `client-obligation-f2a1959b98793cc83fd1ed3cc6d5ad3801d2e38a12e4cd3db43f400be25bd86e` · `72f5ec6e-678d-5ec2-b2a5-74d1260cf7db` · `after-action` · `request` · `signContractSprintPlan` · `real-client` · 预期 `{"fields":{"sprint_code":"SPR-12"},"forbidden":["id","signed_at"]}` · 来源 HTTP 义务 `read.context-sprint-plan-803f22a58171/complete-sprint-stories%23plan/status`
- **待确认** `id`、`signed_at`、`sprint_code` 的界面展示要求尚未声明。

## 待确认与未编译

- `unsupported` Service discovery has no separate domain implementation.（`api.root`、`getApiRoot`）
- `missing-observation` No authored client observation for listConfirmationUserStory.（`cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26`、`interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-1"]`、`["interaction-32e2c18ad8a5dd64b0b43411fe094fd0589a581a2eae66beee8b32c785f3c623","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-1"]`）
- `missing-observation` No authored client observation for listConfirmationUserStory.（`cap-read-route-list-4bd11717-b411-5def-9ecf--8048f2e4fe9b38515065bfd0ec3c33de595636dbe1d1ba04d2d76a283376fb26`、`interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-2"]`、`["interaction-d1759ea195de3c4f4f073ab88c422c9199616806a97aa2d0411b9652c2d6eace","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-2"]`）
- `missing-observation` No authored client observation for listContractSprintPlan.（`cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e`、`interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-4"]`、`["interaction-641c340c1898e2d717f711de3a2f236d4086ad67b02e958e2d525469e7c53e89","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-4"]`）
- `missing-observation` No authored client observation for listContractSprintPlan.（`cap-read-route-list-add8c65a-297f-5e90-9c89--0f6384dbb171c428faff90284cdc7cb84ea225f096f722eac2a8eb05e0082e9e`、`interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-3"]`、`["interaction-fe6af7540fc1295854717ff22d6eb5d833c36b3704cfb9172329be522ca0b143","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-3"]`）
- `missing-observation` No authored client observation for readConfirmationUserStory.（`cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd`、`interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-17"]`、`["interaction-84927419f45863d191a3d17c81dadc815a496b7162a72215b5f4c6030326eff0","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-17"]`）
- `missing-observation` No authored client observation for readConfirmationUserStory.（`cap-read-route-read-4bd11717-b411-5def-9ecf--7bee0e462691986fcfd7e9b445a81c0a33c77e67f36f97fdc67d93a5e71b47dd`、`interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-18"]`、`["interaction-a0cbec37b68298cbb2437099efd94112b4caf80de61df86e9e485cda534ff0d4","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-18"]`）
- `missing-observation` No authored client observation for readConfirmationSprintReview.（`cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32`、`interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-15"]`、`["interaction-26fcc11147ca7ec04ef6b5b27fb70c21fc3f45fe4e8a40cf54e9983d2fa8bb03","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-15"]`）
- `missing-observation` No authored client observation for readConfirmationSprintReview.（`cap-read-route-read-5e4ad518-150f-5d1b-a9d7--d7bbc3f8d63346789aa8244f2559d3455218f8aa78897d4bd967da9ab53dda32`、`interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-16"]`、`["interaction-ab15fe9b3501dc72e5ca1eabc89e4d73f912642fe53856e1956ed7323e133647","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-16"]`）
- `missing-observation` No authored client observation for readConfirmationBacklog.（`cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8`、`interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-14"]`、`["interaction-9d37c55c6b546c77398a9ea10826662b3c36e322e4b3f9c83694c64917bf46cc","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-14"]`）
- `missing-observation` No authored client observation for readConfirmationBacklog.（`cap-read-route-read-6532d0a5-1f5c-5ff1-b883--3953f12eec3c9b8eea0054c2d7d2b751358054e2349ea05e846fc275287612f8`、`interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-13"]`、`["interaction-f7ba49f37ab4c54629ef038cb06053c60d80507a3435471dea8f636339b19f10","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-13"]`）
- `missing-observation` No authored client observation for readRequestBacklog.（`cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b`、`interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-22"]`、`["interaction-6fc0082eecb298603e1a67112ab5d1a5055ad4c1dbf44abcd862dc4f5c381e7b","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-22"]`）
- `missing-observation` No authored client observation for readRequestBacklog.（`cap-read-route-read-87334273-f3cc-5d16-98ea--ca300e2bfb4961a4e59e0c8740b662416aebe860428df6e3dec712383a156c5b`、`interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-21"]`、`["interaction-e508f310d380478bb790b373cc424828da8bab3547b3a8b6a6b281b43bf96a5d","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-21"]`）
- `missing-observation` No authored client observation for readContractSprintPlan.（`cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7`、`interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-20"]`、`["interaction-4ad89032dfc582b37fd6b73d2987a9a9ee61370fa877a33ced746b9a0a675fac","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-20"]`）
- `missing-observation` No authored client observation for readContractSprintPlan.（`cap-read-route-read-add8c65a-297f-5e90-9c89--9f80d876b61d8e94376f2d2da0ee844c2ce5ee9d76f659804df5d83e4fd673f7`、`interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-19"]`、`["interaction-6717223aaa834ee02c66cd142e44d57e1a039be2643b4497066bb4dec71b2115","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-19"]`）
- `missing-observation` No authored client observation for readRequestSprintReview.（`cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc`、`interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-24"]`、`["interaction-15bff2693892f353a09410e248f9d43f0b8adad68bec341b4ce7eda37a6a2965","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-24"]`）
- `missing-observation` No authored client observation for readRequestSprintReview.（`cap-read-route-read-b62ac868-edc7-5dd9-a788--5c3d1cfa89744165c9152474f0a778e532f01eee2ae9c20338d7f9d4ccf1abdc`、`interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-23"]`、`["interaction-c3b7ec496f019b28d5d1001e0733eccb7e153dc753e08dc4fa9e3d2ca7654a9b","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-23"]`）
- `missing-observation` No authored client observation for read-from-request.backlogConfirmationBacklog.（`cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c`、`interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-10"]`、`["interaction-35af86ff854aea0d3d1555d0d823513f23148f29c3b59d926601c4220a55d4f6","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-10"]`）
- `missing-observation` No authored client observation for read-from-request.backlogConfirmationBacklog.（`cap-read-route-read-from-87334273-f3cc-5d16--61182cb60e8267dba8fc3b1cbf0828f0e7e7926a773f61bf44096754e4ef677c`、`interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-9"]`、`["interaction-3e8db4b8e4df37f9cc29b11a0f5ed92588a5e5137db06f04a9c8a6dc32dda318","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-9"]`）
- `missing-observation` No authored client observation for read-from-contract.sprint-planRequestBacklog.（`cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53`、`interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-5"]`、`["interaction-b40d988d8a5f0a97d2a13507decc2b66b17de3816b205329b7610cf71910ca28","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-5"]`）
- `missing-observation` No authored client observation for read-from-contract.sprint-planRequestBacklog.（`cap-read-route-read-from-add8c65a-297f-5e90--afff9e95918721e77afbb7d559fce724e9b3ac08c0c5716e5113ced612614f53`、`interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-6"]`、`["interaction-f4fcad3b92bcaea6a5fbef590761b957a7d7e1e70e40425050a1e413d8e60e1e","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-6"]`）
- `missing-observation` No authored client observation for read-from-contract.sprint-planRequestSprintReview.（`cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd`、`interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-8"]`、`["interaction-4ef0282ee39ca0a2222c9c26d35e004517ee36932e65dc83de36e9ce7c71b534","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-8"]`）
- `missing-observation` No authored client observation for read-from-contract.sprint-planRequestSprintReview.（`cap-read-route-read-from-add8c65a-297f-5e90--ca438408467c809be68b63b51eedfd5397eda6eaa3559b5bc743b2448ce8d9dd`、`interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-7"]`、`["interaction-7eda708ada2fb477f0b503781793420ca70b79061663811404c45ae229783aad","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-7"]`）
- `missing-observation` No authored client observation for read-from-request.sprint-reviewConfirmationSprintReview.（`cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0`、`interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-11"]`、`["interaction-5783fc78cce92701f386f9f9d6916f60fe6b6197a47329b86d408864227c60b9","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-11"]`）
- `missing-observation` No authored client observation for read-from-request.sprint-reviewConfirmationSprintReview.（`cap-read-route-read-from-b62ac868-edc7-5dd9--593c00f01e9d9f4d82d37ef38414cf7ee70c02ae22e49016850aad6efec08ef0`、`interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a`、`["read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-12"]`、`["interaction-b61c2e07c2018503084f0664a1018dbd4dfb4656598988adb5d1e2a2ff29e07a","read.context-sprint-plan-803f22a58171","read.context-sprint-plan-803f22a58171#get-12"]`）
