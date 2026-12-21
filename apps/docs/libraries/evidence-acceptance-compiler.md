---
title: evidence-acceptance-compiler
description: 在浏览器中安全编译验收流程、超媒体导航、网络覆盖率与路由负向用例。
docType: library
nxProjects:
  - evidence-acceptance-compiler
nxTargets:
  - evidence-acceptance-compiler:build
  - evidence-acceptance-compiler:test
  - evidence-acceptance-compiler:typecheck
  - evidence-acceptance-compiler:lint
covers:
  - libs/evidence-acceptance-compiler/src/index.ts
  - libs/evidence-acceptance-compiler/src/projectSuite.ts
  - libs/evidence-acceptance-compiler/src/negativeDefenses.ts
  - libs/evidence-acceptance-compiler/src/purity.spec.ts
---

# `evidence-acceptance-compiler`

使用 `@evidence/acceptance-compiler` 在内存中编译已校验模型。根入口可直接用于浏览器，不读写磁盘、不启动进程，也不执行 HTTP 测试。Nx 标记为 `layer:projection` 和 `surface:browser-safe`；由于依赖 Node 包的浏览器安全入口 `evidence-api/delivery`，仍保留 `platform:node`。

- `compileAcceptancePlan` 从已校验模型和生效的交付策略编译工具无关的计划，保留完整执行步骤、前置链路、导航、断言和覆盖情况。`validateAcceptancePlan` 校验序列化版本及引用绑定。
- `negativeDefensesOf` 和 `routeNegativeCasesOf` 为桌面提供路由级检查；`byNegativeStatus` 和 `groupRouteNegativeCases` 供界面分组展示。
- `acceptanceTiers` 与 `negativeDerivationRules` 定义阶段与规则的规范顺序；`expandPath` 和 `domainSeedResourceId` 让编译与执行使用同一套路径与资源寻址方式。

使用 [`evidence-acceptance`](/libraries/evidence-acceptance) 执行 HTTP 验收与生成 Bruno 产物。`src/purity.spec.ts` 检查编译器的浏览器构建是否包含 Node 内置模块。

```sh
pnpm nx run-many -t lint,typecheck,test -p evidence-acceptance-compiler
```
