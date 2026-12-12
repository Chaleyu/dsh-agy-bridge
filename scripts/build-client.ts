import { build } from 'esbuild';
import { clientOptions } from './client-options.ts';

await build(clientOptions);
