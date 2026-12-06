---
title: evidence-cel 表达式引擎与静态分析库
description: 基于原生 CEL 的表达式编译与求值、实体绑定强类型检查、编辑器诊断（CelDiagnostic）与精度安全的 JSON 值编解码。
docType: library
nxProjects:
  - evidence-cel
nxTargets:
  - evidence-cel:build
  - evidence-cel:test
  - evidence-cel:typecheck
  - evidence-cel:lint
covers:
  - libs/evidence-cel/src/index.ts
  - libs/evidence-cel/src/engine/ast.ts
---

# `evidence-cel` 表达式引擎与静态分析库

`@evidence-poc/evidence-cel` 是 Evidence Framework 的通用 CEL 规则引擎与静态分析包（`layer:domain`、`platform:universal`、`scope:model`），基于 `@marcbachmann/cel-js` 为桌面表达式编辑器、模型门禁与离线故事推演提供**同一套原生 CEL 编译求值、类型检查、词法诊断与无损 JSON 值转换**。

- **运行环境**：纯计算零 I/O，可在浏览器、Electron 渲染进程与 Node 服务端直接导入；同时提供子路径 `@evidence-poc/evidence-cel/ast` 暴露原生 AST 遍历与词法引用解析。
- **源码位置**：[`libs/evidence-cel`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-cel) · 公开入口为 `@evidence-poc/evidence-cel` 与 `@evidence-poc/evidence-cel/ast`。

### 明确非目标（Non-Goals）

为保持规则引擎纯净且可跨端复用，本包**刻意不包含**以下能力：

- **领域图结构、属性血缘 DAG 与模型变更**：`DomainGraph` 与属性溯源（`analyzeTraceability`）归属 `evidence-model-core`。
- **磁盘读写、系统时钟与网络调用**：`evaluateRuleOnExample` 显式要求调用方传入 `asOf` 时标，绝不读取宿主机时钟或文件。
- **后端状态机或持久层模拟**：编译期样例求值只作为规则预演的 Oracle，不替代真实服务实现与 HTTP 黑盒验收。

## 1. 最小可运行闭环

下面的自包含示例展示了如何编译并运行原生 CEL 表达式、使用 `celValueToJson` 安全转换精度整数，以及用 `analyzeRule` / `analyzeCelExpression` 与 `evaluateRuleOnExample` 对规则执行静态检查和样例求值：

```ts
import { analyzeCelExpression, analyzeRule, celValueToJson, compileCelExpression, evaluateRuleOnExample, type CelCandidate } from '@evidence-poc/evidence-cel';
import { createEmptyDomainModel, type RuleAST } from '@evidence-poc/evidence-schema';

const contextId = 'c4ba2d7b-cf05-58b9-95e4-d24365c36c34';
const orderId = '7a1f3e20-9b44-4c68-8f12-1e3a9d5b6c01';

const model = createEmptyDomainModel({
  id: 'cel-demo',
  name: 'CEL Demo',
  version: '1.0.0',
  entryContextRefs: [contextId],
});
model.entities.push({
  type: 'entity',
  id: orderId,
  key: 'contract.order',
  category: 'evidence',
  kind: 'contract',
  contextRef: contextId,
  name: 'OrderContract',
  label: '采购订单',
  attributes: [
    { name: 'quantity', label: '数量', meaning: '采购件数', valueType: 'int', required: true },
    { name: 'unit_price_minor', label: '单价（分）', meaning: '单价', valueType: 'int', required: true },
    { name: 'total_minor', label: '总价（分）', meaning: '总价', valueType: 'int', derivedByRuleRef: 'rule.order-total' },
  ],
});

const rule: RuleAST = {
  type: 'rule',
  id: 'rule.order-total',
  kind: 'derivation',
  label: '计算订单总价',
  description: '单价乘以数量',
  contextRef: contextId,
  bindings: { order: { ref: orderId } },
  expression: 'order.quantity * order.unit_price_minor',
  resultType: 'int',
  target: { entityRef: orderId, attribute: 'total_minor' },
};

// 1) 直接编译求值，并经过 celValueToJson 处理 bigint / Timestamp / Duration
const compiled = compileCelExpression(rule.expression);
const raw = compiled.evaluate({ order: { quantity: 3n, unit_price_minor: 1500n } });
console.log(celValueToJson(raw)); // => 4500

// 2) 强类型检查（返回 undefined 表示绑定、宏元素类型与返回类型全部匹配）
console.log(analyzeRule(model, rule)); // => undefined

// 3) 编辑器词法诊断：精确返回 UTF-16 offset 与诊断码
const candidates: CelCandidate[] = [
  {
    alias: 'order',
    label: '采购订单',
    ref: orderId,
    attributes: [
      { name: 'quantity', label: '数量', valueType: 'int' },
      { name: 'unit_price_minor', label: '单价（分）', valueType: 'int' },
    ],
  },
];
const analysis = analyzeCelExpression({ expression: 'order.quantity * order.missing_attr', candidates });
console.log(analysis.ok, analysis.diagnostics[0]?.code);
// => false 'cel.unknownAttribute'

// 4) 带类型校验与显式业务时钟的样例求值
const evaluated = evaluateRuleOnExample(model, rule, {
  bindings: { order: { quantity: 3, unit_price_minor: 1500 } },
  asOf: '2026-01-01T00:00:00Z',
});
console.log(evaluated); // => 4500
```

> **64 位整数与精度边界**：`evaluateRuleOnExample` 与 `celValueToJson` 会将 JS 安全整数范围（`±Number.MAX_SAFE_INTEGER`）内的 `bigint` 转为 `number`，超出安全范围的 `int64` / `uint64` 自动保留为精确十进制字符串，避免浮点舍入产生误判。

## 2. 常见误用对比（Do / Don't）

编写或集成 CEL 规则时，最常见的问题来自类型边界、集合宏作用域与 JSON 序列化。下面 5 组对比总结了关键约束：

| 主题                         | 推荐写法（Do）                                                                                    | 避免写法（Don't）                                                           | 对应机制 / 报错                                    |
| :--------------------------- | :------------------------------------------------------------------------------------------------ | :-------------------------------------------------------------------------- | :------------------------------------------------- |
| **先静态分析再运行求值**     | 同时调用 `analyzeCelExpression` 与 `analyzeRule` 校验未知别名、未建模属性与返回类型               | 只调用 `compileCelExpression`（仅做语法解析）直到运行期才发现字段名或类型错 | `cel.undeclaredIdentifier`、`cel.unknownAttribute` |
| **集合绑定用 CEL 宏遍历**    | 对 `cardinality: 'many'` 绑定使用 `confirmations.exists(c, c.confirmed_at <= request.expired_at)` | 对列表绑定直接点访问 `confirmations.confirmed_at`                           | `analyzeRule` 类型检查失败                         |
| **统一经过 JSON 边界编解码** | 用 `celValueToJson(value)` 转换 `bigint`、`Date`、`Duration`、`UnsignedInt` 与 `Map`              | 直接对 `evaluate` 返回值执行 `JSON.stringify`（遇到 `bigint` 会直接抛错）   | `TypeError` / `result is not JSON`                 |
| **显式传入业务时钟 `asOf`**  | 在 `evaluateRuleOnExample` 中传入标准 RFC 3339 `asOf`，并与绑定的 `now` / `asOf` 保持一致         | 省略 `asOf` 或向 `now` 绑定传入与 `inputs.asOf` 不同的时间戳                | `'now' must use asOf` / RFC 3339 校验              |
| **通过子路径导入 AST 工具**  | 从 `@evidence-poc/evidence-cel/ast` 导入 `walkCelAst`、`resolveCelReference` 与 `ParseError`      | 深链 `libs/evidence-cel/src/engine/ast.ts` 或自行用正则匹配表达式中的属性名 | 漏判 `filter` / `map` 宏局部别名作用域             |

## 3. 核心 API 速查

### 3.1 编译、求值与样例 Oracle（`@evidence-poc/evidence-cel`）

- **`compileCelExpression(source)`**：返回 `CompiledCel`（含原生 `expr`、`evaluate(activation)` 与自由标识符集合 `identifiers()`，自动将 RFC 3339 字符串转为 `Date`）。
- **`evaluateCelExpression(source, activation)`**：单次编译并求值的便捷入口。
- **`evaluateRuleOnExample(model, rule, inputs)`**：基于 `ExampleRuleInputs`（`bindings`、`asOf`、可选 `absentEvidenceRefs`）完成输入类型校验、缺失凭证 `no_such_key` 语义降级为 `false`（布尔规则）及输出 JSON 序列化检查。

### 3.2 值编解码与类型校验（`@evidence-poc/evidence-cel`）

- **`celValueToJson(value)`**：将 CEL 运行时值（`Date`、`Duration`、`UnsignedInt`、`bigint`、`Map`、`Uint8Array` 等）无损转为合法 JSON 值。
- **`validateTypedValue(value, valueType)`**：按 FM 值类型表校验值是否合法（支持 `bool`、`int`、`uint`、`double`、`decimal`、`string`、`bytes`、`enum`、`timestamp`、`date`、`duration`、`id`、`list`、`map`、`money`），合法返回 `null`，否则返回原因字符串。

### 3.3 静态分析、候选集与模板（`@evidence-poc/evidence-cel`）

- **`analyzeCelExpression({ expression, candidates })`**：返回 `CelAnalysis`（`ok`、按字符偏移排序的 `CelDiagnostic[]`、`identifiers` 与解析过宏别名的 `memberReads`）。注意传入**未 trim** 的编辑器原文，以便 `offset` / `length` 与 CodeMirror 对齐。
- **`analyzeRule(model, rule)`**：结合模型实体属性定义构建强类型 CEL `Environment`，校验绑定存在性、集合宏元素字段及 `resultType` 兼容性；通过返回 `undefined`，失败返回错误信息。
- **候选绑定与模板**：`collectCelCandidates`、`bindingsForAliases`、`aliasFor`、`derivationRuleOf`、`completionExpressionFor(request, confirmation)`（生成标准的履约完成判定时间窗表达式）。

### 3.4 原生 AST 工具（`@evidence-poc/evidence-cel/ast`）

- **`walkCelAst(ast, visit)`**：按源码顺序遍历原生 `ASTNode`，自动维护 `CEL_COLLECTION_MACROS`（`all`、`exists`、`exists_one`、`filter`、`map`）与 `cel.bind` 的词法作用域 `CelScope`，避免把宏局部变量误认为外部自由标识符。
- **`resolveCelReference(node, scope)`**：透过宏别名与无损 `filter` / 恒等 `map` 还原出底层 `{ root, members, iterated }`，供属性级血缘追溯使用。
- **异常与类型**：导出 `ParseError`、`ASTNode`、`CelScope`、`CelReference`、`CEL_COLLECTION_MACROS`。

## 4. 常见错误与诊断排查表

| 诊断码 / 返回值                             | 触发原因                                                                               | 修复方向                                                          |
| :------------------------------------------ | :------------------------------------------------------------------------------------- | :---------------------------------------------------------------- |
| `cel.empty`                                 | 规则表达式为空或仅含空白字符                                                           | 补全有效 CEL 表达式，明确派生或判定逻辑                           |
| `cel.syntaxError`                           | 表达式存在括号不匹配、非法运算符等语法错误（`ParseError`）                             | 根据 `diagnostic.offset` / `length` 定位语法错误位置并修正        |
| `cel.undeclaredIdentifier`                  | 表达式引用了未在 `rule.bindings` 或 `candidates` 中声明的根标识符                      | 在规则 `bindings` 中显式绑定该实体或运行时参数，或改用已声明别名  |
| `cel.unknownAttribute`                      | 读取的属性名不在对应绑定实体的 `attributes` 列表中                                     | 核对实体属性 `name` 拼写，或先在目标实体上补建该属性              |
| `analyzeRule` 返回非空字符串                | 绑定实体缺失、表达式字段类型冲突、列表误用点访问，或返回值与 `rule.resultType` 不一致  | 对照报错信息调整 `resultType`、修正类型转换或改用 CEL 集合宏      |
| `evaluateRuleOnExample` 抛出参数 / 时钟错误 | `asOf` 非 RFC 3339 时间戳、`bindings` 缺少/多余别名，或输入不满足 `validateTypedValue` | 传入合法 UTC/带偏移 RFC 3339 时间戳并补齐规则声明的绑定与字段类型 |

## 5. 开发与验证命令

```sh
pnpm nx build evidence-cel
pnpm nx test evidence-cel
pnpm nx typecheck evidence-cel
pnpm nx lint evidence-cel
```

## 延伸阅读

- [模块二：模型构建、CEL 派生与静态门禁](/architecture/model-and-derivation) — 了解 `evidence-cel` 如何与 `DomainGraph` 和静态门禁配合。
- [锁定 CEL 服务端派生值与能力输出](/how-to/cel-derivation) — 结合业务场景学习如何防止客户端覆盖服务端派生字段。
- [校验错误码与阶段门禁排查手册](/reference/diagnostics) — 查阅与规则、血缘及派生相关的全链路诊断编码。
