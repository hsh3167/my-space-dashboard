import { build } from 'esbuild';
await Promise.all([
  build({ entryPoints: ['assets/xlsx-worker.source.mjs'], outfile: 'assets/xlsx-worker.mjs', bundle: true, minify: true, format: 'esm', platform: 'browser', target: 'es2022', legalComments: 'eof' }),
  build({ entryPoints: ['assets/firebase-sdk.source.mjs'], outfile: 'assets/firebase-sdk.mjs', bundle: true, minify: true, format: 'esm', platform: 'browser', target: 'es2022', legalComments: 'eof' })
]);
