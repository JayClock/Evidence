import { extractFile, listPackage, statFile } from '@electron/asar';
import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { MakerDMG } from '@electron-forge/maker-dmg';
import { PublisherGithub } from '@electron-forge/publisher-github';
import { FusesPlugin } from '@electron-forge/plugin-fuses';
import { FuseVersion, FuseV1Options } from '@electron/fuses';
import { MakerDeb } from '@electron-forge/maker-deb';
import { MakerRpm } from '@electron-forge/maker-rpm';
import { MakerSquirrel } from '@electron-forge/maker-squirrel';
import { MakerZIP } from '@electron-forge/maker-zip';
import { VitePlugin } from '@electron-forge/plugin-vite';

import { verifyHost } from '../../tools/cli-release/host-bundle.mjs';
import { stageMakeResults } from './scripts/release-assets.mjs';

const productName = 'Evidence Modeling';
const envPath = /(?:^|\/)\.env(?:[./]|$)/;

const asset = (name) => path.join(import.meta.dirname, 'build-assets', name);
const windowIcon = asset('icon.png');
const host = path.resolve(import.meta.dirname, '../../dist/cli-host');
const stagedOasdiff =
  process.env.FORGE_OASDIFF_DIR ??
  path.join(
    import.meta.dirname,
    'resources',
    `${process.platform}-${process.arch}`,
    'oasdiff',
  );
const linuxOptions = {
  name: 'evidence-modeling',
  bin: 'evidence-modeling',
  icon: windowIcon,
  categories: ['Development'],
};
const {
  APPLE_SIGNING_IDENTITY,
  APPLE_ID,
  APPLE_APP_SPECIFIC_PASSWORD,
  APPLE_TEAM_ID,
  WINDOWS_CERT_FILE,
  WINDOWS_CERT_PASSWORD,
} = process.env;

/** @type {import('@electron-forge/shared-types').ForgeConfig} */
const config = {
  // Verification outputs are cacheable, but must never enter release staging.
  ...(process.env.FORGE_VERIFY_BUILD === '1' && { outDir: 'out/check' }),
  packagerConfig: {
    // Verify cached archives against the integrity-pinned npm package even offline.
    download: {
      checksums: JSON.parse(
        await readFile(
          new URL(import.meta.resolve('electron/checksums.json')),
          'utf8',
        ),
      ),
    },
    name: productName,
    appBundleId: 'dev.evidence.modeling',
    asar: true,
    executableName: 'evidence-modeling',
    icon: asset('icon'),
    // The CLI host projects documentation and carries the pinned Scalar assets.
    extraResource: [stagedOasdiff, windowIcon, host],
    // Ship the main/renderer bundles and the JSON seeds read relative to the app root.
    ignore: (file) =>
      Boolean(file) &&
      (envPath.test(file) ||
        !/^\/(?:\.vite|starter-models)(?:\/|$)/.test(file)),
    ...(APPLE_SIGNING_IDENTITY && {
      osxSign: {
        identity: APPLE_SIGNING_IDENTITY,
        optionsForFile: () => ({
          hardenedRuntime: true,
          entitlements: asset('entitlements.mac.plist'),
        }),
      },
    }),
    ...(APPLE_SIGNING_IDENTITY &&
      APPLE_ID &&
      APPLE_APP_SPECIFIC_PASSWORD &&
      APPLE_TEAM_ID && {
        osxNotarize: {
          appleId: APPLE_ID,
          appleIdPassword: APPLE_APP_SPECIFIC_PASSWORD,
          teamId: APPLE_TEAM_ID,
        },
      }),
  },
  hooks: {
    postMake: stageMakeResults,
    async postPackage(_config, { platform, arch, outputPaths }) {
      const assets = path.join(import.meta.dirname, 'starter-models');
      const templates = (await readdir(assets)).filter(
        (name) => !envPath.test(name),
      );
      const routingWasm = await readFile(
        new URL(import.meta.resolve('libavoid-js/libavoid.wasm')),
      );
      for (const output of outputPaths) {
        const resources =
          platform === 'darwin' || platform === 'mas'
            ? path.join(output, productName + '.app', 'Contents', 'Resources')
            : path.join(output, 'resources');
        const binary = platform === 'win32' ? 'oasdiff.exe' : 'oasdiff';
        const buildId = await verifyHost(
          path.join(resources, 'cli-host'),
          platform,
          arch,
        );
        if (
          process.env.RELEASE_CLI &&
          JSON.parse(process.env.RELEASE_CLI).buildId !== buildId
        )
          throw new Error(
            'Packaged CLI does not match the verified public release',
          );
        const tools = path.join(resources, 'oasdiff');
        if (
          (await readdir(tools)).sort().join(',') !==
          ['LICENSE', binary].sort().join(',')
        )
          throw new Error('Unexpected oasdiff resources');
        const native = await stat(path.join(tools, binary));
        if (
          !native.isFile() ||
          !native.size ||
          (platform !== 'win32' && !(native.mode & 0o111))
        )
          throw new Error('Invalid packaged oasdiff');
        const archive = path.join(resources, 'app.asar');
        for (const entry of [
          '.vite/build/main.js',
          '.vite/build/preload.js',
          '.vite/renderer/main_window/index.html',
        ]) {
          if (!statFile(archive, path.normalize(entry)).size)
            throw new Error('Missing packaged entry ' + entry);
        }
        const assetDir = path.join(
          '.vite',
          'renderer',
          'main_window',
          'assets',
        );
        const wasmEntry = listPackage(archive)
          .map((entry) => entry.slice(1))
          .find(
            (entry) =>
              path.dirname(entry) === assetDir &&
              /^libavoid-[\w-]+\.wasm$/.test(path.basename(entry)),
          );
        if (!wasmEntry || !extractFile(archive, wasmEntry).equals(routingWasm))
          throw new Error('Missing or invalid packaged libavoid WASM');
        for (const template of templates) {
          const expected = await readFile(path.join(assets, template));
          if (
            !extractFile(archive, path.join('starter-models', template)).equals(
              expected,
            )
          )
            throw new Error(
              'Packaged starter model differs from source: ' + template,
            );
        }
      }
    },
  },
  rebuildConfig: {},
  makers: [
    new MakerSquirrel({
      name: 'evidence_modeling',
      authors: 'JayClock',
      setupIcon: asset('icon.ico'),
      // Squirrel requires a public URL for the Control Panel icon.
      iconUrl:
        'https://raw.githubusercontent.com/evidence-modeling/Evidence/main/apps/desktop/build-assets/icon.ico',
      ...(WINDOWS_CERT_FILE &&
        WINDOWS_CERT_PASSWORD && {
          certificateFile: WINDOWS_CERT_FILE,
          certificatePassword: WINDOWS_CERT_PASSWORD,
        }),
    }),
    new MakerZIP({}, ['darwin']),
    new MakerDMG({ format: 'ULFO', icon: asset('icon.icns') }),
    new MakerRpm({ options: linuxOptions }),
    new MakerDeb({ options: linuxOptions }),
  ],
  publishers: [
    new PublisherGithub({
      repository: { owner: 'evidence-modeling', name: 'Evidence' },
      draft: true,
      prerelease: process.env.RELEASE_PRERELEASE === 'true',
      tagPrefix: 'v',
      force: true,
    }),
  ],
  plugins: [
    new FusesPlugin({
      version: FuseVersion.V1,
      // Both Pi and registered external MCP clients use the bundled Node runtime.
      [FuseV1Options.RunAsNode]: true,
      [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
      [FuseV1Options.EnableNodeCliInspectArguments]: false,
      [FuseV1Options.EnableCookieEncryption]: true,
      [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
      [FuseV1Options.OnlyLoadAppFromAsar]: true,
    }),
    new VitePlugin({
      build: [
        {
          entry: 'src/main/main.ts',
          config: 'vite.main.config.mjs',
          target: 'main',
        },
        {
          entry: 'src/preload/index.ts',
          config: 'vite.preload.config.mjs',
          target: 'preload',
        },
      ],
      renderer: [
        {
          name: 'main_window',
          config: 'vite.renderer.config.mjs',
        },
      ],
    }),
  ],
};

export default config;
