# Bruno acceptance

Plan digest `sha256:c7e4223020824819c1efb89dd19c68c4baf24b3c26f7a74ac8fc98810d692f2b`. The collection runs with official Bruno CLI 4.3.0 in its safe sandbox.

Pass `--env-var "host=$BRUNO_TEST_HOST"` to target a different test service origin. Set `BRUNO_TEST_HOST` to that origin, for example `http://127.0.0.1:8080`. Evidence manages `environments/test.bru` and its business clocks.

## Local test credentials

Match each credential to its role reference and identity slot below. Append one `--env-var "<Bruno variable>=$LOCAL_TEST_CREDENTIAL"` per variable used by the flow. Use a separate local credential for the `foreign` slot.

| Bruno variable | Role reference | Identity slot |
| --- | --- | --- |
| `auth_primary_0604808a5ee08e40` | 6cfa745f-11d9-58e7-8ea5-3c3d864b04a1 | `primary` |
| `auth_primary_1eb3140f0e54952f` | c95a74c6-512b-5d72-a9eb-4d0c669b57cb | `primary` |
| `auth_primary_7bccaf2b1522b841` | 54aadd73-a94d-5119-833f-620385c25f44 | `primary` |
| `auth_primary_8834a2eebf0c976f` | 1612aa4b-b45e-5508-a274-76179ff32a31 | `primary` |
| `auth_primary_8dd9c062e25c9e39` | role.unauthorized | `primary` |
| `auth_primary_8f9b1886477757d2` | 5078edcf-b826-5aa9-8ef7-2ebde8da7479 | `primary` |
| `auth_primary_b1a749acbb29058d` | 4ad4a9c7-42dc-5331-a6d1-45e3f6759f1e | `primary` |

From the collection directory, run one flow with `bru run <tier>/<flow> --env test --sandbox safe --bail --env-var "host=$BRUNO_TEST_HOST"`. Each flow folder has the scenario name in its metadata.

Reset the test ledger and reload seeds before each independent flow, including derived flows and retries. When isolation is manual, run one folder at a time.

## Commands from the project root

Use tier commands when the test environment provides per-flow isolation.

- smoke (2 flows, 16 mapped requests)

  ```sh
  (cd .evidence/acceptance && npx @usebruno/cli run 00-smoke -r --env test --bail)
  ```

- happy (9 flows, 316 mapped requests)

  ```sh
  (cd .evidence/acceptance && npx @usebruno/cli run 10-happy-path -r --env test)
  ```

- ruleCounterexamples (17 flows, 382 mapped requests)

  ```sh
  (cd .evidence/acceptance && npx @usebruno/cli run 20-rule-counterexamples -r --env test)
  ```

- full (187 flows, 4204 mapped requests)

  ```sh
  (cd .evidence/acceptance && npx @usebruno/cli run 00-smoke 10-happy-path 20-rule-counterexamples 30-derived-neg -r --env test)
  ```

## Assertion coverage and failure lookup

`bruno-tool-binding.json` maps each flow and occurrence to its ordered requests, negative-case source, and obligation IDs. The full ID is the percent-encoded flow ID, a slash, the percent-encoded occurrence ID, a slash, and the obligation suffix. `requestCount` is the end of the occurrence’s request prefix. `unsupported` lists obligations requiring formal acceptance.

0 flows require the native runner.
- Use formal acceptance for idempotency, true concurrency, async polling, and full response-schema obligations. Prefixes stop after a failing request.
- Location and generated identity checks in Bruno cover conventional ASCII HTTP(S) hostnames and dotted-decimal IPv4. Full URL semantics, including IPv6, internationalized or escaped hostnames, and noncanonical address syntax, require formal acceptance.
- Request counts cover plan-mapped requests. The collection can also contain auxiliary summary checks.

For client verification, read interaction-acceptance.json and copy client-binding.example.json outside the managed directory into the client project. Set kind to ClientBinding, supply build identity and locators, and check stable IDs after each export. Keep credentials separate.
Use the failed request name and its assertion to locate the occurrence. From the project root, open `.evidence/delivery/implementation/manifest.json` to find a capability's slice key. Look up that key under `bySlice` in `bruno-tool-binding.json` for runnable prefixes and negative cases. `.evidence/delivery/implementation/triage.json` lists common failure causes.
