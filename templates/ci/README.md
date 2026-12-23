# Evidence contract verification in CI

Run the generated GitHub Actions from the business repository. Commit a root `.evidence-cli-version` containing the single exact published CLI version used to produce the workflows. Generate or refresh the managed YAML with `evidence export`. Use `evidence export --github-only` if only the workflows changed.

For GitLab, include [evidence-ci.gitlab-ci.yml](evidence-ci.gitlab-ci.yml). Set `WORKSPACE` to the directory containing the target `.evidence/` tree. GitHub Actions and GitLab install the exact `@evidence-modeling/cli` version from the public npm registry with optional dependencies enabled. They verify the CLI version and the matching native `oasdiff` package before running their checks. Locally, run `evidence --version` to confirm the CLI version, then `evidence export --workspace "$WORKSPACE"` and `evidence export --workspace "$WORKSPACE" --verify` after an intentional model change. Commit the updated artifacts with the model.

With `delivery.development` enabled, include the managed development files in the same revision. `export --verify` checks them offline. Keep HTTP mock and MSW jobs separate from service gates. Disable interception and bind `TEST_URL` to an authorized deployment. A response with `X-Evidence-Mock: 1` fails acceptance even when drift is allowed. [CI gates](../../apps/docs/en/how-to/ci-gates.md#separate-mock-tests-from-service-acceptance)

To exercise a service in your own pipeline, run `evidence test --workspace "$WORKSPACE" --target "$TEST_URL"` against an isolated test instance. `--baseline-workspace` selects the baseline for the `regression` and `dod` gates. [Acceptance runner documentation](../../libs/evidence-acceptance/README.md)
