// Zip the built extension for installing in Minerva: the manifest, the
// scripts it names and the license files, as wandb-<version>.zip.

import fs from 'node:fs';
import { zipSync } from 'fflate';

const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
const entries = [
  manifest.background,
  ...(manifest.contributes?.widgets ?? []).map((w) => w.entry),
  manifest.contributes?.settings?.entry,
].filter(Boolean);

const files = ['manifest.json', ...entries, 'LICENSE', 'NOTICE', 'README.md'];
const zip = {};
for (const file of files) {
  if (!fs.existsSync(file)) {
    console.error(`${file} is missing. Run npm run build first.`);
    process.exit(1);
  }
  zip[file] = [fs.readFileSync(file), { mtime: new Date('2026-01-01T00:00:00Z') }];
}

const out = `${manifest.id}-${manifest.version}.zip`;
fs.writeFileSync(out, zipSync(zip, { level: 9 }));
console.log(`Wrote ${out}`);
