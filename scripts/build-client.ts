import { build } from 'esbuild';

await build({
  entryPoints: ['client/index.ts'],
  outfile: 'client.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  loader: { '.svg': 'base64' },
  legalComments: 'none',
  logLevel: 'info',
});
