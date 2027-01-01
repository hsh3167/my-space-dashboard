import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { mountWorkspace } from '../assets/workspace.mjs';
import { AssetClient } from '../assets/client.mjs';
import { createMockFirebase, TEST_FIREBASE_CONFIG, OWNER_USER } from './firebase-mock.mjs';

async function tick() { for (let i = 0; i < 10; i++) await new Promise(resolve => setImmediate(resolve)); }

test('sample is public, financial data appears only after owner Google Sign-In and disappears on logout', async () => {
  const dom = new JSDOM('<section id="asset-workspace"></section>', { url: 'https://example.test' });
  const root = dom.window.document.querySelector('section');
  const mock = createMockFirebase({
    initialData: {
      asset_accounts: {
        a: { ownerId: OWNER_USER.uid, label: 'PRIVATE-ONLY', kind: 'bank', balance: 123, debt: 0, valuation_date: '', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' }
      }
    }
  });
  const client = new AssetClient(TEST_FIREBASE_CONFIG, mock.sdk);
  const workspace = mountWorkspace(root, { config: TEST_FIREBASE_CONFIG, storage: dom.window.localStorage, win: dom.window, clientFactory: () => client });
  try {
    assert.match(root.textContent, /가상 데이터/);
    assert.equal(mock.calls.length, 0);
    root.querySelector('[data-asset-action="private"]').click();
    assert.equal(mock.calls.length, 0);
    assert.equal(root.querySelector('#asset-dashboard').textContent, '');
    root.querySelector('[data-asset-action="google-login"]').click();
    await tick();
    assert.match(root.querySelector('#asset-dashboard').textContent, /PRIVATE-ONLY/);
    assert.equal(dom.window.localStorage.length, 0);
    root.querySelector('[data-asset-action="logout"]').click();
    await tick();
    assert.ok(!root.textContent.includes('PRIVATE-ONLY'));
    assert.equal(client.session, null);
  } finally { workspace.destroy(); dom.window.close(); }
});

test('leaving asset tab or choosing demo prevents stale financial responses from being displayed', async () => {
  const dom = new JSDOM('<section></section>', { url: 'https://example.test' });
  const root = dom.window.document.querySelector('section');
  let resolve;
  const client = { state: 'authorized', subscribe() { return () => {}; }, lock() {}, loadData() { return new Promise(r => { resolve = r; }); } };
  const workspace = mountWorkspace(root, { config: TEST_FIREBASE_CONFIG, storage: dom.window.localStorage, win: dom.window, clientFactory: () => client });
  try {
    root.querySelector('[data-asset-action="private"]').click();
    dom.window.dispatchEvent(new dom.window.CustomEvent('myspace:workspace', { detail: { tab: 'personal' } }));
    resolve({ accounts: [{ label: 'STALE-PRIVATE', balance: 123, debt: 0 }], holdings: [], snapshots: [], payments: [] });
    await tick();
    assert.ok(!root.textContent.includes('STALE-PRIVATE'));
    assert.equal(root.querySelector('#asset-dashboard').textContent, '');
  } finally { workspace.destroy(); dom.window.close(); }
});
