import { deflateRawSync } from 'node:zlib';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distributionDirectory = path.join(projectRoot, 'dist');
const packageDirectory = path.join(distributionDirectory, 'packages');

function crc32(data) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function collectFiles(directory, rootDirectory = directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await collectFiles(filePath, rootDirectory));
    } else if (entry.isFile()) {
      files.push({
        name: path.relative(rootDirectory, filePath).split(path.sep).join('/'),
        data: await readFile(filePath)
      });
    } else {
      throw new Error(`Tipo de archivo no compatible en el paquete: ${filePath}`);
    }
  }
  return files.sort((left, right) => left.name.localeCompare(right.name));
}

function createZip(files) {
  const localRecords = [];
  const centralRecords = [];
  let localOffset = 0;

  for (const file of files) {
    const name = Buffer.from(file.name, 'utf8');
    const compressed = deflateRawSync(file.data, { level: 9 });
    if (file.data.length > 0xffffffff || compressed.length > 0xffffffff || localOffset > 0xffffffff) {
      throw new Error(`El archivo supera el límite ZIP32: ${file.name}`);
    }
    const checksum = crc32(file.data);
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0x0800, 6);
    localHeader.writeUInt16LE(8, 8);
    localHeader.writeUInt16LE(33, 12);
    localHeader.writeUInt32LE(checksum, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(file.data.length, 22);
    localHeader.writeUInt16LE(name.length, 26);
    localRecords.push(localHeader, name, compressed);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(33, 14);
    centralHeader.writeUInt32LE(checksum, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(file.data.length, 24);
    centralHeader.writeUInt16LE(name.length, 28);
    centralHeader.writeUInt32LE(localOffset, 42);
    centralRecords.push(centralHeader, name);
    localOffset += localHeader.length + name.length + compressed.length;
  }

  if (files.length > 0xffff || localOffset > 0xffffffff) {
    throw new Error('El paquete supera los límites ZIP32.');
  }
  const centralDirectory = Buffer.concat(centralRecords);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(files.length, 8);
  endRecord.writeUInt16LE(files.length, 10);
  endRecord.writeUInt32LE(centralDirectory.length, 12);
  endRecord.writeUInt32LE(localOffset, 16);
  return Buffer.concat([...localRecords, centralDirectory, endRecord]);
}

await mkdir(packageDirectory, { recursive: true });
for (const target of ['firefox', 'chrome']) {
  const targetDirectory = path.join(distributionDirectory, target);
  const manifest = JSON.parse(await readFile(path.join(targetDirectory, 'manifest.json'), 'utf8'));
  const zipPath = path.join(packageDirectory, `eol-notificator-${target}-v${manifest.version}.zip`);
  await writeFile(zipPath, createZip(await collectFiles(targetDirectory)));
  process.stdout.write(`Paquete creado: ${zipPath}\n`);
}
