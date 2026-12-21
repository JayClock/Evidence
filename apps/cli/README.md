# Evidence CLI

Model-driven API contracts and black-box HTTP acceptance for `.evidence/` workspaces.

```sh
npm install --global @jayclock/evidence-cli
evidence --help
evidence --version
```

Requires Node.js 22.22.2 or later. To run without a global install, use
`npx @jayclock/evidence-cli --help`.

`evidence test` uses Playwright for HTTP requests only; no browser installation
is needed. `evidence diff` automatically uses its pinned oasdiff on macOS,
Linux and Windows (x64 and arm64). Keep optional npm dependencies enabled.
On other platforms, set `EVIDENCE_OASDIFF_BIN` to a compatible executable;
the CLI reports the required version if it cannot run the tool.

## Edit a project

Use an empty directory for `evidence init --name "My model" --no-github`.
For a project with existing stories, close its editor and save this example as `ops.json` in a disposable copy.

```json
[{ "operator": "update_model_manifest", "input": { "name": "Purchase orders" } }]
```

```sh
digest=$(evidence inspect --digest)
evidence model apply --input ops.json --if-digest "$digest" --json
evidence check
evidence story
evidence export
evidence export --verify --strict
```

Review `persistedRevision` in the receipt. If the digest changed, inspect the
current project before retrying. The desktop includes a matching CLI, so you
can open the same directory there and continue editing. Wait for delivery to
sync before closing the window and verifying again.

## Check acceptance inputs

`evidence test --target http://127.0.0.1:8080 --json` validates the saved model,
settings, complete suite and published contract before sending a request.
Review stale files and run `evidence export` explicitly. If inputs change during
preparation, wait for delivery to finish and start a new run. `--allow-drift`
only affects the service response. Inspect `input.executedSide` and
`input.selectionDigest` alongside the business verdict. Check the service for
side effects before retrying an interrupted request.

## Local services

- `evidence app-server --stdio` uses JSON-RPC 2.0 over standard input and output. Precede each UTF-8 JSON message with `Content-Length: <byte count>\r\n\r\n`. Headers are limited to 1 KiB and each message to 4 MiB. Send `initialize` with `{"version":{"major":2,"minor":0}}` within five seconds. Incompatible frames and handshake versions report `PROTOCOL_VERSION_MISMATCH`. Pair Desktop with its bundled CLI.
- To receive a large workspace result, include a UUID as `params.transferId`. The server sends ordered `chunk` notifications with that UUID, the session and revision, the chunk count, a zero-based index, the SHA-256 digest, and base64 content. Verify the final result's `transfer` metadata and the digest before using the assembled UTF-8 JSON result. Transfers contain up to 128 chunks.
- Cancel an outstanding request with `$/cancelRequest` and cancel an acknowledged background task with `task.cancel` using its session and task IDs. After a lost connection, reopen the workspace and read its authoritative snapshot before deciding whether to issue another write.
- `evidence mcp --stdio --workspace .` owns a standalone session until EOF. Use `evidence mcp --stdio --bridge` with the authorized desktop endpoint and token to work with the open canvas.
- `evidence acp --stdio` serves a configured built-in provider. For a local ACP agent, set `EVIDENCE_ACP_EXECUTABLE` to its absolute path. Use `evidence agent` interactively or `evidence agent exec --prompt "Review the contract"` for one turn. Provider charges can apply.

See the [Evidence documentation](https://jayclock.github.io/Evidence/) and
[issue tracker](https://github.com/JayClock/Evidence/issues).
