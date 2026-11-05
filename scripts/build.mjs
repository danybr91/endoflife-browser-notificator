import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
const manifest = JSON.parse(await readFile('manifest.json', 'utf8'));
for (const target of ['firefox', 'chrome']) {
  const dir = `dist/${target}`;
  await mkdir(dir, { recursive: true });
  await cp('src', `${dir}/src`, { recursive: true });
  const output = structuredClone(manifest);
  if (target === 'chrome') {
    delete output.browser_specific_settings;
    output.background = { service_worker: 'src/background.js' };
  }
  await writeFile(`${dir}/manifest.json`, JSON.stringify(output, null, 2) + '\n');
}
