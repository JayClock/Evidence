---
title: evidence-cel Library
description: Native CEL compilation and evaluation, strongly-typed rule checking, editor diagnostics (CelDiagnostic), and precision-safe JSON value codecs.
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

# `evidence-cel` Library

`@evidence-poc/evidence-cel` is the universal CEL expression engine and static analysis package of Evidence Framework (`layer:domain`, `platform:universal`, `scope:model`). Built on `@marcbachmann/cel-js`, it supplies **a single native CEL compiler/evaluator, static type checker, lexical diagnostics, and lossless JSON boundary codecs** for the desktop expression editor, model gates, and offline story replay.

- **Runtime Boundary**: Pure computation with zero I/O—safe in browsers, Electron renderers, and Node services. Exposes both the root entrypoint `@evidence-poc/evidence-cel` and the AST subpath `@evidence-poc/evidence-cel/ast`.
- **Source**: [`libs/evidence-cel`](https://github.com/JayClock/Evidence/tree/main/libs/evidence-cel) · public exports live at `.` and `./ast`.

### Explicit Non-Goals

To keep the rule engine pure and cross-runtime, this package **deliberately excludes**:

- **Domain graphs, attribute lineage DAGs, and model mutations**: `DomainGraph` and `analyzeTraceability` belong to `evidence-model-core`.
- **Disk I/O, host clocks, and network requests**: `evaluateRuleOnExample` requires an explicit `asOf` timestamp and never reads system time or files.
- **Backend state-machine simulation**: Compile-time example evaluation acts only as a deterministic rule oracle and never replaces real service implementations or HTTP acceptance.

## 1. Minimal Runnable Loop

The self-contained example below compiles and evaluates a native CEL expression, converts results safely via `celValueToJson`, runs static type & lexical checks with `analyzeRule` and `analyzeCelExpression`, and evaluates typed example bindings with `evaluateRuleOnExample`:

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
    { name: 'quantity', label: '数量', meaning: 'Order quantity', valueType: 'int', required: true },
    { name: 'unit_price_minor', label: '单价（分）', meaning: 'Unit price', valueType: 'int', required: true },
    { name: 'total_minor', label: '总价（分）', meaning: 'Total price', valueType: 'int', derivedByRuleRef: 'rule.order-total' },
  ],
});

const rule: RuleAST = {
  type: 'rule',
  id: 'rule.order-total',
  kind: 'derivation',
  label: 'Compute Order Total',
  description: 'Multiply quantity by unit price',
  contextRef: contextId,
  bindings: { order: { ref: orderId } },
  expression: 'order.quantity * order.unit_price_minor',
  resultType: 'int',
  target: { entityRef: orderId, attribute: 'total_minor' },
};

// 1) Direct compile & evaluate, converting bigint / Timestamp / Duration via celValueToJson
const compiled = compileCelExpression(rule.expression);
const raw = compiled.evaluate({ order: { quantity: 3n, unit_price_minor: 1500n } });
console.log(celValueToJson(raw)); // => 4500

// 2) Strongly-typed check (undefined means bindings, macro element types, and return type match)
console.log(analyzeRule(model, rule)); // => undefined

// 3) Editor lexical diagnostics with exact UTF-16 offsets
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

// 4) Compile-time example evaluation with typed input validation and explicit clock
const evaluated = evaluateRuleOnExample(model, rule, {
  bindings: { order: { quantity: 3, unit_price_minor: 1500 } },
  asOf: '2026-01-01T00:00:00Z',
});
console.log(evaluated); // => 4500
```

> **64-bit Integer Precision**: Both `evaluateRuleOnExample` and `celValueToJson` keep `bigint` values within `±Number.MAX_SAFE_INTEGER` as JS numbers while preserving wider `int64`/`uint64` values as exact decimal strings, preventing floating-point rounding drift.

## 2. Common Pitfalls (Do / Don't)

Most CEL integration errors stem from type mismatches, collection macro scoping, or raw `JSON.stringify` on runtime values. These five pairs cover the core rules:

| Topic                        | Do                                                                                                                       | Don't                                                                                | Enforced By / Error                                |
| :--------------------------- | :----------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------- | :------------------------------------------------- |
| **Static checks first**      | Run both `analyzeCelExpression` and `analyzeRule` to catch undeclared aliases, unknown attributes, and return mismatches | Rely solely on `compileCelExpression` (syntax-only) until runtime evaluation throws  | `cel.undeclaredIdentifier`, `cel.unknownAttribute` |
| **Iterate `many` bindings**  | Use CEL collection macros (`confirmations.exists(c, c.confirmed_at <= request.expired_at)`)                              | Access attributes directly on a collection binding (`confirmations.confirmed_at`)    | `analyzeRule` type check error                     |
| **JSON boundary conversion** | Pass runtime values through `celValueToJson` for `bigint`, `Date`, `Duration`, `UnsignedInt`, and `Map`                  | Call `JSON.stringify` directly on raw CEL outputs (throws on `bigint`)               | `TypeError` / `result is not JSON`                 |
| **Explicit `asOf` clock**    | Pass an RFC 3339 `asOf` to `evaluateRuleOnExample` matching any `now` / `asOf` runtime binding                           | Omit `asOf` or pass a different value into the `now` binding than `inputs.asOf`      | `'now' must use asOf` / RFC 3339 check             |
| **Subpath AST imports**      | Import `walkCelAst`, `resolveCelReference`, and `ParseError` from `@evidence-poc/evidence-cel/ast`                       | Deep-import internal source files or scan expression identifiers with ad-hoc regexes | Misses `filter` / `map` macro local scopes         |

## 3. Core API Quick Reference

### 3.1 Compilation, Evaluation & Example Oracle (`@evidence-poc/evidence-cel`)

- **`compileCelExpression(source)`**: Returns a `CompiledCel` (`expr`, `evaluate(activation)`, and free `identifiers()`, converting RFC 3339 strings to `Date`).
- **`evaluateCelExpression(source, activation)`**: Convenience single-shot compile + evaluate helper.
- **`evaluateRuleOnExample(model, rule, inputs)`**: Evaluates a `RuleAST` against `ExampleRuleInputs` (`bindings`, `asOf`, optional `absentEvidenceRefs`), validates typed inputs, treats missing-receipt `no_such_key` on boolean rules as `false`, and asserts JSON-safe output.

### 3.2 Value Codec & Validation (`@evidence-poc/evidence-cel`)

- **`celValueToJson(value)`**: Losslessly converts CEL runtime types (`Date`, `Duration`, `UnsignedInt`, `bigint`, `Map`, `Uint8Array`) to JSON-safe values.
- **`validateTypedValue(value, valueType)`**: Validates a value against FM `ValueType` rules (`bool`, `int`, `uint`, `double`, `decimal`, `string`, `bytes`, `enum`, `timestamp`, `date`, `duration`, `id`, `list`, `map`, `money`); returns `null` when valid or a failure reason.

### 3.3 Static Analysis, Candidates & Templates (`@evidence-poc/evidence-cel`)

- **`analyzeCelExpression({ expression, candidates })`**: Returns `CelAnalysis` (`ok`, offset-sorted `CelDiagnostic[]`, `identifiers`, and macro-resolved `memberReads`). Pass untrimmed source text so offsets match CodeMirror ranges.
- **`analyzeRule(model, rule)`**: Type-checks bindings, collection macro element types, and `resultType` compatibility against entity definitions; returns `undefined` on success or an error string.
- **Candidates & Templates**: `collectCelCandidates`, `bindingsForAliases`, `aliasFor`, `derivationRuleOf`, and `completionExpressionFor(request, confirmation)` (generates canonical time-window completion expressions).

### 3.4 Native AST Utilities (`@evidence-poc/evidence-cel/ast`)

- **`walkCelAst(ast, visit)`**: Walks native `ASTNode`s in source order while tracking lexical scopes for `CEL_COLLECTION_MACROS` (`all`, `exists`, `exists_one`, `filter`, `map`) and `cel.bind`.
- **`resolveCelReference(node, scope)`**: Resolves member reads back through macro aliases and identity `filter`/`map` chains to `{ root, members, iterated }`.
- **Errors & Types**: `ParseError`, `ASTNode`, `CelScope`, `CelReference`, `CEL_COLLECTION_MACROS`.

## 4. Diagnostics & Troubleshooting

| Diagnostic Code / Return Value | Typical Cause                                                                                  | How to Fix                                                                  |
| :----------------------------- | :--------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------- |
| `cel.empty`                    | Expression is empty or whitespace-only                                                         | Provide a valid CEL expression defining the rule calculation                |
| `cel.syntaxError`              | Syntax error such as mismatched parentheses or invalid operators (`ParseError`)                | Inspect `diagnostic.offset` and `length` to fix the syntax issue            |
| `cel.undeclaredIdentifier`     | Expression references a root identifier absent from `rule.bindings` or `candidates`            | Add the binding to `rule.bindings` or switch to a declared alias            |
| `cel.unknownAttribute`         | Attribute read is not modeled in the bound entity's `attributes` list                          | Fix the attribute `name` or define the attribute on the target entity first |
| `analyzeRule` returns a string | Missing entity, field type mismatch, dot access on a `many` list, or incompatible `resultType` | Align `resultType`, fix types, or iterate `many` bindings with CEL macros   |
| `evaluateRuleOnExample` throws | Non-RFC 3339 `asOf`, missing/unknown binding alias, or value rejected by `validateTypedValue`  | Supply a valid RFC 3339 timestamp and typed values matching the rule schema |

## 5. Development & Verification Commands

```sh
pnpm nx build evidence-cel
pnpm nx test evidence-cel
pnpm nx typecheck evidence-cel
pnpm nx lint evidence-cel
```

## Related Reading

- [Module 2: Model Building, CEL & Static Gates](/en/architecture/model-and-derivation) — how `evidence-cel` integrates with `DomainGraph` and static gates.
- [Server-Side CEL & Capabilities](/en/how-to/cel-derivation) — preventing client overrides on derived fields and capability outputs.
- [Validation Codes & Stage Gates](/en/reference/diagnostics) — full diagnostic reference across rules, lineage, and derivations.
