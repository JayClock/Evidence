# 业务故事

> 业务示例 · 非真实凭证

## 故事列表与分支

- **研发迭代交付**
  - 一次认领清单，交付两个用户故事 \(complete\-sprint\-stories\)

## 研发迭代交付

<a id="story-complete-sprint-stories"></a>

### 一次认领清单，交付两个用户故事

**业务目标**：逐步核对一次认领清单，交付两个用户故事中的单据流转、经办责任与履约依据。

#### 1. 产品负责人签署《迭代计划》

2026年5月4日 09:00 UTC · 产品负责人（产品经理） → 研发团队（工程小组）

[`signContractSprintPlan`](../delivery/release/openapi.json#/paths/~1sprint-plans/post) · `ev:sign-sprint-plan`

产品负责人（产品经理）与研发团队（工程小组）在5月4日 09:00（UTC）签署《迭代计划》。双方将这轮迭代登记为 SPR\-12。

##### 迭代计划

- 签订时间：2026年5月4日 09:00 UTC
- 迭代编号：SPR\-12

> **协同待办**：待产品负责人接续代办清单申请。

#### 2. 产品负责人提交《代办清单申请》

2026年5月4日 10:00 UTC · 产品负责人（产品经理） → 研发团队（工程小组）

[`requestRequestBacklog`](../delivery/release/openapi.json#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog/post) · `ev:request-backlog`

- **承接第 1 步**：产品负责人签署《迭代计划》

产品负责人按《迭代计划》向研发团队提交《代办清单申请》。本轮要求交付两个用户故事，截止时间为5月18日 10:00（UTC）。

##### 代办清单申请

- 约定完成的故事数：2
- 发起时间：2026年5月4日 10:00 UTC
- 截止时间：2026年5月18日 10:00 UTC（按「代办清单申请自发起起 336 小时有效」自动核算）

> **协同待办**：待研发团队于2026年5月18日 10:00 UTC前接续代办清单确认、用户故事确认。

#### 3. 研发团队签发《代办清单确认》

2026年5月4日 11:00 UTC · 研发团队（工程小组） → 产品负责人（产品经理）

[`confirmConfirmationBacklog`](../delivery/release/openapi.json#/paths/~1sprint-plans~1%7BcontractId%7D~1backlog~1confirmation/post) · `ev:confirm-backlog`

- **承接第 2 步**：产品负责人提交《代办清单申请》

研发团队向产品负责人签发《代办清单确认》，认领《代办清单申请》中列出的工作。团队本轮承接两个用户故事。

##### 代办清单确认

- 确认时间：2026年5月4日 11:00 UTC
- 清单申请编号：《代办清单申请》（按「认领时记录清单申请编号」自动核算）

> **协同待办**：待研发团队接续用户故事确认。

#### 4. 研发团队登记《用户故事确认》

2026年5月9日 12:00 UTC · 研发团队（工程小组） → 产品负责人（产品经理）

[`confirmConfirmationUserStory`](../delivery/release/openapi.json#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/post) · `ev:confirm-user-story`

- **承接第 3 步**：研发团队签发《代办清单确认》

研发团队向产品负责人登记《用户故事确认》，确认 SEARCH\-12 已完成。这条完成记录归在团队已认领的《代办清单确认》下。

##### 用户故事确认

- 确认时间：2026年5月9日 12:00 UTC
- 用户故事编号：SEARCH\-12
- 清单确认编号：《代办清单确认》（按「用户故事登记在已认领的清单下」自动核算）

> **协同待办**：待研发团队接续验收评审申请。

#### 5. 研发团队登记《用户故事确认》

2026年5月13日 12:00 UTC · 研发团队（工程小组） → 产品负责人（产品经理）

[`confirmConfirmationUserStory`](../delivery/release/openapi.json#/paths/~1sprint-plans~1%7BcontractId%7D~1user-stories/post) · `ev:confirm-user-story`

- **承接第 3 步**：研发团队签发《代办清单确认》

研发团队向产品负责人登记《用户故事确认》，确认 SAVE\-08 已完成。这条完成记录引用了团队认领的《代办清单确认》。

##### 用户故事确认

- 确认时间：2026年5月13日 12:00 UTC
- 用户故事编号：SAVE\-08
- 清单确认编号：《代办清单确认》（按「用户故事登记在已认领的清单下」自动核算）

> **协同待办**：待研发团队接续验收评审申请。

#### 6. 研发团队提交《验收评审申请》

2026年5月14日 10:00 UTC · 研发团队（工程小组） → 产品负责人（产品经理）

[`requestRequestSprintReview`](../delivery/release/openapi.json#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review/post) · `ev:request-sprint-review`

- **承接第 4 步**：研发团队登记《用户故事确认》
- **承接第 5 步**：研发团队登记《用户故事确认》

研发团队凭 SEARCH\-12 和 SAVE\-08 的两份《用户故事确认》，向产品负责人提交《验收评审申请》。本次评审涵盖这两个故事，申请有效至5月15日 10:00（UTC）。

##### 验收评审申请

- 发起时间：2026年5月14日 10:00 UTC
- 截止时间：2026年5月15日 10:00 UTC（按「验收评审申请自发起起 24 小时有效」自动核算）

> **协同待办**：待产品负责人于2026年5月15日 10:00 UTC前接续验收评审确认。

#### 7. 产品负责人出具《验收评审确认》

2026年5月14日 11:00 UTC · 产品负责人（产品经理） → 研发团队（工程小组）

[`confirmConfirmationSprintReview`](../delivery/release/openapi.json#/paths/~1sprint-plans~1%7BcontractId%7D~1sprint-review~1confirmation/post) · `ev:confirm-sprint-review`

- **承接第 6 步**：研发团队提交《验收评审申请》

产品负责人按《验收评审申请》核对送审的用户故事，向研发团队出具《验收评审确认》。本次通过验收的故事共两个。

##### 验收评审确认

- 验收通过的故事数：2
- 确认时间：2026年5月14日 11:00 UTC
