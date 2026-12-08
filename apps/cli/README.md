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

See the [Evidence documentation](https://jayclock.github.io/Evidence/) and
[issue tracker](https://github.com/JayClock/Evidence/issues).
