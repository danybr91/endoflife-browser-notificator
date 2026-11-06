import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = path.join(projectRoot, 'manifest.json');
const mainHtmlPath = path.join(projectRoot, 'src/main.html');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const nextVersion = process.argv[2];

if (!nextVersion) {
  console.log(`Versión actual: ${manifest.version}`);
  console.log('Para cambiarla: npm run set-version -- X.Y.Z');
  process.exit(0);
}
if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(nextVersion)) {
  throw new Error(`Versión no válida: ${nextVersion}. Usa npm run set-version -- X.Y.Z.`);
}

const mainHtml = await readFile(mainHtmlPath, 'utf8');
if (!mainHtml.includes(`Versión ${manifest.version}`)) {
  throw new Error('La versión de Acerca de no coincide con manifest.json.');
}
manifest.version = nextVersion;
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
await writeFile(mainHtmlPath, mainHtml.replace(`Versión ${mainHtml.match(/Versión ([^<]+)/)?.[1]}`, `Versión ${nextVersion}`));
console.log(`Versión actualizada: ${nextVersion}`);
