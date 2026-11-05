import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const manifest = JSON.parse(await readFile('manifest.json', 'utf8'));
const read = file => readFile(file, 'utf8');
const views = [
  'src/ui/reader/reader.html',
  'src/ui/settings/products/form/form.html',
  'src/ui/settings/settings.html'
];
const uiScripts = [
  'src/ui/shared-context.js',
  'src/ui/reader/lifecycle.js',
  'src/ui/reader/reader.js',
  'src/ui/settings/products/form/form.js',
  'src/ui/settings/general/general-settings.js',
  'src/ui/settings/backup/backup.js',
  'src/main.js'
];
const backgroundScripts = [
  'src/services/eol-api.js',
  'src/services/eol-refresh-service.js',
  'src/background/background.js'
];
const mainHtml = await read('src/main.html');
if (!mainHtml.includes('<!-- APP_VIEWS -->')) throw new Error('Falta el marcador de las vistas.');
const assembledHtml = mainHtml.replace('<!-- APP_VIEWS -->', (await Promise.all(views.map(read))).join('\n'));
const dialogHtml = await read('src/dialog.html');
if (!dialogHtml.includes('<!-- DIALOG_IMPORT_VIEW -->')) throw new Error('Falta el marcador de la vista de importación.');
const importerView = await read('src/ui/importer/importer.html');
const ui = (await Promise.all(uiScripts.map(read))).join('\n');
const background = (await Promise.all(backgroundScripts.map(read))).join('\n');

for (const target of ['firefox', 'chrome']) {
  const dir = `dist/${target}`;
  await mkdir(dir, { recursive: true });
  await cp('src', `${dir}/src`, { recursive: true });
  await writeFile(`${dir}/src/main.html`, assembledHtml);
  await writeFile(`${dir}/src/dialog.html`, dialogHtml.replace('<!-- DIALOG_IMPORT_VIEW -->', importerView));
  await writeFile(`${dir}/src/main.js`, ui);
  await writeFile(`${dir}/src/background/background.js`, background);
  const output = structuredClone(manifest);
  if (target === 'chrome') {
    delete output.browser_specific_settings;
    output.background = { service_worker: 'src/background/background.js' };
  }
  await writeFile(`${dir}/manifest.json`, JSON.stringify(output, null, 2) + '\n');
}
