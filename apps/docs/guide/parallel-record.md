---
title: 采购协同：并行研发实录
description: 从四条独立开工记录、过程 PR 和同版验收报告，复算按货号查订单的并行区间，查看等待和返工。
docType: guide
---

<script setup>
import ParallelRecord from '../.vitepress/theme/ParallelRecord.vue'
</script>

# 采购协同：并行研发实录

采购方和供货方都要按货号找到自己能看的订单，再打开合同。四个 AI 助手分别从同一提交开工。**后端还没交付，验收线就已[登记八项预期](https://github.com/evidence-modeling/Evidence/issues/88#issuecomment-8000607573)。** 前端也在同一时段写页面，不必等服务上线。

[实录与原始事件 #87](https://github.com/evidence-modeling/Evidence/issues/87) · [当时的产品规格](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/docs/product.md#读取需求) · [集成 PR #8](https://github.com/evidence-modeling/example-commodity-rfp/pull/8) · [当前看板](https://github.com/users/JayClock/projects/2/views/2)

<ParallelRecord />

## 什么可以先做，什么必须等

[业务发布物](https://github.com/evidence-modeling/example-commodity-rfp/blob/fe4d5aef366a328a4d332c707c046b2aedf9ad5a/.evidence/INDEX.md)已经定义订单身份和合同详情。原列表不支持货号筛选。开工前，四条线约定新增应用查询 `GET /app/orders`：在当前主体和角色可见的订单里精确查货号，先计数再分页，详情仍跟随合同链接。没有改业务契约。

| 工作线                                                              | 可以独立交付                                 | 必须等到汇合才知道                                                                                                                                                      |
| ------------------------------------------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [产品 #89](https://github.com/evidence-modeling/Evidence/issues/89) | 两种角色怎么查、如何返回、空态和错误怎么区分 | 正式页面的键盘操作和反馈是否符合[评审单](https://github.com/evidence-modeling/example-commodity-rfp/blob/fc21edccddbc2b1fbe9b68be54dcad28b623b336/docs/order-search.md) |
| [后端 #90](https://github.com/evidence-modeling/Evidence/issues/90) | 主体隔离、精确计数、排序和游标               | 两个主体的真实数据翻页后是否仍然隔离                                                                                                                                    |
| [前端 #91](https://github.com/evidence-modeling/Evidence/issues/91) | 按约定做筛选、翻页和返回，用临时响应试交互   | 换成真实服务能否按返回的链接打开正确合同                                                                                                                                |
| [验收 #88](https://github.com/evidence-modeling/Evidence/issues/88) | 独立写好五项 API 和三项页面检查              | 在同一版 MySQL、Spring Boot 和 Vue 上执行的结果                                                                                                                         |

## 首次执行为什么没通过

第一次[被 Maven 仓库的 403 阻断](https://github.com/evidence-modeling/Evidence/issues/87#issuecomment-8000936664)。换用镜像，代码没变，五项 API 通过，三个页面用例都在输入货号时失败。**表单和输入框同名**，验收者无法唯一定位输入框。

[第一次返工](https://github.com/evidence-modeling/Evidence/issues/91#issuecomment-8000955933)区分了表单和输入框，按产品要求增加了焦点断言。结果发现返回列表时丢了原行，窄屏测试还混用了两种文本读取方式。[第二次返工](https://github.com/evidence-modeling/Evidence/issues/91#issuecomment-8001047925)保留原行地址，前后都比较可见文本，保留完整行与焦点检查。

[最后一次本机报告](https://github.com/evidence-modeling/example-commodity-rfp/pull/8#issuecomment-8001076083)：模型 5/5、工程 17/17、业务 HTTP 117/117，Playwright 14/14（含原来的六项）。无已观察到的业务契约偏差。产品仍待人工评审，独立部署 DoD 未测。各版 CI 单独列出，不与本机拼分。

## 怎样复算

在 Evidence 仓库根目录运行，仅读取随站点提交的快照。每条线按 GitHub 领取到交付的 UTC 时间计，含起点不含终点，扣除明确登记的阻塞。至少两线同时工作的区间只算一次。集成等待单独计，不能从每个人的区间里再减一次。

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs';
import { measure } from './apps/docs/scripts/parallel-record.mjs';
const data = JSON.parse(readFileSync('apps/docs/.vitepress/theme/order-search.json', 'utf8'));
const m = measure(data);
console.log(m.overlap, m.allFour, m.first - m.start, m.integrationWait);
console.table(m.results.map(({ run, passed, expected, missing }) => ({ run, passed, expected, unobserved: missing.length })));
JS
```

依次输出重叠秒数、四线并行秒数、首份交付耗时和集成等待秒数。分母固定为事前登记的八项，未测不算通过。没有独立人工介入日志，次数未知。这次[并行研发](../concepts/parallel-development)只覆盖 [#49](https://github.com/evidence-modeling/Evidence/issues/49) 的订单查询，不代表工作台、待办和时间线已完成，也不是 [#52 对照实验](https://github.com/evidence-modeling/Evidence/issues/52)，不能据此推断节省了多少工时。
