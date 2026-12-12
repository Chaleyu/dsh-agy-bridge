import type { BuildOptions } from 'esbuild';

export const clientOptions = {
  minify: true,
  entryPoints: ['client/index.ts'],
  outfile: 'client.js',
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  loader: { '.svg': 'base64' },
  legalComments: 'none',
  logLevel: 'info',
} satisfies BuildOptions;
