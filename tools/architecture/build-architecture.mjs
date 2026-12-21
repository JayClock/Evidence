import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import {
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  stat,
  writeFile,
} from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from 'playwright';
import { preview } from 'vite';
import {
  ARCHITECTURE_DIR,
  checkArchitectureReferences,
  DIAGRAM_URL,
  I18N_ZH_PATH,
  imageUrl,
  LOCALES,
  runDriftCheck,
  viewUrl,
} from './check-c4-drift.mjs';
import { localizeArchitecture } from './sync-architecture.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const likeC4Package = require.resolve('likec4/package.json');
const likeC4Bin = path.resolve(
  path.dirname(likeC4Package),
  require(likeC4Package).bin.likec4,
);
const run = promisify(execFile);

async function runLikeC4(args, cwd) {
  try {
    const { stdout } = await run(process.execPath, [likeC4Bin, ...args], {
      cwd,
      maxBuffer: 4 * 1024 * 1024,
    });
    process.stdout.write(stdout);
  } catch (error) {
    throw new Error(
      `likec4 ${args.join(' ')} failed in ${cwd}\n${error.stdout ?? ''}${error.stderr ?? ''}`,
      { cause: error },
    );
  }
}

async function verifyOutput(output, base, views) {
  for (const locale of LOCALES) {
    const expected = Object.keys(views[locale])
      .map((id) => `${id}.png`)
      .sort();
    const pngs = await readdir(path.join(output, 'static', locale));
    assert.deepEqual(
      pngs.sort(),
      expected,
      `${locale}: missing or unexpected LikeC4 PNGs`,
    );
    assert.ok(
      (await stat(path.join(output, locale, 'index.html'))).isFile(),
      `${locale}: missing LikeC4 site`,
    );
  }

  const server = await preview({
    configFile: false,
    root: output,
    base: `${base}${DIAGRAM_URL.slice(1)}/`,
    build: { outDir: output },
    preview: { host: '127.0.0.1', port: 0 },
  });
  try {
    const origin = `http://127.0.0.1:${server.httpServer.address().port}${base.slice(0, -1)}`;
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      for (const locale of LOCALES) {
        for (const view of Object.values(views[locale])) {
          const url = `${origin}${viewUrl(locale, view.id)}`;
          await page.goto(url);
          try {
            await page
              .locator('.react-flow__node')
              .first()
              .waitFor({ timeout: 10_000 });
            await page
              .getByText(view.title, { exact: true })
              .filter({ visible: true })
              .first()
              .waitFor({ timeout: 10_000 });
          } catch (error) {
            throw new Error(`LikeC4 interactive view did not render: ${url}`, {
              cause: error,
            });
          }
          assert.deepEqual(errors, [], `LikeC4 browser errors at ${url}`);
          const image = `${origin}${imageUrl(locale, view.id)}`;
          const dimensions = await page
            .evaluate(async (source) => {
              const img = new Image();
              img.src = source;
              await img.decode();
              return [img.naturalWidth, img.naturalHeight];
            }, image)
            .catch((error) => {
              throw new Error(`Cannot decode LikeC4 PNG: ${image}`, {
                cause: error,
              });
            });
          assert.ok(
            dimensions.every((value) => value > 0),
            `Empty LikeC4 PNG: ${image}`,
          );
        }
      }
    } finally {
      await browser.close();
    }
  } finally {
    await server.close();
  }
}

async function buildArchitecture(output, base, verifyOnly) {
  const drift = await runDriftCheck(root);
  if (drift.length) throw new Error(drift.join('\n'));
  const architecture = path.join(root, ARCHITECTURE_DIR);
  const dictionary = JSON.parse(
    await readFile(path.join(root, I18N_ZH_PATH), 'utf8'),
  );
  const scratch = await mkdtemp(path.join(tmpdir(), 'evidence-likec4-'));
  try {
    const en = path.join(scratch, 'en');
    const zh = path.join(scratch, 'zh');
    await cp(architecture, en, { recursive: true });
    await cp(architecture, zh, { recursive: true });
    const views = await localizeArchitecture(en, zh, dictionary);
    const errors = checkArchitectureReferences(root, Object.keys(views.en));
    if (errors.length) throw new Error(errors.join('\n'));
    const staged = verifyOnly ? output : path.join(scratch, 'output');
    if (!verifyOnly) {
      for (const locale of LOCALES) {
        const input = path.join(scratch, locale);
        const site = path.join(staged, locale);
        const images = path.join(staged, 'static', locale);
        const lang = locale === 'zh' ? 'zh-CN' : 'en';
        const title =
          locale === 'zh' ? dictionary.project.title : 'Evidence Architecture';
        await runLikeC4(
          [
            'build',
            '--base',
            `${base}${DIAGRAM_URL.slice(1)}/${locale}/`,
            '--use-hash-history',
            '--no-build-webcomponent',
            '--theme',
            'dark',
            '--title',
            title,
            '-o',
            site,
          ],
          input,
        );
        const index = path.join(site, 'index.html');
        const html = await readFile(index, 'utf8');
        await writeFile(
          index,
          html.replace(/<html lang="[^"]+"/, `<html lang="${lang}"`),
        );
        await runLikeC4(
          [
            'export',
            'png',
            '--theme',
            'dark',
            '--flat',
            '--seq',
            '--description',
            '--notation',
            '--timeout',
            '45',
            '--max-attempts',
            '1',
            '-o',
            images,
          ],
          input,
        );
      }
    }
    await verifyOutput(staged, base, views);
    if (!verifyOnly) {
      await mkdir(output, { recursive: true });
      const owned = [
        'apps/docs/public/diagrams/c4',
        'apps/docs/.vitepress/dist/diagrams/c4',
      ].map((dir) => path.resolve(root, dir));
      if (owned.includes(output)) {
        for (const dir of [...LOCALES, 'static'])
          await rm(path.join(output, dir), { recursive: true, force: true });
      } else if ((await readdir(output)).length) {
        throw new Error(`LikeC4 output directory must be empty: ${output}`);
      }
      await cp(staged, output, { recursive: true });
    }
    console.log(
      `Verified ${Object.keys(views.en).length} official LikeC4 views and PNGs in each language at ${output}.`,
    );
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [directory = 'apps/docs/.vitepress/dist/diagrams/c4', option] =
    process.argv.slice(2);
  const base = process.env.DOCS_BASE || '/';
  buildArchitecture(path.resolve(directory), base, option === '--verify').catch(
    (error) => {
      console.error(error);
      process.exitCode = 1;
    },
  );
}
