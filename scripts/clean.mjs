import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const directory of ['dist/firefox', 'dist/chrome', 'dist/packages']) {
  await rm(path.join(projectRoot, directory), { recursive: true, force: true });
}
