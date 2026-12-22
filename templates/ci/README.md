# Evidence contract verification in CI

The repository’s [GitHub workflow](../../.github/workflows/ci.yml) builds the CLI and runs `pnpm examples:verify` against the teaching workspaces. Each workspace supplies its model, release OpenAPI document and Bruno acceptance collection.

For GitLab, include [evidence-ci.gitlab-ci.yml](evidence-ci.gitlab-ci.yml) in a checkout of the pnpm workspace. Set `WORKSPACE` to the directory containing the target `.evidence/` tree. The job builds the CLI, checks the model and compares the committed export byte for byte. After an intentional model change, run `pnpm evidence export --workspace "$WORKSPACE"` locally and commit the updated artifacts with the model.

With `delivery.development` enabled, include the managed development files in the same revision. `export --verify` checks them offline. Keep HTTP mock and MSW jobs separate from service gates. Disable interception and bind `TEST_URL` to an authorized deployment. A response with `X-Evidence-Mock: 1` fails acceptance even when drift is allowed. See [CI gates](../../apps/docs/en/how-to/ci-gates.md#separate-mock-tests-from-service-acceptance).

To exercise a service in your own pipeline, run `pnpm evidence test --workspace "$WORKSPACE" --target "$TEST_URL"` against an isolated test instance. `--baseline-workspace` selects the baseline for the `regression` and `dod` gates. See the [acceptance runner documentation](../../libs/evidence-acceptance/README.md).
