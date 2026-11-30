# Test fixtures

`product-procurement/` is a verbatim snapshot of the FM model source at
`libs/evidence-api/tests/fixtures/full-lifecycle/fm` (schema v6, 商品采购协议
full lifecycle): `model.json` plus the `entities/`, `relationships/` and
`rules/` trees. These fixtures cover model source. The shared multi-context model and its forked stories live in [the model-core fixtures](../../../evidence-model-core/tests/fixtures/README.md).

The tree is copied instead of referenced so that schema and model-core tests
stay stable when the API fixture evolves.

Rules for this directory:

- keep the on-disk layout identical to a real `.evidence/model/` tree;
- never hand-edit a fixture to make a test pass — mutate a clone inside the
  test instead;
- refresh deliberately, with the source skill's own checks passing first.
