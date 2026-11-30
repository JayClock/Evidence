# Procurement acceptance fixtures

`procurement` models a payment request, a rejected attempt to supply the total, and the successful confirmation. `procurement-deposit` adds a separate deposit flow while preserving the payment baseline. CLI and library tests use the pair for contract comparisons, flow selection, HTTP execution and story projection. Generated outputs belong in each test’s temporary workspace.
