import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM } from 'jsdom';

function pngDimensions(buf) {
  assert.equal(buf.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', 'valid PNG signature');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test('PWA manifest defines standalone Android install metadata, valid PNG icons, and app shortcuts', async () => {
  const manifest = JSON.parse(await readFile(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.theme_color, '#08090a');
  assert.equal(manifest.background_color, '#08090a');

  const purposes = new Set(manifest.icons.map((i) => `${i.sizes}:${i.purpose}`));
  for (const required of ['192x192:any', '512x512:any', '192x192:maskable', '512x512:maskable']) {
    assert.ok(purposes.has(required), `missing icon ${required}`);
  }
  for (const icon of manifest.icons) {
    const buf = await readFile(new URL('../' + icon.src, import.meta.url));
    const { width, height } = pngDimensions(buf);
    assert.equal(`${width}x${height}`, icon.sizes, `${icon.src} dimensions match manifest`);
  }

  assert.ok(Array.isArray(manifest.shortcuts) && manifest.shortcuts.length >= 4);
  for (const sc of manifest.shortcuts) {
    assert.match(sc.url, /^\.\/\?view=(personal|work|projects|mechanomancer|assets|health)$/);
  }
});

test('Service Worker only caches same-origin static shell files and bypasses auth/API/password routes', async () => {
  const sw = await readFile(new URL('../sw.js', import.meta.url), 'utf8');
  const codeOnly = sw.replace(/\/\/.*$/gm, '');
  assert.match(codeOnly, /request\.method !== 'GET'/);
  assert.match(codeOnly, /url\.origin !== self\.location\.origin/);
  assert.match(codeOnly, /request\.headers\.has\('authorization'\)/);
  assert.match(codeOnly, /assets\\\/password/);
  assert.doesNotMatch(codeOnly, /supabase|googleapis|accounts\.google/i);
});

test('index.html exposes PWA metadata, mobile nav labels, and Galaxy S23 install UI', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const dom = new JSDOM(html);
  const d = dom.window.document;
  try {
    assert.match(d.querySelector('meta[name="viewport"]').content, /viewport-fit=cover/);
    assert.equal(d.querySelector('link[rel="manifest"]').getAttribute('href'), 'manifest.webmanifest');
    assert.equal(d.querySelector('link[rel="apple-touch-icon"]').getAttribute('href'), 'icons/icon-192.png');
    assert.equal(d.querySelectorAll('.side-nav [data-tab] .nav-label-short').length, 6);
    assert.ok(d.querySelector('#install-app-btn'));
    assert.ok(d.querySelector('#install-app-settings'));
    assert.ok(d.querySelector('#install-guide-dialog'));
  } finally {
    dom.window.close();
  }
});
