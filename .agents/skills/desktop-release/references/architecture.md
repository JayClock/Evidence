# Desktop release architecture

Nx versions the private `desktop` project, writes `apps/desktop/CHANGELOG.md`, commits and creates the annotated `v{version}` tag. A first release uses `--first-release` and reads the current version from disk. `desktop:nx-release-publish` runs Forge's maker and GitHub publisher on each OS. `--skip-package` reuses the exact smoke-tested app.

Forge bundles main, preload and `headless.js` with Vite and serves the renderer from `evidence://app`. It verifies the shipped WASM, starter models and embedded CLI host, including the native oasdiff executable installed by `@oasdiff/oasdiff`. The installer stage copies the new maker outputs and computes one checksum list per target. The final job verifies all nine assets against their GitHub SHA-256 digests before switching visibility.

Keep `RunAsNode` enabled for Pi and external MCP clients. Keep `EnableNodeCliInspectArguments` disabled. The packaged smoke test drives Chromium through Playwright CDP, launches the disposable app outside the source tree and uses its real Cursor registration to call the running editor. Linux GUI CI uses Xvfb.

The macOS x64 job builds and smoke-tests on a native Intel runner. The Windows job enables Git long paths before checkout because generated acceptance examples can exceed the default path limit. The Linux packaging job stays on Ubuntu 24.04 until the RPM maker supports [the build directory layout introduced in RPM 4.20](https://github.com/electron-userland/electron-installer-redhat/issues/343).

On manual draft previews the disposable checkout uses the supplied preview version so the dashboard, app metadata, installers and Forge publisher agree on the tag. `skip_publish_release=true` exercises package, smoke, make and local checksum verification and retains workflow artifacts. The desktop GitHub updater consumes the macOS ZIP and Windows Squirrel assets. Local signing and updater troubleshooting are covered in [signing-and-rollback.md](signing-and-rollback.md).
