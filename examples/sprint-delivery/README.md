# 研发敏捷迭代交付

产品负责人与研发团队签订迭代计划 `SPR-12`，约定交付两个用户故事。研发团队认领一次代办清单，再把每个已完成的用户故事登记到同一张清单确认上。

`complete-sprint-stories` 依次登记 `SEARCH-12` 和 `SAVE-08`。两张确认都带有服务端从清单确认派生的 `backlog_id`。完成规则按清单编号和迭代窗口筛选，核对故事数量及编号唯一性。研发团队随后提交两个故事供评审，产品负责人签发验收确认。

| 操作                 | 接口                                                   |
| -------------------- | ------------------------------------------------------ |
| 认领本轮清单一次     | `POST /sprint-plans/{contractId}/backlog/confirmation` |
| 逐条登记用户故事     | `POST /sprint-plans/{contractId}/user-stories`         |
| 查询本轮已登记的故事 | `GET /sprint-plans/{contractId}/user-stories`          |

```sh
pnpm nx build cli
pnpm evidence check --workspace examples/sprint-delivery --scope 0e734d86-6623-589b-8f66-9e064000d5e0
pnpm evidence story --workspace examples/sprint-delivery --flow complete-sprint-stories --no-ai
pnpm evidence export --workspace examples/sprint-delivery --verify
```
