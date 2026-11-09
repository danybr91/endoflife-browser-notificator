import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(projectRoot);

const clean = spawnSync(process.execPath, ['scripts/clean.mjs'], { cwd: projectRoot, stdio: 'inherit' });
if (clean.error) {
  throw clean.error;
}
if (clean.status !== 0) {
  process.exit(clean.status ?? 1);
}

const typecheck = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc', '--noEmit'], { stdio: 'inherit' });
if (typecheck.error) {
  throw typecheck.error;
}
if (typecheck.status !== 0) {
  process.exit(typecheck.status ?? 1);
}

const manifest = JSON.parse(await readFile('manifest.json', 'utf8'));
const read = (file) => readFile(file, 'utf8');
const views = [
  'src/ui/reader/reader.html',
  'src/ui/settings/products/form/form.html',
  'src/ui/settings/settings.html'
];
const mainHtml = await read('src/main.html');
if (!mainHtml.includes('<!-- APP_VIEWS -->')) {
  throw new Error('Falta el marcador de las vistas.');
}
const assembledHtml = mainHtml.replace('<!-- APP_VIEWS -->', (await Promise.all(views.map(read))).join('\n'));
const dialogHtml = await read('src/dialog.html');
if (!dialogHtml.includes('<!-- DIALOG_IMPORT_VIEW -->')) {
  throw new Error('Falta el marcador de la vista de importación.');
}
const importerView = await read('src/ui/importer/importer.html');

for (const target of ['firefox', 'chrome']) {
  const directory = `dist/${target}`;
  await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  await cp('src', `${directory}/src`, {
    recursive: true,
    filter: (path) => !path.endsWith('.ts')
  });
  await writeFile(`${directory}/src/main.html`, assembledHtml);
  await writeFile(`${directory}/src/dialog.html`, dialogHtml.replace('<!-- DIALOG_IMPORT_VIEW -->', importerView));
  const outputManifest = structuredClone(manifest);

  if (target === 'chrome') {
    delete outputManifest.browser_specific_settings;
    outputManifest.background = { service_worker: 'src/background/background.js' };
  }
  await writeFile(`${directory}/manifest.json`, `${JSON.stringify(outputManifest, null, 2)}\n`);

  await build({
    entryPoints: ['src/main.ts'],
    bundle: true,
    platform: 'browser',
    target: 'es2022',
    format: 'iife',
    outfile: `${directory}/src/main.js`
  });
  await build({
    entryPoints: ['src/dialog.ts'],
    bundle: true,
    platform: 'browser',
    target: 'es2022',
    format: 'iife',
    outfile: `${directory}/src/dialog.js`
  });
  await build({
    entryPoints: ['src/background/background.ts'],
    bundle: true,
    platform: 'browser',
    target: 'es2022',
    format: 'iife',
    outfile: `${directory}/src/background/background.js`
  });
}
