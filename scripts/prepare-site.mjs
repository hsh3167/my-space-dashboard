import { mkdir, copyFile, writeFile, readFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import defaultConfig from '../assets/public-config.mjs';
import { validateConfig } from '../assets/client.mjs';

// An explicit allowlist prevents tests, rules, dependencies or local financial files from entering the Pages artifact.
export const SITE_FILES = ['index.html', 'app.js', 'banner.js', 'pwa.js', 'sw.js', 'manifest.webmanifest', 'styles.css', 'banner.css', 'projects.css', 'projects.js', 'favicon.svg', '.nojekyll', 'THIRD_PARTY_NOTICES.md',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-192-maskable.png', 'icons/icon-512-maskable.png',
  'assets/bookmark-cloud.mjs', 'assets/bookmark-sync.mjs', 'assets/workspace.mjs', 'assets/sample.mjs', 'assets/model.mjs', 'assets/dashboard.mjs',
  'assets/client.mjs', 'assets/project-cloud.mjs', 'assets/import-core.mjs', 'assets/import-ui.mjs', 'assets/xlsx-worker.mjs', 'assets/firebase-sdk.mjs',
  'health/health.css', 'health/health-data.mjs', 'health/health-workspace.mjs'];

export async function prepareSite(destination, config = defaultConfig) {
  const hasConfig = Boolean(config && (config.apiKey || config.projectId || config.appId || config.authDomain || config.firestoreDatabaseId));
  const connection = hasConfig ? validateConfig(config) : { apiKey: '', authDomain: '', projectId: '', appId: '', firestoreDatabaseId: '', ownerEmail: '' };
  for (const file of SITE_FILES) {
    await mkdir(resolve(destination, file, '..'), { recursive: true });
    await copyFile(new URL('../' + file, import.meta.url), resolve(destination, file));
  }
  await writeFile(resolve(destination, 'assets/public-config.mjs'), `// Public Firebase client configuration only. Firestore Security Rules protect all private data.\nexport default Object.freeze(${JSON.stringify(connection)});\n`);
  await bustCache(destination);
}

// Append ?v=<content hash> to local CSS/JS references in index.html so a new deploy never pairs fresh HTML with a stale cached stylesheet or script.
export async function bustCache(destination) {
  const page = resolve(destination, 'index.html');
  const html = await readFile(page, 'utf8');
  const refs = [...new Set([...html.matchAll(/(?:href|src)="([^":?#]+\.(?:css|js|mjs))"/g)].map((m) => m[1]))];
  let out = html;
  const swDigest = createHash('sha256');
  for (const ref of refs) {
    const content = await readFile(resolve(destination, ref));
    const hash = createHash('sha256').update(content).digest('hex').slice(0, 10);
    swDigest.update(ref).update(':').update(hash).update('\n');
    out = out.replaceAll(`="${ref}"`, `="${ref}?v=${hash}"`);
  }
  await writeFile(page, out);
  const swPath = resolve(destination, 'sw.js');
  const swSrc = await readFile(swPath, 'utf8');
  const manifest = await readFile(resolve(destination, 'manifest.webmanifest'));
  swDigest.update(out).update(manifest);
  const swVersion = swDigest.digest('hex').slice(0, 10);
  await writeFile(swPath, swSrc.replace("const CACHE_NAME = 'myspace-shell-dev';", `const CACHE_NAME = 'myspace-shell-${swVersion}';`));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const config = {
    apiKey: process.env.FIREBASE_API_KEY || defaultConfig.apiKey,
    authDomain: process.env.FIREBASE_AUTH_DOMAIN || defaultConfig.authDomain,
    projectId: process.env.FIREBASE_PROJECT_ID || defaultConfig.projectId,
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || defaultConfig.storageBucket,
    messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || defaultConfig.messagingSenderId,
    appId: process.env.FIREBASE_APP_ID || defaultConfig.appId,
    firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID || defaultConfig.firestoreDatabaseId,
    ownerEmail: process.env.FIREBASE_OWNER_EMAIL || defaultConfig.ownerEmail
  };
  await rm('_site', { recursive: true, force: true });
  await prepareSite('_site', config);
  console.log('Static Pages artifact prepared in _site (public Firebase configuration only).');
}
