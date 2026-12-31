import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareSite, SITE_FILES } from '../scripts/prepare-site.mjs';

test('Pages artifact contains only the static application and refuses privileged credentials', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'myspace-site-'));
  try {
    await prepareSite(dir, { url: '', publishableKey: '' });
    const files = await readdir(dir, { recursive: true });
    for (const file of files) assert.ok(file === 'assets' || file === 'health' || file === 'icons' || SITE_FILES.includes(file) || file === 'assets/public-config.mjs', file);
    const config = await readFile(join(dir, 'assets/public-config.mjs'), 'utf8'); assert.match(config, /"url":""/);
    assert.ok(!files.some(f => /node_modules|supabase\/|tests\/|\.env|\.csv|\.xlsx/.test(f)));
    await prepareSite(dir, { url: 'https://synthetic.supabase.co', publishableKey: 'sb_publishable_synthetic_public_key' });
    assert.match(await readFile(join(dir, 'assets/public-config.mjs'), 'utf8'), /https:\/\/synthetic\.supabase\.co/);
    await assert.rejects(prepareSite(dir, { url: 'https://synthetic.supabase.co', publishableKey: 'sb_secret_should_never_be_published' }));
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('deploy build versions local CSS/JS so fresh HTML never pairs with a stale cached stylesheet', async () => {
  const { mkdtemp, readFile } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { prepareSite } = await import('../scripts/prepare-site.mjs');
  const dir = await mkdtemp(join(tmpdir(), 'myspace-site-'));
  try {
    await prepareSite(dir, { url: '', publishableKey: '' });
    const html = await readFile(join(dir, 'index.html'), 'utf8');
    for (const ref of ['styles.css', 'banner.css', 'app.js', 'banner.js', 'pwa.js', 'assets/bookmark-sync.mjs']) {
      assert.match(html, new RegExp(`="${ref.replace('.', '\\.')}\\?v=[0-9a-f]{10}"`), ref);
    }
    assert.doesNotMatch(html, /="(?!https?:)[^"?]+\.(css|js|mjs)"/, 'every local stylesheet/script is versioned');
    const sw = await readFile(join(dir, 'sw.js'), 'utf8');
    assert.match(sw, /const CACHE_NAME = 'myspace-shell-[0-9a-f]{10}';/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
