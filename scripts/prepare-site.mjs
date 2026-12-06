import { mkdir, copyFile, writeFile, readFile, rm } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import defaultConfig from '../assets/public-config.mjs';
import { validateConfig } from '../assets/client.mjs';

// An explicit allowlist prevents tests, SQL, dependencies or local financial files from entering the Pages artifact.
export const SITE_FILES = ['index.html', 'app.js', 'banner.js', 'styles.css', 'banner.css', 'projects.css', 'projects.js', 'favicon.svg', '.nojekyll', 'THIRD_PARTY_NOTICES.md',
  'assets/bookmark-cloud.mjs', 'assets/bookmark-sync.mjs', 'assets/workspace.mjs', 'assets/sample.mjs', 'assets/model.mjs', 'assets/dashboard.mjs',
  'assets/client.mjs', 'assets/project-cloud.mjs', 'assets/import-core.mjs', 'assets/import-ui.mjs', 'assets/xlsx-worker.mjs',
  'assets/password.html', 'assets/password.css', 'assets/password.mjs',
  'health/health.css', 'health/health-data.mjs', 'health/health-workspace.mjs'];
export async function prepareSite(destination, config = defaultConfig) {
  const connection = config.url || config.publishableKey ? validateConfig(config) : { url: '', publishableKey: '' };
  for (const file of SITE_FILES) {
    await mkdir(resolve(destination, file, '..'), { recursive: true });
    await copyFile(new URL('../' + file, import.meta.url), resolve(destination, file));
  }
  await writeFile(resolve(destination, 'assets/public-config.mjs'), `// Public Supabase connection only. RLS protects financial data.\nexport default Object.freeze(${JSON.stringify(connection)});\n`);
  await bustCache(destination);
}

// Append ?v=<content hash> to local CSS/JS references in index.html so a new deploy never pairs fresh HTML with a stale cached stylesheet or script.
export async function bustCache(destination) {
  const page = resolve(destination, 'index.html');
  const html = await readFile(page, 'utf8');
  const refs = [...new Set([...html.matchAll(/(?:href|src)="([^":?#]+\.(?:css|js|mjs))"/g)].map((m) => m[1]))];
  let out = html;
  for (const ref of refs) {
    const hash = createHash('sha256').update(await readFile(resolve(destination, ref))).digest('hex').slice(0, 10);
    out = out.replaceAll(`="${ref}"`, `="${ref}?v=${hash}"`);
  }
  await writeFile(page, out);
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const config = { url: process.env.SUPABASE_URL || defaultConfig.url, publishableKey: process.env.SUPABASE_PUBLISHABLE_KEY || defaultConfig.publishableKey };
  await rm('_site', { recursive: true, force: true });
  await prepareSite('_site', config);
  console.log('Static Pages artifact prepared in _site (public configuration only).');
}
