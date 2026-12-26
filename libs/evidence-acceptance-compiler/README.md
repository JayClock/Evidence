# evidence-acceptance-compiler

Browser-safe, in-memory acceptance projection. `projectAcceptanceTests` compiles
a model and its delivery routes into runnable stories, derived negative flows,
and network coverage. `negativeDefensesOf` projects route-level checks for
review tools. The compiler does not read files, render suites, or run HTTP tests.

Use the root entry for acceptance plans, story readiness and delivery occurrences.
The other browser-safe entries each serve a separate consumer.

| Entry                                          | Use                                                                               |
| ---------------------------------------------- | --------------------------------------------------------------------------------- |
| `@evidence/acceptance-compiler/implementation` | Build implementation slices, tasks and interaction views from an acceptance plan. |
| `@evidence/acceptance-compiler/products`       | Select export products and check registered verifier and reporter requirements.   |
| `@evidence/acceptance-compiler/verification`   | Build and validate verification plans and reports.                                |
| `@evidence/acceptance-compiler/extensions`     | Register projectors and validators and check their capabilities.                  |
