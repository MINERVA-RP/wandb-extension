// Bundle each script the manifest names into one file that imports nothing,
// which is what Minerva runs in an extension's frame.

import { build } from 'esbuild';

await build({
  entryPoints: { widget: 'src/widget.ts', settings: 'src/settings.ts' },
  outdir: 'dist',
  bundle: true,
  format: 'iife',
  target: 'es2022',
  charset: 'utf8',
  legalComments: 'none',
  logLevel: 'info',
});
