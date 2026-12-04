# 研发敏捷迭代交付

## 业务背景

产品负责人与研发团队签订迭代计划 `SPR-12`，约定交付两个用户故事。研发团队认领一次代办清单，再把每个已完成的用户故事登记到同一张清单确认上。

## 核心建模模式

`complete-sprint-stories` 依次登记 `SEARCH-12` 和 `SAVE-08`。两张确认都带有服务端从清单确认派生的 `backlog_id`。完成规则按清单编号和迭代窗口筛选，核对故事数量及编号唯一性。研发团队随后提交两个故事供评审，产品负责人签发验收确认。

| 操作                 | 接口                                                   |
| -------------------- | ------------------------------------------------------ |
| 认领本轮清单一次     | `POST /sprint-plans/{contractId}/backlog/confirmation` |
| 逐条登记用户故事     | `POST /sprint-plans/{contractId}/user-stories`         |
| 查询本轮已登记的故事 | `GET /sprint-plans/{contractId}/user-stories`          |

## 产物流转与探索入口

- [完整故事报告](.evidence/stories/story.md) · [OpenAPI 3.1 契约](.evidence/delivery/release/openapi.json) · [HTTP 验收套件](.evidence/acceptance/evidence-acceptance.json)

## 运行案例

先在仓库根目录完成 `pnpm install` 和 `pnpm nx build cli`，然后执行以下三条命令。

```sh
pnpm evidence check --workspace examples/sprint-delivery --scope 0e734d86-6623-589b-8f66-9e064000d5e0
pnpm evidence story --workspace examples/sprint-delivery --flow complete-sprint-stories
pnpm evidence export --workspace examples/sprint-delivery --verify
```

## 在桌面端体验

打开 `examples/sprint-delivery`，按 `Cmd/Ctrl+3` 进入业务流。播放 `complete-sprint-stories`，查看两份用户故事确认的清单编号。选中评审申请，推演只完成一个故事时还缺哪项交付。卡片按当前模型的规则显示，也可以用「和 AI 一起续写异常分支」讨论尚未建模的情况。
